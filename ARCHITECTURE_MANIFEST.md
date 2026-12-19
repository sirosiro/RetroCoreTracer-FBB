# Architecture Manifest: RetroCoreTracer for F-BB (RetroCoreTracer-FBB)

## Part 1: このマニフェストの取扱説明書 (Guide)

### 1.1 目的 (Purpose)
本マニフェストは、**Core-Intent Prompting (CIP)** フレームワークに基づき、**RetroCoreTracer for F-BB (`RetroCoreTracer-FBB`)** の根本的な設計理念、アーキテクチャ境界、通信規約、およびライセンス戦略を定義する「プロジェクトの憲法」である。

### 1.2 憲章の書き方 (Guidelines)
- 設計理念・ADR と現行実装境界（JS ステップエンジン vs C++ Daemon）を明確に分離し、乖離を作らない。
- 機能変更・バグ修正時は必ず本マニフェストと自動回帰テスト（`tests/test_z80_regression.py`）を同期更新する。

### 1.3 リスクと対策 (Risks and Mitigations)
- **ライセンス汚染**: 外部 GPL/LGPL コアを流用せず、クリーンルーム Verilog-2001 自作で MIT を維持する。
- **JS ペイン間重複による乖離**: 共通ストア・エンジンは `panes/rct-controller/z80_core.js` に一元化する。
- **終了時ハング・状態残留**: `z80_daemon.cpp` の `sigaction`（`SA_RESTART` 無効）+ `poll()` 設計を維持する。

---

## Part 2: マニフェスト本体 (Content)

どんなに軽微な実装・変更であっても、本マニフェストの原則および ADR に反してはならない。

---

## 1. 核となる設計理念 (Core Intent & Philosophy)

1. **「計算の本質を可視化する (Visualizing the Essence of Computation)」**:
   単なる命令シミュレーションにとどまらず、Verilog HDL によるサイクル正確なハードウェア回路（RTL）の動作、アドレス・データバスの信号伝播（Bus Glow）、レジスタとフラグの微細な変化を一切の妥協なく可視化する。
2. **時間を巻き戻すタイムトラベル・デバッグ (Deterministic Time-Travel & Backstepping)**:
   実機の FPGA やシリコンチップでは不可能な「過去への巻き戻し（Undo / Backstep）」を、不変スナップショット履歴バッファにより決定論的かつ 100% の精度で実現する。
3. **F-BB PPA & DPPA v1.0 のリファレンス実装 (Zero-Touch & Zero-Build)**:
   F-BB 本体のコードを 1 行も改変せず、完全な外部リポジトリとして「ハードウェアエミュレーション（PPA）」と「リッチな動的スタジオ UI（DPPA）」をシームレスに結合する。
4. **知財の完全なクリーンルーム開発 (Clean-Room License Strategy)**:
   外部の GPL/LGPL コア（T80, A-Z80 等）のコード混入を一切排除し、主要命令から第一原理に基づいて自作することで、100% クリーンな MIT ライセンスを維持する。

---

## 2. 疎結合 4 層アーキテクチャ (4-Layer Decoupled Architecture)

本システムは、各層が独立して開発・単体テスト・差し替えができるよう、以下の 4 層に完全分離される。

```text
┌────────────────────────────────────────────────────────────────────────┐
│ [Layer 1: Verilog RTL Core] (rtl/)                                     │
│  Pure Verilog-2001 Z80 Core (z80_top.v, z80_alu.v, z80_registers.v,    │
│  z80_control.v) - Bus Glow / Snapshot 用の内部信号をトップポート抽出    │
└──────────────────────────────────▲─────────────────────────────────────┘
                                   │ クロック駆動 & プローブ端子評価
┌──────────────────────────────────▼─────────────────────────────────────┐
│ [Layer 2: C++ Simulator Daemon] (src/)                                 │
│  Verilator Harness, 64KB Memory配列, Intel HEX Loader, SnapshotHistory │
│  UNIX Domain Socket サーバー (/tmp/rct_z80.sock) & MMIO 同期            │
└──────────────────────────────────▲─────────────────────────────────────┘
                                   ┆ 将来統合予定: JSON-RPC / WebBridge
┌──────────────────────────────────▼─────────────────────────────────────┐
│ [Layer 3: DPPA Web Studio] (panes/ & pane/)                            │
│  React 19 / Dockview / Canvas. Zero-Build Native ES Module.            │
│  Controller (+現行 JS ステップエンジン), CodeView, Registers, Stack,    │
│  Memory, CoreCanvas, Breakpoints -> F-BB mmio:write 直接同期           │
└────────────────────────────────────────────────────────────────────────┘
┌────────────────────────────────────────────────────────────────────────┐
│ [Layer 4: Standalone Scenario] (scenario/)                             │
│  config.gtr / config.dts (GTR / Device Tree), run.sh (Standalone Launcher) │
│  F-BB の fbb lab / ./start_lab.sh <path>/scenario/ から起動可能         │
└────────────────────────────────────────────────────────────────────────┘
```

