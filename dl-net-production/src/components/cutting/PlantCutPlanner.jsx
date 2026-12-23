import React, { useRef, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import FigureLineForm from '../rebarSheetEditor/FigureLineForm';
import CutSheetImport from './CutSheetImport';
import CutSheetLines from './CutSheetLines';
import CutStockTable from './CutStockTable';
import CutResult from './CutResult';
import {
    builtLine, defaultMachine, DIAMETER_CODES, diameterLabel, formatNumber, isBarLine, lineLabel, loadDefaults,
    parseNumber, saveDefaults, STOCK_LENGTHS, stockMetres, stockPayload, translateCutError
} from './cutting';


// Cuts of all the machines of a plant at once, for an order. The rebar
// sheet is imported from an order (sent or accepted) or created here with the
// figures of the library; each line goes to the machine that makes it. The
// pieces of every machine share the bars of each diameter, so what is left
// of a bar of one machine is cut as pieces of another: the result says which
// machine cuts each bar and which fragments it hands over to the others.
function PlantCutPlanner(props) {

    //From props
    const plant = props.plant           // { id, name, machines: [...] }
    // props.onSaved(plan)

    const machines = plant.machines.filter((m) => m.is_active)
    const defaultsKey = `plant_${plant.id}`
    const defaults = useRef(loadDefaults(defaultsKey)).current
    const nextKey = useRef(1)
    const newKey = () => {
        nextKey.current += 1
        return nextKey.current
    }

    const [lines, setLines] = useState([])            // rebar sheet of the plan
    const [source, setSource] = useState(null)        // order the sheet comes from: { id, name }
    const [stock, setStock] = useState({})            // { [diameter]: [{ key, length_m, quantity }] }
    const [kerf, setKerf] = useState(defaults?.kerf ?? '0')
    const [result, setResult] = useState(null)
    const [name, setName] = useState('')
    const [notes, setNotes] = useState('')

    //To show Components
    const [panel, setPanel] = useState(null)          // 'import' | 'figures' | null
    const [isStale, setIsStale] = useState(false)     // the data changed after calculating
    const [isCalculating, setIsCalculating] = useState(false)
    const [isSaving, setIsSaving] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToCalculate = async () => {

        setIsCalculating(true)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/plants/${plant.id}/cut-plans/calculate`, {
                method: 'POST',
                body: payload()
            })

            setIsCalculating(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al calcular los cortes. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateCutError(response.message), serverResponse: response })
                } else {
                    setResult(response)
                    setIsStale(false)
                    saveDefaults(defaultsKey, kerf, diameters.map((diameter) => ({ diameter, stock: stock[diameter] ?? [] })))
                    if (!name) setName(defaultName())
                }
            }
        } catch (error) {
            console.error('fetchToCalculate error:', error)
            setIsCalculating(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    const fetchToSave = async () => {

        setIsSaving(true)
        setError({ isError: false })

        const formData = {
            ...payload(),
            "name": name.trim(),
            "rebar_sheet_id": source?.id ?? null,
            "notes": notes.trim() || null,
            "lines": lines.map((line) => ({
                id: line.id,
                figure_code: line.figure_code,
                diameter: line.diameter,
                length_m: line.length_m,
                quantity: parseNumber(line.quantity),
                weight_kg: lineWeight(line),
                description: line.description,
                notes: line.notes,
                machine_id: line.machine_id
            }))
        }

        try {
            const request = await apiFetch(`/plants/${plant.id}/cut-plans`, {
                method: 'POST',
                body: formData
            })

            setIsSaving(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al guardar el plan. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: translateCutError(response.message), serverResponse: response })
                } else {
                    props.onSaved(response)
                }
            }
        } catch (error) {
            console.error('fetchToSave error:', error)
            setIsSaving(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const barLines = lines.filter(isBarLine)
    const diameters = [...new Set(barLines.map((line) => line.diameter))]
        .sort((a, b) => DIAMETER_CODES.indexOf(a) - DIAMETER_CODES.indexOf(b))

    // Weight of the quantity being cut (the quantity of a line can be lowered)
    const lineWeight = (line) => {
        const quantity = parseNumber(line.quantity)
        if (!(line.quantity_base > 0) || !Number.isFinite(quantity)) return line.weight_kg
        return Math.round((line.weight_kg / line.quantity_base) * quantity * 100) / 100
    }

    // One group per diameter: its bars and the pieces of every line, with their machine
    const payload = () => ({
        "kerf_mm": parseNumber(kerf || 0),
        "groups": diameters.map((diameter) => ({
            diameter,
            stock: stockPayload(stock[diameter] ?? []),
            pieces: barLines
                .filter((line) => line.diameter === diameter)
                .map((line) => ({
                    length_m: Number(line.length_m),
                    quantity: parseNumber(line.quantity),
                    label: lineLabel(line),
                    line_id: line.id,
                    figure_code: line.figure_code,
                    machine_id: line.machine_id
                }))
        }))
    })

    const defaultName = () => {
        const day = new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })
        return `${source ? source.name : 'Cartilla'} · ${plant.name} · ${day}`
    }

    const changed = (newLines, newStock = stock) => {
        // Bars of a new diameter: the ones used last time in this plant, or one row of 12 m
        const filled = { ...newStock }
        for (const line of newLines.filter(isBarLine)) {
            if (!filled[line.diameter]) {
                const saved = defaults?.stock?.[line.diameter]
                filled[line.diameter] = (saved ?? [{ length_m: '12', quantity: '' }]).map((row) => ({ ...row, key: newKey() }))
            }
        }
        setLines(newLines)
        setStock(filled)
        if (result) setIsStale(true)
    }

    const setDiameterStock = (diameter, rows) => {
        setStock({ ...stock, [diameter]: rows })
        if (result) setIsStale(true)
    }

    // Lines of an order: they replace the sheet; each one to the machine where
    // it is reserved or that makes it
    const importOrder = (order, orderLines) => {
        if (lines.length > 0 && !window.confirm('¿Reemplazar la cartilla actual por la del pedido? Las barras disponibles se conservan.')) return
        changed(orderLines.map((line) => ({
            ...line,
            key: newKey(),
            quantity: String(line.quantity),
            quantity_base: line.quantity,
            machine_id: defaultMachine(machines, line, order.reservations)
        })))
        setSource({ id: order.id, name: order.name })
        setName('')
        setPanel(null)
    }

    // A line built with the figures of the library, numbered after the last one
    const addFigure = (built) => {
        const last = lines.reduce((max, line) => Math.max(max, parseInt(line.id, 10) || 0), 0)
        const line = builtLine(built, last + 1)
        changed([...lines, {
            ...line,
            key: newKey(),
            quantity: String(line.quantity),
            quantity_base: line.quantity,
            machine_id: isBarLine(line) ? defaultMachine(machines, line) : null
        }])
    }

    const reset = () => {
        if (!window.confirm('¿Empezar un plan nuevo? Se borran la cartilla y el resultado.')) return
        setLines([])
        setSource(null)
        setResult(null)
        setIsStale(false)
        setName('')
        setNotes('')
        setPanel(null)
        setError({ isError: false })
    }

    const busy = isCalculating || isSaving
    const sheetMachines = new Set(barLines.map((line) => line.machine_id))


    return (
        <div className="cut_planner">
            {/* Commercial lengths offered in the bar inputs of every diameter */}
            <datalist id="cut_stock_lengths">
                {STOCK_LENGTHS.map((length) => <option key={length} value={length} />)}
            </datalist>

            <p className="hint cut_intro">
                Plan de corte de todas las máquinas de {plant.name} a la vez: las piezas de cada máquina comparten las barras, y lo que
                sobra de una barra de una máquina sale como piezas de otra.
            </p>

            <section className="cut_section">
                <header className="cut_section_header">
                    <h4>1. Cartilla</h4>
                    {(lines.length > 0 || result) && (
                        <button type="button" className="secondary_button" onClick={reset} disabled={busy}>Nuevo plan</button>
                    )}
                </header>

                <div className="cut_source_bar">
                    {source ? (
                        <span>Cartilla del pedido <strong>{source.name}</strong></span>
                    ) : (
                        <span className="muted_text">{lines.length > 0 ? 'Cartilla creada en el plan' : 'Sin cartilla'}</span>
                    )}
                    <button type="button" className="secondary_button" onClick={() => setPanel(panel === 'import' ? null : 'import')}>
                        {panel === 'import' ? 'Cerrar' : 'Importar de un pedido'}
                    </button>
                    <button type="button" className="secondary_button" onClick={() => setPanel(panel === 'figures' ? null : 'figures')}>
                        {panel === 'figures' ? 'Cerrar figuras' : 'Agregar figuras'}
                    </button>
                    {source && (
                        <button type="button" className="link_button" onClick={() => setSource(null)} title="El plan se guarda sin pedido; las líneas se conservan">
                            Desvincular pedido
                        </button>
                    )}
                </div>

                {panel === 'import' && (
                    <CutSheetImport plant={plant} machines={plant.machines} onImport={importOrder} onClose={() => setPanel(null)} />
                )}

                {panel === 'figures' && (
                    <div className="rebarsheet_editor cut_figure_form">
                        <FigureLineForm onAdd={addFigure} />
                    </div>
                )}

                {lines.length === 0 ? (
                    <p className="hint">
                        Importa la cartilla de un pedido o créala aquí con las figuras: cada figura calcula su longitud total con sus
                        medidas. Cada línea se asigna a la máquina que la opera; puedes cambiarla.
                    </p>
                ) : (
                    <CutSheetLines lines={lines} machines={machines} onChange={(newLines) => changed(newLines)} />
                )}
            </section>

            {diameters.length > 0 && (
                <section className="cut_section">
                    <header className="cut_section_header">
                        <h4>2. Barras disponibles por diámetro</h4>
                        <label className="kerf_input">
                            Ancho de corte
                            <input
                                type="text"
                                inputMode="decimal"
                                value={kerf}
                                onChange={(e) => { setKerf(e.target.value); if (result) setIsStale(true) }}
                                aria-label="Ancho de corte en milímetros"
                            />
                            mm
                        </label>
                    </header>
                    <p className="hint">
                        Las barras de cada diámetro las comparten todas las máquinas. Escribe las longitudes comerciales que tienes y cuántas
                        hay de cada una.
                    </p>

                    <div className="cut_stock_grid">
                        {diameters.map((diameter) => {
                            const piecesM = barLines
                                .filter((line) => line.diameter === diameter)
                                .reduce((sum, line) => sum + Number(line.length_m) * (parseNumber(line.quantity) || 0), 0)
                            const stockM = stockMetres(stock[diameter] ?? [])
                            const short = stockM > 0 && piecesM > stockM
                            return (
                                <div key={diameter} className="cut_group">
                                    <header>
                                        <h5>{diameterLabel(diameter)}</h5>
                                        <span className={`cut_group_totals ${short ? 'short' : ''}`}>
                                            {formatNumber(piecesM)} m a cortar · {formatNumber(stockM)} m en barras{short && ' · no alcanzan'}
                                        </span>
                                    </header>
                                    <div className="cut_group_body single">
                                        <CutStockTable
                                            stock={stock[diameter] ?? []}
                                            newKey={newKey}
                                            onChange={(rows) => setDiameterStock(diameter, rows)}
                                        />
                                    </div>
                                </div>
                            )
                        })}
                    </div>

                    <div className="cut_add_diameter">
                        {sheetMachines.size < 2 && (
                            <span className="muted_text">
                                Las piezas son de una sola máquina: el plan no comparte sobrantes entre máquinas.
                            </span>
                        )}
                        <button type="button" className="cut_primary" onClick={() => fetchToCalculate()} disabled={busy}>
                            {isCalculating ? 'Calculando...' : result ? 'Volver a calcular' : 'Calcular cortes de todas las máquinas'}
                        </button>
                    </div>
                </section>
            )}

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}

            {result && (
                <section className="cut_section">
                    <header className="cut_section_header">
                        <h4>3. Cortes optimizados por máquina</h4>
                        <button type="button" className="secondary_button" onClick={() => window.print()} disabled={isStale}>
                            Imprimir
                        </button>
                    </header>

                    {isStale && (
                        <p className="members_notice warning">Cambiaste los datos: vuelve a calcular para ver los cortes actualizados.</p>
                    )}

                    <div className={`cut_print ${isStale ? 'stale' : ''}`}>
                        <div className="print_only">
                            <h3>{name || defaultName()}</h3>
                            <p>{plant.name}{source ? ` · Pedido ${source.name}` : ''}</p>
                        </div>
                        <CutResult result={result} />
                    </div>

                    <div className="cut_save">
                        <label>
                            Nombre del plan
                            <input type="text" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
                        </label>
                        <label>
                            Notas
                            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" />
                        </label>
                        <button type="button" className="cut_primary" onClick={() => fetchToSave()} disabled={busy || isStale}>
                            {isSaving ? 'Guardando...' : 'Guardar plan de corte'}
                        </button>
                    </div>
                </section>
            )}
        </div>
    )
}

export default PlantCutPlanner
