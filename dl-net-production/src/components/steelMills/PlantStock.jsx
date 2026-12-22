import React, { useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { DIAMETERS, translateMillError } from './millRoles';


const formatKg = (kg) => Number(kg).toLocaleString('es-CO', { maximumFractionDigits: 2 })


// Stock of a plant: kg available per diameter. Editable with the 'stock' level.
// An empty field removes the diameter from the plant.
function PlantStock(props) {

    //From props
    const plant = props.plant
    const canEdit = props.canEdit
    // props.onSaved(plant)

    // Unsaved values: { [diameter]: 'text in the input' }
    const [drafts, setDrafts] = useState({})

    //To show Components
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToSaveStock = async () => {

        setIsLoading(true)
        setError({ isError: false })

        const formData = {
            "stock": Object.fromEntries(Object.entries(drafts).map(([d, value]) => [d, value === '' ? null : Number(value)]))
        }

        try {
            const request = await apiFetch(`/plants/${plant.id}/stock`, {
                method: 'PUT',
                body: formData
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al guardar la disponibilidad. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateMillError(response.message), serverResponse: response })
                } else {
                    setDrafts({})
                    props.onSaved(response)
                }
            }
        } catch (error) {
            console.error('fetchToSaveStock error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const valueOf = (code) => (drafts[code] !== undefined ? drafts[code] : (plant.stock[code] ?? ''))

    const setDraft = (code, value) => {
        setError({ isError: false })
        setDrafts((prev) => {
            const saved = plant.stock[code] ?? ''
            const newDrafts = { ...prev }
            if (String(value) === String(saved)) delete newDrafts[code]
            else newDrafts[code] = value
            return newDrafts
        })
    }

    const total = Object.values(plant.stock).reduce((sum, kg) => sum + Number(kg), 0)
    const hasDrafts = Object.keys(drafts).length > 0

    // Read only: show only the diameters the plant has
    const rows = canEdit ? DIAMETERS : DIAMETERS.filter((d) => plant.stock[d.code] !== undefined)


    return (
        <div className="plant_stock">
            <h4>Disponibilidad de acero por diámetro</h4>

            {rows.length === 0 ? (
                <p className="members_message">Esta planta aún no tiene disponibilidad registrada.</p>
            ) : (
                <table className="members_table stock_table">
                    <thead>
                        <tr>
                            <th>Diámetro</th>
                            <th>Pulgadas</th>
                            <th>Disponible (kg)</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((d) => (
                            <tr key={d.code} className={drafts[d.code] !== undefined ? 'dirty' : ''}>
                                <td><strong>{d.code}</strong></td>
                                <td>{d.inch}</td>
                                <td>
                                    {canEdit ? (
                                        <input
                                            type="number"
                                            min="0"
                                            step="any"
                                            value={valueOf(d.code)}
                                            placeholder="—"
                                            onChange={(e) => setDraft(d.code, e.target.value)}
                                            disabled={isLoading}
                                            aria-label={`Kg disponibles de ${d.code}`}
                                        />
                                    ) : formatKg(plant.stock[d.code])}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot>
                        <tr>
                            <td colSpan={2}><strong>Total</strong></td>
                            <td><strong>{formatKg(total)} kg</strong></td>
                        </tr>
                    </tfoot>
                </table>
            )}

            {plant.stock_updated_at && (
                <p className="hint">Actualizada el {new Date(plant.stock_updated_at).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}</p>
            )}

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}

            {canEdit && hasDrafts && (
                <div className="mill_form_actions">
                    <button type="button" className="primary" onClick={() => fetchToSaveStock()} disabled={isLoading}>
                        {isLoading ? 'Guardando...' : 'Guardar disponibilidad'}
                    </button>
                    <button type="button" onClick={() => setDrafts({})} disabled={isLoading}>
                        Descartar
                    </button>
                    <span className="hint">Deja un campo vacío para quitar ese diámetro de la planta.</span>
                </div>
            )}
        </div>
    )
}

export default PlantStock
