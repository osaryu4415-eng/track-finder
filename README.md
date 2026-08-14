# Track Finder Web

全国の陸上競技場を検索できるWebアプリ。Flutter版（`../track_finder`）からの移行プロジェクト。
Flutter版は変更・削除せず、データソース兼参考実装として残している。今後はこちらのWeb版をメインとして開発する。

## 施設数について：449件と445件はなぜ違うか

JAAF（日本陸上競技連盟）の「都道府県別公認陸上競技場一覧表」に載っている施設は**449件**。
このアプリに登録されている施設は**445件**。この2つの数字は次の理由で一致しない。

| 区分 | 件数 | 説明 |
|---|---|---|
| JAAF一覧・独立登録 (`registeredSeparate`) | 375 | JAAF一覧から機械的に取り込み、独立した施設として登録済み |
| JAAF一覧・既存施設へ統合 (`registeredMerged`) | 50 | 公式サイト等で個別調査済みの施設に、JAAF公認番号を後から統合 |
| JAAF一覧・未確定候補 (`candidateUnconfirmed`) | 24 | 名称が似た登録済み施設があるが、市区町村レベルで確証が取れず**公認番号を付与していない**（推測はしない） |
| **JAAF一覧 合計** | **449** | |
| Web版・JAAF番号を持つ施設 | 425 | 上記 375 + 50 |
| Web版・JAAF一覧に無い独自登録施設 | 20 | 個別調査で見つけた非公認施設・公認種別未確定施設など（東新小岩運動場・和田堀公園第２陸上競技場を含む） |
| **Web版 登録施設 合計** | **445**（公認427 / 非公認18 / 大学関連28） | |

この分類は `data/jaaf-reconciliation.json`（`../track_finder/tool/import_jaaf.dart --emit-reconciliation` の出力）で
再現できる。`npm run reconciliation-report` / `npm run audit-data` で自動検証している。

**candidateUnconfirmed の24件は、どの施設のjaafNumberフィールドにも現れない。** 名前が似ているというだけで
公認番号を推測で紐付けることはしていない（本競技場と補助競技場を誤って統合しないため）。この24件には
**今後も**推測でJAAF番号を付与しない。

## データモデルの原則

- `facilityType`: `certified`（公認）／`nonCertified`（非公認）を明確に区別する。JAAF一覧に載っていること自体を
  検索対象の条件にはしていない（非公認18件も通常検索対象。大学関連施設のみ既定で除外）
- 大学施設は `universityRelated=true` としてDBに保持したまま、`excludeFromDefaultSearch` で通常検索から外す。
  `usage.generalUse === true` が公式確認できた場合のみ通常検索に戻る（固定値ではなく `universityRelated && generalUse !== true` から都度算出）
- `usage.individualUse` / `track.lighting` / 料金などは `true`（確認済み・可能）／`false`（確認済み・不可）／`null`（公式記載なし）の3値。
  `null` を `false` と混同しない
- 本競技場と補助競技場は別施設として扱う（`tool/import_jaaf.dart` の名前マッチングは「補助」の有無が食い違う組を統合しない）
- 料金は `kind`（individual/general/rental/night/trackOnly/fieldOnly/indoor/trainingRoom/auxiliaryTrack等）で完全に分離する
- 座標は確認できない限り `null`。推測した座標を登録しない

## セットアップ

Node.js のバージョンは [.nvmrc](.nvmrc) / `package.json` の `engines.node`（`>=20.9.0`）で固定している。

```bash
nvm use            # .nvmrc を使う場合
npm install
cp .env.local.example .env.local   # Supabase/Maps/管理画面認証は未設定でも動く
npm run dev
```

## 環境変数

`.env.local`（ローカル）またはホスティング先の環境変数設定に入れる。**`.env.local` はコミットしない**
（`.gitignore` の `.env*` で除外済み）。値は [.env.local.example](.env.local.example) を参照。

### 必須（本番公開に必要）

| 変数 | 用途 |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | sitemap.xml / robots.txt / OGP / canonical の絶対URL生成に使う。未設定だと `localhost` が公開HTMLに残る |
| `ADMIN_BASIC_AUTH_USER` | `/admin/*` のBasic認証ユーザー名 |
| `ADMIN_BASIC_AUTH_PASSWORD` | `/admin/*` のBasic認証パスワード |

