# RetroCoreTracer-FBB Z80 RTL 設計仕様書

本ドキュメントは、**RetroCoreTracer for F-BB (`RetroCoreTracer-FBB`)** のハードウェア層（`rtl/`）における Z80 CPU コアのアーキテクチャ設計、インターフェース仕様、命令実行ステートマシン、および可観測性（Bus Glow / タイムトラベル）のための設計意図を詳述するものである。

---

## 1. モジュール構成と責務分離

RTL は以下の 4 つの独立した Verilog-2001 モジュールで構成され、相互の依存度を最小限に抑えている。

```
┌────────────────────────────────────────────────────────────────────────┐
│ z80_top.v (トップモジュール)                                           │
│  - 外部 Z80 バス信号 (/MREQ, /IORQ, /RD, /WR, /M1, A[15:0], D[7:0])    │
│  - UI 観測用プローブ端子 (probe_*) & Undo 状態注入端子 (restore_*)     │
├──────────────────┬──────────────────┬──────────────────────────────────┤
│ z80_registers.v  │ z80_alu.v        │ z80_control.v                    │
│ ・AF, BC, DE, HL │ ・8/16-bit演算   │ ・マシンサイクル FSM (S_M1_T1〜) │
│ ・裏レジスタ群   │   (ADD16/ADC16/  │ ・命令デコーダ (Phase 1〜6)      │
│ ・IX, IY, SP, PC │    SBC16含む)    │ ・バスタイミング制御             │
└──────────────────┴──────────────────┴──────────────────────────────────┘
```

---

## 2. 可観測性 (Observability) とタイムトラベル用ポート

RetroCoreTracer の核である **「Bus Glow（バス発光表示）」** と **「Backstep（巻き戻し）」** を実現するため、通常の CPU ピンに加え、以下の専用ポートを `z80_top` の外部に明示的に引き出している。

### 2.1. テレメトリ観測用プローブ (Probe Out)
- `probe_pc[15:0]`: 現在実行中のプログラムカウンタ。
- `probe_opcode[7:0]`: 現在フェッチ・デコード中のマシン語命令。
- `probe_af[15:0]`, `probe_bc[15:0]`, `probe_de[15:0]`, `probe_hl[15:0]`: メインレジスタ。
- `probe_af_alt[15:0]`, `probe_bc_alt[15:0]`, `probe_de_alt[15:0]`, `probe_hl_alt[15:0]`: 裏レジスタ。
- `probe_ix[15:0]`, `probe_iy[15:0]`, `probe_sp[15:0]`: インデックス・スタックポインタ。
- `probe_flags[7:0]`: フラグビット（S, Z, Y, H, X, PV, N, C）。
- `probe_bus_active`: アドレス/データバスアクセス中フラグ（UIの発光表示トリガー）。
- `probe_instr_boundary`: 命令境界フラグ。
- `probe_prefix[2:0]`, `probe_state[6:0]`: 現在の命令プレフィックスおよび FSM ステート番号。
- `probe_i[7:0]`, `probe_r[7:0]`, `probe_im[1:0]`, `probe_iff1`, `probe_iff2`, `halted`: 特殊レジスタ・割り込み制御状態・HALT 状態。

### 2.2. タイムトラベル（Undo 復元）用インジェクションポート (Restore In)
- `restore_en`: 1 の時、通常クロック進行を停止し、外部からレジスタ状態を直接上書き復元する（`r_i, r_r, r_iff1, r_iff2, r_im` を含む全レジスタを `restore_*` 入力から復元）。
- `restore_pc`, `restore_af`, `restore_bc`, `restore_de`, `restore_hl`, `restore_sp`, `restore_ix`, `restore_iy`, `restore_af_alt`, `restore_bc_alt`, `restore_de_alt`, `restore_hl_alt`, `restore_i`, `restore_r`, `restore_im`, `restore_iff1`, `restore_iff2`, `restore_halted`。

---

## 3. 命令実行ステートマシン (FSM)

