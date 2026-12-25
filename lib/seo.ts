import type { Metadata } from "next"
import type {
  Article,
  Character,
  Figure,
  Image,
  Mythology,
  Work,
} from "./content/schema"
import { kindsLabel } from "./entryKind"
import { absoluteUrl, paths, site } from "./site"

type MetaInput = {
  title?: string
  description?: string
  /** サイト内パス（canonical） */
  path: string
  type?: "website" | "article"
  /** OGP 画像。Image を渡すと実寸と alt も出力する（省略時はサイト既定画像） */
  image?: string | Image
  publishedTime?: string
  modifiedTime?: string
  tags?: string[]
  noindex?: boolean
}

/** ページごとのメタデータ（title / description / canonical / OGP / Twitter Card） */
export const buildMetadata = ({
  title,
  description = site.description,
  path,
  type = "website",
  image,
  publishedTime,
  modifiedTime,
  tags,
  noindex = false,
}: MetaInput): Metadata => {
  // 引用画像（公式サイトのキービジュアルなど）は SNS で単独表示される OGP には使わない
  if (typeof image === "object" && image.quotation) image = undefined
  const url = absoluteUrl(path)
  const fullTitle = title
    ? `${title}｜${site.name}`
    : `${site.name}｜${site.tagline}`
  const ogImage =
    typeof image === "object"
      ? {
          url: absoluteUrl(image.src),
          width: image.width,
          height: image.height,
          alt: image.alt,
        }
      : image
        ? { url: absoluteUrl(image) }
        : { url: absoluteUrl(site.defaultOgImage), width: 1200, height: 630 }
  return {
    title: { absolute: fullTitle },
    description,
    alternates: {
      canonical: url,
      types: { "application/rss+xml": absoluteUrl(paths.feed()) },
    },
    robots: noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      type,
      url,
      title: fullTitle,
      description,
      siteName: site.name,
      locale: site.locale,
      images: [ogImage],
      ...(type === "article" ? { publishedTime, modifiedTime, tags } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [ogImage.url],
    },
  }
}

/**
 * meta description 用に文章を切り詰める。検索結果で省略されにくい長さに収めるため、
 * 上限を超える場合は上限内の最後の句点で切り、句点がなければ末尾を「…」にする。
 */
export const metaDescription = (text: string, max = 120) => {
  const t = text.replace(/\s+/g, " ").trim()
  if (t.length <= max) return t
  const head = t.slice(0, max)
  const cut = head.lastIndexOf("。")
  return cut >= max / 2 ? head.slice(0, cut + 1) : `${head.slice(0, max - 1)}…`
}

/**
 * 人物・怪物ページの title。
 * 同じ人物を主題にした解説記事がある場合、人物ページはプロフィールと登場作品の
 * 一覧を担い、「〇〇とは」の検索意図は記事に任せる（同じ検索語句での競合を避ける）。
 */
export const figurePageTitle = (
  name: string,
  mythologyName: string | undefined,
  hasMainArticle: boolean
) => {
  const label = `${name}（${mythologyName ?? "神話"}）`
  return hasMainArticle ? `${label}のプロフィール・登場作品` : `${label}とは`
}

// --- 作品・キャラクター・原典ページの title / description ------------------------------

/** 元ネタの人物と、その人物が属する神話・原典 */
export type OriginRef = {
  figureName: string
  mythologyName?: string
  mythologyKind?: Mythology["kind"]
}

const overlaps = (a: string, b: string) => a.includes(b) || b.includes(a)

/** 名前を「・」でつなぐ。max を超えた分は「など」でまとめる */
export const joinNames = (names: string[], max: number) =>
  `${names.slice(0, max).join("・")}${names.length > max ? "など" : ""}`

/**
 * 元ネタの呼び方。検索されやすい神話・原典の名を人物名の前に置く。
 *   ギリシャ神話のゼウス／不思議の国のアリスのチェシャ猫／史実のレオニダス／
 *   ハムレット（原典名と人物名が重なる場合）
 */
export const originPhrase = ({
  figureName,
  mythologyName,
  mythologyKind,
}: OriginRef) => {
  if (!mythologyName) return figureName
  if (mythologyKind === "history") return `史実の${figureName}`
  // 原典名と人物名が重なる場合（ハムレット、アルセーヌ・ルパンなど）は人物名だけにする
  if (overlaps(mythologyName, figureName)) return figureName
  return `${mythologyName}の${figureName}`
}

