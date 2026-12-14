import { PERMISSIONS } from '../../permissions';

// Helpers shared by the project members components

export const DEFAULT_PERMISSIONS = ['view_sheets'];

const NON_ADMIN = PERMISSIONS.filter((p) => p.key !== 'admin').map((p) => p.key);

// New permission list after clicking one checkbox
export const togglePermission = (current, key) => {
    if (key === 'admin') {
        // Removing admin keeps every other permission, so access is not lost at once
        return current.includes('admin') ? NON_ADMIN : ['admin'];
    }
    return current.includes(key) ? current.filter((p) => p !== key) : [...current, key];
};

export const samePermissions = (a, b) => a.length === b.length && a.every((p) => b.includes(p));

export const formatDate = (value) =>
    new Date(value).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });

// Message after inviting or re-sending. Without email (SMTP not configured or
// failed) the link is offered to share it by hand.
export const invitationNotice = (invitation, action) => {
    if (invitation.email_sent) {
        return {
            text: action === 'resent'
                ? `Se reenvió la invitación a ${invitation.email}.`
                : `${invitation.email} no está registrado: se le envió una invitación por correo.`
        };
    }
    return {
        text: `No se pudo enviar el correo a ${invitation.email}. Comparte el enlace de la invitación:`,
        link: invitation.link
    };
};
