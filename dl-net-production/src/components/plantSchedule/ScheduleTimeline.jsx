import React from 'react'
import { formatDay, formatHours, formatRange } from './scheduleFormat';


// How busy the machines of a plant are: one row per machine, one column per
// day. White: shift time; gray: off shift; solid blocks: reservations; dashed
// blocks: the plan suggested for the orders not reserved yet.
function ScheduleTimeline(props) {

    //From props
    const schedule = props.schedule     // GET /plants/:id/schedule
    const machineIds = props.machineIds             // optional: only these machines
    const highlightSheetId = props.highlightSheetId // optional: blocks of this order stand out

    //Functions
    const from = new Date(schedule.from).getTime()
    const to = new Date(schedule.to).getTime()
    const now = new Date(schedule.now).getTime()
    const span = to - from
    const days = Math.round(span / (24 * 3600 * 1000))

    // Position of an interval inside the track, in %
    const place = (start, end) => {
        const s = Math.max(new Date(start).getTime(), from)
        const e = Math.min(new Date(end).getTime(), to)
        return { left: `${((s - from) / span) * 100}%`, width: `${Math.max(((e - s) / span) * 100, 0.15)}%` }
    }

    const dayStarts = Array.from({ length: days }, (_, i) => from + i * 24 * 3600 * 1000)
    const machines = schedule.machines
        .filter((m) => m.is_active || m.reservations.length > 0)
        .filter((m) => !machineIds || machineIds.includes(m.id))

    // 'mine' / 'other' when an order is highlighted
    const owner = (sheetId) => (highlightSheetId === undefined ? '' : sheetId === highlightSheetId ? 'mine' : 'other')


    if (machines.length === 0) {
        return <p className="members_message">La planta no tiene máquinas activas.</p>
    }

    return (
        <div className="schedule_timeline" style={{ '--days': days }}>
            <div className="timeline_row timeline_head">
                <div className="timeline_label" />
                <div className="timeline_track">
                    {dayStarts.map((day) => (
                        <span key={day} className="timeline_day" style={place(day, day + 24 * 3600 * 1000)}>
                            {formatDay(day)}
                        </span>
                    ))}
                </div>
            </div>

            {machines.map((machine) => {
                const used = machine.reservations.reduce((sum, r) => sum + r.hours, 0)
                return (
                    <div key={machine.id} className="timeline_row">
                        <div className="timeline_label" title={`${machine.name}: ${formatHours(used)} reservadas en el rango`}>
                            <strong>{machine.name}</strong>
                            <span>{formatHours(used)} reservadas</span>
                        </div>
                        <div className="timeline_track">
                            {dayStarts.map((day) => (
                                <span key={day} className="timeline_grid" style={place(day, day + 24 * 3600 * 1000)} />
                            ))}
                            {machine.windows.map((w) => (
                                <span key={w.start} className="timeline_shift" style={place(w.start, w.end)} />
                            ))}
                            {machine.suggestions.map((s) => (
                                <span
                                    key={`${s.rebar_sheet_id}-${s.figure_code}-${s.diameter}`}
                                    className={`timeline_block suggestion ${s.late ? 'late' : ''} ${owner(s.rebar_sheet_id)}`}
                                    style={place(s.starts_at, s.ends_at)}
                                    title={`Sugerido: ${s.sheet_name} (${s.project_name}) · ${s.figure_code} ${s.diameter ?? ''}\n${formatRange(s.starts_at, s.ends_at)}${s.late ? '\nNo alcanza a terminar a tiempo' : ''}`}
                                >
                                    {s.sheet_name}
                                </span>
                            ))}
                            {machine.reservations.map((r) => (
                                <span
                                    key={r.id}
                                    className={`timeline_block reserved ${r.late ? 'late' : ''} ${owner(r.rebar_sheet_id)}`}
                                    style={place(r.starts_at, r.ends_at)}
                                    title={`Reservado: ${r.sheet_name} (${r.project_name}) · ${r.figure_code} ${r.diameter ?? ''} · ${r.weight_kg} kg · ${formatHours(r.hours)}\n${formatRange(r.starts_at, r.ends_at)}${r.created_by_name ? `\nPor ${r.created_by_name}` : ''}${r.late ? '\nTermina después del límite de entrega' : ''}`}
                                >
                                    {r.sheet_name}
                                </span>
                            ))}
                            {now > from && now < to && <span className="timeline_now" style={{ left: `${((now - from) / span) * 100}%` }} title="Ahora" />}
                        </div>
                    </div>
                )
            })}

            <div className="timeline_legend">
                <span><i className="legend_shift" /> Turno</span>
                <span><i className="legend_off" /> Fuera de turno</span>
                <span><i className="legend_reserved" /> Reservado</span>
                <span><i className="legend_suggestion" /> Sugerido (sin reservar)</span>
                <span><i className="legend_late" /> No alcanza la entrega</span>
                {highlightSheetId !== undefined && <span><i className="legend_mine" /> Este pedido (los demás, atenuados)</span>}
            </div>
        </div>
    )
}

export default ScheduleTimeline
