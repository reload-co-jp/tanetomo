import { z } from "zod"

/**
 * コンテンツデータの型定義とバリデーションスキーマ。
 * content/ 以下の JSON はすべてここで定義したスキーマで検証される。
 */

const id = z
  .string()
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "id/slug は半角英小文字・数字・ハイフンのみ"
  )
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "日付は YYYY-MM-DD 形式")
const ids = z.array(id).default([])

/** 情報区分 */
export const classifications = [
  "fact",
  "scholarship",
  "variant",
  "creative",
  "editorial",
] as const
export const classificationSchema = z.enum(classifications)
export type Classification = z.infer<typeof classificationSchema>

// ---------------------------------------------------------------------------
// 記事本文ブロック
// ---------------------------------------------------------------------------

const claimRefs = { claimIds: ids }

export const blockSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("heading"),
    /** 見出しレベル。記事の大見出しは 2、その下は 3、さらに細分化する場合は 4 */
    level: z.union([z.literal(2), z.literal(3), z.literal(4)]),
    text: z.string().min(1),
    /** 目次・アンカー用ID。省略時は自動採番 */
    anchor: id.optional(),
  }),
  z.object({
    type: z.literal("paragraph"),
    text: z.string().min(1),
    ...claimRefs,
  }),
  z.object({
    type: z.literal("list"),
    ordered: z.boolean().default(false),
    items: z.array(z.string().min(1)).min(1),
    ...claimRefs,
  }),
  z.object({
    type: z.literal("quote"),
    text: z.string().min(1),
    /** 引用元（Source ID） */
    sourceId: id,
    /** 該当箇所（行番号・巻章など） */
    location: z.string().optional(),
    /** 訳者・訳文についての注記（例: 「拙訳」） */
    translationNote: z.string().optional(),
    ...claimRefs,
  }),
  z.object({
    type: z.literal("note"),
    /** 情報区分。囲み記事として区分ラベル付きで表示する */
    classification: classificationSchema,
    title: z.string().optional(),
    text: z.string().min(1),
    ...claimRefs,
  }),
  z.object({
    type: z.literal("image"),
    imageId: id,
    caption: z.string().optional(),
  }),
  z.object({
    /** 比較表（原典と作品の対応など）。セルにはインライン記法（リンク・強調）を使える */
    type: z.literal("table"),
    /** 表の見出し（キャプション） */
    caption: z.string().optional(),
    /** 列見出し */
    head: z.array(z.string().min(1)).min(2),
    /** 行（各行のセル数は列見出しと同じにする） */
    rows: z.array(z.array(z.string())).min(1),
    ...claimRefs,
  }),
  z.object({
    /**
     * 武器と、その武器に紐づくキャラクターの表。content/weapons と
     * キャラクターの weapons から自動で作る（根拠は各キャラクターのページに示す）
     */
    type: z.literal("weaponCharacters"),
  }),
])
export type Block = z.infer<typeof blockSchema>

// ---------------------------------------------------------------------------
// 主張（Claim）
// ---------------------------------------------------------------------------

/**
 * 検証ステータス。判定基準は README「検証ステータス（verificationStatus）」を参照。
 * - verified: 信頼できる出典を確認し、その出典が主張を直接裏付けている
 * - partially_verified: 主張の一部は確認できたが、全体を裏付けるには不足がある
 *   （原資料未確認で、Wikipedia など一般的な参考資料のみで確認した場合を含む）
 * - unverified: 出典が未確認、または主張との対応が確認できていない（公開不可）
 * - disputed: 資料によって説明が異なる、または学術的に見解が分かれている
 */
export const verificationStatuses = {
  verified: "確認済み",
  partially_verified: "一部確認",
  unverified: "未確認",
  disputed: "諸説あり",
} as const
export type VerificationStatus = keyof typeof verificationStatuses
export const verificationStatusSchema = z.enum(
  Object.keys(verificationStatuses) as [
    VerificationStatus,
    ...VerificationStatus[],
  ]
)

export const claimSchema = z.object({
  id,
  text: z.string().min(1),
  classification: classificationSchema,
  sourceIds: ids,
  /** 該当箇所。sourceIds が複数の場合は「出典ID: 箇所」の形で書いてもよい */
  sourceLocation: z.string().optional(),
  verificationStatus: verificationStatusSchema,
  /** 補足（解釈の幅、異説、確認できていない範囲など） */
  note: z.string().optional(),
})
export type Claim = z.infer<typeof claimSchema>

