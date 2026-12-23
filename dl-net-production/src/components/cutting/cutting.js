// Labels, defaults and error texts of the cuts of the bars (tab Máquinas).
// The optimization runs in the backend (src/cutting.js).
import { BARS, BARS_BY_CODE } from '../rebarSheetEditor/figures';


// Commercial lengths of the rebar bars (m), offered in the length inputs
export const STOCK_LENGTHS = [6, 9, 12]

export const DIAMETER_CODES = BARS.map((bar) => bar.code)

export const diameterLabel = (code) => (BARS_BY_CODE[code] ? `${code} (${BARS_BY_CODE[code].inch})` : code)

// Keep the keys in sync with the backend (cut_plans_status_check)
export const CUT_STATUS = {
    planned: { text: 'Por cortar', tone: 'warn' },
    done: { text: 'Cortado', tone: 'good' },
    cancelled: { text: 'Anulado', tone: 'bad' }
}

export const cutStatusLabel = (status) => CUT_STATUS[status] ?? { text: status, tone: '' }


// 1234.5 -> "1.234,5"; metres with up to 3 decimals ("2,155 m")
export const formatNumber = (value, decimals = 2) => Number(value ?? 0).toLocaleString('es-CO', { maximumFractionDigits: decimals })
export const formatM = (value) => `${formatNumber(value, 3)} m`

