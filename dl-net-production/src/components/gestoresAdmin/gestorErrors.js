// Spanish text for the errors of the gestores routes (/admin/users)
const GESTOR_ERRORS = {
    'Email already enabled': 'Ese correo ya está habilitado. Búscalo en la lista.',
    'Invalid email': 'El correo no es válido. Revísalo e intenta de nuevo.',
    'Cannot change your own account': 'No puedes deshabilitar ni cambiar tu propia cuenta. Pídeselo a otro administrador o a un super usuario.',
    'Only pending accounts can be deleted': 'Solo se pueden eliminar correos que aún no crearon su cuenta. Para quitarle el acceso a un gestor, deshabilítalo.',
    'User not found': 'Ese gestor ya no existe. Recarga la página.',
    'Superuser required': 'Solo un super usuario puede hacer este cambio (asignar otra siderúrgica o el rol de super usuario).',
    'Superuser or mill admin required': 'Solo un super usuario o el administrador de una siderúrgica pueden administrar gestores.',
    'Steel mill is required': 'Elige la siderúrgica del gestor (solo un super usuario puede quedar sin siderúrgica).',
    'Invalid mill role': 'Elige el rol del gestor en la siderúrgica.',
    'Steel mill not found': 'Esa siderúrgica ya no existe. Recarga la página.'
}

export const translateGestorError = (message) =>
    GESTOR_ERRORS[message] ?? 'No fue posible completar la acción. Intenta de nuevo.'

export const STATUS_LABELS = {
    invited: 'Pendiente de registro',
    active: 'Activo',
    disabled: 'Deshabilitado'
}
