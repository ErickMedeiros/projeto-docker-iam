// Identidade em Ação — servidor da aula interativa de Microsoft Entra ID
// - Serve o portal de aulas (public/)
// - Emula um Identity Provider no estilo Entra ID (OAuth 2.0 / OIDC) com tokens JWT reais (RS256)
// - Emula uma "Graph API" mínima para praticar 401/403, escopos e app roles
// Sem dependências externas: apenas módulos nativos do Node.js.

'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const PORT = parseInt(process.env.PORT || '8080', 10);
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const { TENANT, USERS, APPS, GRAPH_APP_ID, ROLE_TEMPLATES } = require('./directory');

// ---------------------------------------------------------------------------
// Chaves de assinatura (geradas a cada start — por isso tokens antigos ficam inválidos)
// ---------------------------------------------------------------------------
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const KID = crypto.randomBytes(8).toString('hex');
const JWK = { ...publicKey.export({ format: 'jwk' }), kid: KID, use: 'sig', alg: 'RS256', kty: 'RSA' };

const b64url = (buf) => Buffer.from(buf).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
const rand = (n = 24) => b64url(crypto.randomBytes(n));
const now = () => Math.floor(Date.now() / 1000);

function signJwt(payload) {
  const header = { typ: 'JWT', alg: 'RS256', kid: KID };
  const data = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const sig = crypto.sign('RSA-SHA256', Buffer.from(data), privateKey);
  return `${data}.${b64url(sig)}`;
}

function verifyJwt(token) {
  const parts = (token || '').split('.');
  if (parts.length !== 3) return { ok: false, reason: 'Token malformado (esperado header.payload.signature).' };
  const [h, p, s] = parts;
  const sigOk = crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), publicKey, Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64'));
  if (!sigOk) return { ok: false, reason: 'Assinatura inválida (o token foi alterado ou foi emitido antes do último restart do lab).' };
  let payload;
  try { payload = JSON.parse(Buffer.from(p, 'base64').toString()); } catch { return { ok: false, reason: 'Payload ilegível.' }; }
  if (payload.exp && payload.exp < now()) return { ok: false, reason: 'Token expirado (claim exp no passado).' };
  return { ok: true, payload };
}

// ---------------------------------------------------------------------------
// Estado em memória
// ---------------------------------------------------------------------------
const txns = new Map();        // transações de login (authorize / device)
const codes = new Map();       // authorization codes
const refreshTokens = new Map();
const deviceCodes = new Map(); // device_code -> {...}
const consents = new Set();    // `${oid}|${clientId}|${scope}`
const signInLog = [];          // log de entradas (para a aula de monitoramento)

function logSignIn(entry) {
  signInLog.unshift({ time: new Date().toISOString(), ip: '10.0.0.15', location: 'São Paulo, BR (escritório)', ...entry });
  if (signInLog.length > 200) signInLog.pop();
}

setInterval(() => {
  const t = now();
  for (const [k, v] of codes) if (v.exp < t) codes.delete(k);
  for (const [k, v] of txns) if (v.exp < t) txns.delete(k);
  for (const [k, v] of deviceCodes) if (v.exp < t) deviceCodes.delete(k);
}, 60_000).unref();

// ---------------------------------------------------------------------------
// Helpers HTTP
// ---------------------------------------------------------------------------
function send(res, status, body, headers = {}) {
  const isObj = typeof body === 'object' && !Buffer.isBuffer(body);
  res.writeHead(status, {
    'Content-Type': isObj ? 'application/json; charset=utf-8' : 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    ...headers,
  });
  res.end(isObj ? JSON.stringify(body, null, 2) : body);
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 1e6) req.destroy(); });
    req.on('end', () => {
      const ct = req.headers['content-type'] || '';
      if (ct.includes('application/json')) { try { return resolve(JSON.parse(data || '{}')); } catch { return resolve({}); } }
      resolve(Object.fromEntries(new URLSearchParams(data)));
    });
  });
}

const baseUrl = (req) => `http://${req.headers.host}`;
const issuer = (req) => `${baseUrl(req)}/${TENANT.id}/v2.0`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function oauthError(res, status, error, aadsts, description, extra = {}) {
  send(res, status, {
    error,
    error_description: `${aadsts}: ${description}`,
    error_codes: [parseInt(aadsts.replace('AADSTS', ''), 10)],
    timestamp: new Date().toISOString(),
    trace_id: crypto.randomUUID(),
    correlation_id: crypto.randomUUID(),
    lab_dica: extra.dica,
  });
}

const findApp = (clientId) => APPS.find((a) => a.clientId === clientId);
const findUser = (upn) => USERS.find((u) => u.upn.toLowerCase() === String(upn || '').toLowerCase().trim());
const validTenant = (t) => [TENANT.id, TENANT.domain, 'common', 'organizations'].includes(t);

