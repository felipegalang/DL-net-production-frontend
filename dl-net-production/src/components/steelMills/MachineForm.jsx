import React, { useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import FigureIcon from '../rebarSheetEditor/FigureIcon';
import { DIAMETERS, translateMillError } from './millRoles';
import {
    DEFAULT_WORK_DAYS, FIRST_DIAMETER, LAST_DIAMETER, REINFORCEMENTS, WEEKDAYS,
    hasDiameter, reinforcementName, shiftLabel, sortReinforcements
} from './machines';


const DIAMETER_INDEX = Object.fromEntries(DIAMETERS.map((d, i) => [d.code, i]))

const toForm = (machine) => ({
    name: machine?.name ?? '',
    hours_per_day: machine?.hours_per_day ?? '',
    shift_start: machine?.shift_start ?? '06:00',
    work_days: machine?.work_days ?? DEFAULT_WORK_DAYS,
    notes: machine?.notes ?? '',
    is_active: machine?.is_active ?? true,
    // kg_per_hour as text while editing; a range is always shown for figures with diameter
    reinforcements: sortReinforcements(machine?.reinforcements ?? []).map((item) => ({
        figure_code: item.figure_code,
        min_diameter: item.min_diameter ?? FIRST_DIAMETER,
        max_diameter: item.max_diameter ?? LAST_DIAMETER,
        kg_per_hour: String(item.kg_per_hour)
    }))
})


// Creates or edits a machine of a plant: hours it works per day and, for each
// reinforcement type it can make, the range of diameters and kg per hour.
// Level 'machines' (mill_admin, production). Answers the whole plant.
function MachineForm(props) {

    //From props
    const plantId = props.plantId
    const machine = props.machine               // null: create a new one
    // props.onSaved(plant)
    // props.onCancel()

    const [form, setForm] = useState(() => toForm(machine))

    //To show Components
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToSaveMachine = async () => {

        setIsLoading(true)
        setError({ isError: false })

        const formData = {
            "name": form.name.trim(),
            "hours_per_day": Number(form.hours_per_day),
            "shift_start": form.shift_start,
            "work_days": form.work_days,
            "notes": form.notes,
            "reinforcements": form.reinforcements.map((item) => ({
                "figure_code": item.figure_code,
                "min_diameter": hasDiameter(item.figure_code) ? item.min_diameter : null,
                "max_diameter": hasDiameter(item.figure_code) ? item.max_diameter : null,
                "kg_per_hour": Number(item.kg_per_hour)
            }))
        }
        if (machine) formData.is_active = form.is_active

        try {
            const request = await apiFetch(machine ? `/machines/${machine.id}` : `/plants/${plantId}/machines`, {
                method: machine ? 'PUT' : 'POST',
                body: formData
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al guardar la máquina. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateMillError(response.message), serverResponse: response })
                } else {
                    props.onSaved(response)
                }
            }
        } catch (error) {
            console.error('fetchToSaveMachine error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const fetchToDeleteMachine = async () => {

        setIsLoading(true)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/machines/${machine.id}`, {
                method: 'DELETE'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al eliminar la máquina. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateMillError(response.message), serverResponse: response })
                } else {
                    props.onSaved(response)
                }
            }
        } catch (error) {
            console.error('fetchToDeleteMachine error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const setField = (key, value) => {
        setError({ isError: false })
        setForm((prev) => ({ ...prev, [key]: value }))
    }

    const setItem = (code, key, value) => {
        setError({ isError: false })
        setForm((prev) => ({
            ...prev,
            reinforcements: prev.reinforcements.map((item) => (item.figure_code === code ? { ...item, [key]: value } : item))
        }))
    }

    const addItem = (code) => {
        if (!code) return
        setError({ isError: false })
        setForm((prev) => ({
            ...prev,
            reinforcements: sortReinforcements([
                ...prev.reinforcements,
                { figure_code: code, min_diameter: FIRST_DIAMETER, max_diameter: LAST_DIAMETER, kg_per_hour: '' }
            ])
        }))
    }

    const toggleDay = (day) => {
        setError({ isError: false })
        setForm((prev) => ({
            ...prev,
            work_days: prev.work_days.includes(day) ? prev.work_days.filter((d) => d !== day) : [...prev.work_days, day].sort()
        }))
    }

    const removeItem = (code) => {
        setForm((prev) => ({ ...prev, reinforcements: prev.reinforcements.filter((item) => item.figure_code !== code) }))
    }

    // Same checks as the backend, with the reinforcement name in the message
    const validate = () => {
        if (!form.name.trim()) return 'El nombre de la máquina es obligatorio.'
        const hours = Number(form.hours_per_day)
        if (form.hours_per_day === '' || !Number.isFinite(hours) || hours <= 0 || hours > 24) {
            return 'Las horas que opera al día deben ser un número mayor que 0 y hasta 24.'
        }
        if (!/^\d{2}:\d{2}$/.test(form.shift_start)) return 'Escribe la hora de inicio del turno.'
        if (form.work_days.length === 0) return 'Elige al menos un día de trabajo.'
        for (const item of form.reinforcements) {
            const name = `${item.figure_code} ${reinforcementName(item.figure_code)}`
            const kg = Number(item.kg_per_hour)
            if (item.kg_per_hour === '' || !Number.isFinite(kg) || kg <= 0) return `${name}: escribe la eficiencia en kg por hora (mayor que 0).`
            if (hasDiameter(item.figure_code) && DIAMETER_INDEX[item.min_diameter] > DIAMETER_INDEX[item.max_diameter]) {
                return `${name}: el diámetro "desde" no puede ser mayor que el diámetro "hasta".`
            }
        }
        return null
    }

    const handleSubmit = (e) => {
        e.preventDefault()
        const message = validate()
        if (message) {
            setError({ isError: true, message })
            return
        }
        fetchToSaveMachine()
    }

    const handleDelete = () => {
        if (window.confirm(`¿Eliminar la máquina "${machine.name}" y sus refuerzos? Esta acción no se puede deshacer. Si solo deja de operar por un tiempo, desmarca "Máquina activa".`)) {
            fetchToDeleteMachine()
        }
    }

    const used = form.reinforcements.map((item) => item.figure_code)
    const available = REINFORCEMENTS.filter((r) => !used.includes(r.code))
    const hours = Number(form.hours_per_day)


    return (
        <form className="mill_form machine_form" onSubmit={handleSubmit} noValidate>
            <h3>{machine ? `Editar máquina ${machine.name}` : 'Nueva máquina'}</h3>

            <div className="mill_form_grid">
                <label>
                    <span>Nombre *</span>
                    <input
                        type="text"
                        value={form.name}
                        placeholder="Ej. Dobladora 1"
                        onChange={(e) => setField('name', e.target.value)}
                        disabled={isLoading}
                    />
                </label>
                <label>
                    <span>Horas que opera al día *</span>
                    <input
                        type="number"
                        min="0"
                        max="24"
                        step="any"
                        value={form.hours_per_day}
                        onChange={(e) => setField('hours_per_day', e.target.value)}
                        disabled={isLoading}
                    />
                </label>
                <label>
                    <span>Inicio del turno (hora Colombia) *</span>
                    <input
                        type="time"
                        value={form.shift_start}
                        onChange={(e) => setField('shift_start', e.target.value)}
                        disabled={isLoading}
                    />
                </label>
                <div className="mill_form_field">
                    <span>Días que trabaja *</span>
                    <div className="weekday_picker" role="group" aria-label="Días que trabaja">
                        {WEEKDAYS.map((d) => (
                            <button
                                key={d.day}
                                type="button"
                                className={form.work_days.includes(d.day) ? 'selected' : ''}
                                onClick={() => toggleDay(d.day)}
                                disabled={isLoading}
                                title={d.name}
                                aria-pressed={form.work_days.includes(d.day)}
                            >
                                {d.short}
                            </button>
                        ))}
                    </div>
                </div>
                {hours > 0 && hours <= 24 && /^\d{2}:\d{2}$/.test(form.shift_start) && (
                    <p className="wide hint">Turno de {shiftLabel({ shift_start: form.shift_start, hours_per_day: hours })} (horas seguidas).</p>
                )}
                <label className="wide">
                    <span>Notas</span>
                    <input
                        type="text"
                        value={form.notes}
                        placeholder="Marca, modelo, turnos..."
                        onChange={(e) => setField('notes', e.target.value)}
                        disabled={isLoading}
                    />
                </label>
                {machine && (
                    <label className="inline_check">
                        <input
                            type="checkbox"
                            checked={form.is_active}
                            onChange={(e) => setField('is_active', e.target.checked)}
                            disabled={isLoading}
                        />
                        <span>Máquina activa (las inactivas no suman capacidad)</span>
                    </label>
                )}
            </div>

            <div className="machine_items">
                <h4>Refuerzos que opera</h4>

                {form.reinforcements.length === 0 ? (
                    <p className="hint">Agrega los tipos de refuerzo que puede hacer esta máquina y su eficiencia en kg por hora.</p>
                ) : (
                    <table className="members_table machine_table machine_items_table">
                        <thead>
                            <tr>
                                <th>Refuerzo</th>
                                <th>Desde</th>
                                <th>Hasta</th>
                                <th>Eficiencia (kg/h)</th>
                                <th>Por día (kg)</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {form.reinforcements.map((item) => {
                                const kg = Number(item.kg_per_hour)
                                const perDay = item.kg_per_hour !== '' && kg > 0 && hours > 0 ? kg * hours : null
                                return (
                                    <tr key={item.figure_code}>
                                        <td className="figure_col">
                                            <FigureIcon code={item.figure_code} size={22} />
                                            <span><strong>{item.figure_code}</strong> {reinforcementName(item.figure_code)}</span>
                                        </td>
                                        {hasDiameter(item.figure_code) ? (
                                            <>
                                                <td>
                                                    <select
                                                        value={item.min_diameter}
                                                        onChange={(e) => setItem(item.figure_code, 'min_diameter', e.target.value)}
                                                        disabled={isLoading}
                                                        aria-label={`Diámetro desde de ${item.figure_code}`}
                                                    >
                                                        {DIAMETERS.map((d) => <option key={d.code} value={d.code}>{d.code}</option>)}
                                                    </select>
                                                </td>
                                                <td>
                                                    <select
                                                        value={item.max_diameter}
                                                        onChange={(e) => setItem(item.figure_code, 'max_diameter', e.target.value)}
                                                        disabled={isLoading}
                                                        aria-label={`Diámetro hasta de ${item.figure_code}`}
                                                    >
                                                        {DIAMETERS.map((d) => <option key={d.code} value={d.code}>{d.code}</option>)}
                                                    </select>
                                                </td>
                                            </>
                                        ) : (
                                            <td colSpan={2} className="muted">Sin diámetro</td>
                                        )}
                                        <td>
                                            <input
                                                type="number"
                                                min="0"
                                                step="any"
                                                value={item.kg_per_hour}
                                                placeholder="kg/h"
                                                onChange={(e) => setItem(item.figure_code, 'kg_per_hour', e.target.value)}
                                                disabled={isLoading}
                                                aria-label={`Kg por hora de ${item.figure_code}`}
                                            />
                                        </td>
                                        <td>{perDay === null ? '—' : perDay.toLocaleString('es-CO', { maximumFractionDigits: 2 })}</td>
                                        <td>
                                            <button
                                                type="button"
                                                className="remove_item"
                                                onClick={() => removeItem(item.figure_code)}
                                                disabled={isLoading}
                                                aria-label={`Quitar ${item.figure_code}`}
                                                title="Quitar refuerzo"
                                            >
                                                ×
                                            </button>
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                )}

                {available.length > 0 && (
                    <select
                        className="add_item"
                        value=""
                        onChange={(e) => addItem(e.target.value)}
                        disabled={isLoading}
                        aria-label="Agregar refuerzo"
                    >
                        <option value="">+ Agregar refuerzo</option>
                        {available.map((r) => (
                            <option key={r.code} value={r.code}>{r.code} — {r.name}</option>
                        ))}
                    </select>
                )}
            </div>

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}

            <div className="mill_form_actions">
                <button type="submit" className="primary" disabled={isLoading}>
                    {isLoading ? 'Guardando...' : machine ? 'Guardar máquina' : 'Crear máquina'}
                </button>
                <button type="button" onClick={() => props.onCancel()} disabled={isLoading}>
                    Cancelar
                </button>
                {machine && (
                    <button type="button" className="danger" onClick={handleDelete} disabled={isLoading}>
                        Eliminar máquina
                    </button>
                )}
            </div>
        </form>
    )
}

export default MachineForm
