import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { canInMill, translateMillError } from './millRoles';
import SteelMillForm from './SteelMillForm';
import PlantForm from './PlantForm';
import PlantStock from './PlantStock';
import PlantCoverage from './PlantCoverage';
import PlantMachines from './PlantMachines';
import { machineHoursPerDay } from './machines';
import '../projectMembers/projectMembers.css';
import '../gestoresAdmin/gestoresAdmin.css';
import './steelMills.css';


const formatKg = (kg) => Number(kg).toLocaleString('es-CO', { maximumFractionDigits: 2 })


// A steel mill: its data, its plants and the stock of each plant.
// What can be edited depends on the role of the gestor (millRoles.js -> canInMill).
function SteelMillDetail(props) {

    //From props
    const millId = props.millId
    const me = props.me                         // GET /users/me
    // props.onMillChange(mill)                 the data of the mill changed (optional)
    // props.onBack()                           back to the list of mills (optional, super user)

    const canEdit = canInMill(me, millId, 'edit')
    const canEditStock = canInMill(me, millId, 'stock')
    const canEditMachines = canInMill(me, millId, 'machines')

    const [mill, setMill] = useState(null)
    const [plants, setPlants] = useState([])

    //To show Components
    const [isLoading, setIsLoading] = useState(false)
    const [isEditingMill, setIsEditingMill] = useState(false)
    const [editingPlantId, setEditingPlantId] = useState(null)   // plant id, or 'new'

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetMill = async () => {

        setIsLoading(true)

        try {
            const request = await apiFetch(`/steel-mills/${millId}`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar la siderúrgica. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateMillError(response.message), serverResponse: response })
                } else {
                    setMill(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetMill error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const fetchToGetPlants = async () => {

        try {
            const request = await apiFetch(`/steel-mills/${millId}/plants`, {
                method: 'GET'
            })

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar las plantas. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateMillError(response.message), serverResponse: response })
                } else {
                    setPlants(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetPlants error:', error)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const updatePlant = (plant) => setPlants((prev) => prev.map((p) => (p.id === plant.id ? plant : p)))

    const updateMill = (newMill) => {
        setMill(newMill)
        if (props.onMillChange) props.onMillChange(newMill)
    }


    useEffect(() => {
        setError({ isError: false })
        setIsEditingMill(false)
        setEditingPlantId(null)
        fetchToGetMill()
        fetchToGetPlants()
    }, [millId])


    if (isLoading || !mill) {
        return (
            <div className="members_panel">
                {error.isError
                    ? <p className="members_error" role="alert">{error.message}</p>
                    : <p className="members_message">Cargando siderúrgica...</p>}
            </div>
        )
    }

    return (
        <div className="members_panel mill_detail">
            <div className="members_header">
                <h2>
                    {props.onBack && (
                        <button type="button" className="link_button" onClick={() => props.onBack()}>
                            ← Siderúrgicas
                        </button>
                    )}
                    {mill.name}
                    {mill.status === 'inactive' && <span className="gestor_status disabled">Inactiva</span>}
                </h2>
                {canEdit && !isEditingMill && (
                    <button type="button" className="secondary_button" onClick={() => setIsEditingMill(true)}>
                        Editar datos
                    </button>
                )}
            </div>

            {mill.status === 'inactive' && !me.is_superuser && (
                <p className="members_notice warning">
                    Tu siderúrgica está inactiva: los clientes no podrán enviarle pedidos. Contacta a un super usuario.
                </p>
            )}

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}

            {isEditingMill ? (
                <SteelMillForm
                    mill={mill}
                    canSetStatus={me.is_superuser}
                    onSaved={(newMill) => {
                        updateMill(newMill)
                        setIsEditingMill(false)
                    }}
                    onCancel={() => setIsEditingMill(false)}
                />
            ) : (
                <dl className="mill_info">
                    <div><dt>Razón social</dt><dd>{mill.legal_name ?? '—'}</dd></div>
                    <div><dt>NIT</dt><dd>{mill.tax_id ?? '—'}</dd></div>
                    <div><dt>Email</dt><dd>{mill.email ?? '—'}</dd></div>
                    <div><dt>Teléfono</dt><dd>{mill.phone ?? '—'}</dd></div>
                    <div><dt>Ciudad</dt><dd>{mill.city ?? '—'}</dd></div>
                    <div><dt>Dirección</dt><dd>{mill.address ?? '—'}</dd></div>
                </dl>
            )}

            <div className="members_header">
                <h2>Plantas y disponibilidad</h2>
                {canEdit && editingPlantId !== 'new' && (
                    <button type="button" className="secondary_button" onClick={() => setEditingPlantId('new')}>
                        + Nueva planta
                    </button>
                )}
            </div>

            {editingPlantId === 'new' && (
                <PlantForm
                    millId={millId}
                    plant={null}
                    onSaved={(plant) => {
                        setPlants((prev) => [...prev, plant])
                        setEditingPlantId(null)
                    }}
                    onCancel={() => setEditingPlantId(null)}
                />
            )}

            {plants.length === 0 && editingPlantId !== 'new' && (
                <p className="members_message">
                    {canEdit ? 'Aún no hay plantas. Crea la primera para registrar su disponibilidad.' : 'Esta siderúrgica aún no tiene plantas.'}
                </p>
            )}

            {plants.map((plant) => (
                <section key={plant.id} className={`plant_card ${plant.is_active ? '' : 'inactive'}`}>
                    {editingPlantId === plant.id ? (
                        <PlantForm
                            millId={millId}
                            plant={plant}
                            onSaved={(newPlant) => {
                                updatePlant(newPlant)
                                setEditingPlantId(null)
                            }}
                            onCancel={() => setEditingPlantId(null)}
                        />
                    ) : (
                        <div className="plant_header">
                            <div>
                                <h3>
                                    {plant.name}
                                    {!plant.is_active && <span className="gestor_status disabled">Inactiva</span>}
                                </h3>
                                <p className="plant_meta">
                                    {[plant.city, plant.address].filter(Boolean).join(' · ') || 'Sin ubicación'}
                                    {plant.machines.some((m) => m.is_active) && ` · ${plant.machines.filter((m) => m.is_active).length} máquina(s) activa(s), ${formatKg(machineHoursPerDay(plant.machines))} h-máquina/día`}
                                    {plant.lead_time_days !== null && ` · Entrega en ${plant.lead_time_days} día(s)`}
                                </p>
                            </div>
                            {canEdit && (
                                <button type="button" className="secondary_button" onClick={() => setEditingPlantId(plant.id)}>
                                    Editar planta
                                </button>
                            )}
                        </div>
                    )}

                    {editingPlantId !== plant.id && (
                        <PlantCoverage
                            plant={plant}
                            canEdit={canEdit}
                            onSaved={(newPlant) => updatePlant(newPlant)}
                        />
                    )}

                    <PlantMachines
                        plant={plant}
                        canEdit={canEditMachines}
                        onSaved={(newPlant) => updatePlant(newPlant)}
                    />

                    <PlantStock
                        plant={plant}
                        canEdit={canEditStock}
                        onSaved={(newPlant) => updatePlant(newPlant)}
                    />
                </section>
            ))}
        </div>
    )
}

export default SteelMillDetail
