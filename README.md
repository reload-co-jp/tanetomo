# タネトモ

> 物語、キャラクターの元をたどる。

アニメ・漫画などのエンタメ作品を入口に、キャラクター・能力・武器・世界観の背景にある神話・伝承を、原典と研究にもとづいて解説する知識メディアです。記事中の主張ごとに「事実／学説／異伝／創作／考察」を区別し、出典と該当箇所を示します。

## 基本構成：キャラクターから元ネタへ

サイトの基本単位は**作品のキャラクター**です。各キャラクターは次の順で説明します。

0. **導入**（任意：`hook`）：検索などで初めて来た読者向けのつかみ。作品と原典のギャップや意外な共通点を、問いかけや対比で示す。煽りは表現だけにとどめ、内容は `claimIds` で参照する主張の範囲で書く（`claimIds` 必須）。ページ冒頭に表示する
1. **キャラクター名**（作品での位置づけ：CREATIVE）
2. **名前の由来**（確認できる場合のみ）
3. **元ネタとの関係・使われている設定**：`relation.type` で関係の種類（`same` 原典の人物そのもの／`reincarnation` 転生・子孫・継承者／`model` モデル／`motif` モチーフ（要素の借用）／`namesake` 名前のみ借用）を、`relation.text` で「元ネタのどこを、どう使っているか」を書く。原典から受け継いだ要素、作品で読みかえた・描き変えた点、作品独自の点を区別して書くと関係が伝わりやすい（`text` を書く場合は `claimIds` が必要）。「使われている設定」（名前・能力・武器など）は `motifs[].aspect` から自動で集計して表示する。`relation` は任意で、省略時は「使われている設定」と元ネタの人物だけを表示する
4. **モチーフ（元ネタ）**：名前・称号・外見・能力・武器・立場などの要素ごとに「作品では」と「原典の神話では」を並べる
5. **元ネタの神話・物語**（人物・怪物ページ、解説記事へ）
6. **元ネタとの比較**：`comparisonPoints`（必須）で観点ごとに「作品では」と「元ネタでは」を短く並べ、共通・アレンジ・違い・作品独自の判定を付けた比較表にする。`comparison` にはそのまとめ（違い・共通点の意味づけ。EDITORIAL が中心）を書く。ページでは「元ネタとの関係」の直後に表示する
7. **根拠と出典**

神話の解説記事・人物ページ・作品ページにも、そのモチーフが登場するキャラクターの「元ネタ早見」が自動で表示されます。

逆方向（神話 → キャラクター）は `/origins/`（神話から逆引き）と各人物・怪物ページで引けます。キャラクターの `motifs[].figureId` を指定すれば自動で反映されます。

人物・怪物ページには `body`（解説本文）と `claims`（根拠）を書けます。形式は記事と同じで、段落の `claimIds` で主張を参照し、`fact` などの主張には出典（`sourceIds`）と該当箇所（`sourceLocation`）が必要です。本文の見出しはページの節見出しの下に入るため `level: 3` を使います。

作品ページ（`content/works/`）にも同じ形式で `body` と `claims` を書けます（「『作品名』の元ネタ・モチーフ」の節に表示）。キャラクターには `body` を書くと「詳しい解説」の節に表示され、根拠はキャラクターの `claims` を参照します。どちらも見出しは `level: 3` を使います。

人物・怪物ページの `<title>` は、その人物を主題にした解説記事（slug が同じ記事、または `figureIds` の先頭がその人物の記事）があれば「〇〇（神話）のプロフィール・登場作品」、なければ「〇〇（神話）とは」になります。「〇〇とは」の検索意図は解説記事が担い、人物ページはプロフィールと登場作品の一覧を担います。

作品・キャラクターの `<title>` と meta description は自動生成されますが、検索意図に合わせて個別に指定したい場合は `seoTitle`・`seoDescription` で上書きできます（記事は `title`・`description` がそのまま使われます）。

記事は「キャラクターの元ネタ」カテゴリー（`character-origins`）を基本とし、`characterIds` でキャラクターを指定して「キャラクター紹介 → 元ネタの神話 → 作品と原典の違い」の順に書きます。

## 技術スタック

