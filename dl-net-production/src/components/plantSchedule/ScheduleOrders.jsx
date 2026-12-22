import React from 'react'
import { formatDay as formatDate, millStatusLabel } from '../millOrders/millOrderFormat';
import '../millOrders/millOrders.css';
import ScheduleTask from './ScheduleTask';
import { deadlineLabel } from './scheduleFormat';


// Accepted orders of the plant in chronological order (committed delivery
// date), each with its reinforcements: reserved, or the machines that can make
// them and the latest time to start.
function ScheduleOrders(props) {

    //From props
    const orders = props.orders         // schedule.orders
    const canReserve = props.canReserve
    // props.onChanged()


    if (orders.length === 0) {
        return <p className="members_message">No hay pedidos aceptados o en producción asignados a esta planta.</p>
    }

    return (
        <div className="schedule_orders">
            {orders.map((order) => {
                const status = millStatusLabel(order.mill_status)
                return (
                <section key={order.id} className={`schedule_order ${order.late ? 'late' : ''}`}>
                    <header>
                        <div>
                            <h5>
                                {order.name}
                                <span className={`order_badge ${status.tone}`}>{status.text}</span>
                                {order.late && <span className="badge late">Atrasado</span>}
                            </h5>
                            <p className="plant_meta">
                                {order.project_name} · Entrega comprometida {formatDate(order.committed_delivery_date)} ·
                                Terminar a más tardar el {deadlineLabel(order.deadline)}
                            </p>
                        </div>
                        <span className="reserved_count">
                            {order.reserved_count} de {order.tasks.length} refuerzo(s) reservado(s)
                        </span>
                    </header>

                    <table className="members_table schedule_tasks">
                        <thead>
                            <tr>
                                <th>Refuerzo</th>
                                <th>Peso</th>
                                <th>Máquina y tiempo límite para empezar</th>
                            </tr>
                        </thead>
                        <tbody>
                            {order.tasks.map((task) => (
                                <ScheduleTask
                                    key={`${task.figure_code}-${task.diameter}`}
                                    order={order}
                                    task={task}
                                    canReserve={canReserve}
                                    onChanged={props.onChanged}
                                />
                            ))}
                        </tbody>
                    </table>
                </section>
                )
            })}
        </div>
    )
}

export default ScheduleOrders
