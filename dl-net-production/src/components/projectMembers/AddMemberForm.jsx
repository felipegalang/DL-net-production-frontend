import React, { useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { translateMemberError } from '../../permissions';
import { DEFAULT_PERMISSIONS } from './memberUtils';
import PermissionChecks from './PermissionChecks';


// Form to share the project: email + permissions + "Enviar invitación".
// A registered email is added as a member (201); otherwise an invitation is emailed (202).
function AddMemberForm(props) {

    //From props
    const projectId = props.projectId
    const canManagePermissions = props.canManagePermissions   // can choose the permissions
    const iAmAdmin = props.iAmAdmin                           // can grant "Administrador"
    // props.onAdded(member)          registered email: added to the project
    // props.onInvited(invitation)    not registered: invitation created or renewed

    const [email, setEmail] = useState('')
    const [permissions, setPermissions] = useState(DEFAULT_PERMISSIONS)

    //To show Components
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToAddMember = async () => {

        setIsLoading(true)
        setError({ isError: false })

        // Choosing permissions needs manage_permissions; without it the backend gives "Ver cartillas"
        const formData = canManagePermissions
            ? { "email": email.trim(), "permissions": permissions }
            : { "email": email.trim() }

        try {
            const request = await apiFetch(`/projects/${projectId}/members`, {
                method: 'POST',
                body: formData
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible enviar la invitación. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateMemberError(response.message), serverResponse: response })
                } else {
                    if (request.status === 202) {
                        props.onInvited(response)
                    } else {
                        props.onAdded(response)
                    }
                    setEmail('')
                    setPermissions(DEFAULT_PERMISSIONS)
                }
            }
        } catch (error) {
            console.error('fetchToAddMember error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const handleSubmit = (e) => {
        e.preventDefault()
        if (email.trim() && permissions.length > 0) {
            fetchToAddMember()
        }
    }


    return (
        <form className="add_member" onSubmit={handleSubmit}>
            <div className="add_member_row">
                <input
                    type="email"
                    placeholder="Email del usuario"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                    aria-label="Email del usuario a invitar"
                />
                <button type="submit" disabled={isLoading || !email.trim() || permissions.length === 0}>
                    {isLoading ? 'Enviando...' : 'Enviar invitación'}
                </button>
            </div>

            {canManagePermissions && (
                <fieldset className="new_permissions" disabled={isLoading}>
                    <legend>Permisos</legend>
                    <PermissionChecks
                        permissions={permissions}
                        canGrantAdmin={iAmAdmin}
                        onChange={(newPermissions) => setPermissions(newPermissions)}
                        idPrefix="new"
                    />
                </fieldset>
            )}

            <p className="hint">
                {canManagePermissions
                    ? 'Marca al menos un permiso.'
                    : 'Entrará con el permiso "Ver cartillas"; quien tenga "Modificar permisos" puede cambiarlo.'}
                {' '}Si el email ya está registrado se agrega al proyecto; si no, se le envía una invitación por correo.
            </p>

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}
        </form>
    )
}

export default AddMemberForm
