# RCT-FBB I/O ペリフェラル拡充・ハードウェア割り込みおよび Z80 プリエンプティブ Mini-RTOS 実装ロードマップ
(RCT-I/O & Peripheral Expansion and Z80 Preemptive Mini-RTOS Roadmap)

**文書ID**: `RCT-ROADMAP-2026-IO-RTOS`  
**対象リポジトリ**: `RetroCoreTracer-FBB` / `FPGA-BoardlessBench`  
**策定日**: 2026-11-19  
**準拠規約**: PPA 5.1 (Peripheral Plugin Architecture) / DPPA v1.0 (Dashboard Pane Plugin Architecture) / CIP Framework  

---

## 1. 背景と目的 (Vision & Intent)

### 1.1 単なる CPU トレーサーから「システム級レトロコンピューティング＆OS実験環境」へ
これまでの RetroCoreTracer-FBB は、Z80 CPU のクリーンルーム Verilog RTL (`rtl/z80_*.v`)＋C++ ハーネス (`rct_z80_daemon`、※ブロック I/O `INI/OUTI` 等の一部 `ED` 命令は NOP フォールバック) の構築と、DPPA 7 分割マルチペイン（現行はブラウザ内 JS ステップエンジン＋F-BB MMIO 同期、`rct_z80_daemon` との直接連携は将来統合予定）によるタイムトラベル可視化を実現しました。

しかし、実際の組み込みコンピュータやレトロゲーム機（Game Boy, MSX, Game Gear, PC-8801 等）の本質は、CPU 単体の計算にとどまらず、**「I/O ポート」と「非同期ハードウェア割り込み（`/INT`）」を介した外部世界との相互作用**にあります。

### 1.2 ユーザー着想：Z80 プリエンプティブ Mini-RTOS の創出
ユーザーから以下の極めて本質的な着想が提示されました：
> *「タイマー割り込みができた時点でレジスタ退避と復帰ができたら、もしかしたら Z80 用の簡易版リアルタイムOSみたいなのが作れるんじゃないか？ もしできるならその OS の作成もロードマップの過程に取り込んでみては？」*

この着想はまさに、F-BB の開発理念である「計算の本質の可視化」の頂点に位置するテーマです。
ハードウェアタイマーが周期的なパルスを発行し、CPU が実行中のタスクを中断して全コンテキストをスタックへ退避、タスク制御ブロック（TCB）のスタックポインタを切り替えて次のタスクを再開する——この**「マルチタスク OS のプリエンプション（コンテキストスイッチ）のメカニズム」**を、RCT-FBB のスタックペイン、レジスタペイン、および Bus Glow キャンバス上で 1 サイクル単位でリアルタイムに目撃できる学習・研究環境を実現します。

さらにその先には、PSG 音源（AY-3-8910）、仮想ゲームパッド、タイル型液晶ディスプレイ（VDP）を段階的に拡張し、最終的に**「ゲームボーイ（SM83）」「MSX 1」「ゲームギア」を F-BB 上で完全再現・動作させる**グランドロードマップへと繋げていきます。

---

## 2. 7 段階の進化ロードマップ概要 (7-Stage Evolution Overview)

```mermaid
flowchart TD
    subgraph PhaseA ["【第1期: 割り込みコア＆リアルタイムOS基盤】"]
        Step1["Step 1: ハードウェア割り込み (/INT, IM 1, RETI)"]
        Step2["Step 2: プログラマブル周期タイマー (Timer Peripheral)"]
        Step3["Step 3: Z80 プリエンプティブ Mini-RTOS (Preemptive Kernel)"]
    end

    subgraph PhaseB ["【第2期: レトロペリフェラル＆マルチメディア】"]
        Step4["Step 4: AY-3-8910 / YM2149 PSG 音源 & Web Audio"]
        Step5["Step 5: 仮想ゲームパッド (Joypad I/O)"]
        Step6["Step 6: タイル液晶 VDP & VBLANK 割り込み"]
    end

    subgraph PhaseC ["【第3期: フルレトロシステム統合】"]
        Step7["Step 7: Game Boy / MSX / Game Gear への具象展開"]
    end

    Step1 --> Step2 --> Step3 --> Step4 --> Step5 --> Step6 --> Step7
```

