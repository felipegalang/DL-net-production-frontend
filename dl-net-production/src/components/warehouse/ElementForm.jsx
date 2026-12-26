import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { translateWarehouseError } from './warehouseFormat';


// Form to create an element or edit one: name, description and main rebar
// sheet (the reinforcements it needs). The sheet cannot change while the
// element has pieces assigned (lockSheet).
function ElementForm(props) {

    //From props
    const project = props.project
    const element = props.element ?? null     // element to edit, or null to create
    const lockSheet = props.lockSheet ?? false
    // props.onCancel()
    // props.onSaved(element)  the element saved (with its detail)

    const [sheets, setSheets] = useState([])
    const [name, setName] = useState(element?.name ?? '')
    const [description, setDescription] = useState(element?.description ?? '')
    const [sheetId, setSheetId] = useState(element?.rebar_sheet_id ? String(element.rebar_sheet_id) : '')

    //To show Components
    const [isLoadingSheets, setIsLoadingSheets] = useState(false)
    const [isSaving, setIsSaving] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetSheets = async () => {

        setIsLoadingSheets(true)

        try {
            const request = await apiFetch(`/projects/${project.id}/rebar-sheets`, {
                method: 'GET'
            })

            setIsLoadingSheets(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar las cartillas. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible cargar las cartillas del proyecto.', serverResponse: response })
                } else {
                    setSheets(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetSheets error:', error)
            setIsLoadingSheets(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const fetchToSaveElement = async () => {

        setIsSaving(true)
        setError({ isError: false })

        const formData = {
            "name": name.trim(),
            "description": description.trim()
        }
        if (!lockSheet) formData.rebar_sheet_id = sheetId === '' ? null : Number(sheetId)

        try {
            const request = await apiFetch(element ? `/elements/${element.id}` : `/projects/${project.id}/elements`, {
                method: element ? 'PUT' : 'POST',
                body: formData
            })

            setIsSaving(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al guardar el elemento. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateWarehouseError(response.message), serverResponse: response })
                } else {
                    props.onSaved(response)
                }
            }
        } catch (error) {
            console.error('fetchToSaveElement error:', error)
            setIsSaving(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    useEffect(() => {
        fetchToGetSheets()
    }, [project.id])


    const submit = (e) => {
        e.preventDefault()
        if (!name.trim()) {
            setError({ isError: true, message: 'Escribe el nombre del elemento.' })
            return
        }
        fetchToSaveElement()
    }


    return (
        <form className="element_form" onSubmit={submit}>
            <h3>{element ? `Editar ${element.name}` : 'Nuevo elemento'}</h3>

            <label>
                <span>Nombre</span>
                <input
                    type="text"
                    value={name}
                    maxLength={255}
                    placeholder="Ej.: Columna C3 – Piso 2"
                    onChange={(e) => setName(e.target.value)}
                    autoFocus
                />
            </label>

            <label>
                <span>Cartilla principal</span>
                <select
                    value={sheetId}
                    onChange={(e) => setSheetId(e.target.value)}
                    disabled={lockSheet || isLoadingSheets}
                >
                    <option value="">{isLoadingSheets ? 'Cargando cartillas...' : 'Sin cartilla'}</option>
                    {sheets.map((sheet) => (
                        <option key={sheet.id} value={sheet.id}>{sheet.name}</option>
                    ))}
                </select>
                <small>
                    {lockSheet
                        ? 'No se puede cambiar: el elemento tiene refuerzos asignados. Devuélvelos al almacén primero.'
                        : 'Los refuerzos que necesita el elemento. También podrá recibir refuerzos idénticos de otras cartillas.'}
                </small>
            </label>

            <label>
                <span>Descripción</span>
                <textarea
                    value={description}
                    maxLength={2000}
                    rows={3}
                    placeholder="Ubicación, eje, nivel... (opcional)"
                    onChange={(e) => setDescription(e.target.value)}
                />
            </label>

            {error.isError && <p className="message error">{error.message}</p>}

            <div className="form_buttons">
                <button type="button" className="secondary" onClick={() => props.onCancel()} disabled={isSaving}>
                    Cancelar
                </button>
                <button type="submit" className="primary" disabled={isSaving}>
                    {isSaving ? 'Guardando...' : element ? 'Guardar cambios' : 'Crear elemento'}
                </button>
            </div>
        </form>
    )
}

export default ElementForm
