import { EvidenceText } from "@/components/character/EvidenceText"
import {
  comparisonVerdicts,
  type Character,
  type ComparisonVerdict,
} from "@/lib/content/schema"
import { css, Style } from "@/lib/styles/css"
import { bp, color, font, verdictColor } from "@/lib/styles/theme"

const verdicts = Object.keys(comparisonVerdicts) as ComparisonVerdict[]

const verdictNotes: Record<ComparisonVerdict, string> = {
  common: "元ネタをそのまま受け継ぐ",
  arranged: "元ネタを踏まえて変えている",
  different: "元ネタと食い違う",
  original: "作品が加えた要素",
}

/** モバイルでは1観点＝1ブロックに積み、md 以上で表として並べる */
const styles = css`
  .t-cmp__legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 16px;
    margin-bottom: 12px;
    padding: 0;
    list-style: none;
    font-size: 0.8rem;
    color: ${color.muted};
  }
  .t-cmp__legend li {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .t-cmp__verdict {
    display: inline-block;
    padding: 1px 9px;
    border-radius: 999px;
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.7;
    white-space: nowrap;
  }
  ${Object.entries(verdictColor)
    .map(([k, c]) => `.t-cmp__verdict--${k}{color:${c.fg};background:${c.bg};}`)
    .join("")}
  .t-cmp {
    display: block;
    width: 100%;
    border: 1px solid ${color.border};
    border-radius: 8px;
    background: ${color.paper};
    font-size: 0.92rem;
    line-height: 1.8;
    overflow: hidden;
  }
  .t-cmp thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .t-cmp tbody,
  .t-cmp tr,
  .t-cmp tbody th,
  .t-cmp td {
    display: block;
    text-align: left;
  }
  .t-cmp tbody tr {
    padding: 12px 14px;
  }
  .t-cmp tbody tr + tr {
    border-top: 1px solid ${color.border};
  }
  .t-cmp tbody th {
    font-family: ${font.display};
    font-weight: 600;
    color: ${color.ink};
  }
  .t-cmp tbody th .t-cmp__verdict {
    margin-left: 8px;
  }
  .t-cmp td {
    margin-top: 6px;
  }
  .t-cmp td::before {
    content: attr(data-label);
    display: block;
    font-size: 0.75rem;
    font-weight: 600;
    color: ${color.muted};
  }
  .t-cmp__none {
    color: ${color.muted};
  }
  @media ${bp.md} {
    .t-cmp {
      display: table;
      border-collapse: separate;
      border-spacing: 0;
      table-layout: fixed;
    }
    .t-cmp thead {
      position: static;
      display: table-header-group;
      clip-path: none;
    }
    .t-cmp tbody {
      display: table-row-group;
    }
    .t-cmp tr {
      display: table-row;
    }
    .t-cmp thead th,
    .t-cmp tbody th,
    .t-cmp td {
      display: table-cell;
      margin: 0;
      padding: 10px 14px;
      text-align: left;
      vertical-align: top;
    }
    .t-cmp thead th {
      background: ${color.accentPale};
      color: ${color.accentDeep};
      font-size: 0.8rem;
      font-weight: 600;
    }
    .t-cmp thead th:first-child {
      width: 11em;
    }
    .t-cmp tbody tr + tr {
      border-top: none;
    }
    .t-cmp tbody th,
    .t-cmp td {
      border-top: 1px solid ${color.border};
    }
    .t-cmp tbody th .t-cmp__verdict {
      display: table;
      margin: 4px 0 0;
    }
    .t-cmp td::before {
      content: none;
    }
  }
`

const VerdictLabel = ({ verdict }: { verdict: ComparisonVerdict }) => (
  <span className={`t-cmp__verdict t-cmp__verdict--${verdict}`}>
    {comparisonVerdicts[verdict]}
  </span>
)

/**
 * 元ネタとの比較表。観点ごとに作品と元ネタを並べ、判定（共通・アレンジ・違い・作品独自）を示す。
 */
export const ComparisonTable = ({ character }: { character: Character }) => {
  const { comparisonPoints: points, claims } = character
  const used = verdicts.filter((v) => points.some((p) => p.verdict === v))
  return (
    <>
      <Style id="comparison-table">{styles}</Style>
      <ul className="t-cmp__legend" aria-label="判定の見方">
        {used.map((v) => (
          <li key={v}>
            <VerdictLabel verdict={v} />
            {verdictNotes[v]}（{points.filter((p) => p.verdict === v).length}
            件）
          </li>
        ))}
      </ul>
      <table className="t-cmp" aria-label={`${character.name}と元ネタの比較`}>
        <thead>
          <tr>
            <th scope="col">比べる点</th>
            <th scope="col">作品では</th>
            <th scope="col">元ネタでは</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.label}>
              <th scope="row">
                {p.label}
                <VerdictLabel verdict={p.verdict} />
              </th>
              <td data-label="作品では">
                <EvidenceText value={p.inWork} claims={claims} />
              </td>
              <td data-label="元ネタでは">
                {p.inMyth ? (
                  <EvidenceText value={p.inMyth} claims={claims} />
                ) : (
                  <span className="t-cmp__none">—（作品独自の要素）</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
