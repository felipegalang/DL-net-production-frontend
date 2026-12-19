import React, { useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { translateMillError } from './millRoles';
import CitySelect from '../cities/CitySelect';


const EMPTY_MILL = { name: '', legal_name: '', tax_id: '', email: '', phone: '', address: '', city_id: null }

const FIELDS = [
    { key: 'name', label: 'Nombre comercial *' },
    { key: 'legal_name', label: 'Razón social' },
    { key: 'tax_id', label: 'NIT' },
    { key: 'email', label: 'Email de contacto', type: 'email' },
    { key: 'phone', label: 'Teléfono' },
    { key: 'address', label: 'Dirección' }
]


// Creates a steel mill (super user) or edits its data (super user or mill_admin).
function SteelMillForm(props) {

    //From props
    const mill = props.mill                     // null: create a new one
    const canSetStatus = props.canSetStatus     // super user: active / inactive
    // props.onSaved(mill)
    // props.onCancel()

    const [form, setForm] = useState(() => mill
        ? { ...Object.fromEntries(Object.keys(EMPTY_MILL).map((k) => [k, mill[k] ?? EMPTY_MILL[k]])), status: mill.status }
        : EMPTY_MILL)

    //To show Components
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToSaveMill = async () => {

        setIsLoading(true)
        setError({ isError: false })

        const formData = { ...form }
        if (!canSetStatus) delete formData.status

        try {
            const request = await apiFetch(mill ? `/steel-mills/${mill.id}` : '/steel-mills', {
                method: mill ? 'PUT' : 'POST',
                body: formData
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al guardar la siderúrgica. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateMillError(response.message), serverResponse: response })
                } else {
                    props.onSaved(response)
                }
            }
        } catch (error) {
            console.error('fetchToSaveMill error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const handleSubmit = (e) => {
        e.preventDefault()
        if (!form.name.trim()) {
            setError({ isError: true, message: 'El nombre es obligatorio.' })
            return
        }
        fetchToSaveMill()
    }


    return (
        <form className="mill_form" onSubmit={handleSubmit}>
            <h3>{mill ? 'Editar siderúrgica' : 'Nueva siderúrgica'}</h3>

            <div className="mill_form_grid">
                {FIELDS.map((field) => (
                    <label key={field.key}>
                        <span>{field.label}</span>
                        <input
                            type={field.type ?? 'text'}
                            value={form[field.key]}
                            onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                            disabled={isLoading}
                        />
                    </label>
                ))}

                <label>
                    <span>Ciudad</span>
                    <CitySelect
                        value={form.city_id}
                        onChange={(id) => setForm({ ...form, city_id: id })}
                        placeholder="Sin ciudad"
                        disabled={isLoading}
                    />
                </label>

                {mill && canSetStatus && (
                    <label>
                        <span>Estado</span>
                        <select
                            value={form.status}
                            onChange={(e) => setForm({ ...form, status: e.target.value })}
                            disabled={isLoading}
                        >
                            <option value="active">Activa</option>
                            <option value="inactive">Inactiva</option>
                        </select>
                    </label>
                )}
            </div>

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}

            <div className="mill_form_actions">
                <button type="submit" className="primary" disabled={isLoading}>
                    {isLoading ? 'Guardando...' : mill ? 'Guardar cambios' : 'Crear siderúrgica'}
                </button>
                <button type="button" onClick={() => props.onCancel()} disabled={isLoading}>
                    Cancelar
                </button>
            </div>
        </form>
    )
}

export default SteelMillForm
