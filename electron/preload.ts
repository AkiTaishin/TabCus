import { contextBridge, ipcRenderer } from "electron";

export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  modified: string;
}

export interface FavoriteItem {
  id: string;
  name: string;
  path: string;
}

export interface QuickAccessItem {
  id: string;
  name: string;
  path: string;
  icon: "desktop" | "downloads" | "documents" | "pictures";
}

export interface SearchResult {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  modified: string;
}

export type SearchEngine = "everything" | "split-search" | "builtin";

export interface SearchResponse {
  results: SearchResult[];
  engine: SearchEngine;
}

export interface ElectronAPI {
  readDirectory: (dirPath: string) => Promise<FileEntry[]>;
  getHomePath: () => Promise<string>;
  getDrives: () => Promise<FileEntry[]>;
  openPath: (filePath: string) => Promise<void>;
  showInFolder: (filePath: string) => Promise<void>;
  createFolder: (parentPath: string, name?: string) => Promise<string>;
  renamePath: (targetPath: string, newName: string) => Promise<string>;
  deleteToTrash: (paths: string[]) => Promise<boolean>;
  copyItems: (sources: string[], destDir: string) => Promise<void>;
  moveItems: (sources: string[], destDir: string) => Promise<void>;
  getQuickAccess: () => Promise<QuickAccessItem[]>;
  getUserFavorites: () => Promise<FavoriteItem[]>;
  addFavorite: (folderPath: string, name?: string) => Promise<FavoriteItem[]>;
  removeFavorite: (id: string) => Promise<FavoriteItem[]>;
  updateFavorite: (
    id: string,
    updates: { name?: string; path?: string }
  ) => Promise<FavoriteItem[]>;
  selectFolder: (defaultPath?: string) => Promise<string | null>;
  search: (query: string, maxResults?: number) => Promise<SearchResponse>;
  getSearchEngine: () => Promise<SearchEngine>;
  launchSplitSearch: () => Promise<boolean>;
  getSplitSearchStatus: () => Promise<{
    ok: boolean;
    service: string;
    index?: { indexedCount: number; state: string };
  } | null>;
  onAppNavigate: (
    handler: (direction: "back" | "forward") => void
  ) => () => void;
}

const api: ElectronAPI = {
  readDirectory: (dirPath) => ipcRenderer.invoke("fs:readDirectory", dirPath),
  getHomePath: () => ipcRenderer.invoke("fs:getHomePath"),
  getDrives: () => ipcRenderer.invoke("fs:getDrives"),
  openPath: (filePath) => ipcRenderer.invoke("fs:openPath", filePath),
  showInFolder: (filePath) => ipcRenderer.invoke("fs:showInFolder", filePath),
  createFolder: (parentPath, name) =>
    ipcRenderer.invoke("fs:createFolder", parentPath, name),
  renamePath: (targetPath, newName) =>
    ipcRenderer.invoke("fs:rename", targetPath, newName),
  deleteToTrash: (paths) => ipcRenderer.invoke("fs:deleteToTrash", paths),
  copyItems: (sources, destDir) =>
    ipcRenderer.invoke("fs:copyItems", sources, destDir),
  moveItems: (sources, destDir) =>
    ipcRenderer.invoke("fs:moveItems", sources, destDir),
  getQuickAccess: () => ipcRenderer.invoke("favorites:getQuickAccess"),
  getUserFavorites: () => ipcRenderer.invoke("favorites:getUserFavorites"),
  addFavorite: (folderPath, name) =>
    ipcRenderer.invoke("favorites:add", folderPath, name),
  removeFavorite: (id) => ipcRenderer.invoke("favorites:remove", id),
  updateFavorite: (id, updates) =>
    ipcRenderer.invoke("favorites:update", id, updates),
  selectFolder: (defaultPath) =>
    ipcRenderer.invoke("dialog:selectFolder", defaultPath),
  search: (query, maxResults) =>
    ipcRenderer.invoke("search:query", query, maxResults),
  getSearchEngine: () => ipcRenderer.invoke("search:getEngine"),
  launchSplitSearch: () => ipcRenderer.invoke("search:launchSplitSearch"),
  getSplitSearchStatus: () => ipcRenderer.invoke("search:getSplitSearchStatus"),
  onAppNavigate: (handler) => {
    const onBack = () => handler("back");
    const onForward = () => handler("forward");
    ipcRenderer.on("nav:back", onBack);
    ipcRenderer.on("nav:forward", onForward);
    return () => {
      ipcRenderer.removeListener("nav:back", onBack);
      ipcRenderer.removeListener("nav:forward", onForward);
    };
  },
};

contextBridge.exposeInMainWorld("electronAPI", api);
