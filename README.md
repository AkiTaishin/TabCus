# Split Explorer

Tablacus Explorer の [Split アドオン](https://tablacus.github.io/wiki/addons/split.html) を参考にした、分割表示対応の Windows ファイルエクスプローラーです。

## 機能

- **分割レイアウト**（Tablacus Explorer の Split アドオンと同様）
  - 単一ペイン
  - 2ペイン（左右）
  - 2ペイン（上下）
  - 2×2 ペイン
- **各ペイン独立操作**
  - 戻る / 進む / 上の階層へ / 更新
  - アドレスバーによるパス直接入力
  - フォルダツリー
  - ファイル一覧（詳細表示）
- **リサイズ可能なスプリッター** — ペイン間の境界をドラッグしてサイズ調整

## 技術スタック

- Electron
- React + TypeScript
- Vite
- react-resizable-panels

## セットアップ

```bash
npm install
```

## アプリケーションとして実行（推奨）

CMD ウィンドウを表示せず、独立したプロセスとして起動できます。

### 1. ビルド（初回のみ）

```bash
npm run electron:build
```

ビルド後、次のファイルが生成されます。

| ファイル | 説明 |
|---|---|
| `release\win-unpacked\Split Explorer.exe` | 展開済み実行ファイル（ダブルクリックで起動） |
| `release\SplitExplorer-1.0.0-portable.exe` | ポータブル版（単一 exe、インストール不要） |

### 2. 起動方法

**方法 A（最も簡単）** — エクスプローラーで以下をダブルクリック:

```
release\win-unpacked\Split Explorer.exe
```

> **起動しない場合**: タスクマネージャーで「Split Explorer」プロセスが残っていないか確認し、残っていれば終了してから再度起動してください（以前の起動失敗時にゾンビプロセスが残ることがあります）。

**方法 B** — プロジェクト直下の `Split Explorer.vbs` をダブルクリック  
（CMD は一切表示されません）

**方法 C** — ビルド済みの場合、ターミナルから起動しても CMD に依存しません:

```bash
npm start
```

## 開発モード（開発者向け）

```bash
npm run electron:dev
```

## 配布用ビルド

```bash
npm run electron:build
```

## Split Search との連携（Everything 代替）

[Split Search](../split-search) は Everything の代替となるファイルインデクサーです。

### 使い方

1. **Split Search をビルド＆起動**
   ```bash
   cd ../split-search
   npm install
   npm run electron:pack
   release\win-unpacked\Split Search.exe
   ```
2. トレイに常駐し、初回は自動でインデックス作成が始まります
3. Split Explorer の検索で「**Split Search**」バッジが表示されれば連携成功

### 検索の優先順位

1. **Everything**（インストール済みかつ起動中）
2. **Split Search**（起動中）
3. **標準検索**（フォールバック）

Split Search が未起動の場合、検索バー横の「**Split Search 起動**」ボタンから起動できます。

1. 画面上部のレイアウトボタンで分割モードを切り替えます
2. 各ペインで独立してフォルダを閲覧できます
3. ペインをクリックするとフォーカスが移り、青い枠で表示されます
4. スプリッターをドラッグしてペインサイズを調整できます