// ---------------------------------------------------------------------------
// 記事
// ---------------------------------------------------------------------------

export const articleSchema = z.object({
  id,
  slug: id,
  title: z.string().min(1),
  /** 一覧・カードで使う短いタイトル（省略時は title） */
  shortTitle: z.string().optional(),
  /** 画像がない場合のアイキャッチに表示する語（省略時は主な人物名） */
  eyecatchText: z.string().optional(),
  description: z.string().min(1).max(160, "description は160字以内"),
  /** リード文（省略時は description） */
  lead: z.string().optional(),
  category: id,
  tags: z.array(z.string().min(1)).default([]),
  publishedAt: isoDate,
  updatedAt: isoDate,
  status: z.enum(["published", "draft"]),
  thumbnail: id.optional().describe("Image ID"),
  featured: z.boolean().default(false),
  body: z.array(blockSchema).default([]),
  claims: z.array(claimSchema).default([]),
  figureIds: ids,
  /**
   * 特定の人物を主題にしない一覧記事の場合 true（例: 神話の武器一覧）。
   * figureIds の先頭を記事の主題として扱わない
   */
  noSubject: z.boolean().default(false),
  mythologyIds: ids,
  storyIds: ids,
  workIds: ids,
  /** 記事が元ネタを解説しているキャラクター（記事冒頭に「元ネタ早見」を表示） */
  characterIds: ids,
  topicIds: ids,
  sourceIds: ids,
  /** 明示的に関連付けたい記事（自動算出の関連記事より優先表示） */
  relatedArticleIds: ids,
})
export type Article = z.infer<typeof articleSchema>

// ---------------------------------------------------------------------------
// 人物・怪物
// ---------------------------------------------------------------------------

export const figureTypes = {
  god: "神",
  titan: "ティタン",
  hero: "英雄",
  human: "人間",
  monster: "怪物",
  creature: "幻獣",
  nymph: "ニンフ",
  personification: "擬人化された存在",
  valkyrie: "戦乙女（ワルキューレ）",
  giant: "巨人",
  demon: "悪魔",
  historical: "歴史上の人物",
  fictional: "物語の登場人物",
} as const
export const figureSchema = z.object({
  id,
  slug: id,
  name: z.string().min(1),
  reading: z.string().min(1),
  /** 原語表記（例: ギリシャ語） */
  originalName: z.string().optional(),
  /** 原語のラテン文字転写 */
  romanized: z.string().optional(),
  alternativeNames: z.array(z.string()).default([]),
  type: z.enum(Object.keys(figureTypes) as [keyof typeof figureTypes]),
  /** 属性・役割 */
  roles: z.array(z.string()).default([]),
  mythologyIds: ids,
  description: z.string().min(1),
  /** 詳細ページ用の本文（任意）。段落の claimIds で claims を参照する */
  body: z.array(blockSchema).default([]),
  /** 本文の根拠となる主張（記事と同じ形式。fact などには出典と該当箇所が必要） */
  claims: z.array(claimSchema).default([]),
  relatedFigureIds: ids,
  relatedStoryIds: ids,
  /** 明示的な記事紐付け（記事側の figureIds からも自動で関連付く） */
  articleIds: ids,
  sourceIds: ids,
  imageId: id.optional(),
})
export type Figure = z.infer<typeof figureSchema>

// ---------------------------------------------------------------------------
// 神話体系
// ---------------------------------------------------------------------------

/** 体系の種類（神話・伝説・歴史上の人物の伝承・名作文学） */
export const mythologyKinds = {
  myth: "神話",
  legend: "伝説",
  history: "歴史",
  literature: "名作文学",
} as const
export const mythologySchema = z.object({
  id,
  slug: id,
  name: z.string().min(1),
  reading: z.string().optional(),
  region: z.string().min(1),
  period: z.string().optional(),
  description: z.string().min(1),
  body: z.array(blockSchema).default([]),
  figureIds: ids,
  storyIds: ids,
  sourceIds: ids,
  kind: z
    .enum(Object.keys(mythologyKinds) as [keyof typeof mythologyKinds])
    .default("myth"),
  /** 準備中（記事なし）の神話体系 */
  comingSoon: z.boolean().default(false),
  order: z.number().default(100),
})
export type Mythology = z.infer<typeof mythologySchema>

