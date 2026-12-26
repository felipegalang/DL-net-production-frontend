import React, { useEffect, useState } from 'react'
import ElementForm from './ElementForm';
import ElementLine from './ElementLine';
import WarehouseHistory from './WarehouseHistory';
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { translateWarehouseError } from './warehouseFormat';
import { kgText } from '../rebarSheets/rebarSheetFormat';


// One element: its data, one card per line of its main rebar sheet (pieces
// needed, where the assigned ones come from, assign / install / return) and
// the history of the element.
function ElementDetail(props) {

    //From props
    const project = props.project
    const elementId = props.elementId
    const canManage = props.canManage     // manage_warehouse
    const canCorrect = props.canCorrect   // revert_movements
    // props.onBack()     back to the list
    // props.onDeleted()  the element was deleted

    const [element, setElement] = useState(null)
    const [historyKey, setHistoryKey] = useState(0)     // reloads the history after each change

    //To show Components
    const [isLoading, setIsLoading] = useState(false)
    const [isEditing, setIsEditing] = useState(false)
    const [confirmDelete, setConfirmDelete] = useState(false)
    const [isDeleting, setIsDeleting] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetElement = async () => {

        setIsLoading(true)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/elements/${elementId}`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar el elemento. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateWarehouseError(response.message), serverResponse: response })
                } else {
                    setElement(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetElement error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const fetchToDeleteElement = async () => {

        setIsDeleting(true)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/elements/${elementId}`, {
                method: 'DELETE'
            })

            setIsDeleting(false)
            setConfirmDelete(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al eliminar el elemento. Intenta de nuevo.' })
            } else if (request.status === 204) {
                props.onDeleted()
            } else {
                const response = await request.json()
                setError({ isError: true, message: translateWarehouseError(response.message), serverResponse: response })
            }
        } catch (error) {
            console.error('fetchToDeleteElement error:', error)
            setIsDeleting(false)
            setConfirmDelete(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    useEffect(() => {
        fetchToGetElement()
    }, [elementId])


    const changed = (newElement) => {
        setElement(newElement)
        setHistoryKey((k) => k + 1)
    }

    const lines = element?.lines ?? []
    const needed = lines.reduce((sum, l) => sum + l.needed, 0)
    const assigned = lines.reduce((sum, l) => sum + l.assigned, 0)
    const installed = lines.reduce((sum, l) => sum + l.installed, 0)
    const hasAssigned = assigned > 0
    const kg = element?.totals_kg ?? { needed: 0, assigned: 0, installed: 0 }


    if (isEditing && element) {
        return (
            <ElementForm
                project={project}
                element={element}
                lockSheet={hasAssigned}
                onCancel={() => setIsEditing(false)}
                onSaved={(saved) => {
                    setIsEditing(false)
                    changed(saved)
                }}
            />
        )
    }


    return (
        <div className="element_detail">
            <div className="element_header">
                <button type="button" className="back" onClick={() => props.onBack()}>← Elementos</button>

                {element && (
                    <div className="element_title">
                        <h3>{element.name}</h3>
                        <span className="muted">
                            {element.rebar_sheet_name ? `Cartilla principal: ${element.rebar_sheet_name}` : 'Sin cartilla principal'}
                        </span>
                        {element.description && <p className="element_description">{element.description}</p>}
                    </div>
                )}

                {element && canManage && (
                    <div className="element_actions">
                        <button type="button" className="secondary" onClick={() => setIsEditing(true)}>Editar</button>
                        {confirmDelete ? (
                            <span className="confirm_delete">
                                <button type="button" className="danger" onClick={() => fetchToDeleteElement()} disabled={isDeleting}>
                                    {isDeleting ? 'Eliminando...' : 'Confirmar'}
                                </button>
                                <button type="button" className="secondary" onClick={() => setConfirmDelete(false)}>No</button>
                            </span>
                        ) : (
                            <button
                                type="button"
                                className="danger_outline"
                                onClick={() => setConfirmDelete(true)}
                                disabled={hasAssigned}
                                title={hasAssigned ? 'Devuelve al almacén sus refuerzos asignados antes de eliminarlo' : ''}
                            >
                                Eliminar
                            </button>
                        )}
                    </div>
                )}
            </div>

            {error.isError && <p className="message error">{error.message}</p>}

            {isLoading && !element && <p className="message">Cargando elemento...</p>}

            {element && (
                <>
                    {!element.rebar_sheet_id && (
                        <p className="message">
                            Este elemento no tiene cartilla principal.
                            {canManage && ' Usa "Editar" para asignarle una y poder entregarle refuerzos.'}
                        </p>
                    )}

                    {element.rebar_sheet_id && (
                        <div className="element_summary">
                            <span>Necesita <strong>{kgText(kg.needed)}</strong> <small>{needed} un</small></span>
                            <span>Asignado <strong>{kgText(kg.assigned)}</strong> <small>{assigned} un</small></span>
                            <span>Instalado <strong>{kgText(kg.installed)}</strong> <small>{installed} un</small></span>
                            <span>Pendiente por asignar <strong>{kgText(Math.max(0, kg.needed - kg.assigned))}</strong> <small>{needed - assigned} un</small></span>
                        </div>
                    )}

                    {lines.map((line) => (
                        <ElementLine
                            key={line.line_id}
                            elementId={element.id}
                            line={line}
                            canManage={canManage}
                            canCorrect={canCorrect}
                            onChanged={changed}
                            onReload={() => fetchToGetElement()}
                        />
                    ))}

                    <WarehouseHistory key={historyKey} projectId={project.id} elementId={element.id} />
                </>
            )}
        </div>
    )
}

export default ElementDetail
