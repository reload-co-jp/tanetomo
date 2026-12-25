import fs from "node:fs"
import path from "node:path"
import { readContent } from "./load"
import type {
  Article,
  Category,
  Character,
  Figure,
  Image,
  Mythology,
  Source,
  Story,
  Topic,
  Weapon,
  WeaponRelation,
  Work,
} from "./schema"
import { ContentData, validateContent } from "./validate"
import { hasWorkList, isMythOrLegend, mediaWithWorkList } from "./workList"
import { paths } from "../site"
import { mediaOf } from "../workGenre"

/**
 * ビルド時にコンテンツを読み込み、ページから使うアクセサを提供する。
 * 整合性エラーがある場合はビルドを失敗させる。
 */

let cache: ContentData | null = null

export const publicFileExists = (publicPath: string) =>
  fs.existsSync(path.join(process.cwd(), "public", publicPath))

const content = (): ContentData => {
  if (cache) return cache
  const { data, issues } = readContent()
  const all = [
    ...issues,
    ...validateContent(data, { fileExists: publicFileExists }),
  ]
  const errors = all.filter((i) => i.level === "error")
  if (errors.length > 0) {
    throw new Error(
      `コンテンツの検証に失敗しました:\n${errors
        .map((e) => `  ${e.file}: ${e.message}`)
        .join("\n")}\n\`pnpm validate\` で詳細を確認してください。`
    )
  }
  cache = data
  return data
}

const byId = <T extends { id: string }>(items: T[], id: string) =>
  items.find((item) => item.id === id)
const pick = <T extends { id: string }>(items: T[], ids: string[]): T[] =>
  ids.flatMap((id) => {
    const found = byId(items, id)
    return found ? [found] : []
  })
const uniq = <T>(values: T[]) => [...new Set(values)]

const newestFirst = (a: Article, b: Article) =>
  b.publishedAt.localeCompare(a.publishedAt) || a.title.localeCompare(b.title)

// --- 記事 -------------------------------------------------------------------

/** 公開済み記事（新しい順） */
export const getArticles = (): Article[] =>
  content()
    .articles.filter((a) => a.status === "published")
    .sort(newestFirst)

/** 下書きも含む全記事（企画一覧・検証用） */
export const getAllArticlesIncludingDrafts = (): Article[] => content().articles

export const getArticle = (slug: string) =>
  getArticles().find((a) => a.slug === slug)

export const getArticlesByIds = (ids: string[]) => pick(getArticles(), ids)

export const getArticlesByCategory = (categoryId: string) =>
  getArticles().filter((a) => a.category === categoryId)

export const getArticlesByTag = (tag: string) =>
  getArticles().filter((a) => a.tags.includes(tag))