// ---------------------------------------------------------------------------
// Emissão de tokens
// ---------------------------------------------------------------------------
function buildUserTokens(req, { app, user, scopes, nonce, amr }) {
  const iat = now();
  const scp = scopes.filter((s) => !['openid', 'profile', 'email', 'offline_access'].includes(s));
  const access = {
    aud: GRAPH_APP_ID, iss: issuer(req), iat, nbf: iat, exp: iat + 3600,
    app_displayname: app.name, appid: app.clientId, azp: app.clientId,
    idtyp: 'user', amr, name: user.name, oid: user.oid, upn: user.upn, preferred_username: user.upn,
    scp: scp.join(' ') || 'User.Read', sub: crypto.createHash('sha256').update(user.oid + app.clientId).digest('hex').slice(0, 43),
    tid: TENANT.id, ver: '2.0', uti: rand(16),
  };
  if (user.roles.length) access.wids = user.roles.map((r) => ROLE_TEMPLATES[r]);
  if (user.groups.length) access.groups = user.groupIds;

  const result = { token_type: 'Bearer', scope: access.scp, expires_in: 3600, ext_expires_in: 3600, access_token: signJwt(access) };
  if (scopes.includes('openid')) {
    const id = {
      aud: app.clientId, iss: issuer(req), iat, nbf: iat, exp: iat + 3600,
      name: user.name, oid: user.oid, preferred_username: user.upn, sub: access.sub, tid: TENANT.id, ver: '2.0',
    };
    if (nonce) id.nonce = nonce;
    if (scopes.includes('email')) id.email = user.upn;
    result.id_token = signJwt(id);
  }
  if (scopes.includes('offline_access')) {
    const rt = rand(48);
    refreshTokens.set(rt, { clientId: app.clientId, upn: user.upn, scopes, amr });
    result.refresh_token = rt;
  }
  return result;
}

function buildAppToken(req, app) {
  const iat = now();
  const payload = {
    aud: GRAPH_APP_ID, iss: issuer(req), iat, nbf: iat, exp: iat + 3600,
    app_displayname: app.name, appid: app.clientId, azp: app.clientId, idtyp: 'app',
    oid: app.spObjectId, sub: app.spObjectId, tid: TENANT.id, ver: '2.0', uti: rand(16),
  };
  if (app.appRolesGranted.length) payload.roles = app.appRolesGranted;
  return { token_type: 'Bearer', expires_in: 3599, ext_expires_in: 3599, access_token: signJwt(payload) };
}

