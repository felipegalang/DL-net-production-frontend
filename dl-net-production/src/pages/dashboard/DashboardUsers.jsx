import React, { useEffect, useState } from 'react'
import { connect } from 'react-redux'
import GestoresAdminPanel from '../../components/gestoresAdmin/GestoresAdminPanel';
import SteelMillsPanel from '../../components/steelMills/SteelMillsPanel';
import SteelMillDetail from '../../components/steelMills/SteelMillDetail';
import { millRoleLabel } from '../../components/steelMills/millRoles';
import { apiFetch, CONNECTION_ERROR } from '../../api';


// Dashboard of a gestor. Reads the gestor from GET /users/me on every load,
// so a change of mill or role applies without logging out.
//   super user              steel mills (all) + gestores (all)
//   gestor of a mill        its mill, plants and stock (+ its gestores if mill_admin)
//   gestor without a mill   waits for a super user to assign one
function DashboardUsers(props) {

    const [me, setMe] = useState(null)
    const [mills, setMills] = useState([])      // super user only

    //To show Components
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

                {me && me.is_superuser && (
                    <>
                        <SteelMillsPanel
                            mills={mills}
                            me={me}
                            onMillSaved={(mill) => saveMill(mill)}
                            onReload={() => fetchToGetMills()}
                        />
                        <GestoresAdminPanel me={me} mills={mills} />
                    </>
                )}

                {me && !me.is_superuser && me.steel_mill_id !== null && (
                    <>
                        <SteelMillDetail millId={me.steel_mill_id} me={me} />
                        {me.mill_role === 'mill_admin' && <GestoresAdminPanel me={me} />}
                    </>
                )}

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
