import type { Image } from "@/lib/content/schema"
import { assetPath } from "@/lib/site"
import { css, Style } from "@/lib/styles/css"
import { color } from "@/lib/styles/theme"

const styles = css`
  .t-figure img {
    display: block;
    width: auto;
    max-width: 100%;
    height: auto;
    max-height: min(70vh, 640px);
    margin-inline: auto;
    border: 2.5px solid ${color.line};
    border-radius: 14px;
  }
  .t-figure figcaption {
    font-size: 0.8rem;
    color: ${color.muted};
    margin-top: 6px;
    line-height: 1.6;
  }
  .t-figure figcaption a {
    color: inherit;
  }
`

/** 出典・ライセンス表記つきの画像 */
export const ImageFigure = ({
  image,
  caption,
  eager = false,
}: {
  image: Image
  caption?: string
  eager?: boolean
}) => (
  <figure className="t-figure">
    <Style id="figure">{styles}</Style>
    <img
      src={assetPath(image.src)}
      alt={image.alt}
      width={image.width}
      height={image.height}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
    />
    <figcaption>
      {caption && (
        <>
          {caption}
          <br />
        </>
      )}
      {image.aiGenerated && "【AI生成画像・実在の史料ではありません】"}
      {image.quotation ? (
        <>
          引用元：
          {image.sourceUrl ? (
            <a href={image.sourceUrl} target="_blank" rel="noopener noreferrer">
              {image.source}
            </a>
          ) : (
            image.source
          )}
          （{image.credit}）
        </>
      ) : (
        <>
          出典：{image.credit}（{image.license}）
        </>
      )}
    </figcaption>
  </figure>
)
