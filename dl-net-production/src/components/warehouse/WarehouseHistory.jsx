import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { formatDate, formatTime } from '../rebarSheets/rebarSheetFormat';
import { WAREHOUSE_MOVEMENT_LABELS, formatWarehouseMovement } from './warehouseFormat';


// History of the warehouse of a project (newest first, last 200), or of one
// element (elementId). Read only: every movement says who did it and when.
// Used in the tab Historial of the warehouse and inside ElementDetail.
function WarehouseHistory(props) {

    //From props
    const projectId = props.projectId
    const elementId = props.elementId ?? null

    const [movements, setMovements] = useState([])

    //To show Components
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetMovements = async () => {

        setIsLoading(true)
        setError({ isError: false })

        try {
            const query = elementId === null ? '' : `?element_id=${elementId}`
            const request = await apiFetch(`/projects/${projectId}/warehouse/movements${query}`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar el historial. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible cargar el historial del almacén.', serverResponse: response })
                } else {
                    setMovements(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetMovements error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    useEffect(() => {
        fetchToGetMovements()
    }, [projectId, elementId])


    return (
        <div className="warehouse_history">
            <h4>{elementId === null ? 'Historial del almacén' : 'Historial del elemento'}</h4>

            {error.isError && <p className="message error">{error.message}</p>}

            {isLoading && movements.length === 0 ? (
                <p className="message">Cargando historial...</p>
            ) : movements.length === 0 ? (
                <p className="message">Sin movimientos registrados.</p>
            ) : (
                <table className="warehouse_table history_table">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Fecha</th>
                            {elementId === null && <th>Elemento</th>}
                            <th>Movimiento</th>
                            <th>Por</th>
                            <th>Detalle</th>
                        </tr>
                    </thead>
                    <tbody>
                        {movements.map((movement) => (
                            <tr key={movement.id}>
                                <td>{movement.id}</td>
                                <td>{formatDate(movement.created_at)} {formatTime(movement.created_at)}</td>
                                {elementId === null && (
                                    <td>
                                        {movement.element_name ?? '-'}
                                        {movement.element_id === null && movement.element_name && <span className="muted"> (eliminado)</span>}
                                    </td>
                                )}
                                <td className={`movement_type ${movement.type}`}>
                                    {WAREHOUSE_MOVEMENT_LABELS[movement.type] ?? movement.type}
                                </td>
                                <td>{movement.performed_by_email ?? '-'}</td>
                                <td className="detail">{formatWarehouseMovement(movement) || '-'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    )
}

export default WarehouseHistory
