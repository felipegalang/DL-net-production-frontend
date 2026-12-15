import React, { useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { MILL_ROLES } from '../steelMills/millRoles';
import { translateGestorError } from './gestorErrors';


// Form to enable an email as gestor, with its steel mill and role.
//   super user  chooses the mill (or none, only for another super user)
//   mill_admin  always its own mill
// The person then creates the account in "Registrarme" (Gestores) or enters with Google.
function EnableGestorForm(props) {

    //From props
    const me = props.me                 // GET /users/me
    const mills = props.mills ?? []     // super user: mills to choose from
    // props.onEnabled(gestor)          the email was enabled

    const [email, setEmail] = useState('')
    const [millId, setMillId] = useState(me.is_superuser ? '' : String(me.steel_mill_id))
    const [millRole, setMillRole] = useState('viewer')
    const [isSuperuser, setIsSuperuser] = useState(false)

    //To show Components
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToEnableGestor = async () => {

        setIsLoading(true)
        setError({ isError: false })

        const formData = { "email": email.trim() }
        if (millId) formData.mill_role = millRole
        if (me.is_superuser) {
            formData.steel_mill_id = millId ? Number(millId) : null
            formData.is_superuser = isSuperuser
        }

        try {
            const request = await apiFetch('/admin/users', {
                method: 'POST',
                body: formData
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible habilitar el correo. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateGestorError(response.message), serverResponse: response })
                } else {
                    props.onEnabled(response)
                    setEmail('')
                    setIsSuperuser(false)
                }
            }
        } catch (error) {
            console.error('fetchToEnableGestor error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const handleSubmit = (e) => {
        e.preventDefault()
        if (!email.trim()) return
        if (!millId && !isSuperuser) {
            setError({ isError: true, message: 'Elige la siderúrgica del gestor (solo un super usuario puede quedar sin siderúrgica).' })
            return
        }
        fetchToEnableGestor()
    }


    return (
        <form className="add_member" onSubmit={handleSubmit}>
            <div className="add_member_row">
                <input
                    type="email"
                    placeholder="Email del gestor"
                    value={email}
                    onChange={(e) => {
                        setEmail(e.target.value)
                        setError({ isError: false })
                    }}
                    disabled={isLoading}
                    aria-label="Email del gestor a habilitar"
                />

                {me.is_superuser && (
                    <select
                        className="gestor_select"
                        value={millId}
                        onChange={(e) => {
                            setMillId(e.target.value)
                            setError({ isError: false })
                        }}
                        disabled={isLoading}
                        aria-label="Siderúrgica del gestor"
                    >
                        <option value="">Sin siderúrgica (solo super usuario)</option>
                        {mills.map((mill) => (
                            <option key={mill.id} value={mill.id}>
                                {mill.name}{mill.status === 'inactive' ? ' (inactiva)' : ''}
                            </option>
                        ))}
                    </select>
                )}

                {millId && (
                    <select
                        className="gestor_select"
                        value={millRole}
                        onChange={(e) => setMillRole(e.target.value)}
                        disabled={isLoading}
                        aria-label="Rol en la siderúrgica"
                        title={MILL_ROLES.find((r) => r.key === millRole)?.description}
                    >
                        {MILL_ROLES.map((role) => (
                            <option key={role.key} value={role.key}>{role.label}</option>
                        ))}
                    </select>
                )}

                <button type="submit" disabled={isLoading || !email.trim()}>
                    {isLoading ? 'Habilitando...' : 'Habilitar'}
                </button>
            </div>

            {me.is_superuser && (
                <label className="superuser_check">
                    <input
                        type="checkbox"
                        checked={isSuperuser}
                        onChange={(e) => setIsSuperuser(e.target.checked)}
                        disabled={isLoading}
                    />
                    <span>Super usuario (administra todas las siderúrgicas y sus gestores)</span>
                </label>
            )}

            <p className="hint">
                {MILL_ROLES.map((r) => `${r.label}: ${r.description.toLowerCase()}`).join(' · ')}.
                {' '}La persona crea su cuenta en "Registrarme" → pestaña Gestores con este mismo correo, o entra directamente con Google.
            </p>

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}
        </form>
    )
}

export default EnableGestorForm