### 2.1 DPPA モジュラーペイン群 (panes/ & pane/)
F-BB Dockview ワークスペースに対応した 7 つの独立特化型ペインと、共通モジュール `panes/rct-controller/z80_core.js`（共有状態ストア `window.__RCT_STORE__`、`getRctStore` / `useRctStore({ skipTurboTicks })`、および現行のブラウザ内 JS ステップエンジンを内蔵）：
1. `rct-controller`: 実行制御卓 (Run/Pause, Step, Backstep, ステップ間隔調整スライダー `0〜1000ms`, リセット)
2. `rct-code-view`: アセンブリ構造化表示・8列リスト・PC 追従コードビュー
3. `rct-canvas`: ハードウェア回路・バス信号伝播 (Bus Glow) アニメーションキャンバス
4. `rct-registers`: Z80 主/副レジスタセット (AF, BC, DE, HL, AF', BC', DE', HL', IX, IY, SP, PC、C++ Daemon 側で実測同期・Undo 復元対応済みの `I, R, IM, IFF1, IFF2`) およびフラグビット表示
5. `rct-memory`: `config.dts` (`ROM0 RO` / `Unmapped` / `RAM0 RW`) メモリマップ可視化・64KB Hex/ASCII ビューア
6. `rct-stack`: スタックポインタ (`SP`) 追従 64KB Hex/ASCII ダンプ & `TOS Word [SP]` / `Stack Depth` ビュー
7. `rct-breakpoints`: PC 条件ブレークポイント管理
- `retro-core-tracer` (`pane/`): `z80_core.js` を利用する統合型オールインワンペイン

### 2.2 F-BB ダッシュボード時刻同期・安全ガード (`fbb_dashboard_sync`)
F-BB 本体の `BroadcastChannel('fbb_dashboard_sync')` を全 RCT ペインが購読する。
F-BB 側で過去スナップショットをタイムトラベル閲覧中（`!isLive`）は、RCT 側の全ペインに `[TIME-TRAVELING]` バッジを表示して過去状態に表示を連動させるとともに、RTL シミュレーションを進行・巻き戻すボタン（Step, Backstep, Run）を無効化（Disabled）し、シミュレーション状態と表示状態の乖離を構造的に防止する。

---

## 3. 通信プロトコル規約 (現行 F-BB MMIO 同期 ＆ 将来統合 C++ Daemon IPC)

> [!NOTE]
> **現行構成と将来統合予定について**:
> 現在の DPPA Web UI（Layer 3）はブラウザ内 JS ステップエンジンが単独で命令実行し、`window.FBB.socket.emit('mmio:write' / 'mmio:write_batch')` 経由で F-BB サーバーの `vfpga_z80` MMIO 空間へ直接同期しています。Layer 2 の C++ デーモン（`bin/rct_z80_daemon`）は UNIX ドメインソケット `/tmp/rct_z80.sock` 上で `step` / `backstep` / `reset` コマンドを受け付けて `CpuSnapshot` JSON を返却する独立バックエンドとして稼働中であり、**UI ↔ C++ Daemon 間の JSON-RPC / WebBridge 接続統合は将来フェーズで実施予定**です。

