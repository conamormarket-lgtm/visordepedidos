import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('./config.js', import.meta.url), 'utf8')
    .replace(/^import .*;\r?\n/gm, '')
    .replaceAll('import.meta.env', 'testEnv')
    .replace('export { app, db, ensureFirebaseAuth, logout };', 'globalThis.check = ensureFirebaseAuth;');

function setup(auth, workspace) {
    const context = vm.createContext({
        testEnv: { PROD:false }, configureReadTelemetry(){},
        initializeApp:()=>({}), getFirestore:()=>({}), getAuth:()=>auth, getFunctions:()=>({}),
        httpsCallable:()=>workspace,
        signInWithCustomToken:async (a,t) => { assert.equal(t, 'signed'); a.currentUser = {uid:'erp:one'}; },
    });
    vm.runInContext(source,context);
    return context.check;
}
const primary = {databaseId:'(default)',userId:'one'};
test('espera la sesión y comparte la comprobación entre llamadas simultáneas',async()=>{
    let restore, calls = 0;
    const auth = { currentUser:null,authStateReady:()=>new Promise(r=>{restore=r;}) };
    const check = setup(auth, async () => {calls++;return {data:primary};});
    const a = check();
    assert.equal(check(),a);
    assert.equal(calls,0);
    auth.currentUser = {uid:'erp:one'};
    restore();
    assert.equal(await a,auth.currentUser);
    assert.equal(calls,1);
});
test('rechaza anónimos y cuentas de otros tenants antes de montar el visor',async()=>{
    const auth = {currentUser:{uid:'anon'},authStateReady:async()=>{}};
    const check = setup(auth,async()=>({data:{access:{databaseId:'lumi'},operationalToken:'signed'}}));
    await assert.rejects(check(),{code:'auth/erp-required'});
    await assert.rejects(check({email:'a@example.test',password:'test'}),{code:'auth/erp-required'});
    assert.equal(auth.currentUser.uid,'anon');
});
test('permite reintentar y requiere que la cuenta firmada coincida con el servidor',async()=>{
    const auth = {currentUser:null,authStateReady:async()=>{}};
    let fail = true;
    const check = setup(auth,async({action})=>{
        if (fail) throw Error('Sin red');
        return { data:action==='password'?{access:primary,operationalToken:'signed'}:primary };
    });
    const login = {email:'a@example.test',password:'test'};
    await assert.rejects(check(login));
    fail = false;
    assert.equal((await check(login)).uid,'erp:one');
    auth.currentUser = {uid:'erp:other'};
    await assert.rejects(check(),{code:'auth/erp-required'});
});
