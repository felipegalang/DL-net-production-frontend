import React, { useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { translateOrderError } from './millOrderFormat';


// Rejects an order with a reason the customer will see (POST /mill-orders/:id/reject)
function RejectOrderForm(props) {

    //From props
    const order = props.order       // GET /mill-orders/:id
    // props.onSaved(order), props.onCancel(), props.onReload()

    const [reason, setReason] = useState('')

    //To show Components
    const [isSaving, setIsSaving] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToRejectOrder = async () => {

        setIsSaving(true)
        setError({ isError: false })

        const formData = {
            "reason": reason.trim(),
            "version": order.version
        }

        try {
            const request = await apiFetch(`/mill-orders/${order.id}/reject`, {
                method: 'POST',
                body: formData
            })

            setIsSaving(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible rechazar el pedido. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status === 409) {
                    setError({ isError: true, message: translateOrderError(response.message), serverResponse: response })
                    props.onReload()
                } else if (request.status > 300) {
                    setError({ isError: true, message: translateOrderError(response.message), serverResponse: response })
                } else {
                    props.onSaved(response)
                }
            }
        } catch (error) {
            console.error('fetchToRejectOrder error:', error)
            setIsSaving(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const handleSubmit = (e) => {
        e.preventDefault()
        if (!reason.trim()) {
            setError({ isError: true, message: 'Escribe el motivo del rechazo: el cliente lo verá.' })
            return
        }
        fetchToRejectOrder()
    }


    return (
        <form className="order_plan_form" onSubmit={handleSubmit}>
            <h4>Rechazar pedido</h4>

            <label className="order_field">
                Motivo (el cliente lo verá)
                <textarea
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    disabled={isSaving}
                    maxLength={1000}
                    autoFocus
                />
            </label>

            {error.isError && <p className="message error" role="alert">{error.message}</p>}

            <div className="order_buttons">
                <button type="button" className="cancel" onClick={() => props.onCancel()} disabled={isSaving}>
                    Cancelar
                </button>
                <button type="submit" className="danger" disabled={isSaving}>
                    {isSaving ? 'Rechazando...' : 'Rechazar pedido'}
                </button>
            </div>
        </form>
    )
}

export default RejectOrderForm
