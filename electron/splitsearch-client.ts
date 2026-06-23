import { spawn } from "child_process";
import { app } from "electron";
import * as fs from "fs/promises";
import * as http from "http";
import * as path from "path";
import type { SearchResult } from "./search";

export const SPLIT_SEARCH_PORT = 38472;
export const SPLIT_SEARCH_HOST = "127.0.0.1";
export const SPLIT_SEARCH_BASE = `http://${SPLIT_SEARCH_HOST}:${SPLIT_SEARCH_PORT}`;

interface SplitSearchResponse {
  results: SearchResult[];
  engine: "split-search";
  query: string;
  count: number;
}

interface HealthResponse {
  ok: boolean;
  service: string;
  index?: { indexedCount: number; state: string };
}

const SPLIT_SEARCH_EXE_CANDIDATES = [
  path.join(
    app.getPath("home"),
    "Documents",
    "git_clone",
    "split-search",
    "release",
    "win-unpacked",
    "Split Search.exe"
  ),
  path.join(__dirname, "..", "..", "split-search", "release", "win-unpacked", "Split Search.exe"),
  path.join(process.cwd(), "..", "split-search", "release", "win-unpacked", "Split Search.exe"),
];

function httpGet<T>(url: string, timeoutMs = 3000): Promise<T> {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      let body = "";
      res.on("data", (chunk) => {
        body += chunk;
      });
      res.on("end", () => {
        try {
          resolve(JSON.parse(body) as T);
        } catch (error) {
          reject(error);
        }
      });
    });
    req.on("error", reject);
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      reject(new Error("timeout"));
    });
  });
}

export async function isSplitSearchRunning(): Promise<boolean> {
  try {
    const health = await httpGet<HealthResponse>(`${SPLIT_SEARCH_BASE}/health`, 1500);
    return health.ok && health.service === "split-search";
  } catch {
    return false;
  }
}

export async function searchWithSplitSearch(
  query: string,
  maxResults: number
): Promise<SearchResult[]> {
  const url = `${SPLIT_SEARCH_BASE}/search?q=${encodeURIComponent(query)}&limit=${maxResults}`;
  const response = await httpGet<SplitSearchResponse>(url, 10000);
  return response.results;
}

async function findSplitSearchExe(): Promise<string | null> {
  for (const candidate of SPLIT_SEARCH_EXE_CANDIDATES) {
    try {
      await fs.access(candidate);
      return path.normalize(candidate);
    } catch {
      // try next
    }
  }
  return null;
}

export async function launchSplitSearch(): Promise<boolean> {
  if (await isSplitSearchRunning()) {
    return true;
  }

  const exePath = await findSplitSearchExe();
  if (!exePath) {
    return false;
  }

  return new Promise((resolve) => {
    const child = spawn(exePath, [], {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    });
    child.unref();
    child.on("error", () => resolve(false));

    let attempts = 0;
    const check = setInterval(async () => {
      attempts++;
      if (await isSplitSearchRunning()) {
        clearInterval(check);
        resolve(true);
      } else if (attempts >= 20) {
        clearInterval(check);
        resolve(false);
      }
    }, 500);
  });
}

export async function getSplitSearchStatus(): Promise<HealthResponse | null> {
  try {
    return await httpGet<HealthResponse>(`${SPLIT_SEARCH_BASE}/health`, 1500);
  } catch {
    return null;
  }
}