### 3.1. C++ Daemon 現行受信コマンド（`/tmp/rct_z80.sock`）と将来拡張予定
```json
// 現行 z80_daemon.cpp で文字列一致受付済み:
{ "cmd": "step" }
{ "cmd": "backstep" }
{ "cmd": "reset" }
// 上記以外の入力（例: { "cmd": "state" }）では current_state().to_json() を返却
// 将来フェーズで実装・UI接続予定: run / stop / load_hex / set_breakpoint / remove_breakpoint
```

### 3.2. C++ Daemon テレメトリ出力形式 (`CpuSnapshot::to_json`)
```json
{
  "type": "telemetry",
  "step": 42,
  "cycles": 128,
  "pc": "0x000A",
  "prefix": "0xDD",
  "opcode": "0x7E",
  "executed_mnemonic": "LD A,(IX+05H)",
  "registers": {
    "af": "0x0000", "bc": "0x0000", "de": "0x0000", "hl": "0x0000",
    "af_alt": "0x5500", "bc_alt": "0x0000", "de_alt": "0x0000", "hl_alt": "0x0000",
    "ix": "0x1234", "iy": "0x0000", "sp": "0x0000", "pc": "0x000A",
    "i": "0x42", "r": "0x0A", "im": 2, "iff1": true, "iff2": true
  },
  "flags": { "s": 0, "z": 0, "h": 0, "pv": 0, "n": 0, "c": 0 },
  "bus": {
    "addr": "0x1239",
    "data_in": "0x55",
    "data_out": "0x00",
    "mreq_n": 0,
    "iorq_n": 1,
    "rd_n": 0,
    "wr_n": 1,
    "m1_n": 1,
    "active": 1
  },
  "halted": false
}
```

### 3.3. F-BB 共通 MMIO バス結合仕様 (`config.gtr`)
F-BB 標準の「Registers ペイン」および「Tracer ペイン（オシロスコープ波形）」へ Z80 状態を供給するため、以下の MMIO レジスタマップを `scenario/config.gtr` に定義・同期する：
```dts
&vfpga_z80 {
    registers =
        /* Control & Status */
        "CTRL   @ 0x00",
        "STATUS @ 0x04",
        "CMD    @ 0x08",
        "CYCLES @ 0x0C",

        /* Main Registers */
        "PC     @ 0x10",
        "SP     @ 0x14",
        "AF     @ 0x18",
        "BC     @ 0x1C",
        "DE     @ 0x20",
        "HL     @ 0x24",
        "IX     @ 0x28",
        "IY     @ 0x2C",
        "FLAGS  @ 0x30",

        /* Alternate Registers */
        "AF_ALT @ 0x34",
        "BC_ALT @ 0x38",
        "DE_ALT @ 0x3C",
        "HL_ALT @ 0x40";
};
```

---

## 4. タイムトラベル（Undo / Backstep）の決定論仕様

1. **履歴管理クラス (`SnapshotHistory`)**:
   C++ ハーネス側（`src/snapshot_history.hpp`）では過去最大 1,000 ステップ分の `checkpoints_` および 2,000 件の `history_`（レジスタ状態、サイクル数、直前のメモリ書き換え差分 `Undo Diff`）を保持する。
2. **タイムライン操作の実態と将来統合目標（Append-Only Monotonic Timeline）**:
   `backstep` 実行時：
   - **C++ ハーネス側 (`SnapshotHistory::record_backstep`)**: 復元後の状態を `history_` 末尾へ追記する一方、`checkpoints_` からは直前点を `pop_back()` し、メモリ差分（Undo Diff）の逆書き込みと RTL `restore_*` ポート注入を実行する。
   - **現行ブラウザ JS エンジン側 (`panes/rct-controller/z80_core.js`)**: 現状は `state.history.pop()` による巻き戻し実装となっており、UI と `rct_z80_daemon` の統合フェーズにて完全非破壊追記型の時間軸管理へ統一予定。
   - **C++ Daemon ライフサイクル・終了契約 (`src/z80_daemon.cpp`)**: `sigaction`（`sa_flags = 0`、`SA_RESTART` 無効）による `SIGINT`/`SIGTERM` ハンドリング、`SIGPIPE` 無視、および `poll(&pfd, 1, 200)` による `accept()` 待機保護を実装。終了時にソケットを確実に `unlink` し、`scenario/run.sh` の `EXIT` trap からの即時クリーン停止を保証する。
   - **自動回帰テストスイート (`tests/test_z80_regression.py`)**: ED 命令（`LD`/`RETI`）、連続 Backstep メモリ Undo、`asm_to_program.py`、`RCT-5`（`SBC` H フラグ・`LD H/L,(IX+d)`・`RETI` IFF2）、および `CIP-3`（`I/R/IM/IFF1/IFF2` 実測・復元）を全 5 テストで自動検証する。
   - 復元後のレジスタ値を MMIO（`vfpga_z80`）へ反映し、F-BB の `traceHistory` に新しい時系列点として記録させる。

