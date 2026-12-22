import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import ScheduleTimeline from './ScheduleTimeline';
import ScheduleOrders from './ScheduleOrders';
import ScheduleAvailability from './ScheduleAvailability';
import { todayColombia, translateScheduleError } from './scheduleFormat';
import './schedule.css';


const RANGES = [7, 14, 28]


// Production schedule of a plant (GET /plants/:id/schedule): how busy each
// machine is and the accepted orders, in chronological order, with the latest
// time to start each reinforcement. Reservations: mill_admin and production.
function PlantSchedule(props) {

    //From props
    const plant = props.plant
    const canReserve = props.canReserve
    const alwaysOpen = Boolean(props.alwaysOpen)   // Producción tab: open, without the collapse button

    const [schedule, setSchedule] = useState(null)
    const [from, setFrom] = useState(todayColombia())
    const [days, setDays] = useState(14)

    //To show Components
    const [isOpen, setIsOpen] = useState(alwaysOpen)
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetSchedule = async () => {

        setIsLoading(true)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/plants/${plant.id}/schedule?from=${from}&days=${days}`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al calcular la programación. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateScheduleError(response), serverResponse: response })
                } else {
                    setSchedule(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetSchedule error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    // Open, other range or the machines of the plant changed
    useEffect(() => {
        if (isOpen) fetchToGetSchedule()
    }, [isOpen, from, days, plant])


    return (
        <div className="plant_schedule">
            <div className="plant_coverage_header">
                {alwaysOpen ? (
                    <h4 className="schedule_title">Disponibilidad de {plant.name}</h4>
                ) : (
                    <h4>
                        <button type="button" className="collapse_button" onClick={() => setIsOpen(!isOpen)} aria-expanded={isOpen}>
                            {isOpen ? '▾' : '▸'} Programación de producción
                        </button>
                    </h4>
                )}
                {isOpen && (
                    <div className="schedule_controls">
                        <label>
                            Desde
                            <input type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} />
                        </label>
                        <div className="range_buttons" role="group" aria-label="Días a mostrar">
                            {RANGES.map((n) => (
                                <button key={n} type="button" className={days === n ? 'selected' : ''} onClick={() => setDays(n)}>
                                    {n} días
                                </button>
                            ))}
                        </div>
                        <button type="button" className="secondary_button" onClick={() => fetchToGetSchedule()} disabled={isLoading}>
                            {isLoading ? 'Calculando...' : 'Actualizar'}
                        </button>
                    </div>
                )}
            </div>

            {isOpen && (
                <>
                    {error.isError && <p className="members_error" role="alert">{error.message}</p>}

                    {!schedule && isLoading && <p className="members_message">Calculando la programación...</p>}

                    {schedule && (
                        <>
                            <ScheduleAvailability schedule={schedule} />

                            <h4 className="schedule_subtitle">Ocupación de las máquinas por día</h4>
                            <ScheduleTimeline schedule={schedule} />

                            <h4 className="schedule_subtitle">Pedidos por fecha de entrega</h4>
                            <p className="hint">
                                El tiempo límite es la hora más tarde a la que debe empezar la máquina para terminar antes del día de entrega
                                comprometido, saltando el tiempo ya reservado. Se calcula en orden cronológico: los pedidos que se entregan
                                antes apartan primero su tiempo sugerido. Una reserva bloquea ese rango de la máquina hasta que se cancele.
                            </p>
                            <ScheduleOrders
                                orders={schedule.orders}
                                canReserve={canReserve}
                                onChanged={() => fetchToGetSchedule()}
                            />
                        </>
                    )}
                </>
            )}
        </div>
    )
}

export default PlantSchedule
