import {
  checkInternalLink,
  linksInBlocks,
  linksInText,
  STATIC_PATHS,
  anchorsOf,
  type InternalLink,
  type RouteTable,
} from "./links"
import { sourceReliability } from "./schema"
import type {
  Article,
  Block,
  Category,
  Character,
  Claim,
  Figure,
  Home,
  Image,
  Mythology,
  Source,
  Story,
  Topic,
  Weapon,
  Work,
} from "./schema"
import { hasWorkList, mediaWithWorkList } from "./workList"

export type WithFile<T> = T & { __file?: string }

export type ContentData = {
  articles: WithFile<Article>[]
  figures: WithFile<Figure>[]
  mythologies: WithFile<Mythology>[]
  stories: WithFile<Story>[]
  works: WithFile<Work>[]
  characters: WithFile<Character>[]
  topics: WithFile<Topic>[]
  weapons: WithFile<Weapon>[]
  categories: WithFile<Category>[]
  sources: WithFile<Source>[]
  images: WithFile<Image>[]
  home: Home
}

/**
 * 検証結果の区分。
 * - error: 公開前に修正が必要（pnpm validate が失敗する）
 * - warning: 内容を確認する必要がある
 * - info: 改善候補（孤立ページなど。ビルドには影響しない）
 */
export type ValidationIssue = {
  level: "error" | "warning" | "info"
  file: string
  message: string
}

/** 記事 slug として使えない値（/articles/ 以下の固定パスと衝突するため） */
export const RESERVED_ARTICLE_SLUGS = ["page", "category", "tag"]

/** 出典が必須の情報区分 */
const SOURCE_REQUIRED: Claim["classification"][] = [
  "fact",
  "scholarship",
  "variant",
]

/** 主張の note が Wikipedia 経由の確認であることを示しているか */
const WIKIPEDIA_NOTE = /wikipedia|ウィキペディア/i

/** 空白だけのテキストか */
const isBlank = (text: string | undefined) =>
  text !== undefined && text.trim() === ""

/** 同じページから同じリンク先へのリンクがこの数を超えたら警告する */
const MAX_LINKS_TO_SAME_PAGE = 3

type Options = {
  /** 画像ファイルの存在確認（public/ 以下のパスを受け取る） */
  fileExists?: (publicPath: string) => boolean
}

const blockClaimIds = (block: Block): string[] =>
  "claimIds" in block ? block.claimIds : []

/**
 * コンテンツ全体の整合性を検証する。
 * スキーマ検証（load.ts）を通過したデータに対して、ID の参照整合性や
 * 出典の有無など、ファイルをまたぐルールを確認する。
 */
