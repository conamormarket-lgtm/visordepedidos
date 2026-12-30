import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { ensureFirebaseAuth } from './firebase/config.js'

const root = ReactDOM.createRoot(document.getElementById('root'));

function Login({ error }) {
    const [busy, setBusy] = React.useState(false);
    const [message, setMessage] = React.useState(error);
    async function enter(event) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setBusy(true);
        try {
            await startApp({ email:form.get('email').trim(), password:form.get('password') });
        } catch {
            setMessage('No se pudo ingresar. Revisa la conexión y tu cuenta del ERP de la empresa principal.');
            setBusy(false);
        }
    }
    return <main className="min-h-screen grid place-items-center bg-slate-100 p-5 text-slate-900">
        <form onSubmit={enter} className="w-full max-w-sm space-y-5 rounded-2xl bg-white p-7 shadow-lg">
            <h1 className="text-xl font-bold">Visor de pedidos</h1>
            <p className="text-sm">Ingresa con tu cuenta del ERP de la empresa principal.</p>
            <label className="block">Correo<input className="block w-full mt-2 border p-2 rounded-lg" type="email" name="email" autoComplete="username" required /></label>
            <label className="block">Contraseña<input className="block w-full mt-2 border p-2 rounded-lg" type="password" name="password" autoComplete="current-password" required /></label>
            {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
            <button disabled={busy} className="w-full rounded-lg bg-slate-900 p-3 text-white">{busy?'Verificando…':'Iniciar sesión'}</button>
        </form>
    </main>;
}

async function startApp(credentials) {
    const user = await ensureFirebaseAuth(credentials);
    root.render(<React.StrictMode><App /></React.StrictMode>);
    let checking = false;
    async function check() {
        if (checking || document.hidden) return;
        checking = true;
        try {
            if (user !== await ensureFirebaseAuth()) window.location.reload();
        } catch (e) {
            if (['auth/erp-required','functions/permission-denied','functions/unauthenticated'].includes(e.code)) window.location.reload();
        } finally { checking = false; }
    }
    window.setInterval(check, 60000);
    window.addEventListener('focus', check);
}
root.render(<p className="p-8 text-center" role="status">Verificando acceso…</p>);
startApp().catch(() => root.render(<Login />));
