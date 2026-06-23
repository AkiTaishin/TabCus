import { execFile } from "child_process";
import { app } from "electron";
import * as fs from "fs/promises";
import * as path from "path";
import { promisify } from "util";
import {
  getSplitSearchStatus,
  isSplitSearchRunning,
  launchSplitSearch,
  searchWithSplitSearch,
} from "./splitsearch-client";

const execFileAsync = promisify(execFile);

export interface SearchResult {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  modified: string;
}

export type SearchEngine = "everything" | "split-search" | "builtin";

const ES_PATHS = [
  "C:\\Program Files\\Everything\\es.exe",
  "C:\\Program Files (x86)\\Everything\\es.exe",
  path.join(process.env.LOCALAPPDATA || "", "Everything", "es.exe"),
  path.join(process.env.ProgramFiles || "C:\\Program Files", "Everything", "es.exe"),
];

let cachedEsPath: string | null | undefined;

async function findEsExe(): Promise<string | null> {
  if (cachedEsPath !== undefined) {
    return cachedEsPath;
  }
  for (const candidate of ES_PATHS) {
    try {
      await fs.access(candidate);
      cachedEsPath = candidate;
      return candidate;
    } catch {
      // try next
    }
  }
  cachedEsPath = null;
  return null;
}

export async function getSearchEngine(): Promise<SearchEngine> {
  if (await findEsExe()) return "everything";
  if (await isSplitSearchRunning()) return "split-search";
  return "builtin";
}

interface EverythingJsonRow {
  name?: string;
  path?: string;
  size?: number | string;
  "date-modified"?: string;
  type?: string;
}

function parseEsJson(stdout: string): EverythingJsonRow[] {
  const trimmed = stdout.trim();
  if (!trimmed) return [];

  try {
    const parsed = JSON.parse(trimmed) as EverythingJsonRow | EverythingJsonRow[];
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return trimmed
      .split(/\r?\n/)
      .filter((line) => line.trim())
      .map((line) => JSON.parse(line) as EverythingJsonRow);
  }
}

async function searchWithEverything(
  query: string,
  maxResults: number
): Promise<SearchResult[]> {
  const es = await findEsExe();
  if (!es) {
    throw new Error("Everything が見つかりません");
  }

  const args = [
    "-json",
    "-n",
    String(maxResults),
    "-name",
    "-size",
    "-date-modified",
    query,
  ];

  const { stdout } = await execFileAsync(es, args, {
    encoding: "utf8",
    timeout: 15000,
    windowsHide: true,
  });

  const trimmed = stdout.trim();
  if (!trimmed) return [];

  const list = parseEsJson(trimmed);
  const results: SearchResult[] = [];

  for (const row of list) {
    const filePath = row.path || row.name;
    if (!filePath) continue;

    const fullPath = path.normalize(filePath);
    let isDirectory = false;
    let size = 0;
    let modified = new Date().toISOString();

    try {
      const stats = await fs.stat(fullPath);
      isDirectory = stats.isDirectory();
      size = isDirectory ? 0 : stats.size;
      modified = stats.mtime.toISOString();
    } catch {
      isDirectory = row.type === "folder" || !path.extname(fullPath);
    }

    results.push({
      name: path.basename(fullPath),
      path: fullPath,
      isDirectory,
      size: typeof row.size === "number" ? row.size : size,
      modified,
    });
  }
  return results;
}

async function getSearchRoots(): Promise<string[]> {
  const roots = new Set<string>();
  roots.add(app.getPath("home"));
  roots.add(app.getPath("desktop"));
  roots.add(app.getPath("documents"));

  for (let code = 65; code <= 90; code++) {
    const drive = `${String.fromCharCode(code)}:\\`;
    try {
      await fs.access(drive);
      roots.add(drive);
    } catch {
      // skip
    }
  }
  return [...roots];
}

async function searchBuiltin(
  query: string,
  maxResults: number
): Promise<SearchResult[]> {
  const q = query.toLowerCase();
  const results: SearchResult[] = [];
  const roots = await getSearchRoots();
  const maxDepth = 6;

  async function walk(dir: string, depth: number): Promise<void> {
    if (results.length >= maxResults || depth > maxDepth) return;

    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (results.length >= maxResults) return;

      const fullPath = path.join(dir, entry.name);
      const nameLower = entry.name.toLowerCase();

      if (nameLower.includes(q)) {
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
          // skip
        }
      }

      if (entry.isDirectory() && !entry.name.startsWith(".")) {
        await walk(fullPath, depth + 1);
      }
    }
  }

  for (const root of roots) {
    if (results.length >= maxResults) break;
    await walk(root, 0);
  }

  return results.sort((a, b) => {
    if (a.isDirectory !== b.isDirectory) {
      return a.isDirectory ? -1 : 1;
    }
    return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  });
}

export async function searchFiles(
  query: string,
  maxResults = 100
): Promise<{ results: SearchResult[]; engine: SearchEngine }> {
  const trimmed = query.trim();
  if (!trimmed) {
    return { results: [], engine: "builtin" };
  }

  const es = await findEsExe();
  if (es) {
    try {
      const results = await searchWithEverything(trimmed, maxResults);
      return { results, engine: "everything" };
    } catch {
      // fall through
    }
  }

  if (await isSplitSearchRunning()) {
    try {
      const results = await searchWithSplitSearch(trimmed, maxResults);
      return { results, engine: "split-search" };
    } catch {
      // fall through
    }
  }

  const results = await searchBuiltin(trimmed, maxResults);
  return { results, engine: "builtin" };
}

export { launchSplitSearch, getSplitSearchStatus, isSplitSearchRunning };