export const validateContent = (
  data: ContentData,
  options: Options = {}
): ValidationIssue[] => {
  const issues: ValidationIssue[] = []
  const error = (file: string | undefined, message: string) =>
    issues.push({ level: "error", file: file ?? "(unknown)", message })
  const warn = (file: string | undefined, message: string) =>
    issues.push({ level: "warning", file: file ?? "(unknown)", message })
  const info = (file: string | undefined, message: string) =>
    issues.push({ level: "info", file: file ?? "(unknown)", message })

  // --- ID 重複チェック -------------------------------------------------------
  const indexOf = <T extends { id: string; __file?: string }>(
    name: string,
    items: T[]
  ) => {
    const map = new Map<string, T>()
    for (const item of items) {
      if (map.has(item.id)) {
        error(item.__file, `${name} の id が重複しています: ${item.id}`)
      }
      map.set(item.id, item)
    }
    return map
  }
  const articles = indexOf("article", data.articles)
  const figures = indexOf("figure", data.figures)
  const mythologies = indexOf("mythology", data.mythologies)
  const stories = indexOf("story", data.stories)
  const works = indexOf("work", data.works)
  const characters = indexOf("character", data.characters)
  const topics = indexOf("topic", data.topics)
  const weapons = indexOf("weapon", data.weapons)
  const categories = indexOf("category", data.categories)
  const sources = indexOf("source", data.sources)
  const images = indexOf("image", data.images)

  const slugCheck = <T extends { slug: string; __file?: string }>(
    name: string,
    items: T[]
  ) => {
    const seen = new Set<string>()
    for (const item of items) {
      if (seen.has(item.slug))
        error(item.__file, `${name} の slug が重複しています: ${item.slug}`)
      seen.add(item.slug)
    }
  }
  slugCheck("article", data.articles)
  slugCheck("figure", data.figures)
  slugCheck("mythology", data.mythologies)
  slugCheck("work", data.works)
  slugCheck("character", data.characters)
  slugCheck("topic", data.topics)
  slugCheck("category", data.categories)

  // --- 参照チェック用ヘルパー ------------------------------------------------
  const refs = (
    file: string | undefined,
    label: string,
    values: string[],
    target: Map<string, unknown>,
    targetName: string
  ) => {
    for (const value of values) {
      if (!target.has(value))
        error(file, `${label}: 存在しない ${targetName} ID「${value}」`)
    }
  }

  // --- サイト内のパス（内部リンクの確認用） ---------------------------------
  const routes: RouteTable = {
    paths: new Set(STATIC_PATHS),
    unpublished: new Set(),
    anchors: new Map(),
  }
  for (const a of data.articles) {
    const path = `/articles/${a.slug}/`
    if (a.status === "published") {
      routes.paths.add(path)
      routes.anchors.set(path, anchorsOf(a.body))
    } else routes.unpublished.add(path)
  }
  for (const c of data.categories)
    routes.paths.add(`/articles/category/${c.slug}/`)
  for (const x of data.figures) routes.paths.add(`/figures/${x.slug}/`)
  for (const x of data.works) routes.paths.add(`/works/${x.slug}/`)
  for (const x of data.characters) routes.paths.add(`/characters/${x.slug}/`)
  for (const x of data.topics) routes.paths.add(`/topics/${x.slug}/`)
  for (const m of data.mythologies) {
    for (const base of ["mythologies", "sources"]) {
      const path = `/${base}/${m.slug}/`
      if (m.comingSoon) routes.unpublished.add(path)
      else routes.paths.add(path)
    }
    if (hasWorkList(m, data.figures, data.characters))
      routes.paths.add(`/sources/${m.slug}/works/`)
  }

  for (const media of mediaWithWorkList(
    data.works,
    data.characters,
    data.figures,
    data.mythologies
  ))
    routes.paths.add(`/origins/${media}/`)

  // --- 主張（記事・キャラクター共通） ---------------------------------------
  /** Wikipedia 経由で確認したと注記された verified の creative/editorial（ファイル別件数） */
  const wikipediaCreative = new Map<string, number>()
  const globalClaimIds = new Map<string, string>()
  const checkClaims = (
    f: string | undefined,
    owner: { id: string; claims: Claim[]; sourceIds: string[] },
    published: boolean
  ): Set<string> => {
    const claimIds = new Set<string>()
    for (const claim of owner.claims) {
      if (globalClaimIds.has(claim.id))
        error(
          f,
          `claim id「${claim.id}」が重複しています（${globalClaimIds.get(claim.id)}）`
        )
      globalClaimIds.set(claim.id, f ?? owner.id)
      claimIds.add(claim.id)
      refs(
        f,
        `claims.${claim.id}.sourceIds`,
        claim.sourceIds,
        sources,
        "source"
      )
      if (SOURCE_REQUIRED.includes(claim.classification)) {
        if (claim.sourceIds.length === 0)
          error(
            f,
            `claim「${claim.id}」(${claim.classification}) に出典がありません`
          )
        else if (!claim.sourceLocation)
          warn(
            f,
            `claim「${claim.id}」に該当箇所（sourceLocation）がありません`
          )
      }
      if (claim.classification === "creative" && claim.sourceIds.length === 0)
        warn(f, `claim「${claim.id}」(creative) に対象作品の出典がありません`)
      for (const sourceId of claim.sourceIds) {
        if (!owner.sourceIds.includes(sourceId))
          error(
            f,
            `claim「${claim.id}」の出典「${sourceId}」が sourceIds に含まれていません`
          )
      }
      if (published && claim.verificationStatus === "unverified")
        error(f, `公開データに未検証の claim「${claim.id}」があります`)
      if (claim.verificationStatus === "disputed" && !claim.note)
        warn(f, `claim「${claim.id}」は disputed ですが note がありません`)
      if (claim.verificationStatus === "partially_verified" && !claim.note)
        warn(
          f,
          `claim「${claim.id}」は partially_verified ですが、確認できていない範囲を書く note がありません`
        )
      if (isBlank(claim.text)) error(f, `claim「${claim.id}」の本文が空です`)

      // 出典の品質と検証ステータスの矛盾
      const claimSources = claim.sourceIds
        .map((id) => sources.get(id))
        .filter((s): s is NonNullable<typeof s> => s !== undefined)
      if (
        SOURCE_REQUIRED.includes(claim.classification) &&
        claim.verificationStatus === "verified" &&
        claimSources.length > 0 &&
        claimSources.every((s) => sourceReliability(s) === "general")
      )
        error(
          f,
          `claim「${claim.id}」は一般的な参考資料（Wikipedia など）だけを根拠に verified になっています。一次資料・学術資料で確認するか、partially_verified などにしてください`
        )
      if (
        claim.verificationStatus === "verified" &&
        claim.note &&
        WIKIPEDIA_NOTE.test(claim.note)
      ) {
        if (SOURCE_REQUIRED.includes(claim.classification))
          warn(
            f,
            `claim「${claim.id}」(${claim.classification}) は Wikipedia 経由で確認したと注記されていますが verified です。原資料を確認するか partially_verified にしてください`
          )
        else
          wikipediaCreative.set(
            f ?? owner.id,
            (wikipediaCreative.get(f ?? owner.id) ?? 0) + 1
          )
      }
    }
    return claimIds
  }

  /**
   * 見出し階層の検証。
   * minLevel: 本文の最上位の見出しレベル（記事は 2、ページの節の中に入る本文は 3）
   */
  const checkHeadings = (
    f: string | undefined,
    blocks: Block[],
    minLevel: 2 | 3
  ) => {
    let prev: number | null = null
    blocks.forEach((block, i) => {
      if (block.type !== "heading") return
      const at = `body[${i}]`
      if (block.level < minLevel)
        error(
          f,
          `${at}: この本文はページの h${minLevel - 1} の節の中に入るため、見出しは level: ${minLevel} 以上にしてください（h${block.level}「${block.text}」）`
        )
      else if (prev === null && block.level > minLevel)
        error(
          f,
          `${at}: 最初の見出しが h${block.level} です。h${minLevel} から始めてください（「${block.text}」）`
        )
      else if (prev !== null && block.level > prev + 1)
        error(
          f,
          `${at}: 見出しレベルが h${prev} から h${block.level} に飛んでいます（「${block.text}」）`
        )
      prev = block.level
    })
  }

  /** 空のテキスト・中身のない節の検出 */
  const checkEmptyBlocks = (f: string | undefined, blocks: Block[]) => {
    blocks.forEach((block, i) => {
      const at = `body[${i}]`
      const texts =
        block.type === "list"
          ? block.items
          : block.type === "image" || block.type === "weaponCharacters"
            ? []
            : block.type === "table"
              ? block.head
              : [block.text]
      if (texts.some(isBlank)) error(f, `${at}: 空のテキストがあります`)
      if (block.type === "table") {
        block.rows.forEach((row, r) => {
          if (row.length !== block.head.length)
            error(
              f,
              `${at}: 表の ${r + 1} 行目のセル数（${row.length}）が列見出し（${block.head.length}）と一致しません`
            )
          if (isBlank(row[0] ?? ""))
            error(f, `${at}: 表の ${r + 1} 行目の先頭セルが空です`)
        })
      }
      const next = blocks[i + 1]
      if (
        block.type === "heading" &&
        (next === undefined ||
          (next.type === "heading" && next.level <= block.level))
      )
        warn(f, `${at}: 見出し「${block.text}」の節に本文がありません`)
    })
  }

  /** 本文中の内部リンクの被リンク元（リンク先パス → リンク元パス） */
  const inboundLinks = new Map<string, Set<string>>()

  /** 内部リンクの検証（リンク切れ・下書きへのリンク・同じページへの過剰なリンク） */
  const checkLinks = (
    f: string | undefined,
    links: InternalLink[],
    selfPath: string | undefined,
    published: boolean
  ) => {
    const report = published ? error : warn
    const counts = new Map<string, number>()
    for (const link of links) {
      const target = link.href.split("#")[0]
      if (selfPath && target !== selfPath) {
        const from = inboundLinks.get(target) ?? new Set<string>()
        from.add(selfPath)
        inboundLinks.set(target, from)
      }
      const problem = checkInternalLink(link.href, routes)
      const label = `${link.at}: リンク「${link.text}」(${link.href})`
      if (problem?.kind === "not-found")
        report(f, `${label} のリンク先が存在しません`)
      else if (problem?.kind === "unpublished")
        report(f, `${label} のリンク先は公開されていません（下書き）`)
      else if (problem?.kind === "no-trailing-slash")
        warn(f, `${label} の末尾に / がありません`)
      else if (problem?.kind === "anchor-not-found")
        report(f, `${label} のアンカー「#${problem.anchor}」が見つかりません`)
      const path = link.href.split("#")[0]
      if (selfPath && path === selfPath)
        warn(f, `${label} は自分自身へのリンクです`)
      counts.set(path, (counts.get(path) ?? 0) + 1)
    }
    for (const [path, n] of counts) {
      if (n > MAX_LINKS_TO_SAME_PAGE)
        warn(f, `同じページ（${path}）へのリンクが ${n} 回あります`)
    }
  }

  /**
   * 人物・作品・キャラクターの解説本文（body）の検証。
   * 参照する claim の存在、引用元・画像の存在を確認し、未参照の claim を警告する。
   * usedClaims に本文以外で参照済みの claim を渡すと、それも参照済みとして扱う。
   */
  const checkBody = (
    f: string | undefined,
    owner: { body: Block[]; claims: Claim[]; sourceIds: string[] },
    claimIds: Set<string>,
    usedClaims: Set<string> = new Set()
  ) => {
    checkHeadings(f, owner.body, 3)
    checkEmptyBlocks(f, owner.body)
    owner.body.forEach((block, i) => {
      const at = `body[${i}]`
      for (const claimId of blockClaimIds(block)) {
        if (!claimIds.has(claimId))
          error(f, `${at}: 存在しない claim「${claimId}」を参照しています`)
        usedClaims.add(claimId)
      }
      if (block.type === "quote" && !owner.sourceIds.includes(block.sourceId))
        error(
          f,
          `${at}: 引用元「${block.sourceId}」が sourceIds に含まれていません`
        )
      if (block.type === "image" && !images.has(block.imageId))
        error(f, `${at}: 存在しない画像「${block.imageId}」`)
      if (
        block.type === "paragraph" &&
        owner.claims.length > 0 &&
        block.claimIds.length === 0
      )
        warn(f, `${at}: 根拠となる claimIds がありません`)
      if (
        block.type === "note" &&
        SOURCE_REQUIRED.includes(block.classification) &&
        block.claimIds.length === 0
      )
        error(
          f,
          `${at}: ${block.classification} の囲み記事には根拠となる claimIds が必要です`
        )
    })
    for (const claimId of claimIds) {
      if (!usedClaims.has(claimId))
        warn(f, `claim「${claimId}」が本文から参照されていません`)
    }
  }

  // --- 記事 -----------------------------------------------------------------
  for (const article of data.articles) {
    const f = article.__file
    const published = article.status === "published"

    if (article.id !== article.slug)
      warn(f, "id と slug は一致させることを推奨します")
    if (RESERVED_ARTICLE_SLUGS.includes(article.slug))
      error(f, `slug「${article.slug}」は予約語のため使用できません`)
    if (!categories.has(article.category))
      error(f, `category: 存在しないカテゴリー「${article.category}」`)
    refs(f, "figureIds", article.figureIds, figures, "figure")
    refs(f, "mythologyIds", article.mythologyIds, mythologies, "mythology")
    refs(f, "storyIds", article.storyIds, stories, "story")
    refs(f, "workIds", article.workIds, works, "work")
    refs(f, "characterIds", article.characterIds, characters, "character")
    refs(f, "topicIds", article.topicIds, topics, "topic")
    refs(f, "sourceIds", article.sourceIds, sources, "source")
    refs(f, "relatedArticleIds", article.relatedArticleIds, articles, "article")
    if (article.thumbnail && !images.has(article.thumbnail))
      error(f, `thumbnail: 存在しない画像「${article.thumbnail}」`)
    if (article.updatedAt < article.publishedAt)
      error(f, "updatedAt が publishedAt より前になっています")

    // 主張
    const claimIds = checkClaims(f, article, article.status === "published")

    // 本文
    const usedClaims = new Set<string>()
    const anchors = new Set<string>()
    checkHeadings(f, article.body, 2)
    checkEmptyBlocks(f, article.body)
    for (const [label, text] of [
      ["title", article.title],
      ["description", article.description],
      ["lead", article.lead],
    ] as const)
      if (isBlank(text)) error(f, `${label} が空です`)
    checkLinks(
      f,
      [
        ...linksInText(article.lead ?? "", "lead"),
        ...linksInBlocks(article.body),
      ],
      `/articles/${article.slug}/`,
      published
    )
    article.body.forEach((block, i) => {
      const at = `body[${i}]`
      for (const claimId of blockClaimIds(block)) {
        if (!claimIds.has(claimId))
          error(
            f,
            `${at}: 記事内に存在しない claim「${claimId}」を参照しています`
          )
        usedClaims.add(claimId)
      }
      if (block.type === "heading") {
        if (block.anchor) {
          if (anchors.has(block.anchor))
            error(f, `${at}: 見出しアンカー「${block.anchor}」が重複しています`)
          anchors.add(block.anchor)
        }
      }
      if (block.type === "quote") {
        if (!sources.has(block.sourceId))
          error(f, `${at}: 存在しない出典「${block.sourceId}」`)
        else if (!article.sourceIds.includes(block.sourceId))
          error(
            f,
            `${at}: 引用元「${block.sourceId}」が記事の sourceIds に含まれていません`
          )
        if (!block.location) warn(f, `${at}: 引用に該当箇所がありません`)
      }
      if (block.type === "image" && !images.has(block.imageId))
        error(f, `${at}: 存在しない画像「${block.imageId}」`)
      if (
        block.type === "note" &&
        SOURCE_REQUIRED.includes(block.classification) &&
        block.claimIds.length === 0
      )
        error(
          f,
          `${at}: ${block.classification} の囲み記事には根拠となる claimIds が必要です`
        )
    })
    for (const claimId of claimIds) {
      if (!usedClaims.has(claimId))
        warn(f, `claim「${claimId}」が本文から参照されていません`)
    }

    if (published) {
      if (article.body.length === 0) error(f, "公開記事の本文が空です")
      if (article.sourceIds.length === 0)
        error(f, "公開記事に出典（sourceIds）がありません")
      if (
        !article.claims.some((c) => SOURCE_REQUIRED.includes(c.classification))
      )
        error(
          f,
          "公開記事に出典付きの主張（fact/scholarship/variant）がありません"
        )
      if (!article.body.some((b) => b.type === "heading" && b.level === 2))
        warn(f, "h2 見出しがありません（目次が生成されません）")
    }
  }

  // --- 人物・怪物 -------------------------------------------------------------
  for (const figure of data.figures) {
    const f = figure.__file
    refs(f, "mythologyIds", figure.mythologyIds, mythologies, "mythology")
    refs(f, "relatedFigureIds", figure.relatedFigureIds, figures, "figure")
    refs(f, "relatedStoryIds", figure.relatedStoryIds, stories, "story")
    refs(f, "articleIds", figure.articleIds, articles, "article")
    refs(f, "sourceIds", figure.sourceIds, sources, "source")
    if (figure.imageId && !images.has(figure.imageId))
      error(f, `imageId: 存在しない画像「${figure.imageId}」`)
    if (figure.sourceIds.length === 0)
      error(f, "人物・怪物データに出典（sourceIds）がありません")
    if (figure.relatedFigureIds.includes(figure.id))
      warn(f, "relatedFigureIds に自分自身が含まれています")

    // 本文と主張
    checkBody(f, figure, checkClaims(f, figure, true))
    if (isBlank(figure.name) || isBlank(figure.description))
      error(f, "name または description が空です")
    checkLinks(
      f,
      [
        ...linksInText(figure.description, "description"),
        ...linksInBlocks(figure.body),
      ],
      `/figures/${figure.slug}/`,
      true
    )
  }

  for (const myth of data.mythologies) {
    const f = myth.__file
    refs(f, "figureIds", myth.figureIds, figures, "figure")
    refs(f, "storyIds", myth.storyIds, stories, "story")
    refs(f, "sourceIds", myth.sourceIds, sources, "source")
  }

  for (const story of data.stories) {
    const f = story.__file
    refs(
      f,
      `stories.${story.id}.mythologyIds`,
      story.mythologyIds,
      mythologies,
      "mythology"
    )
    refs(f, `stories.${story.id}.figureIds`, story.figureIds, figures, "figure")
    refs(f, `stories.${story.id}.sourceIds`, story.sourceIds, sources, "source")
    if (story.sourceIds.length === 0)
      error(f, `story「${story.id}」に出典がありません`)
  }

  for (const work of data.works) {
    const f = work.__file
    refs(f, "mythologyIds", work.mythologyIds, mythologies, "mythology")
    refs(f, "articleIds", work.articleIds, articles, "article")
    refs(f, "sourceIds", work.sourceIds, sources, "source")
    refs(f, "imageIds", work.imageIds, images, "image")
    checkBody(f, work, checkClaims(f, work, true))
    if (isBlank(work.title) || isBlank(work.description))
      error(f, "title または description が空です")
    checkLinks(
      f,
      [
        ...linksInText(work.description, "description"),
        ...linksInText(work.world ?? "", "world"),
        ...linksInText(work.synopsis ?? "", "synopsis"),
        ...work.highlights.flatMap((h, i) =>
          linksInText(h.text, `highlights[${i}]`)
        ),
        ...linksInBlocks(work.body),
      ],
      `/works/${work.slug}/`,
      true
    )
  }

  // --- 武器 -------------------------------------------------------------------
  for (const weapon of data.weapons) {
    const f = weapon.__file
    refs(f, "figureIds", weapon.figureIds, figures, "figure")
    const article = articles.get(weapon.articleId)
    if (article?.status !== "published")
      error(f, `${weapon.id}: 記事「${weapon.articleId}」が公開されていません`)
    else if (!anchorsOf(article.body).has(weapon.anchor))
      error(
        f,
        `${weapon.id}: 記事に見出し「#${weapon.anchor}」が見つかりません`
      )
  }

  // --- キャラクター -----------------------------------------------------------
  for (const character of data.characters) {
    const f = character.__file
    if (!works.has(character.workId))
      error(f, `workId: 存在しない作品「${character.workId}」`)
    refs(f, "sourceIds", character.sourceIds, sources, "source")
    refs(f, "articleIds", character.articleIds, articles, "article")
    if (character.imageId && !images.has(character.imageId))
      error(f, `imageId: 存在しない画像「${character.imageId}」`)
    if (character.kind === "line") {
      const speaker = characters.get(character.speakerId ?? "")
      if (!speaker)
        error(
          f,
          `speakerId: セリフの話し手「${character.speakerId ?? "未指定"}」が見つかりません`
        )
      else if (
        speaker.kind !== "character" ||
        speaker.workId !== character.workId
      )
        error(f, "speakerId: 同じ作品のキャラクターを指定してください")
      if (!character.workLocation)
        error(f, "workLocation: セリフには作品での該当箇所が必要です")
      if (
        character.verbatim &&
        !character.claims.some(
          (c) =>
            c.classification === "creative" &&
            c.verificationStatus === "verified" &&
            character.description.claimIds.includes(c.id)
        )
      )
        error(
          f,
          "verbatim: 原文どおりの引用には、description に確認済み（verified）の作品の主張が必要です"
        )
    } else if (character.speakerId || character.verbatim) {
      error(f, "speakerId・verbatim は kind が line のときだけ指定できます")
    }
    const claimIds = checkClaims(f, character, true)
    const used = new Set<string>()
    const checkEvidence = (
      label: string,
      e: { claimIds: string[] } | undefined,
      required: boolean
    ) => {
      if (!e) return
      if (required && e.claimIds.length === 0)
        error(f, `${label}: 根拠となる claimIds が必要です`)
      for (const claimId of e.claimIds) {
        used.add(claimId)
        if (!claimIds.has(claimId))
          error(f, `${label}: 存在しない claim「${claimId}」を参照しています`)
      }
    }
    checkEvidence("hook", character.hook, true)
    checkEvidence("description", character.description, true)
    checkEvidence("nameOrigin", character.nameOrigin, true)
    checkEvidence("relation", character.relation, !!character.relation?.text)
    character.motifs.forEach((motif, i) => {
      if (motif.figureId && !figures.has(motif.figureId))
        error(
          f,
          `motifs[${i}].figureId: 存在しない figure「${motif.figureId}」`
        )
      checkEvidence(`motifs[${i}].inWork`, motif.inWork, true)
      checkEvidence(`motifs[${i}].inMyth`, motif.inMyth, true)
      // 原典側の説明には出典付きの主張（fact 等）が必要
      if (
        motif.inMyth &&
        !motif.inMyth.claimIds.some((id) =>
          character.claims.some(
            (c) => c.id === id && SOURCE_REQUIRED.includes(c.classification)
          )
        )
      )
        error(f, `motifs[${i}].inMyth: 原典の説明に出典付きの主張がありません`)
    })
    character.weapons.forEach((w, i) => {
      if (!weapons.has(w.weaponId))
        error(f, `weapons[${i}].weaponId: 存在しない武器「${w.weaponId}」`)
      if (character.weapons.findIndex((x) => x.weaponId === w.weaponId) !== i)
        error(f, `weapons[${i}]: 武器「${w.weaponId}」が重複しています`)
      checkEvidence(`weapons[${i}]`, w, true)
    })
    character.comparison.forEach((c, i) =>
      checkEvidence(`comparison[${i}]`, c, true)
    )
    character.comparisonPoints.forEach((p, i) => {
      const label = `comparisonPoints[${i}]`
      checkEvidence(`${label}.inWork`, p.inWork, true)
      checkEvidence(`${label}.inMyth`, p.inMyth, true)
      if (p.verdict === "original" && p.inMyth)
        error(f, `${label}: 作品独自（original）の観点に inMyth は書けません`)
      if (p.verdict !== "original" && !p.inMyth)
        error(f, `${label}: 原典側の説明（inMyth）が必要です`)
      // 原典側の説明には出典付きの主張（fact 等）が必要
      if (
        p.inMyth &&
        !p.inMyth.claimIds.some((id) =>
          character.claims.some(
            (c) => c.id === id && SOURCE_REQUIRED.includes(c.classification)
          )
        )
      )
        error(f, `${label}.inMyth: 原典の説明に出典付きの主張がありません`)
    })
    checkBody(f, character, claimIds, used)
    if (isBlank(character.name) || isBlank(character.description.text))
      error(f, "name または description が空です")
    checkLinks(
      f,
      [
        ...linksInText(character.hook?.text ?? "", "hook"),
        ...linksInText(character.description.text, "description"),
        ...linksInText(character.nameOrigin?.text ?? "", "nameOrigin"),
        ...linksInText(character.relation?.text ?? "", "relation"),
        ...character.motifs.flatMap((m, i) => [
          ...linksInText(m.inWork.text, `motifs[${i}].inWork`),
          ...linksInText(m.inMyth?.text ?? "", `motifs[${i}].inMyth`),
        ]),
        ...character.comparison.flatMap((c, i) =>
          linksInText(c.text, `comparison[${i}]`)
        ),
        ...character.comparisonPoints.flatMap((p, i) => [
          ...linksInText(p.inWork.text, `comparisonPoints[${i}].inWork`),
          ...linksInText(p.inMyth?.text ?? "", `comparisonPoints[${i}].inMyth`),
        ]),
        ...linksInBlocks(character.body),
      ],
      `/characters/${character.slug}/`,
      true
    )
  }

  for (const myth of data.mythologies) {
    checkHeadings(myth.__file, myth.body, 3)
    checkLinks(
      myth.__file,
      [
        ...linksInText(myth.description, "description"),
        ...linksInBlocks(myth.body),
      ],
      `/mythologies/${myth.slug}/`,
      !myth.comingSoon
    )
  }

  for (const topic of data.topics) {
    const f = topic.__file
    refs(f, "figureIds", topic.figureIds, figures, "figure")
    refs(f, "storyIds", topic.storyIds, stories, "story")
  }

  for (const image of data.images) {
    if (options.fileExists && !options.fileExists(image.src))
      error(image.__file, `画像ファイルが存在しません: public${image.src}`)
    if (image.quotation && !image.sourceUrl)
      error(
        image.__file,
        "引用画像（quotation）には引用元の sourceUrl が必要です"
      )
  }

  // --- 公式画像の取得元が登録済みで、まだ取得していないもの ----------------------
  const officialPending = [
    ...data.works.filter(
      (w) => w.officialImage && !w.imageIds.includes(`official-work-${w.slug}`)
    ),
    ...data.characters.filter((c) => c.officialImage && !c.imageId),
  ]
  for (const entry of officialPending)
    info(
      entry.__file,
      "officialImage の画像が未取得です（pnpm images:official で取得）"
    )

  // --- Wikipedia 経由で確認した作品設定など（ファイル単位でまとめて警告） ------
  for (const [file, n] of wikipediaCreative)
    warn(
      file,
      `Wikipedia 経由で確認したと注記された verified の creative/editorial claim が ${n} 件あります（作品・公式資料での確認、または partially_verified への見直しを推奨）`
    )

  // --- どこからも参照されていない出典 ---------------------------------------
  const usedSources = new Set<string>()
  const owners = [
    ...data.articles,
    ...data.figures,
    ...data.mythologies,
    ...data.stories,
    ...data.works,
    ...data.characters,
  ]
  for (const owner of owners) {
    for (const id of owner.sourceIds) usedSources.add(id)
  }
  for (const source of data.sources) {
    if (!usedSources.has(source.id))
      warn(source.__file, `出典「${source.id}」はどこからも参照されていません`)
  }

  // --- 検索結果に出る title・description の重複 -----------------------------
  // 同じ title / description のページが複数あると、検索結果で区別がつかず
  // 同じ検索語句で競合しやすい。自動生成の title は対象外（明示指定のみ）。
  const seoTexts: {
    kind: string
    file?: string
    title?: string
    description?: string
  }[] = [
    ...data.articles
      .filter((a) => a.status === "published")
      .map((a) => ({
        kind: "title",
        file: a.__file,
        title: a.title,
        description: a.description,
      })),
    ...data.works.map((w) => ({
      kind: "seoTitle",
      file: w.__file,
      title: w.seoTitle,
      description: w.seoDescription,
    })),
    ...data.characters.map((c) => ({
      kind: "seoTitle",
      file: c.__file,
      title: c.seoTitle,
      description: c.seoDescription,
    })),
  ]
  for (const field of ["title", "description"] as const) {
    const seen = new Map<string, string | undefined>()
    for (const item of seoTexts) {
      const value = item[field]?.trim()
      if (!value) continue
      if (seen.has(value))
        warn(
          item.file,
          `${field} が ${seen.get(value)} と重複しています: ${value}`
        )
      else seen.set(value, item.file)
    }
  }

  // --- 孤立した記事（改善候補） ----------------------------------------------
  // 本文中の内部リンクで一度も参照されていない公開記事は、関連付け（figureIds など）で
  // 一覧には出るものの、読者が本文からたどれない。改善候補として info で知らせる。
  for (const article of data.articles) {
    if (article.status !== "published") continue
    const path = `/articles/${article.slug}/`
    if (!inboundLinks.has(path))
      info(
        article.__file,
        "ほかのページの本文から内部リンクされていません（孤立記事の可能性）"
      )
  }

  // --- トップページ設定 --------------------------------------------------------
  for (const key of ["featuredArticleIds", "popularArticleIds"] as const) {
    for (const articleId of data.home[key]) {
      const article = articles.get(articleId)
      if (!article) error("home.json", `${key}: 存在しない記事「${articleId}」`)
      else if (article.status !== "published")
        warn("home.json", `${key}: 未公開記事「${articleId}」は表示されません`)
    }
  }

  return issues
}
