/**
 * 運営者が提供する検索需要データ（CSV）を読み、既存ページと機械的に照合するための関数群。
 * scripts/seo-demand.ts から使う。照合結果はあくまで「候補」で、
 * 検索意図を満たしているかどうかの最終判断は人が行う。
 *
 * 方針：データにない値（検索ボリューム・難易度など）を推測して補わない。
 * 値が読めない・矛盾している場合は、そのまま「要確認」として報告する。
 */

/** RFC 4180 形式の CSV を行の配列に変換する（引用符・改行・"" のエスケープに対応） */
export const parseCsv = (text: string): string[][] => {
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let quoted = false
  const src = text.replace(/^\uFEFF/, "")
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += ch
      continue
    }
    if (ch === '"') quoted = true
    else if (ch === ",") {
      row.push(field)
      field = ""
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++
      row.push(field)
      rows.push(row)
      row = []
      field = ""
    } else field += ch
  }
  if (field !== "" || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((v) => v.trim() !== ""))
}

/** 検索需要データの列。見出しの表記ゆれを吸収する */
export const demandColumns = {
  keyword: ["対象キーワード", "キーワード", "keyword", "query", "クエリ"],
  volume: ["月間検索ボリューム", "検索ボリューム", "volume", "search volume"],
  difficulty: [
    "キーワード難易度・競合性",
    "キーワード難易度",
    "難易度",
    "競合性",
    "difficulty",
    "kd",
  ],
  intent: ["検索意図", "intent"],
  related: ["関連キーワード", "related", "related keywords"],
  url: ["対象URL", "url", "対象ページ"],
  priority: ["優先度", "priority"],
  memo: ["調査メモ", "メモ", "memo", "notes", "note"],
} as const
export type DemandColumn = keyof typeof demandColumns

const normHeader = (s: string) =>
  s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ")

export type DemandRow = {
  /** CSV の行番号（見出しを 1 行目とする） */
  line: number
  keyword: string
  /** 数値として読めた場合だけ入る。読めない値は issues に記録する */
  volume?: number
  /** 提供された文字列のまま（尺度が不明なため数値化しない） */
  difficulty?: string
  intent?: string
  related: string[]
  url?: string
  priority?: string
  memo?: string
  /** 対応する列がない見出しの値 */
  extra: Record<string, string>
}

export type DemandIssue = { line?: number; message: string }

