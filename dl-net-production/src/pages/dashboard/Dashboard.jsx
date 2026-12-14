import React, { useEffect, useState } from 'react'
import { connect } from 'react-redux'
import Topbar from '../../components/topbar/Topbar'
import DashboardUsers from './DashboardUsers'
import DashboardCustomers from './DashboardCustomers'
import './dashboard.css'


// Shows the dashboard of the logged-in environment: users (gestores) or customers
function Dashboard(props) {

    //From redux
    const login = props.state.login

    const [environment, setEnvironment] = useState('users')


    useEffect(() => {
        setEnvironment(login.environment)
    }, [props.state])


    return (
        <>
            <Topbar />

            <div className="dashboard_container">
                {environment == 'users' ? (
                    <DashboardUsers />
                ) : (
                    <DashboardCustomers />
                )}
            </div>
        </>
    )
}

const mapStateToProps = (state) => ({ state })

const mapDispatchToProps = {}

export default connect(mapStateToProps, mapDispatchToProps)(Dashboard)
