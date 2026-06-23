import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PaneState, SplitLayout } from "./types";
import FavoritesSidebar from "./components/FavoritesSidebar";
import LayoutToolbar from "./components/LayoutToolbar";
import SearchBar from "./components/SearchBar";
import SplitLayoutView from "./components/SplitLayoutView";

function createPane(id: string, homePath: string): PaneState {
  return {
    id,
    currentPath: homePath,
    history: [homePath],
    historyIndex: 0,
  };
}

const PANE_COUNT: Record<SplitLayout, number> = {
  single: 1,
  horizontal2: 2,
  vertical2: 2,
  grid2x2: 4,
};

export default function App() {
  const [layout, setLayout] = useState<SplitLayout>("single");
  const [homePath, setHomePath] = useState("C:\\Users");
  const [panes, setPanes] = useState<PaneState[]>([]);
  const [focusedPaneId, setFocusedPaneId] = useState("pane-0");
  const [ready, setReady] = useState(false);
  const lastMouseNavAt = useRef(0);

  useEffect(() => {
    window.electronAPI.getHomePath().then((home) => {
      setHomePath(home);
      const initial = createPane("pane-0", home);
      setPanes([initial]);
      setFocusedPaneId("pane-0");
      setReady(true);
    });
  }, []);

  const focusedPane = useMemo(
    () => panes.find((p) => p.id === focusedPaneId) ?? panes[0],
    [panes, focusedPaneId]
  );

  const navigateFocusedPane = useCallback(
    (path: string) => {
      setPanes((prev) =>
        prev.map((p) => {
          if (p.id !== focusedPaneId) return p;
          if (p.currentPath === path) return p;
          const newHistory = p.history.slice(0, p.historyIndex + 1);
          newHistory.push(path);
          return {
            ...p,
            currentPath: path,
            history: newHistory,
            historyIndex: newHistory.length - 1,
          };
        })
      );
    },
    [focusedPaneId]
  );

  const navigateFocusedPaneBack = useCallback(() => {
    setPanes((prev) =>
      prev.map((p) => {
        if (p.id !== focusedPaneId) return p;
        if (p.historyIndex <= 0) return p;
        const newIndex = p.historyIndex - 1;
        return {
          ...p,
          currentPath: p.history[newIndex],
          historyIndex: newIndex,
        };
      })
    );
  }, [focusedPaneId]);

  const navigateFocusedPaneForward = useCallback(() => {
    setPanes((prev) =>
      prev.map((p) => {
        if (p.id !== focusedPaneId) return p;
        if (p.historyIndex >= p.history.length - 1) return p;
        const newIndex = p.historyIndex + 1;
        return {
          ...p,
          currentPath: p.history[newIndex],
          historyIndex: newIndex,
        };
      })
    );
  }, [focusedPaneId]);

  const runMouseNav = useCallback(
    (direction: "back" | "forward") => {
      const now = Date.now();
      if (now - lastMouseNavAt.current < 150) return;
      lastMouseNavAt.current = now;
      if (direction === "back") navigateFocusedPaneBack();
      else navigateFocusedPaneForward();
    },
    [navigateFocusedPaneBack, navigateFocusedPaneForward]
  );

  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable;
    };

    const handleMouseNav = (e: MouseEvent) => {
      if (e.button !== 3 && e.button !== 4) return;
      if (isTypingTarget(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      runMouseNav(e.button === 3 ? "back" : "forward");
    };

    window.addEventListener("mousedown", handleMouseNav, true);
    window.addEventListener("mouseup", handleMouseNav, true);
    window.addEventListener("auxclick", handleMouseNav, true);
    return () => {
      window.removeEventListener("mousedown", handleMouseNav, true);
      window.removeEventListener("mouseup", handleMouseNav, true);
      window.removeEventListener("auxclick", handleMouseNav, true);
    };
  }, [runMouseNav]);

  useEffect(() => {
    return window.electronAPI.onAppNavigate((direction) => {
      runMouseNav(direction);
    });
  }, [runMouseNav]);

  const handleLayoutChange = useCallback(
    (newLayout: SplitLayout) => {
      const count = PANE_COUNT[newLayout];
      setPanes((prev) => {
        const next: PaneState[] = [];
        for (let i = 0; i < count; i++) {
          if (prev[i]) {
            next.push(prev[i]);
          } else {
            next.push(createPane(`pane-${i}`, homePath));
          }
        }
        return next;
      });
      setLayout(newLayout);
    },
    [homePath]
  );

  const handleUpdatePane = useCallback((updated: PaneState) => {
    setPanes((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  }, []);

  const handleOpenFile = useCallback(async (filePath: string) => {
    await window.electronAPI.openPath(filePath);
  }, []);

  if (!ready) {
    return (
      <div className="app">
        <div className="file-list-empty">起動中...</div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <span className="app-title">Split Explorer</span>
        <LayoutToolbar layout={layout} onLayoutChange={handleLayoutChange} />
        <div className="app-header-spacer" />
        <SearchBar onNavigate={navigateFocusedPane} onOpenFile={handleOpenFile} />
      </header>
      <main className="app-body">
        <FavoritesSidebar
          currentPath={focusedPane?.currentPath ?? homePath}
          onNavigate={navigateFocusedPane}
        />
        <div className="app-content">
          <SplitLayoutView
            panes={panes}
            focusedPaneId={focusedPaneId}
            layout={layout}
            onFocusPane={setFocusedPaneId}
            onUpdatePane={handleUpdatePane}
          />
        </div>
      </main>
      <footer className="status-bar">
        レイアウト: {layout} | フォーカス: {focusedPaneId}
      </footer>
    </div>
  );
}
