import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { translateMillError } from './millRoles';
import CitySelect from '../cities/CitySelect';
import CityMultiSelect from '../cities/CityMultiSelect';
import '../cities/cities.css';


// Cities a plant can supply: its own city plus its coverage cities. Customers
// can only send orders to the mill from projects in one of these cities.
// Editable inline by the mill_admin (PUT /plants/:id { city_id, coverage_city_ids }).
function PlantCoverage(props) {

    //From props
    const plant = props.plant           // plant with city_id, city, coverage_cities
    const canEdit = props.canEdit       // level 'edit' in the mill
    // props.onSaved(plant)

    const [cityId, setCityId] = useState(plant.city_id ?? null)
    const [coverage, setCoverage] = useState(plant.coverage_cities ?? [])

    //To show Components
    const [isEditing, setIsEditing] = useState(false)
    const [isSaving, setIsSaving] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToSaveCoverage = async () => {

        setIsSaving(true)
        setError({ isError: false })

        const formData = {
            "city_id": cityId,
            "coverage_city_ids": coverage.map((city) => city.id)
        }

        try {
            const request = await apiFetch(`/plants/${plant.id}`, {
                method: 'PUT',
                body: formData
            })

            setIsSaving(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al guardar las ciudades. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateMillError(response.message), serverResponse: response })
                } else {
                    setIsEditing(false)
                    props.onSaved(response)
                }
            }
        } catch (error) {
            console.error('fetchToSaveCoverage error:', error)
            setIsSaving(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const reset = () => {
        setCityId(plant.city_id ?? null)
        setCoverage(plant.coverage_cities ?? [])
        setError({ isError: false })
    }


    // The plant was saved elsewhere (e.g. "Editar planta")
    useEffect(() => {
        if (!isEditing) reset()
    }, [plant])


    // Its own city first, without repeating it if it is also in the coverage
    const supplied = [
        ...(plant.city_id ? [{ id: plant.city_id, name: plant.city, own: true }] : []),
        ...(plant.coverage_cities ?? []).filter((city) => city.id !== plant.city_id)
    ]


    return (
        <div className="plant_coverage">
            <div className="plant_coverage_header">
                <h4>Ciudades que abastece</h4>
                {canEdit && !isEditing && (
                    <button type="button" className="secondary_button" onClick={() => setIsEditing(true)}>
                        {supplied.length === 0 ? '+ Agregar ciudades' : 'Editar ciudades'}
                    </button>
                )}
            </div>

            {isEditing ? (
                <div className="plant_coverage_form">
                    <label>
                        <span>Ciudad de la planta</span>
                        <CitySelect
                            value={cityId}
                            onChange={(id) => setCityId(id)}
                            placeholder="Sin ciudad"
                            disabled={isSaving}
                        />
                    </label>
                    <div className="mill_form_field">
                        <span>Otras ciudades a las que despacha</span>
                        <CityMultiSelect
                            value={coverage.filter((city) => city.id !== cityId)}
                            onChange={(cities) => setCoverage(cities)}
                            disabled={isSaving}
                        />
                    </div>

                    {error.isError && <p className="members_error" role="alert">{error.message}</p>}

                    <div className="mill_form_actions">
                        <button type="button" className="primary" onClick={() => fetchToSaveCoverage()} disabled={isSaving}>
                            {isSaving ? 'Guardando...' : 'Guardar ciudades'}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                reset()
                                setIsEditing(false)
                            }}
                            disabled={isSaving}
                        >
                            Cancelar
                        </button>
                    </div>
                </div>
            ) : supplied.length === 0 ? (
                <p className="members_notice warning">
                    {canEdit
                        ? 'Esta planta no abastece ninguna ciudad: los clientes no pueden enviarle pedidos. Agrega su ciudad y las ciudades a las que despacha.'
                        : 'Esta planta no abastece ninguna ciudad todavía: los clientes no pueden enviarle pedidos.'}
                </p>
            ) : (
                <ul className="city_chips static">
                    {supplied.map((city) => (
                        <li key={city.id} title={city.own ? 'Ciudad de la planta' : 'Ciudad a la que despacha'}>
                            {city.name}{city.own ? ' (planta)' : ''}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}

export default PlantCoverage
