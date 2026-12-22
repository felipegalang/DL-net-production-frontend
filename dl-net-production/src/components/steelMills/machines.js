import { BARS, FIGURES, FIGURES_BY_CODE } from '../rebarSheetEditor/figures';


// Machines of a plant: helpers shared by PlantMachines, MachineCard, MachineForm
// and PlantCapacity. The reinforcement types are the figures of the rebar
// library (same codes as the rebar sheets and the backend FIGURE_CODES).

export const REINFORCEMENTS = FIGURES.map((figure) => ({
    code: figure.code,
    name: figure.name,
    noDiameter: Boolean(figure.noDiameter)
}))

export const reinforcementName = (code) => FIGURES_BY_CODE[code]?.name ?? code

export const hasDiameter = (code) => !FIGURES_BY_CODE[code]?.noDiameter

// Library order (E, G, EU...) instead of alphabetical
const ORDER = Object.fromEntries(REINFORCEMENTS.map((r, i) => [r.code, i]))
export const sortReinforcements = (items) => [...items].sort((a, b) => (ORDER[a.figure_code] ?? 99) - (ORDER[b.figure_code] ?? 99))

const DIAMETER_INDEX = Object.fromEntries(BARS.map((bar, i) => [bar.code, i]))

export const FIRST_DIAMETER = BARS[0].code
export const LAST_DIAMETER = BARS[BARS.length - 1].code

// "#3 a #5", "Solo #4", "Todos" (no range), "No aplica" (mesh)
export const diameterRangeLabel = (item) => {
    if (!hasDiameter(item.figure_code)) return 'No aplica'
    if (!item.min_diameter) return 'Todos'
    if (item.min_diameter === item.max_diameter) return `Solo ${item.min_diameter}`
    if (item.min_diameter === FIRST_DIAMETER && item.max_diameter === LAST_DIAMETER) return 'Todos'
    return `${item.min_diameter} a ${item.max_diameter}`
}

// Days a machine works: ISO weekday (1 Monday ... 7 Sunday), same as the backend work_days
export const WEEKDAYS = [
    { day: 1, short: 'L', name: 'Lunes' }, { day: 2, short: 'M', name: 'Martes' }, { day: 3, short: 'X', name: 'Miércoles' },
    { day: 4, short: 'J', name: 'Jueves' }, { day: 5, short: 'V', name: 'Viernes' }, { day: 6, short: 'S', name: 'Sábado' },
    { day: 7, short: 'D', name: 'Domingo' }
]
export const DEFAULT_WORK_DAYS = [1, 2, 3, 4, 5, 6]

// "Lun a Sáb", "Lun, Mié y Vie", "Todos los días"
export const workDaysLabel = (days = []) => {
    const sorted = [...days].sort()
    if (sorted.length === 7) return 'Todos los días'
    const names = sorted.map((d) => WEEKDAYS[d - 1].name.slice(0, 3))
    const consecutive = sorted.every((d, i) => i === 0 || d === sorted[i - 1] + 1)
    if (consecutive && sorted.length > 2) return `${names[0]} a ${names[names.length - 1]}`
    return names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}` : names[0] ?? '—'
}

// "06:00 a 22:00" (the end may be the next day: "22:00 a 06:00")
export const shiftLabel = (machine) => {
    if (!machine.shift_start) return ''
    const [h, m] = machine.shift_start.split(':').map(Number)
    const end = (h * 60 + m + Math.round(machine.hours_per_day * 60)) % (24 * 60)
    const pad = (n) => String(n).padStart(2, '0')
    return `${machine.shift_start} a ${pad(Math.floor(end / 60))}:${pad(end % 60)}`
}

export const formatNumber = (value) => Number(value).toLocaleString('es-CO', { maximumFractionDigits: 2 })


// Capacity of the plant per reinforcement, from its active machines:
// kg/day = kg/h x hours per day of each machine, summed over the machines.
// diameters: smallest and biggest diameter that some machine can work.
// Returns [{ figure_code, kg_per_day, machines: [names], min_diameter, max_diameter, any }]
export const plantCapacity = (machines) => {
    const byCode = {}

    for (const machine of machines.filter((m) => m.is_active)) {
        for (const item of machine.reinforcements) {
            const entry = byCode[item.figure_code] ?? {
                figure_code: item.figure_code, kg_per_day: 0, machines: [], min_diameter: null, max_diameter: null, any: false
            }
            entry.kg_per_day += item.kg_per_hour * machine.hours_per_day
            entry.machines.push(machine.name)
            if (!item.min_diameter) {
                entry.any = true
            } else {
                if (entry.min_diameter === null || DIAMETER_INDEX[item.min_diameter] < DIAMETER_INDEX[entry.min_diameter]) entry.min_diameter = item.min_diameter
                if (entry.max_diameter === null || DIAMETER_INDEX[item.max_diameter] > DIAMETER_INDEX[entry.max_diameter]) entry.max_diameter = item.max_diameter
            }
            byCode[item.figure_code] = entry
        }
    }

    return sortReinforcements(Object.values(byCode)).map((entry) => (
        entry.any ? { ...entry, min_diameter: null, max_diameter: null } : entry
    ))
}

// Hours of all the active machines in a day (shown in the plant header)
export const machineHoursPerDay = (machines) => machines
    .filter((m) => m.is_active)
    .reduce((sum, m) => sum + m.hours_per_day, 0)


// Spanish text for the errors of /plants/:id/machines and /machines/:id
const MACHINE_ERRORS = {
    'name is required': 'El nombre de la máquina es obligatorio.',
    'hours_per_day must be between 0 and 24': 'Las horas que opera al día deben ser un número mayor que 0 y hasta 24.',
    'Machine name already exists': 'Esta planta ya tiene una máquina con ese nombre.',
    'Machine not found': 'La máquina no existe o ya fue eliminada. Recarga la página.',
    'Machine has active reservations': 'La máquina tiene reservas de producción pendientes: cancélalas en la programación de la planta antes de desactivarla o eliminarla.',
    'shift_start must be a time HH:MM': 'La hora de inicio del turno no es válida.',
    'work_days must be days from 1 (Monday) to 7 (Sunday)': 'Elige al menos un día de trabajo.',
    'Missing mill permission: machines': 'Solo el administrador y producción pueden modificar las máquinas.',
    'No fields to update': 'No hay cambios para guardar.'
}

export const translateMachineError = (message) => {
    if (MACHINE_ERRORS[message]) return MACHINE_ERRORS[message]
    const [code] = (message ?? '').split(':')
    const name = reinforcementName(code)
    if (message?.startsWith('Unknown reinforcement type')) return 'Hay un tipo de refuerzo que no existe en la librería.'
    if (message?.startsWith('Repeated reinforcement type')) return 'Hay un tipo de refuerzo repetido en la máquina.'
    if (message?.startsWith('Unknown diameter')) return 'Hay un diámetro que no existe en la librería de refuerzos.'
    if (message?.includes('kg_per_hour must be')) return `${name}: los kg por hora deben ser un número mayor que 0.`
    if (message?.includes('min_diameter is greater')) return `${name}: el diámetro "desde" no puede ser mayor que el diámetro "hasta".`
    if (message?.includes('go together')) return `${name}: elige el diámetro "desde" y el "hasta".`
    return null
}
