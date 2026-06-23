import { useCallback, useEffect, useRef } from "react";
import type { FileEntry } from "../types";
import { FOLDER_DRAG_TYPE } from "../types";

function formatSize(bytes: number): string {
  if (bytes === 0) return "";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  return `${size.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function FolderIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <path d="M14.5 3H7.71l-.5-1H2.5A1.5 1.5 0 0 0 1 3.5v9A1.5 1.5 0 0 0 2.5 14h11a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 14.5 3z" />
    </svg>
  );
}

function FileIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <path d="M4 0h5.5L14 4.5V14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2zm5.5 1.5V5H13L9.5 1.5z" />
    </svg>
  );
}

export interface FileContextMenuState {
  x: number;
  y: number;
  entry: FileEntry;
}

interface FileListProps {
  entries: FileEntry[];
  selectedPaths: Set<string>;
  renamingPath: string | null;
  renameValue: string;
  loading: boolean;
  listFocused: boolean;
  onSelect: (entry: FileEntry, event: React.MouseEvent) => void;
  onOpen: (entry: FileEntry) => void;
  onContextMenu: (entry: FileEntry, event: React.MouseEvent) => void;
  onRenameChange: (value: string) => void;
  onRenameCommit: () => void;
  onRenameCancel: () => void;
  onListFocus: () => void;
}

export default function FileList({
  entries,
  selectedPaths,
  renamingPath,
  renameValue,
  loading,
  listFocused,
  onSelect,
  onOpen,
  onContextMenu,
  onRenameChange,
  onRenameCommit,
  onRenameCancel,
  onListFocus,
}: FileListProps) {
  const renameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (renamingPath && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingPath]);

  const handleDragStart = useCallback((e: React.DragEvent, entry: FileEntry) => {
    if (!entry.isDirectory) return;
    e.dataTransfer.setData(
      FOLDER_DRAG_TYPE,
      JSON.stringify({ path: entry.path, name: entry.name })
    );
    e.dataTransfer.effectAllowed = "copy";
  }, []);

  if (loading) {
    return <div className="file-list-empty">読み込み中...</div>;
  }

  if (entries.length === 0) {
    return (
      <div
        className={`file-list-empty ${listFocused ? "focused" : ""}`}
        tabIndex={0}
        onFocus={onListFocus}
      >
        フォルダは空です
      </div>
    );
  }

  return (
    <div
      className={`file-list-container ${listFocused ? "focused" : ""}`}
      tabIndex={0}
      onFocus={onListFocus}
    >
      <table className="file-list">
        <thead>
          <tr>
            <th className="col-name">名前</th>
            <th className="col-size">サイズ</th>
            <th className="col-modified">更新日時</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const isSelected = selectedPaths.has(entry.path);
            const isRenaming = renamingPath === entry.path;

            return (
              <tr
                key={entry.path}
                className={`${isSelected ? "selected" : ""} ${entry.isDirectory ? "draggable-row" : ""}`}
                draggable={entry.isDirectory && !isRenaming}
                onDragStart={(e) => handleDragStart(e, entry)}
                onClick={(e) => onSelect(entry, e)}
                onDoubleClick={() => onOpen(entry)}
                onContextMenu={(e) => onContextMenu(entry, e)}
              >
                <td>
                  <div className="file-name-cell">
                    {entry.isDirectory ? <FolderIcon /> : <FileIcon />}
                    {isRenaming ? (
                      <input
                        ref={renameInputRef}
                        className="file-rename-input"
                        value={renameValue}
                        onChange={(e) => onRenameChange(e.target.value)}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === "Enter") onRenameCommit();
                          if (e.key === "Escape") onRenameCancel();
                        }}
                        onBlur={onRenameCommit}
                        onClick={(e) => e.stopPropagation()}
                      />
                    ) : (
                      <span>{entry.name}</span>
                    )}
                  </div>
                </td>
                <td>{entry.isDirectory ? "" : formatSize(entry.size)}</td>
                <td>{formatDate(entry.modified)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
