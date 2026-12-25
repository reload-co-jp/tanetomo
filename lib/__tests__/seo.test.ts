import { describe, expect, it } from "vitest"
import {
  buildMetadata,
  characterDescriptionHead,
  characterPageTitle,
  figurePageTitle,
  licenseUrl,
  mediaWorksDescription,
  mediaWorksTitle,
  metaDescription,
  mythologyPageTitle,
  mythologyWorksDescription,
  mythologyWorksTitle,
  originPhrase,
  workPageDescription,
  workPageHeading,
  workPageTitle,
} from "../seo"

describe("metaDescription", () => {
  it("上限以内ならそのまま返す", () => {
    expect(metaDescription("短い説明。", 120)).toBe("短い説明。")
  })
  it("上限を超えると上限内の最後の句点で切る", () => {
    const text = `${"あ".repeat(70)}。${"い".repeat(70)}。`
    expect(metaDescription(text, 120)).toBe(`${"あ".repeat(70)}。`)
  })
  it("句点が前半にしかなければ末尾を省略記号にする", () => {
    const text = `あ。${"い".repeat(200)}`
    const out = metaDescription(text, 120)
    expect(out).toHaveLength(120)
    expect(out.endsWith("…")).toBe(true)
  })
})

describe("licenseUrl", () => {
  it("Public domain は PD Mark の URL にする", () => {
    expect(licenseUrl("Public domain")).toBe(
      "https://creativecommons.org/publicdomain/mark/1.0/"
    )
  })
  it("CC0 は CC0 1.0 の URL にする", () => {
    expect(licenseUrl("CC0")).toBe(
      "https://creativecommons.org/publicdomain/zero/1.0/"
    )
  })
  it("CC ライセンスはバージョン・移植版つきの URL にする", () => {
    expect(licenseUrl("CC BY-SA 4.0")).toBe(
      "https://creativecommons.org/licenses/by-sa/4.0/"
    )
    expect(licenseUrl("CC BY-SA 3.0 fr")).toBe(
      "https://creativecommons.org/licenses/by-sa/3.0/fr/"
    )
  })
  it("解釈できない表記は undefined", () => {
    expect(licenseUrl("独自ライセンス")).toBeUndefined()
  })
})

describe("buildMetadata", () => {
  it("画像を渡すと実寸と alt を OGP に出す", () => {
    const meta = buildMetadata({
      path: "/figures/zeus/",
      image: {
        id: "zeus",
        src: "/images/figures/zeus.webp",
        width: 800,
        height: 1000,
        alt: "ゼウス像",
        source: "s",
        sourceUrl: "",
        author: "a",
        license: "Public domain",
        credit: "c",
        aiGenerated: false,
        quotation: false,
      },
    })
    expect(meta.openGraph?.images).toEqual([
      {
        url: "https://tanetomo.reload.co.jp/images/figures/zeus.webp",
        width: 800,
        height: 1000,
        alt: "ゼウス像",
      },
    ])
  })
  it("引用画像は OGP に使わず既定の画像にする", () => {
    const meta = buildMetadata({
      path: "/works/kingdom/",
      image: {
        id: "official-work-kingdom",
        src: "/images/official/works/kingdom.webp",
        width: 1000,
        height: 525,
        alt: "キービジュアル",
        source: "公式サイト",
        sourceUrl: "https://example.com/",
        author: "a",
        license: "引用（著作権法第32条）",
        credit: "©a",
        aiGenerated: false,
        quotation: true,
      },
    })
    expect(meta.openGraph?.images).toEqual([
      {
        url: "https://tanetomo.reload.co.jp/og-default.jpg",
        width: 1200,
        height: 630,
      },
    ])
  })
  it("画像を省略すると既定の OGP 画像（1200×630）を使う", () => {
    const meta = buildMetadata({ path: "/" })
    expect(meta.openGraph?.images).toEqual([
      {
        url: "https://tanetomo.reload.co.jp/og-default.jpg",
        width: 1200,
        height: 630,
      },
    ])
  })
})

