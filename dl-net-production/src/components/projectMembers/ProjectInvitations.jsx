import React, { useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { PERMISSIONS, translateMemberError } from '../../permissions';
import { formatDate, invitationNotice, samePermissions, togglePermission } from './memberUtils';
import CopyLinkButton from './CopyLinkButton';


// Pending invitations of the project (emails not registered yet).
// Their permissions can be changed and saved with "Guardar y reenviar".
function ProjectInvitations(props) {

    //From props
    const projectId = props.projectId
    const invitations = props.invitations                     // loaded by ProjectMembersPanel
    const canManagePermissions = props.canManagePermissions
    const iAmAdmin = props.iAmAdmin
    // props.onInvitationChange(invitation)   saved or resent
    // props.onInvitationRemoved(id)          cancelled, or accepted meanwhile
    // props.onMemberAdded(member)            the person registered meanwhile
    // props.onNotice(notice)                 message for the panel ({ text, link? })

    // Unsaved permission changes: { [invitationId]: permissions }
    const [drafts, setDrafts] = useState({})

    //To show Components
    const [busyId, setBusyId] = useState(null)   // invitation being saved, resent or cancelled

    const [error, setError] = useState({
        isError: false
    })


    const fetchToResendInvitation = async (invitation) => {

        setBusyId(invitation.id)
        setError({ isError: false })
        props.onNotice(null)

        try {
            const request = await apiFetch(`/projects/${projectId}/invitations/${invitation.id}/resend`, {
                method: 'POST'
            })

            setBusyId(null)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible reenviar la invitación. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateMemberError(response.message), serverResponse: response })
                } else {
                    props.onInvitationChange(response)
                    props.onNotice(invitationNotice(response, 'resent'))
                }
            }
        } catch (error) {
            console.error('fetchToResendInvitation error:', error)
            setBusyId(null)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    // Inviting the same email again updates its permissions and sends the email again
    const fetchToSaveInvitation = async (invitation) => {

        setBusyId(invitation.id)
        setError({ isError: false })
        props.onNotice(null)

        const formData = {
            "email": invitation.email,
            "permissions": drafts[invitation.id]
        }

        try {
            const request = await apiFetch(`/projects/${projectId}/members`, {
                method: 'POST',
                body: formData
            })

            setBusyId(null)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible guardar la invitación. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateMemberError(response.message), serverResponse: response })
                } else {
                    if (request.status === 202) {
                        props.onInvitationChange(response)
                        props.onNotice(invitationNotice(response, 'resent'))
                    } else {
                        // Registered meanwhile: added as a member and the invitation is gone
                        props.onMemberAdded(response)
                        props.onInvitationRemoved(invitation.id)
                    }
                    discardDraft(invitation)
                }
            }
        } catch (error) {
            console.error('fetchToSaveInvitation error:', error)
            setBusyId(null)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const fetchToCancelInvitation = async (invitation) => {

        setBusyId(invitation.id)
        setError({ isError: false })
        props.onNotice(null)

        try {
            const request = await apiFetch(`/projects/${projectId}/invitations/${invitation.id}`, {
                method: 'DELETE'
            })

            setBusyId(null)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible cancelar la invitación. Intenta de nuevo.' })
            } else if (request.status === 204 || request.status === 404) {
                // 404: it was already accepted or cancelled
                props.onInvitationRemoved(invitation.id)
                discardDraft(invitation)
            } else {
                const response = await request.json()
                setError({ isError: true, message: translateMemberError(response.message), serverResponse: response })
            }
        } catch (error) {
            console.error('fetchToCancelInvitation error:', error)
            setBusyId(null)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    // Mirrors the backend: only an admin can give or change "Administrador"
    const canEditInvitation = (invitation) =>
        canManagePermissions && (iAmAdmin || !invitation.permissions.includes('admin'))

    const setDraft = (invitation, permissions) => {
        const newDrafts = { ...drafts }
        if (samePermissions(permissions, invitation.permissions)) delete newDrafts[invitation.id]
        else newDrafts[invitation.id] = permissions
        setDrafts(newDrafts)
    }

    // Called after a request too: uses the latest drafts, not the ones from before it
    const discardDraft = (invitation) => setDrafts((prev) => {
        const newDrafts = { ...prev }
        delete newDrafts[invitation.id]
        return newDrafts
    })


    if (invitations.length === 0) return null

    return (
        <div className="invitations">
            <h3>Invitaciones pendientes</h3>

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}

            <div className="members_table_wrapper">
                <table className="members_table invitations_table">
                    <thead>
                        <tr>
                            <th className="user_col">Email</th>
                            {PERMISSIONS.map((p) => (
                                <th key={p.key} title={p.description}>{p.label}</th>
                            ))}
                            <th>Invitado por</th>
                            <th>Vence</th>
                            <th aria-label="Acciones" />
                        </tr>
                    </thead>
                    <tbody>
                        {invitations.map((invitation) => {
                            const busy = busyId === invitation.id
                            const draft = drafts[invitation.id]
                            const permissions = draft ?? invitation.permissions
                            const editable = canEditInvitation(invitation) && !busy
                            const isAdmin = permissions.includes('admin')

                            return (
                                <tr key={invitation.id} className={`${busy ? 'saving' : ''} ${draft ? 'dirty' : ''}`}>
                                    <td className="user_col">{invitation.email}</td>

                                    {PERMISSIONS.map((p) => {
                                        const implied = p.key !== 'admin' && isAdmin
                                        return (
                                            <td key={p.key} className="permission_cell">
                                                <input
                                                    type="checkbox"
                                                    checked={implied || permissions.includes(p.key)}
                                                    disabled={!editable || implied || (p.key === 'admin' && !iAmAdmin)}
                                                    onChange={() => setDraft(invitation, togglePermission(permissions, p.key))}
                                                    aria-label={`${p.label}: ${invitation.email}`}
                                                    title={implied ? 'Incluido en Administrador' : p.description}
                                                />
                                            </td>
                                        )
                                    })}

                                    <td>{invitation.invited_by_email ?? '—'}</td>
                                    <td className={invitation.expired ? 'expired' : ''}>
                                        {invitation.expired ? 'Vencida' : formatDate(invitation.expires_at)}
                                    </td>

                                    <td className="invite_actions">
                                        {draft ? (
                                            <>
                                                <button
                                                    type="button"
                                                    className="primary"
                                                    onClick={() => fetchToSaveInvitation(invitation)}
                                                    disabled={busy || draft.length === 0}
                                                    title={draft.length === 0 ? 'Marca al menos un permiso' : 'Guarda los permisos y vuelve a enviar el correo'}
                                                >
                                                    Guardar y reenviar
                                                </button>
                                                <button type="button" onClick={() => discardDraft(invitation)} disabled={busy}>
                                                    Descartar
                                                </button>
                                            </>
                                        ) : (
                                            <>
                                                <button type="button" onClick={() => fetchToResendInvitation(invitation)} disabled={busy}>
                                                    Reenviar
                                                </button>
                                                <CopyLinkButton link={invitation.link} disabled={busy} />
                                                <button
                                                    type="button"
                                                    className="danger"
                                                    onClick={() => fetchToCancelInvitation(invitation)}
                                                    disabled={busy}
                                                >
                                                    Cancelar
                                                </button>
                                            </>
                                        )}
                                    </td>
                                </tr>
                            )
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    )
}

export default ProjectInvitations
