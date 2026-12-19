import React, { useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { translateMillError } from './millRoles';
import CitySelect from '../cities/CitySelect';
import CityMultiSelect from '../cities/CityMultiSelect';


const TEXT_FIELDS = [
    { key: 'name', label: 'Nombre *' },
    { key: 'address', label: 'Dirección' }
]

const NUMBER_FIELDS = [
    { key: 'daily_capacity_kg', label: 'Capacidad diaria (kg)', step: 'any', min: 0 },
    { key: 'lead_time_days', label: 'Días de entrega', step: 1, min: 0 },
    { key: 'lat', label: 'Latitud', step: 'any' },
    { key: 'lng', label: 'Longitud', step: 'any' }
]

const toForm = (plant) => ({
    name: plant?.name ?? '',
    city_id: plant?.city_id ?? null,
    address: plant?.address ?? '',
    daily_capacity_kg: plant?.daily_capacity_kg ?? '',
    lead_time_days: plant?.lead_time_days ?? '',
    lat: plant?.lat ?? '',
    lng: plant?.lng ?? '',
    coverage_cities: plant?.coverage_cities ?? [],     // [{ id, name, department }]
    is_active: plant?.is_active ?? true
})


// Creates or edits a plant (despacho) of a steel mill   (mill_admin or super user)
function PlantForm(props) {

    //From props
    const millId = props.millId
    const plant = props.plant                   // null: create a new one
    // props.onSaved(plant)
    // props.onCancel()

    const [form, setForm] = useState(() => toForm(plant))

    //To show Components
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToSavePlant = async () => {

        setIsLoading(true)
        setError({ isError: false })

        const { coverage_cities, ...fields } = form
        const formData = {
            ...fields,
            "coverage_city_ids": coverage_cities.map((city) => city.id)
        }

        try {
            const request = await apiFetch(plant ? `/plants/${plant.id}` : `/steel-mills/${millId}/plants`, {
                method: plant ? 'PUT' : 'POST',
                body: formData
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al guardar la planta. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateMillError(response.message), serverResponse: response })
                } else {
                    props.onSaved(response)
                }
            }
        } catch (error) {
            console.error('fetchToSavePlant error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const handleSubmit = (e) => {
        e.preventDefault()
        if (!form.name.trim()) {
            setError({ isError: true, message: 'El nombre de la planta es obligatorio.' })
            return
        }
        fetchToSavePlant()
    }


    return (
        <form className="mill_form" onSubmit={handleSubmit}>
            <h3>{plant ? `Editar planta ${plant.name}` : 'Nueva planta'}</h3>

            <div className="mill_form_grid">
                {TEXT_FIELDS.map((field) => (
                    <label key={field.key}>
                        <span>{field.label}</span>
                        <input
                            type="text"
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

                {NUMBER_FIELDS.map((field) => (
                    <label key={field.key}>
                        <span>{field.label}</span>
                        <input
                            type="number"
                            step={field.step}
                            min={field.min}
                            value={form[field.key]}
                            onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                            disabled={isLoading}
                        />
                    </label>
                ))}

                <div className="wide mill_form_field">
                    <span>Otras ciudades a las que despacha</span>
                    <CityMultiSelect
                        value={form.coverage_cities}
                        onChange={(cities) => setForm({ ...form, coverage_cities: cities })}
                        disabled={isLoading}
                    />
                    <p className="city_hint">
                        La planta despacha a su propia ciudad y a estas. Los clientes solo pueden pedirle desde esas ciudades.
                    </p>
                </div>

                {plant && (
                    <label className="inline_check">
                        <input
                            type="checkbox"
                            checked={form.is_active}
                            onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                            disabled={isLoading}
                        />
                        <span>Planta activa</span>
                    </label>
                )}
            </div>

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}

            <div className="mill_form_actions">
                <button type="submit" className="primary" disabled={isLoading}>
                    {isLoading ? 'Guardando...' : plant ? 'Guardar cambios' : 'Crear planta'}
                </button>
                <button type="button" onClick={() => props.onCancel()} disabled={isLoading}>
                    Cancelar
                </button>
            </div>
        </form>
    )
}

export default PlantForm
