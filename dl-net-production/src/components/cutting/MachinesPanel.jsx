import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { translateMillError } from '../steelMills/millRoles';
import CutPlanner from './CutPlanner';
import PlantCutPlanner from './PlantCutPlanner';
import CutPlanList from './CutPlanList';
import CutPlanView from './CutPlanView';
import '../projectMembers/projectMembers.css';
import '../steelMills/steelMills.css';
import '../steelMills/machines.css';
import '../plantSchedule/schedule.css';
import './cutting.css';


const ALL = 'all'


// "Máquinas" tab: the operator chooses the machine and calculates the best
// way to cut the bars for the figures (pieces from an order, from the figures
// of the library or by hand), saves the plan, prints it and marks it as cut.
// "Todas las máquinas" plans an order in every machine of the plant at once,
// sharing the bars (the remnants of one machine are pieces of another).
// mill_admin, production and operator; the super user chooses the mill.
function MachinesPanel(props) {

    //From props
    const me = props.me                 // GET /users/me
    const mills = props.mills           // super user: every mill

    const [millId, setMillId] = useState(me.is_superuser ? null : me.steel_mill_id)
    const [plants, setPlants] = useState([])
    const [plantId, setPlantId] = useState(null)
    const [machineId, setMachineId] = useState(null)   // ALL: every machine of the plant
    const [openPlanId, setOpenPlanId] = useState(null)

    //To show Components
    const [view, setView] = useState('calculate')      // 'calculate' | 'plans'
    const [plansVersion, setPlansVersion] = useState(0) // reload the list after saving
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetPlants = async () => {

        setIsLoading(true)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/steel-mills/${millId}/plants`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar las plantas. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateMillError(response.message), serverResponse: response })
                } else {
                    const active = response.filter((p) => p.is_active)
                    setPlants(active)
                    const first = active.find((p) => p.machines.some((m) => m.is_active)) ?? active[0]
                    setPlantId(first?.id ?? null)
                }
            }
        } catch (error) {
            console.error('fetchToGetPlants error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const saved = (plan) => {
        setPlansVersion(plansVersion + 1)
        setOpenPlanId(plan.id)
    }


    // Super user: the first mill once the list arrives
    useEffect(() => {
        if (me.is_superuser && millId === null && mills.length > 0) setMillId(mills[0].id)
    }, [mills])

    useEffect(() => {
        if (millId !== null) fetchToGetPlants()
    }, [millId])

    // Every machine when the plant has several, or else its only active machine
    useEffect(() => {
        const plant = plants.find((p) => p.id === plantId)
        const active = plant ? plant.machines.filter((m) => m.is_active) : []
        setMachineId(active.length > 1 ? ALL : active[0]?.id ?? null)
        setOpenPlanId(null)
    }, [plantId, plants])


    const plant = plants.find((p) => p.id === plantId)
    const machines = plant ? plant.machines.filter((m) => m.is_active) : []
    const machine = machines.find((m) => m.id === machineId)
    const isAll = machineId === ALL && machines.length > 0
    const chosen = Boolean(machine) || isAll

    const pick = (id) => {
        setMachineId(id)
        setOpenPlanId(null)
    }


    return (
        <div className="members_panel machines_panel">
            <div className="members_header">
                <h2>Máquinas</h2>
                <div className="production_pickers">
                    {me.is_superuser && (
                        <select value={millId ?? ''} onChange={(e) => setMillId(Number(e.target.value))} aria-label="Siderúrgica">
                            {mills.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                        </select>
                    )}
                    {plants.length > 1 && (
                        <select value={plantId ?? ''} onChange={(e) => setPlantId(Number(e.target.value))} aria-label="Planta">
                            {plants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                    )}
                </div>
            </div>

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}

            {isLoading && plants.length === 0 && <p className="members_message">Cargando máquinas...</p>}

            {!isLoading && millId !== null && plants.length === 0 && !error.isError && (
                <p className="members_message">Esta siderúrgica aún no tiene plantas activas.</p>
            )}

            {plant && machines.length === 0 && (
                <p className="members_notice warning">
                    {plant.name} no tiene máquinas activas. El administrador o producción las agrega en la pestaña Siderúrgica.
                </p>
            )}

            {machines.length > 0 && (
                <div className="machine_picker" role="tablist" aria-label="Máquina">
                    {machines.length > 1 && (
                        <button
                            type="button"
                            role="tab"
                            aria-selected={isAll}
                            className={`all_machines ${isAll ? 'selected' : ''}`}
                            onClick={() => pick(ALL)}
                        >
                            <strong>Todas las máquinas</strong>
                            <small>Plan del pedido · comparte sobrantes</small>
                        </button>
                    )}
                    {machines.map((m) => (
                        <button
                            key={m.id}
                            type="button"
                            role="tab"
                            aria-selected={m.id === machineId}
                            className={m.id === machineId ? 'selected' : ''}
                            onClick={() => pick(m.id)}
                        >
                            <strong>{m.name}</strong>
                            <small>{m.reinforcements.map((r) => r.figure_code).join(' · ') || 'Sin refuerzos'}</small>
                        </button>
                    ))}
                </div>
            )}

            {chosen && openPlanId !== null && (
                <CutPlanView
                    key={openPlanId}
                    planId={openPlanId}
                    onBack={() => { setOpenPlanId(null); setView('plans') }}
                    onChanged={() => setPlansVersion(plansVersion + 1)}
                />
            )}

            {chosen && openPlanId === null && (
                <div className="range_buttons cut_views" role="tablist">
                    <button type="button" className={view === 'calculate' ? 'selected' : ''} onClick={() => setView('calculate')}>
                        Calcular cortes
                    </button>
                    <button type="button" className={view === 'plans' ? 'selected' : ''} onClick={() => setView('plans')}>
                        Planes guardados
                    </button>
                </div>
            )}

            {/* Kept mounted: opening a plan, the list or a machine does not lose the calculation */}
            {plant && machines.length > 1 && (
                <div hidden={!isAll || view !== 'calculate' || openPlanId !== null}>
                    <PlantCutPlanner key={plant.id} plant={plant} onSaved={saved} />
                </div>
            )}
            {machine && (
                <div hidden={view !== 'calculate' || openPlanId !== null}>
                    <CutPlanner key={machine.id} machine={machine} plant={plant} onSaved={saved} />
                </div>
            )}
            {chosen && openPlanId === null && view === 'plans' && (
                <CutPlanList
                    key={`${machineId}-${plansVersion}`}
                    machine={machine}
                    plant={isAll ? plant : null}
                    onOpen={(id) => setOpenPlanId(id)}
                />
            )}
        </div>
    )
}

export default MachinesPanel
