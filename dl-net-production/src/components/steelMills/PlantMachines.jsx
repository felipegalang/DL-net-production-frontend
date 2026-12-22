import React, { useEffect, useState } from 'react'
import MachineCard from './MachineCard';
import MachineForm from './MachineForm';
import PlantCapacity from './PlantCapacity';
import './machines.css';


// Machines of a plant and the capacity they give it per reinforcement type.
// Machines come in the plant (GET /steel-mills/:id/plants -> plant.machines);
// every save answers the whole plant, which goes up with onSaved.
function PlantMachines(props) {

    //From props
    const plant = props.plant
    const canEdit = props.canEdit       // level 'machines' (mill_admin, production)
    // props.onSaved(plant)

    //To show Components
    const [editingId, setEditingId] = useState(null)    // machine id, or 'new'
    const [isOpen, setIsOpen] = useState(true)


    //Functions
    const saved = (newPlant) => {
        setEditingId(null)
        props.onSaved(newPlant)
    }


    // Another plant was opened or the plant was reloaded without this machine
    useEffect(() => {
        if (editingId !== null && editingId !== 'new' && !plant.machines.some((m) => m.id === editingId)) {
            setEditingId(null)
        }
    }, [plant])


    const machines = plant.machines ?? []

    return (
        <div className="plant_machines">
            <div className="plant_coverage_header">
                <h4>
                    <button type="button" className="collapse_button" onClick={() => setIsOpen(!isOpen)} aria-expanded={isOpen}>
                        {isOpen ? '▾' : '▸'} Máquinas ({machines.length})
                    </button>
                </h4>
                {canEdit && isOpen && editingId !== 'new' && (
                    <button type="button" className="secondary_button" onClick={() => setEditingId('new')}>
                        + Nueva máquina
                    </button>
                )}
            </div>

            {isOpen && (
                <>
                    {editingId === 'new' && (
                        <MachineForm
                            plantId={plant.id}
                            machine={null}
                            onSaved={saved}
                            onCancel={() => setEditingId(null)}
                        />
                    )}

                    {machines.length === 0 && editingId !== 'new' && (
                        <p className="members_notice warning">
                            {canEdit
                                ? 'Esta planta aún no tiene máquinas. Agrégalas con los refuerzos que operan, su eficiencia (kg/h) y las horas al día, para calcular la capacidad real de la planta.'
                                : 'Esta planta aún no tiene máquinas registradas.'}
                        </p>
                    )}

                    {machines.map((machine) => (
                        editingId === machine.id ? (
                            <MachineForm
                                key={machine.id}
                                plantId={plant.id}
                                machine={machine}
                                onSaved={saved}
                                onCancel={() => setEditingId(null)}
                            />
                        ) : (
                            <MachineCard
                                key={machine.id}
                                machine={machine}
                                canEdit={canEdit && editingId === null}
                                onEdit={() => setEditingId(machine.id)}
                            />
                        )
                    ))}

                    {machines.length > 0 && (
                        <div className="plant_capacity">
                            <h4>Capacidad de la planta por refuerzo</h4>
                            <PlantCapacity machines={machines} />
                            <p className="hint">
                                La ocupación de las máquinas, la disponibilidad de la planta y la programación de los pedidos están en la pestaña <strong>Producción</strong>.
                            </p>
                        </div>
                    )}
                </>
            )}
        </div>
    )
}

export default PlantMachines
