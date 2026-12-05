import { describe, expect, it } from "vitest"
import {
  buildMetadata,
  characterDescriptionHead,
  characterPageTitle,
  figurePageTitle,
  licenseUrl,
  metaDescription,
  mythologyPageTitle,
  originPhrase,
  workPageDescription,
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
    expect(d).toContain("ゼウス・メリノエ（元ネタ：ヘカテ）・Aなど4件の")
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
