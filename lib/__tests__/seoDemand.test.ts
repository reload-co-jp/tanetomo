import { describe, expect, it } from "vitest"
import {
  matchKeyword,
  normalizeKeyword,
  normalizeUrl,
  parseCsv,
  readDemand,
  type MatchTarget,
} from "@/lib/seoDemand"

describe("parseCsv", () => {
  it("引用符・カンマ・改行・エスケープを扱う", () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi""\nnext"\n\n')).toEqual([
      ["a", "b"],
      ["x, y", 'say "hi"\nnext'],
    ])
  })
  it("BOM を取り除く", () => {
    expect(
      parseCsv(`${String.fromCharCode(0xfeff)}キーワード\nゼウス`)[0]
    ).toEqual(["キーワード"])
  })
})

describe("readDemand", () => {
  it("日本語の見出しを読み、関連キーワードを分割する", () => {
    const { rows, issues, unknownColumns } = readDemand(
      "対象キーワード,月間検索ボリューム,検索意図,関連キーワード,対象URL,優先度,独自列\n" +
        'ゼウス 元ネタ,"1,200",元ネタを知りたい,オリュンポス、ヘラ,/figures/zeus,A,x\n'
    )
    expect(issues).toEqual([])
    expect(unknownColumns).toEqual(["独自列"])
    expect(rows[0]).toMatchObject({
      line: 2,
      keyword: "ゼウス 元ネタ",
      volume: 1200,
      intent: "元ネタを知りたい",
      related: ["オリュンポス", "ヘラ"],
      url: "/figures/zeus",
      priority: "A",
      extra: { 独自列: "x" },
    })
  })
  it("数値として読めない検索ボリュームは推測で補わず、要確認にする", () => {
    const { rows, issues } = readDemand("keyword,volume\nゼウス,1k〜10k\n")
    expect(rows[0].volume).toBeUndefined()
    expect(issues[0].message).toContain("1k〜10k")
  })
  it("空欄の検索ボリュームは要確認にしない", () => {
    const { rows, issues } = readDemand("keyword,volume\nゼウス,\n")
    expect(rows[0].volume).toBeUndefined()
    expect(issues).toEqual([])
  })
  it("キーワードの重複と、食い違う項目を報告する", () => {
    const { issues } = readDemand(
      "keyword,url\nゼウス 元ネタ,/figures/zeus/\nゼウス　元ネタ,/articles/zeus/\n"
    )
    expect(issues).toHaveLength(1)
    expect(issues[0].message).toContain("2・3 行目")
    expect(issues[0].message).toContain("対象URL")
  })
  it("キーワード列がなければ読まない", () => {
    const { rows, issues } = readDemand("volume\n100\n")
    expect(rows).toEqual([])
    expect(issues[0].message).toContain("キーワードの列")
  })
})

describe("normalize", () => {
  it("全角半角・括弧・空白の違いを無視する", () => {
    expect(normalizeKeyword("『Fate／ｓｔａｙ night』 元ネタ")).toBe(
      "fate/staynight元ネタ"
    )
  })
  it("対象URLをサイト内パスに揃える", () => {
    expect(normalizeUrl("https://tanetomo.reload.co.jp/figures/zeus")).toBe(
      "/figures/zeus/"
    )
    expect(normalizeUrl("works/fate-stay-night/?a=1#x")).toBe(
      "/works/fate-stay-night/"
    )
  })
})

describe("matchKeyword", () => {
  const targets: MatchTarget[] = [
    {
      url: "/figures/zeus/",
      names: ["ゼウス", "Zeus"],
      heading: "ゼウスとは？",
      text: "ギリシャ神話の主神。子供はアテナなど。",
    },
    {
      url: "/articles/zeus/",
      names: ["ゼウスとは", "ゼウス"],
      heading: "ゼウスの元ネタ",
      text: "",
    },
    { url: "/figures/ra/", names: ["ラ"], heading: "ラー", text: "" },
  ]
  it("名前を含むページを候補にし、残りの語の有無を返す", () => {
    const [a, b] = matchKeyword("ゼウス 子供", targets)
    expect(a.url).toBe("/figures/zeus/")
    expect(a.inTextOnly).toEqual(["子供"])
    expect(b.url).toBe("/articles/zeus/")
    expect(b.missing).toEqual(["子供"])
  })
  it("title・h1 に語がそろうページを先に並べる", () => {
    expect(matchKeyword("ゼウス元ネタ", targets)[0].url).toBe("/articles/zeus/")
  })
  it("1 文字の名前では一致させない", () => {
    expect(matchKeyword("ラーメン", targets)).toEqual([])
  })
  it("作品名がキーワードにないキャラクターは後ろに回す", () => {
    const withChar: MatchTarget[] = [
      {
        url: "/characters/game-zeus/",
        type: "character",
        names: ["ゼウス"],
        context: ["Hades II"],
        heading: "ゼウス 子供",
        text: "",
      },
      ...targets,
    ]
    const plain = matchKeyword("ゼウス 子供", withChar)
    expect(plain[0].url).toBe("/figures/zeus/")
    expect(plain.at(-1)).toMatchObject({
      url: "/characters/game-zeus/",
      contextMatched: false,
    })
    // 作品名の一部（3 文字以上の語）が入っていれば作品の文脈とみなす
    const inGame = matchKeyword("hades ゼウス 子供", withChar)
    expect(inGame[0]).toMatchObject({
      url: "/characters/game-zeus/",
      contextMatched: true,
    })
  })
})
