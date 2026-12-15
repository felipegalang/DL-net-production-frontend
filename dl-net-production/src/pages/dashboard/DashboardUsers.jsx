import React, { useEffect, useState } from 'react'
import { connect } from 'react-redux'
import ProjectCard from '../../components/projectCard/ProjectCard';
import GestoresAdminPanel from '../../components/gestoresAdmin/GestoresAdminPanel';


function DashboardUsers(props) {

    // STATES
    const [loginData, setLoginData] = useState();


    // EFFECTS
    useEffect(() => {
        const data = JSON.parse(localStorage.getItem("login"));
        console.log("data", data);
        if (data) {
            setLoginData(data);
        }
    }, []);

    useEffect(() => {
        console.log("props", props)
    }, [props]);


    return (
        <>
            <div className="navbar">
                DASHBOARD NAVBAR
                <div className="buttons_container">
                    <div className="button">
                        ver cuentas
                    </div>
                </div>
            </div>

            <div className="content">
                DASHBOARD CONTENT

                {/* Only super users; the backend also checks it */}
                {loginData?.is_superuser && <GestoresAdminPanel />}

                <div className="products_container">
                    <ProjectCard />
                </div>
            </div>
        </>
    )
}

const mapStateToProps = (state) => ({
    state
})

const mapDispatchToProps = {}

export default connect(mapStateToProps, mapDispatchToProps)(DashboardUsers)