| ステップ | 名称 | 主要コンポーネント | 達成目標 |
| :--- | :--- | :--- | :--- |
| **Step 1** | **ハードウェア割り込み基盤** | `rtl/z80_top.v`<br>`rtl/z80_control.v` | `/INT` 端子、割り込み応答サイクル (`/M1=0, /IORQ=0`)、`IM 1` (自動 `RST 38h`)、`HALT` からの割込み復帰、`RETI`、Bus Glow `/INT` 発光 |
| **Step 2** | **プログラマブル周期タイマー** | `scenario/config.dts`<br>`src/z80_daemon.cpp` | DTS による `timer@10` 定義、クロック同期カウンタ、周期割り込みパルス生成、I/O ポート制御 (`0x10`〜`0x13`) |
| **Step 3** | **Z80 プリエンプティブ Mini-RTOS** | `examples/mini_rtos.asm`<br>`panes/rct-stack` | ラウンドロビン・スケジューラ、TCB（タスク制御ブロック）、コンテキスト全退避/復帰、SP スイッチングの可視化 |
| **Step 4** | **PSG 音源 (AY-3-8910)** | `panes/rct-psg-sound`<br>`src/z80_daemon.cpp` | Port `0xA0`/`0xA1`、3ch 矩形波＋ノイズ、Web Audio API リアルタイムシンセサイザー、MML BGM 演奏 |
| **Step 5** | **仮想ゲームパッド** | `panes/rct-gamepad`<br>`scenario/config.dts` | Port `0xB0` (または `0xFF00`)、十字キー＋ABボタン、入力変化割り込み、キーボード/Gamepad API 連動 |
| **Step 6** | **タイル VDP / 液晶ディスプレイ** | `panes/rct-screen`<br>`rtl/vram_controller.v` | 160×144 / 256×192 ピクセル、BG タイルマップ、スプライト OAM、60Hz VBLANK 割込み |
| **Step 7** | **レトロシステム具象展開** | 各種ターゲットシナリオ | Game Boy (SM83 カスタム命令拡張)、MSX 1、Sega Game Gear の実 ROM / 自作ゲーム動作検証 |

---

## 3. 各ステップの技術詳細仕様 (Technical Specifications)

### Step 1: ハードウェア割り込み機構の設計 (Hardware Interrupt Architecture)

#### 1. RTL 変更仕様 (`rtl/z80_top.v`, `rtl/z80_control.v`)
Z80 のマスク可能割り込み (`/INT`) は、命令終了時（最終 T サイクル）にサンプリングされるアクティブ・ロー信号です。

```mermaid
sequenceDiagram
    participant Ext as 外部タイマー / ペリフェラル
    participant CPU as Z80 RTL コア (z80_control.v)
    participant Bus as アドレス/データ/制御バス
    participant Mem as スタックメモリ (RAM)

    Ext->>CPU: /INT = 0 (割り込み要求アサート)
    Note over CPU: 命令終了 (probe_instr_boundary == 1)<br>かつ IFF1 == 1 を検知
    CPU->>Bus: Interrupt Acknowledge: /M1=0, /IORQ=0
    Note over CPU: モード 1 (IM 1) を自動実行<br>IFF1 <= 0, IFF2 <= 0
    CPU->>Mem: PUSH PC (SP-1 <= PCH, SP-2 <= PCL)
    CPU->>CPU: PC <= 0x0038 (RST 38h ベクタへ分岐)
    CPU->>Ext: 割り込みサービスルーチン (ISR) 実行開始
    Note over CPU: 処理完了後、RETI (ED 4D) 実行
    CPU->>Mem: POP PC (PCL <= (SP), PCH <= (SP+1))
    CPU->>CPU: IFF1 <= IFF2 (割り込み許可復元)
```

1. **端子追加 (`rtl/z80_top.v`)**:
   - `input wire int_n`: 外部割り込み要求線（Active Low）。
   - `output wire probe_int_n`: UI 観測用プローブ。
