export type SplitLayout = "single" | "horizontal2" | "vertical2" | "grid2x2";

export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  modified: string;
}

export interface PaneState {
  id: string;
  currentPath: string;
  history: string[];
  historyIndex: number;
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

export const FOLDER_DRAG_TYPE = "application/x-split-explorer-folder";

export interface FolderDragPayload {
  path: string;
  name: string;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
