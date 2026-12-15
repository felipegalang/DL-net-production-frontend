import React, { useEffect, useState } from 'react'
import { connect } from 'react-redux'
import { useNavigate } from 'react-router-dom';
import Chart from '../../components/chart/Chart';
import ProjectCard from '../../components/projectCard/ProjectCard';
import NewProjectCard from '../../components/newProjectCard/NewProjectCard';
import RebarSheetsView from '../../components/rebarSheets/RebarSheetsView';
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { PENDING_INVITATION_KEY } from '../invitation/pendingInvitation';


// LIBRARIES
const product_types = {
    credit_card: "Tarjeta de crédito",
    mortgage: "Crédito ipotecario"
}


function DashboardCustomers(props) {

    //Hooks
    const navigate = useNavigate()

    const BACKEND_URL = import.meta.env.VITE_BACKEND_URL;


    // STATES
    const [loginData, setLoginData] = useState();
    const [products, setProducts] = useState();
    const [projects, setProjects] = useState([]);
    const [selectedProject, setSelectedProject] = useState(null);
    const [usdHistory, setUsdHistory] = useState([]);

    const [lastDifference, setLastDifference] = useState();
    const [previousEvents, setPreviousEvents] = useState();
    const [day, setDay] = useState();
    const [nextDay, setNextDay] = useState();

    //To show Components
    const [error, setError] = useState({
        isError: false
    })


    // GET /projects returns only the projects the logged-in customer is a member of
    const fetchToGetProjects = async () => {

        try {
            const request = await apiFetch('/projects', {
                method: 'GET'
            })

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar los proyectos. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible cargar los proyectos', serverResponse: response })
                } else {
                    setProjects(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetProjects error:', error)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    // The backend takes the customer from the session token, not from the URL
    const fetchToGetAccounts = async () => {

        try {
            const request = await apiFetch('/customers/me/accounts', {
                method: 'GET'
            })

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar las cuentas. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible cargar las cuentas', serverResponse: response })
                } else {
                    setProducts(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetAccounts error:', error)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const fetchToGetUsdHistory = async () => {

        try {
            const request = await fetch(`${BACKEND_URL}/users/usd-history?from=USD&to=EUR`, {
                method: 'GET'
            })

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar el historial del dólar. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible cargar el historial del dólar', serverResponse: response })
                } else {
                    setUsdHistory(response)
                    console.log('prices', response)
                }
            }
        } catch (error) {
            console.error('fetchToGetUsdHistory error:', error)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    // FUNCTIONS
    // Calculating the odds for a new value
    // Getting the how many times did that difference presented previously
    const getDifferences = (data) => {
        let day_index = 200
        let tolerance = 0.02;
        let last_difference = data[day_index - 1].percentageChange

        let day_behave = getTrend(data, day_index)
        console.log('day_behave', day_behave)

        let previous_events = {
            data: [],
            going_up: [],
            going_down: [],
        }

        let behave;
        if (data[day_index - 1]) {
            data.forEach((time, i) => {

                if (last_difference - tolerance < time.percentageChange && time.percentageChange <= last_difference + tolerance) {
                    // getting the behave for data that coincide
                    behave = getTrend(data, i);
                    time.behave = behave;
                    console.log(`behave ${i} `, behave)
                    if (data[i + 1]) {
                        time.movement = data[i + 1].percentageChange;

                        previous_events.data.push(time);
                        if (data[i + 1].percentageChange > 0)
                            previous_events.going_up.push(time)

                        if (data[i + 1].percentageChange <= 0)
                            previous_events.going_down.push(time)
                    }
                    if (i == day_index - 1) {
                        setDay(time);
                        if (data[i + 2]) {
                            data[i + 1].movement = data[i + 2].percentageChange
                            setNextDay(data[i + 1])
                        }
                    }
                }

            });

            setLastDifference(last_difference)
            setPreviousEvents(previous_events)
        } else {
            console.warn('No Data that day');

        }
    }


    const getTrend = (data, index, amount = 3) => {
        // console.log("data[index - 1]", data[index - 1])
        // Getting the trend of the point
        let trend = {
            percentages: [],
            behave: [],
            average: 0
        };
        let sum = 0;
        for (let i = 1; i <= amount; i++) {
            if (data[index - 1 - i]) {
                trend.percentages.push(data[index - 1 - i].percentageChange)
                sum = sum + data[index - 1 - i].percentageChange;
                if (data[index - 1 - i].percentageChange > 0) {
                    trend.behave.push(1)
                } else {
                    trend.behave.push(-1)
                }
            }

            // calculating average
            if (i == amount) {
                trend.average = Math.round(sum * 1000) / 1000
            }
        }

        return trend

    }



    // const getDifferences = (data) => {
    //     let day_index = 300
    //     let tolerance = 0.01;
    //     let last_difference = data[day_index - 1].percentageChange

    //     let previous_events = {
    //         data: [],
    //         going_up: [],
    //         going_down: [],
    //     }

    //     if (data[day_index - 1]) {
    //         data.forEach((time, i) => {

    //             if (last_difference - tolerance < time.percentageChange && time.percentageChange <= last_difference + tolerance) {
    //                 if (data[i + 1]) {
    //                     time.movement = data[i + 1].percentageChange;

    //                     previous_events.data.push(time);
    //                     if (data[i + 1].percentageChange > 0)
    //                         previous_events.going_up.push(time)

    //                     if (data[i + 1].percentageChange <= 0)
    //                         previous_events.going_down.push(time)
    //                 }
    //                 if (i == day_index - 1) {
    //                     setDay(time);
    //                     if (data[i + 2]) {
    //                         data[i + 1].movement = data[i + 2].percentageChange
    //                         setNextDay(data[i + 1])
    //                     }
    //                 }
    //             }

    //         });

    //         setLastDifference(last_difference)
    //         setPreviousEvents(previous_events)
    //     } else {
    //         console.warn('No Data that day');

    //     }
    // }





    // EFFECTS
    // Came from an invitation email and had to register or log in first:
    // go back to the invitation to accept it
    useEffect(() => {
        const pendingInvitation = localStorage.getItem(PENDING_INVITATION_KEY);
        if (pendingInvitation) {
            localStorage.removeItem(PENDING_INVITATION_KEY); // only once
            navigate(`/invitacion/${pendingInvitation}`);
        }
    }, []);

    useEffect(() => {
        fetchToGetProjects()
    }, []);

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

    useEffect(() => {
        console.log('products', products)
    }, [products]);

    useEffect(() => {
        console.log("loginData", loginData)
    }, [loginData]);

    useEffect(() => {
        console.log("previousEvents", previousEvents)
    }, [previousEvents]);


    return (
        loginData && <>
            <div className="navbar">
                CLIENTE: {loginData.email}
                <div className="buttons_container">
                    <div className="button"
                        onClick={() => fetchToGetAccounts()}
                    >
                        ver cuentas
                    </div>

                    <div className="button"
                    >
                        ver productos
                    </div>

                    <div className="button"
                        onClick={() => fetchToGetUsdHistory()}
                    >
                        Ver Dolar
                    </div>

                    <div className="button"
                        onClick={() => getDifferences(usdHistory)}
                    >
                        Ver Diferencias
                    </div>
                </div>
            </div>

            <div className="content">
                DASHBOARD CONTENT

                {error.isError && <p className="message error">{error.message}</p>}

                {/* {usdHistory.length > 0 && (<>
                    <div className="usd_history">
                        <h4>Historial USD/COP</h4>
                        <ul>
                            {usdHistory.slice(-5).map((entry) => (
                                <li key={entry.date}>
                                    {entry.date}: COP {entry.price.toLocaleString("es-CO")}
                                </li>
                            ))}
                        </ul>
                    </div>
                </>)} */}

                {previousEvents && <div className="usd_history">
                    <h4>day: {day.date}: COP {day.price.toLocaleString("es-CO")}: {day.movement},      {day.behave.average}</h4>
                    <h4>Next day: {nextDay.date}: COP {nextDay.price.toLocaleString("es-CO")}: {nextDay.movement} </h4>

                    <h4>Previous events</h4>
                    <ul>
                        {previousEvents.data.map((value, i) => (
                            <li key={value.date}>
                                {i} -- {value.date}: COP {value.price.toLocaleString("es-CO")}: {value.movement}, {value.behave.average}
                            </li>
                        ))}
                    </ul>

                    <h4>Going up</h4>
                    <ul>
                        {previousEvents.going_up.map((value, i) => (
                            <li key={value.date}>
                                {i} -- {value.date}: COP {value.price.toLocaleString("es-CO")}: {value.movement}, {value.behave.average}
                            </li>
                        ))}
                    </ul>

                    <h4>Going down</h4>
                    <ul>
                        {previousEvents.going_down.map((value, i) => (
                            <li key={value.date}>
                                {i} -- {value.date}: COP {value.price.toLocaleString("es-CO")}: {value.movement}, {value.behave.average}
                            </li>
                        ))}
                    </ul>

                </div>}

                {selectedProject ? (
                    <RebarSheetsView
                        project={selectedProject}
                        onBack={() => setSelectedProject(null)}
                        onProjectChange={(project) => {
                            setSelectedProject(project);
                            setProjects((prev) => prev.map((p) => (p.id === project.id ? { ...p, ...project } : p)));
                        }}
                        onLeft={() => {
                            setProjects((prev) => prev.filter((p) => p.id !== selectedProject.id));
                            setSelectedProject(null);
                        }}
                    />
                ) : (
                <div className="products_container">
                    <NewProjectCard
                        onCreated={(project) => setProjects((prev) => [project, ...prev])}
                    />


                    {projects.map((project) => (
                        <ProjectCard
                            key={project.id}
                            name={project.name}
                            createdAt={project.created_at}
                            onClick={() => setSelectedProject(project)}
                        />
                    ))}

                    {products && (
                        products.map((product, i) => (
                            console.log({ product }),
                            <div className="product_card" key={i}>
                                <h3>{product.name}</h3>
                                <h5>{product_types[product.type]}</h5>
                                <p>Tasa de interés: {(product.interest_rate * 100).toFixed(1)}%</p>
                            </div>
                        ))
                    )}
                </div>
                )}

                {/* {usdHistory && <Chart data={usdHistory} attribute={"price"} />}
                {usdHistory && <Chart data={usdHistory} attribute={"percentageChange"} />} */}
            </div>
        </>

    )
}

const mapStateToProps = (state) => ({
    state
})

const mapDispatchToProps = {}

export default connect(mapStateToProps, mapDispatchToProps)(DashboardCustomers)
