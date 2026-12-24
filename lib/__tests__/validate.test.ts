import { describe, expect, it } from "vitest"
import { readContent } from "../content/load"
import {
  articleSchema,
  characterSchema,
  claimSchema,
  sourceSchema,
} from "../content/schema"
import { ContentData, validateContent } from "../content/validate"

const source = sourceSchema.parse({
  id: "theogony",
  title: "神統記",
  author: "ヘシオドス",
  type: "primary",
  publishedPeriod: "古代ギリシャ",
})

const baseArticle = (overrides: Record<string, unknown> = {}) =>
  articleSchema.parse({
    id: "medusa-origin",
    slug: "medusa-origin",
    title: "メデューサとは何者か？",
    description: "説明",
    category: "monsters",
    publishedAt: "2026-11-20",
    updatedAt: "2026-11-20",
    status: "published",
    sourceIds: ["theogony"],
    body: [
      { type: "heading", level: 2, text: "見出し" },
      { type: "paragraph", text: "本文", claimIds: ["claim-1"] },
    ],
    claims: [
      {
        id: "claim-1",
        text: "メデューサはゴルゴンの一人である。",
        classification: "fact",
        sourceIds: ["theogony"],
        sourceLocation: "276-286",
        verificationStatus: "verified",
      },
    ],
    ...overrides,
  })

const data = (overrides: Partial<ContentData> = {}): ContentData => ({
  articles: [baseArticle()],
  figures: [],
  mythologies: [],
  stories: [],
  works: [],
  characters: [],
  topics: [],
  weapons: [],
  categories: [
    {
      id: "monsters",
      slug: "monsters",
      name: "怪物",
      description: "d",
      order: 1,
    },
  ],
  sources: [source],
  images: [],
  home: { featuredArticleIds: [], popularArticleIds: [] },
  ...overrides,
})

const errors = (d: ContentData) =>
  validateContent(d)
    .filter((i) => i.level === "error")
    .map((i) => i.message)

describe("validateContent", () => {
  it("passes valid content", () => {
    expect(errors(data())).toEqual([])
  })

  it("detects missing related IDs", () => {
    const result = errors(
      data({ articles: [baseArticle({ figureIds: ["nobody"] })] })
    )
    expect(result.some((m) => m.includes("nobody"))).toBe(true)
  })

  it("detects a fact claim without sources", () => {
    const article = baseArticle({
      claims: [
        {
          id: "claim-1",
          text: "x",
          classification: "fact",
          sourceIds: [],
          verificationStatus: "verified",
        },
      ],
    })
    expect(
      errors(data({ articles: [article] })).some((m) =>
        m.includes("出典がありません")
      )
    ).toBe(true)
  })

  it("rejects unverified claims in published articles but allows them in drafts", () => {
    const claims = [
      {
        id: "claim-1",
        text: "x",
        classification: "fact",
        sourceIds: ["theogony"],
        sourceLocation: "1",
        verificationStatus: "unverified",
      },
    ]
    expect(
      errors(data({ articles: [baseArticle({ claims })] })).length
    ).toBeGreaterThan(0)
    expect(
      errors(data({ articles: [baseArticle({ claims, status: "draft" })] }))
    ).toEqual([])
  })

  it("detects body references to unknown claims", () => {
    const article = baseArticle({
      body: [
        { type: "heading", level: 2, text: "h" },
        { type: "paragraph", text: "p", claimIds: ["missing"] },
      ],
    })
    expect(
      errors(data({ articles: [article] })).some((m) => m.includes("missing"))
    ).toBe(true)
  })

  it("requires claim sources to be listed on the article", () => {
    const article = baseArticle({ sourceIds: [] })
    expect(
      errors(data({ articles: [article] })).some((m) =>
        m.includes("sourceIds に含まれていません")
      )
    ).toBe(true)
  })

  it("rejects reserved slugs and duplicate ids", () => {
    const a = baseArticle({ id: "page", slug: "page" })
    const result = errors(data({ articles: [a, a] }))
    expect(result.some((m) => m.includes("予約語"))).toBe(true)
    expect(result.some((m) => m.includes("重複"))).toBe(true)
  })
})

