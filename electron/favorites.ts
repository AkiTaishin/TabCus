import { app } from "electron";
import * as fs from "fs/promises";
import * as path from "path";
import { randomUUID } from "crypto";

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

interface FavoritesFile {
  items: FavoriteItem[];
}

function getFavoritesPath(): string {
  return path.join(app.getPath("userData"), "favorites.json");
}

async function readFavoritesFile(): Promise<FavoritesFile> {
  try {
    const raw = await fs.readFile(getFavoritesPath(), "utf8");
    const parsed = JSON.parse(raw) as FavoritesFile;
    if (!Array.isArray(parsed.items)) {
      return { items: [] };
    }
    return parsed;
  } catch {
    return { items: [] };
  }
}

async function writeFavoritesFile(data: FavoritesFile): Promise<void> {
  await fs.writeFile(getFavoritesPath(), JSON.stringify(data, null, 2), "utf8");
}

export async function getQuickAccess(): Promise<QuickAccessItem[]> {
  return [
    { id: "qa-documents", name: "ドキュメント", path: app.getPath("documents"), icon: "documents" },
    { id: "qa-downloads", name: "ダウンロード", path: app.getPath("downloads"), icon: "downloads" },
    { id: "qa-desktop", name: "デスクトップ", path: app.getPath("desktop"), icon: "desktop" },
    { id: "qa-pictures", name: "ピクチャ", path: app.getPath("pictures"), icon: "pictures" },
  ];
}

export async function getUserFavorites(): Promise<FavoriteItem[]> {
  const file = await readFavoritesFile();
  return file.items;
}

export async function addFavorite(folderPath: string, name?: string): Promise<FavoriteItem[]> {
  const normalized = path.normalize(folderPath);
  const stats = await fs.stat(normalized);
  if (!stats.isDirectory()) {
    throw new Error("フォルダのみお気に入りに登録できます");
  }

  const file = await readFavoritesFile();
  const exists = file.items.some(
    (item) => path.normalize(item.path).toLowerCase() === normalized.toLowerCase()
  );
  if (exists) {
    return file.items;
  }

  const item: FavoriteItem = {
    id: randomUUID(),
    name: name || path.basename(normalized) || normalized,
    path: normalized,
  };
  file.items.push(item);
  await writeFavoritesFile(file);
  return file.items;
}

export async function updateFavorite(
  id: string,
  updates: { name?: string; path?: string }
): Promise<FavoriteItem[]> {
  const file = await readFavoritesFile();
  const index = file.items.findIndex((item) => item.id === id);
  if (index < 0) {
    throw new Error("お気に入りが見つかりません");
  }

  const current = file.items[index];

  if (updates.name !== undefined) {
    const trimmed = updates.name.trim();
    if (!trimmed) {
      throw new Error("名前を入力してください");
    }
    current.name = trimmed;
  }

  if (updates.path !== undefined) {
    const normalized = path.normalize(updates.path);
    const stats = await fs.stat(normalized);
    if (!stats.isDirectory()) {
      throw new Error("フォルダのみお気に入りに登録できます");
    }
    const duplicate = file.items.some(
      (item, i) =>
        i !== index &&
        path.normalize(item.path).toLowerCase() === normalized.toLowerCase()
    );
    if (duplicate) {
      throw new Error("同じフォルダが既にお気に入りに登録されています");
    }
    current.path = normalized;
  }

  file.items[index] = current;
  await writeFavoritesFile(file);
  return file.items;
}

export async function removeFavorite(id: string): Promise<FavoriteItem[]> {
  const file = await readFavoritesFile();
  file.items = file.items.filter((item) => item.id !== id);
  await writeFavoritesFile(file);
  return file.items;
}
