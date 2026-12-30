import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('./config.js', import.meta.url), 'utf8')
    .replace(/^import .*;\r?\n/gm, '')
    .replaceAll('import.meta.env', 'testEnv')
    .replace(/^export \{.*\};/m, 'globalThis.check = ensureFirebaseAuth;');

const user = (uid='erp:one') => ({uid, getIdToken:async()=> 'token'});
const failure = code => Object.assign(new Error(code), {code});
function setup(auth, workspace) {
    auth.persisted = [];
    const context = vm.createContext({
        testEnv: { PROD:false }, configureReadTelemetry(){},
        initializeApp:()=>({}), getFirestore:()=>({}), getFunctions:()=>({}),
        initializeAuth:(_, opts)=> { auth.storage = [...opts.persistence]; return auth; },
        browserLocalPersistence:'local', indexedDBLocalPersistence:'indexedDB', browserSessionPersistence:'session',
        window:{localStorage:{setItem(){},removeItem(){}}},
        setPersistence:async (instance, persistence)=>instance.persisted.push(persistence),
        httpsCallable:()=>workspace,
        signInWithCustomToken:async (a,t) => { assert.equal(t, 'signed'); a.currentUser = user(); },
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
    auth.currentUser = user();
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
    auth.currentUser = user('erp:other');
    await assert.rejects(check(),{code:'auth/erp-required'});
});

test('prefiere almacenamiento local y conserva una sesión anterior solo después de validarla', async () => {
    const auth = { currentUser:user(), authStateReady:async()=>{} };
    let allowed = false;
    const check = setup(auth, async () => ({data: allowed ? primary : {...primary, databaseId:'otra'}}));
    assert.deepEqual(auth.storage, ['local', 'indexedDB', 'session']);
    await assert.rejects(check(), {code:'auth/erp-required'});
    assert.deepEqual(auth.persisted, []);
    allowed = true;
    await check();
    await check();
    assert.deepEqual(auth.persisted, ['local']);
});

test('no envía la verificación sin token cuando falla la red al despertar', async () => {
    const auth = { currentUser:user(), authStateReady:async()=>{} };
    let calls = 0;
    const check = setup(auth, async () => { calls++; return {data:primary}; });
    auth.currentUser.getIdToken = async () => { throw failure('auth/network-request-failed'); };
    await assert.rejects(check(), {code:'auth/network-request-failed'});
    assert.equal(calls, 0);
    auth.currentUser.getIdToken = async ()=>'renewed';
    assert.equal(await check(), auth.currentUser);
});

test('renueva una vez ante un 401 y nunca ante un rechazo de empresa', async () => {
    for (const code of ['functions/unauthenticated','functions/permission-denied']) {
        const auth = { currentUser:user(), authStateReady:async()=>{} };
        const renewals = [];
        auth.currentUser.getIdToken = async force => { renewals.push(!!force); return 'token'; };
        let calls = 0;
        const check = setup(auth, async ({action}) => {
            assert.equal(action, 'check');
            calls++;
            throw failure(code);
        });
        await assert.rejects(check(), {code});
        assert.deepEqual(renewals,code==='functions/unauthenticated' ? [false,true] : [false]);
        assert.equal(calls,renewals.length);
    }
});

test('al renovar no reenvía la contraseña y comprueba que no haya cambiado el usuario', async () => {
    const auth = {currentUser:null, authStateReady:async()=>{}};
    const actions = [];
    const check = setup(auth, async ({action})=>{
        actions.push(action);
        if (action==='password') return {data:{access:primary,operationalToken:'signed'}};
        if (actions.length===2) throw failure('functions/unauthenticated');
        return {data:primary};
    });
    await check({email:'a@example.test', password:'test'});
    assert.deepEqual(actions, ['password','check','check']);
    assert.deepEqual(auth.persisted,['local']);
    auth.currentUser.getIdToken = async () => { auth.currentUser = user('erp:another'); return 'token'; };
    await assert.rejects(check(), {code:'auth/erp-required'});
    assert.equal(actions.length,3);
});
