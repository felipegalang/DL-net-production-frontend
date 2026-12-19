import React, { useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { millRoleLabel } from '../steelMills/millRoles';
import { formatKg, todayISO, translateOrderError } from './millOrderFormat';


// Plant, committed date and responsible of an order.
//   mode 'accept'  accepts an order that was sent      POST /mill-orders/:id/accept
//   mode 'edit'    changes them while it is in process  PUT /mill-orders/:id (only what changed)
function OrderPlanForm(props) {

    //From props
    const order = props.order       // GET /mill-orders/:id
    const me = props.me             // GET /users/me
    const mode = props.mode         // 'accept' | 'edit'
    // props.onSaved(order), props.onCancel(), props.onReload()

    const activePlants = order.plants.filter((plant) => plant.is_active)
    const amAssignable = order.assignable.some((gestor) => gestor.id === me.id)

    // Accepting: suggest a plant that delivers to the city and has everything
    const suggestedPlant = activePlants.find((p) => p.covers && p.shortages.length === 0)
        ?? activePlants.find((p) => p.covers)
        ?? activePlants[0]
    const suggestedDate = order.requested_delivery_date && order.requested_delivery_date >= todayISO()
        ? order.requested_delivery_date
        : todayISO()

    const initial = mode === 'accept'
        ? { plantId: suggestedPlant?.id ?? '', date: suggestedDate, assignedTo: amAssignable ? me.id : '' }
        : { plantId: order.plant_id ?? '', date: order.committed_delivery_date ?? '', assignedTo: order.assigned_to ?? '' }

    const [plantId, setPlantId] = useState(initial.plantId)
    const [date, setDate] = useState(initial.date)
    const [assignedTo, setAssignedTo] = useState(initial.assignedTo)

    //To show Components
    const [isSaving, setIsSaving] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToSaveOrderPlan = async () => {

        setIsSaving(true)
        setError({ isError: false })

        const assignedValue = assignedTo === '' ? null : Number(assignedTo)
        const formData = mode === 'accept'
            ? {
                "plant_id": Number(plantId),
                "committed_delivery_date": date,
                "assigned_to": assignedValue,
                "version": order.version
            }
            : {
                ...(Number(plantId) !== order.plant_id ? { "plant_id": Number(plantId) } : {}),
                ...(date !== order.committed_delivery_date ? { "committed_delivery_date": date } : {}),
                ...(assignedValue !== order.assigned_to ? { "assigned_to": assignedValue } : {}),
                "version": order.version
            }

        try {
            const request = await apiFetch(mode === 'accept' ? `/mill-orders/${order.id}/accept` : `/mill-orders/${order.id}`, {
                method: mode === 'accept' ? 'POST' : 'PUT',
                body: formData
            })

            setIsSaving(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible guardar el pedido. Intenta de nuevo.' })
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
            console.error('fetchToSaveOrderPlan error:', error)
            setIsSaving(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const handleSubmit = (e) => {
        e.preventDefault()
        if (plantId === '') {
            setError({ isError: true, message: 'Elige la planta.' })
            return
        }
        if (!date) {
            setError({ isError: true, message: 'Elige la fecha comprometida.' })
            return
        }
        fetchToSaveOrderPlan()
    }

    // "Planta 1 · falta #3: 34,84 kg · no despacha a Bogotá"
    const plantLabel = (plant) => [
        plant.name,
        plant.shortages.length === 0
            ? 'disponibilidad completa'
            : `falta ${plant.shortages.map((s) => `${s.diameter}: ${formatKg(s.required_kg - s.available_kg)} kg`).join(', ')}`,
        plant.covers ? null : `no despacha a ${order.project.city ?? 'la ciudad de la obra'}`
    ].filter(Boolean).join(' · ')


    return (
        <form className="order_plan_form" onSubmit={handleSubmit}>
            <h4>{mode === 'accept' ? 'Aceptar pedido' : 'Modificar pedido'}</h4>

            {activePlants.length === 0 ? (
                <p className="message error">La siderúrgica no tiene plantas activas. Crea o activa una planta para aceptar pedidos.</p>
            ) : (
                <div className="order_plan_fields">
                    <label className="order_field">
                        Planta
                        <select value={plantId} onChange={(e) => setPlantId(e.target.value)} disabled={isSaving}>
                            {plantId === '' && <option value="">Elige una planta</option>}
                            {activePlants.map((plant) => (
                                <option key={plant.id} value={plant.id}>{plantLabel(plant)}</option>
                            ))}
                        </select>
                    </label>

                    <label className="order_field">
                        Fecha comprometida
                        <input
                            type="date"
                            value={date}
                            min={todayISO()}
                            onChange={(e) => setDate(e.target.value)}
                            disabled={isSaving}
                            required
                        />
                    </label>

                    <label className="order_field">
                        Responsable
                        <select value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} disabled={isSaving}>
                            <option value="">Sin responsable</option>
                            {order.assignable.map((gestor) => (
                                <option key={gestor.id} value={gestor.id}>
                                    {gestor.name ?? gestor.email} ({millRoleLabel(gestor.mill_role)})
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
            )}

            {error.isError && <p className="message error" role="alert">{error.message}</p>}

            <div className="order_buttons">
                <button type="button" className="cancel" onClick={() => props.onCancel()} disabled={isSaving}>
                    Cancelar
                </button>
                <button type="submit" className="confirm" disabled={isSaving || activePlants.length === 0}>
                    {isSaving ? 'Guardando...' : mode === 'accept' ? 'Aceptar pedido' : 'Guardar cambios'}
                </button>
            </div>
        </form>
    )
}

export default OrderPlanForm
