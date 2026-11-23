# RetroCoreTracer for F-BB (RetroCoreTracer-FBB)

🌐 [English (Google Translate)](https://translate.google.com/translate?sl=ja&tl=en&u=https://github.com/sirosiro/RetroCoreTracer-FBB)

**RetroCoreTracer-FBB** は、[FPGA-BoardlessBench (F-BB)](https://github.com/sirosiro/FPGA-BoardlessBench) の **PPA 5.1 (Peripheral Plugin Architecture)** および **DPPA v1.0 (Dashboard Pane Plugin Architecture)** を実証・ドッグフーディングするために開発された、外部独立型の Z80 CPU RTL ビジュアルトレーサー＆スタジオプラグインです。

クリーンルーム（完全スクラッチ）から設計された Verilog-2001 Z80 CPU コア、C++ サイクルシミュレータ、決定論的タイムトラベル（Undo / Backstepping）エンジン、Z80 アセンブラ (`.asm`) 直接読込＆リスティング連動 Code View エンジン、動的 Intel HEX デコーダ、および Dockview に自由に配置可能な 7 個の独立した動的 UI ペイン（DPPA）を提供します。F-BB 本体のコードを 1 行も変更することなく、完全なプラグアンドプレイを実現しています。

![RetroCoreTracer for F-BB AroundView Dashboard](assets/dashboard.gif)

---

## 主な特徴 (Key Features)

1. **クリーンルーム自作 Verilog-2001 RTL (100% MIT ライセンス)**:
   - 既存の GPL / LGPL 実装（TV80 や T80 等）に一切依存せず、ゼロベースから命令デコーダ・ALU・レジスタファイルを構築。知的財産権の懸念がなく、教材・商用利用にも最適です。
   - バス光彩（Bus Glow）用プローブピンおよびスナップショット状態復元ポート（Undo ポート）をハードウェアレベルでネイティブ装備。

2. **決定論的タイムトラベル (Backstepping / Undo)**:
   - リングバッファによる `SnapshotHistory` を備え、命令サイクルごとの全レジスタ・フラグ・バス信号・PC を完全保存。
   - 実行済みのサイクルを過去方向へ巻き戻すバックステップ（タイムトラベル実行）をサポート。

3. **リアルタイム Bus Glow (バス光彩アニメーション)**:
   - MREQ, IORQ, RD, WR, M1 などの制御信号およびアドレス/データバスの活性状態を SVG で動的に可視化。
   - ズームイン/アウト・リセット機能を備えたインタラクティブなコア・キャンバス。

4. **DPPA v1.0 準拠 7 分割マルチペイン・スタジオ UI & 統合ペイン**:
   - `BroadcastChannel ('fbb_rct_sync')` および共有ステートストアを介して、全ペインが完全リアルタイムに双方向同期。
   - **RCT Controller (Top Toolbar)**: Step, Backstep, Run, Stop, Reset, クロック周波数（スピード）調整スライダー。
   - **RCT Code View**: 構造化逆アセンブルリスト（Addr, Bytes, Label, Mnemonic, Dest, Src, Comment）と実行中 PC 行の追従ハイライト。各カラム境界のマウスドラッグによる無段階列幅リサイズ機能、および F-BB ダッシュボードの「Save Layout」と連動した列幅の永続保存・復元（`fbb_layout.json` / `localStorage`）を完備。長大ラベルも被らず快適にブラウジング可能（初期幅 140px、`[Reset Cols]` ボタン付き）。
   - **RCT Core Canvas**: Bus Glow SVG 動的バス光彩アニメーション、インタラクティブ・ズーム操作。
   - **RCT Registers & Flags**: メインレジスタ (AF, BC, DE, HL)、裏レジスタ (AF', BC', DE', HL')、インデックス (IX, IY)、特殊レジスタ (SP, PC, I, R, IM)、各フラグ (S, Z, H, PV, N, C)、更新ハイライトバッジ（`[POPPED]`, `[LOADED]` 等）。
   - **RCT Stack**: Z80 規約準拠スタックポインタ（初期値 `0x0000` / プレデクリメントにより `0xFFFE..0xFFFF` に配置）、プッシュ・ポップ・サブルーチン呼出階層追従、リアルタイム Hex/ASCII インスペクタ。
   - **RCT Memory Map & Hex Viewer**: 64KB メモリアドレス空間（`0x0000`〜`0xFFFF`）の完全なフラット RAM ビジュアライザおよびリアルタイム Hex / ASCII ダンプビュー。`ORG 0x0200` などの疎なメモリ配置（`memoryMap`）のロード、および `LD (DE), A` 等の書き込みデータを即座に追跡・永続保持する差分同期エンジン（`memChanges`）を搭載。
   - **RCT Breakpoints**: PC アドレス一致（PC_MATCH）等のブレークポイント登録・管理・ヒット時自動停止。

5. **Z80 アセンブラソース (`.asm`) 直接読込＆リスティング連動 Code View (コメント・設計意図の完全保持)**:
   - `fbb lab ./plugins/RetroCoreTracer-FBB/scenario/ my_code.asm` や `./start_lab.sh` に Z80 アセンブラソース (`.asm`) を直接指定して即時実行可能。
   - オープンソースの高速 Z80 クロスアセンブラ `z80asm`（または `pasmo`）と自動連携し、1 パスでシミュレータ用 Intel HEX (`/tmp/rct_active.hex`) とリッチな構造化プログラム JSON (`/tmp/rct_active_program.json`) を同時生成。
   - 従来の「HEX 逆アセンブル」では消失していたブロック設計メモ、行コメント（`; ...`）、空行、ラベル定義を Code View 上に完全再現。コメント行はイタリック・グレー表示で全幅結合し、コードリーディング性を大幅に向上。
   - `INCLUDE "other.asm"` による複数ファイル分割・モジュール構成にも完全対応（リスティング出力の `# File ...` ヘッダー境界を自動認識し、ファイルセパレーターとして UI 描画）。
   - ラベル定義行やコメント行がステップ実行やジャンプ先の計算に干渉しない非同期パース構造を採用。
   - 従来の `.hex` 指定時も自動で構造化逆アセンブラ (`scripts/hex_to_program.py`) が起動する 100% の後方互換性を保証。
   - ラベル優先検索・16進絶対アドレスパース・相対オフセット厳密計算 `(PC + 命令長 + offset) & 0xFFFF` を備えた高精度分岐エンジン（`JR`, `JP`, `DJNZ`, `CALL`, `RET`）。
   - スタック操作（`PUSH`, `POP`）および ALU 演算（`ADD`, `SUB`, `INC`, `DEC`）の完全なフラグ・レジスタ連動。
   - 8bit/16bit 間接 `LD`（`LD A, (HL)`, `LD (DE), A`, `LD (BC), A` 等）、インデックス相対アドレッシング（`LD (IX + d), r`, `LD r, (IX + d)`, 負のインデックス `LD A, (IY - 1)` 等）、16bit レジスタペア `INC/DEC`（`HL, DE, BC, SP, IX, IY`、フラグ不変の Z80 規約準拠）、16bit 加減算（`ADC HL, ss`, `ADD HL, ss`, `SBC HL, ss`）、ビット操作命令（`BIT b, (IX + d)`, `SET b, (IX + d)`, `RES b, (IX + d)`）、10進補正（`DAA`）、裏レジスタ交換（`EX DE, HL`, `EX AF, AF'`, `EXX`）、間接分岐・トランポリン（`JP (HL)`）、スタック復元（`POP AF` による全フラグビット完全復元）など実践的な命令群を完全サポート。
   - アルゴリズム検証用プログラム `examples/rle_codec.asm`（ランレングス圧縮・展開・自己検証）および `examples/edge-case_stress_test.asm`（ジャンプテーブル、インデックス相対、ビット操作、裏レジスタ、DAA を網羅した自己検証 VM ストレステスト）を完全サポート。

6. **F-BB コア非侵襲アーキテクチャ (Zero Core Modification)**:
   - `fbb plugin install`（または `fbb plugin link`）により F-BB ルートの `./plugins/` 配下（実体: `~/.fbb/plugins/`）にプラグインとして自動登録。
   - `fbb plugin list`、`fbb plugin validate`、`fbb test`、`fbb lab`、および `./start_lab.sh` からシームレスに認識・起動。

7. **F-BB 標準 Register Monitor / Register State Tracer 完全統合**:
   - Z80 の全 17 レジスタ（Control/Status, PC, SP, AF, BC, DE, HL, IX, IY, FLAGS, AF', BC', DE', HL'）を F-BB の UIO MMIO 共有メモリ（`/tmp/vfpga_z80`）へ完全マッピング。
   - F-BB 標準の `Register Monitor` ペインおよび波形アナライザ `Register State Tracer` ペインとゼロ遅延で完全連動。

8. **TIME-TRAVEL 連動＆非破壊インスペクション・インターロック**:
   - Tracer 上の波形クリックやシークにより、`fbb_dashboard_sync` を介して Z80 の全レジスタ・フラグが過去スナップショットに自動追従。
   - 過去状態のシーク中に誤って新規スナップショットや MMIO 書き込みが再生成されるのを防ぐバックフロー・インターロックを完備。

9. **HALT 命令自動検知＆無駄なサイクル進行防止**:
   - `HALT` 命令に到達した時点で自動的にタイマーとサイクルカウントを即時停止（`CPU HALTED`）し、プログラム終了後の不要なクロック増加やトレーサー履歴の汚染を防止。

10. **GTR サブグループ化による整理された Register Monitor レイアウト**:
    - `scenario/config.gtr` にて `Control & Status`, `Main Registers`, `Alternate Registers` に論理分割し、F-BB ダッシュボード上でスクロール不要の美しいマルチカラムカード配置を実現。

---

## 4層アーキテクチャ (4-Layer Architecture)

```mermaid
graph TD
    subgraph Layer4 ["第4層: 外部検証シナリオ (scenario/)"]
        DTS["config.gtr / config.dts"]
        FW["main.c (UIO/MMIO FW)"]
        RUN["run.sh"]
    end

    subgraph Layer3 ["第3層: DPPA 動的 UI ペイン (panes/ & pane/)"]
        PANE_JSON["pane.json (x7)"]
        UI_ESM["7 Independent Panes + BroadcastChannel Sync"]
        ASM["asm_to_program.py (z80asm Listing -> HEX + JSON)"]
        DISASM["hex_to_program.py (HEX Fallback -> JSON)"]
    end

    subgraph Layer2 ["第2層: シミュレータ & ハーネス (src/)"]
        DAEMON["rct_z80_daemon (C++)"]
        HEX["hex_loader.hpp (Intel HEX)"]
        MEM["memory.hpp (64KB RAM)"]
        SNAP["snapshot_history.hpp (Undo)"]
    end

    subgraph Layer1 ["第1層: クリーンルーム RTL (rtl/)"]
        TOP["z80_top.v"]
        ALU["z80_alu.v"]
        REGS["z80_registers.v"]
        CTRL["z80_control.v"]
    end

    DTS -->|Gen VFPGA| FW
    FW -->|SHM / UIO| DAEMON
    RUN -->|ASM Direct Load| ASM
    RUN -->|HEX Fallback| DISASM
    ASM -->|Active Program JSON + Comments| UI_ESM
    ASM -->|Active Intel HEX| DAEMON
    DISASM -->|Disassembled JSON| UI_ESM
    UI_ESM -->|JSON-RPC / WebBridge| DAEMON
    DAEMON -->|Verilator C++| TOP
    TOP --> ALU
    TOP --> REGS
    TOP --> CTRL
```

- **第1層: ハードウェア RTL 層 (`rtl/`)**: Verilog-2001 準拠のクリーンルーム Z80 プロセッサコア。Verilator によるサイクル精度シミュレーションおよび実機 FPGA 合成を前提とした純粋なハードウェア記述（合成可能 RTL）。
- **第2層: シミュレータ＆ハーネス層 (`src/`)**: Verilator でコンパイルされた RTL を実用的なシミュレータとして外側から包み込む C++ ハーネス層。64KB 同期 RAM モデル、Intel HEX パーサ、決定論的タイムトラベル用リングバッファ、UNIX ソケット / JSON-RPC 通信デーモンを提供。
- **第3層: DPPA 動的ペイン層 (`panes/`, `pane/`, `scripts/`)**: F-BB ダッシュボードの Dockview にホットマウントされる React ESM コンポーネント群（7 分割ペイン＋統合ペイン）、Z80 アセンブラリスティング連動パーサ (`asm_to_program.py`)、および動的逆アセンブルスクリプト (`hex_to_program.py`)。
- **第4層: 外部検証シナリオ層 (`scenario/`)**: F-BB の GTR/DTS (`config.gtr` / `config.dts`)、C-Shim、UIO ドライバと連携するエンドツーエンド検証環境。

### 4.1 エンドツーエンドの実行データフロー

アセンブラソースコードの指定から、Verilog RTL での回路実行、そしてダッシュボードでの可視化までのデータフローは以下の通り完全に一元化されています。

```mermaid
flowchart TD
    ASM["examples/*.asm (Z80アセンブラ)"] -->|JIT自動アセンブル| HEX["/tmp/rct_active.hex (機械語バイナリ)"]
    ASM -->|構造化JSON生成| JSON["/tmp/rct_active_program.json"]

    subgraph Backend ["【バックエンド: C++ ハーネス & Verilog RTL】"]
        HEX -->|ROM領域へロード| MEM["memory.hpp (64KB RAM)"]
        DAEMON["bin/rct_z80_daemon"] -->|Verilatorクロック駆動| RTL["Verilog RTL (z80_top.v)"]
        MEM <-->|アドレス/データバス| RTL
        RTL -->|レジスタ/信号抽出| SHM["/dev/uio0 共有MMIOバス"]
    end

    subgraph Frontend ["【フロントエンド: DPPA Web UI スタジオ】"]
        JSON -->|プログラム読込| STORE["RCT Store v12 (ブラウザ内エンジン)"]
        DTS["config.dts (Devicetree SSOT)"] -->|ROM/RAM境界情報| STORE
        STORE -->|リアルタイム描画| PANES["DPPA 7ペイン (Canvas, CodeView, Regs, Memory等)"]
        STORE <-->|MMIO双方向同期| SHM
        SHM -->|時系列波形記録| TRACER["F-BB 標準 Tracer (オシロスコープ)"]
    end
```

### 4.2 第2層（シミュレータ＆ハーネス）の内部構造

第1層の Verilog RTL は、将来的な本物の FPGA チップへの合成を見据えた**純粋なハードウェア記述**です。そのため、RTL 単体には「ファイルを読み込む機能」や「時間を巻き戻す（Undo）機能」、「外部通信ソケット」を持たせず、余計なデバッグ回路による汚染を排除しています。

この「裸の CPU 回路」を取り囲み、実用的なビジュアルシミュレータとして成立させているのが **第2層（`src/`）** です。

```mermaid
flowchart TD
    subgraph Layer2 ["第2層: シミュレータ＆ハーネス (src/)"]
        HEX_LOAD["hex_loader.hpp (Intel HEX パーサ)"]
        MEM_MODEL["memory.hpp (64KB 同期 RAM / ROM保護)"]
        SNAP_BUF["snapshot_history.hpp (不変リングバッファ)"]
        DAEMON["z80_daemon.cpp / main.cpp (デーモン統括)"]

        subgraph Layer1 ["第1層: クリーンルーム Verilog RTL (rtl/)"]
            TOP["z80_top.v (Verilator C++ モデル)"]
            TOP -->|デコード| CTRL["z80_control.v (FSM)"]
            TOP -->|演算| ALU["z80_alu.v (ALU)"]
            TOP -->|保持| REGS["z80_registers.v (レジスタ)"]
        end

        HEX_LOAD -->|バイナリ配置| MEM_MODEL
        MEM_MODEL <-->|MREQ, RD, WR, バス信号| TOP
        DAEMON -->|クロック駆動| TOP
        TOP -->|プローブ信号抽出| SNAP_BUF
        SNAP_BUF -->|Backstep時の過去状態注入| TOP
    end

    EXT_HEX["/tmp/rct_active.hex"] -->|読込| HEX_LOAD
    DAEMON -->|テレメトリ通知| EXT_SHM["F-BB MMIO バス (/dev/uio0)"]
```

- **`hex_loader.hpp`**: アセンブラから生成された Intel HEX ファイルをパースし、指定番地に配置します。
- **`memory.hpp`**: Z80 が読み書きする 64KB メモリ空間の実体です。RTL が `/MREQ=0, /RD=0` をアサートするとデータを返し、`/WR=0` で書き込みを実行します。DTS で定義された ROM 領域への書き込み保護もここで判定・遮断されます。
- **`snapshot_history.hpp`**: 1 クロック進むごとに全レジスタ値および「直前に変更されたメモリの番地と元の値（Undo Diff）」を不変リングバッファに常時記録します。「Backstep（巻き戻し）」実行時は、過去のスナップショットを第1層の `restore_*` ポートへ注入してフリップフロップを過去状態へ同期させ、変更されたメモリを逆順に復元します。
- **`z80_daemon.cpp` / `main.cpp`**: これらを束ねて `./bin/rct_z80_daemon` をビルドし、バックグラウンドで Verilator RTL をサイクル駆動します。

---

## ディレクトリ構成 (Directory Structure)

```text
RetroCoreTracer-FBB/
├── ARCHITECTURE_MANIFEST.md    # 憲法・設計マニフェスト (ADR #001〜#003 収録)
├── CMakeLists.txt              # Verilator RTL + C++ ハーネス統合ビルド定義
├── fbb-plugin.json             # F-BB PPA 5.1 プラグインマニフェスト
├── README.md                   # 本ドキュメント
├── rtl/                        # クリーンルーム Verilog RTL
│   ├── README.md               # RTL アーキテクチャ・ステートマシン仕様書
│   ├── z80_top.v               # トップモジュール (プローブピン・Undoポート)
│   ├── z80_alu.v               # 8-bit ALU (S/Z/H/PV/N/C 完全フラグ演算)
│   ├── z80_registers.v         # レジスタファイル (裏レジスタ・IX/IY・プローブ)
│   └── z80_control.v           # 命令デコーダ & サイクル実行ステートマシン
├── src/                        # C++ シミュレーションハーネス & デーモン
│   ├── hex_loader.hpp          # Intel HEX ファイルパーサ
│   ├── memory.hpp              # 64KB 同期 RAM モデル
│   ├── snapshot_history.hpp    # 決定論的タイムトラベル用リングバッファ
│   ├── z80_daemon.hpp / .cpp   # JSON-RPC / テレメトリデーモン
│   └── main.cpp                # スタンドアロン CLI エントリポイント
├── panes/                      # DPPA v1.0 7 分割マルチペイン群
│   ├── rct-controller/         # 実行制御・クロックスピード調整ペイン
│   ├── rct-code-view/          # 構造化逆アセンブラ・PC追従ペイン
│   ├── rct-registers/          # レジスタ・フラグ・変更バッジインスペクタ
│   ├── rct-stack/              # スタック階層・Hex/ASCII ポップインスペクタ
│   ├── rct-memory/             # 64KB メモリマップ・Hex ビューア
│   ├── rct-canvas/             # Bus Glow SVG コアキャンバスペイン
│   └── rct-breakpoints/        # ブレークポイント管理・自動停止ペイン
├── pane/                       # DPPA v1.0 4 カラム統合スタジオ UI (単一ペイン版)
│   ├── pane.json               # 統合ペインメタデータマニフェスト
│   └── index.js                # 統合スタジオ UI (ESM React)
├── scripts/                    # ユーティリティスクリプト
│   ├── asm_to_program.py       # Z80 アセンブラ (.asm) リスティング連動パーサ & HEX/JSON 生成
│   └── hex_to_program.py       # Intel HEX 構造化逆アセンブラ & JSON 生成 (フォールバック用)
├── scenario/                   # F-BB 外部検証テストシナリオ
│   ├── config.gtr              # GTR (Z80 UIO 17仮想レジスタ・サブグループ定義)
│   ├── config.dts              # Device Tree (Z80 UIO & UART 標準ノード定義)
│   ├── main.c                  # シナリオ検証ファームウェア (17レジスタ MMIO)
│   ├── fbb_layout.json         # F-BB 標準 Register Monitor / Tracer 統合レイアウト
│   ├── CMakeLists.txt          # シナリオビルド設定
│   ├── run.sh                  # シナリオ起動ランナースクリプト
│   └── vfpga_device_config.h   # IntelliSense / clangd 用事前生成ヘッダー
└── examples/                   # テスト用 Z80 プログラム群 (ASM / Intel HEX)
    ├── fibonacci.asm           # フィボナッチ数列計算デモ アセンブラソース (設計メモ・コメント付き)
    ├── rle_codec.asm           # ランレングス圧縮 (RLE) エンコード/デコード & 自己検証テスト (ASM版)
    ├── edge-case_stress_test.asm # Z80 ミニバイトコードVM & 高度エッジケース包括ストレステスト (自己検証版)
    ├── bus_violation_test.asm  # DTS ROM/RAM バスアクセス違反・保護検証テスト (自己検証版)
    ├── bus_violation_test.hex  # バスアクセス違反・保護検証テスト (Intel HEX版)
    ├── fibonacci.hex           # フィボナッチ数列計算デモ (ループ・相対ジャンプ)
    ├── z80_loop_test.hex       # DJNZ ループカウンタ検証テスト
    ├── z80_stack_test.hex      # PUSH/POP/CALL/RET スタック呼出検証テスト
    ├── z80_long_program.hex    # 長大プログラム連続実行テスト
    ├── z80_sample.hex          # 基本命令動作確認サンプル
    └── z80_test_01_bit_block_cycle.hex # ビット・ブロック転送サイクル検証
```

---

## コード規模統計 (cloc)

プロジェクト全体の純粋なプログラム規模（Pure LOC: コメント・空行を除いた実コード行数）の測定結果です（`cloc . --exclude-dir=build,node_modules,dist,obj_dir,.git,.vscode,.gemini,brain,scratch,assets` による計測）。

```text
-----------------------------------------------------------------------------------
Language                         files          blank        comment           code
-----------------------------------------------------------------------------------
JavaScript                           8            840            199          14512
Verilog-SystemVerilog                4            274            128           2518
Python                               4            116             84           1415
Markdown                             4            135              0            579
C++                                  2             52             12            577
JSON                                10              0              0            441
Assembly                             4             87            165            318
C/C++ Header                         5             48             11            297
Bourne Shell                         1             11              6            105
CMake                                2             11              0             60
C                                    1             11              1             59
-----------------------------------------------------------------------------------
SUM:                                45           1585            606          20881
-----------------------------------------------------------------------------------
```
*(ドキュメント Markdown 等を含む総行数は 23,072 行)*

---

## ビルド & 実行方法 (Usage)

### 1. スタンドアロンでのビルドと単体テスト
Verilator と CMake を使用して、RTL のコンパイルおよびシミュレータバイナリをビルドします。

```bash
cd <RetroCoreTracer-FBBのディレクトリ>
cmake -B build
cmake --build build
```
ビルド完了後、`bin/rct_z80_daemon` が生成されます。

### 2. 単体セルフテスト（前進実行＆Backstepping）の確認
```bash
./bin/rct_z80_daemon --test
```
フィボナッチ数列プログラムのロード、前進クロックステップ実行、およびバックステップ（Undo）による過去状態復元がコンソール上で検証されます。

### 3. F-BB へのプラグイン認識と仕様検証
F-BB ルートディレクトリから、統合 CLI（`fbb`）を使用してプラグインの認識状況と適合性を確認します。

```bash
cd <FPGA-BoardlessBenchのディレクトリ>

# プラグインのインストール（未導入の場合）またはローカルリンク
# fbb plugin install https://github.com/sirosiro/RetroCoreTracer-FBB

# プラグイン一覧の表示 (Hybrid / Ready (Binary) として表示されます)
fbb plugin list

# PPA プラグイン仕様検証
fbb plugin validate ./plugins/RetroCoreTracer-FBB

# DPPA 動的ペイン仕様検証 (統合ペイン)
fbb plugin validate ./plugins/RetroCoreTracer-FBB/pane

# DPPA 動的ペイン仕様検証 (各マルチペイン)
fbb plugin validate ./plugins/RetroCoreTracer-FBB/panes/rct-code-view
fbb plugin validate ./plugins/RetroCoreTracer-FBB/panes/rct-stack
fbb plugin validate ./plugins/RetroCoreTracer-FBB/panes/rct-registers
fbb plugin validate ./plugins/RetroCoreTracer-FBB/panes/rct-controller
fbb plugin validate ./plugins/RetroCoreTracer-FBB/panes/rct-memory
fbb plugin validate ./plugins/RetroCoreTracer-FBB/panes/rct-canvas
fbb plugin validate ./plugins/RetroCoreTracer-FBB/panes/rct-breakpoints
```

### 4. F-BB テストランナーによるエンドツーエンド検証
F-BB のシミュレーションフレームワーク（C-Shim + Verilator + MMIO）を通じてシナリオを自動実行します。

```bash
fbb test ./plugins/RetroCoreTracer-FBB/scenario/
```

### 5. Web ダッシュボードによるインタラクティブ実行
F-BB ルートディレクトリから統合ランナーを起動し、ブラウザからビジュアルトレーサーを使用します。`fbb lab` または `start_lab.sh` の引数に対象の `.asm`（Z80 アセンブラソース）または `.hex`（Intel HEX）ファイルを指定することで、任意の Z80 プログラムを Code View およびシミュレータへ即時ロードして実行可能です。

```bash
# 1. Z80 アセンブラソース (.asm) を直接指定して起動 (コメントや設計メモを保持したリッチ Code View)
fbb lab ./plugins/RetroCoreTracer-FBB/scenario/ examples/fibonacci.asm
# または
./start_lab.sh ./plugins/RetroCoreTracer-FBB/scenario/ examples/fibonacci.asm

# 2. ランレングス圧縮 (RLE) エンコード/デコード＆自己検証テスト (.asm) を指定して起動
fbb lab ./plugins/RetroCoreTracer-FBB/scenario/ examples/rle_codec.asm

# 3. Z80 高度エッジケース・自己検証 VM ストレステスト (.asm) を指定して起動
fbb lab ./plugins/RetroCoreTracer-FBB/scenario/ examples/edge-case_stress_test.asm

# 4. 任意の HEX ファイル（ループテスト）を指定して起動 (従来の HEX も完全サポート)
fbb lab ./plugins/RetroCoreTracer-FBB/scenario/ examples/z80_loop_test.hex

# 5. スタック・サブルーチン呼出テストを指定して起動
fbb lab ./plugins/RetroCoreTracer-FBB/scenario/ examples/z80_stack_test.hex

# 6. 引数を省略した場合は、デフォルトでフィボナッチ数列デモ (examples/fibonacci.asm) が自動アセンブル・起動します
fbb lab ./plugins/RetroCoreTracer-FBB/scenario/
```

#### Z80 アセンブラ (`.asm`) 自動連携とリスティングモードのメリット
- **オープンソース・クロスアセンブラの自動統合 & プラグイン自律型 JIT セットアップ**:
  - ホスト上の `z80asm`（または `pasmo`）を自動検出し、実行時に 1 パスで Intel HEX とリスティング JSON を生成します。未インストールの環境であっても `scenario/run.sh` が自動検知して JIT（Just-In-Time）インストールを自律実行するため、F-BB 本体の Dockerfile を汚染することなく完全なプラグアンドプレイを実現します。
- **コメント・設計メモの完全保持**:
  - 従来の「HEX 逆アセンブル」では消失していたブロックコメント（`; ==================` など）、各命令のインラインコメント（`; loop counter` など）、および空行の構造がそのまま Code View に表示されます。
- **マルチファイル・モジュール構成 (`INCLUDE`) の透過的展開**:
  - 実践的なプロジェクトで `INCLUDE "tables.asm"` などのディレクティブを使用している場合でも、`z80asm` のリスティング展開機能により、ファイル境界（`# File ...`）を保ったまま 1 つのシームレスなプログラムビューとして統合表示されます。
- **Code View の列幅自由調整と Save Layout 連動**:
  - Code View テーブルのカラム境界（`Addr`, `Bytes`, `Label`, `Mnemonic`, `Dest`, `Src`, `Comment`）をマウスでドラッグして無段階に幅を調整可能。ダッシュボード上部の「Save Layout」ボタンをクリックすると、調整した列幅が `scenario/fbb_layout.json` に永続保存され、次回起動時にも復元されます。`[Reset Cols]` ボタンにより標準幅へのリセットも可能です。
- **64KB 全域のフラット RAM とメモリ差分同期**:
  - `0x0000`〜`0xFFFF` の全領域が読み書き可能なフラット RAM として機能します。`ORG 0x0200` などの飛び地データ（`memoryMap`）も完全にロードされ、プログラム実行によるメモリ書き込み（`0x0300` などのバッファ）も差分同期（`memChanges`）により消滅せず永続保持されます。

ブラウザで `http://localhost:8080` を開き、上部メニューの「Add-ons & Robotics」または「Custom Panes」から **RetroCoreTracer** の各ペイン（または統合スタジオペイン）を選択すると、Dockview 上にリッチスタジオ UI が展開され、指定したプログラムの逆アセンブラ行・レジスタ・スタック・メモリが自動同期されます。

---

## ライセンス (License)

本プロジェクトは **MIT License** の下で公開されています。商用・非商用問わず、誰でも自由に改変・再配布・利用することが可能です。
