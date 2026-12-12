/* Identidade em Ação — motor da aula (router, renderização de passos, apresentação) */
'use strict';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// Laboratórios chamam Lab.solve() ao concluir uma etapa; sem pontuação, é só um gancho.
const Lab = { solve() {} };
window.Lab = Lab;

// Link para o passo que contém um laboratório (calculado, para não quebrar ao inserir passos)
function challengeHref(id) {
  for (const m of MODULES) {
    const i = m.steps.findIndex((s) => (s.challenges || []).includes(id));
    if (i >= 0) return `#/m/${m.id}/${i}`;
  }
  return '#/';
}
window.challengeHref = challengeHref;

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 3200);
}

function renderSidebar() {
  const [, , mid] = location.hash.split('/');
  $('#sidebar').innerHTML = `<div class="side-title">Trilha de aprendizado</div>` + MODULES.map((m, i) => {
    return `<a class="side-item ${m.id === mid ? 'active' : ''}" href="#/m/${m.id}/0">
      <span class="side-icon">${m.icon}</span>
      <span class="side-text"><span class="side-num">Módulo ${i}</span>${esc(m.title)}</span></a>`;
  }).join('');
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  renderSidebar();
  window.scrollTo(0, 0);
  if (parts[0] === 'm') return renderStep(parts[1], parseInt(parts[2] || '0', 10));
  if (parts[0] === 'tenant') return renderTenant();
  if (parts[0] === 'palestrante') return renderSpeaker();
  return renderHome();
}
window.addEventListener('hashchange', route);

// ---------------------------------------------------------------------------
// Páginas
// ---------------------------------------------------------------------------
function renderHome() {
  const count = (t) => MODULES.reduce((n, m) => n + m.steps.filter((s) => s.type === t).length, 0);
  $('#view').innerHTML = `
  <section class="hero">
    <div>
      <h1>Identidade e Acesso com <span class="grad">Microsoft Entra ID</span></h1>
      <p class="lead">Uma aula prática que roda inteira dentro de um container: arquiteturas Azure animadas, fluxos de autenticação passo a passo,
      tokens reais emitidos por um provedor de identidade simulado, Acesso Condicional, contas break-glass e ataques reais demonstrados ao vivo.</p>
      <div class="cta"><a class="btn" href="#/m/${MODULES[0].id}/0">Começar →</a>
      <a class="btn ghost" href="#/m/break-glass/0">🆘 Break-glass</a>
      <button class="btn ghost" onclick="togglePresent(true)">🎤 Modo apresentação</button></div>
      <div class="hero-kpis">
        <div class="kpi"><b>${MODULES.length}</b><span>módulos</span></div>
        <div class="kpi"><b>${count('arch')}</b><span>arquiteturas animadas</span></div>
        <div class="kpi"><b>${count('flow')}</b><span>fluxos animados</span></div>
        <div class="kpi"><b>${count('widget')}</b><span>laboratórios e demos ao vivo</span></div>
      </div>
    </div>
    ${speakerCard()}
  </section>
  <h2 class="section-h">Módulos</h2>
  <div class="grid">
    ${MODULES.map((m, i) => {
      return `<a class="mcard ${m.id === 'break-glass' ? 'featured' : ''}" href="#/m/${m.id}/0">
        <div class="mcard-top"><span class="mcard-icon">${m.icon}</span><span class="tag">Módulo ${i}</span></div>
        <h3>${esc(m.title)}</h3><p>${esc(m.summary)}</p>
        <small>${m.steps.length} passos · ${m.duration}</small></a>`;
    }).join('')}
  </div>`;
}

// Logos de marca: cada <img> só aparece depois de carregar; se o arquivo não existir, nada é exibido.
function brandLogos(cls) {
  const L = window.SPEAKER.brandLogos || [];
  if (!L.length) return '';
  return `<div class="brand-logos ${cls || ''}">${L.map((l) => `<img src="${l.src}" alt="${esc(l.alt)}" hidden onload="this.hidden=false;this.parentNode.classList.add('has')">`).join('')}</div>`;
}

