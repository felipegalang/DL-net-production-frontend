import React, { useEffect, useState } from 'react'
import { connect } from 'react-redux';
import { NavLink, useNavigate } from 'react-router-dom';
import dlnetLogo from '../../assets/images/DLNetIcon.svg';
import './topbar.css';


function Topbar() {

    //Hooks
    const navigate = useNavigate()

    const [loginData, setLoginData] = useState()


    //Functions
    const signout = () => {
        localStorage.removeItem("login")
        navigate("/", { replace: true })
    }


    useEffect(() => {
        const data = JSON.parse(localStorage.getItem("login"))
        if (data) {
            setLoginData(data)
        }
    }, [])


    return (
        <div className="topbar_container">
            <div className="left">
                <NavLink to="/" className="nav-item">
                    HOME
                </NavLink>
                <NavLink to="/about" className="nav-item">
                    ABOUT US
                </NavLink>
                <NavLink to="/about" className="nav-item">
                    PRODUCTS
                </NavLink>
            </div>

            <div className="center">
                <NavLink to="/" className="nav-item">
                    <img className="topbar_logo" src={dlnetLogo} alt="DL-NET nimbus" />
                </NavLink>
            </div>

            <div className="right">
                {loginData ? (
                    <>
                        <NavLink to="/dashboard" className="nav-item" >
                            DASHBOARD
                        </NavLink>
                        <div className="nav-item" onClick={() => signout()} >
                            SALIR
                        </div>
                    </>
                ) : (
                    <>
                        <NavLink to="/login" className="nav-item" >
                            LOGIN
                        </NavLink>
                        <NavLink to="/register" className="nav-item">
                            REGISTER
                        </NavLink>
                    </>
                )}

            </div>
        </div>
    )
}

export default connect(null, null)(Topbar)
