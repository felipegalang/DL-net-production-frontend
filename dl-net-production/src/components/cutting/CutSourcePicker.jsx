import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import FigureIcon from '../rebarSheetEditor/FigureIcon';
import { formatDay, millStatusLabel } from '../millOrders/millOrderFormat';
import { formatM, formatNumber, machineMakes, translateCutError } from './cutting';


// Loads the pieces of an accepted order of the plant: its lines with
// diameter and length (cut from bars). By default only the reinforcements
// that the machine operates; the lines reserved in this machine are marked.
function CutSourcePicker(props) {

    //From props
    const machine = props.machine
    const source = props.source         // order loaded: { id, name } | null
    // props.onLoad(order, lines), props.onClear()

    const [orders, setOrders] = useState([])
    const [orderId, setOrderId] = useState('')
    const [selected, setSelected] = useState({})       // { [lineId]: true }

    //To show Components
    const [isOpen, setIsOpen] = useState(false)
    const [onlyMachine, setOnlyMachine] = useState(true)
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetSources = async () => {

        setIsLoading(true)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/machines/${machine.id}/cutting-sources`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar los pedidos. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateCutError(response.message), serverResponse: response })
                } else {
                    setOrders(response.orders)
                }
            }
        } catch (error) {
            console.error('fetchToGetSources error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const order = orders.find((o) => String(o.id) === String(orderId))
    const reservedIds = new Set(order ? order.reservations.flatMap((r) => r.line_ids) : [])
    const visible = order ? order.lines.filter((line) => !onlyMachine || machineMakes(machine, line.figure_code, line.diameter)) : []

    // Select the visible lines of the order
    const selectAll = (lines) => setSelected(Object.fromEntries(lines.map((line) => [line.id, true])))

    const chooseOrder = (id) => {
        setOrderId(id)
        const chosen = orders.find((o) => String(o.id) === String(id))
        selectAll(chosen ? chosen.lines.filter((line) => !onlyMachine || machineMakes(machine, line.figure_code, line.diameter)) : [])
    }

    const load = () => {
        const lines = visible.filter((line) => selected[line.id])
        if (lines.length === 0) return
        props.onLoad(order, lines)
        setIsOpen(false)
    }


    useEffect(() => {
        if (isOpen && orders.length === 0) fetchToGetSources()
    }, [isOpen])

    useEffect(() => {
        if (order) selectAll(visible)
    }, [onlyMachine])


    return (
        <div className="cut_source">
            <div className="cut_source_bar">
                {source ? (
                    <span>Piezas del pedido <strong>{source.name}</strong></span>
                ) : (
                    <span className="muted_text">Sin pedido: piezas escritas a mano</span>
                )}
                <button type="button" className="secondary_button" onClick={() => setIsOpen(!isOpen)}>
                    {isOpen ? 'Cerrar' : 'Cargar piezas de un pedido'}
                </button>
                {source && (
                    <button type="button" className="link_button" onClick={() => props.onClear()} title="El plan se guarda sin pedido; las piezas se conservan">
                        Desvincular pedido
                    </button>
                )}
            </div>

            {isOpen && (
                <div className="cut_source_panel">
                    {error.isError && <p className="members_error" role="alert">{error.message}</p>}
                    {isLoading && <p className="members_message">Cargando pedidos...</p>}

                    {!isLoading && !error.isError && orders.length === 0 && (
                        <p className="members_message">No hay pedidos aceptados o en producción en esta planta con refuerzos para cortar.</p>
                    )}

                    {orders.length > 0 && (
                        <div className="cut_source_controls">
                            <select value={orderId} onChange={(e) => chooseOrder(e.target.value)} aria-label="Pedido">
                                <option value="">Elige el pedido...</option>
                                {orders.map((o) => (
                                    <option key={o.id} value={o.id}>
                                        {o.name} · {o.project_name} · entrega {formatDay(o.committed_delivery_date)} · {millStatusLabel(o.mill_status).text}
                                    </option>
                                ))}
                            </select>
                            <label className="inline_check">
                                <input type="checkbox" checked={onlyMachine} onChange={(e) => setOnlyMachine(e.target.checked)} />
                                Solo los refuerzos que opera {machine.name}
                            </label>
                        </div>
                    )}

                    {order && (
                        <>
                            {visible.length === 0 ? (
                                <p className="members_message">
                                    {machine.name} no opera ningún refuerzo de este pedido. Quita el filtro para cargar todas las líneas.
                                </p>
                            ) : (
                                <table className="members_table cut_lines">
                                    <thead>
                                        <tr>
                                            <th>
                                                <input
                                                    type="checkbox"
                                                    aria-label="Todas"
                                                    checked={visible.every((line) => selected[line.id])}
                                                    onChange={(e) => (e.target.checked ? selectAll(visible) : setSelected({}))}
                                                />
                                            </th>
                                            <th>Línea</th>
                                            <th>Figura</th>
                                            <th>Diámetro</th>
                                            <th>Longitud</th>
                                            <th>Cantidad</th>
                                            <th>Peso</th>
                                            <th />
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {visible.map((line) => (
                                            <tr key={line.id}>
                                                <td>
                                                    <input
                                                        type="checkbox"
                                                        aria-label={`Línea ${line.id}`}
                                                        checked={Boolean(selected[line.id])}
                                                        onChange={(e) => setSelected({ ...selected, [line.id]: e.target.checked })}
                                                    />
                                                </td>
                                                <td>{line.id}</td>
                                                <td className="figure_col" title={line.description ?? ''}>
                                                    <FigureIcon code={line.figure_code} size={22} /> {line.figure_code}
                                                </td>
                                                <td>{line.diameter}</td>
                                                <td>{formatM(line.length_m)}</td>
                                                <td>{formatNumber(line.quantity, 0)}</td>
                                                <td>{formatNumber(line.weight_kg)} kg</td>
                                                <td>{reservedIds.has(line.id) && <span className="badge ok">Reservada en esta máquina</span>}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                            <button
                                type="button"
                                className="cut_primary"
                                onClick={load}
                                disabled={!visible.some((line) => selected[line.id])}
                            >
                                Cargar {visible.filter((line) => selected[line.id]).length} línea(s)
                            </button>
                        </>
                    )}
                </div>
            )}
        </div>
    )
}

export default CutSourcePicker
