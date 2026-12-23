import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { CUT_STATUS, cutStatusLabel, formatDateTime, formatNumber, translateCutError } from './cutting';


const FILTERS = [{ key: '', text: 'Todos' }, ...Object.entries(CUT_STATUS).map(([key, s]) => ({ key, text: s.text }))]


// Saved cut plans (the last 100), by state: the ones of a machine (its own
// and the ones of several machines where it has pieces), or the ones of
// several machines of a plant
function CutPlanList(props) {

    //From props
    const machine = props.machine       // the plans of this machine, or
    const plant = props.plant           // the plans of several machines of this plant
    // props.onOpen(planId)

    const [plans, setPlans] = useState([])
    const [status, setStatus] = useState('planned')

    //To show Components
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetPlans = async () => {

        setIsLoading(true)
        setError({ isError: false })

        try {
            const base = plant ? `/plants/${plant.id}` : `/machines/${machine.id}`
            const request = await apiFetch(`${base}/cut-plans${status ? `?status=${status}` : ''}`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar los planes. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateCutError(response.message), serverResponse: response })
                } else {
                    setPlans(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetPlans error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    useEffect(() => {
        fetchToGetPlans()
    }, [status])


    return (
        <div className="cut_plan_list">
            <div className="range_buttons" role="group" aria-label="Estado">
                {FILTERS.map((f) => (
                    <button key={f.key} type="button" className={status === f.key ? 'selected' : ''} onClick={() => setStatus(f.key)}>
                        {f.text}
                    </button>
                ))}
            </div>

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}
            {isLoading && plans.length === 0 && <p className="members_message">Cargando planes...</p>}

            {!isLoading && !error.isError && plans.length === 0 && (
                <p className="members_message">No hay planes de corte {status ? `"${cutStatusLabel(status).text.toLowerCase()}"` : ''} en {plant ? `${plant.name} (todas las máquinas)` : machine.name}.</p>
            )}

            {plans.length > 0 && (
                <table className="members_table">
                    <thead>
                        <tr>
                            <th>Plan</th>
                            <th>Cartilla</th>
                            {!plant && <th>Máquinas</th>}
                            <th>Diámetros</th>
                            <th>Barras</th>
                            <th>Aprovech.</th>
                            <th>Estado</th>
                            <th>Creado</th>
                            <th />
                        </tr>
                    </thead>
                    <tbody>
                        {plans.map((plan) => {
                            const label = cutStatusLabel(plan.status)
                            return (
                                <tr key={plan.id}>
                                    <td><strong>{plan.name}</strong></td>
                                    <td>{plan.sheet_name ? `${plan.sheet_name} · ${plan.project_name}` : plan.has_sheet ? 'Creada en el plan' : '—'}</td>
                                    {!plant && <td>{plan.is_joint ? <span className="badge recommended">Varias máquinas</span> : 'Solo esta'}</td>}
                                    <td>{(plan.diameters ?? []).join(', ')}</td>
                                    <td>{formatNumber(plan.bars_used, 0)}</td>
                                    <td>{formatNumber(plan.efficiency)} %</td>
                                    <td><span className={`order_badge ${label.tone}`}>{label.text}</span></td>
                                    <td>{formatDateTime(plan.created_at)}<br /><small>{plan.created_by_name ?? ''}</small></td>
                                    <td><button type="button" className="secondary_button" onClick={() => props.onOpen(plan.id)}>Abrir</button></td>
                                </tr>
                            )
                        })}
                    </tbody>
                </table>
            )}
        </div>
    )
}

export default CutPlanList
