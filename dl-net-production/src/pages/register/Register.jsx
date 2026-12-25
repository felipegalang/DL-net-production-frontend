import React, { useEffect, useState } from 'react'
import { connect } from 'react-redux'
import { NavLink, useNavigate } from 'react-router-dom';
import Topbar from '../../components/topbar/Topbar'
import { CONNECTION_ERROR } from '../../api';

import dlnetLogo from '../../assets/images/DLNetIcon.svg';
import './register.css'


// Spanish text for the errors of the register routes
const REGISTER_ERRORS = {
    'Email already exists': 'Ya existe una cuenta con ese email. Inicia sesión o usa otro email.',
    // Gestores: only emails enabled by a super user
    'Email not enabled': 'Este correo no está habilitado como gestor. Pide a un super usuario que lo habilite antes de registrarte.',
    'Account disabled': 'Esta cuenta de gestor está deshabilitada. Contacta a un super usuario.',
    'Name, email and password are required': 'Completa el nombre, el email y la contraseña.',
    'Too many attempts': 'Demasiados intentos. Espera 15 minutos e intenta de nuevo.'
}


function Register(props) {

    //Hooks
    const navigate = useNavigate()

    //From redux
    // props.login(data)  saves the session in redux

    const BACKEND_URL = import.meta.env.VITE_BACKEND_URL

    const [environment, setEnvironment] = useState('customers') // 'customers' or 'users'
    // ?email= comes from the invitation page: the account must use the invited email
    const [registerObject, setRegisterObject] = useState(() => ({
        name: '',
        email: new URLSearchParams(window.location.search).get('email') ?? '',
        password: '',
        confirmPassword: ''
    }))

    //To show Components
    const [isLoading, setIsLoading] = useState(false)
    const [isRegistered, setIsRegistered] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToRegister = async () => {

        setIsLoading(true)
        setError({ isError: false })

        const formData = {
            "name": registerObject.name.trim(),
            "email": registerObject.email.trim(),
            "password": registerObject.password
        }

        try {
            const request = await fetch(`${BACKEND_URL}/${environment}/register`, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al crear la cuenta. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: REGISTER_ERRORS[response.message] ?? 'No fue posible crear la cuenta.', serverResponse: response })
                } else {
                    setIsRegistered(true)
                }
            }
        } catch (error) {
            console.error('fetchToRegister error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const handleSubmit = (e) => {
        e.preventDefault()
        if (!registerObject.name.trim() || !registerObject.email.trim() || !registerObject.password) {
            setError({ isError: true, message: 'Completa el nombre, el email y la contraseña.' })
            return
        }
        if (registerObject.password !== registerObject.confirmPassword) {
            setError({ isError: true, message: 'Las contraseñas no coinciden.' })
            return
        }
        fetchToRegister()
    }

    const formHandler = (e, field) => {
        setError({ isError: false })
        setRegisterObject({ ...registerObject, [field]: e.target.value })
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

            <div className="register_container">

                <div className="register_wrapper">
                    <div className="left_panel" style={{ background: environment == 'users' && 'rgb(30 60 80)' }}>
                        <div className="left_container"
                            style={{ background: environment == 'users' && 'rgb(40 80 110)' }}
                        >
                            <div className="brand">
                                <img className="brand_logo" src={dlnetLogo} alt="DL-NET nimbus" />
                            </div>

                            <p className="description">
                                Crea tu cuenta y gestiona
                                <br />
                                las cartillas de acero de tus proyectos.
                            </p>

                            {/* <button className="cta">Get Started</button> */}
                            <span className="copyright">© 2026 DL-NET</span>
                        </div>
                    </div>


                    <div className="right_panel">
                        <div className="right_container">
                            <div className="tabs">
                                <button className="right_tab" style={{ background: environment == 'customers' && '#e5e5e5' }}
                                    onClick={() => setEnvironment('customers')}
                                >Clientes</button>
                                <button className="left_tab" style={{ background: environment == 'users' && '#e5e5e5' }}
                                    onClick={() => setEnvironment('users')}
                                >Gestores</button>
                            </div>

                            <h1>Register</h1>
                            <p className="subtitle">
                                Comparte tus proyectos y pide el acero de refuerzo a las siderúrgicas.
                            </p>

                            {isRegistered ? (
                                <div className="register_form">
                                    <p className="success_message" role="status" style={{ color: 'green' }}>
                                        Cuenta creada. Ya puedes iniciar sesión con {registerObject.email}.
                                    </p>
                                    <button type="button" className="register_btn" onClick={() => navigate('/login')}>
                                        Iniciar sesión
                                    </button>
                                </div>
                            ) : (
                                <form className="register_form" onSubmit={handleSubmit}>
                                    <input
                                        type="text"
                                        placeholder="Nombre"
                                        value={registerObject.name}
                                        onChange={(e) => formHandler(e, 'name')}
                                        disabled={isLoading}
                                    />

                                    <input
                                        type="email"
                                        placeholder="Email"
                                        value={registerObject.email}
                                        onChange={(e) => formHandler(e, 'email')}
                                        disabled={isLoading}
                                    />

                                    <input
                                        type="password"
                                        placeholder="Password"
                                        value={registerObject.password}
                                        onChange={(e) => formHandler(e, 'password')}
                                        disabled={isLoading}
                                    />

                                    <input
                                        type="password"
                                        placeholder="Confirm Password"
                                        value={registerObject.confirmPassword}
                                        onChange={(e) => formHandler(e, 'confirmPassword')}
                                        disabled={isLoading}
                                    />

                                    {error.isError && <p className="error_message" role="alert" style={{ color: 'red' }}>{error.message}</p>}

                                    <div className="options">
                                        <NavLink to="/login">Ya tengo cuenta</NavLink>
                                    </div>

                                    <button type="submit" className="register_btn" disabled={isLoading}>
                                        {isLoading ? 'Creando cuenta...' : 'Registrarme'}
                                    </button>
                                </form>
                            )}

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
export default connect(mapStateToProps, mapDispatchToProps)(Register)
