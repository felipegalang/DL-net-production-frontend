import React from 'react'
import FigureIcon from '../rebarSheetEditor/FigureIcon';
import { formatNumber, hasDiameter, plantCapacity, reinforcementName } from './machines';


// Capacity of a plant per reinforcement type, calculated from its active
// machines (kg/h x hours per day). Read only.
function PlantCapacity(props) {

    //From props
    const machines = props.machines     // plant.machines

    //Functions
    const capacity = plantCapacity(machines)

    const rangeLabel = (entry) => {
        if (!entry.min_diameter) return 'Todos'
        if (entry.min_diameter === entry.max_diameter) return `Solo ${entry.min_diameter}`
        return `${entry.min_diameter} a ${entry.max_diameter}`
    }


    if (capacity.length === 0) {
        return (
            <p className="members_message">
                No hay máquinas activas con refuerzos: la capacidad se calcula de las máquinas activas, con sus refuerzos y eficiencias.
            </p>
        )
    }

    return (
        <>
        <table className="members_table machine_table capacity_table">
            <thead>
                <tr>
                    <th>Refuerzo</th>
                    <th>Diámetros</th>
                    <th>Máquinas</th>
                    <th>Capacidad (kg/día)</th>
                </tr>
            </thead>
            <tbody>
                {capacity.map((entry) => (
                    <tr key={entry.figure_code}>
                        <td className="figure_col">
                            <FigureIcon code={entry.figure_code} size={22} />
                            <span><strong>{entry.figure_code}</strong> {reinforcementName(entry.figure_code)}</span>
                        </td>
                        <td>{hasDiameter(entry.figure_code) ? rangeLabel(entry) : 'No aplica'}</td>
                        <td>{entry.machines.join(', ')}</td>
                        <td><strong>{formatNumber(entry.kg_per_day)}</strong></td>
                    </tr>
                ))}
            </tbody>
        </table>
        <p className="hint">
            Suma de las máquinas activas: eficiencia (kg/h) × horas que opera cada una al día.
        </p>
        </>
    )
}

export default PlantCapacity
