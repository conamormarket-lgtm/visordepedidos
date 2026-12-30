import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionGate } from './session.js';

const user = { uid:'erp:desk' };
const fail = code => { throw Object.assign(new Error(code), {code}); };
const flush = () => new Promise(resolve => setImmediate(resolve));

function setup(verify) {
    const screens = [], timers = new Map();
    const win = new EventTarget(), doc = new EventTarget();
    let notify;
    win.setTimeout = (fn, ms) => { timers.set(fn, ms); return fn; };
    win.clearTimeout = fn => timers.delete(fn);
    const check = createSessionGate({
        verify, win, doc,
        subscribe(fn) { notify = fn; return () => { notify = null; }; },
        showApp: () => screens.push('app'),
        showLogin: () => screens.push('login'),
        showRetry: () => screens.push('retry'),
    });
    return {
        check, screens, timers, win, doc,
        change: value => notify(value),
        async fire(name) {
            (name === 'visibilitychange' ? doc : win).dispatchEvent(new Event(name));
            await flush();
        },
        async tick(ms) {
            assert.equal(timers.size,1);
            const [[fn,delay]] = timers;
            assert.equal(delay,ms);
            timers.delete(fn);
            fn();
            await flush();
        },
    };
}

test('arranque sin red: no muestra pedidos ni pide contraseña y recupera al reconectar',async()=>{
    let connected = false;
    const ui = setup(async () => connected ? user : fail('functions/unavailable'));
    await ui.check();
    await ui.tick(2000);
    assert.deepEqual(ui.screens,['retry','retry']);
    connected = true;
    await ui.fire('online');
    await ui.tick(60000);
    assert.deepEqual(ui.screens,['retry','retry','app']);
});

test('al volver del reposo reintenta con espera creciente sin desmontar la pantalla',async()=>{
    let online=true, calls=0;
    const ui=setup(async()=>{ calls++; return online ? user : fail('auth/network-request-failed'); });
    await ui.check();
    ui.doc.hidden=true;
    await ui.tick(60000);
    assert.equal(calls,1);
    ui.doc.hidden=false;
    online=false;
    await ui.fire('visibilitychange');
    await ui.tick(2000);
    await ui.tick(4000);
    online=true;
    await ui.tick(8000);
    await ui.tick(60000);
    assert.deepEqual(ui.screens,['app']);
    assert.equal(calls,6);
});

test('una revocación confirmada cierra la vista y no entra en recargas automáticas',async()=>{
    for(const code of ['functions/permission-denied','functions/unauthenticated','auth/user-disabled','auth/erp-required']){
        let revoked = false;
        const ui=setup(async()=>revoked ? fail(code) : user);
        await ui.check();
        revoked=true;
        await ui.fire('focus');
        await ui.fire('online');
        assert.deepEqual(ui.screens,['app','login']);
        assert.equal(ui.timers.size,0);
    }
});

test('el cierre o cambio de cuenta en otra pestaña prevalece sobre la verificación en vuelo',async()=>{
    for(const next of [null,{uid:'erp:other'}]){
        let pending=false, finish;
        const ui=setup(async()=>pending ? new Promise(resolve=>{ finish=resolve; }) : user);
        await ui.check();
        pending=true;
        const result=ui.check();
        ui.change(next);
        finish(user);
        await result;
        assert.deepEqual(ui.screens,['app','login']);
        assert.equal(ui.timers.size,0);
    }
});

test('un inicio fallido no reenvía contraseñas y permite entrar manualmente después',async()=>{
    let attempts=0;
    const ui=setup(async credentials=>{
        if (!credentials) return fail('auth/erp-required');
        if (++attempts===1) return fail('functions/unauthenticated');
        return user;
    });
    await ui.check();
    await assert.rejects(ui.check({password:'demo'}));
    await ui.fire('focus');
    assert.equal(attempts,1);
    await ui.check({password:'other'});
    assert.deepEqual(ui.screens,['login','app']);
});

test('si otra pestaña cierra la sesión durante la comprobación se puede entrar de nuevo',async()=>{
    let finish, verifying=false;
    const ui = setup(async credentials => {
        if (credentials) return {uid:'erp:another'};
        if (verifying) return new Promise(resolve=>{ finish=resolve; });
        return user;
    });
    await ui.check();
    verifying=true;
    const old=ui.check();
    ui.change(null);
    const login=ui.check({password:'demo'});
    finish(user);
    await Promise.all([old,login]);
    assert.deepEqual(ui.screens,['app','login','app']);
});