describe("figurePageTitle", () => {
  it("解説記事がなければ「〇〇とは」", () => {
    expect(figurePageTitle("ヘルメス", "ギリシャ神話", false)).toBe(
      "ヘルメス（ギリシャ神話）とは"
    )
  })
  it("解説記事があればプロフィールと登場作品のページにする", () => {
    expect(figurePageTitle("メデューサ", "ギリシャ神話", true)).toBe(
      "メデューサ（ギリシャ神話）のプロフィール・登場作品"
    )
  })
  it("神話体系が不明なら「神話」とする", () => {
    expect(figurePageTitle("X", undefined, false)).toBe("X（神話）とは")
  })
})

describe("originPhrase", () => {
  it("神話名を人物名の前に置く", () => {
    expect(
      originPhrase({ figureName: "ゼウス", mythologyName: "ギリシャ神話" })
    ).toBe("ギリシャ神話のゼウス")
  })
  it("史実の人物は「史実の」とする", () => {
    expect(
      originPhrase({
        figureName: "レオニダス",
        mythologyName: "古代ギリシャ・ローマの偉人",
        mythologyKind: "history",
      })
    ).toBe("史実のレオニダス")
  })
  it("原典名と人物名が重なる場合は人物名だけにする", () => {
    expect(
      originPhrase({
        figureName: "ハムレット",
        mythologyName: "ハムレット",
        mythologyKind: "literature",
      })
    ).toBe("ハムレット")
  })
})

describe("characterPageTitle", () => {
  const zeus = { figureName: "ゼウス", mythologyName: "ギリシャ神話" }
  it("キャラクターと元ネタが同名なら原典との違いを示す（同語反復を避ける）", () => {
    expect(
      characterPageTitle({
        name: "ゼウス",
        workTitle: "Hades II",
        origins: [zeus],
        fallbackLabel: "",
        fallbackNoun: "神話",
      })
    ).toBe("ゼウス（Hades II）の元ネタは？ギリシャ神話のゼウスとの違い")
  })
  it("同じ神話の元ネタはまとめて並べる", () => {
    expect(
      characterPageTitle({
        name: "チシヤ",
        workTitle: "今際の国のアリス",
        origins: [
          { figureName: "チェシャ猫", mythologyName: "不思議の国のアリス" },
          { figureName: "アリス", mythologyName: "不思議の国のアリス" },
        ],
        fallbackLabel: "",
        fallbackNoun: "原作",
      })
    ).toBe(
      "チシヤ（今際の国のアリス）の元ネタは？不思議の国のアリスのチェシャ猫・アリス"
    )
  })
  it("元ネタの人物が未登録ならモチーフの見出しを使う", () => {
    expect(
      characterPageTitle({
        name: "蓮",
        workTitle: "地獄楽",
        origins: [],
        fallbackLabel: "蓬莱",
        fallbackNoun: "伝説",
      })
    ).toBe("蓮（地獄楽）の元ネタは？蓬莱の伝説")
  })
})

describe("characterDescriptionHead", () => {
  it("同名の元ネタは「〜がモチーフ」とする", () => {
    expect(
      characterDescriptionHead({
        subject: "ゼウス",
        workTitle: "Hades II",
        origins: [{ figureName: "ゼウス", mythologyName: "ギリシャ神話" }],
        labels: [],
      })
    ).toBe("『Hades II』のゼウスは、ギリシャ神話のゼウスがモチーフ。")
  })
})

describe("workPageTitle / workPageDescription", () => {
  it("複数のキャラクターがある作品は元ネタ一覧にし、神話名を入れる", () => {
    expect(
      workPageTitle({
        title: "今際の国のアリス",
        kinds: "キャラクター",
        entryCount: 4,
        mythologyNames: ["不思議の国のアリス"],
      })
    ).toBe(
      "『今際の国のアリス』キャラクターの元ネタ一覧｜不思議の国のアリスのモチーフ"
    )
  })
  it("掲載が1件の作品は作品を主語にする（キャラクターページとの競合を避ける）", () => {
    expect(
      workPageTitle({
        title: "進撃の巨人",
        kinds: "キャラクター",
        entryCount: 1,
        mythologyNames: ["北欧神話"],
      })
    ).toBe("『進撃の巨人』の元ネタは？北欧神話とのつながりを解説")
  })
  it("description に元ネタの人物と件数を入れ、同名なら元ネタを省く", () => {
    const d = workPageDescription({
      title: "X",
      kinds: "キャラクター",
      entries: [
        { name: "ゼウス", origin: "ゼウス" },
        { name: "メリノエ", origin: "ヘカテ" },
        { name: "A" },
        { name: "B" },
      ],
      mythologyNames: ["ギリシャ神話"],
    })
    expect(d).toContain(
      "ゼウス・メリノエ（元ネタ：ヘカテ）・Aなどキャラクター4人の元ネタ"
    )
    expect(d).toContain("ギリシャ神話の原典")
    expect(d.length).toBeLessThanOrEqual(120)
  })
})