/** 検索需要データを読み、行と要確認事項を返す */
export const readDemand = (
  text: string
): { rows: DemandRow[]; issues: DemandIssue[]; unknownColumns: string[] } => {
  const [header, ...body] = parseCsv(text)
  const issues: DemandIssue[] = []
  if (!header)
    return {
      rows: [],
      issues: [{ message: "CSV が空です" }],
      unknownColumns: [],
    }
  const index: Partial<Record<DemandColumn, number>> = {}
  const unknownColumns: string[] = []
  header.forEach((h, i) => {
    const col = (Object.keys(demandColumns) as DemandColumn[]).find((c) =>
      (demandColumns[c] as readonly string[]).some(
        (alias) => normHeader(alias) === normHeader(h)
      )
    )
    if (!col) unknownColumns.push(h)
    else if (index[col] !== undefined)
      issues.push({
        message: `列「${h}」が「${header[index[col]!]}」と同じ項目として重複しています`,
      })
    else index[col] = i
  })
  if (index.keyword === undefined) {
    issues.push({ message: "キーワードの列が見つかりません" })
    return { rows: [], issues, unknownColumns }
  }
  const get = (r: string[], c: DemandColumn) => {
    const i = index[c]
    const v = i === undefined ? undefined : r[i]?.trim()
    return v ? v : undefined
  }
  const rows: DemandRow[] = []
  body.forEach((r, i) => {
    const line = i + 2
    const keyword = get(r, "keyword")
    if (!keyword) {
      issues.push({ line, message: "キーワードが空です" })
      return
    }
    const rawVolume = get(r, "volume")
    let volume: number | undefined
    if (rawVolume !== undefined) {
      const n = Number(rawVolume.normalize("NFKC").replace(/,/g, ""))
      if (Number.isFinite(n) && n >= 0) volume = n
      else
        issues.push({
          line,
          message: `検索ボリューム「${rawVolume}」を数値として読めません（推測で補わず、空として扱います）`,
        })
    }
    const extra: Record<string, string> = {}
    header.forEach((h, j) => {
      if (unknownColumns.includes(h) && r[j]?.trim()) extra[h] = r[j].trim()
    })
    rows.push({
      line,
      keyword,
      volume,
      difficulty: get(r, "difficulty"),
      intent: get(r, "intent"),
      related: (get(r, "related") ?? "")
        .split(/[、,，;；\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
      url: get(r, "url"),
      priority: get(r, "priority"),
      memo: get(r, "memo"),
      extra,
    })
  })
  // 同じキーワードの重複・矛盾
  const byKeyword = new Map<string, DemandRow[]>()
  for (const row of rows) {
    const k = normalizeKeyword(row.keyword)
    byKeyword.set(k, [...(byKeyword.get(k) ?? []), row])
  }
  for (const dup of byKeyword.values()) {
    if (dup.length < 2) continue
    const lines = dup.map((d) => d.line).join("・")
    const differs = (f: (d: DemandRow) => unknown) =>
      new Set(dup.map((d) => String(f(d) ?? ""))).size > 1
    const fields = [
      differs((d) => d.volume) && "検索ボリューム",
      differs((d) => d.difficulty) && "難易度",
      differs((d) => d.intent) && "検索意図",
      differs((d) => d.url && normalizeUrl(d.url)) && "対象URL",
      differs((d) => d.priority) && "優先度",
    ].filter(Boolean)
    issues.push({
      line: dup[0].line,
      message: `キーワード「${dup[0].keyword}」が ${lines} 行目で重複しています${
        fields.length ? `（${fields.join("・")}が食い違っています）` : ""
      }`,
    })
  }
  return { rows, issues, unknownColumns }
}

/** 照合用にキーワード・名前を正規化する（全角半角・大文字小文字・空白・括弧の違いを無視） */
export const normalizeKeyword = (s: string): string =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[『』「」【】（）()［］[\]〔〕・･\s\u3000]/g, "")

/** 対象 URL をサイト内パス（末尾スラッシュ付き）に揃える */
export const normalizeUrl = (url: string): string => {
  let p = url.trim().replace(/^https?:\/\/[^/]+/, "")
  p = p.split("#")[0].split("?")[0]
  try {
    p = decodeURI(p)
  } catch {
    // そのまま使う
  }
  if (!p.startsWith("/")) p = `/${p}`
  return p.endsWith("/") ? p : `${p}/`
}

export type MatchTarget = {
  url: string
  /** ページ種別（同じ名前で一致したときの並び順に使う） */
  type?: string
  /**
   * キャラクターの作品名など、名前と一緒に検索されて初めてそのページを指す語。
   * 指定があり、キーワードにどれも含まれなければ、同名の別の対象（神話の人物など）を
   * 探している可能性が高いとみなし、候補の後ろに回して競合にも数えない
   */
  context?: string[]
  /** ページが扱う対象の名前（作品名・人物名・別名など） */
  names: string[]
  /** title・h1 など、検索意図との一致を見るテキスト */
  heading: string
  /** 本文のテキスト（ビルド出力がない場合は空） */
  text: string
}

export type Match = {
  url: string
  /** キーワードに含まれていた、そのページの名前（最長のもの） */
  matchedName: string
  /** キーワードから名前を除いた残りの語のうち、title・h1 に含まれるもの */
  inHeading: string[]
  /** 残りの語のうち、本文にだけ含まれるもの */
  inTextOnly: string[]
  /** 残りの語のうち、ページのどこにも含まれないもの */
  missing: string[]
  /** context の指定があるとき、キーワードにそれが含まれたか */
  contextMatched?: boolean
}

/** 同じ名前で一致したときの並び順（元ネタの人物・神話を作品のキャラクターより先に） */
const typeOrder = [
  "figure",
  "article",
  "mythology",
  "topic",
  "work",
  "character",
]
const typeRank = (t?: string) => {
  const i = typeOrder.indexOf(t ?? "")
  return i < 0 ? typeOrder.length : i
}

/** キーワードに context の語が含まれるか（「Fate」で「Fate/Apocrypha」も可とする） */
const contextIn = (keyword: string, context: string[]): boolean => {
  const k = normalizeKeyword(keyword)
  const terms = keyword
    .normalize("NFKC")
    .split(/[\s\u3000]+/)
    .map(normalizeKeyword)
    .filter((t) => t.length >= 3)
  return context.some((c) => {
    const n = normalizeKeyword(c)
    return n.length >= 2 && (k.includes(n) || terms.some((t) => n.includes(t)))
  })
}

/** キーワードを空白で区切った語（名前の部分を除く） */
const restTerms = (keyword: string, name: string): string[] =>
  keyword
    .normalize("NFKC")
    .split(/[\s\u3000]+/)
    .map((t) => normalizeKeyword(t))
    .filter((t) => t && !normalizeKeyword(name).includes(t))
    .map((t) => t.replace(normalizeKeyword(name), ""))
    .filter(Boolean)

/**
 * キーワードに名前が含まれるページを候補として返す（一致した名前が長い順）。
 * 1 文字の名前は誤一致が多いため使わない。
 */
export const matchKeyword = (
  keyword: string,
  targets: MatchTarget[]
): Match[] => {
  const k = normalizeKeyword(keyword)
  const matches: (Match & { type?: string })[] = []
  for (const t of targets) {
    const name = t.names
      .filter(
        (n) =>
          normalizeKeyword(n).length >= 2 && k.includes(normalizeKeyword(n))
      )
      .sort(
        (a, b) => normalizeKeyword(b).length - normalizeKeyword(a).length
      )[0]
    if (!name) continue
    const heading = normalizeKeyword(t.heading)
    const text = normalizeKeyword(t.text)
    const terms = restTerms(keyword, name)
    matches.push({
      url: t.url,
      matchedName: name,
      inHeading: terms.filter((x) => heading.includes(x)),
      inTextOnly: terms.filter((x) => !heading.includes(x) && text.includes(x)),
      missing: terms.filter((x) => !heading.includes(x) && !text.includes(x)),
      contextMatched: t.context?.length
        ? contextIn(keyword, t.context)
        : undefined,
      type: t.type,
    })
  }
  return matches
    .sort(
      (a, b) =>
        Number(a.contextMatched === false) -
          Number(b.contextMatched === false) ||
        normalizeKeyword(b.matchedName).length -
          normalizeKeyword(a.matchedName).length ||
        b.inHeading.length - a.inHeading.length ||
        a.missing.length - b.missing.length ||
        typeRank(a.type) - typeRank(b.type)
    )
    .map(({ type: _type, ...m }) => m)
}

/** 第 3-2 節の分類（機械的な候補。最終判断は人が行う） */
export const matchStatuses = {
  none: "対応するページが存在しない（候補なし）",
  weak: "対応するページはあるが、検索意図を満たしていない可能性",
  competing: "複数ページが同じ検索意図で競合している可能性",
  ok: "適切なページが存在する（候補）",
  quality: "対応するページはあるが、正確性・出典に課題",
} as const
export type MatchStatus = keyof typeof matchStatuses
