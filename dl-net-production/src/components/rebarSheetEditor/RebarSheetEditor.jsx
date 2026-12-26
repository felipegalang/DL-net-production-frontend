import React, { useState } from 'react'
import logo from '../../assets/images/DLNet logo.png';
import { apiFetch, CONNECTION_ERROR } from '../../api';
import FigureIcon from './FigureIcon';
import FigureLineForm from './FigureLineForm';
import HelpTip from './HelpTip';
import { round2 } from './figures';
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

const formatDimension = (d) => `${d.label}= ${d.value} ${d.unit}`;

// Saved date -> value of a datetime-local input, in local time ("2026-12-26T08:30")
const toLocalInput = (date) => {
    if (!date) return '';
    const d = new Date(date);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// Lines of a saved rebar sheet, each with its id (the key of its reception status)
const linesOfSheet = (sheet) => (Array.isArray(sheet?.reinforcements?.lines) ? sheet.reinforcements.lines : [])
    .map((line, i) => ({ ...line, id: String(line.id ?? i + 1) }));

// Server answer of a rejected edit -> message for the user
const editErrorMessage = (status, response) => {
    if (response?.code === 'assigned_to_elements') {
        return 'No se pueden cambiar las líneas: hay piezas de esta cartilla asignadas a elementos en el almacén. Devuélvelas al almacén primero.'
    }
    if (response?.code === 'received_line') {
        return `La línea ${response.line_id} tiene piezas recibidas: no se puede quitar, cambiar su figura o medidas, ni dejar menos piezas de las recibidas.`
    }
    if (status === 409 && /active order/i.test(response?.message ?? '')) {
        return 'La cartilla tiene un pedido activo con la siderúrgica y no se puede modificar.'
    }
    if (status === 409 && /Duplicate/i.test(response?.message ?? '')) {
        return 'Ya existe una cartilla con ese nombre.'
    }
    if (status === 409) {
        return 'Otra persona modificó esta cartilla mientras la editabas. Cancela y vuelve a abrir el editor para ver los cambios.'
    }
    if (status === 403) return 'No tienes permiso para editar esta cartilla.'
    return 'No fue posible guardar los cambios de la cartilla'
};


// Panel to create or edit a rebar sheet: pick a figure, fill its dimensions
// (DL-NET definition line conventions, FigureLineForm) and add it as a line.
// Editing ("sheet" given): the lines keep their id; a line with received
// pieces cannot be changed or removed, and no line can change while pieces of
// the sheet are assigned to elements (the backend checks the same).
function RebarSheetEditor(props) {

    //From props
    const projectId = props.projectId   // project the rebar sheet belongs to
    const sheet = props.sheet           // optional: full rebar sheet to edit (without it, creates one)
    // props.onSaved(rebarSheet)         receives the created or updated rebar sheet
    // props.onCancel()                  closes the panel without saving

    const isEditing = Boolean(sheet)
    const login = JSON.parse(localStorage.getItem('login') ?? 'null')
    const status = sheet?.reinforcements_status ?? {}
    const linesLocked = Boolean(sheet?.used_by_elements)   // pieces assigned to elements
    const receivedOf = (lineId) => Number(status[lineId]?.received ?? 0)

    // Rebar sheet data: { name, delivery_date, site, ... }
    const [info, setInfo] = useState(() => Object.fromEntries(INFO_FIELDS.map((f) => {
        if (isEditing) return [f.key, f.key === 'delivery_date' ? toLocalInput(sheet.delivery_date) : (sheet[f.key] ?? '')]
        return [f.key, f.key === 'requested_by' ? (login?.email ?? '') : '']
    })))

    // Lines: the saved ones when editing, plus the ones added
    const [originalLines] = useState(() => linesOfSheet(sheet))
    const [lines, setLines] = useState(originalLines)
    const [editingIndex, setEditingIndex] = useState(null)   // line loaded in the form

    //To show Components
    const [isSaving, setIsSaving] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const totalWeight = round2(lines.reduce((sum, line) => sum + (line.weight ?? 0), 0))
    const linesChanged = JSON.stringify(lines) !== JSON.stringify(originalLines)


    // Fields of the request: trimmed text, empty -> null when editing (clears it)
    const infoData = () => {
        const data = { "name": info.name.trim() }
        INFO_FIELDS.forEach((field) => {
            if (field.key === 'name') return
            const value = String(info[field.key] ?? '').trim()
            const sent = value && field.key === 'delivery_date' ? new Date(value).toISOString() : value
            if (sent) data[field.key] = sent
            else if (isEditing) data[field.key] = null
        })
        return data
    }

    const validate = () => {
        if (!info.name.trim()) return 'Escribe el nombre de la cartilla'
        if (lines.length === 0) return 'Agrega al menos una línea'
        if (editingIndex !== null) return 'Termina de editar la línea (Guardar línea o Cancelar) antes de guardar'
        return null
    }


    const fetchToCreateRebarSheet = async () => {

        const invalid = validate()
        if (invalid) {
            setError({ isError: true, message: invalid })
            return
        }

        setIsSaving(true)
        setError({ isError: false })

        const formData = {
            ...infoData(),
            "reinforcements": { lines: lines.map((line, i) => ({ ...line, id: String(i + 1) })) }
        }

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


    const fetchToUpdateRebarSheet = async () => {

        const invalid = validate()
        if (invalid) {
            setError({ isError: true, message: invalid })
            return
        }

        setIsSaving(true)
        setError({ isError: false })

        // The lines go only if they changed: the backend checks them (received pieces, elements)
        const formData = {
            ...infoData(),
            "version": sheet.version,
            ...(linesChanged ? { "reinforcements": { ...sheet.reinforcements, lines } } : {})
        }

        try {
            const request = await apiFetch(`/rebar-sheets/${sheet.id}`, {
                method: 'PUT',
                body: formData
            })

            setIsSaving(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema: no fue posible guardar los cambios. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: editErrorMessage(request.status, response), serverResponse: response })
                } else {
                    props.onSaved(response)
                }
            }
        } catch (error) {
            console.error('fetchToUpdateRebarSheet error:', error)
            setIsSaving(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    //Functions

    // New line id: after every id used by the sheet (lines and reception
    // status), so a removed line's id is not given to another piece
    const nextLineId = () => {
        const used = [...lines, ...originalLines].map((line) => line.id).concat(Object.keys(status))
            .map(Number).filter(Number.isFinite)
        return String(Math.max(0, ...used) + 1)
    }

    const saveLine = (line) => {
        if (editingIndex === null) {
            setLines([...lines, { id: nextLineId(), ...line }])
        } else {
            setLines(lines.map((l, i) => (i === editingIndex ? { id: l.id, ...line } : l)))
            setEditingIndex(null)
        }
        setError({ isError: false })
    }

    const removeLine = (index) => {
        setLines(lines.filter((_, i) => i !== index))
        if (editingIndex === index) setEditingIndex(null)
        else if (editingIndex !== null && index < editingIndex) setEditingIndex(editingIndex - 1)
    }

    const restoreLines = () => {
        setLines(originalLines)
        setEditingIndex(null)
    }


    const linesTable = (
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
                            {isEditing && <th>Recibidas</th>}
                            {!linesLocked && <th aria-label="Acciones" />}
                        </tr>
                    </thead>
                    <tbody>
                        {lines.map((line, i) => {
                            const received = isEditing ? receivedOf(line.id) : 0
                            const isNew = isEditing && !originalLines.some((l) => l.id === line.id)
                            return (
                                <tr key={line.id ?? i} className={editingIndex === i ? 'editing' : isNew ? 'new_line' : ''}>
                                    <td>{isEditing ? line.id : i + 1}</td>
                                    <td>{line.quantity}</td>
                                    <td>{line.diameter ?? '-'}</td>
                                    <td className="dimensions">
                                        {(line.dimensions ?? []).map((d) => <div key={d.label}>{formatDimension(d)}</div>)}
                                    </td>
                                    <td>{line.length ?? '-'}</td>
                                    <td>{line.weight ?? '-'}</td>
                                    <td><FigureIcon code={line.figure} size={34} /></td>
                                    <td className="definition">{line.description}</td>
                                    {isEditing && <td>{received}</td>}
                                    {!linesLocked && (
                                        <td className="line_actions">
                                            {received > 0 ? (
                                                <span
                                                    className="locked"
                                                    title={`Tiene ${received} piezas recibidas: no se puede cambiar ni quitar`}
                                                    aria-label="Línea con piezas recibidas"
                                                >
                                                    🔒
                                                </span>
                                            ) : (
                                                <>
                                                    <button
                                                        type="button"
                                                        className="edit_line"
                                                        onClick={() => setEditingIndex(i)}
                                                        disabled={editingIndex === i}
                                                        aria-label={`Editar línea ${isEditing ? line.id : i + 1}`}
                                                        title="Editar línea"
                                                    >
                                                        ✎
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="remove"
                                                        onClick={() => removeLine(i)}
                                                        aria-label={`Quitar línea ${isEditing ? line.id : i + 1}`}
                                                        title="Quitar línea"
                                                    >
                                                        ✕
                                                    </button>
                                                </>
                                            )}
                                        </td>
                                    )}
                                </tr>
                            )
                        })}
                    </tbody>
                    <tfoot>
                        <tr>
                            <td colSpan={5}>Peso total</td>
                            <td>{totalWeight}</td>
                            <td colSpan={2 + (isEditing ? 1 : 0) + (linesLocked ? 0 : 1)} />
                        </tr>
                    </tfoot>
                </table>
            )}

            {isEditing && linesChanged && (
                <button type="button" className="restore_lines" onClick={() => restoreLines()}>
                    Deshacer cambios en las líneas
                </button>
            )}
        </div>
    )


    return (
        <div className="rebarsheet_editor">
            <img src={logo} alt="DL-NET" className="editor_logo" />

            {isEditing && <h2 className="editor_title">Editar cartilla: {sheet.name}</h2>}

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

            {linesLocked ? (
                <div className="lines_locked">
                    <p className="locked_note">
                        Hay piezas de esta cartilla asignadas a elementos en el almacén: solo se pueden editar los datos
                        de la cartilla. Para cambiar las líneas, devuelve primero esas piezas al almacén.
                    </p>
                    {linesTable}
                </div>
            ) : (
                <FigureLineForm
                    key={editingIndex === null ? 'new' : `edit-${lines[editingIndex].id}`}
                    initialLine={editingIndex === null ? undefined : lines[editingIndex]}
                    submitText={editingIndex === null ? 'Agregar línea' : `Guardar línea ${isEditing ? lines[editingIndex].id : editingIndex + 1}`}
                    onCancel={editingIndex === null ? undefined : () => setEditingIndex(null)}
                    onAdd={saveLine}
                >
                    {linesTable}
                </FigureLineForm>
            )}

            {error.isError && <p className="save_error">{error.message}</p>}

            <div className="editor_actions">
                <button type="button" className="cancel" onClick={() => props.onCancel()} disabled={isSaving}>
                    Cancelar
                </button>
                <button
                    type="button"
                    className="save"
                    onClick={() => (isEditing ? fetchToUpdateRebarSheet() : fetchToCreateRebarSheet())}
                    disabled={isSaving}
                >
                    {isSaving ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Guardar cartilla'}
                </button>
            </div>
        </div>
    );
}

export default RebarSheetEditor
