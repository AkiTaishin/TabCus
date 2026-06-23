"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSearchEngine = getSearchEngine;
exports.searchFiles = searchFiles;
const child_process_1 = require("child_process");
const electron_1 = require("electron");
const fs = __importStar(require("fs/promises"));
const path = __importStar(require("path"));
const util_1 = require("util");
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
const ES_PATHS = [
    "C:\\Program Files\\Everything\\es.exe",
    "C:\\Program Files (x86)\\Everything\\es.exe",
    path.join(process.env.LOCALAPPDATA || "", "Everything", "es.exe"),
    path.join(process.env.ProgramFiles || "C:\\Program Files", "Everything", "es.exe"),
];
let cachedEsPath;
async function findEsExe() {
    if (cachedEsPath !== undefined) {
        return cachedEsPath;
    }
    for (const candidate of ES_PATHS) {
        try {
            await fs.access(candidate);
            cachedEsPath = candidate;
            return candidate;
        }
        catch {
            // try next
        }
    }
    cachedEsPath = null;
    return null;
}
async function getSearchEngine() {
    const es = await findEsExe();
    return es ? "everything" : "builtin";
}
function parseEsJson(stdout) {
    const trimmed = stdout.trim();
    if (!trimmed)
        return [];
    try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed : [parsed];
    }
    catch {
        return trimmed
            .split(/\r?\n/)
            .filter((line) => line.trim())
            .map((line) => JSON.parse(line));
    }
}
async function searchWithEverything(query, maxResults) {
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
    try {
        const { stdout } = await execFileAsync(es, args, {
            encoding: "utf8",
            timeout: 15000,
            windowsHide: true,
        });
        const trimmed = stdout.trim();
        if (!trimmed) {
            return [];
        }
        const list = parseEsJson(trimmed);
        const results = [];
        for (const row of list) {
            const filePath = row.path || row.name;
            if (!filePath)
                continue;
            const fullPath = path.normalize(filePath);
            let isDirectory = false;
            let size = 0;
            let modified = new Date().toISOString();
            try {
                const stats = await fs.stat(fullPath);
                isDirectory = stats.isDirectory();
                size = isDirectory ? 0 : stats.size;
                modified = stats.mtime.toISOString();
            }
            catch {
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
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (message.includes("ENOENT") || message.includes("failed to send")) {
            throw new Error("Everything が起動していないか、応答できません。Everything を起動してから再度お試しください。");
        }
        throw error;
    }
}
async function getSearchRoots() {
    const roots = new Set();
    roots.add(electron_1.app.getPath("home"));
    roots.add(electron_1.app.getPath("desktop"));
    roots.add(electron_1.app.getPath("documents"));
    for (let code = 65; code <= 90; code++) {
        const drive = `${String.fromCharCode(code)}:\\`;
        try {
            await fs.access(drive);
            roots.add(drive);
        }
        catch {
            // skip
        }
    }
    return [...roots];
}
async function searchBuiltin(query, maxResults) {
    const q = query.toLowerCase();
    const results = [];
    const roots = await getSearchRoots();
    const maxDepth = 6;
    async function walk(dir, depth) {
        if (results.length >= maxResults || depth > maxDepth)
            return;
        let entries;
        try {
            entries = await fs.readdir(dir, { withFileTypes: true });
        }
        catch {
            return;
        }
        for (const entry of entries) {
            if (results.length >= maxResults)
                return;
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
                }
                catch {
                    // skip
                }
            }
            if (entry.isDirectory() && !entry.name.startsWith(".")) {
                await walk(fullPath, depth + 1);
            }
        }
    }
    for (const root of roots) {
        if (results.length >= maxResults)
            break;
        await walk(root, 0);
    }
    return results.sort((a, b) => {
        if (a.isDirectory !== b.isDirectory) {
            return a.isDirectory ? -1 : 1;
        }
        return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    });
}
async function searchFiles(query, maxResults = 100) {
    const trimmed = query.trim();
    if (!trimmed) {
        return { results: [], engine: "builtin" };
    }
    const es = await findEsExe();
    if (es) {
        try {
            const results = await searchWithEverything(trimmed, maxResults);
            return { results, engine: "everything" };
        }
        catch {
            const results = await searchBuiltin(trimmed, maxResults);
            return { results, engine: "builtin" };
        }
    }
    const results = await searchBuiltin(trimmed, maxResults);
    return { results, engine: "builtin" };
}
