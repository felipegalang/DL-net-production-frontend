import React, { useEffect, useState } from 'react'
import { connect } from 'react-redux'
import GestoresAdminPanel from '../../components/gestoresAdmin/GestoresAdminPanel';
import SteelMillsPanel from '../../components/steelMills/SteelMillsPanel';
import SteelMillDetail from '../../components/steelMills/SteelMillDetail';
import MillOrdersPanel from '../../components/millOrders/MillOrdersPanel';
import CitiesPanel from '../../components/cities/CitiesPanel';
import ProductionPanel from '../../components/plantSchedule/ProductionPanel';
import MachinesPanel from '../../components/cutting/MachinesPanel';
import '../../components/millOrders/millOrders.css';
import { millRoleLabel } from '../../components/steelMills/millRoles';
import { apiFetch, CONNECTION_ERROR } from '../../api';


// Dashboard of a gestor. Reads the gestor from GET /users/me on every load,
// so a change of mill or role applies without logging out. Tabs:
//   super user              orders (all mills), production, machines, steel mills, gestores, cities
//   gestor of a mill        orders of its mill, production (machines and schedule),
//                           machines (cuts of the bars: mill_admin, production),
//                           its mill (plants and stock), gestores of its mill (mill_admin only)
//   operator                only machines (cuts of the bars)
//   gestor without a mill   waits for a super user to assign one
function DashboardUsers(props) {

    const [me, setMe] = useState(null)
    const [mills, setMills] = useState([])      // super user only

    //To show Components
    const [tab, setTab] = useState('orders')    // 'orders' | 'production' | 'cutting' | 'mills' | 'gestores' | 'cities'
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetMe = async () => {

        setIsLoading(true)

        try {
            const request = await apiFetch('/users/me', {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar tu cuenta. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible cargar tu cuenta. Cierra sesión y vuelve a entrar.', serverResponse: response })
                } else {
                    setMe(response)
                    // The operator only has the Máquinas tab
                    if (response.mill_role === 'operator' && !response.is_superuser) setTab('cutting')
                }
            }
        } catch (error) {
            console.error('fetchToGetMe error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const fetchToGetMills = async () => {

        try {
            const request = await apiFetch('/steel-mills', {
                method: 'GET'
            })

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar las siderúrgicas. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible cargar las siderúrgicas.', serverResponse: response })
                } else {
                    setMills(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetMills error:', error)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const saveMill = (mill) => setMills((prev) => {
        const exists = prev.some((m) => m.id === mill.id)
        const newMills = exists ? prev.map((m) => (m.id === mill.id ? mill : m)) : [...prev, mill]
        return newMills.sort((a, b) => a.name.localeCompare(b.name))
    })


    useEffect(() => {
        setError({ isError: false })
        fetchToGetMe()
    }, [])

    useEffect(() => {
        if (me?.is_superuser) fetchToGetMills()
    }, [me?.is_superuser])


    const hasMill = me !== null && (me.is_superuser || me.steel_mill_id !== null)
    const isOperator = hasMill && !me.is_superuser && me.mill_role === 'operator'
    const canCut = hasMill && (me.is_superuser || ['mill_admin', 'production', 'operator'].includes(me.mill_role))
    const tabs = !hasMill ? [] : isOperator ? [{ key: 'cutting', label: 'Máquinas' }] : [
        { key: 'orders', label: 'Pedidos' },
        { key: 'production', label: 'Producción' },
        ...(canCut ? [{ key: 'cutting', label: 'Máquinas' }] : []),
        { key: 'mills', label: me.is_superuser ? 'Siderúrgicas' : 'Siderúrgica' },
        ...(me.is_superuser || me.mill_role === 'mill_admin' ? [{ key: 'gestores', label: 'Gestores' }] : []),
        ...(me.is_superuser ? [{ key: 'cities', label: 'Ciudades' }] : [])
    ]


    return (
        <>
            <div className="navbar">
                {me ? (
                    <>
                        {me.name ?? me.email}
                        {' · '}
                        {me.is_superuser
                            ? 'Super usuario'
                            : me.steel_mill_name ? `${me.steel_mill_name} (${millRoleLabel(me.mill_role)})` : 'Sin siderúrgica'}
                    </>
                ) : 'Gestor'}
            </div>

            <div className="content">
                {error.isError && <p className="message error" role="alert">{error.message}</p>}

                {isLoading && <p className="message">Cargando...</p>}

                {tabs.length > 0 && (
                    <div className="dashboard_tabs" role="tablist">
                        {tabs.map((t) => (
                            <button
                                key={t.key}
                                type="button"
                                role="tab"
                                aria-selected={tab === t.key}
                                className={tab === t.key ? 'active' : ''}
                                onClick={() => setTab(t.key)}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>
                )}

                {hasMill && !isOperator && tab === 'orders' && <MillOrdersPanel me={me} mills={mills} />}
                {hasMill && !isOperator && tab === 'production' && <ProductionPanel me={me} mills={mills} />}
                {canCut && tab === 'cutting' && <MachinesPanel me={me} mills={mills} />}

                {me && me.is_superuser && tab === 'mills' && (
                    <SteelMillsPanel
                        mills={mills}
                        me={me}
                        onMillSaved={(mill) => saveMill(mill)}
                        onReload={() => fetchToGetMills()}
                    />
                )}
                {me && me.is_superuser && tab === 'gestores' && <GestoresAdminPanel me={me} mills={mills} />}
                {me && me.is_superuser && tab === 'cities' && <CitiesPanel />}

                {me && !me.is_superuser && !isOperator && me.steel_mill_id !== null && tab === 'mills' && (
                    <SteelMillDetail millId={me.steel_mill_id} me={me} />
                )}
                {me && !me.is_superuser && me.mill_role === 'mill_admin' && tab === 'gestores' && <GestoresAdminPanel me={me} />}

                {me && !me.is_superuser && me.steel_mill_id === null && (
                    <p className="message">
                        Tu cuenta de gestor aún no está asignada a una siderúrgica. Pide a un super usuario que te asigne una.
                    </p>
                )}
            </div>
        </>
    )
}

const mapStateToProps = (state) => ({
    state
})

const mapDispatchToProps = {}

export default connect(mapStateToProps, mapDispatchToProps)(DashboardUsers)
