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

// Order states in which the rebar sheet cannot be edited or deleted
export const ACTIVE_ORDER_STATUSES = ['sent', 'accepted', 'in_production', 'ready'];

export const MOVEMENT_LABELS = {
    created: 'Creación',
    updated: 'Edición',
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

// Names of the fields of an "updated" movement (details.fields)
const FIELD_LABELS = {
    name: 'nombre',
    approval_status: 'estado de aprobado',
    delivery_date: 'fecha de entrega',
    requested_by: 'pedida por',
    header_1: 'cabecera 1',
    header_2: 'cabecera 2',
    steel_mill: 'siderúrgica',
    site: 'obra',
    builder: 'constructor',
    delivered_by: 'entregado por',
    delivered_by_email: 'email de entrega',
    received_by: 'recibido por',
    received_by_email: 'email de recibo'
};

// details of an "updated" movement -> "Datos: nombre, obra · Líneas agregadas: 3 · Líneas quitadas: 2"
const formatEdit = (details) => {
    const parts = [];
    const list = (ids) => ids.join(', ');
    if (details.fields?.length) parts.push(`Datos: ${details.fields.map((f) => FIELD_LABELS[f] ?? f).join(', ')}`);
    if (details.lines_added?.length) parts.push(`Líneas agregadas: ${list(details.lines_added)}`);
    if (details.lines_changed?.length) parts.push(`Líneas modificadas: ${list(details.lines_changed)}`);
    if (details.lines_removed?.length) parts.push(`Líneas quitadas: ${list(details.lines_removed)}`);
    return parts.join(' · ');
};

// "2026-12-20" -> "20/12/2026"
const formatDay = (day) => {
    const [year, month, date] = day.split('-');
    return `${Number(date)}/${Number(month)}/${year}`;
};

// Detail column of the movement history: line quantities (receptions) or the
// data of an order change (details) and its note (reasons).
// lines: the lines of the rebar sheet, to show the kg of each quantity
export const formatMovementDetail = (movement, lines = []) => {
    const details = movement.details ?? {};
    if (movement.type === 'updated') return [formatEdit(details), movement.note].filter(Boolean).join(' · ');
    const parts = [formatItems(movement.items, lines)];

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

// { "1": 6, "2": 4 } -> "Línea 1: 6 · Línea 2: 4", and with the lines of the
// sheet "Línea 1: 6 (12,5 kg) · Línea 2: 4 (3,2 kg) · Total 15,7 kg"
export const formatItems = (items, lines = []) => {
    const entries = Object.entries(items ?? {});
    const unitOf = (lineId) => unitWeightOf(lines.find((line, i) => String(line.id ?? i + 1) === lineId));
    const withKg = lines.length > 0 && entries.some(([lineId]) => unitOf(lineId) > 0);
    const parts = entries.map(([lineId, qty]) =>
        withKg ? `Línea ${lineId}: ${qty} (${kgText(unitOf(lineId) * qty)})` : `Línea ${lineId}: ${qty}`
    );
    if (withKg && entries.length > 1) {
        parts.push(`Total ${kgText(entries.reduce((sum, [lineId, qty]) => sum + unitOf(lineId) * qty, 0))}`);
    }
    return parts.join(' · ');
};

// 1234.5 -> "1.234,5" and "1.234,5 kg" (null or empty -> 0)
export const kgNumber = (kg) => Number(kg ?? 0).toLocaleString('es-CO', { maximumFractionDigits: 2 });
export const kgText = (kg) => `${kgNumber(kg)} kg`;

// kg of one piece of a line: "weight" is the weight of the whole line
// (quantity x unit weight). 0 if the line has no weight.
export const unitWeightOf = (line) => {
    const quantity = Number(line?.quantity ?? 0);
    const weight = Number(line?.weight);
    return quantity > 0 && Number.isFinite(weight) && weight > 0 ? weight / quantity : 0;
};

// Total and received kg of a rebar sheet. The list brings weight_kg and
// received_weight_kg from the backend; a full sheet can calculate them.
export const sheetWeights = (sheet) => {
    if (sheet.weight_kg !== undefined && sheet.weight_kg !== null) {
        return { total: Number(sheet.weight_kg), received: Number(sheet.received_weight_kg ?? 0) };
    }
    const lines = Array.isArray(sheet.reinforcements?.lines) ? sheet.reinforcements.lines : [];
    const status = sheet.reinforcements_status ?? {};
    return lines.reduce((sum, line, i) => {
        const unit = unitWeightOf(line);
        const received = Math.min(Number(status[String(line.id ?? i + 1)]?.received ?? 0), Number(line.quantity ?? 0));
        return { total: sum.total + unit * Number(line.quantity ?? 0), received: sum.received + unit * received };
    }, { total: 0, received: 0 });
};

// "" -> 0, "5" -> 5, anything else -> NaN
export const parseCount = (text) => (text.trim() === '' ? 0 : /^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN);
