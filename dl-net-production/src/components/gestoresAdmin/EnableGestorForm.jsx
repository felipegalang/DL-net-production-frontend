import React, { useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { translateGestorError } from './gestorErrors';


// Form of the super user to enable an email as gestor.
// The person then creates the account in "Registrarme" (Gestores) or enters with Google.
function EnableGestorForm(props) {

    //From props
    // props.onEnabled(gestor)    the email was enabled

    const [email, setEmail] = useState('')
    const [isSuperuser, setIsSuperuser] = useState(false)

    //To show Components
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToEnableGestor = async () => {

        setIsLoading(true)
        setError({ isError: false })

        const formData = {
            "email": email.trim(),
            "is_superuser": isSuperuser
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


    const handleSubmit = (e) => {
        e.preventDefault()
        if (email.trim()) {
            fetchToEnableGestor()
        }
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
                <button type="submit" disabled={isLoading || !email.trim()}>
                    {isLoading ? 'Habilitando...' : 'Habilitar'}
                </button>
            </div>

            <label className="superuser_check">
                <input
                    type="checkbox"
                    checked={isSuperuser}
                    onChange={(e) => setIsSuperuser(e.target.checked)}
                    disabled={isLoading}
                />
                <span>Super usuario (podrá habilitar y deshabilitar gestores)</span>
            </label>

            <p className="hint">
                La persona crea su cuenta en "Registrarme" → pestaña Gestores con este mismo correo, o entra directamente con Google.
            </p>

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}
        </form>
    )
}

export default EnableGestorForm
