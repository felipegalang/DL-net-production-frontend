import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import ScheduleTimeline from './ScheduleTimeline';
import ScheduleAvailability from './ScheduleAvailability';
import ScheduleTask from './ScheduleTask';
import { deadlineLabel, todayColombia, translateScheduleError } from './scheduleFormat';
import '../millOrders/millOrders.css';
import './schedule.css';


const DAY = 24 * 3600 * 1000

// Machines of the plant in the order view: from today until a few days after
// the committed delivery date (7 to 60 days)
const daysUntil = (committedDate) => {
    if (!committedDate) return 14
    const days = Math.ceil((Date.parse(`${committedDate.slice(0, 10)}T00:00:00-05:00`) - Date.now()) / DAY) + 3
    return Math.min(Math.max(days, 7), 60)
}

// Start of the plan of a task in a machine: 'latest' (latest start to be on
// time, or the earliest if it is late anyway) or 'earliest'
const startFor = (option, mode) => (
    mode === 'latest' && !option.late ? option.latest_start : option.earliest_start
)

// Machine of a task: 'latest' the recommended one (most slack); 'earliest'
// the one that finishes first
const optionFor = (task, mode) => {
    if (mode === 'latest') return task.options.find((o) => o.machine_id === task.recommended_machine_id)
    return task.options
        .filter((o) => o.earliest_end)
        .reduce((a, b) => (a && a.earliest_end <= b.earliest_end ? a : b), null)
}


