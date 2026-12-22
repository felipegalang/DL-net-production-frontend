import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import FigureIcon from '../rebarSheetEditor/FigureIcon';
import { FIGURES_BY_CODE } from '../rebarSheetEditor/figures';
import MovementHistory from '../rebarSheets/MovementHistory';
import { formatDate, formatTime } from '../rebarSheets/rebarSheetFormat';
import { canHandleOrders, formatDay, formatKg, millStatusLabel, translateOrderError } from './millOrderFormat';
import MillOrderActions from './MillOrderActions';
import PlantComparison from './PlantComparison';
import OrderMachinePlan from '../plantSchedule/OrderMachinePlan';


// States in which the order is planned in the machines of its plant
const PLANNABLE = ['accepted', 'in_production']


// An order as the steel mill sees it: project and dates, actions by state,
// weight by diameter against the stock of each plant, the reinforcement lines
// (read only) and the movement history. Accepted orders: state of the machines
// of the plant and the reservation of their time per reinforcement.
function MillOrderDetail(props) {

    //From props
    const orderId = props.orderId
    const me = props.me             // GET /users/me
    // props.onBack()               back to the list
    // props.onChanged(order)       the order changed (to update the list)

    const [order, setOrder] = useState(null)

    //To show Components
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetOrder = async () => {

        setIsLoading(true)

        try {
            const request = await apiFetch(`/mill-orders/${orderId}`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar el pedido. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateOrderError(response.message), serverResponse: response })
                } else {
                    setOrder(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetOrder error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const changed = (newOrder) => {
        setOrder(newOrder)
        if (props.onChanged) props.onChanged(newOrder)
    }


    useEffect(() => {
        setError({ isError: false })
        fetchToGetOrder()
    }, [orderId])


    const header = (
        <div className="members_header">
            <h2>
                <button type="button" className="link_button" onClick={() => props.onBack()}>
                    ← Pedidos
                </button>
                {order?.name ?? 'Pedido'}
            </h2>
        </div>
    )

    if (!order) {
        return (
            <div className="members_panel">
                {header}
                {error.isError
                    ? <p className="members_error" role="alert">{error.message}</p>
                    : <p className="members_message">{isLoading ? 'Cargando pedido...' : ''}</p>}
            </div>
        )
    }

    const label = millStatusLabel(order.mill_status)
    const lines = Array.isArray(order.reinforcements?.lines) ? order.reinforcements.lines : []
    const canHandle = canHandleOrders(me, order.steel_mill_id)
    const plannable = Boolean(order.plant_id) && PLANNABLE.includes(order.mill_status)


    return (
        <div className="members_panel mill_order_detail">
            {header}

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}

            {plannable && <OrderMachinePlan order={order} canReserve={canHandle} />}
            {order.mill_status === 'sent' && canHandle && (
                <p className="members_message">
                    Al aceptar el pedido y asignarle una planta podrás ver aquí el estado de sus máquinas y reservar su tiempo de operación.
                </p>
            )}

            <div className="sheet_paper">
                <div className={`sheet_order ${label.tone}`}>
                    <div className="order_status">
                        <span className={`order_badge ${label.tone}`}>{label.text}</span>
                        <span className="order_status_text">{label.description}</span>
                    </div>

                    <dl className="order_info">
                        <div><dt>Proyecto</dt><dd>{order.project.name}</dd></div>
                        <div><dt>Cliente</dt><dd>{order.project.client_name ?? '-'}</dd></div>
                        <div><dt>Ciudad de la obra</dt><dd>{order.project.city ?? '-'}</dd></div>
                        <div><dt>Ubicación</dt><dd>{order.project.location ?? '-'}</dd></div>
                        <div><dt>Enviada por</dt><dd>{order.sent_by_email ?? '-'}</dd></div>
                        <div><dt>Enviada el</dt><dd>{formatDate(order.sent_at)} {formatTime(order.sent_at)}</dd></div>
                        <div><dt>Fecha solicitada</dt><dd>{formatDay(order.requested_delivery_date)}</dd></div>
                        <div><dt>Fecha comprometida</dt><dd>{formatDay(order.committed_delivery_date)}</dd></div>
                        <div><dt>Planta</dt><dd>{order.plant_name ?? '-'}</dd></div>
                        <div><dt>Responsable</dt><dd>{order.assigned_to_name ?? order.assigned_to_email ?? '-'}</dd></div>
                        <div><dt>Peso total</dt><dd>{formatKg(order.total_weight_kg)} kg</dd></div>
                    </dl>

                    {order.mill_status === 'rejected' && order.rejection_reason && (
                        <p className="order_reason">Motivo del rechazo: {order.rejection_reason}</p>
                    )}

                    {canHandle && (
                        <MillOrderActions
                            order={order}
                            me={me}
                            onChanged={changed}
                            onReload={() => fetchToGetOrder()}
                        />
                    )}
                </div>

                <h4 className="paper_title">Peso por diámetro y disponibilidad de las plantas</h4>
                <PlantComparison order={order} />

                <h4 className="paper_title">Refuerzos</h4>
                {lines.length === 0 ? (
                    <p className="message">Esta cartilla no tiene refuerzos</p>
                ) : (
                    <table className="lines">
                        <thead>
                            <tr>
                                <th>Línea</th>
                                <th>Diámetro<br />No.</th>
                                <th>Dimensiones<br />[ m ]</th>
                                <th>Longitud<br />[ m ]</th>
                                <th>Peso<br />[ kg ]</th>
                                <th>Figura</th>
                                <th>Cantidad<br />[ un ]</th>
                                <th>Notas</th>
                            </tr>
                        </thead>
                        <tbody>
                            {lines.map((line, i) => (
                                <tr key={String(line.id ?? i + 1)}>
                                    <td>{i + 1}</td>
                                    <td>{line.diameter ?? '-'}</td>
                                    <td className="dimensions">
                                        {(line.dimensions ?? []).map((d) => (
                                            <div key={d.label}>{d.label}= {d.value} {d.unit ?? 'm'}</div>
                                        ))}
                                    </td>
                                    <td>{line.length ?? '-'}</td>
                                    <td>{line.weight ?? '-'}</td>
                                    <td title={line.description}>
                                        {FIGURES_BY_CODE[line.figure]
                                            ? <FigureIcon code={line.figure} size={34} />
                                            : (line.figure ?? '-')}
                                    </td>
                                    <td>{line.quantity ?? '-'}</td>
                                    <td>{line.notes ?? ''}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}

                <MovementHistory
                    sheet={order}
                    basePath="/mill-orders"
                    canRevert={false}
                    onChanged={changed}
                    onReload={() => fetchToGetOrder()}
                />
            </div>
        </div>
    )
}

export default MillOrderDetail
