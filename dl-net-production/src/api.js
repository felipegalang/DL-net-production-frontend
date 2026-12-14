// Calls to the backend routes that require a session (projects, rebar sheets...).
// Sends "Authorization: Bearer <login_token>" from the saved login.

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL;

export const getSession = () => JSON.parse(localStorage.getItem('login') ?? 'null');

// Same as fetch, but with the backend URL, the session token and JSON headers.
// If the session is no longer valid (401) it closes it and goes to the login:
// this happens, for example, after logging in with the same account elsewhere.
export const apiFetch = async (path, { body, headers, ...options } = {}) => {
    const session = getSession();

    const response = await fetch(`${BACKEND_URL}${path}`, {
        ...options,
        headers: {
            ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
            ...(session?.login_token ? { Authorization: `Bearer ${session.login_token}` } : {}),
            ...headers
        },
        body: body !== undefined ? JSON.stringify(body) : undefined
    });

    if (response.status === 401) {
        localStorage.removeItem('login');
        window.location.assign('/login');
    }

    return response;
};

// Shown when the request does not reach the backend (no internet, server down)
// or its answer cannot be read
export const CONNECTION_ERROR = 'No fue posible comunicarse con el servidor. Revisa tu conexión a internet e intenta de nuevo en unos minutos.';