2. **ステートマシン (`rtl/z80_control.v`)**:
   - 新規ステート `S_INT_ACK` (Interrupt Acknowledge Cycle):
     - `bus_m1_n <= 1'b0; bus_iorq_n <= 1'b0;` をアサート（Z80 特有の割り込み応答バスサイクル）。
   - `IM 1` の動作:
     - PC を現在のスタックポインタへ退避（2 サイクル: High バイト、Low バイト）。
     - PC に `16'h0038` をロード。
     - `iff1 <= 1'b0; iff2 <= 1'b0;` で多重割り込みを禁止。
3. **`EI` 命令の 1 命令遅延仕様 (Interrupt Shadow)**:
   - 実機 Z80 の極めて重要なハードウェア特性として、`EI` 命令の直後は割り込みが即座に許可されず、**「次の 1 命令を実行した後」** に初めて `IFF1` が有効化されます。
   - これにより、割込みルーチン末尾の `EI` 直後に連続して割り込みが入って `RETI` のアドレスがスタックに積まれ続け、スタックオーバーフローを起こす現象をハードウェアレベルで完全に防止します。
   - `z80_control.v` において `ei_shadow` ラッチを実装し、次命令完了時に `iff1 <= 1'b1` を反映します。
4. **`HALT` 命令からの復帰**:
   - `halted` フラグが立っている状態で `int_n == 0 && iff1 == 1` が成立した場合、`halted <= 1'b0` として即座に `S_INT_ACK` へ復帰。
5. **`RETI` 命令 (`ED 4D`) の実装**:
   - スタックから戻り番地を POP して PC を更新。
   - `iff1 <= iff2;`。
6. **決定論的タイムトラベル（Undo）への割り込みシグナル完全統合**:
   - `src/snapshot_history.hpp` の `CpuSnapshot` に `int_n`, `iff1`, `iff2`, `im` を常時記録。
   - 巻き戻し（Backstepping）および前進時において、過去に発火した外部割り込みサイクルを 100% 決定論的（再現可能）に再生可能とします。
7. **DPPA Core Canvas 連動**:
   - `panes/rct-canvas`: CPU チップ左側に `/INT` ピンと配線を描画。`int_n == 0` のときに鮮やかなシアン/黄色で発光（Bus Glow）。

---

### Step 2: プログラマブル周期タイマー (Periodic Timer Peripheral)

#### 1. DTS (Device Tree) による宣言 (`scenario/config.dts`)
Single Source of Truth 原則に従い、タイマーの I/O ポート番地および割込み線を DTS に定義します。

```dts
/ {
    soc {
        #address-cells = <1>;
        #size-cells = <1>;

        /* I/O ポート空間 (/IORQ) の独立ノード定義 */
        io_bus {
            #address-cells = <1>;
            #size-cells = <1>;

            timer@10 {
                compatible = "rct,simple-timer";
                reg = <0x10 0x04>; /* Port 0x10: Control, 0x11: DivLow, 0x12: DivHigh, 0x13: Status/Ack */
                interrupts = <0>;  /* Asserts int_n */
                clock-frequency = <1000000>; /* 1MHz 基準クロック */
            };
        };
    };
};
```

#### 2. レジスタマップ仕様
- **Port `0x10` (TMR_CTRL)**:
  - Bit 0: `ENABLE` (1: タイマー稼働, 0: 停止)
  - Bit 1: `IRQ_EN` (1: 周期到達時に `/INT` をアサート, 0: ポーリングのみ)
  - Bit 2: `AUTO_RELOAD` (1: 到達時自動リロード)
- **Port `0x11` (TMR_DIV_L)**: 周期カウント下位 8 ビット
- **Port `0x12` (TMR_DIV_H)**: 周期カウント上位 8 ビット
- **Port `0x13` (TMR_STAT_ACK)**:
  - Read: Bit 0: `TMR_EXPIRED` (フラグ)
  - Write: 任意の書き込みで `TMR_EXPIRED` フラグおよび `/INT` アサートを解除（ACK）。

