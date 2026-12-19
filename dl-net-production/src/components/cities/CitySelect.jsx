import React, { useEffect, useState } from 'react'
import { CONNECTION_ERROR } from '../../api';
import { cityLabel, loadCities } from './citiesCache';
import './cities.css';


// Select with the cities of the cities table. Offers the active ones, plus the
// current value if it was deactivated (so a record keeps its city).
function CitySelect(props) {

    //From props
    const value = props.value ?? null           // city id or null
    const exclude = props.exclude ?? []         // ids not to offer (already chosen)
    const placeholder = props.placeholder ?? 'Elige una ciudad'
    const disabled = props.disabled
    const allowEmpty = props.allowEmpty ?? true // option to leave it without city
    // props.onChange(cityId | null, city | null)
    // props.ariaLabel, props.className, props.id

    const [cities, setCities] = useState([])

    //To show Components
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetCities = async () => {

        setIsLoading(true)

        try {
            const response = await loadCities()
            setIsLoading(false)
            setCities(response)
        } catch (error) {
            console.error('fetchToGetCities error:', error)
            setIsLoading(false)
            setError({
                isError: true,
                message: error?.status === 500
                    ? 'El servidor tuvo un problema al cargar las ciudades. Recarga la página.'
                    : CONNECTION_ERROR
            })
        }
    }


    useEffect(() => {
        fetchToGetCities()
    }, [])


    const options = cities.filter((city) => (city.is_active || city.id === value) && !exclude.includes(city.id))


    return (
        <>
            <select
                id={props.id}
                className={props.className}
                value={value ?? ''}
                onChange={(e) => {
                    const id = e.target.value === '' ? null : Number(e.target.value)
                    props.onChange(id, cities.find((city) => city.id === id) ?? null)
                }}
                disabled={disabled || isLoading}
                aria-label={props.ariaLabel}
            >
                {(allowEmpty || value === null) && (
                    <option value="">{isLoading ? 'Cargando ciudades...' : placeholder}</option>
                )}
                {options.map((city) => (
                    <option key={city.id} value={city.id}>
                        {cityLabel(city)}{city.is_active ? '' : ' (inactiva)'}
                    </option>
                ))}
            </select>
            {error.isError && <span className="city_select_error" role="alert">{error.message}</span>}
        </>
    )
}

export default CitySelect
