import React, { useState } from 'react'
import CutMachinesSummary from './CutMachinesSummary';
import CutMachineReceives from './CutMachineReceives';
import { diameterLabel, formatM, formatNumber, pieceColors } from './cutting';


// Optimized cuts (calculate or a saved plan): totals, and per diameter the
// bars to use and each cutting pattern with a drawing of the bar. A plan of
// several machines (result.machines) also has the share of each machine, the
// machine that cuts each pattern and the fragments it hands over, and can
// show the cutting sheet of one machine.
function CutResult(props) {

    //From props
    const result = props.result         // { kerf_mm, groups, totals, machines?, by_machine?, transfers?, separate? }

    const [machineFilter, setMachineFilter] = useState('')   // '' all | machine id | 'none'

    const totals = result.totals
    const isJoint = Array.isArray(result.machines)
    const machineName = (id) => (id === null ? 'Sin máquina' : result.machines?.find((m) => m.id === id)?.name ?? `Máquina ${id}`)
    const filterId = machineFilter === '' ? undefined : machineFilter === 'none' ? null : Number(machineFilter)
    const shows = (pattern) => filterId === undefined || pattern.machine_id === filterId
    const filterOptions = isJoint ? result.by_machine.map((m) => m.machine_id) : []


    return (
        <div className="cut_result">
            <div className="cut_summary">
                <div><strong>{formatNumber(totals.bars, 0)}</strong><span>barras a usar</span></div>
                <div><strong>{formatNumber(totals.efficiency)} %</strong><span>aprovechamiento</span></div>
                <div><strong>{formatNumber(totals.pieces_count, 0)}</strong><span>piezas · {formatNumber(totals.cuts, 0)} cortes</span></div>
                <div><strong>{formatNumber(totals.remnant_m)} m</strong><span>sobrante{totals.kerf_loss_m > 0 ? ` + ${formatNumber(totals.kerf_loss_m)} m en cortes` : ''}</span></div>
                <div><strong>{formatNumber(totals.pieces_kg)} kg</strong><span>en piezas de {formatNumber(totals.stock_kg)} kg de barras</span></div>
            </div>
            {result.kerf_mm > 0 && <p className="hint">Con {formatNumber(result.kerf_mm, 1)} mm de ancho por corte.</p>}

            {totals.missing_count > 0 && (
                <p className="members_notice warning">
                    Faltan barras: {formatNumber(totals.missing_count, 0)} pieza(s) no se pueden cortar con las barras disponibles. Revisa cada diámetro.
                </p>
            )}
            {totals.unfit_count > 0 && (
                <p className="members_notice warning">
                    {formatNumber(totals.unfit_count, 0)} pieza(s) son más largas que la barra más larga disponible: necesitan traslapo o barras más largas.
                </p>
            )}

            {isJoint && <CutMachinesSummary result={result} machineName={machineName} />}

            {isJoint && filterOptions.length > 1 && (
                <div className="cut_machine_filter range_buttons" role="group" aria-label="Hoja de corte de">
                    <button type="button" className={machineFilter === '' ? 'selected' : ''} onClick={() => setMachineFilter('')}>
                        Todas las máquinas
                    </button>
                    {filterOptions.map((id) => (
                        <button
                            key={id ?? 'none'}
                            type="button"
                            className={machineFilter === (id === null ? 'none' : String(id)) ? 'selected' : ''}
                            onClick={() => setMachineFilter(id === null ? 'none' : String(id))}
                        >
                            {machineName(id)}
                        </button>
                    ))}
                </div>
            )}

            {isJoint && filterId !== undefined && (
                <div className="cut_machine_sheet">
                    <h5 className="print_title">Hoja de corte de {machineName(filterId)}</h5>
                    <CutMachineReceives result={result} machineId={filterId} machineName={machineName} />
                </div>
            )}

            {result.groups.map((group) => {
                const colors = pieceColors(group.patterns)
                const patterns = group.patterns.filter(shows)
                if (patterns.length === 0 && filterId !== undefined) return null
                return (
                    <section key={group.diameter} className="cut_result_group">
                        <header>
                            <h5>Diámetro {diameterLabel(group.diameter)}</h5>
                            <span>
                                {formatNumber(group.bars, 0)} barras · {formatNumber(group.efficiency)} % aprovechado ·
                                {' '}{formatNumber(group.pieces_kg)} kg en piezas · sobrante {formatNumber(group.remnant_m)} m
                            </span>
                        </header>

                        {filterId === undefined && (
                            <table className="members_table cut_bars_used">
                                <thead>
                                    <tr><th>Barra</th><th>Disponibles</th><th>A usar</th><th>Quedan</th></tr>
                                </thead>
                                <tbody>
                                    {group.bars_used.map((bar) => (
                                        <tr key={bar.length_m}>
                                            <td>{formatM(bar.length_m)}</td>
                                            <td>{formatNumber(bar.available, 0)}</td>
                                            <td><strong>{formatNumber(bar.used, 0)}</strong></td>
                                            <td>{formatNumber(bar.left, 0)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}

                        <ol className="cut_patterns">
                            {patterns.map((pattern, i) => (
                                <li key={i} className="cut_pattern">
                                    <div className="cut_pattern_head">
                                        <span className="cut_times">{formatNumber(pattern.bars, 0)} ×</span>
                                        <span>barra de <strong>{formatM(pattern.stock_length_m)}</strong></span>
                                        {isJoint && <span className="cut_owner">Corta: {machineName(pattern.machine_id)}</span>}
                                        <span className="muted_text">
                                            {pattern.pieces_per_bar} pieza(s) · {pattern.cuts_per_bar} corte(s) por barra · {formatNumber(pattern.use)} %
                                        </span>
                                        <label className="cut_check print_only">☐ hecho</label>
                                    </div>

                                    <div className="cut_bar" role="img" aria-label={`Barra de ${formatM(pattern.stock_length_m)}`}>
                                        {pattern.cuts.flatMap((cut) => Array.from({ length: cut.count }, (_, k) => (
                                            <span
                                                key={`${cut.length_m}-${k}`}
                                                className="cut_piece"
                                                style={{ width: `${(cut.length_m / pattern.stock_length_m) * 100}%`, backgroundColor: colors[cut.length_m] }}
                                                title={`${formatM(cut.length_m)}${cut.labels.length ? ` · ${cut.labels.join(', ')}` : ''}`}
                                            >
                                                {formatNumber(cut.length_m, 3)}
                                            </span>
                                        )))}
                                        {pattern.remnant_m > 0 && (
                                            <span
                                                className="cut_remnant"
                                                style={{ width: `${(pattern.remnant_m / pattern.stock_length_m) * 100}%` }}
                                                title={`Sobrante ${formatM(pattern.remnant_m)}`}
                                            >
                                                {pattern.remnant_m >= 0.3 ? formatNumber(pattern.remnant_m, 3) : ''}
                                            </span>
                                        )}
                                    </div>

                                    <ul className="cut_pattern_list">
                                        {pattern.cuts.map((cut) => {
                                            const others = isJoint ? (cut.machines ?? []).filter((m) => m.machine_id !== pattern.machine_id) : []
                                            return (
                                                <li key={cut.length_m}>
                                                    <i style={{ backgroundColor: colors[cut.length_m] }} />
                                                    <strong>{cut.count} × {formatM(cut.length_m)}</strong>
                                                    {cut.labels.length > 0 && <span className="muted_text"> · {cut.labels.join(', ')}</span>}
                                                    <span className="muted_text"> · {formatNumber(cut.count * pattern.bars, 0)} en total</span>
                                                    {others.map((m) => (
                                                        <span key={m.machine_id ?? 'none'} className="cut_handover">
                                                            → {formatNumber(m.count, 0)} para {machineName(m.machine_id)}
                                                        </span>
                                                    ))}
                                                </li>
                                            )
                                        })}
                                        <li className="muted_text">Sobrante por barra: {formatM(pattern.remnant_m)}</li>
                                    </ul>
                                </li>
                            ))}
                        </ol>

                        {filterId === undefined && group.missing.length > 0 && (
                            <div className="cut_problem">
                                <strong>Sin barras suficientes:</strong>
                                {group.missing.map((m) => (
                                    <span key={m.length_m}> {m.count} × {formatM(m.length_m)}{m.labels.length ? ` (${m.labels.join(', ')})` : ''}</span>
                                ))}
                            </div>
                        )}
                        {filterId === undefined && group.unfit.length > 0 && (
                            <div className="cut_problem">
                                <strong>Más largas que la barra mayor:</strong>
                                {group.unfit.map((m) => (
                                    <span key={m.length_m}> {m.count} × {formatM(m.length_m)}{m.labels.length ? ` (${m.labels.join(', ')})` : ''}</span>
                                ))}
                            </div>
                        )}
                    </section>
                )
            })}
        </div>
    )
}


export default CutResult
