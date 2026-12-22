// Dates of the production schedule. The backend works in Colombia time
// (schedule.js, UTC-5 without daylight saving), so everything is shown in it.

export const TIME_ZONE = 'America/Bogota'
const OFFSET_MS = -5 * 3600 * 1000

const DAY_FORMAT = new Intl.DateTimeFormat('es-CO', { timeZone: TIME_ZONE, weekday: 'short', day: 'numeric', month: 'short' })
const TIME_FORMAT = new Intl.DateTimeFormat('es-CO', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

// "lun 4 ene"
export const formatDay = (value) => DAY_FORMAT.format(new Date(value)).replace(/\./g, '').replace(',', '')

// "06:30"
export const formatTime = (value) => TIME_FORMAT.format(new Date(value))

// "lun 4 ene 06:30"
export const formatDateTime = (value) => (value ? `${formatDay(value)} ${formatTime(value)}` : '—')

// "lun 4 ene 06:30 → 08:00" or "lun 4 ene 21:30 → mar 5 ene 06:30"
export const formatRange = (start, end) => {
    if (!start || !end) return '—'
    return formatDay(start) === formatDay(end)
        ? `${formatDateTime(start)} → ${formatTime(end)}`
        : `${formatDateTime(start)} → ${formatDateTime(end)}`
}

// "1,5 h", "45 min"
export const formatHours = (hours) => {
    if (hours < 1) return `${Math.round(hours * 60)} min`
    return `${Number(hours).toLocaleString('es-CO', { maximumFractionDigits: 2 })} h`
}

// Today in Colombia, "YYYY-MM-DD"
export const todayColombia = () => new Date(Date.now() + OFFSET_MS).toISOString().slice(0, 10)

// <input type="datetime-local"> value ("YYYY-MM-DDTHH:MM") of an instant, in Colombia time
export const toLocalInput = (value) => new Date(new Date(value).getTime() + OFFSET_MS).toISOString().slice(0, 16)

// And back: the input is Colombia time
export const fromLocalInput = (text) => `${text}:00-05:00`

// Production must end before the committed delivery day starts: show the day before
export const deadlineLabel = (deadline) => `${formatDay(new Date(new Date(deadline).getTime() - 60 * 1000))} (fin del día)`


// Spanish text for the errors of the schedule routes
const SCHEDULE_ERRORS = {
    'Machine is already reserved in that range': 'La máquina ya tiene una reserva en ese rango. Elige otra hora u otra máquina.',
    'Reinforcement already reserved': 'Ese refuerzo del pedido ya tiene una reserva. Recarga la programación.',
    'Machine cannot make that reinforcement': 'Esa máquina no opera ese refuerzo en ese diámetro.',
    'The order has no lines of that reinforcement': 'El pedido ya no tiene líneas de ese refuerzo. Recarga la programación.',
    'starts_at cannot be in the past': 'La hora de inicio no puede estar en el pasado.',
    'starts_at must be a date and time': 'Escribe la fecha y hora de inicio.',
    'Order is not assigned to this plant': 'El pedido ya no está asignado a esta planta. Recarga la programación.',
    'Order status does not allow this action': 'El estado del pedido ya no permite programarlo. Recarga la programación.',
    'Order not found': 'El pedido ya no existe. Recarga la programación.',
    'Machine is not active': 'La máquina está inactiva.',
    'Machine has no shifts': 'La máquina no tiene turnos en los próximos meses.',
    'Reservation is already cancelled': 'La reserva ya estaba cancelada. Recarga la programación.',
    'Reservation not found': 'La reserva ya no existe. Recarga la programación.',
    'Missing mill permission: orders': 'Solo el administrador y producción pueden reservar máquinas.',
    'days must be between 1 and 60': 'El rango de días debe estar entre 1 y 60.'
}

export const translateScheduleError = (response) => {
    let message = SCHEDULE_ERRORS[response?.message] ?? 'No fue posible completar la acción. Intenta de nuevo.'
    if (response?.conflict) message += ` Está ocupada ${formatRange(response.conflict.starts_at, response.conflict.ends_at)}.`
    return message
}