// ---------------------------------------------------------------------------
// 物語（エピソード）
// ---------------------------------------------------------------------------

export const storySchema = z.object({
  id,
  title: z.string().min(1),
  mythologyIds: ids,
  figureIds: ids,
  summary: z.string().min(1),
  sourceIds: ids,
  sourceLocation: z.string().optional(),
})
export type Story = z.infer<typeof storySchema>

// ---------------------------------------------------------------------------
// 公式画像（作品・キャラクターの公式サイトから取得する引用画像）
// ---------------------------------------------------------------------------

/**
 * 公式サイトの画像の取得元（pnpm images:official で取得して content/images に登録する）。
 * imageUrl を省略すると pageUrl の og:image を使う
 */
export const officialImageSchema = z.object({
  /** 画像を掲載している公式ページ（出典として表示する） */
  pageUrl: z.url(),
  /** 画像そのものの URL（省略時は pageUrl の og:image） */
  imageUrl: z.url().optional(),
  /** 引用元として表示するページ名（省略時は「『作品名』公式サイト」） */
  label: z.string().min(1).optional(),
  /** 著作権表記（例: ©TYPE-MOON・ufotable・FSNPC）。省略時は作品の author */
  copyright: z.string().min(1).optional(),
})
export type OfficialImage = z.infer<typeof officialImageSchema>

// ---------------------------------------------------------------------------
// 作品
// ---------------------------------------------------------------------------

export const workTypes = {
  manga: "漫画",
  anime: "アニメ",
  game: "ゲーム",
  novel: "小説",
  film: "映画",
  drama: "ドラマ",
} as const
export const workSchema = z.object({
  id,
  slug: id,
  title: z.string().min(1),
  reading: z.string().optional(),
  type: z.enum(Object.keys(workTypes) as [keyof typeof workTypes]),
  mediaTypes: z
    .array(z.enum(Object.keys(workTypes) as [keyof typeof workTypes]))
    .default([]),
  author: z.string().min(1),
  /** 連載・放送期間など */
  period: z.string().optional(),
  description: z.string().min(1),
  /** 世界観・舞台設定（作品の設定＝CREATIVE） */
  world: z.string().optional(),
  /** あらすじ（序盤まで。結末のネタバレは書かない） */
  synopsis: z.string().optional(),
  /** みどころ（神話ファン目線の注目ポイント） */
  highlights: z
    .array(z.object({ title: z.string().min(1), text: z.string().min(1) }))
    .default([]),
  /** 作品ページに掲載する画像（キャラクター・元ネタ人物の画像も自動で掲載する） */
  imageIds: ids,
  /** 公式サイトのキービジュアルの取得元（pnpm images:official で imageIds の先頭に登録） */
  officialImage: officialImageSchema.optional(),
  /** 検索結果に出す title（省略時は「『作品名』キャラクターの元ネタ一覧｜…」） */
  seoTitle: z.string().min(1).optional(),
  /** meta description（省略時は登場キャラクター名から自動生成） */
  seoDescription: z.string().min(1).optional(),
  /** 元ネタ・モチーフの解説本文（任意）。見出しは level: 3。段落の claimIds で claims を参照する */
  body: z.array(blockSchema).default([]),
  /** 本文の根拠となる主張（記事と同じ形式） */
  claims: z.array(claimSchema).default([]),
  mythologyIds: ids,
  articleIds: ids,
  sourceIds: ids,
})
export type Work = z.infer<typeof workSchema>

// ---------------------------------------------------------------------------
// キャラクター・設定・事件・セリフ（作品の要素）
//   サイトの基本単位。「名前 → 名前の由来 → モチーフ（元ネタ）
//   → 原典での姿 → 作品との違い」の順で説明する。
//   登場人物だけでなく、作品の設定（場所・組織・道具など）や
//   作中の事件・出来事、セリフも kind で区別して同じ形式で扱う。
// ---------------------------------------------------------------------------

/** 元ネタ解説の対象の種類 */
export const entryKinds = {
  character: { label: "キャラクター", en: "Character" },
  setting: { label: "設定", en: "Setting" },
  event: { label: "事件", en: "Event" },
  line: { label: "セリフ", en: "Line" },
} as const
export type EntryKind = keyof typeof entryKinds