export const getTags = (): { name: string; count: number }[] => {
  const counts = new Map<string, number>()
  for (const article of getArticles())
    for (const tag of article.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ja"))
}

/**
 * 関連記事を算出する。
 * 明示指定（relatedArticleIds）を優先し、残りは関連性の重み付きスコアで並べる。
 * 重みは「同じ作品 → 同じキャラクター・人物 → 同じ物語・神話 → 同じテーマ（モチーフ）
 * → タグ・カテゴリー」の順に大きくする。
 */
export const relatedArticleScore = (a: Article, b: Article): number => {
  const overlap = (x: string[], y: string[]) =>
    x.filter((v) => y.includes(v)).length
  return (
    overlap(a.workIds, b.workIds) * 4 +
    overlap(a.characterIds, b.characterIds) * 4 +
    overlap(a.figureIds, b.figureIds) * 3 +
    overlap(a.storyIds, b.storyIds) * 2 +
    overlap(a.mythologyIds, b.mythologyIds) * 2 +
    overlap(a.topicIds, b.topicIds) * 2 +
    overlap(a.tags, b.tags) +
    (a.category === b.category ? 1 : 0)
  )
}

export const getRelatedArticles = (article: Article, limit = 4): Article[] => {
  const explicit = pick(getArticles(), article.relatedArticleIds)
  const scored = getArticles()
    .filter((a) => a.id !== article.id && !explicit.includes(a))
    .map((a) => ({
      article: a,
      score: relatedArticleScore(a, article),
    }))
    .filter((s) => s.score > 0)
    .sort((x, y) => y.score - x.score || newestFirst(x.article, y.article))
    .map((s) => s.article)
  return [...explicit, ...scored].slice(0, limit)
}

// --- カテゴリー ---------------------------------------------------------------

export const getCategories = (): Category[] =>
  [...content().categories].sort((a, b) => a.order - b.order)
export const getCategory = (idOrSlug: string) =>
  getCategories().find((c) => c.id === idOrSlug || c.slug === idOrSlug)

// --- 人物・怪物 ---------------------------------------------------------------

export const getFigures = (): Figure[] =>
  [...content().figures].sort((a, b) =>
    a.reading.localeCompare(b.reading, "ja")
  )
export const getFigure = (slug: string) =>
  getFigures().find((f) => f.slug === slug)
export const getFiguresByIds = (ids: string[]) => pick(getFigures(), ids)

export const getArticlesForFigure = (figure: Figure): Article[] =>
  getArticles().filter(
    (a) => a.figureIds.includes(figure.id) || figure.articleIds.includes(a.id)
  )

/** 記事の主題の人物（figureIds の先頭）。人物を主題にしない記事では undefined */
export const getSubjectFigureId = (article: Article): string | undefined =>
  article.noSubject ? undefined : article.figureIds[0]

/**
 * 人物・怪物を主題として詳しく解説する記事（公開記事のみ）。
 * slug が人物と同じ記事を優先し、なければ figureIds の先頭がその人物の記事。
 * 人物ページ（プロフィール）と解説記事で検索意図を分けるために使う。
 */
export const getMainArticleForFigure = (
  figure: Figure
): Article | undefined => {
  const articles = getArticles()
  return (
    articles.find((a) => a.slug === figure.slug) ??
    articles.find((a) => getSubjectFigureId(a) === figure.id)
  )
}

/** 関連人物（明示指定 + 同じ物語に登場する人物） */
export const getRelatedFigures = (figure: Figure): Figure[] => {
  const viaStories = content()
    .stories.filter(
      (s) =>
        s.figureIds.includes(figure.id) || figure.relatedStoryIds.includes(s.id)
    )
    .flatMap((s) => s.figureIds)
  return getFiguresByIds(
    uniq([...figure.relatedFigureIds, ...viaStories]).filter(
      (id) => id !== figure.id
    )
  )
}

export const getWorksForFigure = (figure: Figure): Work[] => {
  const workIds = getCharactersForFigure(figure).map((c) => c.workId)
  return getWorks().filter((w) => workIds.includes(w.id))
}

// --- 神話体系 ---------------------------------------------------------------

export const getMythologies = (): Mythology[] =>
  [...content().mythologies].sort((a, b) => a.order - b.order)
export const getMythology = (slug: string) =>
  getMythologies().find((m) => m.slug === slug)
export const getMythologiesByIds = (ids: string[]) =>
  pick(getMythologies(), ids)

export const getArticlesForMythology = (mythology: Mythology) =>
  getArticles().filter((a) => a.mythologyIds.includes(mythology.id))

/** 神話体系に属する人物（明示指定 + figure.mythologyIds） */
export const getFiguresForMythology = (mythology: Mythology): Figure[] => {
  const explicit = getFiguresByIds(mythology.figureIds)
  const rest = getFigures().filter(
    (f) => f.mythologyIds.includes(mythology.id) && !explicit.includes(f)
  )
  return [...explicit, ...rest]
}

export const getStoriesForMythology = (mythology: Mythology): Story[] => {
  const all = content().stories
  return uniq([
    ...pick(all, mythology.storyIds),
    ...all.filter((s) => s.mythologyIds.includes(mythology.id)),
  ])
}

// --- 物語 -------------------------------------------------------------------

export const getStoriesByIds = (ids: string[]) => pick(content().stories, ids)
export const getStoriesForFigure = (figure: Figure): Story[] =>
  uniq([
    ...pick(content().stories, figure.relatedStoryIds),
    ...content().stories.filter((s) => s.figureIds.includes(figure.id)),
  ])

// --- 作品 -------------------------------------------------------------------

export const getWorks = (): Work[] =>
  [...content().works].sort((a, b) =>
    (a.reading ?? a.title).localeCompare(b.reading ?? b.title, "ja")
  )
export const getWork = (slug: string) => getWorks().find((w) => w.slug === slug)
export const getWorksByIds = (ids: string[]) => pick(getWorks(), ids)

export const getArticlesForWork = (work: Work) =>
  getArticles().filter(
    (a) => a.workIds.includes(work.id) || work.articleIds.includes(a.id)
  )

// --- テーマ -----------------------------------------------------------------

export const getTopics = (): Topic[] =>
  [...content().topics].sort((a, b) => a.order - b.order)
export const getTopic = (slug: string) =>
  getTopics().find((t) => t.slug === slug)
export const getTopicsByIds = (ids: string[]) => pick(getTopics(), ids)

export const getArticlesForTopic = (topic: Topic) =>
  getArticles().filter((a) => a.topicIds.includes(topic.id))

/** テーマに関連する人物（明示指定 + テーマ記事に登場する人物） */
export const getFiguresForTopic = (topic: Topic): Figure[] =>
  getFiguresByIds(
    uniq([
      ...topic.figureIds,
      ...getArticlesForTopic(topic).flatMap((a) => a.figureIds),
    ])
  )

export const getStoriesForTopic = (topic: Topic): Story[] =>
  uniq([
    ...pick(content().stories, topic.storyIds),
    ...pick(
      content().stories,
      getArticlesForTopic(topic).flatMap((a) => a.storyIds)
    ),
  ])

// --- 出典・画像 ---------------------------------------------------------------

export const getSources = (): Source[] => content().sources
export const getSource = (id: string) => byId(content().sources, id)
export const getSourcesByIds = (ids: string[]) => pick(content().sources, ids)

/** 出典を参照している公開記事 */
export const getArticlesForSource = (source: Source) =>
  getArticles().filter((a) => a.sourceIds.includes(source.id))

export const getImage = (id: string | undefined): Image | undefined =>
  id ? byId(content().images, id) : undefined

/** 代表画像の選び方。shareable: OGP・構造化データ用（引用画像を除く） */
type ImageOptions = { shareable?: boolean }
const usableImage = (id: string | undefined, options: ImageOptions = {}) => {
  const image = getImage(id)
  return image && !(options.shareable && image.quotation) ? image : undefined
}

/** キャラクターの代表画像。なければ主な元ネタ人物の画像 */
export const getCharacterImage = (
  character: Character,
  options: ImageOptions = {}
): Image | undefined =>
  usableImage(character.imageId, options) ??
  getFiguresByIds(character.motifs.flatMap((m) => m.figureId ?? []))
    .map((f) => usableImage(f.imageId, options))
    .find((img) => img !== undefined)

/** 記事の代表画像（OGP・構造化データ用）。サムネイル → 本文の画像 → 関連人物の画像 */
export const getArticleImage = (article: Article): Image | undefined =>
  getImage(article.thumbnail) ??
  article.body
    .map((b) => (b.type === "image" ? getImage(b.imageId) : undefined))
    .find((img) => img !== undefined) ??
  getFiguresByIds(article.figureIds)
    .map((f) => getImage(f.imageId))
    .find((img) => img !== undefined)

/** 作品の代表画像。なければ登場キャラクターの画像 */
export const getWorkImage = (
  work: Work,
  options: ImageOptions = {}
): Image | undefined =>
  work.imageIds
    .map((id) => usableImage(id, options))
    .find((img) => img !== undefined) ??
  getCharactersForWork(work)
    .map((c) => getCharacterImage(c, options))
    .find((img) => img !== undefined)

// --- トップページ --------------------------------------------------------------

export const getFeaturedArticles = (limit = 3): Article[] => {
  const configured = getArticlesByIds(content().home.featuredArticleIds)
  const flagged = getArticles().filter(
    (a) => a.featured && !configured.includes(a)
  )
  return [...configured, ...flagged].slice(0, limit)
}

export const getPopularArticles = (limit = 5): Article[] =>
  getArticlesByIds(content().home.popularArticleIds).slice(0, limit)

// --- キャラクター --------------------------------------------------------------

export const getCharacters = (): Character[] =>
  [...content().characters].sort((a, b) =>
    (a.reading ?? a.name).localeCompare(b.reading ?? b.name, "ja")
  )
export const getCharacter = (slug: string) =>
  getCharacters().find((c) => c.slug === slug)
export const getCharactersByIds = (ids: string[]) => pick(getCharacters(), ids)

export const getCharactersForWork = (work: Work): Character[] =>
  getCharacters().filter((c) => c.workId === work.id)

/** その人物・怪物をモチーフ（元ネタ）にしたキャラクター */
export const getCharactersForFigure = (figure: Figure): Character[] =>
  getCharacters().filter((c) => c.motifs.some((m) => m.figureId === figure.id))

/**
 * 人物・怪物ページを検索エンジンにインデックスさせるか。
 * 関連記事・本文・元ネタとして参照するキャラクターのいずれもないページは
 * 薄いコンテンツになりやすいため noindex にし、サイトマップからも除く。
 */
export const isFigureIndexable = (figure: Figure): boolean =>
  getArticlesForFigure(figure).length > 0 ||
  figure.body.length > 0 ||
  getCharactersForFigure(figure).length > 0

/** キャラクターの元ネタとなった人物・怪物（主な元ネタ順） */
export const getMotifFigures = (character: Character): Figure[] =>
  getFiguresByIds(
    uniq(character.motifs.flatMap((m) => (m.figureId ? [m.figureId] : [])))
  )

/** キャラクターを直接扱う記事 */
export const getArticlesForCharacter = (character: Character): Article[] =>
  getArticles().filter(
    (a) =>
      a.characterIds.includes(character.id) ||
      character.articleIds.includes(a.id)
  )

/** 元ネタ（モチーフの人物・怪物）を解説する記事 */
export const getOriginArticlesForCharacter = (
  character: Character
): Article[] => {
  const figureIds = getMotifFigures(character).map((f) => f.id)
  const direct = getArticlesForCharacter(character)
  return getArticles().filter(
    (a) =>
      !direct.includes(a) && a.figureIds.some((id) => figureIds.includes(id))
  )
}

/**
 * 記事に関係するキャラクター。
 * 記事の characterIds で明示したもの＋記事の主題（figureIds の先頭）をモチーフにしたもの。
 */
export const getCharactersForArticle = (article: Article): Character[] => {
  const explicit = getCharactersByIds(article.characterIds)
  const subject = getSubjectFigureId(article)
  const viaFigure = getCharacters().filter(
    (c) =>
      !explicit.includes(c) &&
      (c.articleIds.includes(article.id) ||
        (subject !== undefined && c.motifs.some((m) => m.figureId === subject)))
  )
  return [...explicit, ...viaFigure]
}

/** 話し手がこのキャラクターのセリフ */
export const getLinesBySpeaker = (character: Character): Character[] =>
  getCharacters().filter((c) => c.speakerId === character.id)

/** セリフの話し手 */
export const getSpeaker = (entry: Character): Character | undefined =>
  getCharacters().find((c) => c.id === entry.speakerId)

/**
 * 同じ人物・怪物を元ネタにした、ほかのキャラクター。
 * 主な元ネタ（最初のモチーフ）が同じもの → 共有する元ネタの数が多いもの →
 * 別の作品のもの、の順に並べる（同じ作品のキャラクターは別の欄で一覧できるため）。
 */
export const getCharactersWithSameMotif = (
  character: Character,
  limit = Infinity
): Character[] => {
  const figureIds = getMotifFigures(character).map((f) => f.id)
  const main = character.motifs[0].figureId
  return getCharacters()
    .filter(
      (c) =>
        c.id !== character.id &&
        c.motifs.some((m) => m.figureId && figureIds.includes(m.figureId))
    )
    .map((c) => {
      const shared = new Set(
        c.motifs.flatMap((m) =>
          m.figureId && figureIds.includes(m.figureId) ? [m.figureId] : []
        )
      ).size
      const sameMain = main !== undefined && c.motifs[0].figureId === main
      return {
        c,
        score:
          (sameMain ? 10 : 0) +
          shared * 2 +
          (c.workId !== character.workId ? 1 : 0),
      }
    })
    .sort((x, y) => y.score - x.score)
    .map((x) => x.c)
    .slice(0, limit)
}

/** 作品に登場するキャラクターの元ネタになった人物・怪物（重複なし） */
const motifFiguresByWork = new Map<string, Figure[]>()
export const getMotifFiguresForWork = (work: Work): Figure[] => {
  const cached = motifFiguresByWork.get(work.id)
  if (cached) return cached
  const figures = uniq(getCharactersForWork(work).flatMap(getMotifFigures))
  motifFiguresByWork.set(work.id, figures)
  return figures
}

/**
 * 同じ人物・怪物を元ネタにした、ほかの作品。
 * 共有する元ネタの人物の数で並べ、同数なら作品に紐づく神話体系の重なりで並べる。
 * 共有する人物（表示用）も返す。
 */
export const getRelatedWorks = (
  work: Work,
  limit = 6
): { work: Work; sharedFigures: Figure[] }[] => {
  const figures = getMotifFiguresForWork(work)
  const figureIds = new Set(figures.map((f) => f.id))
  return getWorks()
    .filter((w) => w.id !== work.id)
    .map((w) => {
      const sharedFigures = getMotifFiguresForWork(w).filter((f) =>
        figureIds.has(f.id)
      )
      const sharedMyths = w.mythologyIds.filter((id) =>
        work.mythologyIds.includes(id)
      ).length
      return {
        work: w,
        sharedFigures,
        score: sharedFigures.length * 3 + sharedMyths,
      }
    })
    .filter((x) => x.sharedFigures.length > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ work, sharedFigures }) => ({ work, sharedFigures }))
}

