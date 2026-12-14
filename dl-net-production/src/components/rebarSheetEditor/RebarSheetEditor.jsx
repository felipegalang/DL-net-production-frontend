import React, { useMemo, useState } from 'react'
import logo from '../../assets/images/DLNet logo.png';
import { apiFetch, CONNECTION_ERROR } from '../../api';
import FigureIcon from './FigureIcon';
import Field from './Field';
import HelpTip from './HelpTip';
import ParamField from './ParamField';
import { BARS, DEFAULT_BAR, FIGURES, FIGURES_BY_CODE, buildLine, initialValues, round2 } from './figures';
import './rebarSheetEditor.css';


// Rebar sheet fields asked before saving
const INFO_FIELDS = [
    { key: 'name', label: 'Nombre de la cartilla', required: true, help: 'Nombre con el que se identifica la cartilla en el proyecto. Ej. "Vigas piso 3".' },
    { key: 'delivery_date', label: 'Fecha de entrega', type: 'datetime-local', help: 'Fecha y hora en que se necesita el acero en la obra.' },
    { key: 'site', label: 'Obra', help: 'Nombre de la obra a la que va el pedido.' },
    { key: 'builder', label: 'Constructor', help: 'Empresa o persona constructora de la obra.' },
    { key: 'header_1', label: 'Cabecera 1', help: 'Texto libre para el encabezado de la cartilla. Ej. el elemento: "Columnas eje A".' },
    { key: 'header_2', label: 'Cabecera 2', help: 'Segundo texto libre del encabezado. Ej. el nivel o la zona: "Piso 3".' },
    { key: 'steel_mill', label: 'Siderúrgica', help: 'Empresa que fabrica o despacha el acero.' },
    { key: 'requested_by', label: 'Pedida por (email)', type: 'email', help: 'Email de quien hace el pedido. Por defecto, el tuyo.' }
];

const QUANTITY_HELP = 'Número de piezas iguales de esta línea (n).';
const DIAMETER_HELP = 'Número de la barra en octavos de pulgada (#3 = 3/8"). Define el peso por metro y el largo de los ganchos por defecto.';
const NOTES_HELP = 'Texto libre que se guarda con la línea. Ej. "Para columnas C1 a C4".';

const formatDimension = (d) => `${d.label}= ${d.value} ${d.unit}`;