// Date and time of a saved plan
export const formatDateTime = (value) => (value
    ? new Date(value).toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—')

// "1,5" -> 1.5 (the operator may write a comma)
export const parseNumber = (text) => Number(String(text ?? '').trim().replace(',', '.'))

// Metres of bar in the rows of a stock table (rows not filled are ignored)
export const stockMetres = (rows) => rows.reduce((sum, row) => {
    const [length, quantity] = [parseNumber(row.length_m), parseNumber(row.quantity)]
    return Number.isFinite(length) && length > 0 && Number.isFinite(quantity) && quantity > 0 ? sum + length * quantity : sum
}, 0)

// Rows of a stock table as the backend wants them (rows left empty are ignored)
export const stockPayload = (rows) => rows
    .filter((row) => String(row.length_m).trim() || String(row.quantity).trim())
    .map((row) => ({ length_m: parseNumber(row.length_m), quantity: parseNumber(row.quantity) }))

// Label of a piece that comes from a line of a rebar sheet: "L3 E #4"
export const lineLabel = (line) => `L${line.id} ${line.figure_code ?? ''} ${line.diameter}`.replace(/\s+/g, ' ')

// A line of a rebar sheet is cut from bars when it has diameter and length
export const isBarLine = (line) => Boolean(line.diameter) && Number(line.length_m) > 0
export const isCuttable = (line) => isBarLine(line) && Number(line.quantity) > 0

// Mirrors the backend (schedule.js -> capabilityFor): the machine operates
// that figure in that diameter
export const machineMakes = (machine, figureCode, diameter) => machine.reinforcements.some((r) => {
    if (r.figure_code !== figureCode) return false
    if (!r.min_diameter || !diameter) return true
    const index = DIAMETER_CODES.indexOf(diameter)
    return index >= DIAMETER_CODES.indexOf(r.min_diameter) && index <= DIAMETER_CODES.indexOf(r.max_diameter)
})

// Machine of a line in a plan of several machines: the one where the line is
// reserved, or else the first active machine that operates it (null: none)
export const defaultMachine = (machines, line, reservations = []) => {
    const reserved = reservations.find((r) => r.line_ids.includes(String(line.id)))
    if (reserved && machines.some((m) => m.id === reserved.machine_id)) return reserved.machine_id
    return machines.find((m) => m.is_active && machineMakes(m, line.figure_code, line.diameter))?.id ?? null
}

// Line built with the figure form (rebarSheetEditor/figures.js -> buildLine)
// as a line of the rebar sheet of a cut plan
export const builtLine = (line, id) => ({
    id: String(id),
    figure_code: line.figure,
    diameter: line.diameter,
    length_m: line.length,
    quantity: line.quantity,
    weight_kg: line.weight ?? 0,
    description: line.description,
    dimensions: line.dimensions ?? [],
    notes: line.notes || null
})

// Colors of the pieces in the bar diagrams (by length, the same in every bar)
const PIECE_COLORS = ['#3b8fd6', '#4caf28', '#e08a1e', '#9b59b6', '#16a085', '#c0392b', '#2c3e50', '#d35400', '#7f8c8d', '#27ae60']
export const pieceColors = (patterns) => {
    const lengths = [...new Set(patterns.flatMap((p) => p.cuts.map((c) => c.length_m)))].sort((a, b) => b - a)
    return Object.fromEntries(lengths.map((length, i) => [length, PIECE_COLORS[i % PIECE_COLORS.length]]))
}


// Bars and kerf the operator used last time in a machine (localStorage), to
// start the next calculation with them
const DEFAULTS_KEY = (machineId) => `cut_defaults_${machineId}`

export const loadDefaults = (machineId) => {
    try {
        return JSON.parse(localStorage.getItem(DEFAULTS_KEY(machineId)) ?? 'null')
    } catch {
        return null
    }
}

export const saveDefaults = (machineId, kerf, groups) => {
    const stock = Object.fromEntries(groups.map((g) => [g.diameter, g.stock.map((s) => ({ length_m: s.length_m, quantity: s.quantity }))]))
    localStorage.setItem(DEFAULTS_KEY(machineId), JSON.stringify({ kerf, stock }))
}


// Spanish text for the errors of the cutting routes
const CUT_ERRORS = {
    'kerf_mm must be between 0 and 50': 'El ancho de corte debe estar entre 0 y 50 mm.',
    'groups is required': 'Agrega al menos un diámetro con barras y piezas.',
    'Too many diameters': 'Hay demasiados diámetros en un solo cálculo.',
    'name is required': 'Escribe un nombre para el plan de corte.',
    'name is too long': 'El nombre es muy largo (máximo 120 caracteres).',
    'Order not found': 'El pedido ya no existe o no es de tu siderúrgica.',
    'Machine not found': 'La máquina ya no existe o no tienes acceso a ella. Recarga la página.',
    'Cut plan not found': 'El plan de corte ya no existe. Recarga la lista.',
    'Cut plan status does not allow this action': 'El plan ya fue marcado como cortado o anulado. Se recargaron los datos.',
    'Missing mill permission: cutting': 'Tu rol no permite calcular cortes.',
    'Invalid status': 'Estado inválido.',
    'Machine not in plant': 'Una de las máquinas ya no es de esta planta. Recarga la página.',
    'machine_id must be an id': 'Hay una pieza con una máquina inválida. Recarga la página.',
    'Too many lines': 'La cartilla tiene demasiadas líneas (máximo 1.000).',
    'Plant not found': 'La planta ya no existe o no tienes acceso a ella. Recarga la página.'
}

export const translateCutError = (message) => {
    if (CUT_ERRORS[message]) return CUT_ERRORS[message]
    const [diameter, detail] = String(message ?? '').split(': ')
    const byDiameter = {
        'stock is required': 'agrega al menos una longitud de barra disponible.',
        'stock length must be between 0.5 and 24 m': 'la longitud de las barras debe estar entre 0,5 y 24 m.',
        'stock quantity must be a whole number > 0': 'la cantidad de barras debe ser un número entero mayor que 0.',
        'pieces are required': 'agrega al menos una pieza.',
        'piece length must be > 0': 'la longitud de las piezas debe ser mayor que 0.',
        'piece quantity must be a whole number > 0': 'la cantidad de piezas debe ser un número entero mayor que 0.',
        'too many pieces': 'hay demasiadas piezas (máximo 20.000 por diámetro y 300 longitudes distintas).'
    }
    if (detail && byDiameter[detail]) return `${diameter}: ${byDiameter[detail]}`
    if (message?.startsWith('Unknown diameter')) return 'Hay un diámetro que no existe en la librería de refuerzos.'
    if (message?.startsWith('Repeated diameter')) return `El diámetro ${message.split(': ')[1]} está repetido.`
    return 'No fue posible completar la acción. Intenta de nuevo.'
}