describe("validateContent: characters", () => {
  const work = {
    id: "w",
    slug: "w",
    title: "作品",
    type: "manga" as const,
    mediaTypes: [],
    author: "作者",
    description: "d",
    highlights: [],
    imageIds: [],
    mythologyIds: [],
    articleIds: [],
    sourceIds: [],
    body: [],
    claims: [],
  }
  const character = (overrides: Record<string, unknown> = {}) =>
    characterSchema.parse({
      id: "c",
      slug: "c",
      name: "キャラ",
      workId: "w",
      description: { text: "作中の設定", claimIds: ["c-work"] },
      motifs: [
        {
          aspect: "name",
          label: "メデューサ",
          inWork: { text: "作品では", claimIds: ["c-work"] },
          inMyth: { text: "原典では", claimIds: ["c-myth"] },
        },
      ],
      comparisonPoints: [
        {
          label: "名前",
          verdict: "common",
          inWork: { text: "作品では", claimIds: ["c-work"] },
          inMyth: { text: "原典では", claimIds: ["c-myth"] },
        },
      ],
      claims: [
        {
          id: "c-work",
          text: "w",
          classification: "creative",
          sourceIds: [],
          verificationStatus: "verified",
        },
        {
          id: "c-myth",
          text: "m",
          classification: "fact",
          sourceIds: ["theogony"],
          sourceLocation: "1",
          verificationStatus: "verified",
        },
      ],
      sourceIds: ["theogony"],
      ...overrides,
    })

  it("passes a valid character", () => {
    expect(errors(data({ works: [work], characters: [character()] }))).toEqual(
      []
    )
  })

  it("requires a sourced claim for the myth side of a motif", () => {
    const c = character({
      motifs: [
        {
          aspect: "name",
          label: "メデューサ",
          inWork: { text: "作品では", claimIds: ["c-work"] },
          inMyth: { text: "原典では", claimIds: ["c-work"] },
        },
      ],
    })
    expect(
      errors(data({ works: [work], characters: [c] })).some((m) =>
        m.includes("原典の説明")
      )
    ).toBe(true)
  })

  describe("weapons", () => {
    const weapon = {
      id: "harpe",
      name: "ハルペー",
      alternativeNames: [],
      figureIds: [],
      articleId: "medusa-origin",
      anchor: "harpe",
    }
    const article = baseArticle({
      body: [
        { type: "heading", level: 2, text: "鎌", anchor: "harpe" },
        { type: "paragraph", text: "本文", claimIds: ["claim-1"] },
      ],
    })
    const weaponErrors = (link: object, w = weapon) =>
      errors(
        data({
          articles: [article],
          works: [work],
          weapons: [w],
          characters: [character({ weapons: [link] })],
        })
      )
    const link = {
      weaponId: "harpe",
      relation: "wields",
      claimIds: ["c-work"],
    }

    it("武器・見出し・根拠がそろっていれば通る", () => {
      expect(weaponErrors(link)).toEqual([])
    })

    it("存在しない武器と、根拠のない紐づけを検出する", () => {
      expect(weaponErrors({ ...link, weaponId: "nothing" })).toHaveLength(1)
      expect(weaponErrors({ ...link, claimIds: [] })).toHaveLength(1)
    })

    it("記事にない見出しへの参照を検出する", () => {
      expect(weaponErrors(link, { ...weapon, anchor: "gone" })).toHaveLength(1)
    })
  })

  describe("comparisonPoints", () => {
    const inWork = { text: "作品では", claimIds: ["c-work"] }
    const inMyth = { text: "原典では", claimIds: ["c-myth"] }
    const pointErrors = (point: Record<string, unknown>) =>
      errors(
        data({
          works: [work],
          characters: [
            character({ comparisonPoints: [{ label: "最期", ...point }] }),
          ],
        })
      )

    it("requires at least one point", () => {
      expect(() => character({ comparisonPoints: [] })).toThrow()
      expect(() => character({ comparisonPoints: undefined })).toThrow()
    })

    it("accepts an original element without the myth side", () => {
      expect(pointErrors({ verdict: "original", inWork })).toEqual([])
    })

    it("rejects the myth side on an original element", () => {
      expect(
        pointErrors({ verdict: "original", inWork, inMyth }).some((m) =>
          m.includes("inMyth は書けません")
        )
      ).toBe(true)
    })

    it("requires the myth side for the other verdicts", () => {
      for (const verdict of ["common", "arranged", "different"])
        expect(
          pointErrors({ verdict, inWork }).some((m) =>
            m.includes("inMyth）が必要です")
          )
        ).toBe(true)
    })

    it("requires a sourced claim for the myth side", () => {
      expect(
        pointErrors({
          verdict: "different",
          inWork,
          inMyth: { text: "原典では", claimIds: ["c-work"] },
        }).some((m) => m.includes("出典付きの主張がありません"))
      ).toBe(true)
    })

    it("detects unknown claims", () => {
      expect(
        pointErrors({
          verdict: "original",
          inWork: { text: "作品では", claimIds: ["nothing"] },
        }).some((m) => m.includes("nothing"))
      ).toBe(true)
    })
  })

  it("detects unknown works and motif figures", () => {
    const c = character({
      workId: "missing",
      motifs: [
        {
          aspect: "name",
          figureId: "nobody",
          label: "x",
          inWork: { text: "作品では", claimIds: ["c-work"] },
        },
      ],
    })
    const result = errors(data({ works: [work], characters: [c] }))
    expect(result.some((m) => m.includes("missing"))).toBe(true)
    expect(result.some((m) => m.includes("nobody"))).toBe(true)
  })

  it("checks claims referenced from a character body", () => {
    const c = character({
      body: [{ type: "paragraph", text: "本文", claimIds: ["nothing"] }],
    })
    expect(
      errors(data({ works: [work], characters: [c] })).some((m) =>
        m.includes("nothing")
      )
    ).toBe(true)
  })

  it("checks work body claims and their sources", () => {
    const w = {
      ...work,
      body: [{ type: "paragraph" as const, text: "本文", claimIds: ["w-1"] }],
      claims: [
        {
          id: "w-1",
          text: "主張",
          classification: "fact" as const,
          sourceIds: [],
          verificationStatus: "verified" as const,
        },
      ],
    }
    expect(
      errors(data({ works: [w], characters: [character()] })).some((m) =>
        m.includes("出典がありません")
      )
    ).toBe(true)
    const missing = {
      ...work,
      body: [{ type: "paragraph" as const, text: "本文", claimIds: ["x"] }],
    }
    expect(
      errors(data({ works: [missing], characters: [character()] })).some((m) =>
        m.includes("存在しない claim")
      )
    ).toBe(true)
  })
})

