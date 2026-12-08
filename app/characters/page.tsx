import { Breadcrumbs } from "@/components/common/Breadcrumbs"
import {
  ChipList,
  PageHeader,
  Section,
  TileList,
} from "@/components/common/PageParts"
import { JsonLd } from "@/components/seo/JsonLd"
import { getCharactersForWork, getWorks } from "@/lib/content/repository"
import { characterVisualTile } from "@/lib/characterTile"
import { buildMetadata, itemListJsonLd } from "@/lib/seo"
import { paths } from "@/lib/site"
import { genreAnchor, groupByWorkType } from "@/lib/workGenre"

export const metadata = buildMetadata({
  title: "キャラクター・設定・事件から元ネタを探す",
  description:
    "アニメ・漫画・ゲームのキャラクターや設定・事件から、名前の由来やモチーフになった神話・伝承の元ネタを探せます。作品の設定と原典の内容を区別して解説します。",
  path: paths.characters(),
})

const Page = () => {
  const groups = getWorks()
    .map((work) => ({ work, characters: getCharactersForWork(work) }))
    .filter((g) => g.characters.length > 0)
  const all = groups.flatMap((g) => g.characters)
  const genres = groupByWorkType(groups, (g) => g.work)
  return (
    <>
      <Breadcrumbs
        items={[{ name: "キャラクター・設定", href: paths.characters() }]}
      />
      <JsonLd
        data={itemListJsonLd(
          all.map((c) => ({ name: c.name, href: paths.character(c.slug) }))
        )}
      />
      <PageHeader
        eyebrow="Characters"
        title="キャラクター・設定・事件から元ネタを探す"
        description="キャラクターの名前・能力・武器・立場、作品の世界観を形づくる場所・組織・道具などの設定、物語の鍵となる事件・出来事が、どの神話・伝承に由来するのかを紹介します。作品の設定（CREATIVE）と原典の内容は区別して記載しています。"
      >
        <ChipList
          label="ジャンル"
          items={genres.map((genre) => ({
            href: genreAnchor(genre.type),
            label: genre.label,
            sub: `${genre.items.reduce((n, g) => n + g.characters.length, 0)}`,
          }))}
        />
      </PageHeader>
      {groups.length === 0 && (
        <p className="t-empty">元ネタ解説は準備中です。</p>
      )}
      {genres.map((genre) => (
        <Section
          key={genre.type}
          title={genre.label}
          en={genre.en}
          id={`genre-${genre.type}`}
        >
          {genre.items.map(({ work, characters }) => (
            <Section
              key={work.id}
              as="h3"
              title={`『${work.title}』`}
              id={`work-${work.slug}`}
              more={{ href: paths.work(work.slug), label: "作品ページ" }}
            >
              <TileList items={characters.map(characterVisualTile)} />
            </Section>
          ))}
        </Section>
      ))}
    </>
  )
}

export default Page