/** モチーフの種類（キャラクターのどの要素が元ネタに由来するか） */
export const motifAspects = {
  name: "名前",
  title: "称号・肩書き",
  appearance: "外見",
  ability: "能力",
  weapon: "武器・道具",
  role: "立場・役割",
  personality: "性格",
  episode: "エピソード",
  setting: "設定・世界観",
  place: "場所・地名",
  organization: "組織・集団",
  plot: "筋立て・展開",
  line: "セリフ",
} as const

/**
 * 元ネタとの関係の種類（キャラクター・設定・事件が元ネタをどう扱っているか）
 * - same: 原典の人物・存在そのものとして登場する（例: 作品に登場する天照大神）
 * - reincarnation: 原典の人物の転生・子孫・継承者などとして登場する
 * - model: 原典の人物を下敷きにした別の人物・存在（モデル）
 * - motif: 原典の一部の要素（能力・武器・エピソードなど）を取り入れた創作
 * - namesake: 名前・呼び名だけを借りている
 */
export const originRelations = {
  same: "原典の人物そのもの",
  reincarnation: "転生・子孫・継承者",
  model: "モデル",
  motif: "モチーフ（要素の借用）",
  namesake: "名前のみ借用",
} as const
export type OriginRelation = keyof typeof originRelations

/**
 * 比較表（comparisonPoints）の判定
 * - common: 原典の要素をそのまま受け継いでいる（共通点）
 * - arranged: 原典の要素を踏まえつつ、形や意味を変えている
 * - different: 同じ事柄について、作品と原典の内容が食い違う
 * - original: 作品が独自に加えた要素（原典側に対応する要素を示せない）
 */
export const comparisonVerdicts = {
  common: "共通",
  arranged: "アレンジ",
  different: "違い",
  original: "作品独自",
} as const
export type ComparisonVerdict = keyof typeof comparisonVerdicts

/**
 * キャラクターと神話の武器の関係
 * - wields: その武器を（原典と同じ名で）使う
 * - motif: 持ち物や技が、その武器をモチーフにしている
 * - name: キャラクターや持ち物の名前がその武器に由来する
 */
export const weaponRelations = {
  wields: "使う武器",
  motif: "モチーフ",
  name: "名前の由来",
} as const
export type WeaponRelation = keyof typeof weaponRelations

/** 本文と根拠（claimIds）の組 */
const evidenceText = z.object({
  text: z.string().min(1),
  claimIds: ids,
})