/**
 * 神話・原典を元ネタにした作品。
 * 作品の mythologyIds で明示したもの＋登場キャラクターの元ネタの人物がその神話に属するもの。
 * 元ネタになったキャラクターの数が多い順に並べ、キャラクター（表示用）も返す。
 */
export const getWorksForMythology = (
  mythology: Mythology
): { work: Work; characters: Character[] }[] => {
  const figureIds = new Set(getFiguresForMythology(mythology).map((f) => f.id))
  // 作品ごとに全キャラクターを並べ替え直さないよう、先に絞り込んでおく
  const candidates = getCharacters().filter((c) =>
    c.motifs.some((m) => m.figureId && figureIds.has(m.figureId))
  )
  return getWorks()
    .map((work) => ({
      work,
      characters: candidates.filter((c) => c.workId === work.id),
    }))
    .filter(
      (x) =>
        x.characters.length > 0 || x.work.mythologyIds.includes(mythology.id)
    )
    .sort((a, b) => b.characters.length - a.characters.length)
}

/** 作品一覧ページに載せる作品（元ネタになったキャラクター・設定を示せるものだけ） */
const listedWorksByMythology = new Map<
  string,
  ReturnType<typeof getWorksForMythology>
>()
export const getListedWorksForMythology = (mythology: Mythology) => {
  const cached = listedWorksByMythology.get(mythology.id)
  if (cached) return cached
  const listed = getWorksForMythology(mythology).filter(
    (x) => x.characters.length > 0
  )
  listedWorksByMythology.set(mythology.id, listed)
  return listed
}

