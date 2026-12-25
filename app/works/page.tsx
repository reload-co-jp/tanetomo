import { Breadcrumbs } from "@/components/common/Breadcrumbs"
import {
  ChipList,
  PageHeader,
  Section,
  TileList,
} from "@/components/common/PageParts"
import {
  getCharactersForWork,
  getListedWorksForMythology,
  getMediaWithWorkList,
  getMythologiesWithWorkList,
  getWorkImage,
  getWorks,
} from "@/lib/content/repository"
import { workTypes } from "@/lib/content/schema"
import { buildMetadata, mediaWorksHeading } from "@/lib/seo"
import { paths } from "@/lib/site"
import { genreAnchor, groupByWorkType } from "@/lib/workGenre"

export const metadata = buildMetadata({
  title: "作品から探す",
  description:
    "アニメ・漫画・ゲーム作品から、キャラクターや設定のモチーフになった神話・伝承を探せます。作品ごとに元ネタの人物と解説記事をまとめています。",
  path: paths.works(),
})

const Page = () => {
  const groups = groupByWorkType(getWorks(), (w) => w)
  return (
    <>
      <Breadcrumbs items={[{ name: "作品", href: paths.works() }]} />
      <PageHeader
        eyebrow="Works"
        title="作品から探す"
        description="アニメ・漫画などの作品に登場するキャラクターや設定と、その背景にある神話・伝承を結びつけて紹介します。作品の設定と神話の内容は区別して記載しています。"
      >
        <ChipList
          label="ジャンル"
          items={groups.map((g) => ({
            href: genreAnchor(g.type),
            label: g.label,
            sub: `${g.items.length}`,
          }))}
        />
      </PageHeader>
      <Section title="元ネタの神話・伝説から探す" en="Origins" id="by-origin">
        <ChipList
          label="元ネタの神話・伝説"
          items={getMythologiesWithWorkList().map((m) => ({
            href: paths.mythologyWorks(m.slug),
            label: `${m.name}が元ネタの作品`,
            sub: `${getListedWorksForMythology(m).length}`,
          }))}
        />
      </Section>
      <Section
        title="神話が元ネタの作品を媒体から探す"
        en="Media"
        id="by-media"
      >
        <ChipList
          label="媒体"
          items={getMediaWithWorkList().map((m) => ({
            href: paths.originsByMedia(m),
            label: mediaWorksHeading(workTypes[m]),
          }))}
        />
      </Section>
      {groups.length === 0 && (
        <p className="t-empty">作品ページは準備中です。</p>
      )}
      {groups.map((g) => (
        <Section key={g.type} title={g.label} en={g.en} id={`genre-${g.type}`}>
          <TileList
            compact
            items={g.items.map((w) => ({
              href: paths.work(w.slug),
              title: `『${w.title}』`,
              eyebrow: w.author,
              description: w.description,
              visual: {
                image: getWorkImage(w),
                word: w.title,
                eyebrow: g.en,
              },
              meta: `元ネタ解説 ${getCharactersForWork(w).length}件`,
            }))}
          />
        </Section>
      ))}
    </>
  )
}

export default Page
