// Import the functions you need from the SDKs you need
import { getFunctions, httpsCallable } from "firebase/functions";
import { initializeApp } from "firebase/app";
import { getFirestore } from "./observed.js";
import { getAuth, signInWithCustomToken, signOut, browserSessionPersistence, setPersistence } from "firebase/auth";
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
const db = getFirestore(app);
const auth = getAuth(app);
configureReadTelemetry({
    project: firebaseConfig.projectId,
    endpoint: `https://us-central1-${firebaseConfig.projectId}.cloudfunctions.net/collectClientFirestoreReads`,
    enabled: import.meta.env?.PROD && import.meta.env?.VITE_FIRESTORE_READ_TELEMETRY !== 'false',
    token: async () => auth.currentUser ? auth.currentUser.getIdToken() : null,
});

const workspace = httpsCallable(getFunctions(app, 'us-central1'), 'erpWorkspace');
const denied = () => Object.assign(new Error('Se necesita una cuenta activa de la empresa principal.'), { code:'auth/erp-required' });
let authAttempt;
const ensureFirebaseAuth = (credentials) => {
    if (authAttempt) return authAttempt;
    authAttempt = (async () => {
        await auth.authStateReady();
        if (credentials) {
            const { data } = await workspace({ action:'password', email:credentials.email, password:credentials.password });
            if (data?.access?.databaseId !== '(default)' || !data.operationalToken) throw denied();
            if (typeof window !== 'undefined') await setPersistence(auth, browserSessionPersistence);
            await signInWithCustomToken(auth, data.operationalToken);
        }
        const user = auth.currentUser;
        if (!user?.uid?.startsWith('erp:')) throw denied();
        const { data } = await workspace({ action:'check' });
        if (user !== auth.currentUser || data?.databaseId !== '(default)' || user.uid !== 'erp:' + data.userId) {
            throw denied();
        }
        return user;
    })().finally(() => { authAttempt = undefined; });
    return authAttempt;
};

async function logout() { await signOut(auth); }

export { app, db, ensureFirebaseAuth, logout };
