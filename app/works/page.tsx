import { Breadcrumbs } from "@/components/common/Breadcrumbs"
import {
  ChipList,
  PageHeader,
  Section,
  TileList,
} from "@/components/common/PageParts"
import { workTypes } from "@/lib/content/schema"
import {
  getCharactersForWork,
  getWorkImage,
  getWorks,
} from "@/lib/content/repository"
import { buildMetadata } from "@/lib/seo"
import { paths } from "@/lib/site"

export const metadata = buildMetadata({
  title: "作品から探す",
  description:
    "アニメ・漫画・ゲーム作品から、キャラクターや設定のモチーフになった神話・伝承を探せます。作品ごとに元ネタの人物と解説記事をまとめています。",
  path: paths.works(),
})

const genreEn: Record<keyof typeof workTypes, string> = {
  manga: "Manga",
  anime: "Anime",
  game: "Game",
  novel: "Novel",
  film: "Film",
  drama: "Drama",
}

const Page = () => {
  const works = getWorks()
  // ジャンル（作品の主な媒体 type）ごとに分ける。並びは workTypes の定義順。
  const groups = (Object.keys(workTypes) as (keyof typeof workTypes)[])
    .map((type) => ({ type, works: works.filter((w) => w.type === type) }))
    .filter((g) => g.works.length > 0)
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
            href: `#genre-${g.type}-title`,
            label: workTypes[g.type],
            sub: `${g.works.length}`,
          }))}
        />
      </PageHeader>
      {groups.length === 0 && (
        <p className="t-empty">作品ページは準備中です。</p>
      )}
      {groups.map((g) => (
        <Section
          key={g.type}
          title={workTypes[g.type]}
          en={genreEn[g.type]}
          id={`genre-${g.type}`}
        >
          <TileList
            items={g.works.map((w) => ({
              href: paths.work(w.slug),
              title: `『${w.title}』`,
              eyebrow: w.author,
              description: w.description,
              visual: {
                image: getWorkImage(w),
                word: w.title,
                eyebrow: genreEn[w.type],
              },
              meta: `元ネタ解説 ${getCharactersForWork(w).length}キャラクター`,
            }))}
          />
        </Section>
      ))}
    </>
  )
}

export default Page
