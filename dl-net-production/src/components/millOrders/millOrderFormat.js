// Labels, formats and error texts of the orders (rebar sheets sent to a steel mill).
// Shared by the customer side (rebarSheets/) and the mill side (millOrders/).


// Keep the keys in sync with the backend (millOrder.controllers.js -> MILL_STATUSES)
export const MILL_STATUS_LABELS = {
    sent: { text: 'Enviada', tone: 'warn', description: 'Esperando respuesta de la siderúrgica' },
    accepted: { text: 'Aceptada', tone: 'good', description: 'La siderúrgica aceptó el pedido' },
    rejected: { text: 'Rechazada', tone: 'bad', description: 'La siderúrgica rechazó el pedido' },
    in_production: { text: 'En producción', tone: 'good', description: 'El pedido se está produciendo' },
    ready: { text: 'Lista para despacho', tone: 'good', description: 'El pedido está listo para despachar' },
    cancelled: { text: 'Cancelada', tone: 'bad', description: 'El cliente canceló el pedido' }
}

export const millStatusLabel = (status) => MILL_STATUS_LABELS[status] ?? { text: status ?? 'Sin enviar', tone: '' }

// States in which the customer can send (or send again) the rebar sheet
export const CAN_SEND_STATUSES = [null, undefined, 'rejected', 'cancelled']

// States in which the customer can cancel the order
export const CAN_CANCEL_STATUSES = ['sent', 'accepted']

// Next state of an order in production, with the text of its button
export const NEXT_STATUS = {
    accepted: { status: 'in_production', action: 'Iniciar producción' },
    in_production: { status: 'ready', action: 'Marcar lista para despacho' }
}


// 1234.5 -> "1.234,5"
export const formatKg = (kg) => Number(kg ?? 0).toLocaleString('es-CO', { maximumFractionDigits: 2 })

// "2026-12-20" -> "20/12/2026" (without time zone conversions)
export const formatDay = (day) => {
    if (!day) return '-'
    const [year, month, date] = day.slice(0, 10).split('-')
    return `${Number(date)}/${Number(month)}/${year}`
}

// Today as "YYYY-MM-DD" (min of the date inputs)
export const todayISO = () => {
    const now = new Date()
    const pad = (n) => String(n).padStart(2, '0')
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

// Diameters of an order, in the order of the rebar library: [["#3", 35.84], ...]
export const sortedDiameters = (weights) => Object.entries(weights ?? {})
    .sort(([a], [b]) => Number(a.slice(1)) - Number(b.slice(1)))


// Mirrors the backend (auth.js -> canInMill 'orders'): accept, reject and advance orders
export const canHandleOrders = (me, millId) => {
    if (!me) return false
    if (me.is_superuser) return true
    return me.steel_mill_id === millId && ['mill_admin', 'production'].includes(me.mill_role)
}


// Spanish text for the errors of the order routes
const ORDER_ERRORS = {
    'Project city is required': 'Agrega la ciudad de la obra al proyecto para enviar la cartilla.',
    'Rebar sheet has no reinforcements': 'La cartilla no tiene refuerzos.',
    'Steel mill not available': 'La siderúrgica ya no está disponible. Recarga las opciones.',
    'Steel mill does not deliver to the project city': 'Esa siderúrgica no despacha a la ciudad de la obra.',
    'steel_mill_id is required': 'Elige una siderúrgica.',
    'requested_delivery_date must be a date (YYYY-MM-DD)': 'Elige la fecha de entrega.',
    'requested_delivery_date cannot be in the past': 'La fecha de entrega no puede ser anterior a hoy.',
    'committed_delivery_date must be a date (YYYY-MM-DD)': 'Elige la fecha comprometida.',
    'committed_delivery_date cannot be in the past': 'La fecha comprometida no puede ser anterior a hoy.',
    'plant_id is required': 'Elige la planta.',
    'Plant not available': 'La planta no existe o está inactiva.',
    'Invalid assignee': 'El responsable debe ser un gestor activo de la siderúrgica con rol Administrador o Producción.',
    'reason is required': 'Escribe el motivo del rechazo.',
    'No fields to update': 'No hay cambios para guardar.',
    'Order not found': 'El pedido no existe o ya no está en tu siderúrgica. Recarga la página.',
    'Order status does not allow this action': 'El estado del pedido cambió y ya no permite esta acción. Se recargaron los datos.',
    'Rebar sheet was modified by someone else. Reload and try again.': 'Otra persona cambió esta cartilla. Se recargaron los datos: revisa y vuelve a intentarlo.',
    'Rebar sheet has an active order and cannot be changed': 'La cartilla tiene un pedido activo y no se puede cambiar.',
    'Missing mill permission: orders': 'Tu rol no permite gestionar pedidos.',
    'Missing permission: request_sheets': 'No tienes permiso para pedir cartillas en este proyecto.',
    'Invalid status': 'Estado inválido.'
}

export const translateOrderError = (message) => ORDER_ERRORS[message] ?? 'No fue posible completar la acción. Intenta de nuevo.'

// Conflicts after which the data must be reloaded
export const isStaleError = (status) => status === 409