#### 3. 単体検証テスト (`examples/timer_irq_test.asm`)
```z80
; ========================================================
; Timer Interrupt Basic Test
; ========================================================
ORG 0x0000
    DI
    JP START

ORG 0x0038                  ; RST 38h (IM 1 割込みベクタ)
ISR_TIMER:
    PUSH AF
    LD   A, 0x01
    OUT  (0x13), A          ; Timer ACK (割込み解除)
    LD   HL, (TICK_COUNT)
    INC  HL
    LD   (TICK_COUNT), HL
    POP  AF
    EI
    RETI

START:
    LD   SP, 0xFFFE
    IM   1                  ; Interrupt Mode 1 設定
    LD   A, 0x64            ; 100 サイクル周期 (Low)
    OUT  (0x11), A
    LD   A, 0x00            ; High
    OUT  (0x12), A
    LD   A, 0x03            ; ENABLE | IRQ_EN
    OUT  (0x10), A
    EI                      ; 割込み許可

MAIN_LOOP:
    HALT                    ; タイマー割込みが来るまで CPU 停止
    JP   MAIN_LOOP

TICK_COUNT:
    DW   0x0000
```

---

### Step 3: Z80 プリエンプティブ Mini-RTOS の設計 (Preemptive Mini-RTOS)

#### 1. RTOS のアーキテクチャ概要
組み込み OS の核心である「タスク制御ブロック（TCB）」と「プリエンプティブ・スケジューラ」を Z80 アセンブラでゼロから実装します。

```mermaid
flowchart TD
    subgraph RAM_Layout ["メモリ空間のスタック＆TCB配置"]
        TCB0["TCB 0 (Task A: Fibonacci)<br>Saved SP: 0xFDFA<br>State: Ready"]
        TCB1["TCB 1 (Task B: LED/IO Blink)<br>Saved SP: 0xEEFA<br>State: Running"]
        StackA["Task A 専用スタック領域<br>(0xFD00〜0xFDFF)"]
        StackB["Task B 専用スタック領域<br>(0xEE00〜0xEEFF)"]
    end

    subgraph Preemption_Flow ["周期タイマー割込みによるコンテキストスイッチ (/INT)"]
        Tick["Timer /INT 発生 (0x0038)"] --> SaveContext["カレントタスクの全レジスタ退避<br>PUSH AF, BC, DE, HL, IX, IY, AF', BC', DE', HL'"]
        SaveContext --> SaveSP["カレント TCB に SP を保存<br>(CURRENT_TCB) <= SP"]
        SaveSP --> Scheduler["ラウンドロビン・スケジューラ<br>次の Ready タスクを選択"]
        Scheduler --> RestoreSP["新タスクの TCB から SP を復元<br>SP <= (NEXT_TCB)"]
        RestoreSP --> RestoreContext["新タスクの全レジスタ復元<br>POP 逆順実行"]
        RestoreContext --> Reti["EI; RETI<br>新タスクのコードへ自動復帰！"]
    end
```

#### 2. スタックフレーム構造 (1 タスクあたり 24 バイト)
割り込み発生時、スタック上には以下の順序でコンテキストが積まれます：

```text
[上位アドレス (初期 SP)]
  +------------------+
  | PC (戻り先アドレス) |  <- IM 1 の RST 38h 発生時に CPU が自動退避 (2 bytes)
  +------------------+
  | AF (フラグ & A)  |  <- PUSH AF (2 bytes)
  | BC               |  <- PUSH BC (2 bytes)
  | DE               |  <- PUSH DE (2 bytes)
  | HL               |  <- PUSH HL (2 bytes)
  | IX               |  <- PUSH IX (2 bytes)
  | IY               |  <- PUSH IY (2 bytes)
  | AF' (裏レジスタ) |  <- EX AF, AF'; PUSH AF (2 bytes)
  | BC' (裏レジスタ) |  <- EXX; PUSH BC (2 bytes)
  | DE' (裏レジスタ) |  <- PUSH DE (2 bytes)
  | HL' (裏レジスタ) |  <- PUSH HL (2 bytes)
  +------------------+ <- 退避完了時の SP（この値が TCB.saved_sp に保存される）
[下位アドレス]
```

