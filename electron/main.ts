import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import * as fs from "fs/promises";
import * as path from "path";
import {
  copyItems,
  createFolder,
  deleteToTrash,
  moveItems,
  renamePath,
} from "./fs-operations";
import {
  addFavorite,
  getQuickAccess,
  getUserFavorites,
  removeFavorite,
  updateFavorite,
} from "./favorites";
import { getSearchEngine, searchFiles, launchSplitSearch, getSplitSearchStatus } from "./search";

const isDev = !app.isPackaged;

if (process.platform === "win32") {
  app.setAppUserModelId("com.split-explorer.app");
}

function getRendererHtmlPath(): string {
  if (isDev) {
    return path.join(__dirname, "../dist/index.html");
  }
  return path.join(app.getAppPath(), "dist", "index.html");
}

function getPreloadPath(): string {
  return path.join(__dirname, "preload.js");
}

function attachMouseNavigation(win: BrowserWindow) {
  const sendNav = (direction: "back" | "forward") => {
    win.webContents.send(direction === "back" ? "nav:back" : "nav:forward");
  };

  win.on("app-command", (_event, command) => {
    if (command === "browser-backward") {
      sendNav("back");
    } else if (command === "browser-forward") {
      sendNav("forward");
    }
  });

  win.webContents.on("before-input-event", (event, input) => {
    const mouseInput = input as typeof input & { button?: string };
    if (input.type !== "mouseDown" && input.type !== "mouseUp") return;
    if (mouseInput.button === "back" || mouseInput.button === "forward") {
      event.preventDefault();
    }
  });

  win.webContents.on("did-finish-load", () => {
    win.webContents.clearHistory();
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 500,
    title: "Split Explorer",
    show: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false,
    },
  });

  attachMouseNavigation(win);

  win.once("ready-to-show", () => {
    win.focus();
  });

  if (isDev) {
    win.loadURL("http://localhost:5173");
    win.webContents.openDevTools({ mode: "detach" });
    return;
  }

  const htmlPath = getRendererHtmlPath();
  win.loadFile(htmlPath).catch((error: Error) => {
    dialog.showErrorBox(
      "Split Explorer",
      `画面の読み込みに失敗しました。\n${htmlPath}\n\n${error.message}`
    );
    app.quit();
  });

  win.webContents.on("did-fail-load", (_event, errorCode, errorDescription) => {
    dialog.showErrorBox(
      "Split Explorer",
      `読み込みエラー (${errorCode}): ${errorDescription}`
    );
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const win = BrowserWindow.getAllWindows()[0];
    if (win) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    } else {
      createWindow();
    }
  });

  app.whenReady().then(() => {
    createWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}

interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  modified: string;
}

async function readDirectory(dirPath: string): Promise<FileEntry[]> {
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  const results: FileEntry[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    try {
      const stats = await fs.stat(fullPath);
      results.push({
        name: entry.name,
        path: fullPath,
        isDirectory: entry.isDirectory(),
        size: entry.isDirectory() ? 0 : stats.size,
        modified: stats.mtime.toISOString(),
      });
    } catch {
      // Skip inaccessible entries
    }
  }

  return results.sort((a, b) => {
    if (a.isDirectory !== b.isDirectory) {
      return a.isDirectory ? -1 : 1;
    }
    return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  });
}

ipcMain.handle("fs:readDirectory", async (_event, dirPath: string) => {
  return readDirectory(dirPath);
});

ipcMain.handle("fs:getHomePath", () => {
  return app.getPath("home");
});

ipcMain.handle("fs:getDrives", async () => {
  const drives: FileEntry[] = [];
  for (let code = 65; code <= 90; code++) {
    const drive = `${String.fromCharCode(code)}:\\`;
    try {
      await fs.access(drive);
      drives.push({
        name: drive,
        path: drive,
        isDirectory: true,
        size: 0,
        modified: new Date().toISOString(),
      });
    } catch {
      // Drive not available
    }
  }
  return drives;
});

ipcMain.handle("fs:openPath", async (_event, filePath: string) => {
  await shell.openPath(filePath);
});

ipcMain.handle("fs:showInFolder", async (_event, filePath: string) => {
  shell.showItemInFolder(filePath);
});

ipcMain.handle("fs:createFolder", async (_event, parentPath: string, name?: string) => {
  return createFolder(parentPath, name);
});

ipcMain.handle("fs:rename", async (_event, targetPath: string, newName: string) => {
  return renamePath(targetPath, newName);
});

ipcMain.handle("fs:deleteToTrash", async (event, paths: string[]) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const result = win
    ? await dialog.showMessageBox(win, {
        type: "warning",
        buttons: ["ごみ箱に移動", "キャンセル"],
        defaultId: 0,
        cancelId: 1,
        message: `${paths.length} 個の項目をごみ箱に移動しますか？`,
      })
    : await dialog.showMessageBox({
        type: "warning",
        buttons: ["ごみ箱に移動", "キャンセル"],
        defaultId: 0,
        cancelId: 1,
        message: `${paths.length} 個の項目をごみ箱に移動しますか？`,
      });
  if (result.response !== 0) {
    return false;
  }
  await deleteToTrash(paths);
  return true;
});

ipcMain.handle(
  "fs:copyItems",
  async (_event, sources: string[], destDir: string) => {
    await copyItems(sources, destDir);
  }
);

ipcMain.handle(
  "fs:moveItems",
  async (_event, sources: string[], destDir: string) => {
    await moveItems(sources, destDir);
  }
);

ipcMain.handle("favorites:getQuickAccess", () => getQuickAccess());
ipcMain.handle("favorites:getUserFavorites", () => getUserFavorites());
ipcMain.handle("favorites:add", async (_event, folderPath: string, name?: string) => {
  return addFavorite(folderPath, name);
});
ipcMain.handle("favorites:remove", async (_event, id: string) => {
  return removeFavorite(id);
});
ipcMain.handle(
  "favorites:update",
  async (_event, id: string, updates: { name?: string; path?: string }) => {
    return updateFavorite(id, updates);
  }
);

ipcMain.handle("dialog:selectFolder", async (event, defaultPath?: string) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const options = {
    defaultPath,
    properties: ["openDirectory"] as ("openDirectory")[],
  };
  const result = win
    ? await dialog.showOpenDialog(win, options)
    : await dialog.showOpenDialog(options);
  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }
  return result.filePaths[0];
});

ipcMain.handle("search:query", async (_event, query: string, maxResults?: number) => {
  return searchFiles(query, maxResults ?? 100);
});
ipcMain.handle("search:getEngine", () => getSearchEngine());
ipcMain.handle("search:launchSplitSearch", () => launchSplitSearch());
ipcMain.handle("search:getSplitSearchStatus", () => getSplitSearchStatus());