/** 主な元ネタ（最大2人）を、同じ原典ならまとめて表す */
const originsPhrase = (origins: OriginRef[], max: number) => {
  const [first, ...rest] = origins.slice(0, max)
  const sameMyth = rest.every((o) => o.mythologyName === first.mythologyName)
  return [
    originPhrase(first),
    ...rest.map((o) => (sameMyth ? o.figureName : originPhrase(o))),
  ].join("・")
}

/**
 * キャラクター・設定ページの title。「〇〇 元ネタ」で検索されることを想定し、
 * キャラクター名・作品名・元ネタの人物名と神話名を含める。
 * キャラクターと元ネタが同名のとき（例: 作品のゼウスとギリシャ神話のゼウス）は
 * 「元ネタは？ゼウス」と同語反復になるため、原典との違いを示す形にする。
 */
export const characterPageTitle = ({
  name,
  workTitle,
  origins,
  fallbackLabel,
  fallbackNoun,
}: {
  name: string
  workTitle: string
  origins: OriginRef[]
  /** 元ネタの人物が未登録のときに使うモチーフの見出し */
  fallbackLabel: string
  fallbackNoun: string
}) => {
  const head = `${name}（${workTitle}）の元ネタは？`
  // 長い title は検索結果で省略されるため、候補を短い順に試す
  const fit = (...candidates: string[]) =>
    candidates.find((t) => t.length <= TITLE_MAX) ?? candidates.at(-1)!
  if (origins.length === 0) return `${head}${fallbackLabel}の${fallbackNoun}`
  if (overlaps(name, origins[0].figureName))
    return fit(
      `${head}${originPhrase(origins[0])}との違い`,
      `${head}${origins[0].mythologyKind === "history" ? "史実" : "原典"}との違い`
    )
  return fit(
    `${head}${originsPhrase(origins, 2)}`,
    `${head}${originsPhrase(origins, 1)}`,
    `${head}${origins[0].figureName}`
  )
}

/** サイト名を除いた title の目安の上限（全角換算） */
const TITLE_MAX = 42

/** キャラクター・設定ページの description の書き出し（このあとに紹介文を続ける） */
export const characterDescriptionHead = ({
  subject,
  workTitle,
  origins,
  labels,
}: {
  /** 「ゼウス」「設定「ラピュタ」」など */
  subject: string
  workTitle: string
  origins: OriginRef[]
  labels: string[]
}) => {
  if (origins.length === 0)
    return `『${workTitle}』の${subject}の元ネタ（${labels.join("・")}）を解説。`
  if (overlaps(subject, origins[0].figureName))
    return `『${workTitle}』の${subject}は、${originPhrase(origins[0])}がモチーフ。`
  return `『${workTitle}』の${subject}の元ネタは、${originsPhrase(origins, 3)}。`
}

/**
 * 作品ページの title。元ネタの神話・原典の名を入れて、作品ごとに固有の title にする。
 * 掲載が1件以下の作品は、キャラクターページと検索意図が重ならないよう作品を主語にする
 * （0件で「一覧」と書くと内容と食い違うため、一覧型は2件以上に限る）。
 */
export const workPageTitle = ({
  title,
  kinds,
  entryCount,
  mythologyNames,
}: {
  title: string
  /** 「キャラクター」「キャラクター・設定」など */
  kinds: string
  entryCount: number
  mythologyNames: string[]
}) => {
  const myths = joinNames(mythologyNames, 2)
  if (entryCount <= 1)
    return mythologyNames.length > 0
      ? `『${title}』の元ネタは？${myths}とのつながりを解説`
      : `『${title}』の元ネタは？神話・伝承とのつながりを解説`
  if (mythologyNames.length === 0)
    return `『${title}』${kinds}の元ネタ一覧｜神話・伝承のモチーフ`
  const full = `『${title}』${kinds}の元ネタ一覧｜${myths}のモチーフ`
  if (full.length <= TITLE_MAX) return full
  const one = `『${title}』${kinds}の元ネタ一覧｜${joinNames(mythologyNames, 1)}のモチーフ`
  return one.length <= TITLE_MAX ? one : `『${title}』${kinds}の元ネタ一覧`
}

/** 作品ページの h1（掲載が0件のときは「キャラクター」を前提にしない） */
export const workPageHeading = (
  title: string,
  kinds: string,
  entryCount: number
) => (entryCount > 0 ? `『${title}』${kinds}の元ネタ` : `『${title}』の元ネタ`)

/** 件数の助数詞。キャラクターだけなら「人」、設定・事件・セリフを含むなら「件」 */
const entryCounter = (kinds: string, n: number) =>
  `${n}${kinds === "キャラクター" ? "人" : "件"}`