#### 3. コンテキストスイッチ・ルーチン (`0x0038`)
```z80
; ========================================================
; RTOS Scheduler & Context Switcher
; ========================================================
ORG 0x0038
OS_TICK_ISR:
    ; 1. カレントタスクのコンテキストをすべて現在のスタックへ退避
    PUSH AF
    PUSH BC
    PUSH DE
    PUSH HL
    PUSH IX
    PUSH IY
    EX   AF, AF'
    PUSH AF
    EXX
    PUSH BC
    PUSH DE
    PUSH HL

    ; 2. タイマーペリフェラルの割り込みを解除 (ACK)
    LD   A, 0x01
    OUT  (0x13), A

    ; 3. カレント TCB へ現在の SP を保存 (Z80 規約: HL を経由して安全に保存)
    LD   IX, (CURRENT_TCB_PTR)
    LD   HL, 0
    ADD  HL, SP                     ; HL = SP
    LD   (IX + 0), L                ; saved_sp_low
    LD   (IX + 1), H                ; saved_sp_high

    ; 4. ラウンドロビン・スケジューリング (Task 0 <-> Task 1 切り替え)
    LD   A, (CURRENT_TASK_ID)
    XOR  0x01                       ; 0 と 1 を反転
    LD   (CURRENT_TASK_ID), A
    OR   A
    JR   Z, SELECT_TASK_0

SELECT_TASK_1:
    LD   HL, TCB_TASK1
    JR   SWITCH_APPLY

SELECT_TASK_0:
    LD   HL, TCB_TASK0

SWITCH_APPLY:
    LD   (CURRENT_TCB_PTR), HL
    LD   IX, HL
    LD   L, (IX + 0)
    LD   H, (IX + 1)
    LD   SP, HL                     ; 新タスクの saved_sp を CPU の SP へロード！

    ; 5. 新タスクのコンテキストを復元
    POP  HL
    POP  DE
    POP  BC
    EXX
    POP  AF
    EX   AF, AF'
    POP  IY
    POP  IX
    POP  HL
    POP  DE
    POP  BC
    POP  AF

    ; 6. 割込みを再許可して新タスクへ復帰
    EI
    RETI
```

#### 4. デモタスク構成 (`examples/mini_rtos_multitask.asm`)
- **Task 0 (バックグラウンド計算タスク)**:
  - フィボナッチ数列を計算し続け、`0x8000` 番地に計算結果を書き込み続ける。
- **Task 1 (I/O LED 点滅タスク)**:
  - I/O ポート `0x20` に 8bit のナイトライダー（シフトLED）パターンを出力し、ディレイを挟みながら巡回する。
- **UI 体験**:
  - `RCT Stack` ペインを開くと、タイマー割り込みが起きるたびにスタックポインタ `SP` が `0xFDxx`（Task 0）から `0xEExx`（Task 1）へと激しくジャンプし、独立したコールスタックが並行して生きている様子が視覚的に目撃できます。

---

### Step 4: AY-3-8910 / YM2149 PSG 音源ペリフェラル (PSG Sound Chip)

MSX、PC-6001、ZX Spectrum、Amstrad CPC で標準採用された 3 音プログラマブル・サウンド・ジェネレータ（PSG）。

#### 1. I/O ポート仕様
- **Port `0xA0` (PSG_ADDR)**: レジスタ番号指定 (R0〜R15)
- **Port `0xA1` (PSG_DATA)**: データの書き込み / 読み出し
  - R0/R1: チャンネル A 周期 (Tone Period Low/High)
  - R2/R3: チャンネル B 周期
  - R4/R5: チャンネル C 周期
  - R6: ノイズ周期 (Noise Period)
  - R7: ミキサー制御 (Mixer: Tone/Noise Enable per ch)
  - R8/R9/R10: チャンネル A/B/C 音量 & エンベロープフラグ
  - R11/R12: エンベロープ周期
  - R13: エンベロープ形状

#### 2. DPPA サウンドペイン (`panes/rct-psg-sound/`)
- ブラウザ標準の **Web Audio API** (`AudioContext`) を使用し、F-BB ダッシュボードから本物の 8-bit チップチューン サウンドを発声。
- 3 つのオシレータノード（Pulse / Square Wave）およびホワイトノイズバッファノードを動的に周波数制御。
- 画面上にオシロスコープ波形（Ch A, Ch B, Ch C）をリアルタイム描画。