`rtl/z80_control.v` は 1ステート = 1クロックのサイクル精度 FSM（`S_M1_T1`〜`S_IDX_CB_WR` の有効 67 ステート：ID `0〜68` のうち未使用 2 予約番号 `7'd33`/`7'd36` を Verilator 5.048 `UNUSEDPARAM` 対策でコメントアウト済み）として実装されており、`!rst_n` 時は直接 `S_M1_T1` へ初期化されます（下図は主要フェッチ・基本命令遷移の概略）：

```mermaid
stateDiagram-v2
    [*] --> S_M1_T1 : !rst_n -> 初期化 / 命令先頭
    
    state "M1 サイクル (Opcode Fetch)" as M1 {
        S_M1_T1 --> S_M1_T2 : /M1=0, /MREQ=0, /RD=0 (Addr=PC, pc_inc=1)
        S_M1_T2 --> S_M1_T3 : Wait / Sample
        S_M1_T3 --> S_M1_T4 : Opcode Latch (DIN) & Decode
    }

    S_M1_T4 --> S_M1_T1 : 1クロック実行完了命令 (NOP, LD r,r', ALU r...)
    S_M1_T4 --> S_M2_T1_RD : 即値/オペランド読出 (LD r,n / JR / JP / CALL 等)
    S_M1_T4 --> S_MEM_WR_PREP : メモリ書込 (LD (HL),r 等)
    S_M1_T3 --> S_CB_FETCH_T2 : CB/ED/DD/FD 拡張プレフィックス分岐 (S_IDX_CB_DISP / S_ED_FETCH_T2 等)

    state "M2 サイクル (Operand Read)" as M2_READ {
        S_M2_T1_RD --> S_M2_T2_RD : /MREQ=0, /RD=0
    }

    S_M2_T2_RD --> S_M1_T1 : オペランド確定・分岐/転送完了
```

---

## 4. 実装済み命令セット概要 (Phase 1〜6)

`rtl/z80_control.v` には基本命令（Phase 1〜2）に加え、Phase 3（`PUSH`/`POP`、`CALL`/`RET`/`RST`、`EX (SP), HL` 等）、Phase 4（`CB` プレフィックス全 256 命令）、Phase 5（`ED` 拡張／`IM`／I/O 命令 ※ブロック I/O `INI/INIR/IND/INDR/OUTI/OTIR/OUTD/OTDR` は現状 NOP フォールバック）、Phase 6（`DD`/`FD`/`DDCB`/`FDCB` インデックス命令）まで実装済みです。以下は代表命令の比較表です（表内の `4T` 等は実機 Z80 仕様の参照 T ステート数であり、本 RTL は 1 ステート = 1 クロック構成のため `NOP`=3clk, `LD r, n`=5clk, `JR e`=5clk, `JP nn`=6clk で動作します）：

| 分類 | 命令 | バイト数 / サイクル | 動作概要 |
| :--- | :--- | :--- | :--- |
| **基本制御** | `NOP` (`0x00`) | 1 byte / 4T | 何もせず PC を進める |
| | `HALT` (`0x76`) | 1 byte / 4T | 実行停止（割り込みまたはリセット待ち） |
| **レジスタ転送** | `LD r, r'` (`0x40-0x7F`) | 1 byte / 4T | レジスタ間転送 (`LD B, C`, `LD A, B` 等) |
| | `LD r, n` (`0x06, 0x0E...`) | 2 bytes / 7T | 8-bit 即値ロード (`LD A, $55` 等) |
| | `EX DE, HL` (`0xEB`) | 1 byte / 4T | DE と HL の内容を交換 |
| | `EX AF, AF'` (`0x08`) | 1 byte / 4T | AF と裏レジスタ AF' を交換 |
| | `EXX` (`0xD9`) | 1 byte / 4T | BC/DE/HL と BC'/DE'/HL' を一括交換 |
| **算術論理演算** | `INC r` / `DEC r` | 1 byte / 4T | レジスタのインクリメント/デクリメント |
| | `ADD A, r` / `SUB A, r` | 1 byte / 4T | A レジスタとの加減算とフラグ更新 |
| | `AND r` / `OR r` / `XOR r`| 1 byte / 4T | ビット論理演算 |
| **分岐制御** | `JP nn` (`0xC3`) | 3 bytes / 10T | 16-bit アドレスへの無条件ジャンプ |
| | `JR e` (`0x18`) | 2 bytes / 12T | 相対ジャンプ |
