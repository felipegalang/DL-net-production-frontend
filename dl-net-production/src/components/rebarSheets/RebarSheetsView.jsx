import React, { useEffect, useState } from 'react'
import RebarSheetRow from './RebarSheetRow';
import RebarSheetEditor from '../rebarSheetEditor/RebarSheetEditor';
import ProjectMembersPanel from '../projectMembers/ProjectMembersPanel';
import ProjectSettingsPanel from '../projectSettings/ProjectSettingsPanel';
import WarehousePanel from '../warehouse/WarehousePanel';
import { apiFetch, CONNECTION_ERROR } from '../../api';
import { can } from '../../permissions';
import './rebarSheets.css';


// Project dashboard: title and tabs
//   Cartillas  search and one expandable row per rebar sheet (+ create, edit, delete)
//   Almacén    states of the reinforcements and the elements (only with view_sheets)
//   Proyecto   data of the project (editable by an administrator)
//   Usuarios   members and permissions (only with manage_users or manage_permissions)
// What is shown depends on project.permissions (the logged-in user's permissions).
function RebarSheetsView(props) {

    //From props
    const project = props.project                   // selected project ({ id, name, permissions, ... })
    const permissions = project.permissions ?? []
    // props.onBack()                  back to the project list
    // props.onProjectChange(project)  the user's own permissions changed
    // props.onLeft()                  the user removed themselves from the project

    const canView = can(permissions, 'view_sheets')
    const canRequest = can(permissions, 'request_sheets')
    const canSeeMembers = can(permissions, 'manage_users') || can(permissions, 'manage_permissions')

    const [rebarSheets, setRebarSheets] = useState([])
    const [search, setSearch] = useState('')

    //To show Components
    const [tab, setTab] = useState('sheets')            // 'sheets' | 'warehouse' | 'project' | 'members'
    const [isCreating, setIsCreating] = useState(false)  // rebar sheet editor open (new one)
    const [editingSheet, setEditingSheet] = useState(null)   // full rebar sheet open in the editor
    const [openSheetId, setOpenSheetId] = useState(null)     // row expanded when coming back from the editor
    const [isLoading, setIsLoading] = useState(false)

    const [error, setError] = useState({
        isError: false
    })


    const fetchToGetRebarSheets = async () => {

        setIsLoading(true)
        setError({ isError: false })

        try {
            const request = await apiFetch(`/projects/${project.id}/rebar-sheets`, {
                method: 'GET'
            })

            setIsLoading(false)

            if (request.status === 500) {
                setError({ isError: true, message: 'El servidor tuvo un problema al cargar las cartillas. Intenta de nuevo.' })
            } else {
                const response = await request.json()
                if (request.status > 300) {
                    setError({ isError: true, message: 'No fue posible cargar las cartillas', serverResponse: response })
                } else {
                    setRebarSheets(response)
                }
            }
        } catch (error) {
            console.error('fetchToGetRebarSheets error:', error)
            setIsLoading(false)
            setError({ isError: true, message: CONNECTION_ERROR })
        }
    }


    useEffect(() => {
        if (canView) {
            fetchToGetRebarSheets()
        }
    }, [project.id, canView])

    // If the user loses a permission while on a tab or panel that needs it
    useEffect(() => {
        if (tab === 'members' && !canSeeMembers) setTab('sheets')
        if (tab === 'warehouse' && !canView) setTab('sheets')
        if (isCreating && !canRequest) setIsCreating(false)
        if (editingSheet && !canRequest) setEditingSheet(null)
    }, [tab, canSeeMembers, canView, isCreating, editingSheet, canRequest])

    // The editor (new or existing rebar sheet) replaces the list and the tabs
    const inEditor = isCreating || editingSheet !== null


    const filtered = rebarSheets.filter((sheet) =>
        sheet.name.toLowerCase().includes(search.trim().toLowerCase())
    )

    const showSheetsToolbar = tab === 'sheets' && !inEditor && canView
    const showList = canView && !isLoading && !error.isError


    return (
        <div className="rebarsheets_view">
            <div className="rebarsheets_header">
                <button type="button" className="back" onClick={() => props.onBack()}>
                    ← Proyectos
                </button>

                <h1 className="project_name">{project.name}</h1>

                {showSheetsToolbar && canRequest && (
                    <button type="button" className="new_sheet" onClick={() => setIsCreating(true)}>
                        + Nueva cartilla
                    </button>
                )}

                {!inEditor && (
                    <div className="project_tabs" role="tablist">
                        {[
                            { key: 'sheets', label: 'Cartillas' },
                            ...(canView ? [{ key: 'warehouse', label: 'Almacén' }] : []),
                            { key: 'project', label: 'Proyecto' },
                            ...(canSeeMembers ? [{ key: 'members', label: 'Usuarios' }] : [])
                        ].map((t) => (
                            <button
                                key={t.key}
                                type="button"
                                role="tab"
                                aria-selected={tab === t.key}
                                className={tab === t.key ? 'active' : ''}
                                onClick={() => setTab(t.key)}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>
                )}

                {showSheetsToolbar && <input
                    type="search"
                    className="search"
                    placeholder="Nombre de la cartilla"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />}
            </div>

            {tab === 'warehouse' && canView && <WarehousePanel project={project} />}

            {tab === 'project' && (
                <ProjectSettingsPanel
                    project={project}
                    canEdit={can(permissions, 'admin')}
                    onSaved={(newProject) => props.onProjectChange({ ...newProject, permissions })}
                />
            )}

            {tab === 'members' && canSeeMembers && (
                <ProjectMembersPanel
                    project={project}
                    onMyPermissionsChange={(newPermissions) => props.onProjectChange({ ...project, permissions: newPermissions })}
                    onLeft={() => props.onLeft()}
                />
            )}

            {tab === 'sheets' && isCreating && (
                <RebarSheetEditor
                    projectId={project.id}
                    onCancel={() => setIsCreating(false)}
                    onSaved={(sheet) => {
                        setRebarSheets([sheet, ...rebarSheets])
                        setIsCreating(false)
                    }}
                />
            )}

            {tab === 'sheets' && editingSheet && (
                <RebarSheetEditor
                    key={editingSheet.id}
                    projectId={project.id}
                    sheet={editingSheet}
                    onCancel={() => {
                        setOpenSheetId(editingSheet.id)
                        setEditingSheet(null)
                    }}
                    onSaved={(sheet) => {
                        setRebarSheets((prev) => prev.map((s) => (s.id === sheet.id ? { ...s, ...sheet } : s)))
                        setOpenSheetId(sheet.id)
                        setEditingSheet(null)
                    }}
                />
            )}

            {tab === 'sheets' && !inEditor && <div className="rebarsheets_list">
                {!canView && (
                    <p className="message">No tienes permiso para ver las cartillas de este proyecto.</p>
                )}

                {canView && isLoading && <p className="message">Cargando cartillas...</p>}

                {canView && !isLoading && error.isError && <p className="message error">{error.message}</p>}

                {showList && rebarSheets.length === 0 && (
                    <p className="message">Este proyecto todavía no tiene cartillas</p>
                )}

                {showList && rebarSheets.length > 0 && filtered.length === 0 && (
                    <p className="message">Ninguna cartilla coincide con "{search}"</p>
                )}

                {canView && filtered.map((sheet) => (
                    <RebarSheetRow
                        key={sheet.id}
                        sheet={sheet}
                        permissions={permissions}
                        project={project}
                        onProjectChange={(newProject) => props.onProjectChange({ ...newProject, permissions })}
                        initiallyOpen={sheet.id === openSheetId}
                        onUpdated={(updated) => setRebarSheets((prev) =>
                            prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s))
                        )}
                        onEdit={(fullSheet) => {
                            setOpenSheetId(null)
                            setEditingSheet(fullSheet)
                        }}
                        onDeleted={(id) => setRebarSheets((prev) => prev.filter((s) => s.id !== id))}
                    />
                ))}
            </div>}
        </div>
    )
}

export default RebarSheetsView