---

### Step 5: 仮想ゲームパッド (Virtual Gamepad / Joypad)

#### 1. I/O ポート仕様 (Game Boy / MSX 互換)
- **Port `0xB0` (または `0xFF00`)**:
  - Write: 方向キースキャン選択 (`0x10`) または ボタン選択 (`0x20`)
  - Read:
    - 方向キー選択時: Bit 0: Right, Bit 1: Left, Bit 2: Up, Bit 3: Down (0: 押下, 1: 離上)
    - ボタン選択時: Bit 0: A, Bit 1: B, Bit 2: Select, Bit 3: Start

#### 2. DPPA ゲームパッドペイン (`panes/rct-gamepad/`)
- キーボードの `W/A/S/D`（または矢印キー）および `J/K/U/I`（A/B/Select/Start）をキャプチャ。
- ブラウザの Gamepad API と連動し、PC に接続された USB コントローラーでの操作も可能。

---

### Step 6: タイル VDP / 液晶ディスプレイ (Tile VDP / LCD Display)

#### 1. グラフィック・アーキテクチャ
- **解像度**: 160×144 (Game Boy 準拠) または 256×192 (MSX / TMS9918 準拠)
- **VRAM 構成 (DTS で `0x8000`〜`0x9FFF` または I/O ポート経由)**:
  - タイルパターン RAM (8×8 ピクセルのグリフデータ)
  - バックグラウンド (BG) タイルマップ
  - スプライト OAM (Object Attribute Memory: X, Y, パターン番号, フラグ)
- **VBLANK 割り込み**:
  - 1 フレーム（1/60 秒）の走査終了時に `int_n` をアサート。ゲームループ（フレーム更新）の同期信号として機能。

#### 2. DPPA スクリーンペイン (`panes/rct-screen/`)
- HTML5 `<canvas>` を使用した 60fps ピクセル描画。
- レトロなドットマトリクス LCD グリーン調（初代ゲームボーイ風）または MSX カラーパレット表示。

---

### Step 7: レトロシステムへの具象展開パス (Paths to Game Boy, MSX, Game Gear)

```mermaid
flowchart LR
    RCT["RetroCoreTracer-FBB (標準 Z80 コア)"]

    subgraph Target_GB ["Nintendo Game Boy (SM83)"]
        SM83["SM83 拡張モード<br>- IX/IY, 裏レジスタの無効化<br>+ LDH (n), A / LD A, (n)<br>+ LDI / LDD (HL)<br>+ 160x144 LCD & PSG"]
    end

    subgraph Target_MSX ["MSX 1 コンピュータ"]
        MSX1["MSX 1 アーキテクチャ<br>- 標準 Z80 コア (そのまま動作！)<br>+ TMS9918 VDP (256x192)<br>+ AY-3-8910 PSG<br>+ 8255 PPI I/O"]
    end

    subgraph Target_GG ["Sega Game Gear / Master System"]
        SMS["Game Gear / Master System<br>- 標準 Z80 コア (そのまま動作！)<br>+ SN76489 PSG<br>+ Sega VDP"]
    end

    RCT --> Target_GB
    RCT --> Target_MSX
    RCT --> Target_GG
```

1. **Nintendo Game Boy (Sharp SM83 コア)**:
   - Z80 をベースとしながら、シャープが一部命令を変更したアーキテクチャ。
   - `scenario/config.dts` に `cpu-model = "sm83";` プロパティを設けることで、RTL 側のデコーダが SM83 特有の命令（`LDH`, `LDI/LDD`, `ADD SP, e`）を有効化し、`IX/IY` をスキップするハイブリッドコアへ進化可能。
2. **MSX 1**:
   - CPU は純粋な Z80 そのものです。Step 4 (AY-3-8910) と Step 6 (TMS9918 VDP) が揃った時点で、MSX の BIOS ROM および BASIC インタプリタ、名作ゲームのカートリッジ ROM がそのまま動作します。