export const characterSchema = z.object({
  id,
  slug: id,
  /** 対象の種類（キャラクター・設定・事件・セリフ）。省略時はキャラクター */
  kind: z
    .enum(Object.keys(entryKinds) as [EntryKind, ...EntryKind[]])
    .default("character"),
  name: z.string().min(1),
  reading: z.string().optional(),
  alternativeNames: z.array(z.string()).default([]),
  workId: id,
  /** セリフの話し手（kind が line のとき）。同じ作品のキャラクターの id */
  speakerId: id.optional(),
  /**
   * セリフを原作のとおりに引用しているか（kind が line のとき）。
   * true にできるのは、作品本編で一字一句を確認し、workLocation を示せる場合だけ。
   * false のときは name に要旨を書き、引用符を付けずに表示する
   */
  verbatim: z.boolean().default(false),
  /** 作品での該当箇所（例: 「原作第25〜34巻」「マイルームのボイス」） */
  workLocation: z.string().min(1).optional(),
  /** ネタバレの範囲（例: 「合従軍編の結末」）。指定するとページ冒頭に注意書きを出す */
  spoiler: z.string().min(1).optional(),
  /**
   * 導入（任意）。検索などで初めてページに来た読者向けの「つかみ」。
   * 作品と原典のギャップや意外な共通点を、問いかけや対比で示す。
   * ページ冒頭に表示する。煽りは表現だけにとどめ、内容は claimIds の主張の範囲で書く
   */
  hook: evidenceText.optional(),
  /** 作品内での位置づけ（作品の設定＝CREATIVE として表示） */
  description: evidenceText,
  /** 名前の由来（確認できる範囲で。未確認なら省略） */
  nameOrigin: evidenceText.optional(),
  /**
   * 元ネタとの関係（任意）。type で関係の種類を、text で「元ネタのどこを、
   * どう使っているか」を説明する。使われている設定（名前・能力など）は
   * motifs の aspect から自動で集計して表示する
   */
  relation: z
    .object({
      type: z.enum(
        Object.keys(originRelations) as [OriginRelation, ...OriginRelation[]]
      ),
      text: z.string().min(1).optional(),
      claimIds: ids,
    })
    .optional(),
  /**
   * 元ネタの呼び方（例: 「仏典」）。元ネタの人物（figureId）がないモチーフで
   * 「原典の〇〇では」「〇〇の元ネタは？△△の〇〇」に使う。省略時は「神話」
   */
  originNoun: z.string().min(1).optional(),
  /** モチーフ（元ネタ）。最初の要素を「主な元ネタ」として扱う */
  motifs: z
    .array(
      z.object({
        aspect: z.enum(
          Object.keys(motifAspects) as [keyof typeof motifAspects]
        ),
        /** 元ネタとなった神話上の人物・怪物 */
        figureId: id.optional(),
        /** 元ネタの呼び名（例: ペガサス（天馬）） */
        label: z.string().min(1),
        /** 作品側の要素（CREATIVE） */
        inWork: evidenceText,
        /** 原典での姿（FACT など） */
        inMyth: evidenceText.optional(),
      })
    )
    .min(1, "モチーフ（元ネタ）を1つ以上指定してください"),
  /** 紐づく神話の武器（content/weapons の id）。作品側の根拠を claimIds で示す */
  weapons: z
    .array(
      z.object({
        weaponId: id,
        relation: z.enum(
          Object.keys(weaponRelations) as [WeaponRelation, ...WeaponRelation[]]
        ),
        claimIds: ids,
      })
    )
    .default([]),
  /** 作品と原典の違い・共通点（EDITORIAL が中心） */
  comparison: z.array(evidenceText).default([]),
  /**
   * 元ネタとの比較表。観点（生まれ・武器・最期など）ごとに「作品では」と
   * 「原典では」を短く並べ、判定（verdict）を付ける。
   * verdict が original のときは inMyth を省略し、それ以外では必須
   */
  comparisonPoints: z
    .array(
      z.object({
        /** 比較の観点（例: 最期、武器、出自） */
        label: z.string().min(1),
        verdict: z.enum(
          Object.keys(comparisonVerdicts) as [
            ComparisonVerdict,
            ...ComparisonVerdict[],
          ]
        ),
        inWork: evidenceText,
        inMyth: evidenceText.optional(),
      })
    )
    .min(1, "元ネタとの比較（comparisonPoints）を1つ以上指定してください"),
  claims: z.array(claimSchema).default([]),
  sourceIds: ids,
  /** 詳しく解説する記事（記事側の characterIds からも自動で関連付く） */
  articleIds: ids,
  imageId: id.optional(),
  /** 公式サイトのキャラクター画像の取得元（pnpm images:official で imageId に登録） */
  officialImage: officialImageSchema.optional(),
  /** 検索結果に出す title（省略時は「〇〇（作品）の元ネタは？…」） */
  seoTitle: z.string().min(1).optional(),
  /** meta description（省略時は元ネタの人物名と紹介文から自動生成） */
  seoDescription: z.string().min(1).optional(),
  /** 補足の解説本文（任意）。見出しは level: 3。段落の claimIds で claims を参照する */
  body: z.array(blockSchema).default([]),
})
export type Character = z.infer<typeof characterSchema>

// ---------------------------------------------------------------------------
// 武器（神話・物語に登場する武器）
//   キャラクターの weapons から参照し、解説記事・人物・キャラクターの各ページをつなぐ。
// ---------------------------------------------------------------------------

export const weaponSchema = z.object({
  id,
  name: z.string().min(1),
  alternativeNames: z.array(z.string()).default([]),
  /** 原典でゆかりの人物（持ち主・作り手など） */
  figureIds: ids,
  /** 武器を解説する記事と、記事内の見出しのアンカー */
  articleId: id,
  anchor: id,
})
export type Weapon = z.infer<typeof weaponSchema>

// ---------------------------------------------------------------------------
// テーマ
// ---------------------------------------------------------------------------

export const topicSchema = z.object({
  id,
  slug: id,
  name: z.string().min(1),
  description: z.string().min(1),
  figureIds: ids,
  storyIds: ids,
  order: z.number().default(100),
})
export type Topic = z.infer<typeof topicSchema>

// ---------------------------------------------------------------------------
// カテゴリー
// ---------------------------------------------------------------------------

