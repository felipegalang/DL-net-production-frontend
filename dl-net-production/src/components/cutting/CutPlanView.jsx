import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import CutResult from './CutResult';
import FigureIcon from '../rebarSheetEditor/FigureIcon';
import { cutStatusLabel, formatDateTime, formatM, formatNumber, translateCutError } from './cutting';


// A saved cut plan: the cutting sheet to print (of every machine or of one,
// in a plan of several machines), its rebar sheet, and marking it as cut or
// cancelling it.
function CutPlanView(props) {

    //From props
    const planId = props.planId
    // props.onBack(), props.onChanged()

    const [plan, setPlan] = useState(null)

    //To show Components
    const [isLoading, setIsLoading] = useState(false)
    const [isSaving, setIsSaving] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetPlan = async () => {

        setIsLoading(true)

        try {
            const request = await apiFetch(`/cut-plans/${planId}`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar el plan. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateCutError(response.message), serverResponse: response })
                } else {
                    setPlan(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetPlan error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const fetchToChangeStatus = async (status) => {

        setIsSaving(true)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/cut-plans/${planId}/status`, {
                method: 'POST',
                body: { "status": status }
            })

            setIsSaving(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cambiar el estado. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateCutError(response.message), serverResponse: response })
                    if (request.status === 409) fetchToGetPlan()
                } else {
                    setPlan(response)
                    props.onChanged()
                }
            }
        } catch (error) {
            console.error('fetchToChangeStatus error:', error)
            setIsSaving(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const changeStatus = (status) => {
        const text = status === 'done'
            ? '¿Marcar el plan como cortado? Ya no se podrá anular.'
            : '¿Anular el plan de corte? Queda en el historial como anulado.'
        if (window.confirm(text)) fetchToChangeStatus(status)
    }


    useEffect(() => {
        setError({ isError: false })
        fetchToGetPlan()
    }, [planId])


    const label = plan ? cutStatusLabel(plan.status) : null
    const sheetLines = plan?.input?.lines ?? []
    const machineName = (id) => plan?.result?.machines?.find((m) => m.id === id)?.name ?? (id === null ? 'Sin máquina' : '—')


    return (
        <div className="cut_plan_view">
            <button type="button" className="link_button" onClick={() => props.onBack()}>← Planes guardados</button>

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}
            {!plan && isLoading && <p className="members_message">Cargando plan...</p>}

            {plan && (
                <>
                    <div className="cut_plan_actions">
                        <span className={`order_badge ${label.tone}`}>{label.text}</span>
                        {plan.status_at && (
                            <span className="muted_text">
                                {formatDateTime(plan.status_at)}{plan.status_by_name ? ` · ${plan.status_by_name}` : ''}
                            </span>
                        )}
                        <span className="cut_plan_buttons">
                            <button type="button" className="secondary_button" onClick={() => window.print()}>Imprimir hoja de corte</button>
                            {plan.status === 'planned' && (
                                <>
                                    <button type="button" className="link_button danger_link" onClick={() => changeStatus('cancelled')} disabled={isSaving}>
                                        Anular
                                    </button>
                                    <button type="button" className="cut_primary" onClick={() => changeStatus('done')} disabled={isSaving}>
                                        {isSaving ? 'Guardando...' : 'Marcar como cortado'}
                                    </button>
                                </>
                            )}
                        </span>
                    </div>

                    <div className="cut_print">
                        <div className="cut_plan_header">
                            <h3>{plan.name}</h3>
                            <dl>
                                {plan.is_joint ? (
                                    <div>
                                        <dt>Máquinas</dt>
                                        <dd>{(plan.result.machines ?? []).map((m) => m.name).join(', ') || '—'} · {plan.plant_name}</dd>
                                    </div>
                                ) : (
                                    <div><dt>Máquina</dt><dd>{plan.machine_name} · {plan.plant_name}</dd></div>
                                )}
                                <div>
                                    <dt>Cartilla</dt>
                                    <dd>{plan.sheet_name ? `Pedido ${plan.sheet_name} · ${plan.project_name}` : plan.has_sheet ? 'Creada en el plan' : '—'}</dd>
                                </div>
                                <div><dt>Creado</dt><dd>{formatDateTime(plan.created_at)}{plan.created_by_name ? ` · ${plan.created_by_name}` : ''}</dd></div>
                                <div><dt>Ancho de corte</dt><dd>{formatNumber(plan.kerf_mm, 1)} mm</dd></div>
                                {plan.notes && <div><dt>Notas</dt><dd>{plan.notes}</dd></div>}
                            </dl>
                        </div>
                        <CutResult result={plan.result} />
                    </div>

                    {sheetLines.length > 0 && (
                        <details className="cut_section cut_plan_sheet">
                            <summary>Cartilla del plan ({sheetLines.length} línea(s))</summary>
                            <table className="members_table cut_lines">
                                <thead>
                                    <tr>
                                        <th>Línea</th><th>Figura</th><th>Definición</th><th>Diámetro</th><th>Longitud</th>
                                        <th>Cantidad</th><th>Peso</th><th>Máquina</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {sheetLines.map((line, i) => (
                                        <tr key={i}>
                                            <td>{line.id}</td>
                                            <td className="figure_col"><FigureIcon code={line.figure_code} size={22} /> {line.figure_code}</td>
                                            <td className="cut_definition">{line.description ?? '—'}</td>
                                            <td>{line.diameter ?? '—'}</td>
                                            <td>{line.length_m ? formatM(line.length_m) : '—'}</td>
                                            <td>{formatNumber(line.quantity, 0)}</td>
                                            <td>{line.weight_kg !== null ? `${formatNumber(line.weight_kg)} kg` : '—'}</td>
                                            <td>{line.diameter && line.length_m ? machineName(line.machine_id) : <span className="muted_text">No se corta</span>}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </details>
                    )}
                </>
            )}
        </div>
    )
}

export default CutPlanView
