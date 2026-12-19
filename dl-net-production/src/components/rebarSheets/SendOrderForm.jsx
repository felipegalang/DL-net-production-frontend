import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { formatKg, sortedDiameters, todayISO, translateOrderError } from '../millOrders/millOrderFormat';
import CitySelect from '../cities/CitySelect';


// Form to send a rebar sheet to a steel mill (POST /rebar-sheets/:id/send).
// Lists the active mills with a plant that delivers to the project city and
// warns, per plant, about the diameters it lacks (the order can be sent anyway).
// Without a project city it asks for it (project administrators only).
function SendOrderForm(props) {

    //From props
    const sheet = props.sheet                       // full rebar sheet
    const project = props.project                   // project of the rebar sheet
    const canEditProject = props.canEditProject     // permission admin: can set the city
    // props.onSent(sheet)              order sent
    // props.onCancel()                 close the form
    // props.onReload()                 the rebar sheet changed meanwhile: reload it
    // props.onProjectChange(project)   the project city was saved

    const [options, setOptions] = useState(null)    // GET /rebar-sheets/:id/mill-options
    const [millId, setMillId] = useState(null)
    const [date, setDate] = useState(sheet.requested_delivery_date ?? '')
    const [cityId, setCityId] = useState(project.city_id ?? null)

    //To show Components
    const [isLoading, setIsLoading] = useState(false)
    const [isSaving, setIsSaving] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetOptions = async () => {

        setIsLoading(true)

        try {
            const request = await apiFetch(`/rebar-sheets/${sheet.id}/mill-options`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar las siderúrgicas. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateOrderError(response.message), serverResponse: response })
                } else {
                    setOptions(response)
                    // Keep the chosen mill only if it is still an option
                    setMillId((prev) => (response.mills.some((m) => m.id === prev) ? prev : null))
                }
            }
        } catch (error) {
            console.error('fetchToGetOptions error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const fetchToSaveCity = async () => {

        setIsSaving(true)
        setError({ isError: false })

        const formData = {
            "city_id": cityId
        }

        try {
            const request = await apiFetch(`/projects/${project.id}`, {
                method: 'PUT',
                body: formData
            })

            setIsSaving(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible guardar la ciudad. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible guardar la ciudad de la obra.', serverResponse: response })
                } else {
                    props.onProjectChange(response)
                    fetchToGetOptions()
                }
            }
        } catch (error) {
            console.error('fetchToSaveCity error:', error)
            setIsSaving(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const fetchToSendOrder = async () => {

        setIsSaving(true)
        setError({ isError: false })

        const formData = {
            "steel_mill_id": millId,
            "requested_delivery_date": date,
            "version": sheet.version
        }

        try {
            const request = await apiFetch(`/rebar-sheets/${sheet.id}/send`, {
                method: 'POST',
                body: formData
            })

            setIsSaving(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible enviar la cartilla. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status === 409) {
                    setError({ isError: true, message: translateOrderError(response.message), serverResponse: response })
                    props.onReload()
                } else if (request.status > 300) {
                    setError({ isError: true, message: translateOrderError(response.message), serverResponse: response })
                    if (response.message === 'Steel mill not available') fetchToGetOptions()
                } else {
                    props.onSent(response)
                }
            }
        } catch (error) {
            console.error('fetchToSendOrder error:', error)
            setIsSaving(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const handleSubmit = (e) => {
        e.preventDefault()
        if (millId === null) {
            setError({ isError: true, message: 'Elige una siderúrgica.' })
            return
        }
        if (!date) {
            setError({ isError: true, message: 'Elige la fecha de entrega.' })
            return
        }
        fetchToSendOrder()
    }

    const handleSaveCity = (e) => {
        e.preventDefault()
        if (cityId === null) {
            setError({ isError: true, message: 'Elige la ciudad de la obra.' })
            return
        }
        fetchToSaveCity()
    }


    useEffect(() => {
        setError({ isError: false })
        fetchToGetOptions()
    }, [sheet.id])


    const diameters = sortedDiameters(options?.weight_by_diameter)


    return (
        <div className="send_order">
            <h4>Enviar a una siderúrgica</h4>

            {isLoading && !options && <p className="message">Cargando siderúrgicas...</p>}

            {options && options.city === null && (
                canEditProject ? (
                    <form className="order_city" onSubmit={handleSaveCity}>
                        <p>Para ver qué siderúrgicas despachan a la obra, elige la ciudad del proyecto. Si no está en la lista, pide a DL-NET que la agregue.</p>
                        <CitySelect
                            value={cityId}
                            onChange={(id) => setCityId(id)}
                            placeholder="Ciudad de la obra"
                            disabled={isSaving}
                            ariaLabel="Ciudad de la obra"
                        />
                        <button type="submit" className="primary" disabled={isSaving}>
                            {isSaving ? 'Guardando...' : 'Guardar ciudad'}
                        </button>
                    </form>
                ) : (
                    <p className="message">
                        El proyecto no tiene ciudad de la obra. Pide a un administrador del proyecto que la agregue para poder enviar la cartilla.
                    </p>
                )
            )}

            {options && options.city !== null && (
                <form onSubmit={handleSubmit}>
                    <div className="order_weights">
                        <table>
                            <thead>
                                <tr>
                                    <th>Diámetro</th>
                                    <th>Peso [ kg ]</th>
                                </tr>
                            </thead>
                            <tbody>
                                {diameters.map(([diameter, kg]) => (
                                    <tr key={diameter}>
                                        <td>{diameter}</td>
                                        <td>{formatKg(kg)}</td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td>Total</td>
                                    <td>{formatKg(options.total_weight_kg)}</td>
                                </tr>
                            </tfoot>
                        </table>
                        <p className="hint">Ciudad de la obra: <strong>{options.city}</strong></p>
                    </div>

                    {options.mills.length === 0 ? (
                        <p className="message">
                            Ninguna siderúrgica activa abastece {options.city} todavía: cada siderúrgica debe agregar esa ciudad a las ciudades que abastecen sus plantas.
                        </p>
                    ) : (
                        <fieldset className="mill_options" disabled={isSaving}>
                            <legend>Siderúrgica</legend>
                            {options.mills.map((mill) => (
                                <label key={mill.id} className={`mill_option ${millId === mill.id ? 'selected' : ''}`}>
                                    <input
                                        type="radio"
                                        name="steel_mill"
                                        checked={millId === mill.id}
                                        onChange={() => setMillId(mill.id)}
                                    />
                                    <span className="mill_option_body">
                                        <span className="mill_option_name">
                                            {mill.name}
                                            {[mill.city, mill.phone].filter(Boolean).length > 0 && (
                                                <span className="mill_option_meta"> · {[mill.city, mill.phone].filter(Boolean).join(' · ')}</span>
                                            )}
                                        </span>
                                        {!mill.has_stock && (
                                            <span className="stock_warning">
                                                Ninguna planta tiene disponibilidad completa para esta cartilla. Puedes enviarla y la siderúrgica decidirá.
                                            </span>
                                        )}
                                        {mill.plants.map((plant) => (
                                            <span key={plant.id} className="mill_option_plant">
                                                {plant.name}{plant.city ? ` (${plant.city})` : ''}
                                                {plant.lead_time_days !== null && ` · entrega habitual en ${plant.lead_time_days} día(s)`}
                                                {' · '}
                                                {plant.shortages.length === 0 ? (
                                                    <span className="ok">Disponibilidad completa</span>
                                                ) : (
                                                    <span className="missing">
                                                        Falta {plant.shortages.map((s) => `${s.diameter}: ${formatKg(s.missing_kg)} kg`).join(', ')}
                                                    </span>
                                                )}
                                            </span>
                                        ))}
                                    </span>
                                </label>
                            ))}
                        </fieldset>
                    )}

                    <label className="order_date">
                        Fecha de entrega solicitada
                        <input
                            type="date"
                            value={date}
                            min={todayISO()}
                            onChange={(e) => setDate(e.target.value)}
                            disabled={isSaving}
                            required
                        />
                    </label>

                    {error.isError && <p className="message error" role="alert">{error.message}</p>}

                    <div className="order_buttons">
                        <button type="button" className="cancel" onClick={() => props.onCancel()} disabled={isSaving}>
                            Cancelar
                        </button>
                        <button type="submit" className="confirm" disabled={isSaving || options.mills.length === 0}>
                            {isSaving ? 'Enviando...' : 'Enviar pedido'}
                        </button>
                    </div>
                </form>
            )}

            {/* Without city, or the options could not be loaded */}
            {(options?.city === null || (!options && !isLoading)) && (
                <>
                    {error.isError && <p className="message error" role="alert">{error.message}</p>}
                    <div className="order_buttons">
                        <button type="button" className="cancel" onClick={() => props.onCancel()} disabled={isSaving}>
                            Cerrar
                        </button>
                    </div>
                </>
            )}
        </div>
    )
}

export default SendOrderForm