`npm run check-production-env` でこの3つの設定漏れを検出できる。

### Google Maps（任意）

| 変数 | 用途 |
|---|---|
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | 未設定なら地図はプレースホルダー表示（座標のある施設の一覧）になる。アプリ全体は壊れない |

Maps JavaScript API のキーはブラウザから直接呼ぶ性質上、クライアントに露出することを前提に設計されている
（`NEXT_PUBLIC_` プレフィックス）。そのため**キー自体の秘匿ではなく、使用制限で守る**:

1. [Google Cloud Console](https://console.cloud.google.com/) → 該当プロジェクト → 「APIとサービス」→「認証情報」
2. 対象のAPIキーを選択 →「アプリケーションの制限」を **HTTPリファラー（ウェブサイト）** に設定
3. 本番ドメイン（例 `https://your-domain.vercel.app/*`）を許可リストに追加。プレビュー環境を使うなら
   `https://*.vercel.app/*` も追加
4. 「APIの制限」で **Maps JavaScript API** のみに絞る

### Supabase（任意）

| 変数 | 用途 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | 未設定ならローカルJSON（`data/facilities.export.json`）で動作 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 同上。クライアントに露出する前提の読み取り専用キー（RLSでanonはSELECTのみ許可） |
| `SUPABASE_SERVICE_ROLE_KEY` | 移行スクリプト専用。`NEXT_PUBLIC_` を付けない＝クライアントバンドルに絶対に含まれない |

## 本番デプロイ（Vercel）

第一候補はVercel（Next.jsとの親和性が高く、無料枠で本アプリの規模には十分）。

1. このリポジトリをGitHub等にpushする
2. [vercel.com](https://vercel.com) でGitHubリポジトリをインポート（Framework Presetは自動でNext.jsと認識される）
3. Project Settings → Environment Variables に、上記「必須」の3つ（+任意でMaps/Supabase）を設定
   - Production / Preview / Development のスコープを適切に選ぶ（`ADMIN_BASIC_AUTH_*` は最低でもProductionに必須）
4. Deploy
5. デプロイ後、実際に発行されたURLで動作確認:
   ```bash
   curl -I https://<発行されたURL>/
   curl -I https://<発行されたURL>/admin/completeness   # 401 になることを確認
   ```

Vercel CLIを使う場合:

```bash
npm i -g vercel
vercel login       # ブラウザでの認証が必要（本人のアカウントでのみ実行可能）
vercel link
vercel env add NEXT_PUBLIC_SITE_URL production
vercel env add ADMIN_BASIC_AUTH_USER production
vercel env add ADMIN_BASIC_AUTH_PASSWORD production
vercel --prod
```

`vercel login` はブラウザ認証（またはトークン）が必要で、このリポジトリの作業だけでは完了できない。
実行できるのはアカウントを持つ本人のみ。

### `/admin/*` の保護について

[src/proxy.ts](src/proxy.ts)（Next.js 16 の middleware 後継）でBasic認証をかけている。
資格情報が未設定のまま本番（`NODE_ENV=production`）で動かした場合は 503 で塞ぐ **fail-closed** 設計。
開発環境では資格情報が無くても通す（ローカルの調査ツールとして使えるように）。
Supabase Auth へ移行する際は `proxy.ts` の `isAuthorized` をセッション検証へ差し替えるだけでよい
（matcher・呼び出し側は変更不要）。robots.txt の `Disallow: /admin` はクロール避けの補助であり、
実際のアクセス制御は proxy.ts が行う。

## データソースの切り替え（ローカルJSON ⇔ Supabase）

`NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` が未設定なら、自動的にローカルJSON
（`data/facilities.export.json`）を使う。Supabase未接続でも開発・テスト・本番公開ができる。

Supabaseへ切り替える手順（**認証情報が無い間は実DBに一切触れない**）：

1. `supabase/migrations/0001_init.sql` → `0002_normalize.sql` → `0003_rls.sql` の順で対象プロジェクトへ適用する
2. `.env.local` に `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` を設定する
   （service role keyはコミットしない。クライアントにも渡らない）
3. `npm run supabase:dry-run` — ローカルJSONの整合性検証とSupabase接続確認のみ行い、**何も書き込まない**
4. 件数・重複が想定通りであることを確認したら `npm run supabase:import` で実投入する
   （id基準のupsert。既存の他施設データは消さない。投入後に件数を自動で再照合する）

## データ更新（Flutter版から再エクスポート）

```bash
cd ../track_finder
dart run tool/export_web_data.dart
dart run tool/import_jaaf.dart <jaaf-list.txt> --emit-reconciliation ../track-finder-web/data/jaaf-reconciliation.json
```

## テスト・検証

```bash
npm test                       # Vitest
npm run build                  # production build
npm run lint                   # ESLint
npm run audit-data             # 445施設の完全監査（重複・矛盾・URL形式・null/false混同の静的検査など）
npm run reconciliation-report  # JAAF449件とWeb施設の詳細な突き合わせ（施設名・都道府県・マッチ方法つき）
npm run validate-data          # ID/JAAF番号の重複・449件との整合性を検証
npm run check-production-env   # 本番デプロイに必要な環境変数の設定漏れを検出
```

`npm run audit-data` の出力は `data/audit-report.json`、`npm run reconciliation-report` の出力は
`data/jaaf-reconciliation-detailed.json` に保存される。いずれも「人間確認が必要」な項目は自動修正しない。

## 主な機能

- 検索（キーワード／都道府県／公認・非公認／公認種別／個人利用可能／料金情報あり／ナイター／予約可能／大学施設表示）。
  すべてスマホ375px幅で横スクロールなし、詳細フィルタは折りたたみ式
- 施設詳細（利用可否→個人利用→料金→利用時間→予約→公式サイト→住所→地図→公認情報 の優先順位で表示。
  未確認の項目は必ず「公式サイトに記載なし」と表示し、「不可」とは区別する）
- 地図（`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` 未設定時はプレースホルダー表示。設定済みならGoogle Maps上にピン表示、
  クリックで詳細へ遷移、公認/非公認を色分け、座標の無い施設にはピンを生成しない、
  「表示中の地図範囲のみ一覧に反映」フィルタあり）
- 現在地から近い順（ユーザーが「現在地から近い順に並べる」ボタンを押した場合のみ位置情報を取得。自動取得はしない）
- お気に入り（localStorage、ログイン不要。大学施設を含め、除外フィルタとは無関係に一覧表示される。
  存在しない施設IDが残っていてもクラッシュしない）
- カレンダー（`/calendar`。Flutter版 `features/calendar` の移植。月表示・日別の空き状況・自分の練習予定。
  カレンダーに表示する施設はお気に入りとは別のlocalStorageキーで管理する。
  **空き状況は開発用のサンプルデータ**（`src/lib/sampleAvailability.ts`、実際の自動取得Collectorは未実装）で、
  画面にも常時その旨を明示する。60秒ごとに自動更新（`src/lib/useAutoRefresh.ts`）し「最終更新」時刻を表示する
  （値自体は日付から決定的に決まるため変わらないが、実データCollector導入後も同じ仕組みでポーリングできる）。
  自分の練習予定はlocalStorageに保存され、サーバー同期は無い
- `/admin/completeness`（データ調査の優先順位ツール。値を書き換える機能ではなく、次にどの施設のどの項目を
  公式サイトで確認すべきかを表示するだけ。本番では認証必須）

## 未実装・既知の制約

- Supabaseへの本番投入（接続情報が揃い次第。migrationは用意済み・未適用）
- 空き状況Collector（公式ページの実際の空き状況を自動取得する機能。カレンダーの空き状況は現状サンプルデータで、
  施設詳細ページの「空き状況」欄は公式ページへのリンクのみ）
- 個人予定（カレンダー）はlocalStorageのみで、端末・ブラウザ間の同期は無い
- 地図の「地図範囲で検索」は現在のビュー内の一覧フィルタのみ。サーバー側の範囲検索（bbox）はまだ無い
- `/admin/completeness` はBasic認証（暫定）。Supabase Auth等への移行余地あり
