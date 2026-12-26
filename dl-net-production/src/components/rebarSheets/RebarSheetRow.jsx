import React, { useEffect, useState } from 'react'
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { can } from '../../permissions';
import { APPROVAL_LABELS, RECEPTION_LABELS, formatDate, kgNumber, kgText, sheetWeights } from './rebarSheetFormat';
import { millStatusLabel } from '../millOrders/millOrderFormat';
import RebarSheetDetail from './RebarSheetDetail';


// One rebar sheet: a summary row that expands to show the rebar sheet panel
// (loaded the first time it is opened).
function RebarSheetRow(props) {

    //From props
    const sheet = props.sheet               // rebar sheet without its JSON fields (list)
    const permissions = props.permissions   // permissions of the logged-in user in the project
    const project = props.project
    // props.onUpdated(sheet), props.onProjectChange(project)
    // props.onEdit(fullSheet)   opens the editor with the full rebar sheet
    // props.onDeleted(id)       the rebar sheet was deleted
    // props.initiallyOpen       starts expanded (e.g. back from the editor)

    const [detail, setDetail] = useState()  // full rebar sheet, with its JSON fields

    //To show Components
    const [isOpen, setIsOpen] = useState(Boolean(props.initiallyOpen))
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetRebarSheet = async () => {

        setIsLoading(true)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/rebar-sheets/${sheet.id}`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar la cartilla. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible cargar el detalle de la cartilla', serverResponse: response })
                } else {
                    setDetail(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetRebarSheet error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    // First time the row is opened: load the full rebar sheet
    useEffect(() => {
        if (isOpen && !detail) {
            fetchToGetRebarSheet()
        }
    }, [isOpen])


    const approval = APPROVAL_LABELS[sheet.approval_status] ?? { text: sheet.approval_status, tone: '' }
    const reception = RECEPTION_LABELS[sheet.reception_status] ?? { text: sheet.reception_status, tone: '' }
    const order = millStatusLabel(sheet.mill_status)
    const weights = sheetWeights(sheet)
    const fullyReceived = weights.total > 0 && weights.received >= weights.total - 0.005

    const summary = [
        { label: 'Estado de aprobado', value: approval.text, tone: approval.tone },
        { label: 'Estado de recibido', value: reception.text, tone: reception.tone },
        { label: 'Nombre de la cartilla', value: sheet.name },
        { label: 'Fecha de creación', value: formatDate(sheet.created_at) },
        { label: 'Fecha de entrega', value: formatDate(sheet.delivery_date) },
        { label: 'Pedida por', value: sheet.requested_by },
        { label: 'Cabecera 1', value: sheet.header_1 },
        { label: 'Cabecera 2', value: sheet.header_2 },
        { label: 'Siderúrgica', value: sheet.steel_mill_name ?? sheet.steel_mill },
        { label: 'Pedido', value: order.text, tone: order.tone },
        {
            label: 'Peso recibido / total',
            value: `${kgNumber(weights.received)} / ${kgText(weights.total)}`,
            tone: fullyReceived ? 'good' : weights.received > 0 ? 'warn' : ''
        }
    ]


    return (
        <div className={`rebarsheet_row ${isOpen ? 'open' : ''}`}>
            <button
                type="button"
                className="summary"
                onClick={() => setIsOpen(!isOpen)}
                aria-expanded={isOpen}
            >
                {summary.map((field) => (
                    <div className="field" key={field.label}>
                        <span className="label">{field.label}</span>
                        <span className={`value ${field.tone ?? ''}`}>{field.value || '-'}</span>
                    </div>
                ))}
            </button>

            {isOpen && (
                <div className="detail">
                    {isLoading && <p className="message">Cargando...</p>}
                    {error.isError && <p className="message error">{error.message}</p>}

                    {detail && (
                        <RebarSheetDetail
                            sheet={detail}
                            canReceive={can(permissions, 'request_sheets')}
                            canRevert={can(permissions, 'revert_movements')}
                            canEdit={can(permissions, 'request_sheets')}
                            canDelete={can(permissions, 'admin')}
                            onEdit={() => props.onEdit(detail)}
                            onDeleted={() => props.onDeleted(sheet.id)}
                            project={project}
                            canEditProject={can(permissions, 'admin')}
                            onProjectChange={(newProject) => props.onProjectChange(newProject)}
                            onChanged={(updated) => {
                                // Reception or return saved: show it (the history reloads with the new version)
                                setDetail(updated)
                                if (props.onUpdated) props.onUpdated(updated)
                            }}
                            onReload={() => fetchToGetRebarSheet()}
                        />
                    )}
                </div>
            )}
        </div>
    )
}

export default RebarSheetRow
