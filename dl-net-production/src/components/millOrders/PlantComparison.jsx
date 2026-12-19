import React from 'react'
import { formatKg, sortedDiameters } from './millOrderFormat';


// Weight of the order by diameter against the stock of each active plant of
// the mill. Red: the plant has less than the order needs.
function PlantComparison(props) {

    //From props
    const order = props.order       // GET /mill-orders/:id (weight_by_diameter, plants)

    const diameters = sortedDiameters(order.weight_by_diameter)
    const plants = order.plants.filter((plant) => plant.is_active || plant.id === order.plant_id)


    if (diameters.length === 0) {
        return <p className="message">Esta cartilla no tiene pesos por diámetro.</p>
    }

    return (
        <div className="order_compare_wrapper">
            <table className="order_compare">
                <thead>
                    <tr>
                        <th>Diámetro</th>
                        <th>Pedido [ kg ]</th>
                        {plants.map((plant) => (
                            <th key={plant.id} title={plant.covers ? '' : 'Esta planta no despacha a la ciudad de la obra'}>
                                {plant.name}
                                {plant.id === order.plant_id && ' ★'}
                                {!plant.covers && ' *'}
                                <br />Disponible [ kg ]
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {diameters.map(([diameter, kg]) => (
                        <tr key={diameter}>
                            <td>{diameter}</td>
                            <td>{formatKg(kg)}</td>
                            {plants.map((plant) => {
                                const available = plant.stock[diameter] ?? 0
                                return (
                                    <td key={plant.id} className={available >= kg ? 'ok' : 'missing'}>
                                        {formatKg(available)}
                                    </td>
                                )
                            })}
                        </tr>
                    ))}
                </tbody>
                <tfoot>
                    <tr>
                        <td>Total</td>
                        <td>{formatKg(order.total_weight_kg)}</td>
                        {plants.map((plant) => (
                            <td key={plant.id} className={plant.shortages.length === 0 ? 'ok' : 'missing'}>
                                {plant.shortages.length === 0 ? 'Completa' : `Faltan ${plant.shortages.length} diámetro(s)`}
                            </td>
                        ))}
                    </tr>
                </tfoot>
            </table>
            <p className="hint">
                {order.plant_id !== null && '★ Planta asignada. '}
                {plants.some((plant) => !plant.covers) && '* No despacha a la ciudad de la obra. '}
                La disponibilidad es la actual: no se descuenta al aceptar pedidos.
            </p>
        </div>
    )
}

export default PlantComparison