function speakerCard(big) {
  const S = window.SPEAKER;
  return `<div class="speaker-card ${big ? 'big' : ''}">
    <img class="speaker-photo" src="${S.photo}" alt="${esc(S.name)}">
    <div class="speaker-info">
      <div class="speaker-name">${esc(S.name)}</div>
      <img class="mvp-badge" src="${S.mvpBadge}" alt="Microsoft MVP">
      ${big ? brandLogos('card') : ''}
      <div class="speaker-head">${esc(S.headline)}</div>
      <div class="speaker-links">${S.links.map((l) => `<a href="${l.url}" target="_blank" rel="noopener">${l.icon} ${esc(l.label)}</a>`).join('')}</div>
    </div>
  </div>`;
}

function renderSpeaker() {
  const S = window.SPEAKER;
  $('#view').innerHTML = `
  <section class="speaker-page">
    ${speakerCard(true)}
    <div class="speaker-bio">${S.bio.map((b) => `<p>${b}</p>`).join('')}
      <div class="speaker-tags">${S.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
      <p class="muted">📍 ${esc(S.location)}</p>
    </div>
  </section>
  <h2 class="section-h">📚 Artigos e repositórios do palestrante</h2>
  <div class="grid">${S.articles.map((a) => {
    const mods = a.modules.map((id) => MODULES.find((m) => m.id === id)).filter(Boolean);
    return `<a class="mcard article" href="${a.url}" target="_blank" rel="noopener">
      <div class="mcard-top"><span class="mcard-icon">${a.kind === 'Artigo' ? '📝' : '🐙'}</span><span class="tag">${a.kind}</span></div>
      <h3>${esc(a.title)}</h3>
      <small>Relacionado a: ${mods.map((m) => `${m.icon} ${esc(m.title)}`).join(' · ')}</small></a>`;
  }).join('')}</div>`;
}

function moduleRefs(m) {
  const refs = (window.SPEAKER?.articles || []).filter((a) => a.modules.includes(m.id));
  if (!refs.length) return '';
  return `<div class="refs"><span class="refs-h">📚 Do palestrante:</span> ${refs.map((a) => `<a href="${a.url}" target="_blank" rel="noopener">${a.kind === 'Artigo' ? '📝' : '🐙'} ${esc(a.title)}</a>`).join('')}</div>`;
}

async function renderTenant() {
  $('#view').innerHTML = '<p>Carregando diretório…</p>';
  const d = await fetch('/api/directory').then((r) => r.json());
  $('#view').innerHTML = `
  <h1>Tenant do laboratório: ${esc(d.tenant.displayName)}</h1>
  <p class="lead">Este é o diretório simulado que o container expõe. Use estas contas e apps nos laboratórios.
  Senha de todas as contas: <code>${esc(d.tenant.labPassword)}</code> · Código MFA: <code>${esc(d.tenant.labOtp)}</code></p>
  <div class="kv"><span>Tenant ID</span><code>${esc(d.tenant.id)}</code><span>Domínio</span><code>${esc(d.tenant.domain)}</code></div>
  <h2 class="section-h">👤 Usuários</h2>
  <table class="table"><thead><tr><th>UPN</th><th>Tipo</th><th>Grupos</th><th>Funções</th><th>MFA</th><th>Observação</th></tr></thead><tbody>
  ${d.users.map((u) => `<tr><td><code>${esc(u.upn)}</code></td><td>${esc(u.type)}</td><td>${u.groups.map(esc).join(', ') || '—'}</td><td>${u.roles.map(esc).join(', ') || '—'}</td><td>${u.mfa ? '✅' : '—'}</td><td>${esc(u.note)}</td></tr>`).join('')}
  </tbody></table>
  <h2 class="section-h">🧩 App registrations</h2>
  <table class="table"><thead><tr><th>Nome</th><th>Client ID</th><th>Tipo</th><th>Segredo</th><th>Fluxos</th><th>Permissões</th></tr></thead><tbody>
  ${d.apps.map((a) => `<tr><td>${esc(a.name)}</td><td><code>${esc(a.clientId)}</code></td><td>${esc(a.kind)}</td><td>${a.secret ? `<code>${esc(a.secret)}</code>` : '—'}</td><td>${a.flows.map(esc).join(', ')}</td>
    <td>${a.delegated.length ? 'Delegadas: ' + a.delegated.map(esc).join(' ') : ''}${a.appRolesGranted.length ? 'Aplicativo: ' + a.appRolesGranted.map(esc).join(' ') : ''}${!a.delegated.length && !a.appRolesGranted.length ? '<i>nenhuma</i>' : ''}</td></tr>`).join('')}
  </tbody></table>
  <h2 class="section-h">🌐 Endpoints (use com curl, Postman ou MSAL)</h2>
  <table class="table">${Object.entries(d.endpoints).map(([k, v]) => `<tr><td>${esc(k)}</td><td><code>${esc(v)}</code></td></tr>`).join('')}</table>
  <h2 class="section-h">📜 Logs de entrada (sign-in logs)</h2>
  <div id="signins"></div>`;
  Widgets.signins($('#signins'), {});
}

