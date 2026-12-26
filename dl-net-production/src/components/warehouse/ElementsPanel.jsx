import React, { useEffect, useState } from 'react'
import ElementForm from './ElementForm';
import ElementDetail from './ElementDetail';
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { kgText } from '../rebarSheets/rebarSheetFormat';


// Elementos: list of the elements of the project (column C3, beam V-12...)
// with their main rebar sheet and progress (assigned and installed of what
// they need), in pieces and kg; the progress bar is by weight. Opening one shows ElementDetail; "+ Nuevo elemento" ElementForm.
function ElementsPanel(props) {

    //From props
    const project = props.project
    const canManage = props.canManage     // manage_warehouse
    const canCorrect = props.canCorrect   // revert_movements

    const [elements, setElements] = useState([])
    const [search, setSearch] = useState('')
    const [selectedId, setSelectedId] = useState(null)

    //To show Components
    const [isLoading, setIsLoading] = useState(false)
    const [isCreating, setIsCreating] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetElements = async () => {

        setIsLoading(true)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/projects/${project.id}/elements`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar los elementos. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible cargar los elementos.', serverResponse: response })
                } else {
                    setElements(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetElements error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    useEffect(() => {
        fetchToGetElements()
    }, [project.id])


    const term = search.trim().toLowerCase()
    const filtered = elements.filter((e) =>
        e.name.toLowerCase().includes(term) || (e.rebar_sheet_name ?? '').toLowerCase().includes(term)
    )
    const percent = (n, of) => (of > 0 ? Math.round((n / of) * 100) : 0)


    if (selectedId !== null) {
        return (
            <ElementDetail
                project={project}
                elementId={selectedId}
                canManage={canManage}
                canCorrect={canCorrect}
                onBack={() => {
                    setSelectedId(null)
                    fetchToGetElements()
                }}
                onDeleted={() => {
                    setSelectedId(null)
                    fetchToGetElements()
                }}
            />
        )
    }

    if (isCreating) {
        return (
            <ElementForm
                project={project}
                onCancel={() => setIsCreating(false)}
                onSaved={(element) => {
                    setIsCreating(false)
                    setSelectedId(element.id)
                }}
            />
        )
    }


    return (
        <div className="elements_panel">
            <div className="warehouse_toolbar">
                <input
                    type="search"
                    placeholder="Elemento o cartilla"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
                {canManage && (
                    <button type="button" className="primary" onClick={() => setIsCreating(true)}>
                        + Nuevo elemento
                    </button>
                )}
            </div>

            {error.isError && <p className="message error">{error.message}</p>}

            {isLoading && elements.length === 0 && <p className="message">Cargando elementos...</p>}

            {!isLoading && !error.isError && elements.length === 0 && (
                <p className="message">
                    Este proyecto todavía no tiene elementos.
                    {canManage && ' Crea uno y asígnale su cartilla para empezar a entregarle refuerzos.'}
                </p>
            )}

            {elements.length > 0 && filtered.length === 0 && (
                <p className="message">Ningún elemento coincide con "{search}"</p>
            )}

            {filtered.length > 0 && (
                <table className="warehouse_table elements_table">
                    <thead>
                        <tr>
                            <th>Elemento</th>
                            <th>Cartilla principal</th>
                            <th className="qty">Necesita</th>
                            <th className="qty">Asignado</th>
                            <th className="qty">Instalado</th>
                            <th>Avance</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.map((element) => (
                            <tr key={element.id} className="clickable" onClick={() => setSelectedId(element.id)}>
                                <td className="element_name">
                                    <button type="button" className="link" onClick={() => setSelectedId(element.id)}>{element.name}</button>
                                    {element.description && <div className="element_description">{element.description}</div>}
                                </td>
                                <td>{element.rebar_sheet_name ?? <span className="muted">Sin cartilla</span>}</td>
                                <td className="qty">{kgText(element.needed_kg)}<div className="kg_note">{element.needed} un</div></td>
                                <td className="qty">{kgText(element.assigned_kg)}<div className="kg_note">{element.assigned} un</div></td>
                                <td className="qty">{kgText(element.installed_kg)}<div className="kg_note">{element.installed} un</div></td>
                                <td>
                                    <div className="progress" title={`${percent(element.installed_kg, element.needed_kg)} % instalado · ${percent(element.assigned_kg, element.needed_kg)} % asignado (por peso)`}>
                                        <span className="installed" style={{ width: `${percent(element.installed_kg, element.needed_kg)}%` }} />
                                        <span className="assigned" style={{ width: `${percent(element.assigned_kg - element.installed_kg, element.needed_kg)}%` }} />
                                    </div>
                                    <span className="progress_text">{percent(element.installed_kg, element.needed_kg)} % instalado</span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    )
}

export default ElementsPanel
