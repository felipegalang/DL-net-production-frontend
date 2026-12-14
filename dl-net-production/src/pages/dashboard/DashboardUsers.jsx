import React, { useEffect, useState } from 'react'
import { connect } from 'react-redux'
import ProjectCard from '../../components/projectCard/ProjectCard';
import { CONNECTION_ERROR } from '../../api';


// LIBRARIES
const product_types = {
    credit_card: "Tarjeta de crédito",
    mortgage: "Crédito ipotecario"
}


function DashboardUsers(props) {

    const BACKEND_URL = import.meta.env.VITE_BACKEND_URL;

    // STATES
    const [loginData, setLoginData] = useState();
    const [products, setProducts] = useState();

    //To show Components
    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetProducts = async () => {

        setError({ isError: false })

        try {
            const request = await fetch(`${BACKEND_URL}/products`, {
                method: 'GET'
            })

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar los productos. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible cargar los productos.', serverResponse: response })
                } else {
                    setProducts(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetProducts error:', error)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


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

    useEffect(() => {
        console.log('products', products)
    }, [products]);


    return (
        <>
            <div className="navbar">
                DASHBOARD NAVBAR
                <div className="buttons_container">
                    <div className="button">
                        ver cuentas
                    </div>

                    <div className="button"
                        onClick={() => fetchToGetProducts()}
                    >
                        ver productos
                    </div>
                </div>
            </div>

            <div className="content">
                DASHBOARD CONTENT

                {error.isError && <p className="message error" role="alert">{error.message}</p>}

                <div className="products_container">
                    <ProjectCard />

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
            </div>
        </>
    )
}

const mapStateToProps = (state) => ({
    state
})

const mapDispatchToProps = {}

export default connect(mapStateToProps, mapDispatchToProps)(DashboardUsers)
