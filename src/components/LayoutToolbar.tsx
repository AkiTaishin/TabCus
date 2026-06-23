import type { FC } from "react";
import type { SplitLayout } from "../types";

interface LayoutToolbarProps {
  layout: SplitLayout;
  onLayoutChange: (layout: SplitLayout) => void;
}

function SingleIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <rect x="1" y="1" width="14" height="14" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function Horizontal2Icon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <rect x="1" y="1" width="6" height="14" rx="0.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <rect x="9" y="1" width="6" height="14" rx="0.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

function Vertical2Icon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <rect x="1" y="1" width="14" height="6" rx="0.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <rect x="1" y="9" width="14" height="6" rx="0.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

function Grid2x2Icon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <rect x="1" y="1" width="6" height="6" rx="0.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <rect x="9" y="1" width="6" height="6" rx="0.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <rect x="1" y="9" width="6" height="6" rx="0.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <rect x="9" y="9" width="6" height="6" rx="0.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

const layouts: { id: SplitLayout; icon: FC; title: string }[] = [
  { id: "single", icon: SingleIcon, title: "単一ペイン" },
  { id: "horizontal2", icon: Horizontal2Icon, title: "2ペイン（左右）" },
  { id: "vertical2", icon: Vertical2Icon, title: "2ペイン（上下）" },
  { id: "grid2x2", icon: Grid2x2Icon, title: "2×2ペイン" },
];

export default function LayoutToolbar({ layout, onLayoutChange }: LayoutToolbarProps) {
  return (
    <div className="layout-toolbar">
      {layouts.map(({ id, icon: Icon, title }) => (
        <button
          key={id}
          className={`layout-btn ${layout === id ? "active" : ""}`}
          onClick={() => onLayoutChange(id)}
          title={title}
        >
          <Icon />
        </button>
      ))}
    </div>
  );
}
