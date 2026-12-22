import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { translateMillError } from '../steelMills/millRoles';
import { canHandleOrders } from '../millOrders/millOrderFormat';
import PlantSchedule from './PlantSchedule';
import '../projectMembers/projectMembers.css';
import '../steelMills/steelMills.css';
import '../steelMills/machines.css';
import './schedule.css';


// "Producción" tab: how busy the machines of each plant are, the availability
// of the plant and the orders to schedule. Any gestor of the mill sees it;
// mill_admin and production reserve and cancel ranges.
function ProductionPanel(props) {

    //From props
    const me = props.me                 // GET /users/me
    const mills = props.mills           // super user: every mill

    const [millId, setMillId] = useState(me.is_superuser ? null : me.steel_mill_id)
    const [plants, setPlants] = useState([])
    const [plantId, setPlantId] = useState(null)

    //To show Components
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetPlants = async () => {

        setIsLoading(true)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/steel-mills/${millId}/plants`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar las plantas. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateMillError(response.message), serverResponse: response })
                } else {
                    setPlants(response)
                    // Keep the plant chosen if it is still there; else the first active one with machines
                    const keep = response.find((p) => p.id === plantId)
                    const first = response.find((p) => p.is_active && p.machines.length > 0) ?? response[0]
                    setPlantId((keep ?? first)?.id ?? null)
                }
            }
        } catch (error) {
            console.error('fetchToGetPlants error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    // Super user: the first mill once the list arrives
    useEffect(() => {
        if (me.is_superuser && millId === null && mills.length > 0) setMillId(mills[0].id)
    }, [mills])

    useEffect(() => {
        if (millId !== null) fetchToGetPlants()
    }, [millId])


    const plant = plants.find((p) => p.id === plantId)


    return (
        <div className="members_panel production_panel">
            <div className="members_header">
                <h2>Producción</h2>
                <div className="production_pickers">
                    {me.is_superuser && (
                        <select value={millId ?? ''} onChange={(e) => setMillId(Number(e.target.value))} aria-label="Siderúrgica">
                            {mills.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                        </select>
                    )}
                    {plants.length > 1 && (
                        <div className="range_buttons" role="tablist" aria-label="Planta">
                            {plants.map((p) => (
                                <button
                                    key={p.id}
                                    type="button"
                                    className={p.id === plantId ? 'selected' : ''}
                                    onClick={() => setPlantId(p.id)}
                                >
                                    {p.name}{!p.is_active ? ' (inactiva)' : ''}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}

            {isLoading && plants.length === 0 && <p className="members_message">Cargando plantas...</p>}

            {!isLoading && millId !== null && plants.length === 0 && !error.isError && (
                <p className="members_message">Esta siderúrgica aún no tiene plantas. Créalas en la pestaña Siderúrgica.</p>
            )}

            {plant && plant.machines.length === 0 && (
                <p className="members_notice warning">
                    {plant.name} aún no tiene máquinas. Agrégalas en la pestaña Siderúrgica (Máquinas de la planta) con sus refuerzos,
                    eficiencia y turno, para ver su ocupación y programar los pedidos.
                </p>
            )}

            {plant && plant.machines.length > 0 && (
                <PlantSchedule
                    key={plant.id}
                    plant={plant}
                    canReserve={canHandleOrders(me, millId)}
                    alwaysOpen
                />
            )}
        </div>
    )
}

export default ProductionPanel
