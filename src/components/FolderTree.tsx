import { useCallback, useEffect, useState } from "react";
import type { FileEntry } from "../types";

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

interface FolderTreeProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export default function FolderTree({ currentPath, onNavigate }: FolderTreeProps) {
  const [drives, setDrives] = useState<FileEntry[]>([]);
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set());
  const [childCache, setChildCache] = useState<Map<string, FileEntry[]>>(new Map());

  useEffect(() => {
    window.electronAPI.getDrives().then(setDrives);
  }, []);

  const loadChildren = useCallback(
    async (dirPath: string) => {
      if (childCache.has(dirPath)) return;
      const entries = await window.electronAPI.readDirectory(dirPath);
      const dirs = entries.filter((e) => e.isDirectory);
      setChildCache((prev) => new Map(prev).set(dirPath, dirs));
    },
    [childCache]
  );

  const toggleExpand = useCallback(
    async (path: string) => {
      setExpandedPaths((prev) => {
        const next = new Set(prev);
        if (next.has(path)) {
          next.delete(path);
        } else {
          next.add(path);
        }
        return next;
      });
      await loadChildren(path);
    },
    [loadChildren]
  );

  const renderNode = (entry: FileEntry, depth: number) => {
    const isExpanded = expandedPaths.has(entry.path);
    const isSelected = currentPath === entry.path;
    const children = childCache.get(entry.path) ?? [];

    return (
      <div key={entry.path}>
        <div
          className={`tree-item ${isSelected ? "selected" : ""}`}
          style={{ paddingLeft: `${8 + depth * 16}px` }}
          onClick={() => onNavigate(entry.path)}
        >
          <span
            className="tree-indent"
            onClick={(e) => {
              e.stopPropagation();
              toggleExpand(entry.path);
            }}
          >
            {isExpanded ? "▼" : "▶"}
          </span>
          <FolderIcon />
          <span>{entry.name || entry.path}</span>
        </div>
        {isExpanded &&
          children.map((child) => renderNode(child, depth + 1))}
      </div>
    );
  };

  return (
    <div className="folder-tree">
      {drives.map((drive) => (
        <div key={drive.path}>
          <div
            className={`tree-item ${currentPath.startsWith(drive.path) ? "selected" : ""}`}
            onClick={() => onNavigate(drive.path)}
          >
            <span
              className="tree-indent"
              onClick={(e) => {
                e.stopPropagation();
                toggleExpand(drive.path);
              }}
            >
              {expandedPaths.has(drive.path) ? "▼" : "▶"}
            </span>
            <DriveIcon />
            <span>{drive.name}</span>
          </div>
          {expandedPaths.has(drive.path) &&
            (childCache.get(drive.path) ?? []).map((child) =>
              renderNode(child, 1)
            )}
        </div>
      ))}
    </div>
  );
}