- **Next.js 16**（App Router / Static Export）・**React 19**・**TypeScript**
- スタイル：ゼロランタイムの CSS-in-JS（`lib/styles/css.tsx`。React 19 の `<style href precedence>` で `<head>` に重複なく出力）。Tailwind CSS は不使用
- コンテンツ：`content/` 以下の JSON（DB・CMS なし）
- バリデーション：zod ＋ 独自の整合性チェック（`pnpm validate`）
- 検索：ビルド時に生成する静的インデックス（`/search-index.json`）
- デプロイ：GitHub Actions → GitHub Pages

## スクリプト

| コマンド               | 説明                                                                                                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`             | 開発サーバーを起動                                                                                                                                             |
| `pnpm validate`        | コンテンツの検証（`pnpm build` 前にも自動実行）                                                                                                                |
| `pnpm images:official` | 作品・キャラクターの公式画像（`officialImage`）を取得して引用画像として登録                                                                                    |
| `pnpm audit:sources`   | 出典の棚卸し（`--csv` / `--md` で一覧を書き出し）                                                                                                              |
| `pnpm audit:site`      | ビルド後のページ棚卸し（title・description の重複、h1、canonical、被リンク、本文文字数、リンク切れ。`--csv` / `--md`）                                         |
| `pnpm seo:demand`      | 検索需要データ（CSV）と既存ページの照合・コンテンツページの棚卸し（`--demand` / `--inventory` / `--md` / `--tracking`。手順は `docs/search-demand/README.md`） |
| `pnpm build`           | 静的サイトをビルド（`out/` に出力）                                                                                                                            |
| `pnpm test`            | テスト（バリデーション・検索・テキスト処理）                                                                                                                   |
| `pnpm lint`            | ESLint                                                                                                                                                         |
| `pnpm typecheck`       | TypeScript の型チェック                                                                                                                                        |
| `pnpm format`          | Prettier で整形（`format:check` で確認のみ）                                                                                                                   |

## ディレクトリ構成

```
content/                 記事・人物などのデータ（JSON）
  articles/              記事（1ファイル1記事。ファイル名 = slug）
  figures/               人物・怪物
  mythologies/           神話体系
  stories/               物語（エピソード）
  works/                 作品
  characters/            作品のキャラクター（作品ごとのサブフォルダ可。ファイル名 = slug）
  topics/                テーマ
  weapons/               神話の武器（解説記事・人物・キャラクターをつなぐ）
  categories/            記事カテゴリー
  sources/               出典（原典・研究書・Web）
  images/                画像のメタデータ（出典・作者・ライセンス）
  home.json              トップページの注目記事・人気記事
