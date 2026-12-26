// Project permissions. Keep the keys in sync with the backend (src/auth.js)
// and with the CHECK of project_members.permissions (database/db.sql).
export const PERMISSIONS = [
    { key: 'admin', label: 'Administrador', description: 'Tiene todos los permisos' },
    { key: 'view_sheets', label: 'Ver cartillas', description: 'Ver las cartillas del proyecto y su historial' },
    { key: 'request_sheets', label: 'Pedir cartillas', description: 'Crear cartillas y confirmar recibos' },
    { key: 'manage_permissions', label: 'Modificar permisos', description: 'Cambiar los permisos de otros miembros' },
    { key: 'manage_users', label: 'Administrar usuarios', description: 'Agregar y quitar miembros del proyecto' },
    { key: 'revert_movements', label: 'Devolver movimientos', description: 'Devolver recepciones registradas y corregir instalaciones del almacén' },
    { key: 'manage_warehouse', label: 'Gestionar almacén', description: 'Crear elementos, asignarles refuerzos recibidos e instalarlos' }
];

// "admin" includes every permission
export const can = (permissions, permission) =>
    Array.isArray(permissions) && (permissions.includes('admin') || permissions.includes(permission));

// Spanish text for the errors of the members API
const MEMBER_ERRORS = {
    'The project must keep at least one administrator': 'El proyecto debe tener al menos un administrador.',
    'Only an administrator can change their own permissions': 'Solo un administrador puede cambiar sus propios permisos.',
    'Only an administrator can change the permissions of an administrator': 'Solo un administrador puede cambiar los permisos de otro administrador.',
    'Only an administrator can grant the administrator permission': 'Solo un administrador puede dar el permiso de administrador.',
    'Only an administrator can remove an administrator': 'Solo un administrador puede quitar a otro administrador.',
    'No registered customer with that email': 'No hay ningún usuario registrado con ese email.',
    'The customer is already a member of this project': 'Ese usuario ya es miembro del proyecto.',
    'Invitation not found': 'La invitación ya fue aceptada o cancelada.'
};

export const translateMemberError = (message) => {
    if (MEMBER_ERRORS[message]) return MEMBER_ERRORS[message];
    if (message?.startsWith('Missing permission')) return 'No tienes permiso para hacer este cambio.';
    return 'No fue posible guardar el cambio.';
};
