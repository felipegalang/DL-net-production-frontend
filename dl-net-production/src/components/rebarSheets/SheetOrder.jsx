import React, { useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import {
    CAN_CANCEL_STATUSES, CAN_SEND_STATUSES, formatDay, formatKg, millStatusLabel, translateOrderError
} from '../millOrders/millOrderFormat';
import SendOrderForm from './SendOrderForm';
import './sheetOrder.css';


// Order of a rebar sheet to a steel mill, as the customer sees it: its state,
// the mill, plant and dates, and the buttons to send it (or send it again
// after a rejection or cancellation) and to cancel it before production.
function SheetOrder(props) {

    //From props
    const sheet = props.sheet                       // full rebar sheet
    const project = props.project
    const canRequest = props.canRequest             // permission request_sheets
    const canEditProject = props.canEditProject     // permission admin
    // props.onChanged(sheet)           order sent or cancelled
    // props.onReload()                 reload the rebar sheet (conflicts)
    // props.onProjectChange(project)   the project city was saved

    const status = sheet.mill_status ?? null
    const label = millStatusLabel(status)
    const canSend = canRequest && CAN_SEND_STATUSES.includes(status)
    const canCancel = canRequest && CAN_CANCEL_STATUSES.includes(status)

    const [reason, setReason] = useState('')

    //To show Components
    const [isSending, setIsSending] = useState(false)       // send form open
    const [isConfirmingCancel, setIsConfirmingCancel] = useState(false)
    const [isSaving, setIsSaving] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToCancelOrder = async () => {

        setIsSaving(true)
        setError({ isError: false })

        const formData = {
            "reason": reason.trim(),
            "version": sheet.version
        }

        try {
            const request = await apiFetch(`/rebar-sheets/${sheet.id}/cancel-order`, {
                method: 'POST',
                body: formData
            })

            setIsSaving(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible cancelar el pedido. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status === 409) {
                    setError({ isError: true, message: translateOrderError(response.message), serverResponse: response })
                    setIsConfirmingCancel(false)
                    props.onReload()
                } else if (request.status > 300) {
                    setError({ isError: true, message: translateOrderError(response.message), serverResponse: response })
                } else {
                    setIsConfirmingCancel(false)
                    setReason('')
                    props.onChanged(response)
                }
            }
        } catch (error) {
            console.error('fetchToCancelOrder error:', error)
            setIsSaving(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    // Nothing to show: never sent and the user cannot send it
    if (status === null && !canSend) return null

    if (isSending) {
        return (
            <SendOrderForm
                sheet={sheet}
                project={project}
                canEditProject={canEditProject}
                onSent={(updated) => {
                    setIsSending(false)
                    props.onChanged(updated)
                }}
                onCancel={() => setIsSending(false)}
                onReload={() => props.onReload()}
                onProjectChange={(newProject) => props.onProjectChange(newProject)}
            />
        )
    }

    return (
        <div className={`sheet_order ${label.tone}`}>
            {status === null ? (
                <p className="order_intro">Esta cartilla todavía no se ha enviado a una siderúrgica.</p>
            ) : (
                <>
                    <div className="order_status">
                        <span className={`order_badge ${label.tone}`}>{label.text}</span>
                        <span className="order_status_text">{label.description}</span>
                    </div>

                    <dl className="order_info">
                        <div><dt>Siderúrgica</dt><dd>{sheet.steel_mill_name ?? '-'}</dd></div>
                        <div><dt>Fecha solicitada</dt><dd>{formatDay(sheet.requested_delivery_date)}</dd></div>
                        <div><dt>Fecha comprometida</dt><dd>{formatDay(sheet.committed_delivery_date)}</dd></div>
                        <div><dt>Planta</dt><dd>{sheet.plant_name ?? '-'}</dd></div>
                        <div><dt>Responsable</dt><dd>{sheet.assigned_to_name ?? sheet.assigned_to_email ?? '-'}</dd></div>
                        <div><dt>Peso total</dt><dd>{sheet.total_weight_kg !== null ? `${formatKg(sheet.total_weight_kg)} kg` : '-'}</dd></div>
                    </dl>

                    {status === 'rejected' && sheet.rejection_reason && (
                        <p className="order_reason">Motivo del rechazo: {sheet.rejection_reason}</p>
                    )}
                    {status === 'rejected' && canSend && (
                        <p className="order_hint">Puedes ajustar la cartilla y enviarla de nuevo, a la misma u otra siderúrgica.</p>
                    )}
                </>
            )}

            {error.isError && <p className="message error" role="alert">{error.message}</p>}

            {isConfirmingCancel ? (
                <div className="order_cancel">
                    <label>
                        Motivo de la cancelación (opcional)
                        <input
                            type="text"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            disabled={isSaving}
                            maxLength={500}
                        />
                    </label>
                    <div className="order_buttons">
                        <button type="button" className="cancel" onClick={() => setIsConfirmingCancel(false)} disabled={isSaving}>
                            No
                        </button>
                        <button type="button" className="danger" onClick={() => fetchToCancelOrder()} disabled={isSaving}>
                            {isSaving ? 'Cancelando...' : 'Cancelar pedido'}
                        </button>
                    </div>
                </div>
            ) : (canSend || canCancel) && (
                <div className="order_buttons">
                    {canCancel && (
                        <button type="button" className="danger_outline" onClick={() => setIsConfirmingCancel(true)}>
                            Cancelar pedido
                        </button>
                    )}
                    {canSend && (
                        <button type="button" className="confirm" onClick={() => setIsSending(true)}>
                            {status === null ? 'Enviar a siderúrgica' : 'Enviar de nuevo'}
                        </button>
                    )}
                </div>
            )}
        </div>
    )
}

export default SheetOrder
