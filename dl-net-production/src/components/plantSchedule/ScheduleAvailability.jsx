import React from 'react'
import FigureIcon from '../rebarSheetEditor/FigureIcon';
import { formatNumber, reinforcementName, sortReinforcements } from '../steelMills/machines';
import { formatDateTime, formatHours } from './scheduleFormat';


const HOUR = 3600 * 1000

// Ms of the intervals that fall inside the working windows (all already sorted)
const overlap = (windows, intervals) => windows.reduce((sum, [ws, we]) => sum + intervals.reduce((acc, [s, e]) => (
    acc + Math.max(0, Math.min(we, e) - Math.max(ws, s))
), 0), 0)

const toMs = (items, startKey, endKey) => items.map((i) => [new Date(i[startKey]).getTime(), new Date(i[endKey]).getTime()])


// Availability of the plant in the range of the schedule, from now on:
// per machine the shift hours, how many are reserved, suggested for the
// orders not reserved yet and free; and the free capacity per reinforcement.
function ScheduleAvailability(props) {

    //From props
    const schedule = props.schedule
    const machineIds = props.machineIds     // optional: only these machines

    //Functions
    const to = new Date(schedule.to).getTime()
    const start = Math.max(new Date(schedule.from).getTime(), new Date(schedule.now).getTime())

    const machines = schedule.machines
        .filter((m) => m.is_active && (!machineIds || machineIds.includes(m.id)))
        .map((machine) => {
        const windows = toMs(machine.windows, 'start', 'end')
            .map(([s, e]) => [Math.max(s, start), Math.min(e, to)])
            .filter(([s, e]) => e > s)
        const shift = windows.reduce((sum, [s, e]) => sum + (e - s), 0)
        const reserved = overlap(windows, toMs(machine.reservations, 'starts_at', 'ends_at'))
        const suggested = overlap(windows, toMs(machine.suggestions, 'starts_at', 'ends_at'))
        const free = Math.max(shift - reserved - suggested, 0)
        return { ...machine, shift: shift / HOUR, reserved: reserved / HOUR, suggested: suggested / HOUR, free: free / HOUR }
    })

    // kg that the free hours could produce, per reinforcement (if all the free
    // time of each machine went to that reinforcement)
    const byCode = {}
    for (const machine of machines) {
        for (const item of machine.reinforcements) {
            const entry = byCode[item.figure_code] ?? { figure_code: item.figure_code, kg: 0, machines: [] }
            entry.kg += machine.free * item.kg_per_hour
            entry.machines.push(machine.name)
            byCode[item.figure_code] = entry
        }
    }
    const capacity = sortReinforcements(Object.values(byCode))

    const pct = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0)


    if (start >= to) {
        return <p className="members_message">El rango elegido ya pasó: la disponibilidad se calcula desde ahora.</p>
    }

    return (
        <div className="schedule_availability">
            <p className="hint">
                Desde {formatDateTime(start)} hasta {formatDateTime(to - 60 * 1000)}.
                Reservado: rangos bloqueados. Sugerido: tiempo que necesitan los pedidos aceptados que aún no tienen reserva.
            </p>

            <table className="members_table availability_table">
                <thead>
                    <tr>
                        <th>Máquina</th>
                        <th>Horas de turno</th>
                        <th>Reservado</th>
                        <th>Sugerido</th>
                        <th>Libre</th>
                        <th>Ocupación</th>
                    </tr>
                </thead>
                <tbody>
                    {machines.map((m) => (
                        <tr key={m.id}>
                            <td><strong>{m.name}</strong></td>
                            <td>{formatHours(m.shift)}</td>
                            <td>{formatHours(m.reserved)}</td>
                            <td>{formatHours(m.suggested)}</td>
                            <td><strong>{formatHours(m.free)}</strong></td>
                            <td>
                                <div className="occupation_bar" title={`${pct(m.reserved, m.shift)}% reservado, ${pct(m.suggested, m.shift)}% sugerido`}>
                                    <span className="reserved" style={{ width: `${pct(m.reserved, m.shift)}%` }} />
                                    <span className="suggestion" style={{ width: `${pct(m.suggested, m.shift)}%` }} />
                                </div>
                                <small>{pct(m.reserved + m.suggested, m.shift)}%</small>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>

            {capacity.length > 0 && (
                <table className="members_table availability_table">
                    <thead>
                        <tr>
                            <th>Refuerzo</th>
                            <th>Máquinas</th>
                            <th>Capacidad libre en el rango (kg)</th>
                        </tr>
                    </thead>
                    <tbody>
                        {capacity.map((entry) => (
                            <tr key={entry.figure_code}>
                                <td className="figure_col">
                                    <FigureIcon code={entry.figure_code} size={22} />
                                    <span><strong>{entry.figure_code}</strong> {reinforcementName(entry.figure_code)}</span>
                                </td>
                                <td>{entry.machines.join(', ')}</td>
                                <td><strong>{formatNumber(Math.round(entry.kg))}</strong></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
            {capacity.length > 0 && (
                <p className="hint">
                    La capacidad libre de cada refuerzo supone que todo el tiempo libre de sus máquinas se dedica a ese refuerzo:
                    las máquinas que operan varios refuerzos comparten su tiempo libre entre ellos.
                </p>
            )}
        </div>
    )
}

export default ScheduleAvailability
