import React from 'react'
import { formatM, formatNumber } from './cutting';


// Plan of several machines: what planning them together saves against
// cutting machine by machine, the share of each machine and the fragments
// that go from one machine to another.
function CutMachinesSummary(props) {

    //From props
    const result = props.result         // { totals, by_machine, transfers, separate }
    const machineName = props.machineName

    const separate = result.separate
    const savedBars = separate ? separate.bars - result.totals.bars : 0
    const savedM = separate ? Math.round((separate.stock_m - result.totals.stock_m) * 100) / 100 : 0
    const savedKg = separate ? Math.round((separate.stock_kg - result.totals.stock_kg) * 100) / 100 : 0
    // Only comparable when the joint plan does not leave more pieces without bars
    const comparable = separate && separate.missing_count >= result.totals.missing_count


    return (
        <div className="cut_machines">
            {comparable && savedM > 0 && (
                <p className="cut_savings">
                    Planeando las máquinas juntas se usan <strong>{formatNumber(savedBars, 0)} barra(s) menos</strong> ({formatNumber(savedM)} m,
                    {' '}{formatNumber(savedKg)} kg) que cortando cada máquina por separado: {formatNumber(result.totals.efficiency)} % de
                    aprovechamiento frente a {formatNumber(separate.efficiency)} %.
                </p>
            )}
            {comparable && savedM <= 0 && (
                <p className="hint">Con estas piezas, cortar cada máquina por separado gasta lo mismo: no hay sobrantes que compartir.</p>
            )}

            <table className="members_table cut_machines_table">
                <thead>
                    <tr>
                        <th>Máquina</th>
                        <th>Piezas</th>
                        <th>Metros</th>
                        <th>Peso</th>
                        <th>Barras que corta</th>
                        <th>Entrega a otras</th>
                        <th>Recibe de otras</th>
                    </tr>
                </thead>
                <tbody>
                    {result.by_machine.map((m) => (
                        <tr key={m.machine_id ?? 'none'}>
                            <td><strong>{machineName(m.machine_id)}</strong></td>
                            <td>{formatNumber(m.pieces_count, 0)}</td>
                            <td>{formatNumber(m.pieces_m)} m</td>
                            <td>{formatNumber(m.pieces_kg)} kg</td>
                            <td>{formatNumber(m.bars, 0)} ({formatNumber(m.stock_m)} m)</td>
                            <td>{m.given_count > 0 ? `${formatNumber(m.given_count, 0)} piezas` : '—'}</td>
                            <td>{m.received_count > 0 ? `${formatNumber(m.received_count, 0)} piezas` : '—'}</td>
                        </tr>
                    ))}
                </tbody>
            </table>

            {result.transfers.length > 0 && (
                <details className="cut_transfers">
                    <summary>Fragmentos entre máquinas ({formatNumber(result.transfers.reduce((sum, t) => sum + t.count, 0), 0)} piezas)</summary>
                    <p className="hint">
                        Piezas que salen del sobrante de las barras de una máquina y van a otra. La máquina que corta las separa y las entrega.
                    </p>
                    <table className="members_table">
                        <thead>
                            <tr><th>Diámetro</th><th>Pieza</th><th>Cantidad</th><th>Corta</th><th>Entrega a</th></tr>
                        </thead>
                        <tbody>
                            {result.transfers.map((t, i) => (
                                <tr key={i}>
                                    <td>{t.diameter}</td>
                                    <td>{formatM(t.length_m)}</td>
                                    <td>{formatNumber(t.count, 0)}</td>
                                    <td>{machineName(t.from_machine_id)}</td>
                                    <td>{machineName(t.to_machine_id)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </details>
            )}
        </div>
    )
}

export default CutMachinesSummary
