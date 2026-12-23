import rebarLibrary from '../../library/rebarLibrary.json';
import { translateCityError } from '../cities/citiesCache';
import { translateMachineError } from './machines';


// Roles of a gestor in its steel mill. Keep in sync with the backend (auth.js -> MILL_ROLES).
export const MILL_ROLES = [
    { key: 'mill_admin', label: 'Administrador', description: 'Datos de la siderúrgica, plantas, máquinas, disponibilidad, pedidos y gestores' },
    { key: 'production', label: 'Producción', description: 'Actualiza la disponibilidad y las máquinas, y gestiona los pedidos' },
    { key: 'dispatcher', label: 'Despachos', description: 'Actualiza la disponibilidad y consulta los pedidos' },
    { key: 'operator', label: 'Operario', description: 'Calcula y registra los cortes de las barras en las máquinas' },
    { key: 'viewer', label: 'Consulta', description: 'Solo consulta' }
]

export const millRoleLabel = (key) => MILL_ROLES.find((r) => r.key === key)?.label ?? '—'

// Diameters of the rebar library (same codes as the backend plant_stock CHECK)
export const DIAMETERS = rebarLibrary.bars.map((bar) => ({ code: bar.code, inch: bar.inch }))


// Mirrors the backend (auth.js -> canInMill): here it only decides what is enabled.
//   'view' any gestor of the mill, 'stock' admin/production/dispatcher, 'edit' admin,
//   'machines' admin/production, 'cutting' admin/production/operator
//   (orders: millOrderFormat.js -> canHandleOrders)
export const canInMill = (me, millId, level) => {
    if (!me) return false
    if (me.is_superuser) return true
    if (me.steel_mill_id !== millId) return false
    if (level === 'edit') return me.mill_role === 'mill_admin'
    if (level === 'stock') return ['mill_admin', 'production', 'dispatcher'].includes(me.mill_role)
    if (level === 'machines') return ['mill_admin', 'production'].includes(me.mill_role)
    if (level === 'cutting') return ['mill_admin', 'production', 'operator'].includes(me.mill_role)
    return true
}


// Spanish text for the errors of /steel-mills and /plants
const MILL_ERRORS = {
    'name is required': 'El nombre es obligatorio.',
    'Steel mill name already exists': 'Ya existe una siderúrgica con ese nombre.',
    'Tax id already exists': 'Ya existe una siderúrgica con ese NIT.',
    'Plant name already exists': 'Esta siderúrgica ya tiene una planta con ese nombre.',
    'Invalid input format': 'Hay un dato con formato inválido: revisa que las cifras sean números (los días y los kg no pueden ser negativos).',
    'No fields to update': 'No hay cambios para guardar.',
    'stock is required': 'No hay cambios de disponibilidad para guardar.',
    'Steel mill not found': 'La siderúrgica no existe o no tienes acceso a ella. Recarga la página.',
    'Plant not found': 'La planta no existe o no tienes acceso a ella. Recarga la página.',
    'Superuser required': 'Solo un super usuario puede hacer este cambio.',
    'Missing mill permission: edit': 'Solo el administrador de la siderúrgica puede hacer este cambio.',
    'Missing mill permission: stock': 'Tu rol no permite actualizar la disponibilidad.',
    'Invalid value': 'Hay un valor inválido. Revisa los datos.'
}

export const translateMillError = (message) => {
    if (MILL_ERRORS[message]) return MILL_ERRORS[message]
    if (translateCityError(message)) return translateCityError(message)
    if (translateMachineError(message)) return translateMachineError(message)
    if (message?.startsWith('Unknown diameter')) return 'Hay un diámetro que no existe en la librería de refuerzos.'
    if (message?.includes('kg must be a number')) return `${message.split(':')[0]}: los kg deben ser un número mayor o igual a 0.`
    return 'No fue posible completar la acción. Intenta de nuevo.'
}
