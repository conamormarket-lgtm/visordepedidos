// Import the functions you need from the SDKs you need
import { getFunctions, httpsCallable } from "firebase/functions";
import { initializeApp } from "firebase/app";
import { getFirestore } from "./observed.js";
import { initializeAuth, signInWithCustomToken, signOut, browserLocalPersistence, indexedDBLocalPersistence, browserSessionPersistence, setPersistence } from "firebase/auth";
import { configureReadTelemetry } from '../observability/firestore-read-client.mjs';

const firebaseConfig = {
    apiKey: "AIzaSyDnQ5TPUyQfUTJ7GcgDHB71PncDj0De5pc",
    authDomain: "sistema-gestion-3b225.firebaseapp.com",
    projectId: "sistema-gestion-3b225",
    storageBucket: "sistema-gestion-3b225.firebasestorage.app",
    messagingSenderId: "572322137024",
    appId: "1:572322137024:web:66715f8ad61bf43fe43e25",
    measurementId: "G-GDNQWQ85NJ"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
// Prefer durable storage. Keep tab storage last so already open desks can
// recover a session created by the previous version of the visor.
const auth = initializeAuth(app, {
    persistence: [browserLocalPersistence, indexedDBLocalPersistence, browserSessionPersistence],
});
const db = getFirestore(app);
configureReadTelemetry({
    project: firebaseConfig.projectId,
    endpoint: `https://us-central1-${firebaseConfig.projectId}.cloudfunctions.net/collectClientFirestoreReads`,
    enabled: import.meta.env?.PROD && import.meta.env?.VITE_FIRESTORE_READ_TELEMETRY !== 'false',
    token: async () => auth.currentUser ? auth.currentUser.getIdToken() : null,
});

const workspace = httpsCallable(getFunctions(app, 'us-central1'), 'erpWorkspace', { timeout: 20000 });
const denied = () => Object.assign(new Error('Se necesita una cuenta activa de la empresa principal.'), { code:'auth/erp-required' });
let persistenceReady = false;
async function rememberVerifiedSession() {
    if (persistenceReady || typeof window === 'undefined') return;
    persistenceReady = true;
    try {
        // Check before switching: setPersistence moves the existing session.
        // Keep Firebase's selected fallback if browser storage is restricted.
        const key = 'visor:storage-check';
        window.localStorage.setItem(key, '1');
        window.localStorage.removeItem(key);
        await setPersistence(auth, browserLocalPersistence);
    } catch {
        console.warn('El navegador limita la persistencia de la sesión del visor.');
    }
}

async function verifyWorkspace(user) {
    // The callable SDK omits the auth header if refreshing the ID token fails.
    // Surface a network error here instead of making an anonymous request.
    await user.getIdToken();
    if (user !== auth.currentUser) throw denied();
    try {
        return await workspace({ action:'check' });
    } catch (error) {
        if (error.code !== 'functions/unauthenticated' || user !== auth.currentUser) throw error;
        await user.getIdToken(true);
        if (user !== auth.currentUser) throw denied();
        return workspace({ action:'check' });
    }
}

let authAttempt;
const ensureFirebaseAuth = (credentials) => {
    if (authAttempt) return authAttempt;
    authAttempt = (async () => {
        await auth.authStateReady();
        if (credentials) {
            const { data } = await workspace({ action:'password', email:credentials.email, password:credentials.password });
            if (data?.access?.databaseId !== '(default)' || !data.operationalToken) throw denied();
            await signInWithCustomToken(auth, data.operationalToken);
        }
        const user = auth.currentUser;
        if (!user?.uid?.startsWith('erp:')) throw denied();
        const { data } = await verifyWorkspace(user);
        if (user !== auth.currentUser || data?.databaseId !== '(default)' || user.uid !== 'erp:' + data.userId) {
            throw denied();
        }
        await rememberVerifiedSession();
        if (user !== auth.currentUser) throw denied();
        return user;
    })().finally(() => { authAttempt = undefined; });
    return authAttempt;
};

const watchSession = (callback) => auth.onAuthStateChanged(callback);
async function logout() { await signOut(auth); }

export { app, db, ensureFirebaseAuth, logout, watchSession };
