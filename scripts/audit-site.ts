/**
 * サイト全体の SEO 棚卸しスクリプト（ビルド出力の HTML を解析する）
 *   pnpm build && pnpm audit:site                  集計と問題の一覧を表示
 *   pnpm audit:site --csv pages.csv                全ページの一覧を CSV に書き出す
 *   pnpm audit:site --md audit.md                  集計と問題の一覧を Markdown に書き出す
 *
 * out/ 以下の index.html をすべて読み、ページごとに次を集計する。
 *   URL・ページ種別・title・meta description・h1・canonical・noindex・
 *   構造化データの @type・本文（<main>）の文字数・本文からの内部リンク数・
 *   サイト内のほかのページの本文からの被リンク数（ページ単位）・サイトマップ掲載の有無
 * そのうえで、title / description の重複、h1 の欠落・重複、canonical の不一致、
 * 被リンクのないインデックス対象ページ（孤立ページ）、本文の薄いページ、
 * サイトマップと noindex の食い違い、内部リンク切れを検出する。内容の書き換えは行わない。
 */
import fs from "node:fs"
import { readBuiltPages, SITE, type Page } from "./lib/built-pages"

const built = readBuiltPages()
if (!built) {
  console.error("out/ がありません。先に pnpm build を実行してください。")
  process.exit(1)
}
const pages: Page[] = built
const byUrl = new Map(pages.map((p) => [p.url, p]))

const brokenLinks = pages.flatMap((p) =>
  p.outLinks
    .filter((href) => !byUrl.has(href) && !/^\/(search|feed)/.test(href))
    .map((href) => ({ from: p.url, href }))
)

const indexable = pages.filter(
  (p) => !p.noindex && p.type !== "legacy-redirect"
)
const groupDup = (key: (p: Page) => string) => {
  const map = new Map<string, string[]>()
  for (const p of indexable) {
    const k = key(p)
    if (!k) continue
    map.set(k, [...(map.get(k) ?? []), p.url])
  }
  return [...map].filter(([, urls]) => urls.length > 1)
}

const CONTENT_TYPES = [
  "article",
  "character",
  "work",
  "figure",
  "mythology",
  "mythology-works",
  "media-works",
]
const issues = {
  duplicateTitles: groupDup((p) => p.title),
  duplicateDescriptions: groupDup((p) => p.description),
  missingDescription: indexable.filter((p) => !p.description),
  longTitle: indexable.filter((p) => p.title.length > 60),
  shortDescription: indexable.filter(
    (p) => p.description && p.description.length < 50
  ),
  h1Problems: indexable.filter((p) => p.h1.length !== 1),
  canonicalMismatch: indexable.filter((p) => p.canonical !== `${SITE}${p.url}`),
  orphans: indexable.filter(
    (p) => CONTENT_TYPES.includes(p.type) && p.inLinks === 0
  ),
  thin: indexable.filter(
    (p) => CONTENT_TYPES.includes(p.type) && p.textLength < 1200
  ),
  noindexInSitemap: pages.filter((p) => p.noindex && p.inSitemap),
  indexableNotInSitemap: indexable.filter(
    (p) => !p.inSitemap && p.type !== "other"
  ),
  brokenLinks,
}

// --- 出力 ---------------------------------------------------------------------

const countBy = <T>(xs: T[], key: (x: T) => string) => {
  const m = new Map<string, number>()
  for (const x of xs) m.set(key(x), (m.get(key(x)) ?? 0) + 1)
  return [...m].sort((a, b) => b[1] - a[1])
}
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length ? s[Math.floor(s.length / 2)] : 0
}

