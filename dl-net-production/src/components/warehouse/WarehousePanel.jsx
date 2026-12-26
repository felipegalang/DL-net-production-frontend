import React, { useState } from 'react'
import WarehouseStock from './WarehouseStock';
import ElementsPanel from './ElementsPanel';
import WarehouseHistory from './WarehouseHistory';
import { can } from '../../permissions';
import './warehouse.css';


// Tab Almacén of a project:
//   Inventario  states of the reinforcements of every rebar sheet
//   Elementos   elements of the project, their pieces assigned and installed
//   Historial   every movement of the warehouse, with who did it
// Needs view_sheets; changes need manage_warehouse (and revert_movements to
// correct an installation).
function WarehousePanel(props) {

    //From props
    const project = props.project               // selected project ({ id, permissions, ... })
    const permissions = project.permissions ?? []

    //To show Components
    const [view, setView] = useState('stock')   // 'stock' | 'elements' | 'history'


    if (!can(permissions, 'view_sheets')) {
        return <p className="message">No tienes permiso para ver el almacén de este proyecto.</p>
    }


    return (
        <div className="warehouse_panel">
            <div className="warehouse_views" role="tablist">
                {[
                    { key: 'stock', label: 'Inventario' },
                    { key: 'elements', label: 'Elementos' },
                    { key: 'history', label: 'Historial' }
                ].map((v) => (
                    <button
                        key={v.key}
                        type="button"
                        role="tab"
                        aria-selected={view === v.key}
                        className={view === v.key ? 'active' : ''}
                        onClick={() => setView(v.key)}
                    >
                        {v.label}
                    </button>
                ))}
            </div>

            {view === 'stock' && <WarehouseStock project={project} />}

            {view === 'elements' && (
                <ElementsPanel
                    project={project}
                    canManage={can(permissions, 'manage_warehouse')}
                    canCorrect={can(permissions, 'revert_movements')}
                />
            )}

            {view === 'history' && <WarehouseHistory projectId={project.id} />}
        </div>
    )
}

export default WarehousePanel