/** 作品ページの description */
export const workPageDescription = ({
  title,
  kinds,
  entries,
  mythologyNames,
  articleCount = 0,
}: {
  title: string
  kinds: string
  /** 掲載するキャラクターと主な元ネタの人物名 */
  entries: { name: string; origin?: string }[]
  mythologyNames: string[]
  /** 作品に関連する解説記事の数（キャラクターが0件のときの説明に使う） */
  articleCount?: number
}) => {
  const tail = "作品の設定と原典の違いも紹介します。"
  const myths =
    mythologyNames.length > 0
      ? `${joinNames(mythologyNames, 3)}の原典`
      : "原典の神話・伝承"
  if (entries.length === 0) {
    // キャラクターの解説がない作品：件数やキャラクターの存在を示さない
    if (articleCount > 0)
      return metaDescription(
        mythologyNames.length > 0
          ? `『${title}』と${joinNames(mythologyNames, 3)}のつながりを、元ネタを解説した記事とあわせて紹介。${tail}`
          : `『${title}』の元ネタになった神話・伝承を、解説記事とあわせて紹介。${tail}`
      )
    return metaDescription(
      mythologyNames.length > 0
        ? `『${title}』の作品概要と、関連する${joinNames(mythologyNames, 3)}を紹介します。`
        : `『${title}』の作品概要を紹介します。`
    )
  }
  if (entries.length === 1) {
    const [e] = entries
    const origin =
      e.origin && !overlaps(e.name, e.origin) ? `「${e.origin}」` : ""
    return metaDescription(
      `『${title}』に登場する${e.name}の元ネタ${origin}を、${myths}とあわせて解説。${tail}`
    )
  }
  const listed = entries
    .slice(0, 3)
    .map((e) =>
      e.origin && !overlaps(e.name, e.origin)
        ? `${e.name}（元ネタ：${e.origin}）`
        : e.name
    )
    .join("・")
  // 2〜3件：「A・Bの2人の元ネタ」／4件以上：「A・B・Cなどキャラクター8人の元ネタ」
  const subject =
    entries.length > 3
      ? `${listed}など${kinds}${entryCounter(kinds, entries.length)}`
      : `${listed}の${entryCounter(kinds, entries.length)}`
  return metaDescription(
    `『${title}』に登場する${subject}の元ネタを、${myths}とあわせて解説。${tail}`
  )
}

/** 神話・原典ページの title */
export const mythologyPageTitle = (
  name: string,
  kind: Mythology["kind"],
  hasWorks: boolean
) => {
  const members = {
    myth: "主な神々・物語",
    legend: "主な人物・物語",
    history: "主な人物・逸話",
    literature: "主な登場人物・物語",
  }[kind]
  return hasWorks
    ? `${name}とは？${members}と元ネタにした作品`
    : `${name}とは？${members}と解説記事`
}

/** 作品一覧ページの見出し。media は掲載作品の媒体（例: アニメ・漫画・ゲーム） */
export const mythologyWorksHeading = (name: string, media: string[]) =>
  `${name}が元ネタの${media.slice(0, 3).join("・")}一覧`

/** 作品一覧ページの title（「北欧神話 アニメ」「日本神話 元ネタ 漫画」などの検索を想定） */
export const mythologyWorksTitle = (
  name: string,
  media: string[],
  workCount: number
) => `${mythologyWorksHeading(name, media)}｜モチーフにした${workCount}作品`

/** 作品一覧ページの description */
export const mythologyWorksDescription = (
  name: string,
  workTitles: string[],
  figureNames: string[]
) =>
  metaDescription(
    `${name}をモチーフにした作品を一覧で紹介。${workTitles
      .slice(0, 3)
      .map((t) => `『${t}』`)
      .join(
        ""
      )}など${workTitles.length}作品について、${joinNames(figureNames, 3)}を元ネタにしたキャラクターや設定がわかります。`,
    140
  )

/** 媒体別の一覧ページの見出し（「神話 アニメ」「元ネタ 神話 漫画」などの検索を想定） */
export const mediaWorksHeading = (media: string) =>
  `神話・伝説が元ネタの${media}一覧`

/** 媒体別の一覧ページの title */
export const mediaWorksTitle = (
  media: string,
  mythologyNames: string[],
  workCount: number
) =>
  `${mediaWorksHeading(media)}｜${mythologyNames.slice(0, 3).join("・")}など${workCount}作品`

