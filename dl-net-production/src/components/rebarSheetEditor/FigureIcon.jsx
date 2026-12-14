import React from 'react'
import { FIGURES_BY_CODE } from './figures';


// Draws a figure from the "icon" of rebarLibrary.json (viewBox 0 0 100 100).
// "labeled" adds the dimension letters (B, H, G...) used by the form.
function FigureIcon(props) {

    //From props
    const code = props.code
    const size = props.size ?? 48
    const labeled = props.labeled ?? false

    const icon = FIGURES_BY_CODE[code]?.icon


    if (!icon) {
        return <span className="figure_icon_missing">{code ?? '-'}</span>
    }

    return (
        <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`Figura ${code}`}>
            <g
                fill="none"
                stroke="#b5835a"
                strokeWidth={labeled ? 4 : 6}
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                {(icon.paths ?? []).map((d, i) => <path key={i} d={d} />)}
            </g>

            {labeled && (icon.labels ?? []).map((l, i) => (
                <text
                    key={i}
                    x={l.x}
                    y={l.y}
                    fontSize="10"
                    fontWeight="bold"
                    fill="#333"
                    textAnchor="middle"
                    dominantBaseline="middle"
                >
                    {l.t}
                </text>
            ))}
        </svg>
    )
}

export default FigureIcon
