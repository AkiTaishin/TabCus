import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import type { PaneState } from "../types";
import ExplorerPane from "./ExplorerPane";

interface SplitLayoutViewProps {
  panes: PaneState[];
  focusedPaneId: string;
  layout: "single" | "horizontal2" | "vertical2" | "grid2x2";
  onFocusPane: (id: string) => void;
  onUpdatePane: (pane: PaneState) => void;
}

function renderPane(
  pane: PaneState,
  focusedPaneId: string,
  onFocusPane: (id: string) => void,
  onUpdatePane: (pane: PaneState) => void
) {
  return (
    <ExplorerPane
      key={pane.id}
      pane={pane}
      focused={pane.id === focusedPaneId}
      onFocus={() => onFocusPane(pane.id)}
      onUpdate={onUpdatePane}
    />
  );
}

export default function SplitLayoutView({
  panes,
  focusedPaneId,
  layout,
  onFocusPane,
  onUpdatePane,
}: SplitLayoutViewProps) {
  const pane0 = panes[0];
  const pane1 = panes[1] ?? panes[0];
  const pane2 = panes[2] ?? panes[0];
  const pane3 = panes[3] ?? panes[0];

  if (layout === "single") {
    return (
      <div className="split-container">
        {renderPane(pane0, focusedPaneId, onFocusPane, onUpdatePane)}
      </div>
    );
  }

  if (layout === "horizontal2") {
    return (
      <div className="split-container">
        <PanelGroup direction="horizontal" className="panel-group">
          <Panel defaultSize={50} minSize={20} className="panel">
            {renderPane(pane0, focusedPaneId, onFocusPane, onUpdatePane)}
          </Panel>
          <PanelResizeHandle className="resize-handle" />
          <Panel defaultSize={50} minSize={20} className="panel">
            {renderPane(pane1, focusedPaneId, onFocusPane, onUpdatePane)}
          </Panel>
        </PanelGroup>
      </div>
    );
  }

  if (layout === "vertical2") {
    return (
      <div className="split-container">
        <PanelGroup direction="vertical" className="panel-group">
          <Panel defaultSize={50} minSize={20} className="panel">
            {renderPane(pane0, focusedPaneId, onFocusPane, onUpdatePane)}
          </Panel>
          <PanelResizeHandle className="resize-handle" />
          <Panel defaultSize={50} minSize={20} className="panel">
            {renderPane(pane1, focusedPaneId, onFocusPane, onUpdatePane)}
          </Panel>
        </PanelGroup>
      </div>
    );
  }

  return (
    <div className="split-container">
      <PanelGroup direction="vertical" className="panel-group">
        <Panel defaultSize={50} minSize={15} className="panel">
          <PanelGroup direction="horizontal" className="panel-group">
            <Panel defaultSize={50} minSize={15} className="panel">
              {renderPane(pane0, focusedPaneId, onFocusPane, onUpdatePane)}
            </Panel>
            <PanelResizeHandle className="resize-handle" />
            <Panel defaultSize={50} minSize={15} className="panel">
              {renderPane(pane1, focusedPaneId, onFocusPane, onUpdatePane)}
            </Panel>
          </PanelGroup>
        </Panel>
        <PanelResizeHandle className="resize-handle" />
        <Panel defaultSize={50} minSize={15} className="panel">
          <PanelGroup direction="horizontal" className="panel-group">
            <Panel defaultSize={50} minSize={15} className="panel">
              {renderPane(pane2, focusedPaneId, onFocusPane, onUpdatePane)}
            </Panel>
            <PanelResizeHandle className="resize-handle" />
            <Panel defaultSize={50} minSize={15} className="panel">
              {renderPane(pane3, focusedPaneId, onFocusPane, onUpdatePane)}
            </Panel>
          </PanelGroup>
        </Panel>
      </PanelGroup>
    </div>
  );
}