export const categorySchema = z.object({
  id,
  slug: id,
  name: z.string().min(1),
  nameEn: z.string().optional(),
  description: z.string().min(1),
  order: z.number().default(100),
})
export type Category = z.infer<typeof categorySchema>

// ---------------------------------------------------------------------------
// 出典
// ---------------------------------------------------------------------------

export const sourceTypes = {
  primary: "一次資料",
  translation: "翻訳",
  secondary: "二次資料（研究書・論文）",
  reference: "事典・参考図書",
  work: "エンタメ作品",
  web: "Webリソース",
} as const

/**
 * 出典の信頼度の区分（優先順位の高い順）。主張の検証ステータスとは別の概念で、
 * 「どの種類の資料か」を表す（その資料で主張を確認できたかは verificationStatus で表す）。
 * - primary: 一次資料（神話の原典・古典文学・歴史資料・当事者の記録・公的機関の資料）
 * - scholarly: 学術資料（査読論文・大学や研究機関の出版物・学術書）
 * - official: 公式資料（作品本編・公式サイト・公式設定資料・作者や制作者本人の発言）。
 *   作品の設定（creative）の根拠として使う。神話・歴史の事実の根拠にはならない
 * - secondary: 信頼できる二次資料（専門家の解説・事典・博物館/図書館の解説・出版社や報道機関の資料）
 * - general: 一般的な参考資料（Wikipedia・個人ブログ・まとめサイトなど）
 * 省略時は type から決まる（sourceReliability を参照）。
 */
export const sourceReliabilities = {
  primary: "一次資料",
  scholarly: "学術資料",
  official: "公式資料",
  secondary: "信頼できる二次資料",
  general: "一般的な参考資料",
} as const
export type SourceReliability = keyof typeof sourceReliabilities
export const sourceSchema = z.object({
  id,
  title: z.string().min(1),
  originalTitle: z.string().optional(),
  author: z.string().min(1),
  /** 翻訳者・編者 */
  translator: z.string().optional(),
  type: z.enum(Object.keys(sourceTypes) as [keyof typeof sourceTypes]),
  /** 成立年代（古典）または出版年 */
  publishedPeriod: z.string().min(1),
  publisher: z.string().optional(),
  url: z.union([z.literal(""), z.url()]).default(""),
  urlLabel: z.string().optional(),
  notes: z.string().optional(),
  /** 信頼度の区分。省略時は type から推定する */
  reliability: z
    .enum(
      Object.keys(sourceReliabilities) as [
        SourceReliability,
        ...SourceReliability[],
      ]
    )
    .optional(),
})
export type Source = z.infer<typeof sourceSchema>

/** type ごとの信頼度の既定値 */
const defaultReliability: Record<Source["type"], SourceReliability> = {
  primary: "primary",
  translation: "primary",
  work: "official",
  secondary: "scholarly",
  reference: "secondary",
  web: "general",
}

/** 出典の信頼度（reliability が未指定なら type から推定） */
export const sourceReliability = (
  source: Pick<Source, "type" | "reliability">
): SourceReliability => source.reliability ?? defaultReliability[source.type]

// ---------------------------------------------------------------------------
// 画像
// ---------------------------------------------------------------------------

export const imageSchema = z.object({
  id,
  /** public/ 以下のパス（例: /images/articles/medusa.jpg） */
  src: z.string().startsWith("/"),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  alt: z.string().min(1),
  /** 出典（所蔵館・URL など） */
  source: z.string().min(1),
  sourceUrl: z.union([z.literal(""), z.url()]).default(""),
  author: z.string().min(1),
  license: z.string().min(1),
  credit: z.string().min(1),
  /** AI生成画像の場合 true（実在の史料と誤認されないよう表示する） */
  aiGenerated: z.boolean().default(false),
  /**
   * 著作権のある画像を引用として掲載する場合 true（公式サイトのキービジュアルなど）。
   * 出所を「引用元」として表示し、OGP・構造化データの画像には使わない
   */
  quotation: z.boolean().default(false),
})
export type Image = z.infer<typeof imageSchema>

// ---------------------------------------------------------------------------
// サイト設定（トップページの注目・人気記事など）
// ---------------------------------------------------------------------------

export const homeSchema = z.object({
  featuredArticleIds: ids,
  popularArticleIds: ids,
})
export type Home = z.infer<typeof homeSchema>