let withWorkList: Mythology[] | undefined
/** 「〇〇神話が元ネタの作品一覧」ページを持つ神話・伝説 */
export const getMythologiesWithWorkList = (): Mythology[] =>
  (withWorkList ??= getMythologies().filter((m) =>
    hasWorkList(m, content().figures, content().characters)
  ))

let mediaLists: Work["type"][] | undefined
/** 「神話が元ネタの〇〇一覧」ページ（/origins/[media]/）を持つ媒体 */
export const getMediaWithWorkList = (): Work["type"][] =>
  (mediaLists ??= mediaWithWorkList(
    content().works,
    content().characters,
    content().figures,
    content().mythologies
  ))

/**
 * その媒体で、神話・伝説の人物を元ネタにしたキャラクターを持つ作品を、
 * 神話・伝説ごとにまとめる（作品数の多い順）。
 * 複数の神話を元ネタにする作品は、それぞれの神話に入る。
 */
export const getListedWorksByMythologyForMedia = (type: Work["type"]) =>
  getMythologies()
    .filter(isMythOrLegend)
    .map((mythology) => ({
      mythology,
      entries: getListedWorksForMythology(mythology).filter((e) =>
        mediaOf(e.work).includes(type)
      ),
    }))
    .filter((g) => g.entries.length > 0)
    .sort((a, b) => b.entries.length - a.entries.length)

