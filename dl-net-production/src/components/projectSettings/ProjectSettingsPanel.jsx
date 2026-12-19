import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { formatDay } from '../millOrders/millOrderFormat';
import CitySelect from '../cities/CitySelect';
import { translateCityError } from '../cities/citiesCache';
import '../projectMembers/projectMembers.css';
import '../steelMills/steelMills.css';
import './projectSettings.css';


// Keep the keys in sync with the CHECK of projects.status (database/db.sql)
const PROJECT_STATUSES = [
    { key: 'active', label: 'Activo' },
    { key: 'paused', label: 'En pausa' },
    { key: 'finished', label: 'Terminado' },
    { key: 'archived', label: 'Archivado' }
]

const FIELDS = [
    { key: 'name', label: 'Nombre', maxLength: 255, required: true },
    { key: 'code', label: 'Código', maxLength: 50 },
    { key: 'client_name', label: 'Cliente', maxLength: 255 },
    { key: 'location', label: 'Dirección / ubicación', maxLength: 255 },
    { key: 'start_date', label: 'Fecha de inicio', type: 'date' },
    { key: 'end_date', label: 'Fecha de finalización', type: 'date' }
]

// Spanish text for the errors of PUT /projects/:id
const PROJECT_ERRORS = {
    'name is required': 'El nombre del proyecto es obligatorio.',
    'end_date cannot be before start_date': 'La fecha de finalización no puede ser anterior a la de inicio.',
    'Project code already exists': 'Ya existe un proyecto con ese código.',
    'No fields to update': 'No hay cambios para guardar.',
    'Invalid input format': 'Hay una fecha inválida. Revísala.',
    'Invalid value': 'Hay un valor inválido. Revisa el estado del proyecto.',
    'Missing permission: admin': 'Solo un administrador del proyecto puede modificar sus datos.'
}

const translateProjectError = (message) => PROJECT_ERRORS[message] ?? translateCityError(message) ?? 'No fue posible guardar los cambios. Intenta de nuevo.'

const statusLabel = (key) => PROJECT_STATUSES.find((s) => s.key === key)?.label ?? key ?? '—'

// Values of the form: text fields as '' instead of null; city_id stays a number or null
const formOf = (project) => ({
    ...Object.fromEntries([...FIELDS.map((f) => f.key), 'description', 'status'].map((key) => [key, project[key] ?? ''])),
    city_id: project.city_id ?? null
})