// ---------------------------------------------------------------------------
// Passos de uma lição
// ---------------------------------------------------------------------------
function renderStep(mid, idx) {
  const m = MODULES.find((x) => x.id === mid);
  if (!m) return renderHome();
  idx = Math.max(0, Math.min(idx, m.steps.length - 1));
  const s = m.steps[idx];
  const mi = MODULES.indexOf(m);
  const nextHref = idx < m.steps.length - 1 ? `#/m/${m.id}/${idx + 1}` : (MODULES[mi + 1] ? `#/m/${MODULES[mi + 1].id}/0` : '#/palestrante');
  const nextLabel = idx < m.steps.length - 1 ? 'Próximo →' : (MODULES[mi + 1] ? `Próximo módulo: ${MODULES[mi + 1].title} →` : 'Encerramento: sobre o palestrante →');

  $('#view').innerHTML = `
  <div class="crumbs"><a href="#/">Trilha</a> / Módulo ${mi} · ${esc(m.title)}</div>
  <div class="dots">${m.steps.map((st, i) => `<a href="#/m/${m.id}/${i}" title="${esc(st.title || st.question || '')}" class="dot ${i === idx ? 'cur' : ''} t-${st.type}"></a>`).join('')}</div>
  <article class="step step-${s.type}" id="step"></article>
  <div class="nav">
    ${idx > 0 ? `<a class="btn ghost" href="#/m/${m.id}/${idx - 1}">← Anterior</a>` : '<span></span>'}
    <span class="muted">${idx + 1} de ${m.steps.length}</span>
    <a class="btn" href="${nextHref}">${esc(nextLabel)}</a>
  </div>`;

  const el = $('#step');
  const key = `${m.id}:${idx}`;
  const renderer = Renderers[s.type];
  renderer(el, s, { key, module: m, idx });
  $('#view').insertAdjacentHTML('beforeend', moduleRefs(m));
}