3. **Sega Game Gear / Master System**:
   - 同様に CPU は純粋な Z80 です。VDP とサウンドチップをマッピングするだけで実機バイナリを実行できます。

---

## 4. 段階的実装＆検証マトリクス (Phased Verification Matrix)

各ステップは、以下の 4 層検証ゲートをすべてパスした時点で完了とみなします。

| ゲート | 検証項目 | 使用ツール / コマンド | 合否基準 |
| :--- | :--- | :--- | :--- |
| **G1: RTL 検証** | Verilog 単体シミュレーション | Verilator / C++ Harness | `rct_z80_daemon --test` で割り込みサイクル・退避動作が 100% 一致 |
| **G2: E2E 検証** | シナリオ自動回帰テスト | `bin/fbb test scenario/` | C-Shim + UIO MMIO + Verilator でテストが `RESULT: SUCCESS` で完走 |
| **G3: プラグイン隔離** | F-BB コアへの具象名非混入 | `./scripts/verify_plugin_isolation.sh` | 具象名違反ゼロ (0 violations) |
| **G4: DPPA UI 検証** | ダッシュボード表示と同期 | `fbb lab scenario/ <test.asm>` | ブラウザ上で Bus Glow、レジスタ、スタックが期待通りに描画・連動 |

---

## 5. 実現可能性・難易度評価と実装上の技術課題 (Feasibility & Technical Notes)

2026-11-25 時点の `RetroCoreTracer-FBB` 実装（`rtl/`、`src/z80_daemon.cpp`、`src/snapshot_history.hpp`、`scripts/asm_to_program.py`、`scenario/config.dts`）との照合に基づく各フェーズの難易度・実現可能性評価は以下のとおりです。

### 5.1 フェーズ別評価サマリー

| 対象フェーズ | 実装難易度 | 実現可能性 | 評価の根拠 |
| :--- | :---: | :---: | :--- |
| **Phase A（Step 1〜3）**<br>`/INT`・タイマー・Mini-RTOS | **低〜中** | **高** | `DI` / `EI` / `IM 0/1/2` / `RETI` / `RETN`・裏レジスタ・`restore_*` ポート・I/O ポート配列（`iorq_n`）・`z80asm` 連携がすでに揃っており、既存構成の延長で構築可能。 |
| **Phase B（Step 4〜6）**<br>PSG・ゲームパッド・タイル VDP | **中** | **中〜高** | 各ペリフェラル単体のロジックは簡潔だが、現行の「1命令ごとの UNIX ソケット RPC」では 60 FPS 動作に追いつかないため、フレーム単位実行モードと共有メモリ転送の拡張が必須。 |
| **Phase C（Step 7）**<br>MSX 1 / Game Gear / Game Boy | **高** | **ターゲット依存**<br>(MSX/GG: 中, GB: 低〜中) | MSX 1 / Game Gear は標準 Z80 コアの延長で基礎動作・自作デモを狙える（商用 ROM 互換は VDP 精度やマッパー実装の負荷が大きい）。Game Boy（SM83）は命令表が Z80 と多数衝突するため、専用デコーダの分離が必要。 |

### 5.2 現行コードベースとの主なギャップ・注意点

1. **`HALT` 状態でのクロック停止仕様（`src/z80_daemon.cpp`）**
   - 現在の `Z80Daemon::step()` は `top_->halted` が真のとき `clock_tick()` を進めずに即リターンします。Step 2 の `HALT; JP MAIN_LOOP` のような割り込み待ちループを動かすには、`halted` 中も割り込み待機サイクルとタイマーカウンタを進める処理が必要です。
2. **タイムトラベル（`Undo`）と割り込み／ペリフェラル状態の整合（`src/snapshot_history.hpp`, `rtl/z80_top.v`）**
   - 現行の `CpuSnapshot` は `i` / `r` / `im` を固定値出力しており、`restore_en` ポートにも `IFF1` / `IFF2` / `IM` やタイマー状態・`int_n` 履歴の復元経路がありません。Backstep 時の完全再現を維持するには、スナップショットと復元ポートの拡張が必要です。
