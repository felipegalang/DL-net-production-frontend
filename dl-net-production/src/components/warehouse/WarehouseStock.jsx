import React, { useEffect, useState } from 'react'
import FigureIcon from '../rebarSheetEditor/FigureIcon';
import { FIGURES_BY_CODE } from '../rebarSheetEditor/figures';
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { STATES } from './warehouseFormat';
import { kgNumber, kgText } from '../rebarSheets/rebarSheetFormat';


// Inventario: the pieces of every line of every rebar sheet of the project,
// split in states (sin estado, pedido, recibido, asignado, instalado), with
// the totals of the project and the elements each line is assigned to.
// Everything in pieces and in kg: the cards show both, the tables one of them
// (Unidades / Kilogramos), and "Peso por diámetro" sums the kg per diameter.
function WarehouseStock(props) {

    //From props
    const project = props.project

    const [warehouse, setWarehouse] = useState(null)    // { totals, sheets }
    const [search, setSearch] = useState('')
    const [stateFilter, setStateFilter] = useState('')  // '' or a state key: lines with pieces in it
    const [unit, setUnit] = useState('units')           // 'units' | 'kg': what the tables show

    //To show Components
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetWarehouse = async () => {

        setIsLoading(true)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/projects/${project.id}/warehouse`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar el almacén. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible cargar el almacén.', serverResponse: response })
                } else {
                    setWarehouse(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetWarehouse error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    useEffect(() => {
        fetchToGetWarehouse()
    }, [project.id])


    const totals = warehouse?.totals
    const totalsKg = warehouse?.totals_kg
    const totalPieces = totals ? STATES.reduce((sum, s) => sum + totals[s.key], 0) : 0
    const totalKg = totalsKg ? STATES.reduce((sum, s) => sum + totalsKg[s.key], 0) : 0
    const percentKg = (kg) => (totalKg > 0 ? Math.round((kg / totalKg) * 100) : 0)
    const inKg = unit === 'kg'
    // A value of a state in the unit chosen for the tables
    const show = (count, kg) => (inKg ? kgNumber(kg) : count)
    const byDiameter = warehouse?.by_diameter ?? []

    const term = search.trim().toLowerCase()
    const sheets = (warehouse?.sheets ?? [])
        .filter((sheet) => sheet.name.toLowerCase().includes(term))
        .map((sheet) => ({ ...sheet, lines: sheet.lines.filter((line) => !stateFilter || line.states[stateFilter] > 0) }))
        .filter((sheet) => sheet.lines.length > 0)


    return (
        <div className="warehouse_stock">
            {error.isError && <p className="message error">{error.message}</p>}

            {isLoading && !warehouse && <p className="message">Cargando almacén...</p>}

            {totals && (
                <>
                    <div className="state_cards">
                        {STATES.map((s) => (
                            <button
                                key={s.key}
                                type="button"
                                className={`state_card ${s.key} ${stateFilter === s.key ? 'selected' : ''}`}
                                title={`${s.description}. Clic para ver solo las líneas con piezas en este estado.`}
                                onClick={() => setStateFilter(stateFilter === s.key ? '' : s.key)}
                            >
                                <span className="state_label">{s.label}</span>
                                <span className="state_count">{kgText(totalsKg[s.key])}</span>
                                <span className="state_percent">{totals[s.key]} un · {percentKg(totalsKg[s.key])} % del peso</span>
                            </button>
                        ))}
                    </div>

                    {totalPieces > 0 && (
                        <div className="state_bar" aria-hidden="true">
                            {STATES.map((s) => totalsKg[s.key] > 0 && (
                                <span key={s.key} className={s.key} style={{ flexGrow: totalsKg[s.key] }} />
                            ))}
                        </div>
                    )}

                    <p className="weight_total">
                        Peso total del proyecto: <strong>{kgText(totalKg)}</strong> · {totalPieces} piezas
                    </p>

                    {byDiameter.length > 0 && (
                        <table className="warehouse_table diameter_table">
                            <caption>Peso por diámetro [ kg ]</caption>
                            <thead>
                                <tr>
                                    <th>Diámetro</th>
                                    {STATES.map((s) => (
                                        <th key={s.key} className={`qty state_head ${s.key}`} title={s.description}>{s.label}</th>
                                    ))}
                                    <th className="qty">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {byDiameter.map((row) => (
                                    <tr key={row.diameter ?? 'none'}>
                                        <td>{row.diameter ?? 'Sin diámetro'}</td>
                                        {STATES.map((s) => (
                                            <td key={s.key} className={`qty state_cell ${s.key} ${row.states_kg[s.key] > 0 ? 'has' : ''}`}>
                                                {kgNumber(row.states_kg[s.key])}
                                            </td>
                                        ))}
                                        <td className="qty"><strong>{kgNumber(STATES.reduce((sum, s) => sum + row.states_kg[s.key], 0))}</strong></td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td>Total</td>
                                    {STATES.map((s) => <td key={s.key} className="qty">{kgNumber(totalsKg[s.key])}</td>)}
                                    <td className="qty">{kgNumber(totalKg)}</td>
                                </tr>
                            </tfoot>
                        </table>
                    )}

                    <div className="warehouse_toolbar">
                        <input
                            type="search"
                            placeholder="Nombre de la cartilla"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                        <div className="unit_switch" role="group" aria-label="Unidad de las tablas">
                            <button type="button" className={!inKg ? 'active' : ''} onClick={() => setUnit('units')}>Unidades</button>
                            <button type="button" className={inKg ? 'active' : ''} onClick={() => setUnit('kg')}>Kilogramos</button>
                        </div>
                        {stateFilter && (
                            <button type="button" className="clear_filter" onClick={() => setStateFilter('')}>
                                Mostrando: {STATES.find((s) => s.key === stateFilter).label} ✕
                            </button>
                        )}
                        <button type="button" className="reload" onClick={() => fetchToGetWarehouse()} disabled={isLoading}>
                            {isLoading ? 'Actualizando...' : 'Actualizar'}
                        </button>
                    </div>
                </>
            )}

            {warehouse && warehouse.sheets.length === 0 && (
                <p className="message">Este proyecto todavía no tiene cartillas.</p>
            )}

            {warehouse && warehouse.sheets.length > 0 && sheets.length === 0 && (
                <p className="message">Ninguna línea coincide con los filtros.</p>
            )}

            {sheets.map((sheet) => (
                <section key={sheet.id} className="warehouse_sheet">
                    <header>
                        <h3>{sheet.name}</h3>
                        <span className={`order_tag ${sheet.ordered ? 'ordered' : ''}`}>
                            {sheet.ordered ? 'Pedido activo' : 'Sin pedido activo'}
                        </span>
                        <span className="sheet_totals">
                            {STATES.filter((s) => sheet.totals[s.key] > 0).map((s) => (
                                <span key={s.key} className={`state_text ${s.key}`}>
                                    {s.label}: {inKg ? kgText(sheet.totals_kg[s.key]) : sheet.totals[s.key]}
                                </span>
                            ))}
                        </span>
                    </header>

                    <table className="warehouse_table">
                        <thead>
                            <tr>
                                <th>Línea</th>
                                <th>Figura</th>
                                <th>Diámetro</th>
                                <th>Dimensiones<br />[ m ]</th>
                                <th>Longitud<br />[ m ]</th>
                                <th className="qty">Peso unitario<br />[ kg ]</th>
                                <th className="qty">{inKg ? <>Peso<br />[ kg ]</> : <>Cantidad<br />[ un ]</>}</th>
                                {STATES.map((s) => (
                                    <th key={s.key} className={`qty state_head ${s.key}`} title={s.description}>
                                        {s.label}<br />{inKg ? '[ kg ]' : '[ un ]'}
                                    </th>
                                ))}
                                <th>Elementos</th>
                            </tr>
                        </thead>
                        <tbody>
                            {sheet.lines.map((line) => (
                                <tr key={line.line_id}>
                                    <td>{line.number}</td>
                                    <td title={line.description}>
                                        {FIGURES_BY_CODE[line.figure]
                                            ? <FigureIcon code={line.figure} size={30} />
                                            : (line.figure ?? '-')}
                                    </td>
                                    <td>{line.diameter ?? '-'}</td>
                                    <td className="dimensions">
                                        {line.dimensions.map((d) => (
                                            <div key={d.label}>{d.label}= {d.value} {d.unit ?? 'm'}</div>
                                        ))}
                                    </td>
                                    <td>{line.length ?? '-'}</td>
                                    <td className="qty">{line.unit_weight > 0 ? kgNumber(line.unit_weight) : '-'}</td>
                                    <td className="qty">{show(line.quantity, line.weight ?? 0)}</td>
                                    {STATES.map((s) => (
                                        <td key={s.key} className={`qty state_cell ${s.key} ${line.states[s.key] > 0 ? 'has' : ''}`}>
                                            {show(line.states[s.key], line.states_kg[s.key])}
                                        </td>
                                    ))}
                                    <td className="elements_cell">
                                        {line.elements.length === 0 ? '-' : line.elements.map((e) => (
                                            <span key={e.element_id} className="element_tag" title={`Asignadas: ${e.assigned} (${kgText(e.assigned_kg)}) · Instaladas: ${e.installed} (${kgText(e.installed_kg)})`}>
                                                {e.element_name} ({e.installed}/{e.assigned})
                                            </span>
                                        ))}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </section>
            ))}
        </div>
    )
}

export default WarehouseStock