describe("validateContent: sources and verification status", () => {
  const wikipedia = sourceSchema.parse({
    id: "wikipedia-x",
    title: "X（Wikipedia 日本語版）",
    author: "Wikipedia 執筆者",
    type: "web",
    publishedPeriod: "2026年閲覧",
  })
  const claim = (overrides: Record<string, unknown>) => ({
    id: "claim-1",
    text: "主張",
    classification: "fact",
    sourceIds: ["wikipedia-x"],
    sourceLocation: "概要",
    verificationStatus: "verified",
    ...overrides,
  })
  const withClaim = (overrides: Record<string, unknown>) =>
    data({
      sources: [source, wikipedia],
      articles: [
        baseArticle({
          sourceIds: ["theogony", "wikipedia-x"],
          claims: [claim(overrides)],
        }),
      ],
    })

  it("accepts the four verification statuses and rejects others", () => {
    for (const status of [
      "verified",
      "partially_verified",
      "unverified",
      "disputed",
    ])
      expect(
        claimSchema.safeParse(claim({ verificationStatus: status })).success
      ).toBe(true)
    expect(
      claimSchema.safeParse(claim({ verificationStatus: "checked" })).success
    ).toBe(false)
    expect(
      claimSchema.safeParse(claim({ classification: "rumor" })).success
    ).toBe(false)
  })

  it("rejects a fact verified only by Wikipedia", () => {
    expect(
      errors(withClaim({})).some((m) => m.includes("一般的な参考資料"))
    ).toBe(true)
    expect(
      errors(
        withClaim({
          verificationStatus: "partially_verified",
          note: "原資料未確認",
        })
      )
    ).toEqual([])
    expect(
      errors(withClaim({ sourceIds: ["theogony", "wikipedia-x"] }))
    ).toEqual([])
  })

  it("treats a web source marked as primary as reliable", () => {
    const official = { ...wikipedia, reliability: "primary" as const }
    expect(
      errors(
        data({
          sources: [source, official],
          articles: [
            baseArticle({
              sourceIds: ["theogony", "wikipedia-x"],
              claims: [claim({})],
            }),
          ],
        })
      )
    ).toEqual([])
  })

  it("warns about partially_verified claims without a note", () => {
    const issues = validateContent(
      withClaim({ verificationStatus: "partially_verified" })
    )
    expect(
      issues.some(
        (i) => i.level === "warning" && i.message.includes("partially_verified")
      )
    ).toBe(true)
  })

  it("detects duplicate source ids", () => {
    expect(
      errors(data({ sources: [source, source] })).some((m) =>
        m.includes("重複")
      )
    ).toBe(true)
  })
})

