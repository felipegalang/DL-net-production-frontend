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
    reverted: 'Devolución'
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
