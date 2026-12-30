const rejected = new Set([
    'auth/erp-required', 'auth/user-disabled', 'auth/user-not-found',
    'auth/user-token-expired', 'auth/invalid-user-token', 'auth/invalid-credential',
    'functions/permission-denied', 'functions/unauthenticated',
]);

// Only checks can be retried automatically. Never retain or replay a password.
export function createSessionGate({ verify, subscribe, showLogin, showRetry, showApp, win = window, doc = document }) {
    let activeUser;
    let pending;
    let needsLogin = false;
    let unsubscribe;
    let timer;
    let retryDelay = 2000;

    function reset() {
        win.clearTimeout(timer);
        unsubscribe?.();
        unsubscribe = undefined;
        activeUser = undefined;
        needsLogin = true;
        showLogin();
    }

    function wake() {
        if (!doc.hidden && !needsLogin) check();
    }

    async function check(credentials) {
        // A logout in another tab can show the form while the preceding
        // check is still settling. Don't drop the new manual login.
        if (pending) {
            if (!credentials) return;
            await pending.catch(() => {});
        }
        win.clearTimeout(timer);
        const previous = activeUser;
        try {
            pending = verify(credentials);
            const user = await pending;
            if (previous && previous !== activeUser) return; // Signed out while checking.
            if (previous && previous.uid !== user.uid) return reset();
            needsLogin = false;
            if (!activeUser) {
                activeUser = user;
                unsubscribe = subscribe(next => {
                    if (next?.uid !== user.uid) reset();
                });
                showApp();
            }
            retryDelay = 2000;
            timer = win.setTimeout(wake, 60000);
        } catch (error) {
            if (previous && previous !== activeUser) return;
            if (credentials) throw error;
            if (rejected.has(error.code)) return reset();
            // A cold start must wait for ERP verification. A brief outage during
            // an existing shift should not reset the screen or ask for a login.
            if (!activeUser) showRetry(wake);
            timer = win.setTimeout(wake, retryDelay);
            retryDelay = Math.min(retryDelay * 2, 60000);
        } finally {
            pending = undefined;
        }
    }

    win.addEventListener('online', wake);
    win.addEventListener('focus', wake);
    win.addEventListener('pageshow', event => { if (event.persisted) wake(); });
    doc.addEventListener('visibilitychange', wake);
    return check;
}
