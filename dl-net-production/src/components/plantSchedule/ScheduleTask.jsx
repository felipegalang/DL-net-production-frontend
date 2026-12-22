import React, { useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import FigureIcon from '../rebarSheetEditor/FigureIcon';
import { formatNumber, reinforcementName } from '../steelMills/machines';
import {
    formatDateTime, formatHours, formatRange, fromLocalInput, toLocalInput, translateScheduleError
} from './scheduleFormat';


// One reinforcement (figure + diameter) of an order in the schedule: its
// reservation, or the machines that can make it with the latest start to be
// on time and the earliest possible start. The production gestor reserves a
// range of a machine here, or cancels the reservation.
function ScheduleTask(props) {

    //From props
    const order = props.order
    const task = props.task
    const canReserve = props.canReserve     // mill_admin, production
    // props.onChanged()                    reload the schedule

    // Custom start per machine: { [machineId]: 'YYYY-MM-DDTHH:MM' }
    const [customStart, setCustomStart] = useState({})

    //To show Components
    const [isSaving, setIsSaving] = useState(false)
    const [openCustom, setOpenCustom] = useState(null)      // machine id

    const [error, setError] = useState({
        isError: false
    })


    const fetchToReserve = async (machineId, startsAt) => {

        setIsSaving(true)
        setError({ isError: false })

        const formData = {
            "rebar_sheet_id": order.id,
            "figure_code": task.figure_code,
            "diameter": task.diameter,
            "starts_at": startsAt
        }

        try {
            const request = await apiFetch(`/machines/${machineId}/reservations`, {
                method: 'POST',
                body: formData
            })

            setIsSaving(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al reservar la máquina. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateScheduleError(response), serverResponse: response })
                } else {
                    setOpenCustom(null)
                    props.onChanged()
                }
            }
        } catch (error) {
            console.error('fetchToReserve error:', error)
            setIsSaving(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const fetchToCancelReservation = async () => {

        setIsSaving(true)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/reservations/${task.reservation.id}/cancel`, {
                method: 'POST',
                body: {}
            })

            setIsSaving(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cancelar la reserva. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateScheduleError(response), serverResponse: response })
                } else {
                    props.onChanged()
                }
            }
        } catch (error) {
            console.error('fetchToCancelReservation error:', error)
            setIsSaving(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const cancel = () => {
        const r = task.reservation
        if (window.confirm(`¿Cancelar la reserva de ${r.machine_name} (${formatRange(r.starts_at, r.ends_at)})? El rango queda libre para otros pedidos.`)) {
            fetchToCancelReservation()
        }
    }

    const reserveCustom = (machineId) => {
        const value = customStart[machineId]
        if (!value) {
            setError({ isError: true, message: 'Escribe la fecha y hora de inicio.' })
            return
        }
        fetchToReserve(machineId, fromLocalInput(value))
    }

    const reservation = task.reservation


    return (
        <tr className={`schedule_task ${reservation ? 'reserved' : ''}`}>
            <td className="figure_col">
                <FigureIcon code={task.figure_code} size={24} />
                <span>
                    <strong>{task.figure_code} {task.diameter ?? ''}</strong>
                    <small>{reinforcementName(task.figure_code)}</small>
                </span>
            </td>
            <td>{formatNumber(task.weight_kg)} kg</td>
            <td className="task_plan">
                {reservation ? (
                    <div className="task_reservation">
                        <span className={`badge ${reservation.late ? 'late' : 'ok'}`}>
                            {reservation.late ? 'Reservado, termina tarde' : 'Reservado'}
                        </span>
                        <span>
                            <strong>{reservation.machine_name}</strong> · {formatRange(reservation.starts_at, reservation.ends_at)} · {formatHours(reservation.hours)}
                        </span>
                        {canReserve && (
                            <button type="button" className="link_button danger_link" onClick={cancel} disabled={isSaving}>
                                Cancelar reserva
                            </button>
                        )}
                    </div>
                ) : task.options.length === 0 ? (
                    <span className="badge late">Ninguna máquina activa opera este refuerzo en ese diámetro</span>
                ) : (
                    <ul className="task_options">
                        {task.options.map((option) => (
                            <li key={option.machine_id} className={option.late ? 'late' : ''}>
                                <div className="option_text">
                                    <strong>{option.machine_name}</strong>
                                    {option.machine_id === task.recommended_machine_id && <span className="badge recommended">Recomendada</span>}
                                    <span className="muted"> · {formatHours(option.hours)} a {formatNumber(option.kg_per_hour)} kg/h</span>
                                    <br />
                                    {option.late ? (
                                        <span className="late_text">
                                            No alcanza a terminar a tiempo. Lo antes posible: {formatRange(option.earliest_start, option.earliest_end)}
                                        </span>
                                    ) : (
                                        <span>
                                            Empezar a más tardar: <strong>{formatDateTime(option.latest_start)}</strong>
                                            <span className="muted"> (termina {formatDateTime(option.latest_end)}) · Lo antes posible: {formatDateTime(option.earliest_start)}</span>
                                        </span>
                                    )}
                                </div>

                                {canReserve && (
                                    <div className="option_actions">
                                        {!option.late && (
                                            <button type="button" onClick={() => fetchToReserve(option.machine_id, option.latest_start)} disabled={isSaving}>
                                                Reservar al límite
                                            </button>
                                        )}
                                        {option.earliest_start && (
                                            <button type="button" onClick={() => fetchToReserve(option.machine_id, option.earliest_start)} disabled={isSaving}>
                                                Lo antes posible
                                            </button>
                                        )}
                                        {openCustom === option.machine_id ? (
                                            <span className="custom_start">
                                                <input
                                                    type="datetime-local"
                                                    value={customStart[option.machine_id] ?? toLocalInput(option.earliest_start ?? Date.now())}
                                                    onChange={(e) => setCustomStart({ ...customStart, [option.machine_id]: e.target.value })}
                                                    disabled={isSaving}
                                                    aria-label={`Inicio en ${option.machine_name}`}
                                                />
                                                <button
                                                    type="button"
                                                    className="primary"
                                                    onClick={() => reserveCustom(option.machine_id)}
                                                    disabled={isSaving}
                                                >
                                                    Reservar
                                                </button>
                                            </span>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setCustomStart({ ...customStart, [option.machine_id]: toLocalInput(option.latest_start ?? option.earliest_start ?? Date.now()) })
                                                    setOpenCustom(option.machine_id)
                                                }}
                                                disabled={isSaving}
                                            >
                                                Otra hora...
                                            </button>
                                        )}
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                )}

                {error.isError && <p className="members_error" role="alert">{error.message}</p>}
            </td>
        </tr>
    )
}

export default ScheduleTask