// Panel to create a rebar sheet: pick a figure, fill its dimensions
// (DL-NET definition line conventions) and add it as a line.
function RebarSheetEditor(props) {

    //From props
    const projectId = props.projectId   // project the rebar sheet belongs to
    // props.onSaved(rebarSheet)         receives the created rebar sheet
    // props.onCancel()                  closes the panel without saving

    const login = JSON.parse(localStorage.getItem('login') ?? 'null')

    // Rebar sheet data: { name, delivery_date, site, ... }
    const [info, setInfo] = useState(() => Object.fromEntries(
        INFO_FIELDS.map((f) => [f.key, f.key === 'requested_by' ? (login?.email ?? '') : ''])
    ))

    // Line being edited
    const [figureCode, setFigureCode] = useState(FIGURES[0].code)
    const [quantity, setQuantity] = useState('1')
    const [diameter, setDiameter] = useState(DEFAULT_BAR)
    const [values, setValues] = useState(() => initialValues(FIGURES[0]))
    const [notes, setNotes] = useState('')

    // Lines already added
    const [lines, setLines] = useState([])

    //To show Components
    const [showErrors, setShowErrors] = useState(false)   // line validation errors
    const [isSaving, setIsSaving] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const figure = FIGURES_BY_CODE[figureCode]

    // Recomputed on every change: shows the definition line, length and weight live
    const result = useMemo(
        () => buildLine(figure, { quantity, diameter, values, notes }),
        [figure, quantity, diameter, values, notes]
    )
    const errors = showErrors ? result.errors : {}

    const totalWeight = round2(lines.reduce((sum, line) => sum + (line.weight ?? 0), 0))


    const fetchToCreateRebarSheet = async () => {

        if (!info.name.trim()) {
            setError({ isError: true, message: 'Escribe el nombre de la cartilla' })
            return
        }
        if (lines.length === 0) {
            setError({ isError: true, message: 'Agrega al menos una línea' })
            return
        }

        setIsSaving(true)
        setError({ isError: false })

        const formData = {
            "name": info.name.trim(),
            "reinforcements": { lines: lines.map((line, i) => ({ id: String(i + 1), ...line })) }
        }
        INFO_FIELDS.forEach((field) => {
            const value = info[field.key].trim()
            if (field.key !== 'name' && value) {
                formData[field.key] = field.key === 'delivery_date' ? new Date(value).toISOString() : value
            }
        })

        try {
            const request = await apiFetch(`/projects/${projectId}/rebar-sheets`, {
                method: 'POST',
                body: formData
            })

            setIsSaving(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible guardar la cartilla. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible guardar la cartilla', serverResponse: response })
                } else {
                    props.onSaved(response)
                }
            }
        } catch (error) {
            console.error('fetchToCreateRebarSheet error:', error)
            setIsSaving(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions
    const selectFigure = (code) => {
        setFigureCode(code)
        setValues(initialValues(FIGURES_BY_CODE[code]))
        setShowErrors(false)
    }

    const setValue = (key, value) => setValues((prev) => ({ ...prev, [key]: value }))

    const addLine = (e) => {
        e.preventDefault()
        if (!result.line) {
            setShowErrors(true)
            return
        }
        setLines([...lines, result.line])
        setValues(initialValues(figure))
        setQuantity('1')
        setNotes('')
        setShowErrors(false)
        setError({ isError: false })
    }

    const removeLine = (index) => setLines(lines.filter((_, i) => i !== index))


    return (
        <div className="rebarsheet_editor">
            <img src={logo} alt="DL-NET" className="editor_logo" />

            <div className="editor_info">
                {INFO_FIELDS.map((field) => (
                    <label key={field.key} className="info_field">
                        <span>
                            {field.label}{field.required && ' *'}
                            <HelpTip text={field.help} />
                        </span>
                        <input
                            type={field.type ?? 'text'}
                            value={info[field.key]}
                            maxLength={255}
                            onChange={(e) => setInfo((prev) => ({ ...prev, [field.key]: e.target.value }))}
                        />
                    </label>
                ))}
            </div>

            <div className="editor_body">
                <div className="palette" aria-label="Figuras">
                    {FIGURES.map((fig) => (
                        <button
                            type="button"
                            key={fig.code}
                            className={`palette_item ${fig.code === figureCode ? 'selected' : ''}`}
                            onClick={() => selectFigure(fig.code)}
                            title={fig.name}
                            aria-pressed={fig.code === figureCode}
                        >
                            <FigureIcon code={fig.code} size={48} />
                            <span className="code">{fig.code}</span>
                            <span className="name">{fig.name}</span>
                        </button>
                    ))}
                </div>

                <div className="editor_main">
                    <form className="figure_card" onSubmit={addLine} noValidate>
                        <div className="figure_preview">
                            <FigureIcon code={figure.code} size={130} labeled />
                            <span className="figure_name">{figure.code}: {figure.name}</span>
                        </div>

                        <div className="figure_fields">
                            <Field label="Cantidad (n) *" help={QUANTITY_HELP} error={errors.quantity}>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    value={quantity}
                                    onChange={(e) => setQuantity(e.target.value)}
                                />
                            </Field>

                            {!figure.noDiameter && (
                                <Field label="Diámetro *" help={DIAMETER_HELP} error={errors.diameter}>
                                    <select value={diameter} onChange={(e) => setDiameter(e.target.value)}>
                                        {BARS.map((bar) => (
                                            <option key={bar.code} value={bar.code}>{bar.code} ({bar.inch})</option>
                                        ))}
                                    </select>
                                </Field>
                            )}

                            {figure.params.map((param) => (
                                <ParamField
                                    key={param.key}
                                    param={param}
                                    value={values[param.key]}
                                    error={errors[param.key]}
                                    onChange={(value) => setValue(param.key, value)}
                                />
                            ))}

                            <Field label="Notas" help={NOTES_HELP} wide>
                                <input
                                    type="text"
                                    value={notes}
                                    maxLength={255}
                                    onChange={(e) => setNotes(e.target.value)}
                                />
                            </Field>
                        </div>

                        <div className="figure_footer">
                            <div
                                className={`description ${result.line ? '' : 'placeholder'}`}
                                title="Línea de definición DL-NET"
                            >
                                {result.line ? result.line.description : figure.syntax}
                            </div>

                            {result.line && (
                                <span className="computed">
                                    {result.line.length !== null && `${result.line.length} m · `}
                                    {result.line.weight !== null ? `${result.line.weight} kg` : 'Peso según librería'}
                                </span>
                            )}

                            <button type="submit" className="add">Agregar línea</button>
                        </div>

                        {errors.form && <p className="form_error">{errors.form}</p>}
                        {figure.lengthNote && <p className="figure_note">{figure.lengthNote}</p>}
                    </form>

                    <div className="lines_card">
                        {lines.length === 0 ? (
                            <p className="empty">Elige una figura, completa sus medidas y pulsa "Agregar línea".</p>
                        ) : (
                            <table className="lines">
                                <thead>
                                    <tr>
                                        <th>Línea</th>
                                        <th>Cant.</th>
                                        <th>Diámetro<br />No.</th>
                                        <th>Dimensiones<br />[ m ]</th>
                                        <th>Longitud<br />[ m ]</th>
                                        <th>Peso<br />[ kg ]</th>
                                        <th>Figura</th>
                                        <th>Definición</th>
                                        <th aria-label="Acciones" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {lines.map((line, i) => (
                                        <tr key={i}>
                                            <td>{i + 1}</td>
                                            <td>{line.quantity}</td>
                                            <td>{line.diameter ?? '-'}</td>
                                            <td className="dimensions">
                                                {line.dimensions.map((d) => <div key={d.label}>{formatDimension(d)}</div>)}
                                            </td>
                                            <td>{line.length ?? '-'}</td>
                                            <td>{line.weight ?? '-'}</td>
                                            <td><FigureIcon code={line.figure} size={34} /></td>
                                            <td className="definition">{line.description}</td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="remove"
                                                    onClick={() => removeLine(i)}
                                                    aria-label={`Quitar línea ${i + 1}`}
                                                    title="Quitar línea"
                                                >
                                                    ✕
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr>
                                        <td colSpan={5}>Peso total</td>
                                        <td>{totalWeight}</td>
                                        <td colSpan={3} />
                                    </tr>
                                </tfoot>
                            </table>
                        )}
                    </div>
                </div>
            </div>

            {error.isError && <p className="save_error">{error.message}</p>}

            <div className="editor_actions">
                <button type="button" className="cancel" onClick={() => props.onCancel()} disabled={isSaving}>
                    Cancelar
                </button>
                <button type="button" className="save" onClick={() => fetchToCreateRebarSheet()} disabled={isSaving}>
                    {isSaving ? 'Guardando...' : 'Guardar cartilla'}
                </button>
            </div>
        </div>
    );
}

export default RebarSheetEditor
