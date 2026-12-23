import React from 'react'
import FigureIcon from '../rebarSheetEditor/FigureIcon';
import { formatM, formatNumber, isBarLine, machineMakes, parseNumber } from './cutting';


// Rebar sheet of a plan of several machines: its lines, the machine that
// makes each one (it receives the pieces) and the quantity to cut. Lines
// without diameter or length (mesh) are listed but not cut.
function CutSheetLines(props) {

    //From props
    const lines = props.lines           // [{ key, id, figure_code, diameter, length_m, quantity, weight_kg, description, machine_id }]
    const machines = props.machines     // active machines of the plant
    // props.onChange(lines)


    //Functions
    const setLine = (index, field, value) => props.onChange(lines.map((line, i) => (i === index ? { ...line, [field]: value } : line)))
    const removeLine = (index) => props.onChange(lines.filter((_, i) => i !== index))

    // Every cuttable line of a figure and diameter to the same machine
    const setAllLike = (line, machineId) => props.onChange(lines.map((l) => (
        l.figure_code === line.figure_code && l.diameter === line.diameter && isBarLine(l) ? { ...l, machine_id: machineId } : l
    )))

    // Weight of the quantity being cut (the weight of the line is for its own quantity)
    const weightOf = (line) => {
        const quantity = parseNumber(line.quantity)
        if (!(line.quantity_base > 0) || !Number.isFinite(quantity)) return line.weight_kg
        return (line.weight_kg / line.quantity_base) * quantity
    }

    const byMachine = new Map()
    for (const line of lines.filter(isBarLine)) {
        const item = byMachine.get(line.machine_id) ?? { lines: 0, kg: 0 }
        item.lines += 1
        item.kg += weightOf(line) || 0
        byMachine.set(line.machine_id, item)
    }
    const machineName = (id) => machines.find((m) => m.id === id)?.name ?? 'Sin máquina'


    return (
        <div className="cut_sheet">
            <div className="cut_machine_chips">
                {[...byMachine.entries()].map(([id, item]) => (
                    <span key={id ?? 'none'} className={`cut_machine_chip ${id === null ? 'none' : ''}`}>
                        <strong>{machineName(id)}</strong> {item.lines} línea(s) · {formatNumber(item.kg)} kg
                    </span>
                ))}
            </div>

            <table className="members_table cut_lines cut_sheet_lines">
                <thead>
                    <tr>
                        <th>Línea</th>
                        <th>Figura</th>
                        <th>Definición</th>
                        <th>Diámetro</th>
                        <th>Longitud</th>
                        <th>Cantidad</th>
                        <th>Peso</th>
                        <th>Máquina</th>
                        <th />
                    </tr>
                </thead>
                <tbody>
                    {lines.map((line, i) => {
                        const canCut = isBarLine(line)
                        const machine = machines.find((m) => m.id === line.machine_id)
                        const wrongMachine = canCut && machine && !machineMakes(machine, line.figure_code, line.diameter)
                        const likeCount = lines.filter((l) => l.figure_code === line.figure_code && l.diameter === line.diameter && isBarLine(l)).length
                        return (
                            <tr key={line.key} className={canCut ? '' : 'cut_line_off'}>
                                <td>{line.id}</td>
                                <td className="figure_col"><FigureIcon code={line.figure_code} size={22} /> {line.figure_code}</td>
                                <td className="cut_definition">{line.description ?? '—'}</td>
                                <td>{line.diameter ?? '—'}</td>
                                <td>{line.length_m ? formatM(line.length_m) : '—'}</td>
                                <td>
                                    {canCut ? (
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            className="cut_qty"
                                            value={line.quantity}
                                            onChange={(e) => setLine(i, 'quantity', e.target.value)}
                                            aria-label={`Cantidad de la línea ${line.id}`}
                                        />
                                    ) : formatNumber(line.quantity, 0)}
                                </td>
                                <td>{formatNumber(weightOf(line))} kg</td>
                                <td>
                                    {canCut ? (
                                        <div className="cut_machine_cell">
                                            <select
                                                value={line.machine_id ?? ''}
                                                onChange={(e) => setLine(i, 'machine_id', e.target.value ? Number(e.target.value) : null)}
                                                aria-label={`Máquina de la línea ${line.id}`}
                                            >
                                                <option value="">Sin máquina</option>
                                                {machines.map((m) => (
                                                    <option key={m.id} value={m.id}>
                                                        {m.name}{machineMakes(m, line.figure_code, line.diameter) ? '' : ' (no la opera)'}
                                                    </option>
                                                ))}
                                            </select>
                                            {likeCount > 1 && (
                                                <button
                                                    type="button"
                                                    className="link_button"
                                                    onClick={() => setAllLike(line, line.machine_id)}
                                                    title={`Asignar ${machineName(line.machine_id)} a las ${likeCount} líneas ${line.figure_code} ${line.diameter}`}
                                                >
                                                    a todas las {line.figure_code} {line.diameter}
                                                </button>
                                            )}
                                            {wrongMachine && <small className="cut_warn">{machine.name} no opera {line.figure_code} {line.diameter}</small>}
                                        </div>
                                    ) : <span className="muted_text">No se corta de barras</span>}
                                </td>
                                <td>
                                    <button type="button" className="remove" onClick={() => removeLine(i)} aria-label={`Quitar línea ${line.id}`}>×</button>
                                </td>
                            </tr>
                        )
                    })}
                </tbody>
            </table>
        </div>
    )
}

export default CutSheetLines
