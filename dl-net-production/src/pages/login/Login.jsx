import React, { useEffect, useState } from 'react'
import { connect } from 'react-redux'
import { NavLink, useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import Topbar from '../../components/topbar/Topbar'
import { CONNECTION_ERROR } from '../../api';

import dlnetLogo from '../../assets/images/DLNetIcon.svg';
import './login.css'


// Spanish text for the errors of the login routes
const LOGIN_ERRORS = {
    'Invalid credentials': 'Email o contraseña incorrectos.',
    'User not registered': 'Este correo no está habilitado como gestor. Pide a un super usuario que lo habilite.',
    'Account not activated': 'Tu correo está habilitado, pero aún no has creado tu cuenta. Regístrate en "Registrarme" (pestaña Gestores) o entra con Google.',
    'Account disabled': 'Esta cuenta de gestor está deshabilitada. Contacta a un super usuario.',
    'Invalid Google token': 'Google no pudo validar tu cuenta. Intenta de nuevo.',
    'Too many attempts': 'Demasiados intentos fallidos. Espera 15 minutos e intenta de nuevo.'
}


function Login(props) {

    //Hooks
    const navigate = useNavigate()

    //From redux
    // props.login(data)  saves the session in redux

    const BACKEND_URL = import.meta.env.VITE_BACKEND_URL

    const [environment, setEnvironment] = useState('customers') // 'customers' or 'users'
    const [loginObject, setLoginObject] = useState({ email: '', password: '' })

    //To show Components
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    // Without a login the routes answer 401 for wrong credentials: plain fetch,
    // not apiFetch (which would close the session and reload the page)
    const fetchToLogin = async () => {

        setIsLoading(true)
        setError({ isError: false })

        const formData = {
            "email": loginObject.email.trim(),
            "password": loginObject.password
        }

        try {
            const request = await fetch(`${BACKEND_URL}/${environment}/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al iniciar sesión. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: LOGIN_ERRORS[response.message] ?? 'No fue posible iniciar sesión.', serverResponse: response })
                } else {
                    saveSession(response)
                }
            }
        } catch (error) {
            console.error('fetchToLogin error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const fetchToGoogleLogin = async (credentialResponse) => {

        setIsLoading(true)
        setError({ isError: false })

        const formData = {
            "credential": credentialResponse.credential
        }

        try {
            const request = await fetch(`${BACKEND_URL}/${environment}/google-login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al iniciar sesión con Google. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: LOGIN_ERRORS[response.message] ?? 'No fue posible iniciar sesión con Google.', serverResponse: response })
                } else {
                    saveSession(response)
                }
            }
        } catch (error) {
            console.error('fetchToGoogleLogin error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const saveSession = (data) => {
        data.environment = environment
        props.login(data)
        localStorage.setItem("login", JSON.stringify(data))
        navigate("/dashboard", { replace: true })
    }

    const handleSubmit = (e) => {
        e.preventDefault()
        if (!loginObject.email.trim() || !loginObject.password) {
            setError({ isError: true, message: 'Escribe tu email y tu contraseña.' })
            return
        }
        fetchToLogin()
    }

    const changeEnvironment = (newEnvironment) => {
        setEnvironment(newEnvironment)
        setError({ isError: false })
    }


    // Already logged in: go to the dashboard
    useEffect(() => {
        const data = JSON.parse(localStorage.getItem("login"))
        if (data) {
            props.login(data)
            navigate("/dashboard", { replace: true })
        }
    }, [])


    return (
        <>
            <Topbar />

            <div className="login_container">

                <div className="login_wrapper">
                    <div className="left_panel" style={{ background: environment == 'users' && 'rgb(30 60 80)' }}>
                        <div className="left_container"
                            style={{ background: environment == 'users' && 'rgb(40 80 110)' }}
                        >
                            <div className="brand">
                                <img className="brand_logo" src={dlnetLogo} alt="DL-NET nimbus" />
                            </div>

                            <p className="description">
                                Cartillas de acero de refuerzo y pedidos a siderúrgicas en un solo lugar.
                            </p>

                            {/* <button className="cta">Get Started</button> */}
                            <span className="copyright">© 2026 DL-NET</span>
                        </div>
                    </div>


                    <div className="right_panel">
                        <div className="right_container">
                            <div className="tabs">
                                <button className="right_tab" style={{ background: environment == 'customers' && '#e5e5e5' }}
                                    onClick={() => changeEnvironment('customers')}
                                >Clientes</button>
                                <button className="left_tab" style={{ background: environment == 'users' && '#e5e5e5' }}
                                    onClick={() => changeEnvironment('users')}
                                >Gestores</button>
                            </div>

                            <h1>Login</h1>
                            <p className="subtitle">
                                Accede a tus proyectos, cartillas y pedidos de acero.
                            </p>

                            <form className="login_form" onSubmit={handleSubmit}>
                                <input
                                    type="email"
                                    placeholder="Email"
                                    value={loginObject.email}
                                    onChange={(e) =>
                                        setLoginObject({ ...loginObject, email: e.target.value })
                                    }
                                    disabled={isLoading}
                                />

                                <input
                                    type="password"
                                    placeholder="Password"
                                    value={loginObject.password}
                                    onChange={(e) =>
                                        setLoginObject({ ...loginObject, password: e.target.value })
                                    }
                                    disabled={isLoading}
                                />

                                <div className="options">
                                    <NavLink to="/register">Olvidé mi contraseña</NavLink>
                                </div>

                                {error.isError && <p className="error_message" role="alert" style={{ color: 'red' }}>{error.message}</p>}

                                <button type="submit" className="login_btn" disabled={isLoading}>
                                    {isLoading ? 'Ingresando...' : 'Login'}
                                </button>
                            </form>

                            <div className="google_login">
                                <GoogleLogin
                                    onSuccess={fetchToGoogleLogin}
                                    onError={() => setError({ isError: true, message: 'No fue posible iniciar sesión con Google. Intenta de nuevo.' })}
                                    text="signin_with"
                                    locale="es"
                                />
                            </div>

                        </div>
                    </div>
                </div>
            </div>
        </>
    )
}

const mapStateToProps = (state) => {
    return { state }
}

const mapDispatchToProps = (dispatch) => {
    return {
        login: (value) => {
            dispatch({ type: 'LOGIN', payload: value })
        },

    }
}
export default connect(mapStateToProps, mapDispatchToProps)(Login)