3. **本ドキュメント内アセンブラ例の要修正箇所（Step 3）**
   - Step 3 のコード例に含まれる `LD IX, HL` は Z80 標準命令として存在しないため、`PUSH HL; POP IX` 等へ置き換える必要があります。また `z80asm` における複数 `ORG` セクションのバイナリ出力挙動を `scripts/asm_to_program.py` 側で確認・調整する必要があります。
4. **DTS `io_bus` ノード解析の段階導入（`scenario/config.dts`）**
   - 現行 DTS は `rom0` / `ram0`、`vfpga_z80`、および標準 UART（`vfpga_uart@40000000`）を定義しており、`io_bus { timer@10 { ... }; }` を解釈してデーモンへ接続する仕組みは未実装です。Step 1〜2 の初期検証ではデーモン内蔵ペリフェラルとして実装し、後から DTS 駆動へ接続する段階的アプローチが安全です。
5. **リアルタイム 60 FPS 実行に向けた IPC 拡張（Phase B 以降の前提）**
   - 現在の `Z80Daemon::run_socket_server()` は 1 命令ごとに JSON を生成・送受信する対話トレース向け設計です。Step 4（PSG Web Audio）や Step 6（VDP 画面）を滑らかに動作させるには、デーモン側にフレーム単位（数万サイクル連続）の実行モードを追加し、F-BB 本体のペリフェラル描画と同様に `/dev/shm` 経由でフレームバッファ・オーディオバッファを受け渡す構成が必要です。
6. **Game Boy（SM83）の命令デコーダ分離（Phase C）**
   - SM83 は `0xD9`（Z80: `EXX` / SM83: `RETI`）、`0xE0`・`0xF0`（Z80: `RET PO/P` / SM83: `LDH`）、`0x08`（Z80: `EX AF,AF'` / SM83: `LD (nn), SP`）のように Z80 とオペコードが衝突し、`ED` や `IX`/`IY` も存在しません。`z80_control.v` 内のフラグ分岐で両立させるより、別デコーダモジュールとして分離する設計を推奨します。

---

## 6. モデルルーティング方針 (High-Level Model Routing)

プロジェクト憲章の High-Level Model Routing 規約に基づき、タスクの性質に応じてモデルを最適に切り替えます。

1. **Gemini 4 Neon (`High` / `Extra High`) / Gemini 4 Carbon 推奨フェーズ**:
   - **Step 1 の RTL ステートマシン設計**: 複雑な Z80 バスステートマシン（`S_INT_ACK`、`IM 1`、`RETI`、`HALT` 復帰、Undo スナップショットとの同期）の記述とバグのない状態遷移の構築。
   - **Step 3 の Mini-RTOS アセンブラ設計**: スタックフレーム境界、レジスタ退避順序、TCB 構造の緻密な設計。
2. **Gemini 4 Hydrogen (`High`) 推奨フェーズ**:
   - **Step 2, 4, 5, 6 のペリフェラル C++ 実装**: タイマー、PSG 音源、ゲームパッドの具象コード展開。
   - **DPPA Web UI ペイン作成**: React ESM / Web Audio API / Canvas レンダリング実装。
   - **ビルド・テスト検証ループ**: `cmake`, `bin/fbb test`, ログ確認、リグレッションテスト。
3. **Ollama (`nemotron-3.5-lightning:30b` / `qwen3.8:27b` / `flint:40b`) 委譲**:
   - Git コミットメッセージの自動生成（英語）。
   - ドキュメントや変更点の要約・日本語翻訳。

---

## 7. 次のアクション (Immediate Next Step)

本ロードマップの合意後、直ちに **Step 1 (ハードウェア割り込み基盤: `int_n`, `IM 1`, `RETI`)** の実装に着手します：
1. `rtl/z80_top.v` に `int_n` 入力ピンおよび `probe_int_n` 出力プローブを追加。
2. `rtl/z80_control.v` に `S_INT_ACK` ステートおよび `IM 1` 割り込み応答シーケンスを追加。
3. `src/z80_daemon.cpp` に割り込みトリガー機能をハーネスレベルで結合。
4. 単体テスト用アセンブラ `examples/interrupt_im1_test.asm` を作成し、割り込み応答とスタック退避、`RETI` による復帰を検証。

