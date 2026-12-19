import React, { useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { NEXT_STATUS, translateOrderError } from './millOrderFormat';
import OrderPlanForm from './OrderPlanForm';
import RejectOrderForm from './RejectOrderForm';


// What a gestor with the 'orders' level can do with an order, by state:
//   sent           accept (plant, date, responsible) or reject
//   accepted       start production, modify, reject
//   in_production  mark ready, modify
//   ready          modify
function MillOrderActions(props) {

    //From props
    const order = props.order       // GET /mill-orders/:id
    const me = props.me
    // props.onChanged(order), props.onReload()

    const status = order.mill_status
    const next = NEXT_STATUS[status]
    const canAccept = status === 'sent'
    const canReject = ['sent', 'accepted'].includes(status)
    const canModify = ['accepted', 'in_production', 'ready'].includes(status)

    //To show Components
    const [form, setForm] = useState(null)      // null | 'accept' | 'edit' | 'reject'
    const [isSaving, setIsSaving] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToAdvanceOrder = async () => {

        setIsSaving(true)
        setError({ isError: false })

        const formData = {
            "status": next.status,
            "version": order.version
        }

        try {
            const request = await apiFetch(`/mill-orders/${order.id}/status`, {
                method: 'POST',
                body: formData
            })

            setIsSaving(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible cambiar el estado. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status === 409) {
                    setError({ isError: true, message: translateOrderError(response.message), serverResponse: response })
                    props.onReload()
                } else if (request.status > 300) {
                    setError({ isError: true, message: translateOrderError(response.message), serverResponse: response })
                } else {
                    props.onChanged(response)
                }
            }
        } catch (error) {
            console.error('fetchToAdvanceOrder error:', error)
            setIsSaving(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const saved = (newOrder) => {
        setForm(null)
        props.onChanged(newOrder)
    }


    if (form === 'accept' || form === 'edit') {
        return (
            <OrderPlanForm
                order={order}
                me={me}
                mode={form}
                onSaved={saved}
                onCancel={() => setForm(null)}
                onReload={() => props.onReload()}
            />
        )
    }

    if (form === 'reject') {
        return (
            <RejectOrderForm
                order={order}
                onSaved={saved}
                onCancel={() => setForm(null)}
                onReload={() => props.onReload()}
            />
        )
    }

    if (!canAccept && !canReject && !canModify && !next) return null

    return (
        <div className="order_actions">
            {error.isError && <p className="message error" role="alert">{error.message}</p>}

            <div className="order_buttons">
                {canReject && (
                    <button type="button" className="danger_outline" onClick={() => setForm('reject')} disabled={isSaving}>
                        Rechazar
                    </button>
                )}
                {canModify && (
                    <button type="button" className="secondary" onClick={() => setForm('edit')} disabled={isSaving}>
                        Modificar planta, fecha o responsable
                    </button>
                )}
                {canAccept && (
                    <button type="button" className="confirm" onClick={() => setForm('accept')}>
                        Aceptar
                    </button>
                )}
                {next && (
                    <button type="button" className="confirm" onClick={() => fetchToAdvanceOrder()} disabled={isSaving}>
                        {isSaving ? 'Guardando...' : next.action}
                    </button>
                )}
            </div>
        </div>
    )
}

export default MillOrderActions