---

## 5. 機械可読インテント記法 (Machine-Readable Intent Tags)

CIP の規範に基づき、RTL・C++ ハーネス・DPPA プラグイン JS ペイン・スクリプト・回帰テストを含む全主要手書きファイルへ以下の機械可読インテントタグを付与する：

- `// @intent:responsibility <責務の説明>`: そのモジュールが何を担い、何を担わないか。
- `// @intent:observability <信号プローブの意図>`: Bus Glow やトレーサー用にどの信号をどう公開しているか。
- `// @intent:state-machine <状態遷移の説明>`: FSM の設計意図と例外処理。
- `// @intent:undo-snapshot <巻き戻し境界>`: スナップショットの取得契機と復元保証。

---

## 6. アーキテクチャ決定記録 (Architecture Decision Records - ADR)

### ADR #001: クリーンルーム Verilog RTL による Z80 段階的自作
- **Status:** 承認済 (Accepted)
- **Context:** T80 (LGPL) や A-Z80 (GPL) などの既存コア流用はライセンス汚染リスクがあり、また内部信号抽出が極めて困難である。
- **Decision:** 純粋な Verilog-2001 によるクリーンルーム自作を採用。主要命令（NOP, LD, ALU, Branch, Stack, I/O）から段階的に実装し、100% MIT ライセンスを維持する。

### ADR #002: 不変リングバッファによる決定論的タイムトラベル
- **Status:** 承認済 (Accepted)
- **Context:** 実機 FPGA の最大弱点である「行き過ぎたデバッグのやり直し不可」を克服する。
- **Decision:** C++ デーモン側にスナップショット履歴リングバッファを設け、メモリ Undo 差分とレジスタ直接注入による完全なタイムトラベルを実現する。

### ADR #003: F-BB 本体リポジトリへの侵入ゼロ（完全外部シナリオ起動）
- **Status:** 承認済 (Accepted)
- **Context:** F-BB のリポジトリを一切汚さず、PPA/DPPA のサードパーティ開発者体験を実証する。
- **Decision:** シナリオ（`config.gtr`, `config.dts`, `run.sh`）は `RetroCoreTracer-FBB/scenario/` に自己完結させ、`./start_lab.sh <path>/scenario/` で直接起動する。

### ADR #004: F-BB 標準 Tracer 連携と非破壊追記型タイムトラベル（Append-Only Time-Travel & UI Guard）
- **Status:** 承認済 (Accepted)
- **Context:** F-BB 標準の Tracer ペイン（オシロスコープ波形）で Z80 レジスタが可視化されず、またタイムトラベル操作が RCT 独自 Backstep と二重化して画面内の時間軸不整合を招いていた。
- **Decision:** `config.gtr` に Z80 主要内部レジスタを MMIO マッピングして F-BB 側に履歴管理を一本化（Single Source of Truth 化）。Backstep は原則として履歴の連続性と実験トレーサビリティを保つ設計とし（※現行 JS UI 側は暫定 `state.history.pop()`、C++ デーモン側は `history_` 追記＋`checkpoints_.pop_back()` 実装であり、UI/デーモン統合時に完全追記型へ統一予定）、F-BB タイムトラベル閲覧中は RCT ペインにバッジを表示し、シミュレータ操作ボタンを無効化（UI Guard）して状態乖離を防止する。
