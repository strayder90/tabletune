// Capture before BrowserRouter, route history and diagnostics see a one-time email link.
let pending = '';

if (typeof window !== 'undefined' && /^\/auth\/action\/?$/i.test(window.location.pathname)) {
    pending = window.location.search;
    window.history.replaceState(null, '', '/auth/action');
}

export function takeEmailAction(): string {
    const query = pending;

    pending = '';

    return query;
}
