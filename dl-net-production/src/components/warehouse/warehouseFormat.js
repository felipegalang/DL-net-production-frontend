// Labels and texts of the warehouse (tab Almacén of a project).
// The states are calculated in the backend (src/warehouse.js).

import { kgText } from '../rebarSheets/rebarSheetFormat';

// States of the pieces of a line, in this order (they add up to its quantity)
export const STATES = [
    { key: 'none', label: 'Sin estado', description: 'La cartilla no tiene un pedido activo a una siderúrgica' },
    { key: 'ordered', label: 'Pedido', description: 'Pedido a una siderúrgica y aún no recibido' },
    { key: 'received', label: 'Recibido', description: 'En el almacén, sin asignar a un elemento' },
    { key: 'assigned', label: 'Asignado', description: 'Asignado a un elemento y sin instalar' },
    { key: 'installed', label: 'Instalado', description: 'Instalado en un elemento' }
];

export const WAREHOUSE_MOVEMENT_LABELS = {
    element_created: 'Elemento creado',
    element_updated: 'Elemento modificado',
    element_deleted: 'Elemento eliminado',
    assigned: 'Asignación',
    unassigned: 'Devolución al almacén',
    installed: 'Instalación',
    uninstalled: 'Instalación corregida'
};

// "C-01 L3: 5" for a piece of a line of a rebar sheet
export const sourceLabel = (source) => `${source.rebar_sheet_name ?? `Cartilla ${source.rebar_sheet_id}`} · Línea ${source.line_number ?? source.line_id}`;

const FIELD_LABELS = { name: 'Nombre', description: 'Descripción', rebar_sheet_id: 'Cartilla principal' };

// Detail column of the warehouse history: "5 de C-01 L3 (para L3)" = 5 pieces
// of line 3 of sheet C-01, for line 3 of the main sheet of the element
export const formatWarehouseMovement = (movement) => {
    const items = movement.items ?? [];
    const parts = items.map((item) =>
        `${item.quantity} de ${item.rebar_sheet_name ?? `cartilla ${item.rebar_sheet_id}`} L${item.line_id} (para L${item.for_line_id})`
        + (item.weight_kg ? ` = ${kgText(item.weight_kg)}` : '')
    );
    // Movements saved before the weights existed have no weight_kg
    if (items.length > 1 && items.some((item) => item.weight_kg)) {
        parts.push(`Total ${kgText(items.reduce((sum, item) => sum + Number(item.weight_kg ?? 0), 0))}`);
    }

    if (movement.type === 'element_updated') {
        for (const [field, change] of Object.entries(movement.details ?? {})) {
            const show = (value, name) => name ?? (value === null || value === '' ? 'vacío' : value);
            parts.push(`${FIELD_LABELS[field] ?? field}: ${show(change.from, change.from_name)} → ${show(change.to, change.to_name)}`);
        }
    }
    if (movement.note) parts.push(movement.note);

    return parts.join(' · ');
};

// "" -> 0, "5" -> 5, anything else -> NaN
export const parseCount = (text) => (String(text).trim() === '' ? 0 : /^\d+$/.test(String(text).trim()) ? Number(String(text).trim()) : NaN);

// Spanish text for the errors of the warehouse routes
const WAREHOUSE_ERRORS = {
    'Element not found': 'El elemento ya no existe. Recarga la página.',
    'Element name is required': 'Escribe el nombre del elemento.',
    'Element name is too long': 'El nombre es demasiado largo.',
    'Description is too long': 'La descripción es demasiado larga.',
    'An element with that name already exists': 'Ya existe un elemento con ese nombre en el proyecto.',
    'Rebar sheet not found in this project': 'La cartilla elegida no pertenece a este proyecto.',
    'Element has assigned reinforcements': 'El elemento tiene refuerzos asignados: devuélvelos al almacén antes de cambiar su cartilla o eliminarlo.',
    'Element has no rebar sheet': 'El elemento no tiene cartilla principal. Asígnale una antes de recibir refuerzos.',
    'Not the same reinforcement': 'Ese refuerzo no es idéntico al de la línea del elemento.',
    'No fields to update': 'No hay cambios para guardar.'
};

export const translateWarehouseError = (message) => {
    if (WAREHOUSE_ERRORS[message]) return WAREHOUSE_ERRORS[message];
    if (message?.startsWith('Missing permission')) return 'No tienes permiso para hacer este cambio.';

    const number = message?.match(/\d+/)?.[0];
    if (/available in the warehouse/.test(message)) return `Solo hay ${number} disponibles en el almacén (otra persona pudo asignarlos). Revisa las cantidades.`;
    if (/still needed/.test(message)) return `La línea del elemento solo necesita ${number} más.`;
    if (/can be installed/.test(message)) return `Solo se pueden instalar ${number} (las asignadas sin instalar).`;
    if (/can be returned/.test(message)) return `Solo se pueden devolver ${number} (las asignadas sin instalar).`;
    if (/installed$/.test(message ?? '')) return `Solo hay ${number} instaladas.`;
    if (/not found/.test(message ?? '')) return 'Una de las líneas ya no existe en la cartilla. Recarga la página.';
    return 'No fue posible guardar el cambio.';
};