/** 媒体別の一覧ページの description */
export const mediaWorksDescription = (
  media: string,
  workTitles: string[],
  mythologyNames: string[]
) =>
  metaDescription(
    `神話や伝説をモチーフにした${media}を、${joinNames(mythologyNames, 3)}の元ネタ別に紹介。${workTitles
      .slice(0, 3)
      .map((t) => `『${t}』`)
      .join(
        ""
      )}など${workTitles.length}作品の、キャラクターと元ネタの対応がわかります。`,
    140
  )

// --- 構造化データ（JSON-LD） ---------------------------------------------------

const organizationId = `${absoluteUrl("/")}#organization`
const websiteId = `${absoluteUrl("/")}#website`

export const organizationJsonLd = () => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": organizationId,
  name: site.publisher.name,
  url: site.publisher.url,
  logo: absoluteUrl("/icon-512.png"),
})

export const websiteJsonLd = () => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": websiteId,
  name: site.name,
  alternateName: site.nameEn,
  description: site.description,
  url: absoluteUrl("/"),
  inLanguage: "ja",
  publisher: { "@id": organizationId },
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: `${absoluteUrl(paths.search())}?q={search_term_string}`,
    },
    "query-input": "required name=search_term_string",
  },
})

export const breadcrumbJsonLd = (items: { name: string; href: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: item.name,
    item: absoluteUrl(item.href),
  })),
})

const publisherJsonLd = () => ({
  "@type": "Organization",
  "@id": organizationId,
  name: site.publisher.name,
  url: site.publisher.url,
  logo: { "@type": "ImageObject", url: absoluteUrl("/icon-512.png") },
})

const uniq = (xs: (string | undefined)[]) => [
  ...new Set(xs.filter((x): x is string => !!x)),
]

/** 神話上の人物・怪物を表すエンティティ（about / mentions 用） */
const figureEntity = (figure: Figure, mythologies: Mythology[] = []) => ({
  "@type": "Thing",
  "@id": `${absoluteUrl(paths.figure(figure.slug))}#entity`,
  name: figure.name,
  alternateName: uniq([
    figure.originalName,
    figure.romanized,
    ...figure.alternativeNames,
  ]),
  description: figure.description,
  url: absoluteUrl(paths.figure(figure.slug)),
  ...(mythologies.length > 0
    ? { subjectOf: mythologies.map((m) => mythologyEntity(m)) }
    : {}),
})

const mythologyEntity = (myth: Mythology) => ({
  "@type": "Thing",
  "@id": `${absoluteUrl(paths.mythology(myth.slug))}#entity`,
  name: myth.name,
  url: absoluteUrl(paths.mythology(myth.slug)),
})

const workTypeSchema: Record<Work["type"], string> = {
  manga: "ComicSeries",
  anime: "TVSeries",
  game: "VideoGame",
  novel: "Book",
  film: "Movie",
  drama: "TVSeries",
}

/** 作品（アニメ・漫画など）を表すエンティティ */
const workEntity = (work: Work) => ({
  "@type": workTypeSchema[work.type],
  "@id": `${absoluteUrl(paths.work(work.slug))}#entity`,
  name: work.title,
  url: absoluteUrl(paths.work(work.slug)),
})

type PageInput = {
  name: string
  description: string
  path: string
  type?: "WebPage" | "CollectionPage"
  about?: object | object[]
  mentions?: object[]
  image?: Image
}

/** 詳細ページ・一覧ページ用の WebPage（about で主題を示す） */
export const webPageJsonLd = ({
  name,
  description,
  path,
  type = "WebPage",
  about,
  mentions,
  image,
}: PageInput) => ({
  "@context": "https://schema.org",
  "@type": type,
  "@id": absoluteUrl(path),
  url: absoluteUrl(path),
  name,
  description,
  inLanguage: "ja",
  isPartOf: { "@id": websiteId },
  publisher: publisherJsonLd(),
  ...(image && !image.quotation
    ? { primaryImageOfPage: imageObjectJsonLd(image) }
    : {}),
  ...(about ? { about } : {}),
  ...(mentions && mentions.length > 0 ? { mentions } : {}),
})

/** 画像の ImageObject（出典・ライセンス表記つき） */
export const imageObjectJsonLd = (image: Image) => ({
  "@type": "ImageObject",
  contentUrl: absoluteUrl(image.src),
  url: absoluteUrl(image.src),
  width: image.width,
  height: image.height,
  caption: image.alt,
  creditText: image.credit,
  ...(isKnownAuthor(image.author)
    ? { creator: { "@type": "Person", name: image.author } }
    : {}),
  ...(licenseUrl(image.license) ? { license: licenseUrl(image.license) } : {}),
})

