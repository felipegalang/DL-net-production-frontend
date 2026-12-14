import React from 'react'
import { PERMISSIONS } from '../../permissions';
import { togglePermission } from './memberUtils';


// Checkboxes to choose the permissions of a new member or invitation
function PermissionChecks(props) {

    //From props
    const permissions = props.permissions       // checked permissions
    const canGrantAdmin = props.canGrantAdmin   // only an admin can check "Administrador"
    const idPrefix = props.idPrefix
    // props.onChange(permissions)

    const isAdmin = permissions.includes('admin')


    return (
        <div className="permission_checks">
            {PERMISSIONS.map((p) => {
                const implied = p.key !== 'admin' && isAdmin
                const id = `${idPrefix}_${p.key}`
                return (
                    <label key={p.key} htmlFor={id} title={implied ? 'Incluido en Administrador' : p.description}>
                        <input
                            id={id}
                            type="checkbox"
                            checked={implied || permissions.includes(p.key)}
                            disabled={implied || (p.key === 'admin' && !canGrantAdmin)}
                            onChange={() => props.onChange(togglePermission(permissions, p.key))}
                        />
                        {p.label}
                    </label>
                )
            })}
        </div>
    )
}

export default PermissionChecks
