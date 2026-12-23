import React from 'react'


// Bars available of one diameter: commercial length and quantity of each one.
// The lengths offer the datalist "cut_stock_lengths" of the page.
function CutStockTable(props) {

    //From props
    const stock = props.stock           // [{ key, length_m, quantity }] (text of the inputs)
    const newKey = props.newKey
    // props.onChange(stock)


    //Functions
    const setRow = (index, field, value) => props.onChange(stock.map((row, i) => (i === index ? { ...row, [field]: value } : row)))
    const addRow = () => props.onChange([...stock, { key: newKey(), length_m: '', quantity: '' }])
    const removeRow = (index) => props.onChange(stock.filter((_, i) => i !== index))


    return (
        <div className="cut_stock">
            <h6>Barras disponibles</h6>
            <table className="members_table cut_table">
                <thead>
                    <tr><th>Longitud (m)</th><th>Cantidad</th><th /></tr>
                </thead>
                <tbody>
                    {stock.map((row, i) => (
                        <tr key={row.key}>
                            <td>
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    list="cut_stock_lengths"
                                    value={row.length_m}
                                    onChange={(e) => setRow(i, 'length_m', e.target.value)}
                                    aria-label="Longitud de la barra en metros"
                                />
                            </td>
                            <td>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    value={row.quantity}
                                    onChange={(e) => setRow(i, 'quantity', e.target.value)}
                                    aria-label="Cantidad de barras"
                                    placeholder="0"
                                />
                            </td>
                            <td>
                                <button type="button" className="remove" onClick={() => removeRow(i)} aria-label="Quitar longitud">×</button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <button type="button" className="link_button" onClick={addRow}>
                + Otra longitud
            </button>
        </div>
    )
}

export default CutStockTable
