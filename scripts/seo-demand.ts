/**
 * 既存ページの棚卸しと、運営者が提供する検索需要データとの照合
 *   pnpm seo:demand --inventory pages.csv                 コンテンツページの棚卸しを CSV に書き出す
 *   pnpm seo:demand --demand data.csv                     検索需要データを既存ページと照合して表示
 *   pnpm seo:demand --demand data.csv --md report.md      照合結果を Markdown に書き出す
 *   pnpm seo:demand --demand data.csv --tracking t.csv    効果測定用の記録表（GSC の値は空欄）を書き出す
 *
 * 先に pnpm build を実行しておくと、title・h1・本文・内部リンクの情報も使う
 * （out/ がなければコンテンツの JSON だけで照合する）。
 *
 * このスクリプトはキーワードを追加・推測しない。データにない検索ボリュームや難易度を補わず、
 * 照合結果は「候補」として出す。検索意図を満たしているかの最終判断は人が行う。
 * 入力の書式は docs/search-demand/README.md を参照。
 */
import fs from "node:fs"
import { readContent } from "../lib/content/load"
import type { Claim } from "../lib/content/schema"
import { paths } from "../lib/site"
import {
  matchKeyword,
  matchStatuses,
  normalizeKeyword,
  normalizeUrl,
  readDemand,
  type MatchStatus,
  type MatchTarget,
} from "../lib/seoDemand"
import { readBuiltPages } from "./lib/built-pages"

const args = process.argv.slice(2)
const argValue = (flag: string) => {
  const i = args.indexOf(flag)
  return i >= 0 ? args[i + 1] : undefined
}

const { data } = readContent()
const built = readBuiltPages()
const builtByUrl = new Map((built ?? []).map((p) => [p.url, p]))
if (!built)
  console.warn(
    "out/ がないため、title・本文・内部リンクを使わずに照合します（pnpm build 後の実行を推奨）"
  )

// --- コンテンツページの一覧 -------------------------------------------------------

const WIKIPEDIA_NOTE = /wikipedia|ウィキペディア/i
type ContentPage = {
  url: string
  type: string
  label: string
  names: string[]
  context?: string[]
  claims: Claim[]
  sourceCount: number
}
const figureName = new Map(data.figures.map((f) => [f.id, f.name]))
const workById = new Map(data.works.map((w) => [w.id, w]))
const contentPages: ContentPage[] = [
  ...data.works.map((w) => ({
    url: paths.work(w.slug),
    type: "work",
    label: `『${w.title}』`,
    names: [w.title, w.reading ?? ""],
    claims: w.claims,
    sourceCount: w.sourceIds.length,
  })),
  ...data.characters.map((c) => ({
    url: paths.character(c.slug),
    type: "character",
    label: c.name,
    names: [c.name, c.reading ?? "", ...c.alternativeNames],
    context: [
      workById.get(c.workId)?.title ?? "",
      workById.get(c.workId)?.reading ?? "",
    ].filter(Boolean),
    claims: c.claims,
    sourceCount: c.sourceIds.length,
  })),
  ...data.figures.map((f) => ({
    url: paths.figure(f.slug),
    type: "figure",
    label: f.name,
    names: [
      f.name,
      f.reading,
      f.originalName ?? "",
      f.romanized ?? "",
      ...f.alternativeNames,
    ],
    claims: f.claims,
    sourceCount: f.sourceIds.length,
  })),
  ...data.articles
    .filter((a) => a.status === "published")
    .map((a) => ({
      url: paths.article(a.slug),
      type: "article",
      label: a.title,
      // 記事は、主な対象の人物（figureIds の先頭）の名前が title にあれば、その人物も扱う対象とみなす
      // （人物ページとの競合を見るため。title に出てくるだけの脇役の人物は含めない）
      names: [
        a.title,
        a.shortTitle ?? "",
        ...a.figureIds
          .slice(0, 1)
          .map((id) => figureName.get(id) ?? "")
          .filter((n) => n && a.title.includes(n)),
      ],
      claims: a.claims,
      sourceCount: a.sourceIds.length,
    })),
  ...data.mythologies.map((m) => ({
    url: paths.mythology(m.slug),
    type: "mythology",
    label: m.name,
    names: [m.name, m.reading ?? ""],
    claims: [],
    sourceCount: m.sourceIds.length,
  })),
  ...data.topics.map((t) => ({
    url: paths.topic(t.slug),
    type: "topic",
    label: t.name,
    names: [t.name],
    claims: [],
    sourceCount: 0,
  })),
]
for (const p of contentPages) p.names = [...new Set(p.names.filter(Boolean))]
const pageByUrl = new Map(contentPages.map((p) => [p.url, p]))