// Production plan of one order (accepted or in production) in the machines of
// its plant: state of the machines that can make its reinforcements and, per
// reinforcement, the machine and time to operate it. mill_admin and production
// reserve the time of the machines here, one by one or all at once.
function OrderMachinePlan(props) {

    //From props
    const order = props.order           // GET /mill-orders/:id
    const canReserve = props.canReserve
    // props.onChanged()                (optional) a reservation was made or cancelled

    const [schedule, setSchedule] = useState(null)
    const [days, setDays] = useState(daysUntil(order.committed_delivery_date))

    //To show Components
    const [isLoading, setIsLoading] = useState(false)
    const [isReservingAll, setIsReservingAll] = useState(false)
    const [showOthers, setShowOthers] = useState(false)    // timeline: all the machines of the plant

    const [error, setError] = useState({
        isError: false
    })


    // Returns the schedule (also kept in state) to chain the reservations
    const fetchToGetSchedule = async () => {

        setIsLoading(true)

        try {
            const request = await apiFetch(`/plants/${order.plant_id}/schedule?from=${todayColombia()}&days=${days}`, {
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
                    return response
                }
            }
        } catch (error) {
            console.error('fetchToGetSchedule error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
        return null
    }


    // Returns true if the machine was reserved
    const fetchToReserve = async (task, option, startsAt) => {

        const formData = {
            "rebar_sheet_id": order.id,
            "figure_code": task.figure_code,
            "diameter": task.diameter,
            "starts_at": startsAt
        }

        try {
            const request = await apiFetch(`/machines/${option.machine_id}/reservations`, {
                method: 'POST',
                body: formData
            })

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al reservar la máquina. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({
                        isError: true,
                        message: `${task.figure_code} ${task.diameter ?? ''} en ${option.machine_name}: ${translateScheduleError(response)}`,
                        serverResponse: response
                    })
                } else {
                    return true
                }
            }
        } catch (error) {
            console.error('fetchToReserve error:', error)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
        return false
    }


    //Functions
    const reload = async () => {
        setError({ isError: false })
        await fetchToGetSchedule()
        if (props.onChanged) props.onChanged()
    }

    // Reserves every pending reinforcement in its recommended machine, one by
    // one: the plan is recalculated after each reservation, so the next one
    // starts from the free time that is left.
    const reserveAll = async (mode) => {
        const text = mode === 'latest'
            ? 'cada refuerzo en su máquina recomendada, a la hora límite para empezar'
            : 'cada refuerzo lo antes posible, en la máquina que termine primero'
        if (!window.confirm(`¿Reservar ${text}? Los rangos quedan bloqueados hasta que se cancelen.`)) return

        setIsReservingAll(true)
        setError({ isError: false })

        let current = schedule
        let reserved = 0
        for (;;) {
            const mine = current?.orders.find((o) => o.id === order.id)
            const task = mine?.tasks.find((t) => !t.reservation && t.recommended_machine_id)
            if (!task) break
            const option = optionFor(task, mode)
            const start = option && startFor(option, mode)
            if (!start || !(await fetchToReserve(task, option, start))) break
            reserved += 1
            current = await fetchToGetSchedule()
        }

        setIsReservingAll(false)
        if (reserved === 0) return
        if (!current) await fetchToGetSchedule()
        if (props.onChanged) props.onChanged()
    }


    // Other plant, state or committed date: other plan
    useEffect(() => {
        setDays(daysUntil(order.committed_delivery_date))
    }, [order.committed_delivery_date])

    useEffect(() => {
        setError({ isError: false })
        fetchToGetSchedule()
    }, [order.plant_id, order.mill_status, order.version, days])


    const mine = schedule?.orders.find((o) => o.id === order.id)

    // Machines that operate a reinforcement type of the order, or have one reserved
    const codes = mine ? mine.tasks.map((t) => t.figure_code) : []
    const machineIds = mine
        ? [...new Set([
            ...schedule.machines
                .filter((m) => m.is_active && m.reinforcements.some((r) => codes.includes(r.figure_code)))
                .map((m) => m.id),
            ...mine.tasks.flatMap((t) => [
                ...t.options.map((o) => o.machine_id),
                ...(t.reservation ? [t.reservation.machine_id] : [])
            ])
        ])]
        : []
    const pending = mine ? mine.tasks.filter((t) => !t.reservation) : []
    const canReserveAll = canReserve && pending.some((t) => t.recommended_machine_id)
    const busy = isLoading || isReservingAll


    return (
        <div className="plant_schedule order_machine_plan">
            <div className="plant_coverage_header">
                <h4 className="schedule_title">Programación en las máquinas de {order.plant_name ?? 'la planta'}</h4>
                <div className="schedule_controls">
                    <label>
                        Ver
                        <select value={days} onChange={(e) => setDays(Number(e.target.value))} disabled={busy}>
                            {[...new Set([7, 14, 28, daysUntil(order.committed_delivery_date)])].sort((a, b) => a - b).map((n) => (
                                <option key={n} value={n}>{n} días</option>
                            ))}
                        </select>
                    </label>
                    <button type="button" className="secondary_button" onClick={() => reload()} disabled={busy}>
                        {isLoading ? 'Calculando...' : 'Actualizar'}
                    </button>
                </div>
            </div>

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}

            {!schedule && isLoading && <p className="members_message">Calculando la programación...</p>}

            {schedule && !mine && (
                <p className="members_message">
                    El pedido no aparece en la programación de la planta: revisa que tenga planta y fecha comprometida.
                </p>
            )}

            {mine && (
                <>
                    <div className={`order_plan_summary ${mine.late ? 'late' : ''}`}>
                        <span>
                            <strong>{mine.reserved_count} de {mine.tasks.length}</strong> refuerzo(s) con tiempo de máquina reservado ·
                            Terminar a más tardar el {deadlineLabel(mine.deadline)}
                        </span>
                        {mine.late && <span className="badge late">No alcanza la entrega</span>}
                        {canReserveAll && (
                            <span className="order_plan_buttons">
                                <button type="button" onClick={() => reserveAll('latest')} disabled={busy}>
                                    {isReservingAll ? 'Reservando...' : 'Reservar todo al límite'}
                                </button>
                                <button type="button" onClick={() => reserveAll('earliest')} disabled={busy}>
                                    Reservar todo lo antes posible
                                </button>
                            </span>
                        )}
                    </div>

                    <table className="members_table schedule_tasks">
                        <thead>
                            <tr>
                                <th>Refuerzo</th>
                                <th>Peso</th>
                                <th>Máquina y tiempo de operación</th>
                            </tr>
                        </thead>
                        <tbody>
                            {mine.tasks.map((task) => (
                                <ScheduleTask
                                    key={`${task.figure_code}-${task.diameter}`}
                                    order={mine}
                                    task={task}
                                    canReserve={canReserve && !isReservingAll}
                                    onChanged={() => reload()}
                                />
                            ))}
                        </tbody>
                    </table>

                    <h4 className="schedule_subtitle">Estado de las máquinas</h4>
                    {machineIds.length === 0 ? (
                        <p className="members_message">Ninguna máquina activa de la planta opera los refuerzos de este pedido.</p>
                    ) : (
                        <>
                            <ScheduleAvailability schedule={schedule} machineIds={machineIds} />

                            <div className="plant_coverage_header">
                                <h4 className="schedule_subtitle">Ocupación de las máquinas por día</h4>
                                <label className="inline_check">
                                    <input type="checkbox" checked={showOthers} onChange={(e) => setShowOthers(e.target.checked)} />
                                    Mostrar todas las máquinas de la planta
                                </label>
                            </div>
                            <ScheduleTimeline
                                schedule={schedule}
                                machineIds={showOthers ? undefined : machineIds}
                                highlightSheetId={order.id}
                            />
                        </>
                    )}
                </>
            )}
        </div>
    )
}

export default OrderMachinePlan
