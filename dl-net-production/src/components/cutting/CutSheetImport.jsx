import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import FigureIcon from '../rebarSheetEditor/FigureIcon';
import { formatDay, millStatusLabel } from '../millOrders/millOrderFormat';
import { formatM, formatNumber, isCuttable, translateCutError } from './cutting';


// Imports the rebar sheet of an order into a plan of several machines: the
// orders sent to the mill and the accepted ones of the plant. Only the lines
// with diameter and length are cut; the machine where each line is reserved
// is shown.
function CutSheetImport(props) {

    //From props
    const plant = props.plant
    const machines = props.machines     // machines of the plant (names)
    // props.onImport(order, lines), props.onClose()

    const [orders, setOrders] = useState([])
    const [orderId, setOrderId] = useState('')
    const [selected, setSelected] = useState({})       // { [lineId]: true }

    //To show Components
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetSources = async () => {

        setIsLoading(true)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/plants/${plant.id}/cutting-sources`, {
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
    const cuttable = order ? order.lines.filter(isCuttable) : []
    const count = cuttable.filter((line) => selected[line.id]).length

    const machineName = (id) => machines.find((m) => m.id === id)?.name ?? '—'
    const reservedIn = (line) => order.reservations.find((r) => r.line_ids.includes(line.id))

    const chooseOrder = (id) => {
        setOrderId(id)
        const chosen = orders.find((o) => String(o.id) === String(id))
        setSelected(Object.fromEntries((chosen ? chosen.lines.filter(isCuttable) : []).map((line) => [line.id, true])))
    }

    const importLines = () => {
        const lines = cuttable.filter((line) => selected[line.id])
        if (lines.length > 0) props.onImport(order, lines)
    }


    useEffect(() => {
        fetchToGetSources()
    }, [])


    return (
        <div className="cut_source_panel">
            {error.isError && <p className="members_error" role="alert">{error.message}</p>}
            {isLoading && <p className="members_message">Cargando pedidos...</p>}

            {!isLoading && !error.isError && orders.length === 0 && (
                <p className="members_message">
                    No hay pedidos enviados a la siderúrgica ni aceptados en {plant.name} con refuerzos para cortar. Crea la cartilla
                    con las figuras.
                </p>
            )}

            {orders.length > 0 && (
                <div className="cut_source_controls">
                    <select value={orderId} onChange={(e) => chooseOrder(e.target.value)} aria-label="Pedido">
                        <option value="">Elige el pedido...</option>
                        {orders.map((o) => (
                            <option key={o.id} value={o.id}>
                                {o.name} · {o.project_name} · entrega {formatDay(o.committed_delivery_date ?? o.requested_delivery_date)} · {millStatusLabel(o.mill_status).text}
                            </option>
                        ))}
                    </select>
                    <button type="button" className="link_button" onClick={() => props.onClose()}>Cancelar</button>
                </div>
            )}

            {order && (
                <>
                    <table className="members_table cut_lines">
                        <thead>
                            <tr>
                                <th>
                                    <input
                                        type="checkbox"
                                        aria-label="Todas"
                                        checked={cuttable.length > 0 && cuttable.every((line) => selected[line.id])}
                                        onChange={(e) => setSelected(e.target.checked ? Object.fromEntries(cuttable.map((l) => [l.id, true])) : {})}
                                    />
                                </th>
                                <th>Línea</th>
                                <th>Figura</th>
                                <th>Definición</th>
                                <th>Diámetro</th>
                                <th>Longitud</th>
                                <th>Cantidad</th>
                                <th>Peso</th>
                                <th>Reservada en</th>
                            </tr>
                        </thead>
                        <tbody>
                            {order.lines.map((line) => {
                                const canCut = isCuttable(line)
                                const reservation = canCut ? reservedIn(line) : null
                                return (
                                    <tr key={line.id} className={canCut ? '' : 'cut_line_off'}>
                                        <td>
                                            <input
                                                type="checkbox"
                                                aria-label={`Línea ${line.id}`}
                                                disabled={!canCut}
                                                checked={canCut && Boolean(selected[line.id])}
                                                onChange={(e) => setSelected({ ...selected, [line.id]: e.target.checked })}
                                            />
                                        </td>
                                        <td>{line.id}</td>
                                        <td className="figure_col"><FigureIcon code={line.figure_code} size={22} /> {line.figure_code}</td>
                                        <td className="cut_definition">{line.description ?? '—'}</td>
                                        <td>{line.diameter ?? '—'}</td>
                                        <td>{line.length_m ? formatM(line.length_m) : '—'}</td>
                                        <td>{formatNumber(line.quantity, 0)}</td>
                                        <td>{formatNumber(line.weight_kg)} kg</td>
                                        <td>
                                            {canCut
                                                ? (reservation ? <span className="badge ok">{machineName(reservation.machine_id)}</span> : '—')
                                                : <span className="muted_text">No se corta de barras</span>}
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                    <button type="button" className="cut_primary" onClick={importLines} disabled={count === 0}>
                        Importar {count} línea(s)
                    </button>
                </>
            )}
        </div>
    )
}

export default CutSheetImport