const summaryLines = (): string[] => {
  const lines: string[] = []
  lines.push(
    `全ページ ${pages.length}（インデックス対象 ${indexable.length}・noindex ${pages.filter((p) => p.noindex).length}）`
  )
  lines.push("")
  lines.push(
    "| 種別 | ページ数 | index | 本文文字数（中央値） | 本文リンク数（中央値） | 被リンク0 |"
  )
  lines.push("| --- | ---: | ---: | ---: | ---: | ---: |")
  for (const [type, n] of countBy(pages, (p) => p.type)) {
    const ps = pages.filter((p) => p.type === type)
    const idx = ps.filter((p) => !p.noindex)
    lines.push(
      `| ${type} | ${n} | ${idx.length} | ${median(ps.map((p) => p.textLength))} | ${median(ps.map((p) => p.outLinks.length))} | ${idx.filter((p) => p.inLinks === 0).length} |`
    )
  }
  lines.push("")
  const list = (label: string, items: string[], max = 40) => {
    lines.push(`### ${label}（${items.length}）`)
    lines.push("")
    for (const item of items.slice(0, max)) lines.push(`- ${item}`)
    if (items.length > max) lines.push(`- ほか ${items.length - max} 件`)
    lines.push("")
  }
  list(
    "title の重複",
    issues.duplicateTitles.map(([t, urls]) => `${t} — ${urls.join(" ")}`)
  )
  list(
    "description の重複",
    issues.duplicateDescriptions.map(
      ([t, urls]) => `${t.slice(0, 40)}… — ${urls.join(" ")}`
    )
  )
  list(
    "description なし",
    issues.missingDescription.map((p) => p.url)
  )
  list(
    "description が短い（50字未満）",
    issues.shortDescription.map((p) => `${p.url}（${p.description.length}字）`)
  )
  list(
    "h1 が 1 つでない",
    issues.h1Problems.map((p) => `${p.url}（${p.h1.length}）`)
  )
  list(
    "canonical が自ページと異なる",
    issues.canonicalMismatch.map((p) => `${p.url} → ${p.canonical}`)
  )
  list(
    "本文から被リンクのないインデックス対象ページ（一覧ページからのリンクは除く）",
    issues.orphans.map((p) => `${p.url}（${p.type}）`),
    200
  )
  list(
    "本文が 1,200 字未満のインデックス対象ページ",
    issues.thin
      .sort((a, b) => a.textLength - b.textLength)
      .map((p) => `${p.url}（${p.type}・${p.textLength}字）`),
    200
  )
  list(
    "noindex なのにサイトマップに掲載",
    issues.noindexInSitemap.map((p) => p.url)
  )
  list(
    "インデックス対象なのにサイトマップにない",
    issues.indexableNotInSitemap.map((p) => p.url)
  )
  list(
    "内部リンク切れ",
    issues.brokenLinks.map((b) => `${b.from} → ${b.href}`)
  )
  return lines
}

const args = process.argv.slice(2)
const argValue = (flag: string) => {
  const i = args.indexOf(flag)
  return i >= 0 ? args[i + 1] : undefined
}

const csvPath = argValue("--csv")
if (csvPath) {
  const esc = (v: string | number | boolean) =>
    `"${String(v).replace(/"/g, '""')}"`
  const header = [
    "url",
    "type",
    "noindex",
    "in_sitemap",
    "title",
    "title_length",
    "description",
    "description_length",
    "h1",
    "h1_count",
    "jsonld_types",
    "text_length",
    "out_links",
    "in_links",
  ]
  const rows = [...pages]
    .sort((a, b) => a.type.localeCompare(b.type) || a.url.localeCompare(b.url))
    .map((p) =>
      [
        p.url,
        p.type,
        p.noindex,
        p.inSitemap,
        p.title,
        p.title.length,
        p.description,
        p.description.length,
        p.h1.join(" / "),
        p.h1.length,
        p.jsonLdTypes.join(" "),
        p.textLength,
        p.outLinks.length,
        p.inLinks,
      ]
        .map(esc)
        .join(",")
    )
  fs.writeFileSync(csvPath, [header.join(","), ...rows].join("\n") + "\n")
  console.log(`CSV を書き出しました: ${csvPath}`)
}

const mdPath = argValue("--md")
const lines = summaryLines()
if (mdPath) {
  fs.writeFileSync(
    mdPath,
    ["# サイト全体の SEO 棚卸し", "", ...lines].join("\n") + "\n"
  )
  console.log(`Markdown を書き出しました: ${mdPath}`)
} else if (!csvPath) {
  console.log(lines.join("\n"))
}
