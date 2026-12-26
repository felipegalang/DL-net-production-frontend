import React, { useState } from 'react'
import FigureIcon from '../rebarSheetEditor/FigureIcon';
import { FIGURES_BY_CODE } from '../rebarSheetEditor/figures';
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { parseCount, sourceLabel, translateWarehouseError } from './warehouseFormat';
import { kgNumber, kgText } from '../rebarSheets/rebarSheetFormat';


// One line of the main rebar sheet of an element:
//   - what it needs, has assigned and has installed
//   - where the assigned pieces come from (the same line or an identical line
//     of another sheet), each with Instalar / Devolver al almacén, and
//     Corregir instalación (revert_movements)
//   - Asignar: received pieces of an identical line with stock in the warehouse
function ElementLine(props) {

    //From props
    const elementId = props.elementId
    const line = props.line               // { line_id, number, figure, ..., needed, assigned, installed, sources, candidates }
    const canManage = props.canManage     // manage_warehouse
    const canCorrect = props.canCorrect   // revert_movements
    // props.onChanged(element)  the element after a change
    // props.onReload()          reload the element (someone else changed the warehouse)

    const missing = line.needed - line.assigned
    const keyOf = (s) => `${s.rebar_sheet_id}|${s.line_id}`

    const [candidateKey, setCandidateKey] = useState(line.candidates[0] ? keyOf(line.candidates[0]) : '')
    const [assignText, setAssignText] = useState('')
    const [quantities, setQuantities] = useState({})    // { sourceKey: text } of the source rows

    //To show Components
    const [busy, setBusy] = useState(null)              // 'assign' or `${type}|${sourceKey}` while saving

    const [error, setError] = useState({
        isError: false
    })


    const fetchToMove = async (path, source, quantity, busyKey) => {

        setBusy(busyKey)
        setError({ isError: false })

        const formData = {
            "items": [{
                "for_line_id": line.line_id,
                "rebar_sheet_id": source.rebar_sheet_id,
                "line_id": source.line_id,
                "quantity": quantity
            }]
        }

        try {
            const request = await apiFetch(`/elements/${elementId}/${path}`, {
                method: 'POST',
                body: formData
            })

            setBusy(null)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema y no se guardó el movimiento. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateWarehouseError(response.message), serverResponse: response })
                    // The warehouse may have changed (another person): show the current state
                    if (request.status === 400 || request.status === 409) props.onReload()
                } else {
                    setAssignText('')
                    setQuantities({})
                    props.onChanged(response)
                }
            }
        } catch (error) {
            console.error('fetchToMove error:', error)
            setBusy(null)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const candidate = line.candidates.find((c) => keyOf(c) === candidateKey) ?? line.candidates[0]
    const maxAssign = candidate ? Math.min(candidate.available, missing) : 0

    const assign = () => {
        const qty = parseCount(assignText === '' ? String(maxAssign) : assignText)
        if (!candidate) return
        if (Number.isNaN(qty) || qty <= 0) {
            setError({ isError: true, message: 'Escribe una cantidad entera mayor que 0.' })
            return
        }
        if (qty > maxAssign) {
            setError({ isError: true, message: `Puedes asignar máximo ${maxAssign} desde esa línea.` })
            return
        }
        fetchToMove('assign', candidate, qty, 'assign')
    }

    // Quantity typed in a source row, or "max" if empty
    const sourceMove = (path, source, max) => {
        const key = keyOf(source)
        const text = quantities[key] ?? ''
        const qty = text === '' ? max : parseCount(text)
        if (Number.isNaN(qty) || qty <= 0) {
            setError({ isError: true, message: 'Escribe una cantidad entera mayor que 0.' })
            return
        }
        if (qty > max) {
            setError({ isError: true, message: `La cantidad máxima para esta acción es ${max}.` })
            return
        }
        fetchToMove(path, source, qty, `${path}|${key}`)
    }

    const percent = (n) => (line.needed > 0 ? Math.round((n / line.needed) * 100) : 0)


    return (
        <section className={`element_line ${line.installed >= line.needed && line.needed > 0 ? 'complete' : ''}`}>
            <header>
                <span className="line_number">L{line.number}</span>
                <span className="line_figure" title={line.description}>
                    {FIGURES_BY_CODE[line.figure] ? <FigureIcon code={line.figure} size={34} /> : (line.figure ?? '-')}
                </span>
                <span className="line_info">
                    <strong>{line.diameter ?? '-'}</strong> · {line.length ?? '-'} m
                    <span className="muted"> {line.dimensions.map((d) => `${d.label}=${d.value}`).join(' ')}</span>
                </span>
                <span className="line_counts" title={line.unit_weight > 0 ? `${kgText(line.unit_weight)} por pieza` : ''}>
                    Necesita <strong>{line.needed}</strong> <small>({kgText(line.needed_kg)})</small>
                    {' · '}Asignadas <strong>{line.assigned}</strong> <small>({kgText(line.assigned_kg)})</small>
                    {' · '}Instaladas <strong>{line.installed}</strong> <small>({kgText(line.installed_kg)})</small>
                </span>
                <div className="progress" title={`${percent(line.installed)} % instalado`}>
                    <span className="installed" style={{ width: `${percent(line.installed)}%` }} />
                    <span className="assigned" style={{ width: `${percent(line.assigned - line.installed)}%` }} />
                </div>
            </header>

            {line.sources.length > 0 && (
                <table className="sources">
                    <thead>
                        <tr>
                            <th>Origen</th>
                            <th className="qty">Asignadas</th>
                            <th className="qty">Instaladas</th>
                            <th className="qty">Sin instalar</th>
                            <th className="qty">Peso asignado<br />[ kg ]</th>
                            <th className="qty">Peso instalado<br />[ kg ]</th>
                            {(canManage || canCorrect) && <th>Cantidad</th>}
                            {(canManage || canCorrect) && <th aria-label="Acciones" />}
                        </tr>
                    </thead>
                    <tbody>
                        {line.sources.map((source) => {
                            const key = keyOf(source)
                            const free = source.assigned - source.installed
                            return (
                                <tr key={key}>
                                    <td>{sourceLabel(source)}</td>
                                    <td className="qty">{source.assigned}</td>
                                    <td className="qty">{source.installed}</td>
                                    <td className="qty">{free}</td>
                                    <td className="qty">{kgNumber(source.assigned_kg)}</td>
                                    <td className="qty">{kgNumber(source.installed_kg)}</td>
                                    {(canManage || canCorrect) && (
                                        <td>
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                className="qty_input"
                                                placeholder="todas"
                                                value={quantities[key] ?? ''}
                                                onChange={(e) => setQuantities({ ...quantities, [key]: e.target.value })}
                                            />
                                        </td>
                                    )}
                                    {(canManage || canCorrect) && (
                                        <td className="source_actions">
                                            {canManage && free > 0 && (
                                                <button type="button" className="primary" disabled={busy !== null}
                                                    onClick={() => sourceMove('install', source, free)}>
                                                    {busy === `install|${key}` ? 'Guardando...' : 'Instalar'}
                                                </button>
                                            )}
                                            {canManage && free > 0 && (
                                                <button type="button" className="secondary" disabled={busy !== null}
                                                    onClick={() => sourceMove('unassign', source, free)}>
                                                    {busy === `unassign|${key}` ? 'Guardando...' : 'Devolver al almacén'}
                                                </button>
                                            )}
                                            {canCorrect && source.installed > 0 && (
                                                <button type="button" className="danger_outline" disabled={busy !== null}
                                                    title="Pasa piezas instaladas de nuevo a asignadas (corrección)"
                                                    onClick={() => sourceMove('uninstall', source, source.installed)}>
                                                    {busy === `uninstall|${key}` ? 'Guardando...' : 'Corregir instalación'}
                                                </button>
                                            )}
                                        </td>
                                    )}
                                </tr>
                            )
                        })}
                    </tbody>
                </table>
            )}

            {canManage && missing > 0 && (
                line.candidates.length === 0 ? (
                    <p className="assign_empty">
                        Faltan {missing} ({kgText(missing * line.unit_weight)}). No hay piezas idénticas recibidas en el almacén.
                    </p>
                ) : (
                    <div className="assign_row">
                        <span>Asignar desde</span>
                        <select value={candidate ? keyOf(candidate) : ''} onChange={(e) => {
                            setCandidateKey(e.target.value)
                            setAssignText('')
                        }}>
                            {line.candidates.map((c) => (
                                <option key={keyOf(c)} value={keyOf(c)}>
                                    {sourceLabel(c)} — {c.available} en almacén ({kgText(c.available_kg)})
                                </option>
                            ))}
                        </select>
                        <input
                            type="text"
                            inputMode="numeric"
                            className="qty_input"
                            placeholder={String(maxAssign)}
                            value={assignText}
                            onChange={(e) => setAssignText(e.target.value)}
                        />
                        {line.unit_weight > 0 && (
                            <span className="muted">
                                = {kgText(line.unit_weight * (assignText === '' ? maxAssign : (parseCount(assignText) || 0)))}
                            </span>
                        )}
                        <button type="button" className="primary" onClick={assign} disabled={busy !== null || maxAssign === 0}>
                            {busy === 'assign' ? 'Asignando...' : 'Asignar'}
                        </button>
                    </div>
                )
            )}

            {!canManage && missing > 0 && line.needed > 0 && (
                <p className="assign_empty">Faltan {missing} por asignar.</p>
            )}

            {error.isError && <p className="message error">{error.message}</p>}
        </section>
    )
}

export default ElementLine