// --- 武器 -------------------------------------------------------------------

export const getWeapons = (): Weapon[] => content().weapons
export const getWeapon = (id: string) => byId(content().weapons, id)

/** 原典でその人物にゆかりのある武器 */
export const getWeaponsForFigure = (figure: Figure): Weapon[] =>
  getWeapons().filter((w) => w.figureIds.includes(figure.id))

export type WeaponUser = { character: Character; relation: WeaponRelation }

/** 武器に紐づくキャラクター（使い手 → モチーフ → 名前の由来の順） */
export const getCharactersForWeapon = (weapon: Weapon): WeaponUser[] => {
  const order: WeaponRelation[] = ["wields", "motif", "name"]
  return getCharacters()
    .flatMap((character) =>
      character.weapons
        .filter((w) => w.weaponId === weapon.id)
        .map(({ relation }) => ({ character, relation }))
    )
    .sort((a, b) => order.indexOf(a.relation) - order.indexOf(b.relation))
}

/** 武器の表の行に付けるアンカー */
export const weaponRowId = (weapon: Weapon) => `weapon-${weapon.id}`

/** 武器を解説する記事の見出しへのリンク先 */
export const weaponHref = (weapon: Weapon) =>
  `${paths.article(byId(getArticles(), weapon.articleId)!.slug)}#${weapon.anchor}`
