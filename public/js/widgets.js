/* Entra ID Lab — widgets interativos dos laboratórios */
'use strict';

const W$ = (sel, root) => root.querySelector(sel);
const W$$ = (sel, root) => [...root.querySelectorAll(sel)];
const wesc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const randStr = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)));
const challengeBox = (id) => `<div class="challenge" data-challenge="${id}"></div>`;
const pretty = (o) => JSON.stringify(o, null, 2);

function decodeJwt(token) {
  const parts = String(token).trim().split('.');
  if (parts.length !== 3) throw new Error('Um JWT tem 3 partes separadas por ponto: header.payload.signature');
  const dec = (p) => JSON.parse(decodeURIComponent(escape(atob(p.replace(/-/g, '+').replace(/_/g, '/')))));
  return { header: dec(parts[0]), payload: dec(parts[1]), signature: parts[2] };
}
const encodePart = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

let DIR = null;
const getDir = async () => DIR || (DIR = await fetch('/api/directory').then((r) => r.json()));

function saveToken(label, token) {
  const all = JSON.parse(sessionStorage.getItem('lab_tokens') || '{}');
  all[label] = token;
  sessionStorage.setItem('lab_tokens', JSON.stringify(all));
}

async function postForm(url, data) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(data) });
  return { status: r.status, body: await r.json() };
}
async function callGraph(path, token) {
  const r = await fetch(`/graph/v1.0${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return { status: r.status, body: await r.json() };
}
const httpBlock = (title, res) => `<div class="http ${res.status < 300 ? 'ok' : 'err'}"><div class="http-h">${wesc(title)} <span class="status">HTTP ${res.status}</span></div><pre class="code">${wesc(pretty(res.body))}</pre></div>`;

// Explicações das claims (usadas no inspetor de JWT)
const CLAIMS = {
  typ: 'Tipo do token.', alg: 'Algoritmo de assinatura. RS256 = RSA + SHA-256 (chave assimétrica).', kid: 'ID da chave usada para assinar. O validador busca a chave pública correspondente no endpoint JWKS.',
  aud: 'Audience — para QUEM o token foi emitido. A API deve rejeitar tokens com aud diferente dela. 00000003-… é a Microsoft Graph.',
  iss: 'Issuer — quem emitiu. Contém o tenant ID. Valide sempre!', iat: 'Issued at — quando foi emitido (epoch).', nbf: 'Not before — não é válido antes deste instante.', exp: 'Expiração. Access tokens do Entra duram ~60–90 min por padrão.',
  app_displayname: 'Nome do app cliente que pediu o token.', appid: 'Client ID do app que pediu o token (v1). Em v2 use azp.', azp: 'Authorized party — client ID do app que pediu o token.',
  idtyp: '"user" = token delegado (tem usuário). "app" = token de aplicativo (client credentials, sem usuário).',
  amr: 'Authentication methods — como o usuário se autenticou. pwd = senha, mfa = segundo fator. Acesso Condicional depende disso.',
  name: 'Nome de exibição do usuário.', oid: 'Object ID — identificador imutável do usuário/service principal no tenant. Use ESTE para autorização, não o e-mail.',
  upn: 'User Principal Name.', preferred_username: 'Nome de login preferido. Pode mudar — não use como chave primária.', email: 'E-mail (opcional, pode não ser verificado).',
  scp: 'Scopes — permissões DELEGADAS concedidas (o app age em nome do usuário).', roles: 'App roles — permissões de APLICATIVO (ou roles atribuídas ao usuário no app).',
  wids: 'IDs de template das funções de diretório do usuário (ex.: 62e90394… = Global Administrator).', groups: 'Object IDs dos grupos do usuário (limite ~200 no JWT: acima disso vem "groups overage").',
  sub: 'Subject — identificador do usuário, único POR APLICATIVO (pairwise).', tid: 'Tenant ID — de qual tenant é a identidade.', ver: 'Versão do token (1.0 ou 2.0).',
  uti: 'ID único do token (usado internamente para revogação).', nonce: 'Valor enviado pelo app no authorize e devolvido no id_token — protege contra replay.',
};

const fmtClaim = (k, v) => {
  if (['iat', 'nbf', 'exp'].includes(k)) {
    const d = new Date(v * 1000);
    const mins = Math.round((v * 1000 - Date.now()) / 60000);
    return `${v} <span class="muted">(${d.toLocaleString('pt-BR')}${k === 'exp' ? `, ${mins >= 0 ? `expira em ${mins} min` : 'EXPIRADO'}` : ''})</span>`;
  }
  return `<code>${wesc(typeof v === 'object' ? JSON.stringify(v) : v)}</code>`;
};

const Widgets = {
  // -------------------------------------------------------------------------
  // Laboratório OAuth 2.0 / OIDC contra o IdP simulado
  // -------------------------------------------------------------------------
  async oauthLab(root, s) {
    const d = await getDir();
    const flow = s.flow;
    const origin = location.origin;
    const ep = d.endpoints;

    if (flow === 'authcode') {
      const spa = d.apps.find((a) => a.kind === 'spa');
      const cb = JSON.parse(sessionStorage.getItem('oauth_cb') || 'null');
      const pending = JSON.parse(sessionStorage.getItem('oauth_pending') || 'null');
      root.innerHTML = `
        ${challengeBox('authcode')}${challengeBox('graph-me')}${challengeBox('graph-403-delegated')}
        <div class="lab-step"><h3>1 · Montar a requisição de autorização (no navegador)</h3>
          <div class="form-grid">
            <label>client_id <input id="cid" value="${spa.clientId}"></label>
            <label>redirect_uri <input id="ruri" value="${origin}${spa.redirectPath}"></label>
            <label class="span2">scope <input id="scope" value="openid profile email offline_access User.Read"></label>
          </div>
          <p class="muted">PKCE: o app gera um <b>code_verifier</b> secreto e envia só o hash (<b>code_challenge</b>). Depois prova que é o mesmo app ao trocar o code.</p>
          <div class="kv"><span>code_verifier</span><code id="ver"></code><span>code_challenge (S256)</span><code id="chal"></code><span>state</span><code id="state"></code><span>nonce</span><code id="nonce"></code></div>
          <pre class="code url" id="url"></pre>
          <button class="btn" id="go">Ir para o login →</button>
          <p class="muted">Dica: depois tente mudar o <code>redirect_uri</code> ou o <code>client_id</code> e veja os erros AADSTS50011 / AADSTS700016. Com <code>User.Read.All</code> no escopo e a conta da Ana você verá o bloqueio de consentimento de admin.</p>
        </div>
        <div class="lab-step" id="s2"></div>
        <div class="lab-step" id="s3"></div>`;

      let verifier = randStr(32), state = randStr(12), nonce = randStr(12), challenge = '';
      const build = async () => {
        challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
        W$('#ver', root).textContent = verifier; W$('#chal', root).textContent = challenge;
        W$('#state', root).textContent = state; W$('#nonce', root).textContent = nonce;
        const u = new URL(ep.authorize);
        Object.entries({ client_id: W$('#cid', root).value, response_type: 'code', redirect_uri: W$('#ruri', root).value, scope: W$('#scope', root).value, state, nonce, code_challenge: challenge, code_challenge_method: 'S256', response_mode: 'query' }).forEach(([k, v]) => u.searchParams.set(k, v));
        W$('#url', root).innerHTML = wesc(u.toString()).replace(/([?&])([a-z_]+)=/g, '$1<b>$2</b>=');
        return u.toString();
      };
      await build();
      W$$('input', root).forEach((i) => i.oninput = build);
      W$('#go', root).onclick = async () => {
        const url = await build();
        sessionStorage.setItem('oauth_pending', JSON.stringify({ verifier, state, nonce, clientId: W$('#cid', root).value, redirectUri: W$('#ruri', root).value }));
        sessionStorage.removeItem('oauth_cb');
        sessionStorage.setItem('oauth_return', location.hash);
        location.href = url;
      };

      if (cb && pending) {
        const s2 = W$('#s2', root);
        if (cb.error) {
          s2.innerHTML = `<h3>2 · Resposta no redirect_uri</h3><div class="bad-box"><b>${wesc(cb.error)}</b>: ${wesc(cb.error_description)}</div>`;
        } else {
          const stateOk = cb.state === pending.state;
          s2.innerHTML = `<h3>2 · O IdP redirecionou de volta com um <i>authorization code</i></h3>
            <pre class="code">${wesc(cb.rawUrl)}</pre>
            <div class="kv"><span>code</span><code>${wesc(cb.code.slice(0, 24))}…</code><span>state confere?</span><b>${stateOk ? '✅ sim — protege contra CSRF' : '❌ NÃO — rejeite a resposta!'}</b></div>
            <p>O code sozinho não dá acesso a nada. Agora o app troca o code + <b>code_verifier</b> por tokens no endpoint <code>/token</code> (back-channel).</p>
            <pre class="code">POST ${wesc(ep.token)}
Content-Type: application/x-www-form-urlencoded

grant_type=authorization_code&client_id=${wesc(pending.clientId)}&code=${wesc(cb.code.slice(0, 12))}…&redirect_uri=${wesc(pending.redirectUri)}&code_verifier=${wesc(pending.verifier)}</pre>
            <button class="btn" id="redeem">Trocar code por tokens</button>
            <button class="btn ghost" id="redeemBad">Simular atacante (sem code_verifier)</button>
            <div id="tok"></div>`;
          const redeem = async (withVerifier) => {
            const data = { grant_type: 'authorization_code', client_id: pending.clientId, code: cb.code, redirect_uri: pending.redirectUri };
            if (withVerifier) data.code_verifier = pending.verifier;
            const res = await postForm(ep.token, data);
            W$('#tok', root).innerHTML = httpBlock('Resposta do /token', res);
            if (res.status === 200) {
              sessionStorage.removeItem('oauth_cb');
              saveToken('access_token (auth code)', res.body.access_token);
              if (res.body.id_token) saveToken('id_token (auth code)', res.body.id_token);
              if (res.body.refresh_token) sessionStorage.setItem('lab_refresh', JSON.stringify({ rt: res.body.refresh_token, clientId: pending.clientId }));
              Lab.solve('authcode');
              const at = decodeJwt(res.body.access_token).payload;
              W$('#s3', root).innerHTML = `<h3>3 · Usar o access token na API</h3>
                <p>Token recebido para <b>${wesc(at.name)}</b> com escopos <code>${wesc(at.scp)}</code> e amr <code>${wesc(JSON.stringify(at.amr))}</code>. Abra o módulo <a href="${challengeHref('jwt-decode')}">Tokens JWT</a> para inspecioná-lo.</p>
                <button class="btn" id="me">GET /me</button> <button class="btn ghost" id="users">GET /users</button> <button class="btn ghost" id="noauth">GET /me sem token</button>
                <div id="api"></div>`;
              W$('#me', root).onclick = async () => { const r = await callGraph('/me', res.body.access_token); W$('#api', root).innerHTML = httpBlock('GET /graph/v1.0/me', r); if (r.status === 200) Lab.solve('graph-me'); };
              W$('#users', root).onclick = async () => { const r = await callGraph('/users', res.body.access_token); W$('#api', root).innerHTML = httpBlock('GET /graph/v1.0/users', r); if (r.status === 403) Lab.solve('graph-403-delegated'); };
              W$('#noauth', root).onclick = async () => { const r = await callGraph('/me'); W$('#api', root).innerHTML = httpBlock('GET /graph/v1.0/me (sem Authorization)', r); };
            }
          };
          W$('#redeem', root).onclick = () => redeem(true);
          W$('#redeemBad', root).onclick = () => redeem(false);
        }
      }
      refreshChallengeBadges();
    }

    if (flow === 'client') {
      const daemons = d.apps.filter((a) => a.kind === 'confidential');
      root.innerHTML = `
        ${challengeBox('client-cred')}${challengeBox('graph-403-app')}${challengeBox('graph-users-app')}
        <div class="lab-step"><h3>1 · Pedir um token de aplicativo</h3>
          <div class="form-grid">
            <label>App <select id="app">${daemons.map((a) => `<option value="${a.clientId}">${wesc(a.name)}</option>`).join('')}</select></label>
            <label>client_id <input id="cid"></label>
            <label class="span2">client_secret <input id="sec" placeholder="cole o VALOR do segredo (veja a página Tenant do lab)"></label>
            <label class="span2">scope <input id="scope" value="https://graph.microsoft.com/.default"></label>
          </div>
          <button class="btn ghost" id="fill">Preencher segredo correto</button>
          <pre class="code" id="curl"></pre>
          <button class="btn" id="req">Enviar POST /token</button>
          <div id="tok"></div>
        </div>
        <div class="lab-step" id="s2"></div>`;
      const sync = () => {
        W$('#cid', root).value = W$('#app', root).value;
        W$('#curl', root).textContent = `curl -s -X POST ${ep.token} \\\n  -d grant_type=client_credentials \\\n  -d client_id=${W$('#cid', root).value} \\\n  -d "client_secret=${W$('#sec', root).value || '<segredo>'}" \\\n  -d "scope=${W$('#scope', root).value}"`;
      };
      W$('#app', root).onchange = () => { W$('#sec', root).value = ''; sync(); };
      W$$('input', root).forEach((i) => i.oninput = sync);
      W$('#fill', root).onclick = () => { W$('#sec', root).value = daemons.find((a) => a.clientId === W$('#app', root).value).secret; sync(); };
      sync();
      W$('#req', root).onclick = async () => {
        const res = await postForm(ep.token, { grant_type: 'client_credentials', client_id: W$('#cid', root).value, client_secret: W$('#sec', root).value, scope: W$('#scope', root).value });
        W$('#tok', root).innerHTML = httpBlock('Resposta do /token', res);
        if (res.status !== 200) return;
        Lab.solve('client-cred');
        saveToken(`access_token (app: ${W$('#app', root).selectedOptions[0].text})`, res.body.access_token);
        const p = decodeJwt(res.body.access_token).payload;
        W$('#s2', root).innerHTML = `<h3>2 · Chamar a API como aplicativo</h3>
          <div class="kv"><span>idtyp</span><code>${wesc(p.idtyp)}</code><span>roles</span><code>${wesc(JSON.stringify(p.roles || []))}</code><span>scp</span><code>${p.scp ? wesc(p.scp) : '(ausente — não há usuário)'}</code></div>
          <button class="btn" id="users">GET /users</button> <button class="btn ghost" id="me">GET /me</button><div id="api"></div>`;
        W$('#users', root).onclick = async () => {
          const r = await callGraph('/users', res.body.access_token);
          W$('#api', root).innerHTML = httpBlock('GET /graph/v1.0/users', r);
          if (r.status === 200) Lab.solve('graph-users-app');
          if (r.status === 403) Lab.solve('graph-403-app');
        };
        W$('#me', root).onclick = async () => { W$('#api', root).innerHTML = httpBlock('GET /graph/v1.0/me', await callGraph('/me', res.body.access_token)); };
      };
      refreshChallengeBadges();
    }

    if (flow === 'device') {
      const cli = d.apps.find((a) => a.flows.includes('device_code'));
      root.innerHTML = `
        ${challengeBox('device-code')}
        <div class="lab-step"><h3>1 · O dispositivo (sem navegador) pede um código</h3>
          <pre class="code">curl -s -X POST ${wesc(ep.devicecode)} \\\n  -d client_id=${cli.clientId} \\\n  -d "scope=openid profile offline_access User.Read"</pre>
          <button class="btn" id="start">Iniciar device code</button>
          <div id="dc"></div></div>
        <div class="lab-step" id="poll"></div>`;
      let timer;
      W$('#start', root).onclick = async () => {
        clearInterval(timer);
        const res = await postForm(ep.devicecode, { client_id: cli.clientId, scope: 'openid profile offline_access User.Read' });
        W$('#dc', root).innerHTML = httpBlock('Resposta do /devicecode', res);
        if (res.status !== 200) return;
        const b = res.body;
        W$('#poll', root).innerHTML = `<h3>2 · O usuário autentica em OUTRO dispositivo</h3>
          <div class="devicecode"><div>Abra <a href="${wesc(b.verification_uri)}" target="_blank">${wesc(b.verification_uri)}</a> e digite:</div><div class="ucode">${wesc(b.user_code)}</div></div>
          <h3>3 · Enquanto isso, o app faz polling no /token a cada ${b.interval}s</h3><pre class="code" id="log"></pre><div id="final"></div>`;
        const log = W$('#log', root);
        const poll = async () => {
          if (!document.body.contains(root)) return clearInterval(timer);
          const r = await postForm(ep.token, { grant_type: 'urn:ietf:params:oauth:grant-type:device_code', client_id: cli.clientId, device_code: b.device_code });
          const line = `${new Date().toLocaleTimeString('pt-BR')}  HTTP ${r.status}  ${r.body.error || 'access_token recebido!'}`;
          log.textContent = (log.textContent + '\n' + line).trim();
          if (r.status === 200 || ['expired_token', 'access_denied'].includes(r.body.error)) {
            clearInterval(timer);
            W$('#final', root).innerHTML = httpBlock('Resposta final', r);
            if (r.status === 200) { Lab.solve('device-code'); saveToken('access_token (device code)', r.body.access_token); }
          }
        };
        timer = setInterval(poll, b.interval * 1000);
      };
      refreshChallengeBadges();
    }

    if (flow === 'refresh') {
      root.innerHTML = `${challengeBox('refresh')}
        <div class="lab-step"><p>Refresh tokens permitem obter novos access tokens sem nova interação do usuário (enquanto a sessão for válida e o Acesso Condicional permitir). Eles são <b>rotacionados</b>: cada uso devolve um novo e invalida o anterior.</p>
        <div id="rt"></div><button class="btn" id="use">Usar refresh token</button> <button class="btn ghost" id="reuse">Reusar o refresh token antigo</button><div id="out"></div></div>`;
      let old = null;
      const show = () => {
        const st = JSON.parse(sessionStorage.getItem('lab_refresh') || 'null');
        W$('#rt', root).innerHTML = st ? `<div class="kv"><span>refresh_token atual</span><code>${wesc(st.rt.slice(0, 32))}…</code></div>` : '<div class="bad-box">Nenhum refresh token ainda. Faça primeiro o laboratório Authorization Code com o escopo <code>offline_access</code>.</div>';
        return st;
      };
      show();
      W$('#use', root).onclick = async () => {
        const st = show(); if (!st) return;
        const res = await postForm(d.endpoints.token, { grant_type: 'refresh_token', client_id: st.clientId, refresh_token: st.rt });
        W$('#out', root).innerHTML = httpBlock('POST /token (refresh_token)', res);
        if (res.status === 200) { old = st.rt; sessionStorage.setItem('lab_refresh', JSON.stringify({ rt: res.body.refresh_token, clientId: st.clientId })); saveToken('access_token (refresh)', res.body.access_token); Lab.solve('refresh'); show(); }
      };
      W$('#reuse', root).onclick = async () => {
        const st = show(); if (!st || !old) { W$('#out', root).innerHTML = '<p class="muted">Use o refresh token pelo menos uma vez antes.</p>'; return; }
        W$('#out', root).innerHTML = httpBlock('POST /token (refresh_token ANTIGO)', await postForm(d.endpoints.token, { grant_type: 'refresh_token', client_id: st.clientId, refresh_token: old }));
      };
      refreshChallengeBadges();
    }
  },

  // -------------------------------------------------------------------------
  // Inspetor de JWT
  // -------------------------------------------------------------------------
  jwt(root) {
    const tokens = JSON.parse(sessionStorage.getItem('lab_tokens') || '{}');
    root.innerHTML = `${challengeBox('jwt-decode')}${challengeBox('jwt-tamper')}
      <div class="lab-step">
        <div class="row-wrap">${Object.keys(tokens).length ? Object.keys(tokens).map((k) => `<button class="chip" data-k="${wesc(k)}">${wesc(k)}</button>`).join('') : '<span class="muted">Você ainda não gerou tokens. Faça os laboratórios do Módulo 4 ou cole um token abaixo.</span>'}</div>
        <textarea id="tok" rows="4" placeholder="Cole aqui um JWT (eyJ…)"></textarea>
        <button class="btn" id="dec">Decodificar</button> <button class="btn ghost" id="ver">Validar assinatura no servidor</button> <button class="btn ghost" id="tamper">Adulterar o payload</button>
        <div id="colored"></div><div id="verify"></div><div id="out"></div>
      </div>`;
    const ta = W$('#tok', root);
    W$$('.chip', root).forEach((c) => c.onclick = () => { ta.value = tokens[c.dataset.k]; run(); });
    const run = () => {
      W$('#verify', root).innerHTML = '';
      try {
        const t = decodeJwt(ta.value);
        const [h, p, sg] = ta.value.trim().split('.');
        W$('#colored', root).innerHTML = `<pre class="code jwt"><span class="jh">${wesc(h)}</span>.<span class="jp">${wesc(p)}</span>.<span class="js">${wesc(sg)}</span></pre>`;
        const table = (o) => `<table class="table claims">${Object.entries(o).map(([k, v]) => `<tr><td><code>${wesc(k)}</code></td><td>${fmtClaim(k, v)}</td><td class="muted">${wesc(CLAIMS[k] || '')}</td></tr>`).join('')}</table>`;
        const kind = t.payload.idtyp === 'app' ? 'Access token de APLICATIVO (sem usuário)' : !t.payload.scp ?'ID token (prova de autenticação para o próprio app — não envie para APIs!)' : 'Access token DELEGADO (app agindo em nome de um usuário)';
        W$('#out', root).innerHTML = `<div class="ok-box">🔎 ${kind}</div>
          <div class="cols"><div><h3 class="jh-t">Header</h3>${table(t.header)}</div></div>
          <h3 class="jp-t">Payload (claims)</h3>${table(t.payload)}
          <h3 class="js-t">Assinatura</h3><p class="muted">Assinatura RS256 com a chave privada do IdP. Qualquer um valida com a chave pública publicada em <a href="${location.origin}/${t.payload.tid}/discovery/v2.0/keys" target="_blank">JWKS</a> (procure o kid <code>${wesc(t.header.kid)}</code>). <b>Decodificar ≠ validar</b>: o conteúdo é só Base64URL, qualquer um lê.</p>`;
        Lab.solve('jwt-decode');
      } catch (e) {
        W$('#out', root).innerHTML = `<div class="bad-box">${wesc(e.message)}</div>`;
      }
    };
    W$('#dec', root).onclick = run;
    W$('#ver', root).onclick = async () => {
      const r = await fetch('/api/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: ta.value.trim() }) }).then((x) => x.json());
      W$('#verify', root).innerHTML = r.ok ? '<div class="ok-box">✅ Assinatura válida e token dentro da validade.</div>' : `<div class="bad-box">❌ ${wesc(r.reason)}</div>`;
      if (!r.ok && ta.dataset.tampered === '1') Lab.solve('jwt-tamper');
    };
    W$('#tamper', root).onclick = () => {
      try {
        const [h, , sg] = ta.value.trim().split('.');
        const t = decodeJwt(ta.value);
        t.payload.name = 'Hacker Malicioso';
        t.payload.scp = (t.payload.scp ? t.payload.scp + ' ' : '') + 'Directory.ReadWrite.All';
        t.payload.wids = ['62e90394-69f5-4237-9190-012177145e10'];
        ta.value = `${h}.${encodePart(t.payload)}.${sg}`;
        ta.dataset.tampered = '1';
        run();
        W$('#verify', root).innerHTML = '<div class="bad-box">Payload adulterado: nome trocado, escopo Directory.ReadWrite.All e Global Admin adicionados. Agora clique em <b>Validar assinatura no servidor</b>.</div>';
      } catch { W$('#out', root).innerHTML = '<div class="bad-box">Carregue um token válido primeiro.</div>'; }
    };
    ta.oninput = () => { ta.dataset.tampered = ''; };
    refreshChallengeBadges();
  },

  // -------------------------------------------------------------------------
  // Simulador de Acesso Condicional
  // -------------------------------------------------------------------------
  caSim(root) {
    const KEY = 'entra-lab-ca-policies';
    const USERS = {
      ana: { label: 'Ana (Vendas)', groups: ['Vendas'], admin: false, guest: false },
      bruno: { label: 'Bruno (TI · Helpdesk Admin)', groups: ['TI'], admin: true, guest: false },
      carla: { label: 'Carla (Admins · Global Admin)', groups: ['TI', 'Admins'], admin: true, guest: false },
      emergencia: { label: 'Conta de emergência (break-glass)', groups: [], admin: true, guest: false },
      joao: { label: 'João (convidado B2B)', groups: [], admin: false, guest: true },
    };
    const OPT = {
      include: { all: 'Todos os usuários', admins: 'Funções de administrador', guests: 'Convidados (B2B)', 'group:Vendas': 'Grupo Vendas', 'group:TI': 'Grupo TI', 'group:Admins': 'Grupo Admins' },
      exclude: { emergencia: 'Conta de emergência', 'group:Admins': 'Grupo Admins', guests: 'Convidados' },
      app: { all: 'Todos os recursos', office: 'Office 365', portal: 'Portal Vendas', azure: 'Azure Management' },
      client: { any: 'Qualquer', legacy: 'Somente legados (IMAP/POP/SMTP/EAS)', modern: 'Navegador + apps modernos' },
      location: { any: 'Qualquer local', untrusted: 'Fora de locais confiáveis' },
      platform: { any: 'Qualquer', Windows: 'Windows', macOS: 'macOS', iOS: 'iOS', Android: 'Android' },
      risk: { any: 'Não configurado', medium: 'Médio ou alto', high: 'Alto' },
      grant: { block: '⛔ Bloquear acesso', mfa: '🔑 Exigir MFA', compliant: '💻 Exigir dispositivo em conformidade', 'mfa|compliant': 'MFA OU dispositivo em conformidade', 'mfa+compliant': 'MFA E dispositivo em conformidade' },
      state: { on: 'Ativada', report: 'Somente relatório', off: 'Desativada' },
    };
    const seed = [{ id: 1, name: 'EXEMPLO — Exigir MFA para administradores', state: 'report', include: 'admins', exclude: [], app: 'all', client: 'any', location: 'any', platform: 'any', risk: 'any', grant: 'mfa' }];
    let policies = JSON.parse(localStorage.getItem(KEY) || 'null') || seed;
    const save = () => localStorage.setItem(KEY, JSON.stringify(policies));

    const userIn = (u, sel) => sel === 'all' || (sel === 'admins' && USERS[u].admin) || (sel === 'guests' && USERS[u].guest) || (sel.startsWith('group:') && USERS[u].groups.includes(sel.slice(6))) || sel === u;
    const RISK = { none: 0, low: 1, medium: 2, high: 3 };

    function matches(p, sc) {
      if (!userIn(sc.user, p.include)) return 'usuário não está no escopo';
      const ex = p.exclude.find((e) => userIn(sc.user, e));
      if (ex) return `usuário excluído (${OPT.exclude[ex]})`;
      if (p.app !== 'all' && p.app !== sc.app) return 'recurso não está no escopo';
      if (p.client === 'legacy' && sc.client !== 'legacy') return 'não é autenticação legada';
      if (p.client === 'modern' && sc.client === 'legacy') return 'é autenticação legada';
      if (p.location === 'untrusted' && sc.location === 'trusted') return 'local confiável';
      if (p.platform !== 'any' && p.platform !== sc.platform) return 'plataforma diferente';
      if (p.risk === 'medium' && RISK[sc.risk] < 2) return 'risco abaixo de médio';
      if (p.risk === 'high' && RISK[sc.risk] < 3) return 'risco abaixo de alto';
      return null;
    }

    function evaluate(sc, set = policies, states = ['on']) {
      const applied = [], detail = [];
      for (const p of set) {
        if (!states.includes(p.state)) { detail.push({ p, why: p.state === 'off' ? 'política desativada' : 'somente relatório (não aplica)' }); continue; }
        const why = matches(p, sc);
        detail.push({ p, why });
        if (!why) applied.push(p);
      }
      let outcome = 'granted';
      const reasons = [];
      if (applied.some((p) => p.grant === 'block')) { outcome = 'block'; reasons.push('Uma política de bloqueio se aplica — bloqueio sempre vence.'); }
      else {
        let needMfa = false;
        for (const p of applied) {
          if (p.grant === 'mfa') needMfa = true;
          if (p.grant === 'compliant' && !sc.compliant) { outcome = 'block'; reasons.push(`"${p.name}": dispositivo não está em conformidade.`); }
          if (p.grant === 'mfa+compliant') { needMfa = true; if (!sc.compliant) { outcome = 'block'; reasons.push(`"${p.name}": exige dispositivo em conformidade.`); } }
          if (p.grant === 'mfa|compliant' && !sc.compliant) needMfa = true;
        }
        if (outcome !== 'block' && needMfa) { outcome = 'mfa'; reasons.push('Todas as políticas aplicadas precisam ser satisfeitas: o usuário fará MFA.'); }
        if (outcome === 'granted') reasons.push(applied.length ? 'Os controles exigidos já estão satisfeitos.' : 'Nenhuma política se aplica — acesso só com a autenticação primária. (Isso é um gap de segurança?)');
      }
      return { outcome, reasons, applied, detail };
    }

    const CHALS = [
      { id: 'ca-legacy', tests: [
        { sc: { user: 'ana', app: 'office', client: 'legacy', location: 'trusted', platform: 'Windows', risk: 'none', compliant: false }, expect: 'block' },
        { sc: { user: 'bruno', app: 'office', client: 'legacy', location: 'untrusted', platform: 'Android', risk: 'none', compliant: false }, expect: 'block' },
        { sc: { user: 'ana', app: 'office', client: 'browser', location: 'trusted', platform: 'Windows', risk: 'none', compliant: false }, expect: 'granted' } ] },
      { id: 'ca-admin-mfa', tests: [
        { sc: { user: 'carla', app: 'azure', client: 'browser', location: 'trusted', platform: 'Windows', risk: 'none', compliant: true }, expect: 'mfa' },
        { sc: { user: 'bruno', app: 'office', client: 'browser', location: 'trusted', platform: 'Windows', risk: 'none', compliant: true }, expect: 'mfa' },
        { sc: { user: 'ana', app: 'office', client: 'browser', location: 'trusted', platform: 'Windows', risk: 'none', compliant: false }, expect: 'granted' } ] },
      { id: 'ca-risk', tests: [
        { sc: { user: 'ana', app: 'portal', client: 'browser', location: 'trusted', platform: 'Windows', risk: 'high', compliant: false }, expect: 'block' },
        { sc: { user: 'ana', app: 'portal', client: 'browser', location: 'trusted', platform: 'Windows', risk: 'none', compliant: false }, expect: 'granted' } ] },
      { id: 'ca-location', tests: [
        { sc: { user: 'ana', app: 'portal', client: 'browser', location: 'untrusted', platform: 'iOS', risk: 'none', compliant: false }, expect: 'mfa' },
        { sc: { user: 'joao', app: 'portal', client: 'browser', location: 'untrusted', platform: 'macOS', risk: 'none', compliant: false }, expect: 'mfa' },
        { sc: { user: 'ana', app: 'portal', client: 'browser', location: 'trusted', platform: 'iOS', risk: 'none', compliant: false }, expect: 'granted' } ] },
      { id: 'ca-breakglass', tests: [
        { sc: { user: 'emergencia', app: 'azure', client: 'browser', location: 'untrusted', platform: 'Windows', risk: 'high', compliant: false }, expect: 'granted' },
        { sc: { user: 'emergencia', app: 'office', client: 'legacy', location: 'trusted', platform: 'Windows', risk: 'none', compliant: false }, expect: 'granted' },
        { sc: { user: 'ana', app: 'office', client: 'legacy', location: 'trusted', platform: 'Windows', risk: 'none', compliant: false }, expect: 'block' },
        { sc: { user: 'carla', app: 'azure', client: 'browser', location: 'trusted', platform: 'Windows', risk: 'none', compliant: true }, expect: 'mfa' } ] },
    ];
    const OUT = { granted: '✅ Acesso concedido', mfa: '🔑 MFA exigido', block: '⛔ Bloqueado' };
    const scLabel = (sc) => `${USERS[sc.user].label} → ${OPT.app[sc.app]}, ${sc.client === 'legacy' ? 'cliente legado' : 'navegador'}, ${sc.location === 'trusted' ? 'escritório' : 'fora da rede'}, ${sc.platform}, risco ${({ none: 'nenhum', low: 'baixo', medium: 'médio', high: 'alto' })[sc.risk]}${sc.compliant ? ', disp. conforme' : ''}`;

    const sel = (name, opts, val) => `<select name="${name}">${Object.entries(opts).map(([k, v]) => `<option value="${k}" ${k === val ? 'selected' : ''}>${wesc(v)}</option>`).join('')}</select>`;

    root.innerHTML = `
      <div class="ca">
        <div class="ca-col">
          <div class="ca-head"><h3>📋 Políticas</h3><button class="btn" id="new">+ Nova política</button></div>
          <div id="plist"></div>
          <div id="editor"></div>
        </div>
        <div class="ca-col">
          <h3>🔍 What If — simular uma entrada</h3>
          <div class="form-grid" id="whatif">
            <label>Usuário ${sel('user', Object.fromEntries(Object.entries(USERS).map(([k, v]) => [k, v.label])), 'ana')}</label>
            <label>Recurso ${sel('app', { office: 'Office 365', portal: 'Portal Vendas', azure: 'Azure Management' }, 'office')}</label>
            <label>Cliente ${sel('client', { browser: 'Navegador / app moderno', legacy: 'Legado (IMAP/POP/SMTP)' }, 'browser')}</label>
            <label>Local ${sel('location', { trusted: 'Escritório (confiável)', untrusted: 'Fora da rede' }, 'trusted')}</label>
            <label>Plataforma ${sel('platform', { Windows: 'Windows', macOS: 'macOS', iOS: 'iOS', Android: 'Android' }, 'Windows')}</label>
            <label>Risco de entrada ${sel('risk', { none: 'Nenhum', low: 'Baixo', medium: 'Médio', high: 'Alto' }, 'none')}</label>
            <label class="check"><input type="checkbox" name="compliant"> Dispositivo em conformidade (Intune)</label>
          </div>
          <div id="result"></div>
        </div>
      </div>
      <h3>🎯 Desafios — monte políticas que passem nos testes</h3>
      <p class="muted">Os testes usam apenas políticas <b>Ativadas</b>. Desafios resolvidos continuam valendo mesmo que você altere as políticas depois — mas tente deixar <b>todos</b> passando ao mesmo tempo, como num tenant real.</p>
      <div id="chals"></div>`;

    const renderList = () => {
      W$('#plist', root).innerHTML = policies.length ? policies.map((p) => `
        <div class="policy ${p.state}"><div class="policy-h"><b>${wesc(p.name)}</b><span class="tag ${p.state}">${OPT.state[p.state]}</span></div>
        <div class="policy-s">👤 ${OPT.include[p.include]}${p.exclude.length ? ` <span class="muted">exceto ${p.exclude.map((e) => OPT.exclude[e]).join(', ')}</span>` : ''} · 📦 ${OPT.app[p.app]}
        ${p.client !== 'any' ? ` · 🖥️ ${OPT.client[p.client]}` : ''}${p.location !== 'any' ? ` · 📍 ${OPT.location[p.location]}` : ''}${p.platform !== 'any' ? ` · 📱 ${p.platform}` : ''}${p.risk !== 'any' ? ` · ⚠️ risco ${OPT.risk[p.risk]}` : ''}
        → <b>${OPT.grant[p.grant]}</b></div>
        <div class="policy-a"><button class="link" data-edit="${p.id}">editar</button> <button class="link" data-del="${p.id}">excluir</button></div></div>`).join('') : '<p class="muted">Nenhuma política. Sem políticas, qualquer senha válida dá acesso a tudo.</p>';
      W$$('[data-edit]', root).forEach((b) => b.onclick = () => edit(policies.find((p) => p.id === +b.dataset.edit)));
      W$$('[data-del]', root).forEach((b) => b.onclick = () => { policies = policies.filter((p) => p.id !== +b.dataset.del); save(); refresh(); });
    };

    const edit = (p) => {
      const isNew = !p;
      p = p || { id: Date.now(), name: '', state: 'on', include: 'all', exclude: [], app: 'all', client: 'any', location: 'any', platform: 'any', risk: 'any', grant: 'mfa' };
      const ed = W$('#editor', root);
      ed.innerHTML = `<div class="policy-edit"><h4>${isNew ? 'Nova política' : 'Editar política'}</h4>
        <div class="form-grid">
          <label class="span2">Nome <input name="name" value="${wesc(p.name)}" placeholder="ex.: CA001 — Bloquear autenticação legada"></label>
          <label>Usuários — incluir ${sel('include', OPT.include, p.include)}</label>
          <div class="lbl">Usuários — excluir ${Object.entries(OPT.exclude).map(([k, v]) => `<label class="check"><input type="checkbox" name="exclude" value="${k}" ${p.exclude.includes(k) ? 'checked' : ''}> ${v}</label>`).join('')}</div>
          <label>Recursos (apps) ${sel('app', OPT.app, p.app)}</label>
          <label>Condição: apps cliente ${sel('client', OPT.client, p.client)}</label>
          <label>Condição: local ${sel('location', OPT.location, p.location)}</label>
          <label>Condição: plataforma ${sel('platform', OPT.platform, p.platform)}</label>
          <label>Condição: risco de entrada ${sel('risk', OPT.risk, p.risk)}</label>
          <label>Conceder / bloquear ${sel('grant', OPT.grant, p.grant)}</label>
          <label>Estado ${sel('state', OPT.state, p.state)}</label>
        </div>
        <button class="btn" id="savep">Salvar</button> <button class="btn ghost" id="cancel">Cancelar</button></div>`;
      W$('#cancel', ed).onclick = () => { ed.innerHTML = ''; };
      W$('#savep', ed).onclick = () => {
        const v = (n) => W$(`[name=${n}]`, ed).value;
        const np = { id: p.id, name: v('name') || 'Política sem nome', include: v('include'), exclude: W$$('[name=exclude]:checked', ed).map((c) => c.value), app: v('app'), client: v('client'), location: v('location'), platform: v('platform'), risk: v('risk'), grant: v('grant'), state: v('state') };
        policies = isNew ? [...policies, np] : policies.map((x) => (x.id === p.id ? np : x));
        save(); ed.innerHTML = ''; refresh();
      };
      ed.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };

    const renderWhatIf = () => {
      const f = W$('#whatif', root);
      const sc = Object.fromEntries(['user', 'app', 'client', 'location', 'platform', 'risk'].map((n) => [n, W$(`[name=${n}]`, f).value]));
      sc.compliant = W$('[name=compliant]', f).checked;
      const r = evaluate(sc);
      const rep = evaluate(sc, policies, ['report']);
      W$('#result', root).innerHTML = `<div class="ca-result ${r.outcome}">${OUT[r.outcome]}</div>
        <ul class="reasons">${r.reasons.map((x) => `<li>${wesc(x)}</li>`).join('')}</ul>
        <table class="table small">${r.detail.map(({ p, why }) => `<tr><td>${why ? '⚪' : '🟢'}</td><td>${wesc(p.name)}</td><td class="muted">${why ? 'Não aplicada: ' + wesc(why) : 'Aplicada → ' + OPT.grant[p.grant]}</td></tr>`).join('')}</table>
        ${rep.applied.length ? `<div class="note">📝 Somente relatório: se ativadas, ${rep.applied.map((p) => `"${wesc(p.name)}"`).join(', ')} resultariam em <b>${OUT[rep.outcome]}</b>. Use este modo para medir impacto antes de ativar.</div>` : ''}`;
    };

    const renderChals = () => {
      W$('#chals', root).innerHTML = CHALS.map((c) => {
        const res = c.tests.map((t) => ({ ...t, got: evaluate(t.sc).outcome }));
        const pass = res.every((t) => t.got === t.expect);
        if (pass) Lab.solve(c.id);
        return `<div class="ca-chal ${pass ? 'pass' : ''}">${challengeBox(c.id)}
          <table class="table small">${res.map((t) => `<tr><td>${t.got === t.expect ? '✅' : '❌'}</td><td>${wesc(scLabel(t.sc))}</td><td>esperado: ${OUT[t.expect]}</td><td>obtido: ${OUT[t.got]}</td></tr>`).join('')}</table></div>`;
      }).join('');
      refreshChallengeBadges();
    };

    const refresh = () => { renderList(); renderWhatIf(); renderChals(); };
    W$('#new', root).onclick = () => edit(null);
    W$$('#whatif select, #whatif input', root).forEach((i) => i.onchange = renderWhatIf);
    refresh();
  },

  // -------------------------------------------------------------------------
  // Sign-in logs
  // -------------------------------------------------------------------------
  async signins(root, s) {
    const load = async () => {
      const logs = await fetch('/api/signins').then((r) => r.json());
      if (logs.some((l) => l.result === 'Falha')) Lab.solve('signin-fail');
      root.innerHTML = `${s && s.challenge ? challengeBox('signin-fail') : ''}<button class="btn ghost" id="reload">↻ Atualizar</button>
        <table class="table small"><thead><tr><th>Data/hora</th><th>Usuário</th><th>Aplicativo</th><th>IP</th><th>Local</th><th>Status</th><th>Código</th><th>Detalhe</th></tr></thead><tbody>
        ${logs.length ? logs.map((l) => `<tr class="${l.result === 'Falha' ? 'fail' : l.result === 'Sucesso' && l.ip !== '10.0.0.15' ? 'pwned' : ''}"><td>${new Date(l.time).toLocaleString('pt-BR')}</td><td>${wesc(l.user)}</td><td>${wesc(l.app)}</td><td><code>${wesc(l.ip)}</code></td><td>${wesc(l.location)}</td><td>${wesc(l.result)}</td><td><code>${wesc(l.code)}</code></td><td>${wesc(l.detail)}</td></tr>`).join('') : '<tr><td colspan="8" class="muted">Nenhuma entrada ainda. Faça um login nos laboratórios.</td></tr>'}</tbody></table>`;
      W$('#reload', root).onclick = load;
      if (window.refreshChallengeBadges) refreshChallengeBadges();
    };
    await load();
  },

  // -------------------------------------------------------------------------
  // Demonstração AiTM (adversary-in-the-middle) — 100% local, nada é enviado
  // -------------------------------------------------------------------------
  aitmDemo(root) {
    root.innerHTML = `${challengeBox('aitm-demo')}${challengeBox('aitm-passkey')}
      <div class="note">🔒 Simulação totalmente local: nada do que você digitar sai desta página. Mesmo assim, use a conta do lab (<code>bruno.lima@contoso-lab.local</code>) — nunca uma senha real.</div>
      <div class="mode-row"><b>Método da vítima:</b>
        <label class="check"><input type="radio" name="am" value="push" checked> Senha + push no app autenticador</label>
        <label class="check"><input type="radio" name="am" value="passkey"> Passkey (FIDO2)</label>
        <button class="btn ghost" id="reset">↺ Reiniciar</button></div>
      <div class="split">
        <div class="pane victim"><div class="pane-h">👤 Tela da vítima</div><div id="vs" class="pane-b"></div></div>
        <div class="pane attacker"><div class="pane-h">☠️ Servidor do atacante (proxy reverso)</div><pre id="alog" class="term"></pre><div id="loot" class="loot-inline"></div></div>
      </div>
      <div id="explain"></div>`;
    const vs = W$('#vs', root), alog = W$('#alog', root);
    const mode = () => W$('[name=am]:checked', root).value;
    let timers = [];
    const log = (lines, step = 700) => lines.forEach((l, i) => timers.push(setTimeout(() => { alog.innerHTML += `${l}\n`; alog.scrollTop = 1e9; }, i * step)));
    const loot = (items) => { W$('#loot', root).innerHTML = items.map((x) => `<span class="loot-chip">🔓 ${x}</span>`).join(''); };
    const FAKE = 'login.contoso-lab.local.verify-session.co';
    const browser = (inner) => `<div class="fakebrowser"><div class="urlbar"><span class="lock">🔒</span> https://<b>${FAKE}</b>/oauth2/v2.0/authorize?client_id=…</div><div class="fakepage">${inner}</div></div>`;

    const stepMail = () => {
      timers.forEach(clearTimeout); timers = [];
      alog.innerHTML = ''; loot([]); W$('#explain', root).innerHTML = '';
      log(['$ evilproxy start --phishlet contoso-lab', '[*] proxy escutando em https://' + FAKE, '[*] upstream: https://login.contoso-lab.local (servidor REAL)', '[*] campanha enviada para 1.200 caixas… aguardando cliques'], 300);
      vs.innerHTML = `<div class="mail">
        <div class="mail-h"><b>Equipe de TI</b> &lt;ti@contoso-lab-suporte.co&gt;<br><span class="muted">Para: você · hoje 08:41</span></div>
        <h3>⚠️ Sua senha expira hoje</h3>
        <p>Detectamos que sua senha corporativa expira em <b>2 horas</b>. Para evitar o bloqueio da sua conta e perda de e-mails, confirme sua senha atual.</p>
        <button class="btn" id="click">Manter minha senha atual</button>
        <p class="muted small">Departamento de Tecnologia · Contoso Lab</p></div>`;
      W$('#click', vs).onclick = stepLogin;
    };

    const stepLogin = () => {
      log(['', `[+] vítima conectada de 177.92.10.4 (São Paulo)`, '[*] buscando a página de login REAL e repassando para a vítima…'], 400);
      const pk = mode() === 'passkey';
      vs.innerHTML = browser(`<div class="fakelogin"><div class="brand">◆ Contoso Lab</div><h3>Entrar</h3>
        <input id="u" placeholder="usuário" value="bruno.lima@contoso-lab.local">
        ${pk ? '' : '<input id="p" type="password" placeholder="senha">'}
        <button class="btn" id="go">${pk ? 'Entrar com passkey' : 'Entrar'}</button></div>`);
      W$('#go', vs).onclick = () => {
        const u = W$('#u', vs).value;
        if (pk) return stepPasskey(u);
        const pw = W$('#p', vs).value || '(vazio)';
        log([`[!] CREDENCIAL CAPTURADA  usuário=${wesc(u)}  senha=${wesc(pw)}`, '[*] repassando credencial ao servidor real…', '[*] servidor real pediu MFA → mostrando o desafio para a vítima'], 500);
        loot(['Usuário', 'Senha']);
        timers.push(setTimeout(() => stepPush(u), 1300));
      };
    };

    const stepPush = (u) => {
      vs.innerHTML = browser(`<div class="fakelogin"><div class="brand">◆ Contoso Lab</div><h3>Aprovar solicitação</h3>
        <p>Abra o app autenticador e aprove a entrada de <b>${wesc(u)}</b>.</p>
        <div class="phone mini-phone"><div class="push"><b>Contoso Lab</b><br>Aprovar entrada?<br><span class="muted">${wesc(u)}</span>
        <div class="row-wrap"><button class="btn" id="ok">Aprovar</button><button class="btn ghost" id="no">Negar</button></div></div></div></div>`);
      W$('#no', vs).onclick = () => {
        log(['[-] vítima NEGOU o MFA. Mas a senha já é nossa… vamos tentar MFA fatigue mais tarde.'], 300);
        vs.innerHTML = '<div class="ok-box">Você negou. Bom instinto! Mas repare: o atacante <b>já tem sua senha</b> — o certo agora é reportar e trocá-la. Reinicie e aprove para ver o resto do ataque.</div>';
      };
      W$('#ok', vs).onclick = () => {
        log(['[+] vítima aprovou o MFA (no servidor REAL)', '[!] COOKIE DE SESSÃO CAPTURADO  ESTSAUTH=0.AXkA2f…hT8Q  (válido, MFA já satisfeito)', '[*] redirecionando vítima para o portal real — ela não percebe nada', '', '$ importar-cookie --browser chrome ESTSAUTH=0.AXkA2f…', '[+] logado como ' + wesc(u) + ' SEM senha e SEM MFA', '[+] lendo e-mails… criando regra de encaminhamento para atacante@proton.me'], 650);
        loot(['Usuário', 'Senha', 'Cookie de sessão pós-MFA', 'Caixa de e-mail']);
        vs.innerHTML = `<div class="fakebrowser"><div class="urlbar"><span class="lock">🔒</span> https://<b>portal.contoso-lab.local</b>/inbox</div><div class="fakepage"><h3>📥 Caixa de entrada</h3><p>Bem-vindo, Bruno! Você tem 3 novas mensagens.</p><p class="muted">(A vítima chegou ao site verdadeiro e acha que deu tudo certo.)</p></div></div>`;
        timers.push(setTimeout(() => {
          Lab.solve('aitm-demo');
          W$('#explain', root).innerHTML = `<div class="bad-box"><b>O MFA funcionou — e não adiantou.</b> O proxy ficou "no meio": a vítima fez um MFA real e o atacante levou o <b>cookie de sessão</b> emitido depois dele.</div>
            <div class="defense">🛡️ <b>O que teria impedido:</b><ul>
            <li><b>Passkey / Windows Hello / CBA</b> — a credencial é presa ao domínio verdadeiro (troque o método acima e repita).</li>
            <li><b>Acesso Condicional exigindo dispositivo em conformidade</b> — o cookie não funciona na máquina do atacante.</li>
            <li><b>Token Protection</b> e <b>CAE</b> — vinculam a sessão ao dispositivo e revogam rápido.</li>
            <li><b>ID Protection</b> — detecções "Anomalous token" e "Attacker in the Middle" elevam o risco.</li>
            <li>Sinais que a vítima podia ver: remetente <code>contoso-lab-suporte.co</code>, urgência, e o domínio real da URL: <code>verify-session.co</code>.</li></ul></div>`;
        }, 4800));
      };
    };

    const stepPasskey = (u) => {
      log(['[*] servidor real respondeu com desafio WebAuthn (rpId = contoso-lab.local)', '[*] repassando desafio para o navegador da vítima…'], 500);
      vs.innerHTML = browser(`<div class="fakelogin"><div class="brand">◆ Contoso Lab</div><h3>Entrar com passkey</h3><div class="os-dialog">🔑 <b>Usar passkey?</b><br>
        <span class="muted">Site: ${FAKE}</span><hr>Nenhuma passkey disponível para este site.<br><span class="muted">Suas passkeys de <b>contoso-lab.local</b> não podem ser usadas em outro domínio.</span></div></div>`);
      timers.push(setTimeout(() => {
        log(['[x] navegador recusou: origem https://' + FAKE + ' ≠ rpId contoso-lab.local', '[x] nenhuma senha, nenhum código, nenhum cookie capturado', '[-] ataque falhou'], 600);
        loot([]);
        timers.push(setTimeout(() => {
          Lab.solve('aitm-passkey');
          W$('#explain', root).innerHTML = `<div class="ok-box"><b>Ataque derrotado pela criptografia, não pela atenção do usuário.</b> A passkey assina o desafio junto com a <b>origem</b> do site. No domínio falso o navegador nem oferece a credencial — não existe segredo que a vítima possa "entregar".</div>`;
        }, 1900));
      }, 1200));
    };

    W$('#reset', root).onclick = stepMail;
    W$$('[name=am]', root).forEach((r) => r.onchange = stepMail);
    stepMail();
    refreshChallengeBadges();
  },

  // -------------------------------------------------------------------------
  // MFA fatigue (push bombing) com celular simulado
  // -------------------------------------------------------------------------
  mfaFatigue(root) {
    root.innerHTML = `${challengeBox('mfa-fatigue-report')}${challengeBox('mfa-number-matching')}
      <div class="mode-row"><label class="check"><input type="checkbox" id="nm"> Number matching + contexto geográfico ativados</label>
        <button class="btn" id="start">☠️ Iniciar bombardeio de MFA</button><button class="btn ghost" id="stop">Parar</button></div>
      <div class="split">
        <div class="pane attacker"><div class="pane-h">☠️ Atacante — já tem a senha de bruno.lima</div><pre id="alog" class="term"></pre><div id="ascreen"></div></div>
        <div class="phone-wrap"><div class="phone"><div class="phone-bar">03:12 · 🔋 41%</div><div id="pushes" class="pushes"><p class="muted center">Bruno está dormindo… 😴</p></div></div></div>
      </div><div id="res"></div>`;
    const alog = W$('#alog', root), pushes = W$('#pushes', root);
    let timer = null, count = 0, number = 0, active = false;
    const log = (l) => { alog.innerHTML += l + '\n'; alog.scrollTop = 1e9; };
    const stop = () => { clearInterval(timer); active = false; };
    const end = (html) => { stop(); W$('#res', root).innerHTML = html; W$$('.push button, .push input', pushes).forEach((b) => b.disabled = true); };
    const push = () => {
      if (!active) return;
      if (count >= 15) { end('<div class="note">O atacante desistiu depois de 15 tentativas. Bruno não aprovou — mas também não reportou. A senha continua comprometida!</div>'); log('[-] desistindo… por enquanto.'); return; }
      count++;
      const nm = W$('#nm', root).checked;
      number = 10 + Math.floor(Math.random() * 89);
      log(`[${String(count).padStart(2, '0')}] login com senha correta → push enviado${nm ? ` (tela do atacante mostra o número ${number})` : ''}`);
      if (nm) W$('#ascreen', root).innerHTML = `<div class="atk-screen">Tela de login do atacante:<br><b>Digite ${number} no seu app</b></div>`;
      const card = document.createElement('div');
      card.className = 'push';
      card.innerHTML = `<b>Contoso Lab · Autenticador</b> <span class="muted">agora</span><br>Aprovar entrada de <b>bruno.lima</b>?
        ${nm ? `<div class="ctx">📍 Moscou, Rússia · 🖥️ Office 365 · IP 185.220.101.47</div><label>Digite o número exibido na tela de entrada<input class="num" maxlength="2" inputmode="numeric"></label>
        <div class="row-wrap"><button class="btn sm" data-a="num">Enviar</button><button class="btn ghost sm" data-a="deny">Não sou eu</button></div>`
        : `<div class="row-wrap"><button class="btn sm" data-a="ok">Aprovar</button><button class="btn ghost sm" data-a="deny">Negar</button></div>`}
        <button class="link danger" data-a="report">🚩 Não fui eu — reportar atividade suspeita</button>`;
      pushes.querySelector('.muted.center')?.remove();
      pushes.prepend(card);
      W$$('button', card).forEach((b) => b.onclick = () => act(b.dataset.a, card, nm));
    };
    const act = (a, card, nm) => {
      if (!active) return;
      if (a === 'ok') {
        log('[+] APROVADO! Sessão obtida. Lendo e-mails, registrando um novo método de MFA para persistência…');
        end(`<div class="bad-box"><b>Conta comprometida.</b> Depois de ${count} notificação(ões), um toque por cansaço (ou para "fazer parar") entregou o acesso. É exatamente com isso que o atacante conta.</div>
          <div class="defense">🛡️ Ative <b>number matching</b> e o <b>contexto geográfico</b> (marque a opção acima e repita), ensine os usuários a <b>reportar</b>, e prefira passkeys. Considere também limitar MFA para quem ainda não tem senha forte e monitorar "várias negações de MFA" no ID Protection.</div>`);
      } else if (a === 'num') {
        const v = W$('.num', card).value.trim();
        if (v === String(number)) {
          log('[+] número correto?! A vítima viu nossa tela?');
          end(`<div class="note">Você acertou o número porque <b>leu a tela do atacante</b> aqui ao lado. A vítima real <b>não vê</b> essa tela — por isso o number matching neutraliza o bombardeio: não dá para aprovar "sem querer".</div>`);
          Lab.solve('mfa-number-matching');
        } else {
          log(`[-] número errado (${wesc(v) || 'vazio'}) → tentativa falhou`);
          card.innerHTML = '<span class="muted">❌ Número incorreto — entrada recusada.</span>';
          Lab.solve('mfa-number-matching');
        }
      } else if (a === 'deny') {
        log('[-] negado. Tentando de novo em instantes…');
        card.innerHTML = '<span class="muted">Negado.</span>';
        if (nm) Lab.solve('mfa-number-matching');
      } else if (a === 'report') {
        log('[x] usuário REPORTOU a atividade → risco do usuário = ALTO');
        log('[x] política de risco exige troca de senha segura; SOC notificado. Sessão de ataque encerrada.');
        end(`<div class="ok-box"><b>Perfeito!</b> Reportar ("Report suspicious activity") eleva o <b>risco do usuário</b> no ID Protection, aciona a política de risco e avisa o SOC. O próximo passo é <b>trocar a senha</b>: se chegaram pushes, o atacante já sabe a senha.</div>`);
        Lab.solve('mfa-fatigue-report');
      }
    };
    W$('#start', root).onclick = () => {
      stop(); count = 0; active = true; alog.innerHTML = ''; W$('#res', root).innerHTML = ''; W$('#ascreen', root).innerHTML = '';
      pushes.innerHTML = '';
      log('$ mfa-bomb --user bruno.lima@contoso-lab.local --password ******** --interval 3s');
      push(); timer = setInterval(push, 3200);
    };
    W$('#stop', root).onclick = () => { stop(); log('[*] parado.'); };
    refreshChallengeBadges();
  },

  // -------------------------------------------------------------------------
  // Password spray simulado + investigação pelo SOC
  // -------------------------------------------------------------------------
  sprayLab(root) {
    root.innerHTML = `${challengeBox('spray-run')}${challengeBox('spray-investigate')}
      <div class="pane attacker"><div class="pane-h">☠️ Console do atacante</div>
        <div class="pane-b small">Alvo: <code>contoso-lab.local</code> · Lista de usuários: obtida no LinkedIn + padrão nome.sobrenome · Senhas: as 4 mais comuns no padrão "Empresa/Estação + ano"
        <br><button class="btn" id="run">▶ Executar password spray (simulado)</button></div>
        <pre id="alog" class="term tall"></pre></div>
      <div id="inv"></div>`;
    const alog = W$('#alog', root);
    W$('#run', root).onclick = async () => {
      W$('#run', root).disabled = true;
      alog.innerHTML = '$ spray --domain contoso-lab.local --userlist users.txt --passwords top4.txt --delay 1.7s\n';
      const r = await fetch('/api/attack/spray', { method: 'POST' }).then((x) => x.json());
      let i = 0, lastPw = '';
      const tick = setInterval(() => {
        if (i >= r.events.length) {
          clearInterval(tick);
          alog.innerHTML += '\n[*] fim. 1 conta comprometida, 2 protegidas por MFA. Hora de vender o acesso. 💰\n';
          alog.scrollTop = 1e9;
          Lab.solve('spray-run');
          investigate();
          return;
        }
        const e = r.events[i++];
        if (e.password !== lastPw) { lastPw = e.password; alog.innerHTML += `\n── rodada: senha "${wesc(e.password)}" contra todas as contas ──\n`; }
        const cls = e.result === 'Sucesso' ? 'hit' : e.result === 'Interrompido' ? 'warn' : 'miss';
        alog.innerHTML += `<span class="${cls}">${e.result === 'Sucesso' ? '✅' : e.result === 'Interrompido' ? '🟡' : '  '} ${wesc(e.user.padEnd(32))} ${wesc(e.code.padEnd(12))} ${wesc(e.detail)}</span>\n`;
        alog.scrollTop = 1e9;
      }, 160);
    };
    const investigate = () => {
      const q = (id, label, opts) => `<label>${label}<select id="${id}"><option value="">— escolha —</option>${opts.map((o) => `<option>${wesc(o)}</option>`).join('')}</select></label>`;
      W$('#inv', root).innerHTML = `<div class="lab-step"><h3>🔎 Agora você é o analista do SOC</h3>
        <p>O alerta "Password spray" disparou. Analise os <b>logs de entrada</b> abaixo (repare nas colunas IP, Local, Código) e responda:</p>
        <div class="form-grid">
          ${q('q1', '1. Qual o IP de origem do ataque?', ['10.0.0.15', '185.220.101.47', '127.0.0.1', '200.221.2.45'])}
          ${q('q2', '2. Qual conta foi comprometida?', ['ana.souza@contoso-lab.local', 'bruno.lima@contoso-lab.local', 'carla.admin@contoso-lab.local', 'diego.ex@contoso-lab.local', 'financeiro@contoso-lab.local'])}
          ${q('q3', '3. Por que Bruno e Carla não caíram?', ['A senha deles é diferente', 'O MFA exigido interrompeu o login', 'As contas estavam bloqueadas', 'O atacante desistiu'])}
          ${q('q4', '4. Qual medida de longo prazo resolve a causa?', ['Bloquear o IP 185.220.101.47 no firewall', 'MFA para todos + bloquear autenticação legada + lista de senhas proibidas', 'Forçar troca de senha a cada 30 dias', 'Desligar os logs para não gerar alertas'])}
        </div><button class="btn" id="chk">Enviar análise</button><div id="fb"></div>
        <h3>Logs de entrada</h3><div id="logs"></div></div>`;
      Widgets.signins(W$('#logs', root), {});
      W$('#chk', root).onclick = () => {
        const ans = { q1: '185.220.101.47', q2: 'ana.souza@contoso-lab.local', q3: 'O MFA exigido interrompeu o login', q4: 'MFA para todos + bloquear autenticação legada + lista de senhas proibidas' };
        const wrong = Object.entries(ans).filter(([k, v]) => W$('#' + k, root).value !== v).map(([k]) => k.slice(1));
        if (!wrong.length) {
          Lab.solve('spray-investigate');
          W$('#fb', root).innerHTML = `<div class="ok-box"><b>Análise correta!</b> Resposta ao incidente da Ana: <b>revogar sessões</b>, redefinir senha, exigir cadastro de MFA (de preferência passkey) e revisar o que foi acessado. Repare que bloquear o IP é paliativo: atacantes rotacionam IPs (proxies residenciais, Tor). E a senha "Lab@2026" segue o padrão Empresa@Ano — o tipo de senha que a <b>lista de senhas proibidas personalizada</b> do Entra Password Protection bloqueia.</div>`;
        } else W$('#fb', root).innerHTML = `<div class="bad-box">Revise a(s) pergunta(s) ${wrong.join(', ')}. Dica: filtre mentalmente as linhas com IP diferente do escritório.</div>`;
      };
    };
    refreshChallengeBadges();
  },
};
window.Widgets = Widgets;
