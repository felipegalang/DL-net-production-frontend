import React from 'react'
import FigureIcon from '../rebarSheetEditor/FigureIcon';
import CutStockTable from './CutStockTable';
import { FIGURES_BY_CODE } from '../rebarSheetEditor/figures';
import { diameterLabel, formatNumber, parseNumber, stockMetres } from './cutting';


// One diameter of the calculator: the bars available (length and quantity)
// and the pieces to cut (length of the figure, quantity and a label).
function CutGroupEditor(props) {

    //From props
    const group = props.group           // { diameter, stock: [...], pieces: [...] }
    const newKey = props.newKey
    // props.onChange(group), props.onRemove()


    //Functions
    const setRow = (list, index, field, value) => props.onChange({
        ...group,
        [list]: group[list].map((row, i) => (i === index ? { ...row, [field]: value } : row))
    })
    const addRow = (list, row) => props.onChange({ ...group, [list]: [...group[list], { key: newKey(), ...row }] })
    const removeRow = (list, index) => props.onChange({ ...group, [list]: group[list].filter((_, i) => i !== index) })

    const valid = (n) => Number.isFinite(n) && n > 0
    const piecesM = group.pieces.reduce((sum, p) => {
        const [l, q] = [parseNumber(p.length_m), parseNumber(p.quantity)]
        return valid(l) && valid(q) ? sum + l * q : sum
    }, 0)
    const stockM = stockMetres(group.stock)
    const pieceCount = group.pieces.reduce((sum, p) => sum + (valid(parseNumber(p.quantity)) ? parseNumber(p.quantity) : 0), 0)
    const short = stockM > 0 && piecesM > stockM


    return (
        <div className="cut_group">
            <header>
                <h5>Diámetro {diameterLabel(group.diameter)}</h5>
                <span className={`cut_group_totals ${short ? 'short' : ''}`}>
                    {formatNumber(pieceCount, 0)} piezas · {formatNumber(piecesM)} m a cortar · {formatNumber(stockM)} m en barras
                    {short && ' · no alcanzan las barras'}
                </span>
                <button type="button" className="link_button danger_link" onClick={() => props.onRemove()}>Quitar diámetro</button>
            </header>

            <div className="cut_group_body">
                <CutStockTable stock={group.stock} newKey={newKey} onChange={(stock) => props.onChange({ ...group, stock })} />

                <div className="cut_pieces">
                    <h6>Piezas</h6>
                    <table className="members_table cut_table">
                        <thead>
                            <tr><th>Figura</th><th>Etiqueta</th><th>Longitud (m)</th><th>Cantidad</th><th>Total (m)</th><th /></tr>
                        </thead>
                        <tbody>
                            {group.pieces.map((row, i) => {
                                const total = parseNumber(row.length_m) * parseNumber(row.quantity)
                                return (
                                    <tr key={row.key}>
                                        <td>
                                            {row.figure_code && FIGURES_BY_CODE[row.figure_code]
                                                ? <FigureIcon code={row.figure_code} size={22} />
                                                : <span className="muted_text">—</span>}
                                        </td>
                                        <td>
                                            <input
                                                type="text"
                                                value={row.label ?? ''}
                                                maxLength={60}
                                                onChange={(e) => setRow('pieces', i, 'label', e.target.value)}
                                                aria-label="Etiqueta de la pieza"
                                                placeholder="Opcional"
                                            />
                                        </td>
                                        <td>
                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                value={row.length_m}
                                                onChange={(e) => setRow('pieces', i, 'length_m', e.target.value)}
                                                aria-label="Longitud de la pieza en metros"
                                            />
                                        </td>
                                        <td>
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                value={row.quantity}
                                                onChange={(e) => setRow('pieces', i, 'quantity', e.target.value)}
                                                aria-label="Cantidad de piezas"
                                            />
                                        </td>
                                        <td>{valid(total) ? formatNumber(total) : '—'}</td>
                                        <td>
                                            <button type="button" className="remove" onClick={() => removeRow('pieces', i)} aria-label="Quitar pieza">×</button>
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                    <button type="button" className="link_button" onClick={() => addRow('pieces', { length_m: '', quantity: '', label: '' })}>
                        + Otra pieza
                    </button>
                </div>
            </div>
        </div>
    )
}

export default CutGroupEditor