const claimStats = (claims: Claim[]) => {
  const by = (s: Claim["verificationStatus"]) =>
    claims.filter((c) => c.verificationStatus === s).length
  return {
    total: claims.length,
    verified: by("verified"),
    partial: by("partially_verified"),
    unverified: by("unverified"),
    disputed: by("disputed"),
    wikipediaVerified: claims.filter(
      (c) =>
        c.verificationStatus === "verified" &&
        c.note !== undefined &&
        WIKIPEDIA_NOTE.test(c.note)
    ).length,
  }
}

const esc = (v: string | number | boolean | undefined) =>
  `"${String(v ?? "").replace(/"/g, '""')}"`
const writeCsv = (file: string, header: string[], rows: unknown[][]) => {
  fs.writeFileSync(
    file,
    [
      header.join(","),
      ...rows.map((r) => r.map((v) => esc(v as string)).join(",")),
    ].join("\n") + "\n"
  )
  console.log(`CSV を書き出しました: ${file}`)
}

// --- 棚卸し -----------------------------------------------------------------------

const inventoryPath = argValue("--inventory")
if (inventoryPath) {
  writeCsv(
    inventoryPath,
    [
      "url",
      "type",
      "label",
      "noindex",
      "title",
      "description",
      "text_length",
      "out_links",
      "in_links",
      "sources",
      "claims",
      "verified",
      "partially_verified",
      "unverified",
      "disputed",
      "verified_via_wikipedia_note",
    ],
    contentPages.map((p) => {
      const b = builtByUrl.get(p.url)
      const s = claimStats(p.claims)
      return [
        p.url,
        p.type,
        p.label,
        b?.noindex ?? "",
        b?.title ?? "",
        b?.description ?? "",
        b?.textLength ?? "",
        b?.outLinks.length ?? "",
        b?.inLinks ?? "",
        p.sourceCount,
        s.total,
        s.verified,
        s.partial,
        s.unverified,
        s.disputed,
        s.wikipediaVerified,
      ]
    })
  )
}

// --- 検索需要データとの照合 -------------------------------------------------------------

const demandPath = argValue("--demand")
if (!demandPath) {
  if (!inventoryPath)
    console.log(
      "検索需要データが指定されていません（--demand data.csv）。キーワードの推測・追加は行いません。"
    )
  process.exit(0)
}

const { rows, issues, unknownColumns } = readDemand(
  fs.readFileSync(demandPath, "utf8")
)
const targets: MatchTarget[] = contentPages
  .filter((p) => !builtByUrl.get(p.url)?.noindex)
  .map((p) => {
    const b = builtByUrl.get(p.url)
    return {
      url: p.url,
      type: p.type,
      context: p.context,
      names: p.names,
      heading: b ? `${b.title} ${b.h1.join(" ")}` : p.label,
      text: b?.text ?? "",
    }
  })

type Result = {
  row: (typeof rows)[number]
  target?: string
  candidates: ReturnType<typeof matchKeyword>
  statuses: MatchStatus[]
  notes: string[]
  missingRelated: string[]
}

const results: Result[] = rows.map((row) => {
  const candidates = matchKeyword(row.keyword, targets)
  const notes: string[] = []
  const statuses: MatchStatus[] = []
  let target: string | undefined
  if (row.url) {
    target = normalizeUrl(row.url)
    if (!pageByUrl.has(target) && !builtByUrl.has(target)) {
      notes.push(`指定の対象URL ${target} がサイトにありません`)
      issues.push({
        line: row.line,
        message: `対象URL ${target} が存在しません`,
      })
    } else if (builtByUrl.get(target)?.noindex)
      notes.push(`指定の対象URL ${target} は noindex です`)
    else if (!candidates.some((c) => c.url === target))
      notes.push("指定の対象URLのページ名がキーワードに含まれていません")
  }
  const targetExists = target
    ? pageByUrl.has(target) || builtByUrl.has(target)
    : false
  if (!targetExists && (target || candidates.length === 0))
    statuses.push("none")
  // 同じ長さの名前で一致したページが複数あれば競合の候補
  const top = candidates[0]
  const strong = top
    ? candidates.filter(
        (c) =>
          c.contextMatched !== false &&
          normalizeKeyword(c.matchedName).length ===
            normalizeKeyword(top.matchedName).length
      )
    : []
  if (strong.length > 1) statuses.push("competing")
  const focus = target && targetExists ? target : target ? undefined : top?.url
  const focusMatch = candidates.find((c) => c.url === focus)
  if (
    focusMatch &&
    (focusMatch.missing.length > 0 || focusMatch.inTextOnly.length > 0)
  )
    statuses.push("weak")
  const page = focus ? pageByUrl.get(focus) : undefined
  if (page) {
    const s = claimStats(page.claims)
    if (s.unverified + s.disputed + s.wikipediaVerified > 0) {
      statuses.push("quality")
      notes.push(
        `未検証 ${s.unverified}・異説あり ${s.disputed}・Wikipedia 経由の確認済み ${s.wikipediaVerified}（claim ${s.total} 件中）`
      )
    }
  }
  // 指定URLのページ名がキーワードに含まれない場合も、検索意図とのずれを疑う
  if (focus && !focusMatch && !statuses.includes("weak")) statuses.push("weak")
  if (focus && statuses.length === 0) statuses.push("ok")
  const text = normalizeKeyword(
    focus ? (builtByUrl.get(focus)?.text ?? "") : ""
  )
  const missingRelated =
    focus && text
      ? row.related.filter((r) => !text.includes(normalizeKeyword(r)))
      : []
  return { row, target: focus, candidates, statuses, notes, missingRelated }
})