app/                     ページ（ルーティング）
components/              UI コンポーネント
lib/content/             スキーマ・読み込み・検証・関連付けロジック
lib/styles/              デザイントークン・CSS-in-JS
scripts/validate-content.ts
public/                  静的ファイル（画像・favicon・OGP 画像）
```

## ページ

| パス                                                        | 内容                                             |
| ----------------------------------------------------------- | ------------------------------------------------ |
| `/`                                                         | トップ                                           |
| `/articles/`                                                | 記事一覧（`/articles/page/N/` で続き）           |
| `/articles/category/[slug]/`                                | カテゴリー別一覧                                 |
| `/articles/tag/[tag]/`                                      | タグ別一覧（noindex）                            |
| `/articles/[slug]/`                                         | 記事詳細                                         |
| `/figures/`・`/figures/[slug]/`                             | 人物・怪物                                       |
| `/sources/`・`/sources/[slug]/`                             | 原典（神話・伝説・歴史・名作文学）               |
| `/origins/[media]/`                                         | 神話が元ネタの媒体別作品一覧（12作品以上の媒体） |
| `/sources/[slug]/works/`                                    | 元ネタにした作品一覧（6作品以上の神話・伝説）    |
| `/topics/`・`/topics/[slug]/`                               | テーマ                                           |
| `/works/`・`/works/[slug]/`                                 | 作品                                             |
| `/search/`                                                  | サイト内検索（noindex）                          |
| `/about/`・`/about/editorial-policy/`・`/about/references/` | 運営者情報・編集方針・参考文献                   |
| `/sitemap.xml`・`/robots.txt`・`/search-index.json`         | ビルド時に自動生成                               |

## 記事の追加方法

プログラムの修正は不要です。JSON を追加して `pnpm validate` を実行します。

1. `content/articles/<slug>.json` を作成（`slug` はファイル名と一致させる。半角英小文字・数字・ハイフン）
2. 使う出典が `content/sources/` になければ追加
3. 関連する人物・物語・テーマ・作品の ID を記事の `figureIds` などに指定
4. `pnpm validate` でエラーがないことを確認
5. 公開する場合は `"status": "published"`（下書きは `"draft"`。ビルドに含まれない）

記事一覧・カテゴリー・タグ・人物／神話／テーマ／作品ページの関連記事・関連記事レコメンド・サイトマップ・検索インデックスは自動で反映されます。

### 記事 JSON の例

```json
{
  "id": "medusa",
  "slug": "medusa",
  "title": "メデューサとは？ゴルゴンの伝承",
  "description": "160字以内の説明（meta description）",
  "lead": "リード文（省略時は description）",
  "category": "monsters",
  "tags": ["メデューサ", "ゴルゴン"],
  "publishedAt": "2026-11-17",
  "updatedAt": "2026-11-17",
  "status": "published",
  "figureIds": ["medusa"],
  "mythologyIds": ["greek"],
  "storyIds": ["perseus-medusa"],
  "workIds": [],
  "topicIds": ["monsters"],
  "sourceIds": ["hesiod-theogony"],
  "body": [
    { "type": "heading", "level": 2, "text": "見出し", "anchor": "basics" },
    {
      "type": "paragraph",
      "text": "本文。**強調** や [リンク](/articles/pegasus/) が使える。",
      "claimIds": ["medusa-gorgon-sisters"]
    }
  ],
  "claims": [
    {
      "id": "medusa-gorgon-sisters",
      "text": "ゴルゴンはポルキュスとケトの娘で三姉妹である。",
      "classification": "fact",
      "sourceIds": ["hesiod-theogony"],
      "sourceLocation": "『神統記』270–276行",
      "verificationStatus": "verified"
    }
  ]
}
```

### 本文ブロック

| type        | 用途                                                                                                                                   |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `heading`   | 見出し（`level`: 2 / 3 / 4）。2・3 は目次に自動で載る                                                                                  |
| `paragraph` | 段落。`claimIds` で根拠となる主張を紐づけると情報区分ラベルを表示                                                                      |
| `list`      | 箇条書き（`ordered: true` で番号付き）                                                                                                 |
| `quote`     | 引用（`sourceId`・`location` 必須。訳者の注記は `translationNote`）                                                                    |
| `note`      | 情報区分付きの囲み記事（`classification` 必須）                                                                                        |
| `image`     | 画像（`content/images/` に登録した ID を指定）                                                                                         |
| `table`     | 表（`head` に列見出し、`rows` に行。1 列目は行見出し。`caption`・`claimIds` は任意）。セル内でも `[テキスト](/path/)` のリンクが使える |

### 情報区分（classification）

| 値            | ラベル      | 意味                   | 出典         |
| ------------- | ----------- | ---------------------- | ------------ |
| `fact`        | FACT        | 史料等で確認できる事実 | 必須         |
| `scholarship` | SCHOLARSHIP | 学術的な説・解釈       | 必須         |
| `variant`     | VARIANT     | 異なる伝承・異説       | 必須         |
| `creative`    | CREATIVE    | 作品独自の創作         | 推奨（作品） |
| `editorial`   | EDITORIAL   | 筆者の考察             | 任意         |

Claim の ID は全記事で一意にします（`<記事slug>-<名前>` を推奨）。

### 検証ステータス（verificationStatus）

| 値                   | 表示     | 判定基準                                                                                                                                             |
| -------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `verified`           | なし     | 信頼できる出典を実際に確認し、その出典の該当箇所（`sourceLocation`）が主張を直接裏付けている                                                         |
| `partially_verified` | 一部確認 | 主張の一部は確認できたが、全体を裏付けるには不足がある。原資料が未確認で Wikipedia などでのみ確認した場合もここ。`note` に確認できていない範囲を書く |
| `unverified`         | 未確認   | 出典が未確認、または主張との対応が確認できていない。公開データには使えない（下書きのみ）                                                             |
| `disputed`           | 諸説あり | 資料によって説明が異なる、または学術的に見解が分かれている。`note` に代表的な説と異説を書く                                                          |

運用ルール：

- Wikipedia に書かれているという理由だけで `verified` にしない。出典が存在するだけでも `verified` にしない
- 出典のどの箇所が主張を裏付けるのかを確認し、`sourceLocation` に書く
- Wikipedia は調査の入口として使い、脚注から原典・参考文献をたどる。重要な事実の根拠に Wikipedia しかない場合は、断定を避けて `partially_verified` にするか、記述を削除・保留する
- 原典が外国語の場合は、原文の書誌情報と利用した翻訳を出典（`translator`）や引用の `translationNote` に記録する
- 複数の説がある場合は代表的な説と異説を区別し、一つの説にまとめない（`variant` / `disputed`）
- 編集部の解釈は `editorial` とし、史実や原典の事実として書かない。作品の設定は `creative` とし、作品本編・公式資料で確認する（Wikipedia 経由の場合は `note` に明記し `partially_verified` を推奨）
- `creative` / `editorial` の `verified` は「編集部が内容と根拠の対応を確認した」ことを表す

### 出典の信頼度（reliability）

出典（`content/sources/`）には `reliability` で資料の種類（信頼度の区分）を指定できます。省略時は `type` から決まります（`primary`・`translation` → 一次資料、`work` → 公式資料、`secondary` → 学術資料、`reference` → 信頼できる二次資料、`web` → 一般的な参考資料）。公式サイトや作者本人のエッセイなど `web` でも信頼できるものは明示的に指定します。

| 値          | 区分               | 例                                                               |
| ----------- | ------------------ | ---------------------------------------------------------------- |
| `primary`   | 一次資料           | 神話の原典・古典文学・歴史資料・当事者の記録・公的機関の資料     |
| `scholarly` | 学術資料           | 査読付き論文・大学や研究機関の出版物・学術書                     |
| `official`  | 公式資料           | 作品本編・作品の公式サイト・公式設定資料・作者や制作者本人の発言 |
| `secondary` | 信頼できる二次資料 | 専門家の解説・事典・博物館や図書館の解説・出版社や報道機関の記事 |
| `general`   | 一般的な参考資料   | Wikipedia・個人ブログ・まとめサイト                              |

出典の区分と、主張の検証ステータスは別の概念です。区分は「どの種類の資料か」、検証ステータスは「その資料で主張を実際に確認できたか」を表します。公式資料は作品の設定（`creative`）の根拠であり、神話・歴史の内容（`fact`）の根拠にはしません。作品がその神話・資料を参照したことの根拠にもなりません（制作者が参照を明言している場合を除く）。

### 主張の状態の区別（classification × verificationStatus × 出典の区分）

主張の状態は、情報区分・検証ステータス・出典の区分の組み合わせで表します。新しい値は増やさず、次の対応で運用します。

| 状態                                 | 表し方                                                                                                                |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| 一次資料・研究資料で根拠を確認できた | `fact` / `scholarship` ＋ `verified`、出典が `primary` / `scholarly`                                                  |
| 信頼できる二次資料で確認できた       | `fact` / `scholarship` ＋ `verified`、出典が `secondary`                                                              |
| 複数の説があり確定できない           | `variant`（異伝そのものを紹介する場合）または `disputed`（どれが正しいか決められない場合）。`note` に代表的な説と異説 |
| 作品独自の設定である                 | `creative`。作品本編・公式資料で確認したものだけ `verified`、Wikipedia 経由なら `partially_verified`                  |
| 編集者の解釈・推測である             | `editorial`（「〜と読める」「〜と考えられる」と書き、断定しない）                                                     |
| 根拠が不足しており追加調査が必要     | `partially_verified`（`note` に未確認の範囲）。公開できない段階は `unverified`                                        |

`fact` / `scholarship` / `variant` の主張が `general` の出典だけを根拠に `verified` になっていると、検証エラーになります。

### バリデーションで検出するもの

- JSON の構文エラー・必須項目の不足・型の誤り・ファイル名と slug の不一致
- 存在しない関連 ID（人物・神話・物語・作品・テーマ・出典・画像・カテゴリー）
- 出典のない `fact` / `scholarship` / `variant` の主張、該当箇所の未記入（警告）
- 公開記事に含まれる `unverified` の主張、本文が参照する存在しない主張
- 記事の `sourceIds` に含まれていない出典の使用
- ID・slug・見出しアンカーの重複、予約語 slug（`page` / `category` / `tag`）
- 不正な `verificationStatus`・`classification`（スキーマ検証）
- Wikipedia など一般的な参考資料だけを根拠に `verified` になっている `fact` / `scholarship` / `variant`（エラー）、`note` に Wikipedia 経由と書かれた `verified`（警告）、`note` のない `partially_verified`（警告）
- 見出し階層の不整合（エラー）：記事の本文は h2 から始め、レベルを飛ばさない（h2 → h4 など）。人物・作品・キャラクター・神話の本文はページの節（h2）の中に入るため h3 から始める。本文のない見出し（警告）
- 内部リンク（`[テキスト](/path/)`）のリンク切れ・下書きや準備中ページへのリンク・存在しないアンカー（公開ページではエラー）、末尾 `/` の欠落・自分自身へのリンク・同じページへの4回以上のリンク（警告）
- 空白だけのタイトル・説明・本文・claim（エラー）
- どこからも参照されていない出典（警告）
- 公開記事・作品・キャラクターで明示指定した title / description の重複（警告）
- ほかのページの本文から一度も内部リンクされていない公開記事（改善候補 info。`pnpm validate --info` で一覧表示）

警告と改善候補（info）はビルドを止めませんが、エラーがあると `pnpm validate`（CI の Check ワークフローと `pnpm build` の prebuild）が失敗します。

## キャラクター・設定・事件・セリフの追加方法

`content/characters/<作品>/<slug>.json` を作成します。登場人物だけでなく、作品の設定（場所・組織・道具・世界観など）や作中の事件・出来事、セリフも同じ形式で扱えます。種類は `kind` で指定します（`character`＝キャラクター〔既定〕／`setting`＝設定／`event`＝事件／`line`＝セリフ）。種類に応じて一覧・作品ページでの分類、見出し、パンくず、検索結果のラベル、構造化データ（Person / Thing / Event / Quotation）が切り替わります。作品の設定は `creative`（出典は作品）、原典の内容は `fact` など出典付きの主張で根拠を示します。`motifs[].inMyth` には出典付きの主張が必須です。

```json
{
  "id": "saint-seiya-seiya",
  "slug": "saint-seiya-seiya",
  "kind": "character",
  "name": "星矢",
  "reading": "せいや",
  "workId": "saint-seiya",
  "description": { "text": "作品での位置づけ", "claimIds": ["ss-seiya-work"] },
  "nameOrigin": {
    "text": "名前の由来（確認できる場合のみ）",
    "claimIds": ["..."]
  },
  "motifs": [
    {
      "aspect": "title",
      "figureId": "pegasus",
      "label": "ペガサス（天馬）",
      "inWork": { "text": "作品では…", "claimIds": ["ss-seiya-work-pegasus"] },
      "inMyth": { "text": "原典では…", "claimIds": ["ss-seiya-myth-birth"] }
    }
  ],
  "comparison": [
    { "text": "作品と原典の違い", "claimIds": ["ss-seiya-cmp-horse"] }
  ],
  "comparisonPoints": [
    {
      "label": "乗り手と戦士",
      "verdict": "different",
      "inWork": { "text": "自ら戦う戦士", "claimIds": ["ss-seiya-work"] },
      "inMyth": {
        "text": "英雄ベレロポンを乗せる馬",
        "claimIds": ["ss-seiya-myth-bellerophon"]
      }
    }
  ],
  "claims": [],
  "sourceIds": ["work-saint-seiya", "hesiod-theogony"]
}
```

`aspect` は `name`（名前）・`title`（称号）・`appearance`（外見）・`ability`（能力）・`weapon`（武器・道具）・`role`（立場）・`personality`（性格）・`episode`（エピソード）・`setting`（設定）・`place`（場所・地名）・`organization`（組織・集団）・`plot`（筋立て・展開）・`line`（セリフ）。最初のモチーフが「主な元ネタ」になります。記事側で `characterIds` を指定すると、記事冒頭にそのキャラクター（設定・事件も可）の元ネタ早見が表示されます。

`comparisonPoints` は元ネタとの比較表です。生まれ・武器・人物関係・最期など、読者が比べたい観点を `label` に書き、3〜5件を目安に登録します。`inWork`・`inMyth` は 40 字程度までの短い文にし、`claimIds` で参照する主張に書かれている範囲だけを書きます。`verdict` は次の4種類です。

| `verdict`   | 表示     | 使う場面                                                                                                                          |
| ----------- | -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `common`    | 共通     | 元ネタの要素をそのまま受け継いでいる                                                                                              |
| `arranged`  | アレンジ | 元ネタの要素を踏まえつつ、形や意味を変えている                                                                                    |
| `different` | 違い     | 同じ事柄について、作品と元ネタの内容が食い違う                                                                                    |
| `original`  | 作品独自 | 作品だけにあり、登録した主張の範囲では元ネタ側に対応する要素を示せない（`inMyth` は書かない。それ以外の判定では `inMyth` が必須） |

`inMyth` には `motifs[].inMyth` と同じく、出典付きの主張（`fact` / `scholarship` / `variant`）が必要です。

セリフ（`kind: "line"`）は次の項目を使います。元ネタが1つで短く済むセリフは、単独ページにせず、話し手のキャラクターの `motifs` に `aspect: "line"` で書きます。

- `speakerId`（必須）：話し手。同じ作品のキャラクターの id。話し手のページにもセリフへのリンクが自動で表示されます
- `workLocation`（必須）：作品での該当箇所（巻・話、場面など）。事件にも書けます
- `verbatim`：`true` にすると `name` を原文どおりの引用として「」付きで扱います。作品本編で一字一句を確認した場合だけ指定できます（`description` に `verified` の `creative` の主張が必要）。省略時は `name` に要旨を書き、引用符は付けません

`spoiler` にネタバレの範囲（例：「合従軍編の結末」）を書くと、ページ冒頭に注意書きが表示されます。種類を問わず使えます。

### 神話の武器との紐づけ

武器は `content/weapons/weapons.json` に登録します（`figureIds`＝原典でゆかりの人物（持ち主・作り手など）、`articleId`・`anchor`＝解説する記事と見出し）。キャラクターの `weapons` に武器の ID・関係・根拠を書くと、キャラクターページ、ゆかりの人物のページ、武器の解説記事の対応表に自動で表示されます。

```json
"weapons": [
  { "weaponId": "mjolnir", "relation": "wields", "claimIds": ["作品側の claim の ID"] }
]
```

`relation` は `wields`（その武器を使う）、`motif`（持ち物や技のモチーフ）、`name`（名前の由来）のいずれかです。対応表は、記事の `body` に `{ "type": "weaponCharacters" }` を置いた位置に出力されます。

設定の例は `content/characters/laputa/laputa-laputa.json`（ラピュタ）、事件の例は `content/characters/record-of-ragnarok/record-of-ragnarok-ragnarok.json`（ラグナロク）、セリフの例は `content/characters/fate-grand-order/fgo-marie-brioche.json` を参照してください。URL はキャラクターと共通の `/characters/<slug>/` です。

### 画像

`public/images/...` にファイルを置き、`content/images/` にメタデータを登録します。出典・作者・ライセンス・クレジットは必須です。

```json
{
  "id": "medusa-caravaggio",
  "src": "/images/articles/medusa.jpg",
  "width": 1200,
  "height": 675,
  "alt": "代替テキスト",
  "source": "所蔵館・出典",
  "sourceUrl": "https://...",
  "author": "作者",
  "license": "Public Domain",
  "credit": "クレジット表記",
  "aiGenerated": false
}
```

画像が未登録の記事は、主な人物名を使ったタイポグラフィのアイキャッチが自動で表示されます。アニメ・漫画の公式画像や書籍の図版は、次の「公式画像（引用）」の手順以外では使用しないでください。

### 公式画像（引用）

作品・キャラクターの画像は、公式サイトの画像を引用として掲載できます。作品・キャラクターの JSON に `officialImage` を書き、`pnpm images:official` を実行すると、画像を取得して webp に変換し（`public/images/official/`）、`content/images/official-work-<slug>.json`・`official-character-<slug>.json` を作成して、作品は `imageIds` の先頭、キャラクターは `imageId` に登録します。

```json
"officialImage": {
  "pageUrl": "https://kingdom-anime.com/",
  "label": "TVアニメ「キングダム」公式サイト",
  "copyright": "©原泰久／集英社・キングダム製作委員会"
}
```

- `pageUrl`：画像を掲載している公式ページ（引用元として表示・リンク）。`imageUrl` を省略すると、このページの `og:image` を取得します
- `imageUrl`：画像の URL（キャラクター画像など、og:image 以外を使う場合）
- `label`：引用元として表示するページ名（省略時は「『作品名』公式サイト」）
- `copyright`：公式サイトに記載の著作権表記をそのまま書く（省略時は「©作品の author」）

取得した画像は `quotation: true`（引用画像）として登録され、作品ページ・キャラクターページでは「引用元：（公式ページへのリンク）（著作権表記）」、一覧のカードでは画像の上に著作権表記を表示します。SNS で画像だけが単独表示されないよう、引用画像は OGP・構造化データの画像には使いません（パブリックドメインの画像があればそちらを使います）。

- 取得済みの画像は再取得しません（取り直す場合は `--force`、特定の作品だけ取得する場合は slug を指定：`pnpm images:official kingdom`）
- サイトが画像の取得を拒否する場合（403 など）は、回避せず `officialImage` を削除してください
- 引用は本文（元ネタ解説）が主、画像が従となる範囲で行い、公式サイトの利用規約で転載が禁止されていないか確認してください
- 取得には `curl`、変換には ImageMagick（`convert`・`identify`）が必要です

### title・description の自動生成

キャラクター・作品・原典ページの title と description は `lib/seo.ts` で生成します（42 字を超える場合は短い形に切り替え）。

- キャラクター：「{名前}の元ネタは？{神話名}の{人物名}を解説」。名前と元ネタが同じなら「…との違い」、史実の人物は「史実の…」
- 作品：キャラクターが 0〜1 件なら「『X』の元ネタは？{神話名}とのつながりを解説」、2 件以上なら「『X』{種別}の元ネタ一覧｜{神話名}のモチーフ」。description は 2〜3 件なら「A・Bの2人の元ネタ」、4 件以上なら「A・B・Cなどキャラクター8人の元ネタ」（設定・事件を含む場合は「件」）。0 件のときはキャラクターや件数に触れず、関連記事の有無で文を切り替える（h1 も「『X』の元ネタ」）
- 原典：「{原典}とは？主な神々・物語と元ネタにした作品」

作品・キャラクターの JSON に `seoTitle`・`seoDescription` を書くと自動生成より優先されます。作品ページには「同じ元ネタが登場する作品」、原典ページには「{原典}を元ネタにした作品」が自動で表示されます。

## 編集方針（コンテンツ作成時の注意）

- 原典・研究資料を実際に確認してから書く。架空の出典・未確認の引用を登録しない
- 主張には出典と該当箇所（行番号・巻章節）を付ける。出典は一次資料 → 学術資料 → 信頼できる二次資料 → 一般的な参考資料の順に優先する
- 作品と神話の関係を根拠なく断定しない（作品の設定は `creative`）
- 古典の年代は「頃」「諸説あり」と幅をもたせる

## 環境変数・デプロイ

GitHub Actions（`.github/workflows/deploy.yml`）で `main` への push 時に GitHub Pages へデプロイします。Settings → Pages の Source を「GitHub Actions」にしてください。以下はリポジトリの Actions Variables で設定できます（未設定なら既定値）。

| 変数                                            | 既定値 / 説明                                                      |
| ----------------------------------------------- | ------------------------------------------------------------------ |
| `NEXT_PUBLIC_SITE_URL`                          | `https://tanetomo.reload.co.jp`（canonical・OGP・sitemap）         |
| `NEXT_PUBLIC_BASE_PATH`                         | 空（ルート直下）。サブパスで公開する場合のみ指定                   |
| `NEXT_PUBLIC_GA_ID`                             | GA4 測定 ID。未設定なら計測タグを出力しない                        |
| `NEXT_PUBLIC_ADSENSE_CLIENT`                    | AdSense の `ca-pub-...`。未設定なら広告を出力しない                |
| `NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE` / `_SIDEBAR` | 記事末尾・サイドバーの広告ユニット ID                              |
| `NEXT_PUBLIC_ADSENSE_SLOT_IN_ARTICLE`           | 本文中（偶数番目の大見出し前）の記事内広告 ID（既定 `4625326006`） |
| `NEXT_PUBLIC_ADSENSE_SLOT_COMMON`               | 全ページ下部の共通広告ユニット ID（既定 `4829146611`）             |
| `NEXT_PUBLIC_GSC_VERIFICATION`                  | Search Console の所有権確認トークン                                |

> 独自ドメイン `tanetomo.reload.co.jp` は `public/CNAME` で設定。DNS に `reload-co-jp.github.io` への CNAME レコードを追加し、Settings → Pages の Custom domain に同じドメインを設定してください。

## ライセンス

ISC
