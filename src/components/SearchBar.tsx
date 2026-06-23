import { useCallback, useEffect, useRef, useState } from "react";
import type { SearchEngine, SearchResult } from "../types";

function SearchIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <path d="M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85zm-5.242 1.156a5 5 0 1 1 0-10 5 5 0 0 1 0 10z" />
    </svg>
  );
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

function formatSize(bytes: number): string {
  if (bytes === 0) return "";
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let i = 0;
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024;
    i++;
  }
  return `${size.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function getParentPath(filePath: string): string {
  const normalized = filePath.replace(/[/\\]+$/, "");
  const lastSep = Math.max(normalized.lastIndexOf("\\"), normalized.lastIndexOf("/"));
  if (lastSep <= 0) return filePath;
  const parent = normalized.slice(0, lastSep);
  if (parent.length === 2 && parent[1] === ":") return parent + "\\";
  return parent;
}

interface SearchBarProps {
  onNavigate: (path: string) => void;
  onOpenFile: (filePath: string) => void;
}

export default function SearchBar({ onNavigate, onOpenFile }: SearchBarProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [engine, setEngine] = useState<SearchEngine>("builtin");
  const [availableEngine, setAvailableEngine] = useState<SearchEngine>("builtin");
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  const [splitSearchStatus, setSplitSearchStatus] = useState<string | null>(null);
  const [launching, setLaunching] = useState(false);

  const refreshEngine = useCallback(async () => {
    const eng = await window.electronAPI.getSearchEngine();
    setAvailableEngine(eng);
    const status = await window.electronAPI.getSplitSearchStatus();
    if (status?.ok) {
      const count = status.index?.indexedCount ?? 0;
      const state = status.index?.state === "indexing" ? "インデックス作成中" : "稼働中";
      setSplitSearchStatus(`${state} (${count.toLocaleString()} 件)`);
    } else {
      setSplitSearchStatus(null);
    }
  }, []);

  useEffect(() => {
    refreshEngine();
    const timer = setInterval(refreshEngine, 5000);
    return () => clearInterval(timer);
  }, [refreshEngine]);

  const handleLaunchSplitSearch = useCallback(async () => {
    setLaunching(true);
    try {
      const ok = await window.electronAPI.launchSplitSearch();
      if (ok) {
        await refreshEngine();
      }
    } finally {
      setLaunching(false);
    }
  }, [refreshEngine]);

  const runSearch = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      setResults([]);
      setOpen(false);
      return;
    }

    setLoading(true);
    setOpen(true);
    try {
      let response = await window.electronAPI.search(trimmed, 80);
      if (response.engine === "builtin" && availableEngine !== "everything") {
        const launched = await window.electronAPI.launchSplitSearch();
        if (launched) {
          response = await window.electronAPI.search(trimmed, 80);
          await refreshEngine();
        }
      }
      setResults(response.results);
      setEngine(response.engine);
      setSelectedIndex(0);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [availableEngine, refreshEngine]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runSearch(query), 250);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, runSearch]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const activateResult = useCallback(
    (result: SearchResult) => {
      if (result.isDirectory) {
        onNavigate(result.path);
      } else {
        onNavigate(getParentPath(result.path));
        onOpenFile(result.path);
      }
      setOpen(false);
      setQuery("");
      setResults([]);
    },
    [onNavigate, onOpenFile]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open || results.length === 0) {
      if (e.key === "Enter") {
        runSearch(query);
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      activateResult(results[selectedIndex]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const engineLabel =
    engine === "everything"
      ? "Everything"
      : engine === "split-search"
        ? "Split Search"
        : availableEngine === "split-search"
          ? "標準検索（Split Search 未応答）"
          : availableEngine === "everything"
            ? "標準検索（Everything 未応答）"
            : "標準検索";

  const showLaunchButton =
    availableEngine !== "everything" && availableEngine !== "split-search";

  return (
    <div className="search-bar-container" ref={containerRef}>
      {showLaunchButton && (
        <button
          type="button"
          className="search-launch-btn"
          onClick={handleLaunchSplitSearch}
          disabled={launching}
          title="Split Search を起動して高速検索を有効化"
        >
          {launching ? "起動中..." : "Split Search 起動"}
        </button>
      )}
      <div className="search-input-wrap">
        <SearchIcon />
        <input
          className="search-input"
          type="text"
          placeholder="ファイルを検索"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => query.trim() && setOpen(true)}
          onKeyDown={handleKeyDown}
        />
        {loading && <span className="search-spinner" />}
      </div>

      {open && (
        <div className="search-results-panel">
          <div className="search-results-header">
            <span>{loading ? "検索中..." : `${results.length} 件`}</span>
            <div className="search-results-header-right">
              {splitSearchStatus && (
                <span className="search-status-text">{splitSearchStatus}</span>
              )}
              <span className="search-engine-badge">{engineLabel}</span>
            </div>
          </div>
          {results.length === 0 && !loading && query.trim() && (
            <div className="search-results-empty">一致する項目がありません</div>
          )}
          <ul className="search-results-list">
            {results.map((result, index) => (
              <li key={result.path}>
                <button
                  type="button"
                  className={`search-result-item ${index === selectedIndex ? "selected" : ""}`}
                  onClick={() => activateResult(result)}
                  onMouseEnter={() => setSelectedIndex(index)}
                >
                  {result.isDirectory ? <FolderIcon /> : <FileIcon />}
                  <div className="search-result-text">
                    <span className="search-result-name">{result.name}</span>
                    <span className="search-result-path">{result.path}</span>
                  </div>
                  {!result.isDirectory && (
                    <span className="search-result-size">{formatSize(result.size)}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