const isKnownAuthor = (author: string) =>
  !/^(不明|作者不詳|unknown|anonymous)/i.test(author.trim())

/** ライセンス表記（例: "CC BY-SA 4.0"、"Public domain"）→ ライセンスの URL */
export const licenseUrl = (license: string): string | undefined => {
  const l = license.trim()
  if (/^https?:\/\//.test(l)) return l
  if (/^public domain$/i.test(l))
    return "https://creativecommons.org/publicdomain/mark/1.0/"
  if (/^CC0/i.test(l))
    return "https://creativecommons.org/publicdomain/zero/1.0/"
  const m = l.match(
    /^CC (BY(?:-SA|-ND|-NC|-NC-SA|-NC-ND)?) (\d\.\d)(?: ([a-z]{2}))?$/i
  )
  if (!m) return undefined
  const [, kind, version, port] = m
  return `https://creativecommons.org/licenses/${kind.toLowerCase()}/${version}/${port ? `${port.toLowerCase()}/` : ""}`
}

export const figureJsonLd = (
  figure: Figure,
  mythologies: Mythology[],
  image?: Image
) =>
  webPageJsonLd({
    name: `${figure.name}とは`,
    description: figure.description,
    path: paths.figure(figure.slug),
    about: figureEntity(figure, mythologies),
    image,
  })

export const mythologyJsonLd = (myth: Mythology, figures: Figure[]) =>
  webPageJsonLd({
    name: myth.name,
    description: myth.description,
    path: paths.mythology(myth.slug),
    type: "CollectionPage",
    about: { ...mythologyEntity(myth), description: myth.description },
    mentions: figures.map((f) => figureEntity(f)),
  })

export const workJsonLd = (
  work: Work,
  characters: Character[],
  image?: Image
) => {
  const persons = characters.filter((c) => c.kind === "character")
  return webPageJsonLd({
    name: workPageHeading(
      work.title,
      kindsLabel(characters),
      characters.length
    ),
    description: work.description,
    path: paths.work(work.slug),
    type: "CollectionPage",
    image,
    about: {
      ...workEntity(work),
      description: work.description,
      ...(persons.length > 0
        ? { character: persons.map((c) => characterEntity(c)) }
        : {}),
    },
  })
}

/** キャラクターは Person、事件は Event、原文どおりのセリフは Quotation、設定と要旨で示すセリフは Thing として表す */
const entityTypes = {
  character: "Person",
  setting: "Thing",
  event: "Event",
  line: "Quotation",
} as const

const characterEntity = (character: Character) => ({
  "@type":
    character.kind === "line" && !character.verbatim
      ? "Thing"
      : entityTypes[character.kind],
  "@id": `${absoluteUrl(paths.character(character.slug))}#entity`,
  name: character.name,
  ...(character.alternativeNames.length > 0
    ? { alternateName: character.alternativeNames }
    : {}),
  url: absoluteUrl(paths.character(character.slug)),
})

export const characterJsonLd = (
  character: Character,
  work: Work | undefined,
  figures: Figure[],
  description: string,
  image?: Image
) =>
  webPageJsonLd({
    name: `${character.name}の元ネタ`,
    description,
    path: paths.character(character.slug),
    image,
    about: work
      ? [{ ...characterEntity(character), subjectOf: workEntity(work) }]
      : [characterEntity(character)],
    mentions: figures.map((f) => figureEntity(f)),
  })

export const articleJsonLd = (
  article: Article,
  imagePath?: string,
  figures: Figure[] = []
) => ({
  "@context": "https://schema.org",
  "@type": "Article",
  isPartOf: { "@id": websiteId },
  headline: article.title,
  description: article.description,
  datePublished: article.publishedAt,
  dateModified: article.updatedAt,
  inLanguage: "ja",
  mainEntityOfPage: absoluteUrl(paths.article(article.slug)),
  image: [absoluteUrl(imagePath ?? site.defaultOgImage)],
  keywords: article.tags.join(","),
  author: publisherJsonLd(),
  publisher: publisherJsonLd(),
  ...(figures.length > 0 ? { about: figures.map((f) => figureEntity(f)) } : {}),
})

/** 一覧ページ用 */
export const itemListJsonLd = (items: { name: string; href: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "ItemList",
  itemListElement: items.map((item, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: item.name,
    url: absoluteUrl(item.href),
  })),
})
