import React from 'react'
import FigureIcon from '../rebarSheetEditor/FigureIcon';
import { diameterRangeLabel, formatNumber, reinforcementName, shiftLabel, sortReinforcements, workDaysLabel } from './machines';


// One machine of a plant, read only: hours per day and the reinforcements it
// can make with their diameters, kg/h and kg/day.
function MachineCard(props) {

    //From props
    const machine = props.machine
    const canEdit = props.canEdit       // level 'machines' in the mill
    // props.onEdit()

    //Functions
    const items = sortReinforcements(machine.reinforcements)


    return (
        <div className={`machine_card ${machine.is_active ? '' : 'inactive'}`}>
            <div className="machine_header">
                <div>
                    <h5>
                        {machine.name}
                        {!machine.is_active && <span className="gestor_status disabled">Inactiva</span>}
                    </h5>
                    <p className="plant_meta">
                        Opera {formatNumber(machine.hours_per_day)} h/día · Turno {shiftLabel(machine)} · {workDaysLabel(machine.work_days)}
                        {machine.notes && ` · ${machine.notes}`}
                    </p>
                </div>
                {canEdit && (
                    <button type="button" className="secondary_button" onClick={() => props.onEdit()}>
                        Editar máquina
                    </button>
                )}
            </div>

            {items.length === 0 ? (
                <p className="members_notice warning">
                    Esta máquina no tiene refuerzos asignados: no suma capacidad a la planta.
                </p>
            ) : (
                <table className="members_table machine_table">
                    <thead>
                        <tr>
                            <th>Refuerzo</th>
                            <th>Diámetros</th>
                            <th>Eficiencia (kg/h)</th>
                            <th>Por día (kg)</th>
                        </tr>
                    </thead>
                    <tbody>
                        {items.map((item) => (
                            <tr key={item.figure_code}>
                                <td className="figure_col">
                                    <FigureIcon code={item.figure_code} size={22} />
                                    <span><strong>{item.figure_code}</strong> {reinforcementName(item.figure_code)}</span>
                                </td>
                                <td>{diameterRangeLabel(item)}</td>
                                <td>{formatNumber(item.kg_per_hour)}</td>
                                <td>{formatNumber(item.kg_per_hour * machine.hours_per_day)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    )
}

export default MachineCard
