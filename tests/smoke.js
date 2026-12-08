// Teste de fumaça: sobe o servidor e percorre os fluxos OAuth de ponta a ponta.
// Uso: npm test   (ou BASE=http://localhost:8080 node tests/smoke.js para testar um container rodando)
'use strict';
const { spawn } = require('node:child_process');
const crypto = require('node:crypto');
const assert = require('node:assert');

const PORT = 18080 + Math.floor(Math.random() * 1000);
const BASE = process.env.BASE || `http://localhost:${PORT}`;
const T = 'c0a7e5b1-1ab0-4f00-9e1d-1ab000000001';
const b64url = (b) => Buffer.from(b).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
const form = (o) => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o), redirect: 'manual' });
const jwt = (t) => JSON.parse(Buffer.from(t.split('.')[1], 'base64').toString());
const txnOf = (html) => html.match(/name="txn" value="([^"]+)"/)[1];

async function main() {
  let srv;
  if (!process.env.BASE) {
    srv = spawn(process.execPath, ['server/server.js'], { env: { ...process.env, PORT }, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { try { await fetch(`${BASE}/api/health`); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  }
  const ok = (m) => console.log('  ✔', m);
  try {
    const disc = await (await fetch(`${BASE}/${T}/v2.0/.well-known/openid-configuration`)).json();
    assert.ok(disc.token_endpoint); ok('discovery');
    assert.equal((await (await fetch(disc.jwks_uri)).json()).keys.length, 1); ok('jwks');
    assert.equal((await fetch(`${BASE}/`)).status, 200); ok('portal');

    // client credentials
    let r = await fetch(disc.token_endpoint, form({ grant_type: 'client_credentials', client_id: '22222222-2222-4222-8222-222222222222', client_secret: 'Lab~Daemon.Secret-2026', scope: 'https://graph.microsoft.com/.default' }));
    const app = await r.json(); assert.equal(r.status, 200);
    assert.deepEqual(jwt(app.access_token).roles, ['User.Read.All']); ok('client_credentials');
    assert.equal((await fetch(`${BASE}/graph/v1.0/users`, { headers: { Authorization: `Bearer ${app.access_token}` } })).status, 200); ok('graph /users com app role');
    r = await fetch(disc.token_endpoint, form({ grant_type: 'client_credentials', client_id: '33333333-3333-4333-8333-333333333333', client_secret: 'Lab~NoPerm.Secret-2026', scope: 'https://graph.microsoft.com/.default' }));
    const noperm = await r.json();
    assert.equal((await fetch(`${BASE}/graph/v1.0/users`, { headers: { Authorization: `Bearer ${noperm.access_token}` } })).status, 403); ok('graph 403 sem permissão');
    r = await fetch(disc.token_endpoint, form({ grant_type: 'client_credentials', client_id: '22222222-2222-4222-8222-222222222222', client_secret: 'errado', scope: 'https://graph.microsoft.com/.default' }));
    assert.match((await r.json()).error_description, /AADSTS7000215/); ok('AADSTS7000215 segredo inválido');

    // auth code + PKCE com MFA (bruno)
    const verifier = b64url(crypto.randomBytes(32));
    const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
    const redirect = `${BASE}/lab/callback`;
    const q = new URLSearchParams({ client_id: '11111111-1111-4111-8111-111111111111', response_type: 'code', redirect_uri: redirect, scope: 'openid profile offline_access User.Read', state: 's1', code_challenge: challenge, code_challenge_method: 'S256' });
    let html = await (await fetch(`${disc.authorization_endpoint}?${q}`)).text();
    let txn = txnOf(html);
    html = await (await fetch(`${BASE}/idp/login`, form({ txn, username: 'bruno.lima@contoso-lab.local', password: 'errada' }))).text();
    assert.match(html, /AADSTS50126/); ok('AADSTS50126 senha errada');
    html = await (await fetch(`${BASE}/idp/login`, form({ txn, username: 'bruno.lima@contoso-lab.local', password: 'Lab@2026' }))).text();
    assert.match(html, /idp\/mfa/); ok('desafio MFA');
    html = await (await fetch(`${BASE}/idp/mfa`, form({ txn, otp: '123456' }))).text();
    assert.match(html, /Permissões solicitadas/); ok('tela de consentimento');
    r = await fetch(`${BASE}/idp/consent`, form({ txn, decision: 'accept' }));
    assert.equal(r.status, 302);
    const loc = new URL(r.headers.get('location'));
    assert.equal(loc.searchParams.get('state'), 's1'); ok('redirect com code + state');
    const code = loc.searchParams.get('code');
    r = await fetch(disc.token_endpoint, form({ grant_type: 'authorization_code', client_id: '11111111-1111-4111-8111-111111111111', code, redirect_uri: redirect, code_verifier: 'verifier-errado' }));
    assert.match((await r.json()).error_description, /AADSTS501481/); ok('PKCE rejeita verifier errado');
    // o code continua válido para o app legítimo (com o verifier certo)
    const code2 = code;
    r = await fetch(disc.token_endpoint, form({ grant_type: 'authorization_code', client_id: '11111111-1111-4111-8111-111111111111', code: code2, redirect_uri: redirect, code_verifier: verifier }));
    const tok = await r.json(); assert.equal(r.status, 200, JSON.stringify(tok));
    assert.deepEqual(jwt(tok.access_token).amr, ['pwd', 'mfa']); ok('tokens com amr=[pwd,mfa]');
    r = await fetch(disc.token_endpoint, form({ grant_type: 'authorization_code', client_id: '11111111-1111-4111-8111-111111111111', code: code2, redirect_uri: redirect, code_verifier: verifier }));
    assert.match((await r.json()).error_description, /AADSTS70008/); ok('code é de uso único (AADSTS70008)');
    assert.equal((await fetch(`${BASE}/graph/v1.0/me`, { headers: { Authorization: `Bearer ${tok.access_token}` } })).status, 200); ok('graph /me');
    assert.equal((await fetch(`${BASE}/graph/v1.0/users`, { headers: { Authorization: `Bearer ${tok.access_token}` } })).status, 403); ok('graph /users 403 delegado');
    r = await fetch(disc.token_endpoint, form({ grant_type: 'refresh_token', client_id: '11111111-1111-4111-8111-111111111111', refresh_token: tok.refresh_token }));
    assert.equal(r.status, 200); ok('refresh token');
    r = await fetch(disc.token_endpoint, form({ grant_type: 'refresh_token', client_id: '11111111-1111-4111-8111-111111111111', refresh_token: tok.refresh_token }));
    assert.equal(r.status, 400); ok('refresh token antigo rejeitado (rotação)');

    // redirect errado
    html = await (await fetch(`${disc.authorization_endpoint}?${new URLSearchParams({ ...Object.fromEntries(q), redirect_uri: 'http://evil.example/cb' })}`)).text();
    assert.match(html, /AADSTS50011/); ok('AADSTS50011 redirect inválido');

    // device code (ana, sem MFA)
    const dc = await (await fetch(disc.device_authorization_endpoint, form({ client_id: '44444444-4444-4444-8444-444444444444', scope: 'openid profile User.Read' }))).json();
    r = await fetch(disc.token_endpoint, form({ grant_type: 'urn:ietf:params:oauth:grant-type:device_code', client_id: '44444444-4444-4444-8444-444444444444', device_code: dc.device_code }));
    assert.equal((await r.json()).error, 'authorization_pending'); ok('device code pending');
    html = await (await fetch(`${BASE}/devicelogin`, form({ code: dc.user_code }))).text(); txn = txnOf(html);
    html = await (await fetch(`${BASE}/idp/login`, form({ txn, username: 'ana.souza@contoso-lab.local', password: 'Lab@2026' }))).text();
    html = await (await fetch(`${BASE}/idp/consent`, form({ txn, decision: 'accept' }))).text();
    assert.match(html, /Dispositivo autorizado/);
    r = await fetch(disc.token_endpoint, form({ grant_type: 'urn:ietf:params:oauth:grant-type:device_code', client_id: '44444444-4444-4444-8444-444444444444', device_code: dc.device_code }));
    assert.equal(r.status, 200); ok('device code concluído');

    // conta desabilitada
    html = await (await fetch(`${disc.authorization_endpoint}?${q}`)).text(); txn = txnOf(html);
    html = await (await fetch(`${BASE}/idp/login`, form({ txn, username: 'diego.ex@contoso-lab.local', password: 'Lab@2026' }))).text();
    assert.match(html, /AADSTS50057/); ok('AADSTS50057 conta desabilitada');

    const logs = await (await fetch(`${BASE}/api/signins`)).json();
    assert.ok(logs.some((l) => l.result === 'Falha')); ok(`sign-in logs (${logs.length} eventos)`);
    console.log('\nTodos os testes passaram.');
  } finally { srv?.kill(); }
}
main().catch((e) => { console.error('✘', e); process.exit(1); });
