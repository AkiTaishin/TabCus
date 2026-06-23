interface ToolbarProps {
  canGoBack: boolean;
  canGoForward: boolean;
  canGoUp: boolean;
  address: string;
  onBack: () => void;
  onForward: () => void;
  onUp: () => void;
  onRefresh: () => void;
  onNewFolder: () => void;
  onAddressSubmit: (path: string) => void;
  onAddressChange: (path: string) => void;
}

function BackIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <path d="M8 1L1 8l7 7V1z" />
    </svg>
  );
}

function ForwardIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <path d="M8 1v14l7-7-7-7z" />
    </svg>
  );
}

function UpIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <path d="M8 2L2 8h4v6h4V8h4L8 2z" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <path d="M13.65 2.35A7 7 0 1 0 15 8h-2a5 5 0 1 1-1.45-3.52L10 6h5V1l-1.35 1.35z" />
    </svg>
  );
}

function NewFolderIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <path d="M14.5 3H7.71l-.5-1H2.5A1.5 1.5 0 0 0 1 3.5v9A1.5 1.5 0 0 0 2.5 14h11a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 14.5 3zm-.5 9H2.5V4h4.29l.5 1h6.71v7z" />
      <path d="M8 6v2H6v1h2v2h1V9h2V8H9V6H8z" />
    </svg>
  );
}

export default function Toolbar({
  canGoBack,
  canGoForward,
  canGoUp,
  address,
  onBack,
  onForward,
  onUp,
  onRefresh,
  onNewFolder,
  onAddressSubmit,
  onAddressChange,
}: ToolbarProps) {
  return (
    <div className="pane-toolbar">
      <button
        className="nav-btn"
        disabled={!canGoBack}
        onClick={onBack}
        title="戻る (Alt+← / マウス戻る)"
      >
        <BackIcon />
      </button>
      <button
        className="nav-btn"
        disabled={!canGoForward}
        onClick={onForward}
        title="進む (Alt+→ / マウス進む)"
      >
        <ForwardIcon />
      </button>
      <button
        className="nav-btn"
        disabled={!canGoUp}
        onClick={onUp}
        title="上の階層へ (Alt+↑)"
      >
        <UpIcon />
      </button>
      <button className="nav-btn" onClick={onRefresh} title="更新 (F5)">
        <RefreshIcon />
      </button>
      <button className="nav-btn" onClick={onNewFolder} title="新しいフォルダ (Ctrl+Shift+N)">
        <NewFolderIcon />
      </button>
      <input
        className="address-bar"
        type="text"
        value={address}
        onChange={(e) => onAddressChange(e.target.value)}
        onClick={(e) => e.currentTarget.select()}
        onFocus={(e) => e.currentTarget.select()}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            onAddressSubmit(address);
          }
        }}
      />
    </div>
  );
}
