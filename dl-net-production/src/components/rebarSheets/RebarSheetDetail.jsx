import React, { useState } from 'react'
import logo from '../../assets/images/DLNet logo.png';
import FigureIcon from '../rebarSheetEditor/FigureIcon';
import { FIGURES_BY_CODE } from '../rebarSheetEditor/figures';
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { formatDate, formatTime, parseCount } from './rebarSheetFormat';
import MovementHistory from './MovementHistory';
import SheetOrder from './SheetOrder';


// Rebar sheet panel: order to a steel mill, delivery data, reinforcement lines
// with their reception ("Elementos a recibir") and the movement history.
function RebarSheetDetail(props) {

    //From props
    const sheet = props.sheet               // full rebar sheet
    const canReceive = props.canReceive     // permission request_sheets
    const canRevert = props.canRevert       // permission revert_movements
    const project = props.project           // project of the rebar sheet
    const canEditProject = props.canEditProject   // permission admin (project city)
    // props.onChanged(sheet), props.onReload(), props.onProjectChange(project)

    // reinforcements: { lines: [{ id, diameter, dimensions: [{ label, value }], length, weight, figure, quantity, notes }] }
    // reinforcements_status: { [lineId]: { received } }
    const lines = Array.isArray(sheet.reinforcements?.lines) ? sheet.reinforcements.lines : []
    const status = sheet.reinforcements_status ?? {}

    // "Elementos a recibir" typed per line, as text: { [lineId]: "5" }
    const [toReceive, setToReceive] = useState({})

    //To show Components
    const [isSaving, setIsSaving] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const rows = lines.map((line, i) => {
        const lineId = String(line.id ?? i + 1)
        const quantity = Number(line.quantity ?? 0)
        const received = Number(status[lineId]?.received ?? 0)
        const remaining = Math.max(quantity - received, 0)
        const count = parseCount(toReceive[lineId] ?? '')
        // Can still happen if the data was reloaded and less is pending now
        const invalid = Number.isNaN(count) || count > remaining
        return { line, lineId, quantity, received, remaining, count, invalid }
    })

    const hasInvalid = rows.some((row) => row.invalid)
    const hasInput = rows.some((row) => !row.invalid && row.count > 0)
    const hasTyped = Object.values(toReceive).some((text) => text.trim() !== '')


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


    return (
        <>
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
                            <th className="qty">Máximos por recibir<br />[ un ]</th>
                            {canReceive && (
                                <th className="qty to_receive_header">Elementos a recibir<br />[ un ]</th>
                            )}
                            <th>Notas</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(({ line, lineId, quantity, received, remaining, invalid }, i) => (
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
                </table>
            )}

            {lines.length > 0 && canReceive && (
                <div className="reception_actions">
                    {hasInvalid && (
                        <p className="message error">Algunas cantidades superan lo que queda por recibir (otra persona registró una entrega). Corrígelas antes de confirmar.</p>
                    )}
                    {error.isError && <p className="message error">{error.message}</p>}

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