// ---------------------------------------------------------------------------
// Páginas HTML do IdP (claramente identificadas como SIMULADOR)
// ---------------------------------------------------------------------------
function idpPage(title, inner) {
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · IdP Simulado</title><link rel="stylesheet" href="/css/idp.css"></head><body>
<div class="banner">🧪 Provedor de identidade SIMULADO do laboratório — não use credenciais reais</div>
<main class="card"><div class="brand"><span class="logo">◆</span> ${esc(TENANT.displayName)}</div>${inner}</main>
<footer>Tenant: <code>${esc(TENANT.domain)}</code> · <code>${esc(TENANT.id)}</code></footer></body></html>`;
}

function loginForm(txnId, error = '', hint = '') {
  return idpPage('Entrar', `
  <h1>Entrar</h1>
  ${error ? `<div class="err">${error}</div>` : ''}
  <form method="post" action="/idp/login">
    <input type="hidden" name="txn" value="${esc(txnId)}">
    <label>Usuário (UPN)<input name="username" autocomplete="off" value="${esc(hint)}" placeholder="ana.souza@${esc(TENANT.domain)}" required></label>
    <label>Senha<input name="password" type="password" required></label>
    <button>Entrar</button>
  </form>
  <details class="help"><summary>Contas do laboratório</summary>
    <table>${USERS.filter((u) => u.canSignIn).map((u) => `<tr><td><code>${esc(u.upn)}</code></td><td>${esc(u.note)}</td></tr>`).join('')}</table>
    <p>Senha de todas: <code>${esc(TENANT.labPassword)}</code> · Código MFA: <code>${esc(TENANT.labOtp)}</code></p>
  </details>`);
}

function mfaForm(txnId, error = '') {
  return idpPage('Verificação', `
  <h1>Verifique sua identidade</h1>
  <p>Esta conta exige autenticação multifator. Digite o código do seu app autenticador (simulado).</p>
  ${error ? `<div class="err">${error}</div>` : ''}
  <form method="post" action="/idp/mfa">
    <input type="hidden" name="txn" value="${esc(txnId)}">
    <label>Código<input name="otp" inputmode="numeric" maxlength="6" required autofocus></label>
    <button>Verificar</button>
  </form>
  <p class="muted">Dica do lab: o código é <code>${esc(TENANT.labOtp)}</code>. Após o MFA o token terá <code>amr: ["pwd","mfa"]</code>.</p>`);
}

function consentForm(txnId, app, scopes, user) {
  const items = scopes.map((s) => `<li><code>${esc(s)}</code> — ${esc(SCOPE_DESC[s] || 'Permissão delegada')}</li>`).join('');
  return idpPage('Permissões solicitadas', `
  <h1>Permissões solicitadas</h1>
  <p><b>${esc(app.name)}</b> deseja acessar recursos em seu nome (<b>${esc(user.upn)}</b>):</p>
  <ul class="scopes">${items}</ul>
  <p class="muted">Isto é o <b>consentimento do usuário</b>. Em produção, administradores costumam restringir quais apps os usuários podem consentir — consent phishing é um ataque real.</p>
  <form method="post" action="/idp/consent" class="row">
    <input type="hidden" name="txn" value="${esc(txnId)}">
    <button name="decision" value="deny" class="secondary">Cancelar</button>
    <button name="decision" value="accept">Aceitar</button>
  </form>`);
}

const SCOPE_DESC = {
  openid: 'Entrar com sua conta (OIDC)',
  profile: 'Ver seu perfil básico',
  email: 'Ver seu e-mail',
  offline_access: 'Manter acesso (refresh token)',
  'User.Read': 'Ler seu perfil',
  'User.Read.All': 'Ler o perfil de TODOS os usuários (exige consentimento de administrador)',
};

// ---------------------------------------------------------------------------
// Fluxo de login compartilhado (authorize e device code)
// ---------------------------------------------------------------------------
function continueAfterAuth(req, res, txnId, txn) {
  const app = findApp(txn.clientId);
  const user = findUser(txn.upn);
  // Consentimento: escopos que exigem admin
  const adminOnly = txn.scopes.filter((s) => s === 'User.Read.All');
  const isAdmin = user.roles.includes('Global Administrator') || user.roles.includes('Privileged Role Administrator');
  if (adminOnly.length && !isAdmin && !consents.has(`*|${app.clientId}|User.Read.All`)) {
    logSignIn({ user: user.upn, app: app.name, result: 'Falha', code: 'AADSTS90094', detail: 'Consentimento de administrador necessário' });
    return send(res, 403, idpPage('Aprovação necessária', `
      <h1>Precisa de aprovação do administrador</h1>
      <div class="err">AADSTS90094: ${esc(app.name)} solicita <code>User.Read.All</code>, permissão que só um administrador pode consentir.</div>
      <p>Peça para um admin (ex.: <code>carla.admin@${esc(TENANT.domain)}</code>) entrar e conceder o consentimento para a organização, ou remova o escopo da requisição.</p>`));
  }
  const pending = txn.scopes.filter((s) => !consents.has(`${user.oid}|${app.clientId}|${s}`) && !consents.has(`*|${app.clientId}|${s}`));
  if (pending.length) return send(res, 200, consentForm(txnId, app, pending, user));
  return finishLogin(req, res, txnId, txn);
}

function finishLogin(req, res, txnId, txn) {
  const app = findApp(txn.clientId);
  const user = findUser(txn.upn);
  txns.delete(txnId);
  logSignIn({ user: user.upn, app: app.name, result: 'Sucesso', code: '0', detail: `amr=${txn.amr.join(',')}; fluxo=${txn.type}` });

  if (txn.type === 'device') {
    const dc = deviceCodes.get(txn.deviceCode);
    if (dc) { dc.status = 'approved'; dc.upn = user.upn; dc.amr = txn.amr; }
    return send(res, 200, idpPage('Pronto', `<h1>✅ Dispositivo autorizado</h1><p>Você entrou em <b>${esc(app.name)}</b> como <b>${esc(user.upn)}</b>.</p><p>Pode fechar esta aba e voltar ao terminal / aula — o app no dispositivo vai receber o token no próximo polling.</p>`));
  }

  const code = rand(32);
  codes.set(code, {
    clientId: app.clientId, redirectUri: txn.redirectUri, upn: user.upn, scopes: txn.scopes,
    nonce: txn.nonce, codeChallenge: txn.codeChallenge, codeChallengeMethod: txn.codeChallengeMethod,
    amr: txn.amr, exp: now() + 600,
  });
  const u = new URL(txn.redirectUri);
  u.searchParams.set('code', code);
  if (txn.state) u.searchParams.set('state', txn.state);
  res.writeHead(302, { Location: u.toString() });
  res.end();
}

// ---------------------------------------------------------------------------
// Rotas
// ---------------------------------------------------------------------------
async function handle(req, res) {
  const url = new URL(req.url, baseUrl(req));
  const p = url.pathname;
  const q = Object.fromEntries(url.searchParams);

  if (req.method === 'OPTIONS') return send(res, 204, '');

  // ---- API do portal -------------------------------------------------------
  if (p === '/api/health') return send(res, 200, { status: 'ok', tenant: TENANT.domain });
  if (p === '/api/directory') {
    return send(res, 200, {
      tenant: { id: TENANT.id, domain: TENANT.domain, displayName: TENANT.displayName, labPassword: TENANT.labPassword, labOtp: TENANT.labOtp },
      users: USERS.map(({ upn, name, type, groups, roles, mfa, note, canSignIn }) => ({ upn, name, type, groups, roles, mfa, note, canSignIn })),
      apps: APPS.map(({ name, clientId, kind, secret, redirectPath, appRolesGranted, delegated, flows }) => ({ name, clientId, kind, secret, redirectPath, appRolesGranted, delegated, flows })),
      endpoints: {
        discovery: `${issuer(req)}/.well-known/openid-configuration`,
        authorize: `${baseUrl(req)}/${TENANT.id}/oauth2/v2.0/authorize`,
        token: `${baseUrl(req)}/${TENANT.id}/oauth2/v2.0/token`,
        devicecode: `${baseUrl(req)}/${TENANT.id}/oauth2/v2.0/devicecode`,
        jwks: `${baseUrl(req)}/${TENANT.id}/discovery/v2.0/keys`,
        graph: `${baseUrl(req)}/graph/v1.0`,
      },
    });
  }
  if (p === '/api/signins') return send(res, 200, signInLog);

  // Password spray SIMULADO: não autentica nada de verdade, apenas gera eventos de log
  // didáticos no tenant fictício para o aluno investigar.
  if (p === '/api/attack/spray' && req.method === 'POST') {
    const ip = '185.220.101.47';
    const words = ['Verao2026!', 'Contoso@2026', TENANT.labPassword, 'Mudar@123'];
    const targets = [...USERS.filter((u) => u.canSignIn).map((u) => u.upn), 'financeiro@contoso-lab.local', 'rh@contoso-lab.local', 'ti@contoso-lab.local'];
    const owned = new Set();
    const events = [];
    const t0 = Date.now() - 4 * 60_000;
    for (const w of words) {
      for (const t of targets) {
        if (owned.has(t)) continue;
        const u = findUser(t);
        let result, code, detail;
        if (!u) { result = 'Falha'; code = 'AADSTS50034'; detail = 'Usuário não existe — o atacante aprende quais contas são válidas (enumeração)'; }
        else if (u.disabled) { result = 'Falha'; code = 'AADSTS50057'; detail = 'Conta desabilitada'; }
        else if (w !== TENANT.labPassword) { result = 'Falha'; code = 'AADSTS50126'; detail = 'Senha inválida'; }
        else if (u.mfa) { result = 'Interrompido'; code = 'AADSTS50076'; detail = 'Senha CORRETA, mas MFA exigido — o ataque parou aqui'; owned.add(t); }
        else { result = 'Sucesso'; code = '0'; detail = 'Senha CORRETA e sem MFA — conta comprometida!'; owned.add(t); }
        const ev = { time: new Date(t0 + events.length * 1700).toISOString(), user: t, app: 'Office 365', result, code, detail, ip, location: 'Desconhecido (nó de saída Tor)', password: w };
        events.push(ev);
      }
    }
    for (const ev of events) { const { password, ...log } = ev; signInLog.unshift(log); }
    signInLog.sort((a, b) => b.time.localeCompare(a.time));
    return send(res, 200, { ip, words, events });
  }
  if (p === '/api/verify' && req.method === 'POST') {
    const body = await readBody(req);
    return send(res, 200, verifyJwt(body.token));
  }

  // ---- Mock Graph API ------------------------------------------------------
  if (p.startsWith('/graph/v1.0/')) {
    const auth = req.headers.authorization || '';
    if (!auth.startsWith('Bearer ')) {
      return send(res, 401, { error: { code: 'InvalidAuthenticationToken', message: 'Access token is empty.', lab_dica: 'Envie o header Authorization: Bearer <access_token>.' } });
    }
    const v = verifyJwt(auth.slice(7));
    if (!v.ok) return send(res, 401, { error: { code: 'InvalidAuthenticationToken', message: v.reason } });
    const t = v.payload;
    if (t.aud !== GRAPH_APP_ID) return send(res, 401, { error: { code: 'InvalidAuthenticationToken', message: `Audience inválida: ${t.aud}`, lab_dica: 'Este token não foi emitido para a Graph API (aud). Talvez seja um id_token?' } });
    const scp = (t.scp || '').split(' ');
    const roles = t.roles || [];

    if (p === '/graph/v1.0/me') {
      if (t.idtyp === 'app') return send(res, 400, { error: { code: 'BadRequest', message: '/me request is only valid with delegated authentication flow.', lab_dica: 'Token de aplicativo (client credentials) não tem usuário — /me não existe nesse contexto.' } });
      if (!scp.includes('User.Read') && !scp.includes('User.Read.All')) return send(res, 403, { error: { code: 'Authorization_RequestDenied', message: 'Insufficient privileges to complete the operation.', lab_dica: 'Falta o escopo delegado User.Read (claim scp).' } });
      const u = USERS.find((x) => x.oid === t.oid);
      return send(res, 200, { '@odata.context': `${baseUrl(req)}/graph/v1.0/$metadata#users/$entity`, id: u.oid, displayName: u.name, userPrincipalName: u.upn, jobTitle: u.jobTitle, department: u.department, mail: u.upn });
    }
    if (p === '/graph/v1.0/users') {
      const allowed = t.idtyp === 'app' ? roles.includes('User.Read.All') : scp.includes('User.Read.All');
      if (!allowed) {
        return send(res, 403, { error: { code: 'Authorization_RequestDenied', message: 'Insufficient privileges to complete the operation.',
          lab_dica: t.idtyp === 'app' ? 'Token de app precisa da app role User.Read.All (claim roles) — permissão de APLICATIVO com consentimento de admin.' : 'Token delegado precisa do escopo User.Read.All (claim scp).' } });
      }
      return send(res, 200, { '@odata.context': `${baseUrl(req)}/graph/v1.0/$metadata#users`, value: USERS.map((u) => ({ id: u.oid, displayName: u.name, userPrincipalName: u.upn, userType: u.type, department: u.department })) });
    }
    return send(res, 404, { error: { code: 'Request_ResourceNotFound', message: 'Recurso não existe neste mock. Disponíveis: /me e /users.' } });
  }

  // ---- IdP: endpoints padrão (prefixo de tenant) ---------------------------
  const m = p.match(/^\/([^/]+)\/(v2\.0\/\.well-known\/openid-configuration|discovery\/v2\.0\/keys|oauth2\/v2\.0\/(authorize|token|devicecode))$/);
  if (m) {
    const [, tenant, route] = m;
    if (!validTenant(tenant)) return oauthError(res, 400, 'invalid_request', 'AADSTS90002', `Tenant '${tenant}' não encontrado.`, { dica: `Use ${TENANT.id} ou ${TENANT.domain}.` });

    if (route.endsWith('openid-configuration')) {
      const b = `${baseUrl(req)}/${TENANT.id}`;
      return send(res, 200, {
        issuer: issuer(req),
        authorization_endpoint: `${b}/oauth2/v2.0/authorize`,
        token_endpoint: `${b}/oauth2/v2.0/token`,
        device_authorization_endpoint: `${b}/oauth2/v2.0/devicecode`,
        jwks_uri: `${b}/discovery/v2.0/keys`,
        userinfo_endpoint: `${baseUrl(req)}/graph/v1.0/me`,
        response_types_supported: ['code'],
        grant_types_supported: ['authorization_code', 'client_credentials', 'refresh_token', 'urn:ietf:params:oauth:grant-type:device_code'],
        scopes_supported: ['openid', 'profile', 'email', 'offline_access'],
        subject_types_supported: ['pairwise'],
        id_token_signing_alg_values_supported: ['RS256'],
        code_challenge_methods_supported: ['S256', 'plain'],
        token_endpoint_auth_methods_supported: ['client_secret_post', 'client_secret_basic'],
        claims_supported: ['sub', 'iss', 'aud', 'exp', 'iat', 'nonce', 'name', 'oid', 'tid', 'preferred_username', 'email'],
        tenant_region_scope: 'LAB',
      });
    }
    if (route.endsWith('keys')) return send(res, 200, { keys: [JWK] });

    if (route.endsWith('authorize')) {
      const app = findApp(q.client_id);
      if (!app) return send(res, 400, idpPage('Erro', `<h1>Erro</h1><div class="err">AADSTS700016: Aplicativo com identificador '${esc(q.client_id)}' não foi encontrado no diretório '${esc(TENANT.domain)}'.</div><p class="muted">Confira o <code>client_id</code> (Application ID) do app registration.</p>`));
      const expected = `${baseUrl(req)}${app.redirectPath || ''}`;
      if (!app.redirectPath || q.redirect_uri !== expected) {
        return send(res, 400, idpPage('Erro', `<h1>Erro</h1><div class="err">AADSTS50011: O redirect URI '${esc(q.redirect_uri)}' especificado na requisição não corresponde aos redirect URIs configurados para o aplicativo '${esc(app.clientId)}'.</div><p class="muted">Registrado: <code>${esc(expected)}</code>. A correspondência é exata (esquema, host, porta e caminho).</p>`));
      }
      if (q.response_type !== 'code') return send(res, 400, idpPage('Erro', `<h1>Erro</h1><div class="err">AADSTS700054: response_type '${esc(q.response_type)}' não é habilitado para o aplicativo. Use <code>code</code>.</div>`));
      if (app.kind === 'spa' && !q.code_challenge) return send(res, 400, idpPage('Erro', `<h1>Erro</h1><div class="err">AADSTS9002325: Proof Key for Code Exchange (PKCE) é obrigatório para clientes SPA (cross-origin).</div><p class="muted">Envie <code>code_challenge</code> e <code>code_challenge_method=S256</code>.</p>`));
      const scopes = String(q.scope || '').split(/\s+/).filter(Boolean);
      const bad = scopes.filter((s) => !app.delegated.includes(s));
      if (bad.length) return send(res, 400, idpPage('Erro', `<h1>Erro</h1><div class="err">AADSTS65005: O aplicativo solicitou escopos não configurados: ${bad.map(esc).join(', ')}.</div><p class="muted">Escopos permitidos neste app: ${app.delegated.map((s) => `<code>${esc(s)}</code>`).join(' ')}</p>`));
      const txnId = rand(16);
      txns.set(txnId, {
        type: 'authorize', clientId: app.clientId, redirectUri: q.redirect_uri, scopes, state: q.state, nonce: q.nonce,
        codeChallenge: q.code_challenge, codeChallengeMethod: q.code_challenge_method || 'plain', exp: now() + 900, amr: [],
      });
      return send(res, 200, loginForm(txnId, '', q.login_hint || ''));
    }

    if (route.endsWith('devicecode') && req.method === 'POST') {
      const body = await readBody(req);
      const app = findApp(body.client_id);
      if (!app) return oauthError(res, 400, 'unauthorized_client', 'AADSTS700016', `Aplicativo '${body.client_id}' não encontrado.`);
      if (!app.flows.includes('device_code')) return oauthError(res, 400, 'invalid_client', 'AADSTS7000218', 'O app não permite fluxos de cliente público (Allow public client flows = No).', { dica: 'Use o app "CLI Lab", que tem fluxos públicos habilitados.' });
      const scopes = String(body.scope || '').split(/\s+/).filter(Boolean);
      const deviceCode = rand(32);
      const userCode = crypto.randomBytes(4).toString('hex').toUpperCase();
      deviceCodes.set(deviceCode, { userCode, clientId: app.clientId, scopes, status: 'pending', exp: now() + 900, lastPoll: 0 });
      return send(res, 200, {
        device_code: deviceCode, user_code: userCode, verification_uri: `${baseUrl(req)}/devicelogin`, expires_in: 900, interval: 5,
        message: `Para entrar, use um navegador para abrir ${baseUrl(req)}/devicelogin e digite o código ${userCode} para autenticar.`,
      });
    }

    if (route.endsWith('token') && req.method === 'POST') return tokenEndpoint(req, res);
    return send(res, 405, { error: 'method_not_allowed' });
  }

  // ---- IdP: telas de interação --------------------------------------------
  if (p === '/idp/login' && req.method === 'POST') {
    const body = await readBody(req);
    const txn = txns.get(body.txn);
    if (!txn) return send(res, 400, idpPage('Sessão expirada', '<h1>Sessão expirada</h1><p>Recomece o fluxo pela aula.</p>'));
    const user = findUser(body.username);
    const app = findApp(txn.clientId);
    if (!user || !user.canSignIn) {
      logSignIn({ user: body.username, app: app.name, result: 'Falha', code: 'AADSTS50034', detail: 'Usuário não existe' });
      return send(res, 200, loginForm(body.txn, 'AADSTS50034: A conta de usuário não existe neste diretório.', body.username));
    }
    if (user.disabled) {
      logSignIn({ user: user.upn, app: app.name, result: 'Falha', code: 'AADSTS50057', detail: 'Conta desabilitada' });
      return send(res, 200, loginForm(body.txn, 'AADSTS50057: A conta de usuário está desabilitada (accountEnabled = false). Lembra do processo de Leaver?', body.username));
    }
    if (body.password !== TENANT.labPassword) {
      logSignIn({ user: user.upn, app: app.name, result: 'Falha', code: 'AADSTS50126', detail: 'Senha inválida' });
      return send(res, 200, loginForm(body.txn, 'AADSTS50126: Erro ao validar credenciais devido a usuário ou senha inválidos.', body.username));
    }
    txn.upn = user.upn;
    txn.amr = ['pwd'];
    if (user.mfa) return send(res, 200, mfaForm(body.txn));
    return continueAfterAuth(req, res, body.txn, txn);
  }

  if (p === '/idp/mfa' && req.method === 'POST') {
    const body = await readBody(req);
    const txn = txns.get(body.txn);
    if (!txn || !txn.upn) return send(res, 400, idpPage('Sessão expirada', '<h1>Sessão expirada</h1>'));
    if (body.otp !== TENANT.labOtp) {
      logSignIn({ user: txn.upn, app: findApp(txn.clientId).name, result: 'Falha', code: 'AADSTS500121', detail: 'Falha no MFA' });
      return send(res, 200, mfaForm(body.txn, 'AADSTS500121: Falha na autenticação durante a solicitação de autenticação forte.'));
    }
    txn.amr = ['pwd', 'mfa'];
    return continueAfterAuth(req, res, body.txn, txn);
  }

  if (p === '/idp/consent' && req.method === 'POST') {
    const body = await readBody(req);
    const txn = txns.get(body.txn);
    if (!txn || !txn.upn) return send(res, 400, idpPage('Sessão expirada', '<h1>Sessão expirada</h1>'));
    const user = findUser(txn.upn);
    if (body.decision !== 'accept') {
      txns.delete(body.txn);
      logSignIn({ user: user.upn, app: findApp(txn.clientId).name, result: 'Falha', code: 'AADSTS65004', detail: 'Usuário recusou consentimento' });
      if (txn.type === 'authorize') {
        const u = new URL(txn.redirectUri);
        u.searchParams.set('error', 'access_denied');
        u.searchParams.set('error_description', 'AADSTS65004: O usuário recusou o consentimento para acessar o app.');
        if (txn.state) u.searchParams.set('state', txn.state);
        res.writeHead(302, { Location: u.toString() });
        return res.end();
      }
      return send(res, 200, idpPage('Cancelado', '<h1>Consentimento recusado</h1>'));
    }
    const isAdmin = user.roles.includes('Global Administrator');
    for (const s of txn.scopes) consents.add(`${isAdmin && s === 'User.Read.All' ? '*' : user.oid}|${txn.clientId}|${s}`);
    return finishLogin(req, res, body.txn, txn);
  }

  if (p === '/devicelogin') {
    if (req.method === 'POST') {
      const body = await readBody(req);
      const code = String(body.code || '').trim().toUpperCase();
      const entry = [...deviceCodes.entries()].find(([, v]) => v.userCode === code && v.status === 'pending');
      if (!entry) return send(res, 200, deviceForm('AADSTS70000: Código inválido ou expirado.'));
      const [deviceCode, dc] = entry;
      const app = findApp(dc.clientId);
      const txnId = rand(16);
      txns.set(txnId, { type: 'device', deviceCode, clientId: dc.clientId, scopes: dc.scopes, exp: now() + 900, amr: [] });
      return send(res, 200, idpPage('Entrar', `<p class="muted">Você está entrando no app <b>${esc(app.name)}</b> em outro dispositivo. Só continue se foi você quem iniciou — device code phishing é um ataque real.</p>`).replace('</main>', loginForm(txnId).match(/<h1>[\s\S]*<\/details>/)[0] + '</main>'));
    }
    return send(res, 200, deviceForm());
  }

  // ---- Arquivos estáticos ---------------------------------------------------
  return serveStatic(req, res, p);
}

