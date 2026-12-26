import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { MOVEMENT_LABELS, formatDate, formatMovementDetail, formatTime } from './rebarSheetFormat';


// Movement history of a rebar sheet (newest first). Receptions not yet
// returned can be returned by users with the revert_movements permission.
// Used inside the rebar sheet panel (RebarSheetDetail) and, read only, in the
// order panel of the steel mill (MillOrderDetail, basePath '/mill-orders').
function MovementHistory(props) {

    //From props
    const sheet = props.sheet           // full rebar sheet: its version changes after each movement
    const canRevert = props.canRevert   // permission revert_movements
    const basePath = props.basePath ?? '/rebar-sheets'   // where the history is read from

    const [movements, setMovements] = useState([])

    //To show Components
    const [isLoading, setIsLoading] = useState(false)
    const [confirmId, setConfirmId] = useState(null)    // movement waiting for "Confirmar"
    const [revertingId, setRevertingId] = useState(null)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetMovements = async () => {

        setIsLoading(true)

        try {
            const request = await apiFetch(`${basePath}/${sheet.id}/movements`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar el historial. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible cargar el historial', serverResponse: response })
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


    const fetchToRevertMovement = async (movement) => {

        setRevertingId(movement.id)
        setError({ isError: false })

        const formData = {
            "version": sheet.version
        }

        try {
            const request = await apiFetch(`/rebar-sheets/${sheet.id}/movements/${movement.id}/revert`, {
                method: 'POST',
                body: formData
            })

            setRevertingId(null)
            setConfirmId(null)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible devolver la recepción. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status === 409 && response.code === 'assigned_to_elements') {
                    // Its pieces are assigned to elements in the warehouse
                    setError({ isError: true, message: 'No se puede devolver: parte de estas piezas ya están asignadas a elementos en el Almacén. Devuélvelas al almacén primero.' })
                } else if (request.status === 409) {
                    setError({ isError: true, message: 'La cartilla cambió o esta recepción ya fue devuelta. Se recargaron los datos.' })
                    props.onReload()
                    fetchToGetMovements()
                } else if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible devolver la recepción', serverResponse: response })
                } else {
                    props.onChanged(response)
                }
            }
        } catch (error) {
            console.error('fetchToRevertMovement error:', error)
            setRevertingId(null)
            setConfirmId(null)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    // Loads the history, and reloads it after each reception or return (new version)
    useEffect(() => {
        fetchToGetMovements()
    }, [sheet.id, sheet.version])


    // Rebar sheets created before the history existed have no "created" movement
    const missingOlderHistory = !isLoading && movements.length > 0 && !movements.some((m) => m.type === 'created')


    return (
        <div className="movement_history">
            <h4>Historial de movimientos</h4>

            {missingOlderHistory && (
                <p className="history_note">
                    Esta cartilla se creó antes de que existiera el historial: los movimientos anteriores no aparecen aquí.
                </p>
            )}

            {error.isError && <p className="message error">{error.message}</p>}

            {isLoading && movements.length === 0 ? (
                <p className="message">Cargando historial...</p>
            ) : movements.length === 0 ? (
                <p className="message">Sin movimientos registrados.</p>
            ) : (
                <table className="movements">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Fecha</th>
                            <th>Movimiento</th>
                            <th>Por</th>
                            <th>Detalle</th>
                            {canRevert && <th aria-label="Acciones" />}
                        </tr>
                    </thead>
                    <tbody>
                        {movements.map((movement) => {
                            const returned = Boolean(movement.reverted_by_movement_id)
                            const revertible = movement.type === 'received' && !returned

                            return (
                                <tr key={movement.id} className={returned ? 'returned' : ''}>
                                    <td>{movement.id}</td>
                                    <td>{formatDate(movement.created_at)} {formatTime(movement.created_at)}</td>
                                    <td className={`type ${movement.type}`}>
                                        {MOVEMENT_LABELS[movement.type] ?? movement.type}
                                        {movement.reverts_movement_id && ` de #${movement.reverts_movement_id}`}
                                        {returned && <span className="tag">Devuelta</span>}
                                    </td>
                                    <td>{movement.performed_by_email ?? '-'}</td>
                                    <td>{formatMovementDetail(movement, sheet.reinforcements?.lines ?? []) || '-'}</td>
                                    {canRevert && (
                                        <td className="history_actions">
                                            {revertible && (confirmId === movement.id ? (
                                                <span className="confirm_revert">
                                                    <button
                                                        type="button"
                                                        className="danger"
                                                        onClick={() => fetchToRevertMovement(movement)}
                                                        disabled={revertingId === movement.id}
                                                    >
                                                        {revertingId === movement.id ? 'Devolviendo...' : 'Confirmar'}
                                                    </button>
                                                    <button type="button" onClick={() => setConfirmId(null)}>No</button>
                                                </span>
                                            ) : (
                                                <button type="button" className="revert" onClick={() => setConfirmId(movement.id)}>
                                                    Devolver
                                                </button>
                                            ))}
                                        </td>
                                    )}
                                </tr>
                            )
                        })}
                    </tbody>
                </table>
            )}
        </div>
    )
}

export default MovementHistory
