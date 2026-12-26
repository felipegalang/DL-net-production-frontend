import React, { useMemo, useState } from 'react'
import FigureIcon from './FigureIcon';
import Field from './Field';
import ParamField from './ParamField';
import { BARS, DEFAULT_BAR, FIGURES, FIGURES_BY_CODE, buildLine, initialValues } from './figures';
import './rebarSheetEditor.css';


const QUANTITY_HELP = 'Número de piezas iguales de esta línea (n).';
const DIAMETER_HELP = 'Número de la barra en octavos de pulgada (#3 = 3/8"). Define el peso por metro y el largo de los ganchos por defecto.';
const NOTES_HELP = 'Texto libre que se guarda con la línea. Ej. "Para columnas C1 a C4".';


// Form values of a saved line: its params as typed (null -> empty)
const valuesOfLine = (figure, line) => Object.fromEntries(
    figure.params.map((param) => {
        const value = line.params?.[param.key]
        if (param.type === 'checkbox') return [param.key, Boolean(value)]
        if (param.type === 'select') return [param.key, value ?? param.options[0]?.value ?? '']
        return [param.key, value === null || value === undefined ? '' : String(value)]
    })
)


// Palette of figures and the form of one line of a rebar sheet: pick a
// figure, fill its dimensions (DL-NET definition line conventions) and add
// it. Used by the rebar sheet editor and by the cut plans (tab Máquinas).
// Must be inside an element with the class "rebarsheet_editor" (styles).
function FigureLineForm(props) {

    //From props
    const submitText = props.submitText ?? 'Agregar línea'
    const figureCodes = props.figureCodes  // optional: only these figures
    const initialLine = props.initialLine  // optional: saved line loaded to edit it (mount with a new key to load another)
    // props.onAdd(line)                    receives the line built by buildLine
    // props.onCancel()                     optional: shows "Cancelar" (e.g. to stop editing a line)
    // props.children                       shown under the form (e.g. the lines)

    const figures = figureCodes ? FIGURES.filter((fig) => figureCodes.includes(fig.code)) : FIGURES
    const initialFigure = FIGURES_BY_CODE[initialLine?.figure] ?? figures[0]

    // Line being edited
    const [figureCode, setFigureCode] = useState(initialFigure.code)
    const [quantity, setQuantity] = useState(initialLine ? String(initialLine.quantity) : '1')
    const [diameter, setDiameter] = useState(initialLine?.diameter ?? DEFAULT_BAR)
    const [values, setValues] = useState(() =>
        initialLine ? valuesOfLine(initialFigure, initialLine) : initialValues(initialFigure)
    )
    const [notes, setNotes] = useState(initialLine?.notes ?? '')

    //To show Components
    const [showErrors, setShowErrors] = useState(false)   // line validation errors


    const figure = FIGURES_BY_CODE[figureCode]

    // Recomputed on every change: shows the definition line, length and weight live
    const result = useMemo(
        () => buildLine(figure, { quantity, diameter, values, notes }),
        [figure, quantity, diameter, values, notes]
    )
    const errors = showErrors ? result.errors : {}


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
        props.onAdd(result.line)
        setValues(initialValues(figure))
        setQuantity('1')
        setNotes('')
        setShowErrors(false)
    }


    return (
        <div className="editor_body">
            <div className="palette" aria-label="Figuras">
                {figures.map((fig) => (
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

                        {props.onCancel && (
                            <button type="button" className="cancel_line" onClick={() => props.onCancel()}>Cancelar</button>
                        )}
                        <button type="submit" className="add">{submitText}</button>
                    </div>

                    {errors.form && <p className="form_error">{errors.form}</p>}
                    {figure.lengthNote && <p className="figure_note">{figure.lengthNote}</p>}
                </form>

                {props.children}
            </div>
        </div>
    )
}

export default FigureLineForm
