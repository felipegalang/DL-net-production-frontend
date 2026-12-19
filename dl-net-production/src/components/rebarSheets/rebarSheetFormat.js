// Labels and formats shared by the rebar sheet components

export const APPROVAL_LABELS = {
    pending: { text: 'Sin aprobar', tone: 'bad' },
    approved: { text: 'Aprobado', tone: 'good' },
    rejected: { text: 'Rechazado', tone: 'bad' }
};

export const RECEPTION_LABELS = {
    ordered: { text: 'Pedido', tone: 'bad' },
    partially_received: { text: 'Recibido parcial', tone: 'warn' },
    received: { text: 'Recibido', tone: 'good' }
};

export const MOVEMENT_LABELS = {
    created: 'Creación',
    received: 'Recepción',
    reverted: 'Devolución',
    // Order to a steel mill
    sent: 'Envío a siderúrgica',
    accepted: 'Pedido aceptado',
    rejected: 'Pedido rechazado',
    in_production: 'En producción',
    ready: 'Lista para despacho',
    cancelled: 'Pedido cancelado',
    order_updated: 'Pedido modificado'
};

// "2026-12-20" -> "20/12/2026"
const formatDay = (day) => {
    const [year, month, date] = day.split('-');
    return `${Number(date)}/${Number(month)}/${year}`;
};

// Detail column of the movement history: line quantities (receptions) or the
// data of an order change (details) and its note (reasons)
export const formatMovementDetail = (movement) => {
    const details = movement.details ?? {};
    const parts = [formatItems(movement.items)];

    if (details.steel_mill_name) parts.push(details.steel_mill_name);
    if (details.requested_delivery_date) parts.push(`Fecha solicitada ${formatDay(details.requested_delivery_date)}`);
    if (details.plant_name) parts.push(`Planta ${details.plant_name}`);
    if (details.committed_delivery_date) parts.push(`Fecha comprometida ${formatDay(details.committed_delivery_date)}`);
    if ('assigned_to' in details) parts.push(`Responsable: ${details.assigned_to_name ?? 'nadie'}`);
    if (movement.note) parts.push(movement.type === 'rejected' || movement.type === 'cancelled' ? `Motivo: ${movement.note}` : movement.note);

    return parts.filter(Boolean).join(' · ');
};

// "13/3/2023"
export const formatDate = (date) => date ? new Date(date).toLocaleDateString('es-ES') : '-';

// "13:20:32"
export const formatTime = (date) => date ? new Date(date).toLocaleTimeString('es-ES') : '-';

// { "1": 6, "2": 4 } -> "Línea 1: 6 · Línea 2: 4"
export const formatItems = (items) => Object.entries(items ?? {})
    .map(([lineId, qty]) => `Línea ${lineId}: ${qty}`)
    .join(' · ');

// "" -> 0, "5" -> 5, anything else -> NaN
export const parseCount = (text) => (text.trim() === '' ? 0 : /^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN);
