import React, { useEffect, useState } from 'react'
import { apiFetch, getSession, CONNECTION_ERROR } from '../../api';
import { PERMISSIONS, can, translateMemberError } from '../../permissions';
import { invitationNotice, samePermissions, togglePermission } from './memberUtils';
import AddMemberForm from './AddMemberForm';
import ProjectInvitations from './ProjectInvitations';
import CopyLinkButton from './CopyLinkButton';
import './projectMembers.css';


// Members of a project and their permissions, the form to share the project
// and the pending invitations.
// The same rules are enforced by the backend; here they only decide what is enabled.
function ProjectMembersPanel(props) {

    //From props
    const project = props.project                   // { id, permissions } of the logged-in user
    // props.onMyPermissionsChange(permissions)      the user changed their own permissions
    // props.onLeft()                                the user removed themselves from the project

    const myId = getSession()?.id
    const myPermissions = project.permissions ?? []
    const iAmAdmin = myPermissions.includes('admin')
    const canManageUsers = can(myPermissions, 'manage_users')
    const canManagePermissions = can(myPermissions, 'manage_permissions')

    const [members, setMembers] = useState([])
    const [invitations, setInvitations] = useState([])   // pending, only with manage_users
    // Unsaved permission changes, saved with "Guardar": { [customerId]: permissions }
    const [drafts, setDrafts] = useState({})

    //To show Components
    const [isLoading, setIsLoading] = useState(false)
    const [savingId, setSavingId] = useState(null)               // member being saved or removed
    const [confirmRemoveId, setConfirmRemoveId] = useState(null) // member waiting for "Quitar"
    const [notice, setNotice] = useState(null)                   // { text, link? } after inviting

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetMembers = async () => {

        setIsLoading(true)

        try {
            const request = await apiFetch(`/projects/${project.id}/members`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar los miembros del proyecto. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible cargar los miembros del proyecto.', serverResponse: response })
                } else {
                    setMembers(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetMembers error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const fetchToGetInvitations = async () => {

        try {
            const request = await apiFetch(`/projects/${project.id}/invitations`, {
                method: 'GET'
            })

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar las invitaciones. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible cargar las invitaciones.', serverResponse: response })
                } else {
                    setInvitations(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetInvitations error:', error)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    // Saves the permissions checked in the member's row ("Guardar")
    const fetchToUpdatePermissions = async (member) => {

        setSavingId(member.customer_id)
        setError({ isError: false })

        const formData = {
            "permissions": drafts[member.customer_id]
        }

        try {
            const request = await apiFetch(`/projects/${project.id}/members/${member.customer_id}`, {
                method: 'PUT',
                body: formData
            })

            setSavingId(null)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible guardar el cambio. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateMemberError(response.message), serverResponse: response })
                } else {
                    setMembers((prev) => prev.map((m) => (m.customer_id === response.customer_id ? response : m)))
                    discardDraft(member)
                    if (response.customer_id === myId) props.onMyPermissionsChange(response.permissions)
                }
            }
        } catch (error) {
            console.error('fetchToUpdatePermissions error:', error)
            setSavingId(null)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const fetchToRemoveMember = async (member) => {

        setSavingId(member.customer_id)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/projects/${project.id}/members/${member.customer_id}`, {
                method: 'DELETE'
            })

            setSavingId(null)
            setConfirmRemoveId(null)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible quitar al miembro. Intenta de nuevo.' })
            } else if (request.status === 204) {
                if (member.customer_id === myId) {
                    props.onLeft()
                } else {
                    setMembers((prev) => prev.filter((m) => m.customer_id !== member.customer_id))
                }
            } else {
                const response = await request.json()
                setError({ isError: true, message: translateMemberError(response.message), serverResponse: response })
            }
        } catch (error) {
            console.error('fetchToRemoveMember error:', error)
            setSavingId(null)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    // Mirrors the backend rules (project.controllers.js -> checkPermissionChange)
    const canEditMember = (member) => {
        if (!canManagePermissions) return false
        if (iAmAdmin) return true
        return member.customer_id !== myId && !member.permissions.includes('admin')
    }

    const canRemoveMember = (member) => {
        if (member.customer_id === myId) return true
        if (!canManageUsers) return false
        return iAmAdmin || !member.permissions.includes('admin')
    }

    const setDraft = (member, permissions) => setDrafts((prev) => {
        const newDrafts = { ...prev }
        if (samePermissions(permissions, member.permissions)) delete newDrafts[member.customer_id]
        else newDrafts[member.customer_id] = permissions
        return newDrafts
    })

    // Also called after a request: uses the latest drafts, not the ones from before it
    const discardDraft = (member) => setDrafts((prev) => {
        const newDrafts = { ...prev }
        delete newDrafts[member.customer_id]
        return newDrafts
    })

    const addMember = (member) => {
        setMembers((prev) => [...prev, member])
        // A pending invitation for that email is deleted by the backend
        setInvitations((prev) => prev.filter((i) => i.email !== member.email.toLowerCase()))
    }


    useEffect(() => {
        setError({ isError: false })
        fetchToGetMembers()
        if (canManageUsers) {
            fetchToGetInvitations()
        }
    }, [project.id, canManageUsers])


    return (
        <div className="members_panel">
            <div className="members_header">
                <h2>Usuarios del proyecto</h2>
            </div>

            {canManageUsers && (
                <AddMemberForm
                    projectId={project.id}
                    canManagePermissions={canManagePermissions}
                    iAmAdmin={iAmAdmin}
                    onAdded={(member) => {
                        setNotice(null)
                        addMember(member)
                    }}
                    onInvited={(invitation) => {
                        // Not registered: an invitation was created (or renewed) instead
                        setInvitations((prev) => [invitation, ...prev.filter((i) => i.id !== invitation.id)])
                        setNotice(invitationNotice(invitation, 'invited'))
                    }}
                />
            )}

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}

            {notice && (
                <p className={`members_notice ${notice.link ? 'warning' : ''}`} role="status">
                    {notice.text}
                    {notice.link && <CopyLinkButton link={notice.link} />}
                </p>
            )}

            {Object.keys(drafts).length > 0 && (
                <p className="unsaved_hint">Hay permisos sin guardar: pulsa "Guardar" en la fila de cada usuario.</p>
            )}

            {isLoading ? (
                <p className="members_message">Cargando usuarios...</p>
            ) : (
                <div className="members_table_wrapper">
                    <table className="members_table">
                        <thead>
                            <tr>
                                <th className="user_col">Usuario</th>
                                {PERMISSIONS.map((p) => (
                                    <th key={p.key} title={p.description}>{p.label}</th>
                                ))}
                                <th aria-label="Acciones" />
                            </tr>
                        </thead>
                        <tbody>
                            {members.map((member) => {
                                const draft = drafts[member.customer_id]
                                const permissions = draft ?? member.permissions
                                const isAdmin = permissions.includes('admin')
                                const busy = savingId === member.customer_id
                                const editable = canEditMember(member) && !busy
                                const isMe = member.customer_id === myId

                                return (
                                    <tr key={member.customer_id} className={`${busy ? 'saving' : ''} ${draft ? 'dirty' : ''}`}>
                                        <td className="user_col">
                                            <span className="member_name">
                                                {member.name}{isMe && <span className="me"> (tú)</span>}
                                            </span>
                                            <span className="member_email">{member.email}</span>
                                        </td>

                                        {PERMISSIONS.map((p) => {
                                            // With admin, the other permissions are included: shown checked and locked
                                            const implied = p.key !== 'admin' && isAdmin
                                            const checked = implied || permissions.includes(p.key)
                                            const disabled = !editable || implied || (p.key === 'admin' && !iAmAdmin)

                                            return (
                                                <td key={p.key} className="permission_cell">
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        disabled={disabled}
                                                        onChange={() => setDraft(member, togglePermission(permissions, p.key))}
                                                        aria-label={`${p.label}: ${member.name}`}
                                                        title={implied ? 'Incluido en Administrador' : p.description}
                                                    />
                                                </td>
                                            )
                                        })}

                                        <td className="actions_cell">
                                            {draft ? (
                                                <span className="confirm_remove">
                                                    <button
                                                        type="button"
                                                        className="save"
                                                        onClick={() => fetchToUpdatePermissions(member)}
                                                        disabled={busy || draft.length === 0}
                                                        title={draft.length === 0 ? 'Marca al menos un permiso' : 'Guardar los permisos de este usuario'}
                                                    >
                                                        {busy ? 'Guardando...' : 'Guardar'}
                                                    </button>
                                                    <button type="button" onClick={() => discardDraft(member)} disabled={busy}>
                                                        Descartar
                                                    </button>
                                                </span>
                                            ) : canRemoveMember(member) && (
                                                confirmRemoveId === member.customer_id ? (
                                                    <span className="confirm_remove">
                                                        <button
                                                            type="button"
                                                            className="danger"
                                                            onClick={() => fetchToRemoveMember(member)}
                                                            disabled={savingId === member.customer_id}
                                                        >
                                                            {isMe ? 'Salir' : 'Quitar'}
                                                        </button>
                                                        <button type="button" onClick={() => setConfirmRemoveId(null)}>
                                                            No
                                                        </button>
                                                    </span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        className="remove"
                                                        onClick={() => setConfirmRemoveId(member.customer_id)}
                                                        title={isMe ? 'Salir del proyecto' : 'Quitar del proyecto'}
                                                        aria-label={isMe ? 'Salir del proyecto' : `Quitar a ${member.name}`}
                                                    >
                                                        ✕
                                                    </button>
                                                )
                                            )}
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {canManageUsers && (
                <ProjectInvitations
                    projectId={project.id}
                    invitations={invitations}
                    canManagePermissions={canManagePermissions}
                    iAmAdmin={iAmAdmin}
                    onInvitationChange={(invitation) =>
                        setInvitations((prev) => prev.map((i) => (i.id === invitation.id ? invitation : i)))
                    }
                    onInvitationRemoved={(id) => setInvitations((prev) => prev.filter((i) => i.id !== id))}
                    onMemberAdded={(member) => addMember(member)}
                    onNotice={(newNotice) => setNotice(newNotice)}
                />
            )}
        </div>
    )
}

export default ProjectMembersPanel
