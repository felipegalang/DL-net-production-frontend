import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { clearCitiesCache, translateCityError } from './citiesCache';
import '../projectMembers/projectMembers.css';
import '../gestoresAdmin/gestoresAdmin.css';
import '../steelMills/steelMills.css';
import './cities.css';


// Cities table (super user): search, add, rename and activate / deactivate.
// A city is never deleted: inactive, it is not offered to choose, but the
// projects, mills and plants that use it keep it.
function CitiesPanel(props) {

    const [cities, setCities] = useState([])
    const [search, setSearch] = useState('')
    const [newCity, setNewCity] = useState({ name: '', department: '' })
    const [editing, setEditing] = useState(null)    // { id, name, department }

    //To show Components
    const [isLoading, setIsLoading] = useState(false)
    const [savingId, setSavingId] = useState(null)  // city id, or 'new'

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetCities = async () => {

        setIsLoading(true)

        try {
            const request = await apiFetch('/cities?all=1', {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar las ciudades. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible cargar las ciudades.', serverResponse: response })
                } else {
                    setCities(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetCities error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    // POST /cities, or PUT /cities/:id with the changes
    const fetchToSaveCity = async (cityId, changes) => {

        setSavingId(cityId ?? 'new')
        setError({ isError: false })

        const formData = changes

        try {
            const request = await apiFetch(cityId ? `/cities/${cityId}` : '/cities', {
                method: cityId ? 'PUT' : 'POST',
                body: formData
            })

            setSavingId(null)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al guardar la ciudad. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({
                        isError: true,
                        message: translateCityError(response.message) ?? 'No fue posible guardar la ciudad.',
                        serverResponse: response
                    })
                } else {
                    clearCitiesCache()
                    if (cityId) {
                        setCities((prev) => prev.map((c) => (c.id === cityId ? response : c)))
                        setEditing(null)
                    } else {
                        setCities((prev) => [...prev, response].sort((a, b) => a.name.localeCompare(b.name)))
                        setNewCity({ name: '', department: '' })
                    }
                }
            }
        } catch (error) {
            console.error('fetchToSaveCity error:', error)
            setSavingId(null)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const handleCreate = (e) => {
        e.preventDefault()
        if (!newCity.name.trim() || !newCity.department.trim()) {
            setError({ isError: true, message: 'Escribe el nombre de la ciudad y su departamento.' })
            return
        }
        fetchToSaveCity(null, newCity)
    }

    const saveEditing = () => {
        if (!editing.name.trim() || !editing.department.trim()) {
            setError({ isError: true, message: 'Escribe el nombre de la ciudad y su departamento.' })
            return
        }
        const original = cities.find((c) => c.id === editing.id)
        const changes = {}
        if (editing.name.trim() !== original.name) changes.name = editing.name
        if (editing.department.trim() !== original.department) changes.department = editing.department
        if (Object.keys(changes).length === 0) {
            setEditing(null)
            return
        }
        fetchToSaveCity(editing.id, changes)
    }


    useEffect(() => {
        setError({ isError: false })
        fetchToGetCities()
    }, [])


    // Search without upper case or accents: "bogota" finds "Bogotá"
    const normalize = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    const term = normalize(search.trim())
    const filtered = cities.filter((c) => normalize(`${c.name} ${c.department}`).includes(term))
    const activeCount = cities.filter((c) => c.is_active).length


    return (
        <div className="members_panel cities_panel">
            <div className="members_header">
                <h2>Ciudades ({activeCount} activas)</h2>
                <input
                    type="search"
                    className="cities_search"
                    placeholder="Buscar ciudad o departamento"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </div>

            <p className="hint">
                Proyectos, siderúrgicas y plantas eligen su ciudad de esta lista. Antes de agregar una, búscala para no duplicarla.
                Una ciudad no se borra: desactívala para que no se pueda elegir (quien ya la usa la conserva).
            </p>

            <form className="mill_form" onSubmit={handleCreate}>
                <h3>Agregar ciudad</h3>
                <div className="mill_form_grid">
                    <label>
                        Ciudad *
                        <input
                            type="text"
                            value={newCity.name}
                            onChange={(e) => setNewCity({ ...newCity, name: e.target.value })}
                            maxLength={100}
                            disabled={savingId === 'new'}
                        />
                    </label>
                    <label>
                        Departamento *
                        <input
                            type="text"
                            value={newCity.department}
                            onChange={(e) => setNewCity({ ...newCity, department: e.target.value })}
                            maxLength={100}
                            disabled={savingId === 'new'}
                        />
                    </label>
                </div>
                <div className="mill_form_actions">
                    <button type="submit" className="primary" disabled={savingId === 'new'}>
                        {savingId === 'new' ? 'Guardando...' : 'Agregar'}
                    </button>
                </div>
            </form>

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}

            {isLoading && cities.length === 0 && <p className="members_message">Cargando ciudades...</p>}

            {!isLoading && cities.length > 0 && filtered.length === 0 && (
                <p className="members_message">Ninguna ciudad coincide con "{search}".</p>
            )}

            {filtered.length > 0 && (
                <div className="members_table_wrapper">
                    <table className="members_table">
                        <thead>
                            <tr>
                                <th>Ciudad</th>
                                <th>Departamento</th>
                                <th>Estado</th>
                                <th aria-label="Acciones" />
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map((city) => {
                                const isEditing = editing?.id === city.id
                                const isSaving = savingId === city.id
                                return (
                                    <tr key={city.id} className={`${city.is_active ? '' : 'inactive'} ${isSaving ? 'saving' : ''}`}>
                                        <td>
                                            {isEditing ? (
                                                <input
                                                    value={editing.name}
                                                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                                                    maxLength={100}
                                                    aria-label="Ciudad"
                                                />
                                            ) : city.name}
                                        </td>
                                        <td>
                                            {isEditing ? (
                                                <input
                                                    value={editing.department}
                                                    onChange={(e) => setEditing({ ...editing, department: e.target.value })}
                                                    maxLength={100}
                                                    aria-label="Departamento"
                                                />
                                            ) : city.department}
                                        </td>
                                        <td>
                                            <span className={`gestor_status ${city.is_active ? 'active' : 'disabled'}`}>
                                                {city.is_active ? 'Activa' : 'Inactiva'}
                                            </span>
                                        </td>
                                        <td className="gestor_actions">
                                            {isEditing ? (
                                                <>
                                                    <button type="button" className="secondary_button" onClick={() => saveEditing()} disabled={isSaving}>
                                                        Guardar
                                                    </button>{' '}
                                                    <button type="button" className="secondary_button" onClick={() => setEditing(null)} disabled={isSaving}>
                                                        Cancelar
                                                    </button>
                                                </>
                                            ) : (
                                                <>
                                                    <button
                                                        type="button"
                                                        className="secondary_button"
                                                        onClick={() => setEditing({ id: city.id, name: city.name, department: city.department })}
                                                        disabled={isSaving}
                                                    >
                                                        Editar
                                                    </button>{' '}
                                                    <button
                                                        type="button"
                                                        className="secondary_button"
                                                        onClick={() => fetchToSaveCity(city.id, { is_active: !city.is_active })}
                                                        disabled={isSaving}
                                                    >
                                                        {city.is_active ? 'Desactivar' : 'Activar'}
                                                    </button>
                                                </>
                                            )}
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    )
}

export default CitiesPanel
