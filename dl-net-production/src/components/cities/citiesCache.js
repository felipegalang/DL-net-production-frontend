import { apiFetch } from '../../api';


// The list of cities (GET /cities?all=1) is loaded once and shared by every
// city selector. The cities panel (super user) clears it after a change.
let citiesPromise = null

// All cities, the inactive ones included: a record may still use one.
// Rejects with { status, message } so the selector can show the error.
export const loadCities = () => {
    if (!citiesPromise) {
        citiesPromise = apiFetch('/cities?all=1', { method: 'GET' })
            .then(async (request) => {
                if (request.status > 300) throw { status: request.status }
                return request.json()
            })
            .catch((error) => {
                citiesPromise = null   // try again next time
                throw error
            })
    }
    return citiesPromise
}

export const clearCitiesCache = () => {
    citiesPromise = null
}

// "Chía — Cundinamarca"
export const cityLabel = (city) => `${city.name} — ${city.department}`

// Spanish text for the errors about cities
const CITY_ERRORS = {
    'City not found': 'La ciudad elegida no existe o fue desactivada. Elige otra.',
    'Invalid city': 'La ciudad elegida no es válida. Elige otra.',
    'City already exists': 'Esa ciudad ya existe en ese departamento.',
    'name and department are required': 'Escribe el nombre de la ciudad y su departamento.',
    'No fields to update': 'No hay cambios para guardar.',
    'Superuser required': 'Solo un super usuario puede cambiar las ciudades.'
}

export const translateCityError = (message) => CITY_ERRORS[message]
