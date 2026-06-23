import { useCallback, useEffect, useRef, useState } from "react";
import type { FileEntry, PaneState } from "../types";
import FileList, { type FileContextMenuState } from "./FileList";
import Toolbar from "./Toolbar";

interface ClipboardState {
  mode: "copy" | "cut";
  paths: string[];
}

interface ExplorerPaneProps {
  pane: PaneState;
  focused: boolean;
  onFocus: () => void;
  onUpdate: (pane: PaneState) => void;
}

function getParentPath(filePath: string): string | null {
  const normalized = filePath.replace(/[/\\]+$/, "");
  const lastSep = Math.max(normalized.lastIndexOf("\\"), normalized.lastIndexOf("/"));
  if (lastSep <= 0) return null;
  const parent = normalized.slice(0, lastSep);
  if (parent.length === 2 && parent[1] === ":") {
    return parent + "\\";
  }
  return parent;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable;
}

export default function ExplorerPane({
  pane,
  focused,
  onFocus,
  onUpdate,
}: ExplorerPaneProps) {
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [anchorPath, setAnchorPath] = useState<string | null>(null);
  const [addressInput, setAddressInput] = useState(pane.currentPath);
  const [listFocused, setListFocused] = useState(false);
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [clipboard, setClipboard] = useState<ClipboardState | null>(null);
  const [contextMenu, setContextMenu] = useState<FileContextMenuState | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);

  const loadDirectory = useCallback(async (dirPath: string) => {
    setLoading(true);
    try {
      const data = await window.electronAPI.readDirectory(dirPath);
      setEntries(data);
    } catch {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDirectory(pane.currentPath);
    setAddressInput(pane.currentPath);
    setSelectedPaths(new Set());
    setRenamingPath(null);
  }, [pane.currentPath, loadDirectory]);

  const showError = useCallback((message: string) => {
    setErrorMessage(message);
    setTimeout(() => setErrorMessage(null), 3000);
  }, []);

  const getSelectedEntries = useCallback(() => {
    return entries.filter((e) => selectedPaths.has(e.path));
  }, [entries, selectedPaths]);

  const navigateTo = useCallback(
    (newPath: string) => {
      if (newPath === pane.currentPath) return;
      const newHistory = pane.history.slice(0, pane.historyIndex + 1);
      newHistory.push(newPath);
      onUpdate({
        ...pane,
        currentPath: newPath,
        history: newHistory,
        historyIndex: newHistory.length - 1,
      });
      setSelectedPaths(new Set());
      setRenamingPath(null);
    },
    [pane, onUpdate]
  );

  const handleBack = useCallback(() => {
    if (pane.historyIndex <= 0) return;
    const newIndex = pane.historyIndex - 1;
    onUpdate({
      ...pane,
      currentPath: pane.history[newIndex],
      historyIndex: newIndex,
    });
    setSelectedPaths(new Set());
    setRenamingPath(null);
  }, [pane, onUpdate]);

  const handleForward = useCallback(() => {
    if (pane.historyIndex >= pane.history.length - 1) return;
    const newIndex = pane.historyIndex + 1;
    onUpdate({
      ...pane,
      currentPath: pane.history[newIndex],
      historyIndex: newIndex,
    });
    setSelectedPaths(new Set());
    setRenamingPath(null);
  }, [pane, onUpdate]);

  const handleUp = useCallback(() => {
    const parent = getParentPath(pane.currentPath);
    if (parent) navigateTo(parent);
  }, [pane.currentPath, navigateTo]);

  const handleOpen = useCallback(
    async (entry: FileEntry) => {
      if (entry.isDirectory) {
        navigateTo(entry.path);
      } else {
        await window.electronAPI.openPath(entry.path);
      }
    },
    [navigateTo]
  );

  const handleSelect = useCallback(
    (entry: FileEntry, event: React.MouseEvent) => {
      if (renamingPath) return;

      if (event.ctrlKey || event.metaKey) {
        setSelectedPaths((prev) => {
          const next = new Set(prev);
          if (next.has(entry.path)) next.delete(entry.path);
          else next.add(entry.path);
          return next;
        });
        setAnchorPath(entry.path);
        return;
      }

      if (event.shiftKey && anchorPath) {
        const anchorIndex = entries.findIndex((e) => e.path === anchorPath);
        const currentIndex = entries.findIndex((e) => e.path === entry.path);
        if (anchorIndex >= 0 && currentIndex >= 0) {
          const start = Math.min(anchorIndex, currentIndex);
          const end = Math.max(anchorIndex, currentIndex);
          const range = entries.slice(start, end + 1).map((e) => e.path);
          setSelectedPaths(new Set(range));
        }
        return;
      }

      setSelectedPaths(new Set([entry.path]));
      setAnchorPath(entry.path);
    },
    [anchorPath, entries, renamingPath]
  );

  const handleNewFolder = useCallback(async () => {
    try {
      const newPath = await window.electronAPI.createFolder(pane.currentPath);
      await loadDirectory(pane.currentPath);
      setSelectedPaths(new Set([newPath]));
      setRenamingPath(newPath);
      setRenameValue(pathBasename(newPath));
    } catch (error) {
      showError(error instanceof Error ? error.message : "フォルダの作成に失敗しました");
    }
  }, [pane.currentPath, loadDirectory, showError]);

  const startRename = useCallback(
    (entry?: FileEntry) => {
      const target = entry ?? getSelectedEntries()[0];
      if (!target) return;
      setRenamingPath(target.path);
      setRenameValue(target.name);
    },
    [getSelectedEntries]
  );

  const commitRename = useCallback(async () => {
    if (!renamingPath) return;
    const entry = entries.find((e) => e.path === renamingPath);
    if (!entry || renameValue.trim() === entry.name) {
      setRenamingPath(null);
      return;
    }
    try {
      const newPath = await window.electronAPI.renamePath(renamingPath, renameValue);
      await loadDirectory(pane.currentPath);
      setSelectedPaths(new Set([newPath]));
      setRenamingPath(null);
    } catch (error) {
      showError(error instanceof Error ? error.message : "名前の変更に失敗しました");
    }
  }, [renamingPath, renameValue, entries, pane.currentPath, loadDirectory, showError]);

  const handleDelete = useCallback(async () => {
    const selected = getSelectedEntries();
    if (selected.length === 0) return;
    try {
      const ok = await window.electronAPI.deleteToTrash(selected.map((e) => e.path));
      if (ok) {
        await loadDirectory(pane.currentPath);
        setSelectedPaths(new Set());
      }
    } catch (error) {
      showError(error instanceof Error ? error.message : "削除に失敗しました");
    }
  }, [getSelectedEntries, pane.currentPath, loadDirectory, showError]);

  const handleCopy = useCallback(() => {
    const selected = getSelectedEntries();
    if (selected.length === 0) return;
    setClipboard({ mode: "copy", paths: selected.map((e) => e.path) });
  }, [getSelectedEntries]);

  const handleCut = useCallback(() => {
    const selected = getSelectedEntries();
    if (selected.length === 0) return;
    setClipboard({ mode: "cut", paths: selected.map((e) => e.path) });
  }, [getSelectedEntries]);

  const handlePaste = useCallback(async () => {
    if (!clipboard || clipboard.paths.length === 0) return;
    try {
      if (clipboard.mode === "copy") {
        await window.electronAPI.copyItems(clipboard.paths, pane.currentPath);
      } else {
        await window.electronAPI.moveItems(clipboard.paths, pane.currentPath);
        setClipboard(null);
      }
      await loadDirectory(pane.currentPath);
    } catch (error) {
      showError(error instanceof Error ? error.message : "貼り付けに失敗しました");
    }
  }, [clipboard, pane.currentPath, loadDirectory, showError]);

  const handleSelectAll = useCallback(() => {
    setSelectedPaths(new Set(entries.map((e) => e.path)));
  }, [entries]);

  const handleOpenSelected = useCallback(() => {
    const selected = getSelectedEntries();
    if (selected.length === 1) {
      void handleOpen(selected[0]);
    }
  }, [getSelectedEntries, handleOpen]);

  const handleContextMenu = useCallback((entry: FileEntry, event: React.MouseEvent) => {
    event.preventDefault();
    if (!selectedPaths.has(entry.path)) {
      setSelectedPaths(new Set([entry.path]));
      setAnchorPath(entry.path);
    }
    setContextMenu({ x: event.clientX, y: event.clientY, entry });
  }, [selectedPaths]);

  useEffect(() => {
    if (!focused) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;

      const alt = e.altKey;
      const ctrl = e.ctrlKey || e.metaKey;
      const shift = e.shiftKey;

      if (alt && e.key === "ArrowLeft") {
        e.preventDefault();
        handleBack();
        return;
      }
      if (alt && e.key === "ArrowRight") {
        e.preventDefault();
        handleForward();
        return;
      }
      if (alt && e.key === "ArrowUp") {
        e.preventDefault();
        handleUp();
        return;
      }
      if (e.key === "F5") {
        e.preventDefault();
        void loadDirectory(pane.currentPath);
        return;
      }
      if (e.key === "F2") {
        e.preventDefault();
        startRename();
        return;
      }
      if (e.key === "Delete") {
        e.preventDefault();
        void handleDelete();
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        handleOpenSelected();
        return;
      }
      if (e.key === "Backspace" && !renamingPath) {
        e.preventDefault();
        handleUp();
        return;
      }
      if (ctrl && shift && e.key.toLowerCase() === "n") {
        e.preventDefault();
        void handleNewFolder();
        return;
      }
      if (ctrl && e.key.toLowerCase() === "a") {
        e.preventDefault();
        handleSelectAll();
        return;
      }
      if (ctrl && e.key.toLowerCase() === "c") {
        e.preventDefault();
        handleCopy();
        return;
      }
      if (ctrl && e.key.toLowerCase() === "x") {
        e.preventDefault();
        handleCut();
        return;
      }
      if (ctrl && e.key.toLowerCase() === "v") {
        e.preventDefault();
        void handlePaste();
        return;
      }
      if (e.key === "Escape" && renamingPath) {
        e.preventDefault();
        setRenamingPath(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    focused,
    handleBack,
    handleForward,
    handleUp,
    loadDirectory,
    pane.currentPath,
    startRename,
    handleDelete,
    handleOpenSelected,
    renamingPath,
    handleNewFolder,
    handleSelectAll,
    handleCopy,
    handleCut,
    handlePaste,
  ]);

  useEffect(() => {
    const closeMenu = (e: MouseEvent) => {
      if (contextMenuRef.current?.contains(e.target as Node)) return;
      setContextMenu(null);
    };
    document.addEventListener("mousedown", closeMenu);
    return () => document.removeEventListener("mousedown", closeMenu);
  }, []);

  const parentPath = getParentPath(pane.currentPath);

  return (
    <div
      ref={paneRef}
      className={`explorer-pane ${focused ? "focused" : ""}`}
      onMouseDown={(e) => {
        onFocus();
        if (e.target === paneRef.current) {
          setListFocused(true);
        }
      }}
    >
      <Toolbar
        canGoBack={pane.historyIndex > 0}
        canGoForward={pane.historyIndex < pane.history.length - 1}
        canGoUp={parentPath !== null}
        address={addressInput}
        onBack={handleBack}
        onForward={handleForward}
        onUp={handleUp}
        onRefresh={() => loadDirectory(pane.currentPath)}
        onNewFolder={() => void handleNewFolder()}
        onAddressChange={setAddressInput}
        onAddressSubmit={navigateTo}
      />
      {errorMessage && <div className="pane-error-bar">{errorMessage}</div>}
      <div className="pane-body">
        <FileList
          entries={entries}
          selectedPaths={selectedPaths}
          renamingPath={renamingPath}
          renameValue={renameValue}
          loading={loading}
          listFocused={listFocused && focused}
          onSelect={handleSelect}
          onOpen={handleOpen}
          onContextMenu={handleContextMenu}
          onRenameChange={setRenameValue}
          onRenameCommit={() => void commitRename()}
          onRenameCancel={() => setRenamingPath(null)}
          onListFocus={() => {
            setListFocused(true);
            onFocus();
          }}
        />
      </div>

      {contextMenu && (
        <div
          ref={contextMenuRef}
          className="file-context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <button
            type="button"
            onClick={() => {
              void handleOpen(contextMenu.entry);
              setContextMenu(null);
            }}
          >
            開く (Enter)
          </button>
          <button
            type="button"
            onClick={() => {
              handleCut();
              setContextMenu(null);
            }}
          >
            切り取り (Ctrl+X)
          </button>
          <button
            type="button"
            onClick={() => {
              handleCopy();
              setContextMenu(null);
            }}
          >
            コピー (Ctrl+C)
          </button>
          <button
            type="button"
            disabled={!clipboard}
            onClick={() => {
              void handlePaste();
              setContextMenu(null);
            }}
          >
            貼り付け (Ctrl+V)
          </button>
          <div className="file-context-menu-separator" />
          <button
            type="button"
            onClick={() => {
              startRename(contextMenu.entry);
              setContextMenu(null);
            }}
          >
            名前の変更 (F2)
          </button>
          <button
            type="button"
            onClick={() => {
              void handleNewFolder();
              setContextMenu(null);
            }}
          >
            新しいフォルダ (Ctrl+Shift+N)
          </button>
          <div className="file-context-menu-separator" />
          <button
            type="button"
            className="danger"
            onClick={() => {
              void handleDelete();
              setContextMenu(null);
            }}
          >
            削除 (Delete)
          </button>
        </div>
      )}
    </div>
  );
}

function pathBasename(filePath: string): string {
  const normalized = filePath.replace(/[/\\]+$/, "");
  const lastSep = Math.max(normalized.lastIndexOf("\\"), normalized.lastIndexOf("/"));
  return lastSep >= 0 ? normalized.slice(lastSep + 1) : normalized;
}
