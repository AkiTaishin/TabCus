import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const candidates = [
  join(root, "release-out", "win-unpacked", "Split Explorer.exe"),
  join(root, "release-out", "Split Explorer.exe"),
];

const exePath = candidates.find((p) => existsSync(p));

if (!exePath) {
  console.error(
    "実行ファイルが見つかりません。先に npm run electron:build を実行してください。"
  );
  process.exit(1);
}

const child = spawn(exePath, [], {
  detached: true,
  stdio: "ignore",
  windowsHide: true,
});

child.unref();
