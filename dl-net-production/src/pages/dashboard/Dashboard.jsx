import React from 'react'
import { connect } from 'react-redux'
import Topbar from '../../components/topbar/Topbar'
import DashboardUsers from './DashboardUsers'
import DashboardCustomers from './DashboardCustomers'
import { getSession } from '../../api';
import './dashboard.css'


// Shows the dashboard of the logged-in environment: users (gestores) or customers
function Dashboard(props) {

    //From redux
    const login = props.state.login

    // Redux is empty after reloading the page: the saved session says it until
    // the login is loaded again. Without it, a gestor saw the customers dashboard,
    // its requests answered 401 and the session was closed.
    const environment = login.environment ?? getSession()?.environment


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