describe("validateContent: headings, links and empty text", () => {
  const body = (blocks: unknown[]) =>
    data({ articles: [baseArticle({ body: blocks })] })
  const p = { type: "paragraph", text: "本文", claimIds: ["claim-1"] }

  it("checks table blocks: cell counts, empty cells and links", () => {
    const h = { type: "heading", level: 2, text: "比較" }
    const table = (rows: string[][], head = ["作品", "原典"]) => ({
      type: "table",
      head,
      rows,
      claimIds: ["claim-1"],
    })
    expect(errors(body([h, table([["メデューサ", "神統記"]])]))).toEqual([])
    expect(
      errors(body([h, table([["メデューサ"]])])).some((m) =>
        m.includes("セル数")
      )
    ).toBe(true)
    expect(
      errors(body([h, table([["", "神統記"]])])).some((m) =>
        m.includes("先頭セルが空")
      )
    ).toBe(true)
    expect(
      errors(body([h, table([["[なし](/articles/none/)", "x"]])])).some((m) =>
        m.includes("/articles/none/")
      )
    ).toBe(true)
  })

  it("detects skipped heading levels and bodies starting below h2", () => {
    expect(
      errors(
        body([{ type: "heading", level: 3, text: "いきなり h3" }, p])
      ).some((m) => m.includes("h2 から始めて"))
    ).toBe(true)
    expect(
      errors(
        body([
          { type: "heading", level: 2, text: "h2" },
          p,
          { type: "heading", level: 4, text: "h4" },
          p,
        ])
      ).some((m) => m.includes("飛んでいます"))
    ).toBe(true)
    expect(
      errors(
        body([
          { type: "heading", level: 2, text: "h2" },
          p,
          { type: "heading", level: 3, text: "h3" },
          p,
          { type: "heading", level: 4, text: "h4" },
          p,
          { type: "heading", level: 2, text: "h2" },
          p,
        ])
      )
    ).toEqual([])
  })

  it("requires level 3 or deeper in work bodies", () => {
    const work = {
      id: "w",
      slug: "w",
      title: "作品",
      type: "manga" as const,
      mediaTypes: [],
      author: "作者",
      description: "d",
      highlights: [],
      imageIds: [],
      mythologyIds: [],
      articleIds: [],
      sourceIds: [],
      body: [
        { type: "heading" as const, level: 2 as const, text: "大見出し" },
        { type: "paragraph" as const, text: "本文", claimIds: [] },
      ],
      claims: [],
    }
    expect(
      errors(data({ works: [work] })).some((m) => m.includes("level: 3 以上"))
    ).toBe(true)
  })

  it("detects broken internal links and links to drafts", () => {
    const draft = baseArticle({
      id: "draft",
      slug: "draft",
      status: "draft",
      claims: [],
      body: [],
    })
    const linking = (href: string) =>
      baseArticle({
        body: [
          { type: "heading", level: 2, text: "h", anchor: "basics" },
          { ...p, text: `[リンク](${href})` },
        ],
      })
    const result = (href: string) =>
      errors(data({ articles: [linking(href), draft] }))
    expect(
      result("/figures/nobody/").some((m) => m.includes("存在しません"))
    ).toBe(true)
    expect(result("/articles/draft/").some((m) => m.includes("下書き"))).toBe(
      true
    )
    expect(
      result("/articles/medusa-origin/#missing").some((m) =>
        m.includes("アンカー")
      )
    ).toBe(true)
    expect(result("/articles/medusa-origin/#basics")).toEqual([])
    expect(result("/about/")).toEqual([])
  })

  it("detects whitespace-only text", () => {
    expect(
      errors(
        body([
          { type: "heading", level: 2, text: "h" },
          { ...p, text: "  " },
        ])
      ).some((m) => m.includes("空のテキスト"))
    ).toBe(true)
    expect(
      errors(data({ articles: [baseArticle({ title: " " })] })).some((m) =>
        m.includes("title が空")
      )
    ).toBe(true)
  })
})

