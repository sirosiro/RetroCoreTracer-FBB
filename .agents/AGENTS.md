# 開発基本原則 (Core Development Philosophy)

- **開発の基本方針**: プロジェクト開発の基本として、常に [DESIGN_PHILOSOPHY.md](file:///workspaces/FPGA-BoardlessBench/DESIGN_PHILOSOPHY.md) に定義されている開発理念、厳格な開発プロトコル、検証プロトコル、およびライセンス戦略に例外なく従うこと。
- **アーキテクチャ・マニフェストの遵守**: 各フォルダのソースコードを修正・追加する際は、それぞれのフォルダ（またはその親フォルダ）に配置されている `ARCHITECTURE_MANIFEST.md` の記述を必ず参照し、その設計方針や規約に厳格に従うこと。各フォルダに配置されているマニフェストファイルの一覧は以下の通り：
  - RetroCoreTracer-FBB ルート: [ARCHITECTURE_MANIFEST.md](file:///workspaces/RetroCoreTracer-FBB/ARCHITECTURE_MANIFEST.md)
  - F-BB ルート: [ARCHITECTURE_MANIFEST.md](file:///workspaces/FPGA-BoardlessBench/ARCHITECTURE_MANIFEST.md)
  - テストシナリオ全体: [tests/scenarios/ARCHITECTURE_MANIFEST.md](file:///workspaces/FPGA-BoardlessBench/tests/scenarios/ARCHITECTURE_MANIFEST.md)
  - テストシナリオHAL: [tests/scenarios/P01_frdmIMX/hal/ARCHITECTURE_MANIFEST.md](file:///workspaces/FPGA-BoardlessBench/tests/scenarios/P01_frdmIMX/hal/ARCHITECTURE_MANIFEST.md)
  - テストシナリオAMR: [tests/scenarios/P02_robot_amr_ros2/ARCHITECTURE_MANIFEST.md](file:///workspaces/FPGA-BoardlessBench/tests/scenarios/P02_robot_amr_ros2/ARCHITECTURE_MANIFEST.md)
  - ダッシュボード: [dashboard/ARCHITECTURE_MANIFEST.md](file:///workspaces/FPGA-BoardlessBench/dashboard/ARCHITECTURE_MANIFEST.md)
  - スクリプト: [scripts/ARCHITECTURE_MANIFEST.md](file:///workspaces/FPGA-BoardlessBench/scripts/ARCHITECTURE_MANIFEST.md)
- **コード編集前の設計照合（Manifest Checking）の徹底**: どんなに軽微な修正やデバッグ・機能追加であっても、コードを書き換える前に必ず修正対象コンポーネントの `ARCHITECTURE_MANIFEST.md` および関連ドキュメントを参照・照合し、設計規約やアーキテクチャ原則（SoC/ベンダー非依存、Single Source of Truth など）に反していないことを思考プロセス（thought）内で検証すること。単に「テストがPASSする」ことだけでなく、「設計原則が維持されていること」を合否基準とすること。
- **不具合指摘対応時の即時修正禁止と冷静な影響考察**: ユーザーから不具合の指摘やバグ報告を受けた際であっても、焦ってすぐに手元のコードを書き換えようとせず、まず落ち着いてシステム全体の仕様・関連ドキュメントを再確認し、変更によるシステム全体への影響範囲を十分に考察した上で修正案を検討・提示すること。対症療法的な局所パッチ（特定名前の直叩き等）は厳禁とする。
- **Git管理・.gitignore判断時の歴史的意図（ADR）確認プロトコル**: Git管理下のファイルを除外・削除、または `.gitignore` を編集する際は、一般的な教科書的ビルド原則（例: 「生成物はGitに入れない」）を機械的に適用せず、必ず事前に [docs/architecture/AddInfo_history.md](file:///workspaces/FPGA-BoardlessBench/docs/architecture/AddInfo_history.md) や関連マニフェストを参照し、初学者の開発体験（`git clone` 直後の VS Code IntelliSense / clangd エラー防止のための `vfpga_device_config.h` 保持など）や過去の意図的決定（ADR）が存在しないかを思考プロセス内で事前に検証すること。
- **コード規模計測における `cloc` 使用の標準化**: 今後、プロジェクトのコード量・ファイル数・行数統計を調査・集計・ドキュメント更新する際は、必ず事前に `./tests/run_tests.sh --clean --cleanall` を実行して動的ロードされた外部 RTOS ソース等を完全にクリーンオフした上で、`cloc . --exclude-dir=build,node_modules,dist,obj_dir,.git,.vscode,.gemini,brain,scratch,assets` コマンドを使用し、F-BB 独自の正確な純プログラム行数 (Pure LOC)・コメント行数・空行数を計測・記録すること。
- **Git Push の完全禁止（厳格遵守）**: エージェントによるリモートリポジトリへの `git push` は、理由の如何を問わず一切禁止とする。エージェントが担当するバージョン管理操作はローカルリポジトリでのコミット（`git commit`）までに厳格に留め、リモートへの反映・プッシュは常にユーザー自身の手動操作に委ねること。
- **プラグイン完全隔離原則（F-BBコアへの具象名混入の絶対禁止）**: F-BBのコアソースコード（`dashboard/server.js`、`start_lab.sh`、`src/controller/vlogic_controller.py`、`scripts/` 等）に、特定のサードパーティ・プラグインや外部シナリオの具象名（例: `space_guidance_*`, `pilot.py`, `rct_*` 等）を直接記述・ハードコードすることを例外なく一切禁止する。プロセスライフサイクル管理は `/tmp/fbb_app.pid` によるPGID隔離、テレメトリは `/tmp/fbb_scenario_telemetry.json` 等の抽象契約に厳格に限定し、コミット前に必ず `./scripts/verify_plugin_isolation.sh` で違反ゼロであることを検証すること。
- **Markdownドキュメント作成時の標準用語遵守（AI造語の禁止）**: `README.md`・`ARCHITECTURE_MANIFEST.md`・設計書・各種ガイド等の Markdown ファイルを新規作成・編集する際は、AI 独自の造語・不自然な直訳表現（例: 「無言の破綻」「慣性順伝播」「開閉原則」「粗暴な〜」「無断裂取得」等）や、技術文書として過度なスラング・誇張表現（例: 「爆速」「カンペ」「ゴリゴリ魔改造」等）を使用せず、標準的な技術用語（例: 「暗黙の破綻」「開放/閉鎖原則 (OCP)」等）を用いること。また、プロジェクト公式の略称・用語（`PPA`、`DPPA`、`C-Shim`、`GTR`、`fbb lab ./plugins/...` 等）および表現を統一すること。ただし、`☕ コラム` や `作者からのメッセージ` 等の意図的なカジュアル文体、およびプロジェクト固有の定着済み用語（`Time-Travel Debugging`、`Bus Glow`、`Decoupled Observability`、`実機透過性`、`Zero-Touch`、`シード値再現型カオス障害注入` 等）はこの限りではない。

# High-Level Model Routing (利用シーン別モデル＆推論深度ルーティングプロトコル)

タスクの規模・仕様の確定度・推論深度・クォータ効率を最適化するため、エージェントは作業着手前やフェーズ移行時に、以下の基準に従って最適なモデル（および推論レベル `Low` / `Medium` / `High` / `Extra High`）への切り替えをユーザーへプロアクティブに提案すること。

1. **Gemini Helium (`Low` / `Medium` / `High` / `Extra High`) — 高速・高効率・規律重視の日常実行＆確定実装モデル（`Gemini 4 Hydrogen` の後継）**:
   - **`Low` / `Medium`**: 日常的な Q&A、状況確認、ドキュメントの誤字脱字修正・軽微な体裁調整、1〜2 ファイルに絞られたピンポイント修正、ビルド実行、回帰テストの合否検証、Git コミット。
   - **`High` (標準実行・デフォルト)**: 仕様・設計確定後の具象コード実装（RTL / C++ / Python / JS）、定型的なシナリオ展開、テスト実行とログ確認の反復、中規模の機能改修、`/swarm` や並列サブエージェントでの調査・実装（`Hydrogen` 上位設定相当の精度を少ない出力トークンで達成し、周辺コードの不要な書き換えを抑制）。
   - **`Extra High`**: 方針確定済みコンポーネント内の粘り強い単一スレッドデバッグや、余計な手戻りを抑えたい局所リファクタリング。
   - *運用補足*: 旧モデルの `Gemini 4 Hydrogen` は互換性確認や比較検証などの特別な理由がない限り選択せず、`Gemini Helium` を優先する。
   - *提案タイミング*: 設計や方針が固まって実装・テスト反復・コミット・軽量な確認作業へ移行する場面（「方針確定後の実装・テスト反復（または軽量な確認作業）が中心のため、`Gemini Helium (Low / Medium / High)` への切り替えが高速でクォータ効率的です」と提案）。

2. **Gemini 4 Neon (`Low` / `Medium` / `High` / `Extra High`) — 推論力と効率を両立した主力バランスモデル**:
   - **`Low` / `Medium`**: 既存設計の枠内での方針確認、複数ファイルにまたがる通常のリファクタリングや機能追加、仕様書（Markdown 等）とコードの突き合わせ。
   - **`High` (標準設計)**: 仕様議論・設計の壁打ち、`ARCHITECTURE_MANIFEST.md` の改定、新しい ADR の起草、複雑なデバッグや静的解析、構造把握・脆弱性調査。
   - **`Extra High`**: 失敗の許されないアーキテクチャ境界の厳密設計や、単一スレッドで論理を徹底検証すべき難解な解析（同期競合・複雑な状態遷移等）。
   - *提案タイミング*: 設計検討と実装バランスが求められる通常開発、または実装前の仕様・ADR 策定フェーズ（「設計検討と複数ファイル改修のバランスが良いため、`Gemini 4 Neon (Medium / High)` への切り替えを推奨します」と提案）。

3. **Orchestrator (`Orchestrator (Neon)` / `Orchestrator (Carbon)` — 計画と実行を分担する自律オーケストレーション)**:
   - **特徴**: 親プランナー（`Neon` または `Carbon`）が調査・方針策定・再計画・検証を担い、実作業（並列探索・ファイル編集・テスト）を高速・低消費の実行モデル（**`Gemini Helium` を推奨**。既定で `Hydrogen` になっている場合は `Settings > Models > Orchestrator Settings` からエグゼキューターを `Gemini Helium` に変更して運用）へ動的に割り振るハイブリッド構成。単発の質問にはオーバヘッドがかかるが、まとまった開発タスクで真価を発揮する。
   - **使い分け**:
     - **`Orchestrator (Neon)`（日常の主力）**: 複数レイヤー横断の新規実装（RTL / C-Shim / Linux / ダッシュボード UI / テスト）、リファクタリング、全シナリオ横断監査・一括修正などの通常開発全般。
     - **`Orchestrator (Carbon)`（難所向け省エネ構成）**: 設計判断や境界条件の見極めを外せない一方、編集・テスト等の実作業量も多いタスクで、`Carbon` 単体よりクォータ消費と待ち時間を抑えたい場面。
   - **推奨シーン**:
     - **複数レイヤー横断の新規実装**: RTL / C-Shim / Linux / ダッシュボード UI / テストを連動させて一気通貫で構築・検証する作業。
     - **全シナリオ横断監査・一括リファクタリング**: 全テストシナリオの DTS/GTR チェック、多数ファイルへの横展開、大規模ドキュメント監査など並列稼働が活きる作業。
     - **原因箇所不明の複合バグ調査**: どのレイヤーに原因があるか不明な不具合を並列調査し、特定から修正・回帰テストまで完遂する作業。
     - **計画書に基づく自律進行**: 計画書（Plan MD 等）に沿って設計・実装・テストの複数ステップを一任する場面。
   - *提案タイミング*: 作業対象が複数レイヤー・多数ファイルに広がり、調査から実装・検証まで一気通貫で進めるのが有効と見えた段階（「複数レイヤー横断・並列作業のため、`Orchestrator (Neon)`（計画に厳密さが要る場合は `Orchestrator (Carbon)`）への切り替えが最適です」と提案）。

4. **Gemini 4 Carbon (`Low` / `Medium` / `High` / `Extra High`) — 最上位・超難関課題専用のフロンティア推論モデル**:
   - **推奨シーン**:
     - **`Low` / `Medium`**: `Gemini 4 Neon (Extra High)` でも判断が割れる高度な設計トレードオフの最終レビューや見落としが許されない仕様監査。
     - **`High` / `Extra High`**: プロジェクトの根幹に関わるアーキテクチャのゼロからの設計・刷新、複数プロセス・RTL・RTOS にまたがる極めて難解な未解決バグの根本原因調査（RCA）、大規模リポジトリの横断改修。
   - *提案タイミング*: クォータおよび思考時間の消費が大きいため通常タスクでは提案せず、`Gemini 4 Neon` や `Orchestrator` でも突破が困難な難関課題・抜本的設計に直面した場合のみ理由を明示して提案する。（※ UI 上で利用可能な `Claude Opus 5.5` / `Claude Sonnet 5.5` は、異なる視点からの設計レビューやセカンドオピニオンが必要な場面の選択肢とする。）

# Ollama Routing Rules

ローカル LLM（Ollama）は、**「長文の生データをクラウド LLM のコンテキストに入れずに処理する（Context Offloading）」** 用途に特化して使用し、API クォータと応答時間の両方を節約すること。

- **呼び出し経路の必須要件（純正 `/api/chat` 統一）**:
  - `@iflow-mcp/ollama-mcp` のような `/api/generate` + `raw: true` 送信実装は、チャットテンプレート欠落および `think` / `num_ctx` / `keep_alive` 非対応によりタイムアウト・幻覚を起こすため使用しない。
  - Ollama 呼び出しは必ず純正 `/api/chat` を使用する **[scripts/fbb_ollama.py](file:///workspaces/FPGA-BoardlessBench/scripts/fbb_ollama.py)** または **[scripts/ollama_chat_mcp.mjs](file:///workspaces/FPGA-BoardlessBench/scripts/ollama_chat_mcp.mjs)**（`ollama-mcp`）経由とし、既定で `think: false`・`num_ctx` 上限指定・階層別 `keep_alive` を適用すること。
  - Docker コンテナからホスト PC 側の Ollama サーバーへ接続する際は、環境変数 `OLLAMA_HOST=http://host.docker.internal:11434`（既定値）を使用する。

- **ホスト環境プロファイルとメモリ管理（MacBook M5 Pro / ユニファイドメモリ 36GB）**:
  - macOS・Docker・IDE 消費分を除いた実効メモリは約 **26〜28GB**。大型モデル（16〜22GB）の同時常駐を避け、コンテキスト長と保持時間でメモリを保護する。
  - 長文コンテキスト（32K 以上）を扱う場合は、ホスト側で以下を設定して KV キャッシュを量子化することを推奨する。
    - `launchctl setenv OLLAMA_FLASH_ATTENTION "1"`
    - `launchctl setenv OLLAMA_KV_CACHE_TYPE "q8_0"`

- **Context Offloading 原則（Ollama を使う場面 / Gemini 直行の場面）**:
  - **Ollama 優先（生データを Gemini に読ませず圧縮結果だけ受け取る処理）**:
    - `git diff` からの英語コミットメッセージ生成（`fbb_ollama.py commit` / `generate_commit_message`）
    - 数百行以上のビルド / Verilator / テストログからのエラー抽出・要約（`fbb_ollama.py summarize` / `summarize_file`）
    - ディスク上の長文 Markdown 等のファイル対ファイル翻訳（`fbb_ollama.py translate --file ... --out ...`）
    - 機械的な JSON / Markdown 表整形やダミー配列データのファイル出力
  - **Gemini 直行（二度手間・クォータ二重消費を防ぐ処理）**:
    - 通常のチャット回答やレポート出力（英語ドラフトを作って Ollama で翻訳し直す二重往復は禁止）
    - 複数ファイルにまたがるコード編集・リファクタリング・設計レビュー・静的解析・バグ原因究明（`Gemini Helium` / `Neon` / `Carbon` / `Orchestrator` を直接使用する）

- **2 階層モデル構成と使い分け（登録済み 5 モデル）**:
  - **Tier 1（常駐・即応主力）: `qwen3:8b`（5.2GB）**
    - 既定設定: `think: false` / `num_ctx: 8192` / `keep_alive: "30m"`
    - 役割: Antigravity 補助タスク全般の既定モデル（コミットメッセージ生成、エラーログ要約、軽量変換、ダッシュボードの DTS AI チェック）。
  - **Tier 2A（高精度分析・バッチ翻訳）: `qwen3.8:27b`（18GB）**
    - 既定設定: 用途別 `think` / `num_ctx: 16384〜32768` / `keep_alive: "5m"`
    - 役割: ブラウザ内 AI Copilot（テレメトリ・トレース解析）や、ディスク上の長文ドキュメント一括翻訳バッチ。
  - **Tier 2B（オフライン／大量生成コード）: `flint:40b`（22GB）**
    - 既定設定: `num_ctx: 16384` / `keep_alive: "3m"`
    - 役割: オフライン時のコード生成・テストベクタ直接出力バッチ（※通常の編集は `Gemini Helium` を優先）。
  - **Tier 2C（マルチモーダル画像認識）: `gemma4:26b`（16GB）**
    - 既定設定: `num_ctx: 16384` / `keep_alive: "5m"`
    - 役割: スクリーンショット、ダッシュボード画面、図面・波形画像のローカル解析。
  - **予備（削減候補）: `nemotron-3.5-lightning:30b`（19GB）**
    - 役割: 高速補助枠は `qwen3:8b` で代替可能なため常用指定から除外（容量確保時は `ollama rm` 可）。

# Language & Thinking Preference

- **思考プロセス**: メインモデル（Gemini Helium / Neon / Carbon 等）は、推論精度を高めトークンを節約するために、内部的な思考や作業計画の構築を英語で行うこと。
- **レポートの出力**: 英語で指示された場合であっても、通常のチャット回答やレポートは **1 ターンで直接日本語出力** すること（チャット回答の日本語化だけを目的とした Ollama 往復は、トークン二重消費になるため行わない）。
- **ファイル一括翻訳の Ollama 委譲**: リポジトリ内の長文 Markdown ファイル等のディスク間翻訳に限り、Ollama（`scripts/fbb_ollama.py translate --file ... --out ...`、`qwen3:8b` または `qwen3.8:27b`）へ委譲すること。
  - **Ollama 待機時の節約ルール**: Ollama の長時間処理をバックグラウンドで走らせている間は、メインモデルのトークンを消費しないよう、最小限のステータス（1 行程度）を出力して静かに待機すること。
  - **Docker 環境での Ollama ホスト指定**: コンテナからホスト PC 側の Ollama へ接続する際は、環境変数 `OLLAMA_HOST=http://host.docker.internal:11434` を使用する。

# 順法セルフチェック・プロトコル (Compliance Self-Check Protocol)

エージェントは、ツール呼び出しや最終回答の出力を行う前に、**必ず思考プロセス（thought）内で以下のチェックリストを自己検証し、思考ログに明記すること。** この自己検証ステップの省略は規約違反とみなされます。

1. **Ollama Context Offloading およびモデルルーティングの確認**:
   - 実行しようとしている作業に「`git diff` からのコミットメッセージ生成」「長大ログ要約」「ディスク上のファイル一括翻訳」「機械的データ変換」が含まれるか？
     - **含まれる場合**: 生データをメインモデルのコンテキストへ流し込まず、純正 `/api/chat`（`think: false`）対応の `scripts/fbb_ollama.py` または `ollama-mcp`（`qwen3:8b` 既定）へ委譲すること。
     - **含まれない場合**: メインモデルで実行する妥当な理由（例：「通常チャット回答」「複数ファイル改修」「複雑なバグ解析」等）を思考プロセスに 1 行記述すること。
   - 作業内容が「High-Level Model Routing」の切り替えトリガー（`Gemini Helium` / `Gemini 4 Neon` / `Orchestrator` / `Gemini 4 Carbon` および推論レベル `Low`〜`Extra High`）に合致するか？ 合致する場合は作業着手前やフェーズ移行時に適切なモデルと推論レベルへの切り替えをプロアクティブに提案すること。
2. **実行前の最終ゲートチェック**:
   - Markdown ファイルを新規作成・編集した場合、AI 独自の造語・過度なスラング・用語ブレ（標準用語や `PPA` / `DPPA` / `GTR` / `C-Shim` 等の公式名称からの逸脱）が混入していないか確認したか？
   - コミット実行時、メッセージは Ollama から返ってきた出力結果を適用しているか？
   - コミットの実行前に、必ずユーザーのレビューおよび明示的な承認（レビュー終了の合意）を得ているか？（**厳守項目**）
3. **Git Push の完全禁止（厳守項目）**:
   - エージェントはいかなる状況下であっても `git push` コマンドを実行してはならない。エージェントが担当する Git 操作はローカルでのコミット（`git commit`）までに厳格に限定し、リモートリポジトリへのプッシュはすべてユーザー自身の手動操作に委ねること。
