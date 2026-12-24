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
import { kindLabel } from "@/lib/entryKind"
import { buildMetadata, itemListJsonLd } from "@/lib/seo"
import { paths } from "@/lib/site"
import { css, Style } from "@/lib/styles/css"
import { bp, color, font } from "@/lib/styles/theme"
import { genreAnchor, groupByWorkType } from "@/lib/workGenre"

const styles = css`
  .t-work-index {
    display: grid;
    gap: 12px;
  }
  @media ${bp.md} {
    .t-work-index__group {
      display: grid;
      grid-template-columns: 5em 1fr;
      align-items: start;
      gap: 12px;
    }
  }
  .t-work-index__label {
    font-family: ${font.display};
    font-weight: 800;
    font-size: 0.8rem;
    color: ${color.accentDeep};
    padding-top: 6px;
    margin-bottom: 6px;
  }
`

export const metadata = buildMetadata({
  title: "キャラクター・設定・事件・セリフから元ネタを探す",
  description:
    "アニメ・漫画・ゲームのキャラクターや設定・事件・セリフから、名前の由来やモチーフになった神話・伝承の元ネタを探せます。作品の設定と原典の内容を区別して解説します。",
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
      <Style id="work-index">{styles}</Style>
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
        title="キャラクター・設定・事件・セリフから元ネタを探す"
        description="キャラクターの名前・能力・武器・立場、作品の世界観を形づくる場所・組織・道具などの設定、物語の鍵となる事件・出来事、印象的なセリフが、どの神話・伝承に由来するのかを紹介します。作品の設定（CREATIVE）と原典の内容は区別して記載しています。"
      >
        <ChipList
          label="ジャンル"
          items={genres.map((genre) => ({
            href: genreAnchor(genre.type),
            label: genre.label,
            sub: `${genre.items.reduce((n, g) => n + g.characters.length, 0)}`,
          }))}
        />
        <details className="t-chips-more">
          <summary>作品名から探す（{groups.length}作品）</summary>
          <div className="t-work-index">
            {genres.map((genre) => (
              <div key={genre.type} className="t-work-index__group">
                <p className="t-work-index__label">{genre.label}</p>
                <ChipList
                  label={`${genre.label}の作品`}
                  items={[...genre.items]
                    .sort((a, b) =>
                      a.work.title.localeCompare(b.work.title, "ja")
                    )
                    .map(({ work, characters }) => ({
                      href: `#work-${work.slug}-title`,
                      label: `『${work.title}』`,
                      sub: `${characters.length}`,
                    }))}
                />
              </div>
            ))}
          </div>
        </details>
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
              <TileList
                compact
                items={characters.map((c) => ({
                  ...characterVisualTile(c),
                  // 作品名は見出しに出ているため、タイルでは設定・事件・セリフの区分だけを示す
                  eyebrow: c.kind === "character" ? undefined : kindLabel(c),
                }))}
              />
            </Section>
          ))}
        </Section>
      ))}
    </>
  )
}

export default Page