const lines: string[] = []
const out = (s = "") => lines.push(s)
out("# 検索需要データと既存ページの照合（自動集計）")
out()
out(
  `入力：${demandPath}（${rows.length} 件）${built ? "" : "／out/ なし（title・本文を使わない照合）"}`
)
out()
out(
  "照合はキーワードに含まれるページ名（作品名・人物名・別名など）による機械的なもので、結果は候補です。検索意図を満たしているかは人が判断してください。"
)
out()
out("## 入力データの要確認事項")
out()
if (unknownColumns.length)
  out(
    `- 対応する項目が分からない列（値はそのまま保持）：${unknownColumns.join("、")}`
  )
for (const i of issues) out(`- ${i.line ? `${i.line} 行目：` : ""}${i.message}`)
if (!unknownColumns.length && !issues.length) out("- なし")
out()
out("## 分類ごとの件数")
out()
for (const s of Object.keys(matchStatuses) as MatchStatus[])
  out(
    `- ${matchStatuses[s]}：${results.filter((r) => r.statuses.includes(s)).length}`
  )
out()
out("## キーワードごとの照合結果")
out()
for (const r of results) {
  const meta = [
    r.row.volume !== undefined && `検索ボリューム ${r.row.volume}`,
    r.row.difficulty && `難易度 ${r.row.difficulty}`,
    r.row.priority && `優先度 ${r.row.priority}`,
  ].filter(Boolean)
  out(`### ${r.row.keyword}${meta.length ? `（${meta.join("・")}）` : ""}`)
  out()
  if (r.row.intent) out(`- 検索意図（提供データ）：${r.row.intent}`)
  out(`- 分類：${r.statuses.map((s) => matchStatuses[s]).join("／")}`)
  out(
    `- 対象：${r.target ?? "（なし）"}${r.row.url ? "（指定）" : r.target ? "（候補の先頭）" : ""}`
  )
  for (const c of r.candidates.slice(0, 5))
    out(
      `  - 候補 ${c.url}：「${c.matchedName}」で一致${
        c.contextMatched === false ? "（作品名がキーワードにない）" : ""
      }${
        c.missing.length ? `／ページにない語：${c.missing.join("・")}` : ""
      }${c.inTextOnly.length ? `／本文にだけある語：${c.inTextOnly.join("・")}` : ""}`
    )
  if (r.candidates.length > 5) out(`  - ほか ${r.candidates.length - 5} 件`)
  if (r.missingRelated.length)
    out(
      `- 対象ページの本文にない関連キーワード：${r.missingRelated.join("・")}`
    )
  for (const n of r.notes) out(`- ${n}`)
  if (r.row.memo) out(`- 調査メモ（提供データ）：${r.row.memo}`)
  out()
}

const mdPath = argValue("--md")
if (mdPath) {
  fs.writeFileSync(mdPath, lines.join("\n") + "\n")
  console.log(`Markdown を書き出しました: ${mdPath}`)
} else console.log(lines.join("\n"))

const trackingPath = argValue("--tracking")
if (trackingPath) {
  const today = new Date().toISOString().slice(0, 10)
  writeCsv(
    trackingPath,
    [
      "recorded_on",
      "keyword",
      "url",
      "change_summary",
      "changed_on",
      "baseline_period",
      "baseline_impressions",
      "baseline_clicks",
      "baseline_ctr",
      "baseline_position",
      "after_period",
      "after_impressions",
      "after_clicks",
      "after_ctr",
      "after_position",
    ],
    results.map((r) => [
      today,
      r.row.keyword,
      r.target ?? "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
    ])
  )
}
