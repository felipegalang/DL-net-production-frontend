import React, { useEffect, useState } from 'react'
import { useDispatch } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import Topbar from '../../components/topbar/Topbar';
import { apiFetch, getSession, CONNECTION_ERROR } from '../../api';
import { PERMISSIONS } from '../../permissions';
import { PENDING_INVITATION_KEY } from './pendingInvitation';
import './invitation.css';


const formatDate = (value) =>
    new Date(value).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });


// Page opened from the invitation email: /invitacion/:token
function Invitation() {

    //Hooks
    const { token } = useParams()
    const navigate = useNavigate()
    const dispatch = useDispatch()

    const [session, setSession] = useState(getSession)
    const [invitation, setInvitation] = useState()   // { email, project_name, permissions, expires_at, expired, ... }

    //To show Components
    const [status, setStatus] = useState('loading')  // loading | ready | not_found
    const [isAccepting, setIsAccepting] = useState(false)

    const [error, setError] = useState({
        isError: false
    })

    const isCustomer = session && session.environment !== 'users'
    const emailMatches = isCustomer && session.email?.toLowerCase() === invitation?.email


    const fetchToGetInvitation = async () => {

        setStatus('loading')

        try {
            const request = await apiFetch(`/invitations/${token}`, {
                method: 'GET'
            })

            if (request.status === 500) {
                setStatus('ready')
                setError({ isError: true, message: 'No fue posible cargar la invitación. Intenta de nuevo más tarde.' })
            } else {
                const response = await request.json()
                if (request.status === 404) {
                    localStorage.removeItem(PENDING_INVITATION_KEY)
                    setStatus('not_found')
                } else if (request.status > 300) {
                    setStatus('ready')
                    setError({ isError: true, message: 'No fue posible cargar la invitación.', serverResponse: response })
                } else {
                    setInvitation(response)
                    setStatus('ready')
                }
            }
        } catch (error) {
            console.error('fetchToGetInvitation error:', error)
            setStatus('ready')
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const fetchToAcceptInvitation = async () => {

        setIsAccepting(true)
        setError({ isError: false })
        // If the session expired, apiFetch sends the person to the login: come back after it
        localStorage.setItem(PENDING_INVITATION_KEY, token)

        try {
            const request = await apiFetch(`/invitations/${token}/accept`, {
                method: 'POST'
            })

            if (request.status === 401) return
            localStorage.removeItem(PENDING_INVITATION_KEY)
            setIsAccepting(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible aceptar la invitación. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status === 410) {
                    setError({ isError: true, message: 'La invitación venció. Pide que te la reenvíen.' })
                } else if (request.status === 404) {
                    setError({ isError: true, message: 'La invitación ya fue usada o cancelada.' })
                } else if (request.status === 403) {
                    setError({ isError: true, message: `Esta invitación es para ${invitation.email}.` })
                } else if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible aceptar la invitación.', serverResponse: response })
                } else {
                    dispatch({ type: 'LOGIN', payload: session })
                    navigate('/dashboard', { replace: true })
                }
            }
        } catch (error) {
            console.error('fetchToAcceptInvitation error:', error)
            setIsAccepting(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const signOut = () => {
        localStorage.removeItem('login')
        setSession(null)
        setError({ isError: false })
    }


    useEffect(() => {
        fetchToGetInvitation()
    }, [token])

    // Without a session the person must register or log in first: remember the
    // invitation so the dashboard brings them back here afterwards
    useEffect(() => {
        if (!session && invitation && !invitation.expired) {
            localStorage.setItem(PENDING_INVITATION_KEY, token)
        }
    }, [session, invitation, token])


    const permissionLabels = (invitation?.permissions ?? [])
        .map((key) => PERMISSIONS.find((p) => p.key === key)?.label ?? key)


    return (
        <>
            <Topbar />
            <div className="invitation_container">
                <div className="invitation_card">

                    {status === 'loading' && <p className="invitation_text">Cargando invitación...</p>}

                    {status === 'not_found' && (
                        <>
                            <h1>Invitación no disponible</h1>
                            <p className="invitation_text">El enlace no es válido, o la invitación ya fue usada o cancelada.</p>
                            <button type="button" className="primary" onClick={() => navigate('/login')}>Ir al inicio de sesión</button>
                        </>
                    )}

                    {status === 'ready' && !invitation && error.isError && (
                        <p className="invitation_text">{error.message}</p>
                    )}

                    {status === 'ready' && invitation && (
                        <>
                            <h1>Te invitaron a un proyecto</h1>
                            <p className="invitation_text">
                                <strong>{invitation.invited_by_name || invitation.invited_by_email || 'Un administrador'}</strong>
                                {' '}te invitó al proyecto <strong>{invitation.project_name}</strong>.
                            </p>

                            <dl className="invitation_details">
                                <dt>Para</dt>
                                <dd>{invitation.email}</dd>
                                {permissionLabels.length > 0 && (
                                    <>
                                        <dt>Permisos</dt>
                                        <dd>{permissionLabels.join(', ')}</dd>
                                    </>
                                )}
                                <dt>Vence</dt>
                                <dd>{formatDate(invitation.expires_at)}</dd>
                            </dl>

                            {error.isError && <p className="invitation_error" role="alert">{error.message}</p>}

                            {invitation.expired ? (
                                <p className="invitation_error">La invitación venció. Pide a quien te invitó que la reenvíe.</p>
                            ) : emailMatches ? (
                                <button type="button" className="primary" onClick={() => fetchToAcceptInvitation()} disabled={isAccepting}>
                                    {isAccepting ? 'Aceptando...' : 'Aceptar invitación'}
                                </button>
                            ) : session ? (
                                <>
                                    <p className="invitation_text">
                                        Iniciaste sesión como <strong>{session.email}</strong>
                                        {isCustomer ? '' : ' (gestor)'}. Para aceptar, entra con la cuenta de cliente de {invitation.email}.
                                    </p>
                                    <button type="button" className="primary" onClick={() => signOut()}>Cerrar sesión</button>
                                </>
                            ) : (
                                <>
                                    <p className="invitation_text">
                                        Para aceptar, entra con <strong>{invitation.email}</strong>. Si todavía no tienes cuenta,
                                        créala con ese email o entra con Google; después volverás a esta invitación.
                                    </p>
                                    <div className="invitation_actions">
                                        <button
                                            type="button"
                                            className="primary"
                                            onClick={() => navigate(`/register?email=${encodeURIComponent(invitation.email)}`)}
                                        >
                                            Crear cuenta
                                        </button>
                                        <button type="button" onClick={() => navigate('/login')}>Ya tengo cuenta</button>
                                    </div>
                                </>
                            )}
                        </>
                    )}
                </div>
            </div>
        </>
    )
}

export default Invitation