const Renderers = {
  text(el, s) {
    el.innerHTML = `${s.title ? `<h1>${esc(s.title)}</h1>` : ''}<div class="prose">${s.html}</div>`;
  },

  flow(el, s) {
    const n = s.actors.length;
    const col = (id) => s.actors.findIndex((a) => a.id === id);
    const hasLoot = s.messages.some((m) => m.loot);
    const badge = s.attack ? '☠️ Demonstração de ataque' : s.defense ? '🛡️ Fluxo de defesa' : '🎬 Fluxo animado';
    el.innerHTML = `
      <div class="badge ${s.attack ? 'badge-bad' : s.defense ? 'badge-good' : ''}">${badge}</div>
      <h1>${esc(s.title)}</h1>
      <div class="prose">${s.intro || ''}</div>
      <div class="flow-wrap ${hasLoot ? 'with-loot' : ''}">
      <div class="flow">
        <div class="lanes" style="grid-template-columns:repeat(${n},1fr)">${s.actors.map((a) => `<div class="actor ${a.tone || ''}"><div class="actor-icon">${a.icon}</div>${esc(a.label)}</div>`).join('')}</div>
        <div class="msgs">${s.actors.map((a, i) => `<div class="lifeline ${a.tone || ''}" style="left:${((i + 0.5) / n) * 100}%"></div>`).join('')}
        ${s.messages.map((msg, i) => {
          const a = col(msg.from), b = col(msg.to);
          const left = ((Math.min(a, b) + 0.5) / n) * 100;
          const width = (Math.abs(b - a) / n) * 100;
          const self = a === b;
          return `<div class="msg hidden ${self ? 'self' : (b > a ? 'right' : 'left')} ${msg.tone || ''}" data-i="${i}">
            <div class="arrow" style="left:${self ? ((a + 0.5) / n) * 100 : left}%;width:${self ? 0 : width}%">
            <span class="lbl">${msg.loot ? '🔓 ' : ''}${msg.label}</span></div></div>`;
        }).join('')}</div>
      </div>
      ${hasLoot ? `<div class="loot"><h4>${esc(s.lootTitle || '🏴‍☠️ O atacante já tem')}</h4><ul id="loot"></ul></div>` : ''}
      </div>
      <div class="flow-ctrl">
        <button class="btn ghost" id="prev">◀</button>
        <button class="btn" id="next">Próximo passo ▶</button>
        <button class="btn ghost" id="play">▶▶ Auto</button>
        <button class="btn ghost" id="restart">⟲</button>
        <span class="muted" id="pos"></span>
      </div>
      <div class="flow-detail" id="detail"><p class="muted">Clique em <b>Próximo passo</b> para iniciar o fluxo.</p></div>`;

    let cur = -1, timer = null;
    const show = (i) => {
      cur = Math.max(-1, Math.min(i, s.messages.length - 1));
      $$('.msg', el).forEach((m, j) => { m.classList.toggle('hidden', j > cur); m.classList.toggle('active', j === cur); });
      $('#pos', el).textContent = `${cur + 1}/${s.messages.length}`;
      el.dataset.cur = cur; el.dataset.total = s.messages.length;
      if (hasLoot) {
        const got = s.messages.slice(0, cur + 1).filter((m) => m.loot);
        $('#loot', el).innerHTML = got.length ? got.map((m, k) => `<li class="${k === got.length - 1 && s.messages[cur] === m ? 'new' : ''}">${m.loot}</li>`).join('') : '<li class="muted">nada ainda…</li>';
      }
      if (cur >= 0) {
        const msg = s.messages[cur];
        $('#detail', el).innerHTML = `<h3 class="${msg.tone || ''}">${cur + 1}. ${msg.label}</h3><div class="prose">${msg.detail || ''}</div>${msg.code ? `<pre class="code">${esc(msg.code)}</pre>` : ''}${msg.defense ? `<div class="defense">🛡️ <b>Defesa:</b> ${msg.defense}</div>` : ''}`;
      } else $('#detail', el).innerHTML = '<p class="muted">Clique em <b>Próximo passo</b> para iniciar o fluxo.</p>';
      if (cur === s.messages.length - 1 && s.outro) $('#detail', el).innerHTML += `<div class="${s.attack ? 'bad-box' : 'ok-box'}">${s.outro}</div>`;
    };
    $('#next', el).onclick = () => show(cur + 1);
    $('#prev', el).onclick = () => show(cur - 1);
    $('#restart', el).onclick = () => { clearInterval(timer); show(-1); };
    $('#play', el).onclick = () => {
      clearInterval(timer);
      if (cur >= s.messages.length - 1) show(-1);
      timer = setInterval(() => { if (cur >= s.messages.length - 1 || !document.body.contains(el)) return clearInterval(timer); show(cur + 1); }, 2800);
      show(cur + 1);
    };
    $$('.msg', el).forEach((m) => m.onclick = () => show(+m.dataset.i));
    show(-1);
  },

  arch(el, s) {
    const icon = (ic) => /^[a-z0-9-]+$/.test(ic) ? `<img src="/img/azure/${ic}.svg" alt="">` : `<span class="emo">${ic}</span>`;
    const hasLoot = s.steps.some((h) => h.loot);
    el.innerHTML = `
      <div class="badge ${s.attack ? 'badge-bad' : 'badge-arch'}">${s.attack ? '☠️ Arquitetura do ataque' : '🗺️ Arquitetura Azure animada'}</div>
      <h1>${esc(s.title)}</h1>
      <div class="prose">${s.intro || ''}</div>
      <div class="flow-wrap ${hasLoot ? 'with-loot' : ''}">
        <div class="arch" style="aspect-ratio:${s.ratio || '16 / 8.8'}">
          <svg class="arch-svg"><defs>
            <marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker>
          </defs><g class="edges"></g></svg>
          ${(s.zones || []).map((z) => `<div class="zone ${z.tone || ''}" style="left:${z.x}%;top:${z.y}%;width:${z.w}%;height:${z.h}%"><span>${z.label}</span></div>`).join('')}
          ${s.nodes.map((n) => `<div class="node ${n.tone || ''}" data-id="${n.id}" style="left:${n.x}%;top:${n.y}%">${icon(n.icon)}<b>${n.label}</b>${n.sub ? `<small>${n.sub}</small>` : ''}</div>`).join('')}
          <div class="packet" id="pk"></div>
          <div class="hop-label" id="hl"></div>
        </div>
        ${hasLoot ? `<div class="loot"><h4>${esc(s.lootTitle || '🏴‍☠️ O atacante já tem')}</h4><ul id="loot"></ul></div>` : ''}
      </div>
      <div class="flow-ctrl">
        <button class="btn ghost" id="prev">◀</button>
        <button class="btn" id="next">Próximo passo ▶</button>
        <button class="btn ghost" id="play">▶▶ Auto</button>
        <button class="btn ghost" id="restart">⟲</button>
        <span class="muted" id="pos"></span>
      </div>
      <div class="flow-detail" id="detail"><p class="muted">Clique em <b>Próximo passo</b> (ou use a seta →) para animar a arquitetura.</p></div>`;

    const box = $('.arch', el), svg = $('.arch-svg', el), g = $('.edges', el), pk = $('#pk', el), hl = $('#hl', el);
    const nodeEl = (id) => $(`.node[data-id="${id}"]`, el);
    let cur = -1, timer = null, anim = null;

    const center = (id) => {
      const r = nodeEl(id).getBoundingClientRect(), b = box.getBoundingClientRect();
      return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2, w: r.width, h: r.height };
    };
    // caminho curvo entre dois nós, saindo da borda do ícone
    const pathFor = (h) => {
      const a = center(h.from), b = center(h.to);
      if (h.from === h.to) { const r = 26; return `M ${a.x - 12} ${a.y - a.h / 2} C ${a.x - 70} ${a.y - a.h / 2 - 70}, ${a.x + 70} ${a.y - a.h / 2 - 70}, ${a.x + 12} ${a.y - a.h / 2}`; }
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
      const pad = (n) => Math.min(n.w, n.h) / 2 + 6;
      const sx = a.x + ux * pad(a), sy = a.y + uy * pad(a), ex = b.x - ux * pad(b), ey = b.y - uy * pad(b);
      const bend = (h.bend ?? 0.12) * len;
      const cx = (sx + ex) / 2 - uy * bend, cy = (sy + ey) / 2 + ux * bend;
      return `M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`;
    };
    const draw = () => {
      const b = box.getBoundingClientRect();
      svg.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
      g.innerHTML = s.steps.slice(0, cur + 1).map((h, i) => `<path d="${pathFor(h)}" class="edge ${h.tone || ''} ${i === cur ? 'cur' : 'old'}" marker-end="url(#ah)"/>`).join('');
    };
    const placeLabel = (h) => {
      hl.innerHTML = `<span class="hl-n">${cur + 1}</span>${h.packet ? `<span class="hl-pk">${h.packet}</span>` : ''}${h.label}`;
      hl.className = `hop-label show ${h.tone || ''}`;
    };
    const fly = (h) => {
      cancelAnimationFrame(anim);
      const p = $('.edge.cur', el); if (!p || !h.packet) { pk.style.opacity = 0; return; }
      const L = p.getTotalLength(), t0 = performance.now(), dur = h.from === h.to ? 900 : 1150;
      pk.textContent = h.packet; pk.style.opacity = 1;
      const step = (t) => {
        const k = Math.min(1, (t - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const pt = p.getPointAtLength(L * e);
        pk.style.left = `${pt.x}px`; pk.style.top = `${pt.y}px`;
        if (k < 1) anim = requestAnimationFrame(step); else pk.classList.add('landed');
      };
      pk.classList.remove('landed');
      anim = requestAnimationFrame(step);
    };
    const show = (i, animate = true) => {
      cur = Math.max(-1, Math.min(i, s.steps.length - 1));
      el.dataset.cur = cur; el.dataset.total = s.steps.length;
      $('#pos', el).textContent = `${cur + 1}/${s.steps.length}`;
      $$('.node', el).forEach((n) => n.classList.remove('active', 'touched'));
      s.steps.slice(0, cur + 1).forEach((h) => [h.from, h.to].forEach((id) => nodeEl(id)?.classList.add('touched')));
      draw();
      if (hasLoot) {
        const got = s.steps.slice(0, cur + 1).filter((h) => h.loot);
        $('#loot', el).innerHTML = got.length ? got.map((h, k) => `<li class="${k === got.length - 1 && s.steps[cur] === h ? 'new' : ''}">${h.loot}</li>`).join('') : '<li class="muted">nada ainda…</li>';
      }
      if (cur < 0) { pk.style.opacity = 0; hl.className = 'hop-label'; $('#detail', el).innerHTML = '<p class="muted">Clique em <b>Próximo passo</b> (ou use a seta →) para animar a arquitetura.</p>'; return; }
      const h = s.steps[cur];
      [h.from, h.to, ...(h.highlight || [])].forEach((id) => nodeEl(id)?.classList.add('active'));
      placeLabel(h);
      if (animate) fly(h); else pk.style.opacity = 0;
      $('#detail', el).innerHTML = `<h3 class="${h.tone || ''}">${cur + 1}. ${h.packet ? h.packet + ' ' : ''}${h.label}</h3><div class="prose">${h.detail || ''}</div>${h.code ? `<pre class="code">${esc(h.code)}</pre>` : ''}${h.defense ? `<div class="defense">🛡️ <b>Defesa:</b> ${h.defense}</div>` : ''}`;
      if (cur === s.steps.length - 1 && s.outro) $('#detail', el).innerHTML += `<div class="${s.attack ? 'bad-box' : 'ok-box'}">${s.outro}</div>`;
    };
    $('#next', el).onclick = () => show(cur + 1);
    $('#prev', el).onclick = () => show(cur - 1, false);
    $('#restart', el).onclick = () => { clearInterval(timer); show(-1); };
    $('#play', el).onclick = () => {
      clearInterval(timer);
      if (cur >= s.steps.length - 1) show(-1);
      timer = setInterval(() => { if (cur >= s.steps.length - 1 || !document.body.contains(el)) return clearInterval(timer); show(cur + 1); }, 3200);
      show(cur + 1);
    };
    $$('.node', el).forEach((n) => n.onclick = () => {
      const i = s.steps.findIndex((h, k) => k > cur && (h.from === n.dataset.id || h.to === n.dataset.id));
      if (i >= 0) show(i);
    });
    const onResize = () => { if (!document.body.contains(el)) return window.removeEventListener('resize', onResize); show(cur, false); };
    window.addEventListener('resize', onResize);
    show(-1);
  },

  story(el, s, ctx) {
    el.innerHTML = `
      <div class="badge">🧭 Cenário interativo</div>
      <h1>${esc(s.title)}</h1>
      <div class="prose">${s.intro || ''}</div>
      <div class="story" id="story"></div>`;
    const box = $('#story', el);
    const trail = [];
    const render = (id) => {
      const n = s.nodes[id];
      box.innerHTML = trail.map((t) => `<div class="story-past"><div class="story-text">${t.text}</div><div class="story-choice">➜ ${t.choice}</div>${t.note ? `<div class="story-note">${t.note}</div>` : ''}</div>`).join('') + `
        <div class="story-node ${n.end ? 'end-' + n.end : ''}">
          <div class="story-text">${n.text}</div>
          ${n.choices ? `<div class="story-choices">${n.choices.map((c, i) => `<button class="story-btn" data-i="${i}">${c.label}</button>`).join('')}</div>` : ''}
          ${n.end ? `<div class="${n.end === 'good' ? 'ok-box' : 'bad-box'}">${n.end === 'good' ? '🏁 <b>Final correto!</b>' : '💥 <b>Final ruim.</b>'} ${n.feedback || ''}</div><button class="btn ghost" id="restart">↺ Jogar de novo</button>` : ''}
        </div>`;
      $$('.story-btn', box).forEach((b) => b.onclick = () => {
        const c = n.choices[+b.dataset.i];
        trail.push({ text: n.text, choice: c.label, note: c.note });
        render(c.to);
      });
      const r = $('#restart', box);
      if (r) r.onclick = () => { trail.length = 0; render(s.start); };
      if (trail.length) box.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    render(s.start);
  },

  widget(el, s, ctx) {
    el.innerHTML = `${s.title ? `<div class="badge">🧪 Laboratório</div><h1>${esc(s.title)}</h1>` : ''}${s.intro ? `<div class="prose">${s.intro}</div>` : ''}<div class="widget"></div>`;
    Widgets[s.widget]($('.widget', el), s, ctx);
  },
};


// ---------------------------------------------------------------------------
// Modo apresentação (palestras) e navegação pelo teclado
// ---------------------------------------------------------------------------
function togglePresent(force) {
  const on = typeof force === 'boolean' ? force : !document.body.classList.contains('present');
  document.body.classList.toggle('present', on);
  localStorage.setItem('entra-lab-present', on ? '1' : '');
  $('#presentBtn').textContent = on ? '✖ Sair da apresentação' : '🎤 Apresentar';
  if (on) { const h = $('#keysHint'); h.classList.add('show'); setTimeout(() => h.classList.remove('show'), 3500); }
  window.dispatchEvent(new Event('resize'));
}
window.togglePresent = togglePresent;

function navStep(dir) {
  const st = $('#step');
  if (st && st.dataset.total !== undefined) {
    const cur = +st.dataset.cur, total = +st.dataset.total;
    if (dir > 0 && cur < total - 1) return $('#next', st).click();
    if (dir < 0 && cur > -1) return $('#prev', st).click();
  }
  const links = $$('.nav a.btn');
  const target = dir > 0 ? links[links.length - 1] : (links.length > 1 ? links[0] : null);
  if (target && (dir < 0 ? target.textContent.includes('Anterior') : true)) location.hash = target.getAttribute('href');
}

document.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, select, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && document.body.classList.contains('present'))) { e.preventDefault(); navStep(1); }
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); navStep(-1); }
  else if (e.key === 'p' || e.key === 'P') togglePresent();
  else if (e.key === 'f' || e.key === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); }
  else if (e.key === 'Escape' && document.body.classList.contains('present') && !document.fullscreenElement) togglePresent(false);
});

function renderSpeakerChrome() {
  const S = window.SPEAKER;
  $('#speakerChip').innerHTML = `<img src="${S.photo}" alt=""><span>${esc(S.name)}</span><img class="chip-mvp" src="${S.mvpBadge}" alt="Microsoft MVP">`;
  $('#presentFooter').innerHTML = `<img class="pf-photo" src="${S.photo}" alt=""><div><b>${esc(S.name)}</b><span>erickbmedeiros.com.br · github.com/ErickMedeiros</span></div><img class="pf-mvp" src="${S.mvpBadge}" alt="Microsoft MVP">${brandLogos('pf')}`;
  $('#brandTop').outerHTML = brandLogos('top');
  $('#tmNote').textContent = S.trademarkNote || '';
  $('#presentBtn').onclick = () => togglePresent();
}

renderSpeakerChrome();
route();
if (localStorage.getItem('entra-lab-present')) togglePresent(true);