function deviceForm(error = '') {
  return idpPage('Código do dispositivo', `
  <h1>Digite o código</h1>
  <p>Digite o código exibido no seu app ou dispositivo.</p>
  ${error ? `<div class="err">${error}</div>` : ''}
  <form method="post" action="/devicelogin"><label>Código<input name="code" autocomplete="off" required autofocus style="text-transform:uppercase;letter-spacing:.2em"></label><button>Próximo</button></form>`);
}

async function tokenEndpoint(req, res) {
  const body = await readBody(req);
  // client_secret_basic
  const basic = (req.headers.authorization || '').match(/^Basic (.+)$/);
  if (basic) {
    const [id, sec] = Buffer.from(basic[1], 'base64').toString().split(':');
    body.client_id = body.client_id || decodeURIComponent(id);
    body.client_secret = body.client_secret || decodeURIComponent(sec || '');
  }
  const app = findApp(body.client_id);
  if (!app) return oauthError(res, 400, 'unauthorized_client', 'AADSTS700016', `Aplicativo com identificador '${body.client_id || ''}' não foi encontrado no diretório.`, { dica: 'Confira o client_id.' });

  const checkSecret = () => {
    if (app.kind !== 'confidential') return true;
    if (!body.client_secret) { oauthError(res, 401, 'invalid_client', 'AADSTS7000215', 'É necessário client_secret ou client_assertion para clientes confidenciais.'); return false; }
    if (body.client_secret !== app.secret) { oauthError(res, 401, 'invalid_client', 'AADSTS7000215', 'Segredo do cliente inválido. Verifique se é o VALOR do segredo, e não o Secret ID.', { dica: 'Erro clássico: copiar o "Secret ID" em vez do "Value".' }); return false; }
    return true;
  };

  switch (body.grant_type) {
    case 'authorization_code': {
      const c = codes.get(body.code);
      if (!c) return oauthError(res, 400, 'invalid_grant', 'AADSTS70008', 'O código de autorização fornecido é inválido, expirou ou já foi usado.', { dica: 'Authorization codes são de uso único e duram ~10 minutos.' });
      // O code só é consumido depois de todas as validações: assim a tentativa do "atacante"
      // (sem code_verifier) falha, mas o app legítimo ainda consegue resgatá-lo.
      if (c.clientId !== app.clientId) return oauthError(res, 400, 'invalid_grant', 'AADSTS70000', 'O código foi emitido para outro client_id.');
      if (c.redirectUri !== body.redirect_uri) return oauthError(res, 400, 'invalid_grant', 'AADSTS70000', 'redirect_uri diferente do usado na requisição de autorização.');
      if (!checkSecret()) return;
      if (c.codeChallenge) {
        if (!body.code_verifier) return oauthError(res, 400, 'invalid_request', 'AADSTS50148', 'code_verifier ausente — a requisição de autorização usou PKCE.');
        const computed = c.codeChallengeMethod === 'S256' ? b64url(crypto.createHash('sha256').update(body.code_verifier).digest()) : body.code_verifier;
        if (computed !== c.codeChallenge) return oauthError(res, 400, 'invalid_grant', 'AADSTS501481', 'O code_verifier não corresponde ao code_challenge enviado na autorização.', { dica: 'É exatamente isso que o PKCE protege: quem roubar o code não tem o verifier.' });
      }
      codes.delete(body.code);
      const user = findUser(c.upn);
      return send(res, 200, buildUserTokens(req, { app, user, scopes: c.scopes, nonce: c.nonce, amr: c.amr }));
    }
    case 'client_credentials': {
      if (!app.flows.includes('client_credentials')) return oauthError(res, 400, 'unauthorized_client', 'AADSTS700025', 'Clientes públicos não podem usar client credentials (não têm como guardar segredo).');
      if (!checkSecret()) return;
      if (!/\/\.default$/.test(body.scope || '')) return oauthError(res, 400, 'invalid_scope', 'AADSTS1002012', `O escopo '${body.scope || ''}' é inválido. Em client credentials o escopo deve terminar com /.default (ex.: https://graph.microsoft.com/.default).`);
      logSignIn({ user: `(service principal) ${app.name}`, app: app.name, result: 'Sucesso', code: '0', detail: 'client_credentials' });
      return send(res, 200, buildAppToken(req, app));
    }
    case 'refresh_token': {
      const r = refreshTokens.get(body.refresh_token);
      if (!r || r.clientId !== app.clientId) return oauthError(res, 400, 'invalid_grant', 'AADSTS9002313', 'Refresh token inválido ou emitido para outro app.');
      if (!checkSecret()) return;
      refreshTokens.delete(body.refresh_token); // rotação
      const user = findUser(r.upn);
      if (user.disabled) return oauthError(res, 400, 'invalid_grant', 'AADSTS50057', 'Conta desabilitada — refresh token revogado.');
      return send(res, 200, buildUserTokens(req, { app, user, scopes: r.scopes, amr: r.amr }));
    }
    case 'urn:ietf:params:oauth:grant-type:device_code': {
      const dc = deviceCodes.get(body.device_code);
      if (!dc) return oauthError(res, 400, 'expired_token', 'AADSTS70019', 'O device_code expirou ou é inválido.');
      if (dc.status === 'pending') {
        const t = now();
        const tooFast = t - dc.lastPoll < 4;
        dc.lastPoll = t;
        if (tooFast) return oauthError(res, 400, 'slow_down', 'AADSTS70016', 'Polling rápido demais. Respeite o interval.');
        return oauthError(res, 400, 'authorization_pending', 'AADSTS70016', 'O usuário ainda não concluiu a autenticação no navegador.', { dica: `Abra /devicelogin e digite ${dc.userCode}` });
      }
      deviceCodes.delete(body.device_code);
      const user = findUser(dc.upn);
      return send(res, 200, buildUserTokens(req, { app, user, scopes: dc.scopes, amr: dc.amr }));
    }
    default:
      return oauthError(res, 400, 'unsupported_grant_type', 'AADSTS70003', `grant_type '${body.grant_type || ''}' não suportado.`);
  }
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8' };

function serveStatic(req, res, p) {
  if (p === '/' || p === '') p = '/index.html';
  if (p === '/lab/callback') p = '/callback.html';
  const file = path.normalize(path.join(PUBLIC_DIR, decodeURIComponent(p)));
  if (!file.startsWith(PUBLIC_DIR)) return send(res, 403, 'Forbidden');
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, '<h1>404</h1><p><a href="/">Voltar ao laboratório</a></p>');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}

http.createServer((req, res) => {
  handle(req, res).catch((e) => { console.error(e); send(res, 500, { error: 'server_error', message: e.message }); });
}).listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════════════════════════╗
  ║   Identidade em Ação — Microsoft Entra ID por dentro     ║
  ║   Abra no navegador:  http://localhost:${String(PORT).padEnd(18)}║
  ╚══════════════════════════════════════════════════════════╝
  Tenant simulado: ${TENANT.domain} (${TENANT.id})
  Discovery:       http://localhost:${PORT}/${TENANT.id}/v2.0/.well-known/openid-configuration
  `);
});