describe("workPageDescription（1件）", () => {
  it("掲載が1件なら元ネタを括弧書きにせず自然な文にする", () => {
    expect(
      workPageDescription({
        title: "進撃の巨人",
        kinds: "キャラクター",
        entries: [{ name: "始祖ユミル", origin: "ユミル" }],
        mythologyNames: ["北欧神話"],
      })
    ).toBe(
      "『進撃の巨人』に登場する始祖ユミルの元ネタを、北欧神話の原典とあわせて解説。作品の設定と原典の違いも紹介します。"
    )
  })
})

describe("mythologyPageTitle", () => {
  it("元ネタにした作品があれば title に含める", () => {
    expect(mythologyPageTitle("北欧神話", "myth", true)).toBe(
      "北欧神話とは？主な神々・物語と元ネタにした作品"
    )
    expect(mythologyPageTitle("北欧神話", "myth", false)).toBe(
      "北欧神話とは？主な神々・物語と解説記事"
    )
  })
})

describe("作品ページの title・description（件数別）", () => {
  const base = { title: "X", mythologyNames: ["ギリシャ神話"] }
  const entries = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      name: `キャラ${i + 1}`,
      origin: `人物${i + 1}`,
    }))
  /** 0件・1件の文に出てはいけない、件数やキャラクターの存在を前提にした表現 */
  const unnatural = [
    /0件/,
    /0人/,
    /の0/,
    /など1/,
    /・の/,
    /のの/,
    /、。/,
    /undefined/,
  ]
  const expectNatural = (text: string) => {
    for (const re of unnatural) expect(text).not.toMatch(re)
    expect(text.length).toBeLessThanOrEqual(120)
  }

  it("キャラクター0件・関連記事あり：キャラクターに触れず記事と原典を示す", () => {
    const d = workPageDescription({
      ...base,
      kinds: "キャラクター",
      entries: [],
      articleCount: 2,
    })
    expect(d).toBe(
      "『X』とギリシャ神話のつながりを、元ネタを解説した記事とあわせて紹介。作品の設定と原典の違いも紹介します。"
    )
    expect(d).not.toContain("キャラクター")
    expect(d).not.toContain("登場する")
    expectNatural(d)
  })
  it("キャラクター0件・関連記事あり・原典なし", () => {
    const d = workPageDescription({
      title: "X",
      kinds: "キャラクター",
      entries: [],
      mythologyNames: [],
      articleCount: 1,
    })
    expect(d).toBe(
      "『X』の元ネタになった神話・伝承を、解説記事とあわせて紹介。作品の設定と原典の違いも紹介します。"
    )
    expectNatural(d)
  })
  it("キャラクターも関連記事もない：件数も解説の存在も示さない", () => {
    const d = workPageDescription({
      ...base,
      kinds: "キャラクター",
      entries: [],
    })
    expect(d).toBe("『X』の作品概要と、関連するギリシャ神話を紹介します。")
    expect(
      workPageDescription({
        title: "X",
        kinds: "キャラクター",
        entries: [],
        mythologyNames: [],
      })
    ).toBe("『X』の作品概要を紹介します。")
    expectNatural(d)
  })
  it("キャラクター0件の title と h1 は「一覧」「キャラクター」を含めない", () => {
    const t = workPageTitle({ ...base, kinds: "キャラクター", entryCount: 0 })
    expect(t).toBe("『X』の元ネタは？ギリシャ神話とのつながりを解説")
    expect(
      workPageTitle({
        title: "X",
        kinds: "キャラクター",
        entryCount: 0,
        mythologyNames: [],
      })
    ).toBe("『X』の元ネタは？神話・伝承とのつながりを解説")
    expect(workPageHeading("X", "キャラクター", 0)).toBe("『X』の元ネタ")
    expect(workPageHeading("X", "キャラクター", 3)).toBe(
      "『X』キャラクターの元ネタ"
    )
  })
  it("キャラクター1件：名前と元ネタを1文で示し、title は作品が主語", () => {
    const d = workPageDescription({
      ...base,
      kinds: "キャラクター",
      entries: entries(1),
    })
    expect(d).toBe(
      "『X』に登場するキャラ1の元ネタ「人物1」を、ギリシャ神話の原典とあわせて解説。作品の設定と原典の違いも紹介します。"
    )
    expect(
      workPageTitle({ ...base, kinds: "キャラクター", entryCount: 1 })
    ).toBe("『X』の元ネタは？ギリシャ神話とのつながりを解説")
    expectNatural(d)
  })
  it("キャラクター2件：「A・Bの2人」", () => {
    const d = workPageDescription({
      ...base,
      kinds: "キャラクター",
      entries: entries(2),
    })
    expect(d).toContain(
      "キャラ1（元ネタ：人物1）・キャラ2（元ネタ：人物2）の2人の元ネタを"
    )
    expect(
      workPageTitle({ ...base, kinds: "キャラクター", entryCount: 2 })
    ).toBe("『X』キャラクターの元ネタ一覧｜ギリシャ神話のモチーフ")
    expectNatural(d)
  })
  it("キャラクター3件：全員を挙げ「など」を付けない", () => {
    const d = workPageDescription({
      ...base,
      kinds: "キャラクター",
      entries: entries(3),
    })
    expect(d).toContain("・キャラ3（元ネタ：人物3）の3人の元ネタを")
    expect(d).not.toContain("など")
    expectNatural(d)
  })
  it("4件以上：3件を挙げ「など〇人」で締める。設定を含む場合は「件」", () => {
    const d = workPageDescription({
      ...base,
      kinds: "キャラクター",
      entries: entries(8),
    })
    expect(d).toContain(
      "・キャラ3（元ネタ：人物3）などキャラクター8人の元ネタを"
    )
    expect(d).not.toContain("キャラ4")
    expectNatural(d)
    const mixed = workPageDescription({
      ...base,
      kinds: "キャラクター・設定",
      entries: entries(5),
    })
    expect(mixed).toContain("などキャラクター・設定5件の元ネタを")
    expectNatural(mixed)
  })
  it("title と description が同じ原典名を示す", () => {
    const t = workPageTitle({ ...base, kinds: "キャラクター", entryCount: 5 })
    const d = workPageDescription({
      ...base,
      kinds: "キャラクター",
      entries: entries(5),
    })
    expect(t).toContain("ギリシャ神話")
    expect(d).toContain("ギリシャ神話")
  })
})

