import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { MILL_STATUS_LABELS, formatDay, formatKg, millStatusLabel, translateOrderError } from './millOrderFormat';
import MillOrderDetail from './MillOrderDetail';
import '../projectMembers/projectMembers.css';
import '../gestoresAdmin/gestoresAdmin.css';
import '../steelMills/steelMills.css';
import '../rebarSheets/rebarSheets.css';
import '../rebarSheets/sheetOrder.css';
import './millOrders.css';


// States of the "Activos" filter
const ACTIVE_STATUSES = ['sent', 'accepted', 'in_production', 'ready']


// Orders inbox of the steel mill (GET /mill-orders): a list filtered by state
// that opens one order (MillOrderDetail). A super user sees every mill and can
// filter by one of them.
function MillOrdersPanel(props) {

    //From props
    const me = props.me                 // GET /users/me
    const mills = props.mills ?? []     // super user: steel mills for the filter

    const [orders, setOrders] = useState([])
    const [statusFilter, setStatusFilter] = useState('active')  // 'active' | 'all' | a mill_status
    const [millFilter, setMillFilter] = useState('')            // super user: steel mill id

    //To show Components
    const [openId, setOpenId] = useState(null)
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetOrders = async () => {

        setIsLoading(true)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/mill-orders${millFilter ? `?steel_mill_id=${millFilter}` : ''}`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar los pedidos. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateOrderError(response.message), serverResponse: response })
                } else {
                    setOrders(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetOrders error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    useEffect(() => {
        fetchToGetOrders()
    }, [millFilter])


    if (openId !== null) {
        return (
            <MillOrderDetail
                orderId={openId}
                me={me}
                onBack={() => {
                    setOpenId(null)
                    fetchToGetOrders()
                }}
            />
        )
    }

    const filtered = orders.filter((order) =>
        statusFilter === 'all' ? true
            : statusFilter === 'active' ? ACTIVE_STATUSES.includes(order.mill_status)
                : order.mill_status === statusFilter
    )
    const pendingCount = orders.filter((order) => order.mill_status === 'sent').length


    return (
        <div className="members_panel mill_orders_panel">
            <div className="members_header">
                <h2>
                    Pedidos
                    {pendingCount > 0 && <span className="gestor_status invited">{pendingCount} por responder</span>}
                </h2>
                <div className="order_filters">
                    {me.is_superuser && (
                        <select
                            className="gestor_select"
                            value={millFilter}
                            onChange={(e) => setMillFilter(e.target.value)}
                            aria-label="Siderúrgica"
                        >
                            <option value="">Todas las siderúrgicas</option>
                            {mills.map((mill) => <option key={mill.id} value={mill.id}>{mill.name}</option>)}
                        </select>
                    )}
                    <select
                        className="gestor_select"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        aria-label="Estado"
                    >
                        <option value="active">Activos</option>
                        {Object.entries(MILL_STATUS_LABELS).map(([key, label]) => (
                            <option key={key} value={key}>{label.text}</option>
                        ))}
                        <option value="all">Todos</option>
                    </select>
                    <button type="button" className="secondary_button" onClick={() => fetchToGetOrders()} disabled={isLoading}>
                        Recargar
                    </button>
                </div>
            </div>

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}

            {isLoading && orders.length === 0 && <p className="members_message">Cargando pedidos...</p>}

            {!isLoading && !error.isError && filtered.length === 0 && (
                <p className="members_message">
                    {orders.length === 0 ? 'Aún no han llegado pedidos.' : 'No hay pedidos con este estado.'}
                </p>
            )}

            {filtered.length > 0 && (
                <div className="members_table_wrapper">
                    <table className="members_table">
                        <thead>
                            <tr>
                                {me.is_superuser && <th>Siderúrgica</th>}
                                <th>Cartilla</th>
                                <th>Proyecto</th>
                                <th>Ciudad</th>
                                <th>Estado</th>
                                <th>Peso [ kg ]</th>
                                <th>Fecha solicitada</th>
                                <th>Fecha comprometida</th>
                                <th>Planta</th>
                                <th>Responsable</th>
                                <th aria-label="Acciones" />
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map((order) => {
                                const label = millStatusLabel(order.mill_status)
                                return (
                                    <tr key={order.id}>
                                        {me.is_superuser && <td>{order.steel_mill_name}</td>}
                                        <td>{order.name}</td>
                                        <td>{order.project_name}</td>
                                        <td>{order.project_city ?? '-'}</td>
                                        <td><span className={`order_badge ${label.tone}`}>{label.text}</span></td>
                                        <td>{formatKg(order.total_weight_kg)}</td>
                                        <td>{formatDay(order.requested_delivery_date)}</td>
                                        <td>{formatDay(order.committed_delivery_date)}</td>
                                        <td>{order.plant_name ?? '-'}</td>
                                        <td>{order.assigned_to_name ?? order.assigned_to_email ?? '-'}</td>
                                        <td>
                                            <button type="button" className="secondary_button open_order" onClick={() => setOpenId(order.id)}>
                                                Abrir
                                            </button>
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    )
}

export default MillOrdersPanel
