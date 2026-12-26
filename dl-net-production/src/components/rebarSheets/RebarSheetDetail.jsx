import React, { useState } from 'react'
import logo from '../../assets/images/DLNet logo.png';
import FigureIcon from '../rebarSheetEditor/FigureIcon';
import { FIGURES_BY_CODE } from '../rebarSheetEditor/figures';
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { ACTIVE_ORDER_STATUSES, formatDate, formatTime, kgNumber, kgText, parseCount, unitWeightOf } from './rebarSheetFormat';
import MovementHistory from './MovementHistory';
import SheetOrder from './SheetOrder';


// Rebar sheet panel: edit / delete buttons, order to a steel mill, delivery
// data, reinforcement lines with their reception ("Elementos a recibir") and
// the movement history.
function RebarSheetDetail(props) {

    //From props
    const sheet = props.sheet               // full rebar sheet
    const canReceive = props.canReceive     // permission request_sheets
    const canRevert = props.canRevert       // permission revert_movements
    const project = props.project           // project of the rebar sheet
    const canEditProject = props.canEditProject   // permission admin (project city)
    const canEdit = props.canEdit           // permission request_sheets (edit the rebar sheet)
    const canDelete = props.canDelete       // permission admin (delete the rebar sheet)
    // props.onChanged(sheet), props.onReload(), props.onProjectChange(project)
    // props.onEdit()      opens the editor with this rebar sheet
    // props.onDeleted()   the rebar sheet was deleted

    // reinforcements: { lines: [{ id, diameter, dimensions: [{ label, value }], length, weight, figure, quantity, notes }] }
    // reinforcements_status: { [lineId]: { received } }
    const lines = Array.isArray(sheet.reinforcements?.lines) ? sheet.reinforcements.lines : []
    const status = sheet.reinforcements_status ?? {}

    // "Elementos a recibir" typed per line, as text: { [lineId]: "5" }
    const [toReceive, setToReceive] = useState({})

    //To show Components
    const [isSaving, setIsSaving] = useState(false)
    const [isDeleting, setIsDeleting] = useState(false)

    const [error, setError] = useState({
        isError: false
    })
    const [deleteError, setDeleteError] = useState({ isError: false })   // shown next to the buttons


    const rows = lines.map((line, i) => {
        const lineId = String(line.id ?? i + 1)
        const quantity = Number(line.quantity ?? 0)
        const received = Number(status[lineId]?.received ?? 0)
        const remaining = Math.max(quantity - received, 0)
        const count = parseCount(toReceive[lineId] ?? '')
        // Can still happen if the data was reloaded and less is pending now
        const invalid = Number.isNaN(count) || count > remaining
        const unitWeight = unitWeightOf(line)
        return { line, lineId, quantity, received, remaining, count, invalid, unitWeight }
    })

    // Totals of the table, in pieces and in kg (received capped at the quantity)
    const total = (fn) => rows.reduce((sum, row) => sum + fn(row), 0)
    const totals = {
        quantity: total((r) => r.quantity),
        received: total((r) => Math.min(r.received, r.quantity)),
        remaining: total((r) => r.remaining),
        toReceive: total((r) => (r.invalid ? 0 : r.count)),
        weight: total((r) => r.unitWeight * r.quantity),
        receivedKg: total((r) => r.unitWeight * Math.min(r.received, r.quantity)),
        remainingKg: total((r) => r.unitWeight * r.remaining),
        toReceiveKg: total((r) => (r.invalid ? 0 : r.unitWeight * r.count))
    }

    const hasInvalid = rows.some((row) => row.invalid)
    const hasInput = rows.some((row) => !row.invalid && row.count > 0)
    const hasTyped = Object.values(toReceive).some((text) => text.trim() !== '')

    // While the order to a steel mill is active the rebar sheet cannot change
    const orderActive = ACTIVE_ORDER_STATUSES.includes(sheet.mill_status)
    const lockedTitle = orderActive ? 'La cartilla tiene un pedido activo con la siderúrgica: cancélalo para editarla o eliminarla' : ''


    // Keeps only digits and never more than what is pending for the line
    const setLineToReceive = (lineId, text, remaining) => {
        const digits = text.replace(/\D/g, '')
        const value = digits === '' ? '' : String(Math.min(Number(digits), remaining))
        setToReceive({ ...toReceive, [lineId]: value })
    }


    const fetchToReceiveRebarSheet = async () => {

        setIsSaving(true)
        setError({ isError: false })

        const formData = {
            "items": Object.fromEntries(rows.filter((row) => row.count > 0).map((row) => [row.lineId, row.count])),
            "version": sheet.version
        }

        try {
            const request = await apiFetch(`/rebar-sheets/${sheet.id}/receive`, {
                method: 'POST',
                body: formData
            })

            setIsSaving(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible confirmar el recibo. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status === 409) {
                    setError({ isError: true, message: 'Otra persona actualizó esta cartilla. Se recargaron los datos: revisa las cantidades y confirma de nuevo.' })
                    props.onReload()
                } else if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible confirmar el recibo', serverResponse: response })
                } else {
                    setToReceive({})
                    props.onChanged(response)
                }
            }
        } catch (error) {
            console.error('fetchToReceiveRebarSheet error:', error)
            setIsSaving(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const fetchToDeleteRebarSheet = async () => {

        const received = rows.some((row) => row.received > 0)
        const text = `¿Eliminar la cartilla "${sheet.name}"? Se borran sus líneas y su historial${received ? ', incluidas las recepciones registradas' : ''}. Esta acción no se puede deshacer.`
        if (!window.confirm(text)) return

        setIsDeleting(true)
        setDeleteError({ isError: false })

        try {
            const request = await apiFetch(`/rebar-sheets/${sheet.id}`, {
                method: 'DELETE'
            })

            setIsDeleting(false)

            if (request.status === 204) {
                props.onDeleted()
            } else if (request.status === 500) {
                setDeleteError({ isError: true, message: 'El servidor tuvo un problema: no fue posible eliminar la cartilla. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (/used by elements/i.test(response.message ?? '')) {
                    setDeleteError({ isError: true, message: 'No se puede eliminar: la cartilla es la principal de un elemento o tiene piezas asignadas en el almacén. Cambia la cartilla del elemento o devuelve las piezas primero.' })
                } else if (/active order/i.test(response.message ?? '')) {
                    setDeleteError({ isError: true, message: 'No se puede eliminar: la cartilla tiene un pedido activo con la siderúrgica.' })
                    props.onReload()
                } else if (request.status === 403) {
                    setDeleteError({ isError: true, message: 'Solo un administrador del proyecto puede eliminar cartillas.' })
                } else {
                    setDeleteError({ isError: true, message: 'No fue posible eliminar la cartilla', serverResponse: response })
                }
            }
        } catch (error) {
            console.error('fetchToDeleteRebarSheet error:', error)
            setIsDeleting(false)
            setDeleteError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    return (
        <>
            {(canEdit || canDelete) && (
                <div className="sheet_actions">
                    {canEdit && (
                        <button
                            type="button"
                            className="edit_sheet"
                            onClick={() => props.onEdit()}
                            disabled={orderActive || isDeleting}
                            title={lockedTitle || 'Cambiar los datos y las líneas de la cartilla'}
                        >
                            ✎ Editar cartilla
                        </button>
                    )}
                    {canDelete && (
                        <button
                            type="button"
                            className="delete_sheet"
                            onClick={() => fetchToDeleteRebarSheet()}
                            disabled={orderActive || isDeleting}
                            title={lockedTitle || 'Eliminar la cartilla del proyecto'}
                        >
                            {isDeleting ? 'Eliminando...' : 'Eliminar cartilla'}
                        </button>
                    )}
                    {deleteError.isError && <p className="message error">{deleteError.message}</p>}
                </div>
            )}

            <SheetOrder
                sheet={sheet}
                project={project}
                canRequest={canReceive}
                canEditProject={canEditProject}
                onChanged={props.onChanged}
                onReload={props.onReload}
                onProjectChange={props.onProjectChange}
            />

            <div className="delivery">
                <img src={logo} alt="DL-NET" className="delivery_logo" />

                <div className="delivery_fields">
                    <span className="label">Fecha de entrega:</span>
                    <span className="pill">{formatDate(sheet.delivery_date)}</span>
                    <span className="label">Hora</span>
                    <span className="pill">{formatTime(sheet.delivery_date)}</span>

                    <span className="label">Obra:</span>
                    <span className="pill wide">{sheet.site || ''}</span>

                    <span className="label">Constructor:</span>
                    <span className="pill wide">{sheet.builder || ''}</span>

                    <span className="label">Entregado por:</span>
                    <span className="pill">{sheet.delivered_by || ''}</span>
                    <span className="label">email</span>
                    <span className="pill">{sheet.delivered_by_email || ''}</span>

                    <span className="label">Recibido por:</span>
                    <span className="pill">{sheet.received_by || ''}</span>
                    <span className="label">email</span>
                    <span className="pill">{sheet.received_by_email || ''}</span>
                </div>
            </div>

            {lines.length === 0 ? (
                <p className="message">Esta cartilla no tiene refuerzos</p>
            ) : (
                <table className="lines">
                    <thead>
                        <tr>
                            <th>Línea</th>
                            <th>Diámetro<br />No.</th>
                            <th>Dimensiones<br />[ m ]</th>
                            <th>Longitud<br />[ m ]</th>
                            <th>Peso<br />[ kg ]</th>
                            <th>Figura</th>
                            <th className="qty">Cantidad total<br />[ un ]</th>
                            <th className="qty">Recibidos<br />[ un ]</th>
                            <th className="qty">Peso recibido<br />[ kg ]</th>
                            <th className="qty">Máximos por recibir<br />[ un ]</th>
                            {canReceive && (
                                <th className="qty to_receive_header">Elementos a recibir<br />[ un ]</th>
                            )}
                            <th>Notas</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(({ line, lineId, quantity, received, remaining, invalid, unitWeight }, i) => (
                            <tr key={lineId}>
                                <td>{i + 1}</td>
                                <td>{line.diameter ?? '-'}</td>
                                <td className="dimensions">
                                    {(line.dimensions ?? []).map((d) => (
                                        <div key={d.label}>{d.label}= {d.value} {d.unit ?? 'm'}</div>
                                    ))}
                                </td>
                                <td>{line.length ?? '-'}</td>
                                <td>{line.weight ?? '-'}</td>
                                <td title={line.description}>
                                    {FIGURES_BY_CODE[line.figure]
                                        ? <FigureIcon code={line.figure} size={34} />
                                        : (line.figure ?? '-')}
                                </td>
                                <td className="qty">{quantity}</td>
                                <td className="qty">{received}</td>
                                <td className="qty">{kgNumber(unitWeight * Math.min(received, quantity))}</td>
                                <td className={`qty ${remaining === 0 ? 'done' : 'pending'}`}>{remaining}</td>
                                {canReceive && <td className="qty to_receive">
                                    {remaining === 0 ? '0' : (
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            value={toReceive[lineId] ?? ''}
                                            onChange={(e) => setLineToReceive(lineId, e.target.value, remaining)}
                                            className={invalid ? 'invalid' : ''}
                                            disabled={isSaving}
                                            aria-label={`Elementos a recibir, línea ${i + 1}`}
                                            title={invalid ? `Entero entre 0 y ${remaining}` : ''}
                                        />
                                    )}
                                </td>}
                                <td>{line.notes ?? ''}</td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot>
                        <tr>
                            <td colSpan={4}>Totales</td>
                            <td>{kgNumber(totals.weight)}</td>
                            <td />
                            <td className="qty">{totals.quantity}</td>
                            <td className="qty">{totals.received}</td>
                            <td className="qty">{kgNumber(totals.receivedKg)}</td>
                            <td className="qty" title={`${kgText(totals.remainingKg)} por recibir`}>
                                {totals.remaining}
                                <div className="kg_note">{kgText(totals.remainingKg)}</div>
                            </td>
                            {canReceive && (
                                <td className="qty">
                                    {totals.toReceive}
                                    {totals.toReceive > 0 && <div className="kg_note">{kgText(totals.toReceiveKg)}</div>}
                                </td>
                            )}
                            <td />
                        </tr>
                    </tfoot>
                </table>
            )}

            {lines.length > 0 && canReceive && (
                <div className="reception_actions">
                    {hasInvalid && (
                        <p className="message error">Algunas cantidades superan lo que queda por recibir (otra persona registró una entrega). Corrígelas antes de confirmar.</p>
                    )}
                    {error.isError && <p className="message error">{error.message}</p>}

                    {hasInput && (
                        <p className="reception_total">
                            A recibir: <strong>{totals.toReceive} un</strong> · <strong>{kgText(totals.toReceiveKg)}</strong>
                        </p>
                    )}

                    <div className="buttons">
                        <button
                            type="button"
                            className="cancel"
                            onClick={() => {
                                setToReceive({})
                                setError({ isError: false })
                            }}
                            disabled={isSaving || !hasTyped}
                        >
                            Cancelar
                        </button>
                        <button
                            type="button"
                            className="confirm"
                            onClick={() => fetchToReceiveRebarSheet()}
                            disabled={isSaving || hasInvalid || !hasInput}
                        >
                            {isSaving ? 'Guardando...' : 'Confirmar recibo'}
                        </button>
                    </div>
                </div>
            )}

            <MovementHistory
                sheet={sheet}
                canRevert={canRevert}
                onChanged={props.onChanged}
                onReload={props.onReload}
            />
        </>
    )
}

export default RebarSheetDetail
