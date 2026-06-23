import { shell } from "electron";
import * as fs from "fs/promises";
import * as path from "path";

async function exists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function createFolder(
  parentPath: string,
  baseName = "新しいフォルダ"
): Promise<string> {
  let name = baseName;
  let counter = 2;
  let fullPath = path.join(parentPath, name);

  while (await exists(fullPath)) {
    name = `${baseName} (${counter})`;
    fullPath = path.join(parentPath, name);
    counter++;
  }

  await fs.mkdir(fullPath);
  return fullPath;
}

export async function renamePath(targetPath: string, newName: string): Promise<string> {
  const trimmed = newName.trim();
  if (!trimmed) {
    throw new Error("名前を入力してください");
  }
  if (/[<>:"/\\|?*]/.test(trimmed)) {
    throw new Error("名前に使用できない文字が含まれています");
  }

  const parent = path.dirname(targetPath);
  const newPath = path.join(parent, trimmed);

  if (path.normalize(newPath).toLowerCase() === path.normalize(targetPath).toLowerCase()) {
    return targetPath;
  }

  if (await exists(newPath)) {
    throw new Error("同じ名前のファイルまたはフォルダが既に存在します");
  }

  await fs.rename(targetPath, newPath);
  return newPath;
}

export async function deleteToTrash(paths: string[]): Promise<void> {
  for (const filePath of paths) {
    await shell.trashItem(filePath);
  }
}

async function copyEntry(src: string, dest: string): Promise<void> {
  const stats = await fs.stat(src);
  if (stats.isDirectory()) {
    await fs.cp(src, dest, { recursive: true });
  } else {
    await fs.copyFile(src, dest);
  }
}

async function uniqueDestPath(destDir: string, baseName: string): Promise<string> {
  const ext = path.extname(baseName);
  const stem = path.basename(baseName, ext);
  let candidate = path.join(destDir, baseName);
  let counter = 2;

  while (await exists(candidate)) {
    candidate = path.join(destDir, `${stem} (${counter})${ext}`);
    counter++;
  }
  return candidate;
}

export async function copyItems(sources: string[], destDir: string): Promise<void> {
  for (const src of sources) {
    const fileName = path.basename(src);
    const dest = await uniqueDestPath(destDir, fileName);
    await copyEntry(src, dest);
  }
}

export async function moveItems(sources: string[], destDir: string): Promise<void> {
  for (const src of sources) {
    const fileName = path.basename(src);
    const dest = await uniqueDestPath(destDir, fileName);
    try {
      await fs.rename(src, dest);
    } catch {
      await copyEntry(src, dest);
      await fs.rm(src, { recursive: true, force: true });
    }
  }
}
