import React, { useState } from 'react'
import SteelMillForm from './SteelMillForm';
import SteelMillDetail from './SteelMillDetail';
import '../projectMembers/projectMembers.css';
import '../gestoresAdmin/gestoresAdmin.css';
import './steelMills.css';


// Super user: list of steel mills, create one, and open one to manage its
// plants and stock. The list is loaded by the dashboard (it is shared with the
// gestores panel, to assign gestores to a mill).
function SteelMillsPanel(props) {

    //From props
    const mills = props.mills
    const me = props.me
    // props.onMillSaved(mill)     a mill was created or edited
    // props.onReload()            reload the list (plant and gestor counts)

    const [openMillId, setOpenMillId] = useState(null)

    //To show Components
    const [isCreating, setIsCreating] = useState(false)


    if (openMillId !== null) {
        return (
            <SteelMillDetail
                millId={openMillId}
                me={me}
                onMillChange={(mill) => props.onMillSaved(mill)}
                onBack={() => {
                    setOpenMillId(null)
                    props.onReload()
                }}
            />
        )
    }

    return (
        <div className="members_panel">
            <div className="members_header">
                <h2>Siderúrgicas</h2>
                {!isCreating && (
                    <button type="button" className="secondary_button" onClick={() => setIsCreating(true)}>
                        + Nueva siderúrgica
                    </button>
                )}
            </div>

            {isCreating && (
                <SteelMillForm
                    mill={null}
                    canSetStatus={false}
                    onSaved={(mill) => {
                        props.onMillSaved(mill)
                        setIsCreating(false)
                    }}
                    onCancel={() => setIsCreating(false)}
                />
            )}

            {mills.length === 0 ? (
                <p className="members_message">Aún no hay siderúrgicas. Crea la primera y luego habilita a su administrador en "Gestores habilitados".</p>
            ) : (
                <div className="members_table_wrapper">
                    <table className="members_table">
                        <thead>
                            <tr>
                                <th className="user_col">Siderúrgica</th>
                                <th>NIT</th>
                                <th>Ciudad</th>
                                <th>Estado</th>
                                <th>Plantas</th>
                                <th>Gestores</th>
                                <th aria-label="Acciones" />
                            </tr>
                        </thead>
                        <tbody>
                            {mills.map((mill) => (
                                <tr key={mill.id}>
                                    <td className="user_col">
                                        <span className="member_name">{mill.name}</span>
                                        {mill.legal_name && <span className="member_email">{mill.legal_name}</span>}
                                    </td>
                                    <td>{mill.tax_id ?? '—'}</td>
                                    <td>{mill.city ?? '—'}</td>
                                    <td>
                                        <span className={`gestor_status ${mill.status === 'active' ? 'active' : 'disabled'}`}>
                                            {mill.status === 'active' ? 'Activa' : 'Inactiva'}
                                        </span>
                                    </td>
                                    <td>{mill.plant_count}</td>
                                    <td>{mill.gestor_count}</td>
                                    <td className="actions_cell">
                                        <span className="confirm_remove">
                                            <button type="button" className="save" onClick={() => setOpenMillId(mill.id)}>
                                                Abrir
                                            </button>
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    )
}

export default SteelMillsPanel
