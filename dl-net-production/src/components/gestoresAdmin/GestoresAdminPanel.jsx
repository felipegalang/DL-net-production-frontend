import React, { useEffect, useState } from 'react'
import { apiFetch, getSession, CONNECTION_ERROR } from '../../api';
import { STATUS_LABELS, translateGestorError } from './gestorErrors';
import { MILL_ROLES } from '../steelMills/millRoles';
import EnableGestorForm from './EnableGestorForm';
import '../projectMembers/projectMembers.css';
import './gestoresAdmin.css';


// Gestores panel: enables the emails that can register as gestores, with
// their steel mill and role, and disables / re-enables them.
//   super user  every gestor; can move gestores between mills and give super user
//   mill_admin  the gestores of its own mill (role, disable, delete pending)
// The backend enforces the same rules (user.controllers.js); here they only decide what is shown.
function GestoresAdminPanel(props) {

    //From props
    const me = props.me                 // GET /users/me
    const mills = props.mills ?? []     // super user: mills to assign

    const myId = getSession()?.id

    const [gestores, setGestores] = useState([])

    //To show Components
    const [isLoading, setIsLoading] = useState(false)
    const [savingId, setSavingId] = useState(null)       // gestor being saved or deleted
    const [confirm, setConfirm] = useState(null)         // { id, action: 'disable' | 'delete' }

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetGestores = async () => {

        setIsLoading(true)

        try {
            const request = await apiFetch('/admin/users', {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar los gestores. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateGestorError(response.message), serverResponse: response })
                } else {
                    setGestores(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetGestores error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    // changes: { disabled? , is_superuser? }
    const fetchToUpdateGestor = async (gestor, changes) => {

        setSavingId(gestor.id)
        setError({ isError: false })

        const formData = changes

        try {
            const request = await apiFetch(`/admin/users/${gestor.id}`, {
                method: 'PUT',
                body: formData
            })

            setSavingId(null)
            setConfirm(null)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible guardar el cambio. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateGestorError(response.message), serverResponse: response })
                } else {
                    setGestores((prev) => prev.map((g) => (g.id === response.id ? response : g)))
                }
            }
        } catch (error) {
            console.error('fetchToUpdateGestor error:', error)
            setSavingId(null)
            setConfirm(null)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    // Only for emails that never created their account
    const fetchToDeleteGestor = async (gestor) => {

        setSavingId(gestor.id)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/admin/users/${gestor.id}`, {
                method: 'DELETE'
            })

            setSavingId(null)
            setConfirm(null)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible eliminar el correo. Intenta de nuevo.' })
            } else if (request.status === 204) {
                setGestores((prev) => prev.filter((g) => g.id !== gestor.id))
            } else {
                const response = await request.json()
                setError({ isError: true, message: translateGestorError(response.message), serverResponse: response })
            }
        } catch (error) {
            console.error('fetchToDeleteGestor error:', error)
            setSavingId(null)
            setConfirm(null)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    // Mirrors the backend (user.controllers.js -> canManage)
    const canManage = (gestor) => me.is_superuser
        || (!gestor.is_superuser && gestor.steel_mill_id !== null && gestor.steel_mill_id === me.steel_mill_id)

    // Super user: "" = without mill (only for a super user)
    const changeMill = (gestor, value) => fetchToUpdateGestor(gestor, value
        ? { steel_mill_id: Number(value), mill_role: gestor.mill_role ?? 'viewer' }
        : { steel_mill_id: null })

    const formatDate = (value) => (value ? new Date(value).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : '—')

    const accessLabel = (gestor) => {
        const access = []
        if (gestor.has_password) access.push('Contraseña')
        if (gestor.has_google) access.push('Google')
        return access.length > 0 ? access.join(' y ') : '—'
    }


    useEffect(() => {
        setError({ isError: false })
        fetchToGetGestores()
    }, [])


    return (
        <div className="members_panel gestores_panel">
            <div className="members_header">
                <h2>{me.is_superuser ? 'Gestores habilitados' : `Gestores de ${me.steel_mill_name}`}</h2>
            </div>

            <EnableGestorForm
                me={me}
                mills={mills}
                onEnabled={(gestor) => setGestores((prev) => [gestor, ...prev])}
            />

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}

            {isLoading ? (
                <p className="members_message">Cargando gestores...</p>
            ) : (
                <div className="members_table_wrapper">
                    <table className="members_table">
                        <thead>
                            <tr>
                                <th className="user_col">Gestor</th>
                                <th>Siderúrgica</th>
                                <th>Rol</th>
                                <th>Estado</th>
                                <th>Acceso</th>
                                {me.is_superuser && <th title="Administra todas las siderúrgicas y sus gestores">Super usuario</th>}
                                <th>Habilitado por</th>
                                <th>Último ingreso</th>
                                <th aria-label="Acciones" />
                            </tr>
                        </thead>
                        <tbody>
                            {gestores.map((gestor) => {
                                const isMe = gestor.id === myId
                                const busy = savingId === gestor.id
                                const isConfirming = confirm?.id === gestor.id
                                const editable = canManage(gestor) && !isMe && !busy

                                return (
                                    <tr key={gestor.id} className={busy ? 'saving' : ''}>
                                        <td className="user_col">
                                            <span className="member_name">
                                                {gestor.name ?? 'Sin registrar'}{isMe && <span className="me"> (tú)</span>}
                                            </span>
                                            <span className="member_email">{gestor.email}</span>
                                        </td>

                                        <td>
                                            {me.is_superuser ? (
                                                <select
                                                    className="gestor_select"
                                                    value={gestor.steel_mill_id ?? ''}
                                                    disabled={!editable}
                                                    onChange={(e) => changeMill(gestor, e.target.value)}
                                                    aria-label={`Siderúrgica: ${gestor.email}`}
                                                >
                                                    <option value="" disabled={!gestor.is_superuser}>— Ninguna —</option>
                                                    {mills.map((mill) => (
                                                        <option key={mill.id} value={mill.id}>{mill.name}</option>
                                                    ))}
                                                </select>
                                            ) : (gestor.steel_mill_name ?? '—')}
                                        </td>

                                        <td>
                                            {gestor.steel_mill_id === null ? '—' : (
                                                <select
                                                    className="gestor_select"
                                                    value={gestor.mill_role}
                                                    disabled={!editable}
                                                    onChange={(e) => fetchToUpdateGestor(gestor, { mill_role: e.target.value })}
                                                    aria-label={`Rol: ${gestor.email}`}
                                                >
                                                    {MILL_ROLES.map((role) => (
                                                        <option key={role.key} value={role.key} title={role.description}>{role.label}</option>
                                                    ))}
                                                </select>
                                            )}
                                        </td>

                                        <td>
                                            <span className={`gestor_status ${gestor.status}`}>{STATUS_LABELS[gestor.status] ?? gestor.status}</span>
                                        </td>

                                        <td>{accessLabel(gestor)}</td>

                                        {me.is_superuser && <td className="permission_cell">
                                            <input
                                                type="checkbox"
                                                checked={gestor.is_superuser}
                                                disabled={isMe || busy}
                                                onChange={(e) => fetchToUpdateGestor(gestor, { is_superuser: e.target.checked })}
                                                aria-label={`Super usuario: ${gestor.email}`}
                                                title={isMe ? 'No puedes cambiar tu propia cuenta' : 'Administra todas las siderúrgicas y sus gestores'}
                                            />
                                        </td>}

                                        <td>{gestor.enabled_by_email ?? '—'}</td>

                                        <td>{formatDate(gestor.last_login)}</td>

                                        <td className="actions_cell gestor_actions">
                                            {(isMe || !canManage(gestor)) ? null : isConfirming ? (
                                                <span className="confirm_remove">
                                                    <button
                                                        type="button"
                                                        className="danger"
                                                        disabled={busy}
                                                        onClick={() => confirm.action === 'delete'
                                                            ? fetchToDeleteGestor(gestor)
                                                            : fetchToUpdateGestor(gestor, { disabled: true })}
                                                    >
                                                        {confirm.action === 'delete' ? 'Eliminar' : 'Deshabilitar'}
                                                    </button>
                                                    <button type="button" onClick={() => setConfirm(null)} disabled={busy}>
                                                        No
                                                    </button>
                                                </span>
                                            ) : (
                                                <span className="confirm_remove">
                                                    {gestor.status === 'disabled' ? (
                                                        <button
                                                            type="button"
                                                            className="save"
                                                            disabled={busy}
                                                            onClick={() => fetchToUpdateGestor(gestor, { disabled: false })}
                                                        >
                                                            {busy ? 'Guardando...' : 'Habilitar'}
                                                        </button>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            disabled={busy}
                                                            onClick={() => setConfirm({ id: gestor.id, action: 'disable' })}
                                                            title="Ya no podrá entrar; su sesión se cierra"
                                                        >
                                                            Deshabilitar
                                                        </button>
                                                    )}
                                                    {gestor.status === 'invited' && (
                                                        <button
                                                            type="button"
                                                            disabled={busy}
                                                            onClick={() => setConfirm({ id: gestor.id, action: 'delete' })}
                                                            title="Quitar este correo de la lista"
                                                        >
                                                            Eliminar
                                                        </button>
                                                    )}
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    )
}

export default GestoresAdminPanel