describe("SEO の重複と孤立記事", () => {
  const second = (overrides: Record<string, unknown> = {}) =>
    baseArticle({
      id: "medusa-myth",
      slug: "medusa-myth",
      claims: [
        {
          id: "claim-2",
          text: "メデューサはゴルゴンの一人である。",
          classification: "fact",
          sourceIds: ["theogony"],
          sourceLocation: "276-286",
          verificationStatus: "verified",
        },
      ],
      body: [
        { type: "heading", level: 2, text: "見出し" },
        { type: "paragraph", text: "本文", claimIds: ["claim-2"] },
      ],
      ...overrides,
    })

  it("公開記事の title・description の重複を警告する", () => {
    const issues = validateContent(
      data({ articles: [baseArticle(), second()] })
    )
    const messages = issues
      .filter((i) => i.level === "warning")
      .map((i) => i.message)
    expect(messages.some((m) => m.startsWith("title が"))).toBe(true)
    expect(messages.some((m) => m.startsWith("description が"))).toBe(true)
  })

  it("本文から内部リンクされていない公開記事を info で知らせる", () => {
    const linked = second({
      title: "別の記事",
      description: "別の説明",
      body: [
        { type: "heading", level: 2, text: "見出し" },
        {
          type: "paragraph",
          text: "[メデューサ](/articles/medusa-origin/)",
          claimIds: ["claim-2"],
        },
      ],
    })
    const infos = validateContent(data({ articles: [baseArticle(), linked] }))
      .filter((i) => i.level === "info")
      .map((i) => `${i.file}:${i.message}`)
    expect(infos.some((m) => m.includes("孤立記事"))).toBe(true)
    expect(infos).toHaveLength(1)
  })
})

describe("repository content", () => {
  it("the content directory passes validation", () => {
    const { data: content, issues } = readContent()
    const all = [...issues, ...validateContent(content)]
    expect(all.filter((i) => i.level === "error")).toEqual([])
  })
})

describe("セリフ（kind: line）", () => {
  const evidence = { text: "本文", claimIds: ["c"] }
  const entry = (overrides: Record<string, unknown> = {}) =>
    characterSchema.parse({
      id: "speaker",
      slug: "speaker",
      name: "話し手",
      workId: "w",
      description: evidence,
      motifs: [{ aspect: "line", label: "元ネタ", inWork: evidence }],
      comparisonPoints: [
        { label: "観点", verdict: "original", inWork: evidence },
      ],
      claims: [
        {
          id: "c",
          text: "作品の設定",
          classification: "creative",
          sourceIds: ["theogony"],
          verificationStatus: "partially_verified",
          note: "未照合",
        },
      ],
      sourceIds: ["theogony"],
      ...overrides,
    })
  const line = (overrides: Record<string, unknown> = {}) =>
    entry({
      id: "line",
      slug: "line",
      kind: "line",
      speakerId: "speaker",
      workLocation: "第1話",
      ...overrides,
    })
  const lineErrors = (...characters: ReturnType<typeof entry>[]) =>
    errors(data({ characters })).filter((m) =>
      /^(speakerId|workLocation|verbatim)/.test(m)
    )

  it("話し手と該当箇所があれば通る", () => {
    expect(lineErrors(entry(), line())).toEqual([])
  })

  it("話し手・該当箇所の欠落を検出する", () => {
    expect(
      lineErrors(line({ speakerId: undefined, workLocation: undefined }))
    ).toHaveLength(2)
  })

  it("別の作品の話し手を検出する", () => {
    expect(lineErrors(entry({ workId: "other" }), line())).toHaveLength(1)
  })

  it("未確認のセリフを原文どおりの引用にできない", () => {
    expect(lineErrors(entry(), line({ verbatim: true }))).toHaveLength(1)
  })
})
