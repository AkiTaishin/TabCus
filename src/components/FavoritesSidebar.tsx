import { useCallback, useEffect, useRef, useState } from "react";
import type { FavoriteItem, FileEntry, QuickAccessItem } from "../types";
import { FOLDER_DRAG_TYPE, type FolderDragPayload } from "../types";

function FolderIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <path d="M14.5 3H7.71l-.5-1H2.5A1.5 1.5 0 0 0 1 3.5v9A1.5 1.5 0 0 0 2.5 14h11a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 14.5 3z" />
    </svg>
  );
}

function DriveIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <path d="M2 3a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1H2zm0 1h12v8H2V4z" />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <path d="M8 1.5l1.76 3.57 3.94.57-2.85 2.78.67 3.92L8 10.25l-3.52 1.85.67-3.92L2.3 5.64l3.94-.57L8 1.5z" />
    </svg>
  );
}

function PcIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <path d="M2 2h12v9H9v2h3v1H4v-1h3v-2H2V2zm1 1v7h10V3H3z" />
    </svg>
  );
}

interface ContextMenuState {
  x: number;
  y: number;
  item: FavoriteItem;
}

interface EditDialogState {
  item: FavoriteItem;
  name: string;
  path: string;
}

interface FavoritesSidebarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export default function FavoritesSidebar({
  currentPath,
  onNavigate,
}: FavoritesSidebarProps) {
  const [quickAccess, setQuickAccess] = useState<QuickAccessItem[]>([]);
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [drives, setDrives] = useState<FileEntry[]>([]);
  const [pcExpanded, setPcExpanded] = useState(true);
  const [dragOver, setDragOver] = useState(false);
  const [dropMessage, setDropMessage] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [editDialog, setEditDialog] = useState<EditDialogState | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  const loadAll = useCallback(async () => {
    const [qa, fav, drv] = await Promise.all([
      window.electronAPI.getQuickAccess(),
      window.electronAPI.getUserFavorites(),
      window.electronAPI.getDrives(),
    ]);
    setQuickAccess(qa);
    setFavorites(fav);
    setDrives(drv);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const closeMenu = (e: MouseEvent) => {
      const target = e.target as Node;
      if (contextMenu && !document.querySelector(".favorite-context-menu")?.contains(target)) {
        setContextMenu(null);
      }
    };
    document.addEventListener("mousedown", closeMenu);
    return () => document.removeEventListener("mousedown", closeMenu);
  }, [contextMenu]);

  const handleAddFavorite = useCallback(
    async (folderPath: string, name: string) => {
      try {
        const updated = await window.electronAPI.addFavorite(folderPath, name);
        setFavorites(updated);
        setDropMessage(`「${name}」をお気に入りに追加しました`);
        setTimeout(() => setDropMessage(null), 2000);
      } catch (error) {
        setDropMessage(
          error instanceof Error ? error.message : "お気に入りへの追加に失敗しました"
        );
        setTimeout(() => setDropMessage(null), 3000);
      }
    },
    []
  );

  const handleRemoveFavorite = useCallback(
    async (id: string) => {
      const updated = await window.electronAPI.removeFavorite(id);
      setFavorites(updated);
      setContextMenu(null);
    },
    []
  );

  const openEditDialog = useCallback((item: FavoriteItem) => {
    setEditError(null);
    setEditDialog({ item, name: item.name, path: item.path });
    setContextMenu(null);
  }, []);

  const handleSaveEdit = useCallback(async () => {
    if (!editDialog) return;
    try {
      setEditError(null);
      const updates: { name?: string; path?: string } = {};
      if (editDialog.name.trim() !== editDialog.item.name) {
        updates.name = editDialog.name.trim();
      }
      if (editDialog.path !== editDialog.item.path) {
        updates.path = editDialog.path;
      }
      if (Object.keys(updates).length === 0) {
        setEditDialog(null);
        return;
      }
      const updated = await window.electronAPI.updateFavorite(editDialog.item.id, updates);
      setFavorites(updated);
      setEditDialog(null);
    } catch (error) {
      setEditError(error instanceof Error ? error.message : "更新に失敗しました");
    }
  }, [editDialog]);

  const handlePickFolder = useCallback(async () => {
    if (!editDialog) return;
    const selected = await window.electronAPI.selectFolder(editDialog.path);
    if (selected) {
      setEditDialog({ ...editDialog, path: selected });
    }
  }, [editDialog]);

  const handleContextMenu = useCallback((e: React.MouseEvent, item: FavoriteItem) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, item });
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    if (e.dataTransfer.types.includes(FOLDER_DRAG_TYPE)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      setDragOver(true);
    }
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const raw = e.dataTransfer.getData(FOLDER_DRAG_TYPE);
      if (!raw) return;
      try {
        const payload = JSON.parse(raw) as FolderDragPayload;
        handleAddFavorite(payload.path, payload.name);
      } catch {
        setDropMessage("ドロップされたデータを読み取れませんでした");
        setTimeout(() => setDropMessage(null), 3000);
      }
    },
    [handleAddFavorite]
  );

  const isActive = (targetPath: string) => {
    const norm = (p: string) => p.replace(/[/\\]+$/, "").toLowerCase();
    return norm(currentPath) === norm(targetPath);
  };

  return (
    <>
      <aside
        ref={sidebarRef}
        className={`favorites-sidebar ${dragOver ? "drag-over" : ""}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="sidebar-section">
          <div className="sidebar-section-title">クイックアクセス</div>
          {quickAccess.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sidebar-item ${isActive(item.path) ? "active" : ""}`}
              onClick={() => onNavigate(item.path)}
              title={item.path}
            >
              <FolderIcon />
              <span>{item.name}</span>
            </button>
          ))}
        </div>

        <div className="sidebar-section favorites-drop-zone">
          <div className="sidebar-section-title">
            <StarIcon />
            <span>お気に入り</span>
          </div>
          {dropMessage && <div className="sidebar-drop-message">{dropMessage}</div>}
          {dragOver && (
            <div className="sidebar-drop-hint">ここにフォルダをドロップして登録</div>
          )}
          {favorites.length === 0 && !dragOver && (
            <div className="sidebar-empty-hint">
              フォルダをここにドラッグ＆ドロップ
            </div>
          )}
          {favorites.map((item) => (
            <div
              key={item.id}
              className={`sidebar-item-row ${isActive(item.path) ? "active" : ""}`}
              onContextMenu={(e) => handleContextMenu(e, item)}
            >
              <button
                type="button"
                className="sidebar-item"
                onClick={() => onNavigate(item.path)}
                title={item.path}
              >
                <FolderIcon />
                <span className="sidebar-item-label">{item.name}</span>
              </button>
            </div>
          ))}
        </div>

        <div className="sidebar-section">
          <button
            type="button"
            className="sidebar-item sidebar-item-expandable"
            onClick={() => setPcExpanded((v) => !v)}
          >
            <span className="tree-indent">{pcExpanded ? "▼" : "▶"}</span>
            <PcIcon />
            <span>PC</span>
          </button>
          {pcExpanded &&
            drives.map((drive) => (
              <button
                key={drive.path}
                type="button"
                className={`sidebar-item sidebar-item-indented ${isActive(drive.path) ? "active" : ""}`}
                onClick={() => onNavigate(drive.path)}
                title={drive.path}
              >
                <DriveIcon />
                <span>{drive.name}</span>
              </button>
            ))}
        </div>
      </aside>

      {contextMenu && (
        <div
          className="favorite-context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <button type="button" onClick={() => openEditDialog(contextMenu.item)}>
            編集...
          </button>
          <button
            type="button"
            onClick={() => handleRemoveFavorite(contextMenu.item.id)}
            className="danger"
          >
            お気に入りから削除
          </button>
        </div>
      )}

      {editDialog && (
        <div className="favorite-edit-overlay" onMouseDown={() => setEditDialog(null)}>
          <div
            className="favorite-edit-dialog"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <h3>お気に入りの編集</h3>
            <label>
              表示名
              <input
                type="text"
                value={editDialog.name}
                onChange={(e) =>
                  setEditDialog({ ...editDialog, name: e.target.value })
                }
              />
            </label>
            <label>
              フォルダパス
              <div className="favorite-edit-path-row">
                <input
                  type="text"
                  value={editDialog.path}
                  onChange={(e) =>
                    setEditDialog({ ...editDialog, path: e.target.value })
                  }
                />
                <button type="button" onClick={handlePickFolder}>
                  参照...
                </button>
              </div>
            </label>
            {editError && <div className="favorite-edit-error">{editError}</div>}
            <div className="favorite-edit-actions">
              <button type="button" onClick={() => setEditDialog(null)}>
                キャンセル
              </button>
              <button type="button" className="primary" onClick={handleSaveEdit}>
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
