import React from 'react'
import { formatM, formatNumber } from './cutting';


// Pieces of one machine cut in the bars of other machines
function CutMachineReceives(props) {

    //From props
    const result = props.result
    const machineId = props.machineId
    const machineName = props.machineName

    const received = result.transfers.filter((t) => t.to_machine_id === machineId)
    const own = result.by_machine.find((m) => m.machine_id === machineId)


    return (
        <div className="cut_receives">
            <p>
                {formatNumber(own?.bars ?? 0, 0)} barra(s) a cortar · {formatNumber(own?.pieces_count ?? 0, 0)} pieza(s) para esta máquina
                {own?.given_count > 0 && ` · entrega ${formatNumber(own.given_count, 0)} fragmento(s) a otras máquinas`}
            </p>
            {received.length > 0 && (
                <>
                    <strong>Recibe de otras máquinas (no se cortan aquí):</strong>
                    <ul>
                        {received.map((t, i) => (
                            <li key={i}>
                                {formatNumber(t.count, 0)} × {formatM(t.length_m)} {t.diameter} de {machineName(t.from_machine_id)}
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    )
}

export default CutMachineReceives