describe("神話別の作品一覧ページ", () => {
  it("title に神話名・媒体（3つまで）・作品数を入れる", () => {
    expect(
      mythologyWorksTitle("北欧神話", ["アニメ", "漫画", "ゲーム", "映画"], 17)
    ).toBe("北欧神話が元ネタのアニメ・漫画・ゲーム一覧｜モチーフにした17作品")
  })
  it("description に作品名と元ネタの人物名を入れ、140字に収める", () => {
    const d = mythologyWorksDescription(
      "北欧神話",
      ["A", "B", "C", "D"],
      ["ロキ", "オーディン", "トール", "ヘル"]
    )
    expect(d).toContain("『A』『B』『C』など4作品")
    expect(d).toContain("ロキ・オーディン・トールなど")
    expect(d.length).toBeLessThanOrEqual(140)
  })
})

describe("媒体別の作品一覧ページ", () => {
  it("title に媒体・神話名（3つまで）・作品数を入れる", () => {
    expect(
      mediaWorksTitle(
        "アニメ",
        ["日本神話", "ギリシャ神話", "北欧神話", "中国神話"],
        50
      )
    ).toBe(
      "神話・伝説が元ネタのアニメ一覧｜日本神話・ギリシャ神話・北欧神話など50作品"
    )
  })
  it("description に作品名と神話名を入れ、140字に収める", () => {
    const d = mediaWorksDescription(
      "漫画",
      ["A", "B", "C", "D"],
      ["日本神話", "ギリシャ神話"]
    )
    expect(d).toContain("『A』『B』『C』など4作品")
    expect(d).toContain("日本神話・ギリシャ神話の元ネタ別")
    expect(d.length).toBeLessThanOrEqual(140)
  })
})