// Data of the project: name, code, client, city, location, status, dates and
// description. Any member sees them; only an administrator can edit them.
function ProjectSettingsPanel(props) {

    //From props
    const project = props.project       // selected project ({ id, name, permissions, ... })
    const canEdit = props.canEdit       // permission admin
    // props.onSaved(project)           the project was saved

    const [form, setForm] = useState(formOf(project))

    //To show Components
    const [isEditing, setIsEditing] = useState(false)
    const [isSaving, setIsSaving] = useState(false)
    const [savedMessage, setSavedMessage] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToUpdateProject = async (changes) => {

        setIsSaving(true)
        setError({ isError: false })

        const formData = changes

        try {
            const request = await apiFetch(`/projects/${project.id}`, {
                method: 'PUT',
                body: formData
            })

            setIsSaving(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible guardar el proyecto. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateProjectError(response.message), serverResponse: response })
                } else {
                    setIsEditing(false)
                    setSavedMessage(true)
                    props.onSaved(response)
                }
            }
        } catch (error) {
            console.error('fetchToUpdateProject error:', error)
            setIsSaving(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const setField = (key, value) => setForm({ ...form, [key]: value })

    // Only the fields that changed; '' is sent as null (clears the field)
    const changesOf = () => {
        const original = formOf(project)
        const changes = {}
        for (const key of Object.keys(form)) {
            if (key === 'city_id') {
                if (form.city_id !== original.city_id) changes.city_id = form.city_id
                continue
            }
            const value = typeof form[key] === 'string' ? form[key].trim() : form[key]
            if (value !== String(original[key]).trim()) changes[key] = value === '' ? null : value
        }
        return changes
    }

    const handleSubmit = (e) => {
        e.preventDefault()
        if (!form.name.trim()) {
            setError({ isError: true, message: 'El nombre del proyecto es obligatorio.' })
            return
        }
        if (form.start_date && form.end_date && form.end_date < form.start_date) {
            setError({ isError: true, message: 'La fecha de finalización no puede ser anterior a la de inicio.' })
            return
        }
        const changes = changesOf()
        if (Object.keys(changes).length === 0) {
            setIsEditing(false)
            return
        }
        fetchToUpdateProject(changes)
    }

    const cancelEdit = () => {
        setForm(formOf(project))
        setError({ isError: false })
        setIsEditing(false)
    }


    // The project changed (saved here or elsewhere): show its current data
    useEffect(() => {
        if (!isEditing) setForm(formOf(project))
    }, [project])

    // If the user loses the admin permission while editing
    useEffect(() => {
        if (!canEdit && isEditing) cancelEdit()
    }, [canEdit])


    return (
        <div className="members_panel project_settings">
            <div className="members_header">
                <h2>Datos del proyecto</h2>
                {canEdit && !isEditing && (
                    <button
                        type="button"
                        className="secondary_button"
                        onClick={() => {
                            setSavedMessage(false)
                            setIsEditing(true)
                        }}
                    >
                        Editar datos
                    </button>
                )}
            </div>

            {!canEdit && (
                <p className="hint">Solo un administrador del proyecto puede modificar estos datos.</p>
            )}

            {savedMessage && !isEditing && <p className="members_notice">Cambios guardados.</p>}

            {isEditing ? (
                <form className="mill_form" onSubmit={handleSubmit}>
                    <div className="mill_form_grid">
                        {FIELDS.map((field) => (
                            <label key={field.key} title={field.hint ?? ''}>
                                {field.label}{field.required ? ' *' : ''}
                                <input
                                    type={field.type ?? 'text'}
                                    value={form[field.key]}
                                    onChange={(e) => setField(field.key, e.target.value)}
                                    maxLength={field.maxLength}
                                    disabled={isSaving}
                                    required={field.required}
                                />
                            </label>
                        ))}

                        <label title="Define qué siderúrgicas pueden recibir las cartillas">
                            Ciudad de la obra
                            <CitySelect
                                value={form.city_id}
                                onChange={(id) => setField('city_id', id)}
                                placeholder="Sin ciudad"
                                disabled={isSaving}
                            />
                        </label>

                        <label>
                            Estado
                            <select value={form.status} onChange={(e) => setField('status', e.target.value)} disabled={isSaving}>
                                {PROJECT_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                            </select>
                        </label>

                        <label className="wide">
                            Descripción
                            <textarea
                                rows={3}
                                value={form.description}
                                onChange={(e) => setField('description', e.target.value)}
                                disabled={isSaving}
                            />
                        </label>
                    </div>

                    {error.isError && <p className="members_error" role="alert">{error.message}</p>}

                    <div className="mill_form_actions">
                        <button type="submit" className="primary" disabled={isSaving}>
                            {isSaving ? 'Guardando...' : 'Guardar cambios'}
                        </button>
                        <button type="button" onClick={() => cancelEdit()} disabled={isSaving}>
                            Cancelar
                        </button>
                    </div>
                </form>
            ) : (
                <dl className="mill_info">
                    <div><dt>Nombre</dt><dd>{project.name}</dd></div>
                    <div><dt>Código</dt><dd>{project.code ?? '—'}</dd></div>
                    <div><dt>Cliente</dt><dd>{project.client_name ?? '—'}</dd></div>
                    <div><dt>Ciudad de la obra</dt><dd>{project.city ? `${project.city} — ${project.city_department}` : '—'}</dd></div>
                    <div><dt>Dirección / ubicación</dt><dd>{project.location ?? '—'}</dd></div>
                    <div><dt>Estado</dt><dd>{statusLabel(project.status)}</dd></div>
                    <div><dt>Fecha de inicio</dt><dd>{project.start_date ? formatDay(project.start_date) : '—'}</dd></div>
                    <div><dt>Fecha de finalización</dt><dd>{project.end_date ? formatDay(project.end_date) : '—'}</dd></div>
                    <div className="wide"><dt>Descripción</dt><dd>{project.description ?? '—'}</dd></div>
                </dl>
            )}
        </div>
    )
}

export default ProjectSettingsPanel
