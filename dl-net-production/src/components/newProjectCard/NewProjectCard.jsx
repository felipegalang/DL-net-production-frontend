import React, { useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import CitySelect from '../cities/CitySelect';
import '../projectCard/projectCard.css';
import './newProjectCard.css';


// Card that works as a button to create a new project.
// Click -> shows a small form inside the card -> POST /projects.
// The city of the site defines which steel mills can receive its rebar sheets.
function NewProjectCard(props) {

    //From props
    // props.onCreated(project)  (optional) receives the created project

    const [name, setName] = useState('')
    const [cityId, setCityId] = useState(null)

    //To show Components
    const [isEditing, setIsEditing] = useState(false)
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    // The backend takes the creator from the session and makes them admin
    const fetchToCreateProject = async () => {

        setIsLoading(true)
        setError({ isError: false })

        const formData = {
            "name": name.trim(),
            ...(cityId !== null ? { "city_id": cityId } : {})
        }

        try {
            const request = await apiFetch('/projects', {
                method: 'POST',
                body: formData
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible crear el proyecto. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible crear el proyecto', serverResponse: response })
                } else {
                    resetForm()
                    if (props.onCreated) props.onCreated(response)
                }
            }
        } catch (error) {
            console.error('fetchToCreateProject error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const resetForm = () => {
        setIsEditing(false)
        setName('')
        setCityId(null)
        setError({ isError: false })
    }

    const handleSubmit = (e) => {
        e.preventDefault()
        if (!name.trim()) {
            setError({ isError: true, message: 'Escribe un nombre' })
            return
        }
        fetchToCreateProject()
    }


    if (!isEditing) {
        return (
            <button
                type="button"
                className="projectcard_container newprojectcard_container"
                onClick={() => setIsEditing(true)}
            >
                <span className="plus">+</span>
                <span className="title">Nuevo proyecto</span>
            </button>
        )
    }

    return (
        <form
            className="projectcard_container newprojectcard_container editing"
            onSubmit={handleSubmit}
        >
            <span className="title">Nuevo proyecto</span>

            <input
                type="text"
                placeholder="Nombre del proyecto"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && resetForm()}
                disabled={isLoading}
                maxLength={255}
                autoFocus
            />

            <CitySelect
                value={cityId}
                onChange={(id) => setCityId(id)}
                placeholder="Ciudad de la obra (opcional)"
                disabled={isLoading}
                ariaLabel="Ciudad de la obra"
            />

            {error.isError && <span className="error">{error.message}</span>}

            <div className="actions">
                <button type="button" className="cancel" onClick={() => resetForm()} disabled={isLoading}>
                    Cancelar
                </button>
                <button type="submit" className="create" disabled={isLoading}>
                    {isLoading ? 'Creando...' : 'Crear'}
                </button>
            </div>
        </form>
    )
}

export default NewProjectCard
