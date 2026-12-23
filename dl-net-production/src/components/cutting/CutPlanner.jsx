import React, { useRef, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import CutSourcePicker from './CutSourcePicker';
import CutGroupEditor from './CutGroupEditor';
import CutResult from './CutResult';
import FigureLineForm from '../rebarSheetEditor/FigureLineForm';
import {
    DIAMETER_CODES, diameterLabel, lineLabel, loadDefaults, parseNumber, saveDefaults, STOCK_LENGTHS, stockPayload, translateCutError
} from './cutting';


// Calculator of the cuts of a machine. Per diameter: the bars available
// (length and quantity) and the pieces to cut (total length of each figure
// and quantity), loaded from an order, built with the figures of the library
// or written by hand. "Calcular" asks
// the backend for the optimized cutting patterns; "Guardar" keeps the plan.
function CutPlanner(props) {

    //From props
    const machine = props.machine
    // props.onSaved(plan)

    const defaults = useRef(loadDefaults(machine.id)).current
    const nextKey = useRef(1)
    const newKey = () => {
        nextKey.current += 1
        return nextKey.current
    }

    const [kerf, setKerf] = useState(defaults?.kerf ?? '0')
    const [groups, setGroups] = useState([])          // [{ diameter, stock: [...], pieces: [...] }]
    const [source, setSource] = useState(null)        // order the pieces come from: { id, name }
    const [result, setResult] = useState(null)
    const [name, setName] = useState('')
    const [notes, setNotes] = useState('')
    const [newDiameter, setNewDiameter] = useState('')

    //To show Components
    const [showFigures, setShowFigures] = useState(false)  // figure form open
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
            const request = await apiFetch(`/machines/${machine.id}/cut-plans/calculate`, {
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
                    saveDefaults(machine.id, kerf, groups)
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
            "notes": notes.trim() || null
        }

        try {
            const request = await apiFetch(`/machines/${machine.id}/cut-plans`, {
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
    // Rows left empty are ignored; the backend validates the rest
    const payload = () => ({
        "kerf_mm": parseNumber(kerf || 0),
        "groups": groups.map((g) => ({
            diameter: g.diameter,
            stock: stockPayload(g.stock),
            pieces: g.pieces
                .filter((p) => String(p.length_m).trim() || String(p.quantity).trim())
                .map((p) => ({
                    length_m: parseNumber(p.length_m),
                    quantity: parseNumber(p.quantity),
                    label: p.label || null,
                    line_id: p.line_id ?? null,
                    figure_code: p.figure_code ?? null
                }))
        }))
    })

    const defaultName = () => {
        const day = new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })
        return source ? `${source.name} · ${machine.name} · ${day}` : `${machine.name} · ${day}`
    }

    const changed = (newGroups) => {
        setGroups(newGroups)
        if (result) setIsStale(true)
    }

    // Bars of a new diameter: the ones used last time in this machine, or one row of 12 m
    const newStock = (diameter) => (defaults?.stock?.[diameter] ?? [{ length_m: '12', quantity: '' }])
        .map((s) => ({ ...s, key: newKey() }))

    const addDiameter = () => {
        if (!newDiameter) return
        changed([...groups, { diameter: newDiameter, stock: newStock(newDiameter), pieces: [{ key: newKey(), length_m: '', quantity: '', label: '' }] }]
            .sort((a, b) => DIAMETER_CODES.indexOf(a.diameter) - DIAMETER_CODES.indexOf(b.diameter)))
        setNewDiameter('')
    }

    // Pieces of an order: replace the pieces, keep the bars of the diameters already there
    const loadOrder = (order, lines) => {
        const hasPieces = groups.some((g) => g.pieces.some((p) => String(p.length_m).trim()))
        if (hasPieces && !window.confirm('¿Reemplazar las piezas actuales por las del pedido? Las barras disponibles se conservan.')) return

        const byDiameter = new Map()
        for (const line of lines) {
            const list = byDiameter.get(line.diameter) ?? []
            list.push({
                key: newKey(),
                length_m: String(line.length_m),
                quantity: String(line.quantity),
                label: lineLabel(line),
                line_id: line.id,
                figure_code: line.figure_code
            })
            byDiameter.set(line.diameter, list)
        }
        const newGroups = [...byDiameter.entries()]
            .map(([diameter, pieces]) => ({
                diameter,
                stock: groups.find((g) => g.diameter === diameter)?.stock ?? newStock(diameter),
                pieces
            }))
            .sort((a, b) => DIAMETER_CODES.indexOf(a.diameter) - DIAMETER_CODES.indexOf(b.diameter))

        setSource({ id: order.id, name: order.name })
        setName('')
        changed(newGroups)
    }

    // A figure of the library as a piece of its diameter (its length is the
    // total length of the figure). Mesh and figures without length are not cut.
    const addFigure = (line) => {
        if (!line.diameter || !(line.length > 0)) {
            setError({ isError: true, message: `La figura ${line.figure} no tiene diámetro y longitud: no se corta de barras.` })
            return
        }
        setError({ isError: false })
        const piece = {
            key: newKey(),
            length_m: String(line.length),
            quantity: String(line.quantity),
            label: line.description.slice(0, 60),
            figure_code: line.figure
        }
        const index = groups.findIndex((g) => g.diameter === line.diameter)
        if (index >= 0) {
            // The empty row of a new diameter is replaced
            const pieces = groups[index].pieces.filter((p) => String(p.length_m).trim() || String(p.quantity).trim())
            updateGroup(index, { ...groups[index], pieces: [...pieces, piece] })
        } else {
            changed([...groups, { diameter: line.diameter, stock: newStock(line.diameter), pieces: [piece] }]
                .sort((a, b) => DIAMETER_CODES.indexOf(a.diameter) - DIAMETER_CODES.indexOf(b.diameter)))
        }
    }

    const reset = () => {
        if (!window.confirm('¿Empezar un cálculo nuevo? Se borran las piezas y el resultado.')) return
        setGroups([])
        setSource(null)
        setResult(null)
        setIsStale(false)
        setName('')
        setNotes('')
        setError({ isError: false })
    }

    const updateGroup = (index, group) => changed(groups.map((g, i) => (i === index ? group : g)))
    const removeGroup = (index) => changed(groups.filter((_, i) => i !== index))

    const free = DIAMETER_CODES.filter((code) => !groups.some((g) => g.diameter === code))
    const busy = isCalculating || isSaving


    return (
        <div className="cut_planner">
            {/* Commercial lengths offered in the bar inputs of every diameter */}
            <datalist id="cut_stock_lengths">
                {STOCK_LENGTHS.map((length) => <option key={length} value={length} />)}
            </datalist>

            <section className="cut_section">
                <header className="cut_section_header">
                    <h4>1. Piezas a cortar</h4>
                    {(groups.length > 0 || result) && (
                        <button type="button" className="secondary_button" onClick={reset} disabled={busy}>Nuevo cálculo</button>
                    )}
                </header>

                <CutSourcePicker machine={machine} source={source} onLoad={loadOrder} onClear={() => setSource(null)} />

                <div className="cut_source_bar">
                    <span className="muted_text">Sin cartilla: dibuja las figuras con sus medidas y se calcula su longitud.</span>
                    <button type="button" className="secondary_button" onClick={() => setShowFigures(!showFigures)}>
                        {showFigures ? 'Cerrar figuras' : 'Agregar figura'}
                    </button>
                </div>

                {showFigures && (
                    <div className="rebarsheet_editor cut_figure_form">
                        <FigureLineForm onAdd={addFigure} submitText="Agregar pieza" />
                    </div>
                )}

                {groups.length === 0 && (
                    <p className="hint">
                        Carga las piezas de un pedido, agrega figuras o agrega un diámetro para escribirlas a mano. La longitud de cada
                        pieza es la longitud total de la figura (desarrollo).
                    </p>
                )}
            </section>

            {groups.length > 0 && (
                <section className="cut_section">
                    <header className="cut_section_header">
                        <h4>2. Barras disponibles y piezas por diámetro</h4>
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
                        El ancho de corte es el material que se pierde en cada corte (disco o cizalla). Escribe las longitudes comerciales de
                        las barras que tienes y cuántas hay de cada una.
                    </p>

                    {groups.map((group, index) => (
                        <CutGroupEditor
                            key={group.diameter}
                            group={group}
                            newKey={newKey}
                            onChange={(g) => updateGroup(index, g)}
                            onRemove={() => removeGroup(index)}
                        />
                    ))}
                </section>
            )}

            <div className="cut_add_diameter">
                <select value={newDiameter} onChange={(e) => setNewDiameter(e.target.value)} aria-label="Diámetro a agregar">
                    <option value="">Diámetro...</option>
                    {free.map((code) => <option key={code} value={code}>{diameterLabel(code)}</option>)}
                </select>
                <button type="button" className="secondary_button" onClick={addDiameter} disabled={!newDiameter}>
                    Agregar diámetro
                </button>

                {groups.length > 0 && (
                    <button type="button" className="cut_primary" onClick={() => fetchToCalculate()} disabled={busy}>
                        {isCalculating ? 'Calculando...' : result ? 'Volver a calcular' : 'Calcular cortes'}
                    </button>
                )}
            </div>

            {error.isError && <p className="members_error" role="alert">{error.message}</p>}

            {result && (
                <section className="cut_section">
                    <header className="cut_section_header">
                        <h4>3. Cortes optimizados</h4>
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
                            <p>Máquina {machine.name}{source ? ` · Pedido ${source.name}` : ''}</p>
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

export default CutPlanner
