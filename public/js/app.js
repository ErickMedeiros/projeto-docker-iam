/* Entra ID Lab — motor da aula (router, progresso, renderização de passos) */
'use strict';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// ---------------------------------------------------------------------------
// Progresso (localStorage)
// ---------------------------------------------------------------------------
const STORE_KEY = 'entra-lab-progress-v1';
const Progress = {
  data: JSON.parse(localStorage.getItem(STORE_KEY) || '{"seen":{},"points":{}}'),
  save() { localStorage.setItem(STORE_KEY, JSON.stringify(this.data)); renderScore(); renderSidebar(); },
  see(key) { if (!this.data.seen[key]) { this.data.seen[key] = true; this.save(); } },
  award(key, pts, label) {
    if (this.data.points[key] !== undefined) return false;
    this.data.points[key] = pts;
    this.save();
    toast(`🏆 +${pts} pontos${label ? ' — ' + label : ''}`);
    return true;
  },
  has(key) { return this.data.points[key] !== undefined; },
  total() { return Object.values(this.data.points).reduce((a, b) => a + b, 0); },
  reset() { this.data = { seen: {}, points: {} }; this.save(); },
};

const SCORED = ['quiz', 'match', 'story'];
const stepPoints = (s) => s.points || ({ match: 20, story: 30 }[s.type] || 10);
// Link para o passo que contém um desafio (calculado, para não quebrar ao inserir passos)
function challengeHref(id) {
  for (const m of MODULES) {
    const i = m.steps.findIndex((s) => (s.challenges || []).includes(id));
    if (i >= 0) return `#/m/${m.id}/${i}`;
  }
  return '#/placar';
}
window.challengeHref = challengeHref;
const maxPoints = () => {
  let t = 0;
  for (const m of MODULES) for (const s of m.steps) if (SCORED.includes(s.type)) t += stepPoints(s);
  for (const c of Object.values(CHALLENGES)) t += c.points;
  return t;
};

// API usada pelos widgets para registrar desafios resolvidos
const Lab = {
  solve(id) {
    const c = CHALLENGES[id];
    if (!c) return;
    if (Progress.award(`ch:${id}`, c.points, c.title)) refreshChallengeBadges();
  },
};
window.Lab = Lab;

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 3200);
}

function renderScore() {
  $('#score').innerHTML = `<b>${Progress.total()}</b> / ${maxPoints()} pts`;
}

function moduleProgress(m) {
  const seen = m.steps.filter((_, i) => Progress.data.seen[`${m.id}:${i}`]).length;
  return { seen, total: m.steps.length, pct: Math.round((seen / m.steps.length) * 100) };
}

function renderSidebar() {
  const [, , mid] = location.hash.split('/');
  $('#sidebar').innerHTML = `<div class="side-title">Trilha de aprendizado</div>` + MODULES.map((m, i) => {
    const p = moduleProgress(m);
    return `<a class="side-item ${m.id === mid ? 'active' : ''} ${p.pct === 100 ? 'done' : ''}" href="#/m/${m.id}/0">
      <span class="side-icon">${m.icon}</span>
      <span class="side-text"><span class="side-num">Módulo ${i}</span>${esc(m.title)}
      <span class="bar"><span style="width:${p.pct}%"></span></span></span></a>`;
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
  if (parts[0] === 'placar') return renderScoreboard();
  if (parts[0] === 'tenant') return renderTenant();
  return renderHome();
}
window.addEventListener('hashchange', route);

// ---------------------------------------------------------------------------
// Páginas
// ---------------------------------------------------------------------------
function renderHome() {
  const total = Progress.total();
  const next = MODULES.find((m) => moduleProgress(m).pct < 100) || MODULES[0];
  $('#view').innerHTML = `
  <section class="hero">
    <div>
      <h1>Identidade e Acesso com <span class="grad">Microsoft Entra ID</span></h1>
      <p class="lead">Uma aula prática que roda inteira dentro de um container. Você vai ver os fluxos acontecendo passo a passo,
      emitir tokens reais contra um provedor de identidade simulado, decodificar JWTs, montar políticas de Acesso Condicional e resolver desafios.</p>
      <div class="cta"><a class="btn" href="#/m/${next.id}/0">${total ? 'Continuar' : 'Começar a aula'} →</a>
      <a class="btn ghost" href="#/tenant">Ver o tenant do lab</a></div>
    </div>
    <div class="hero-card">
      <div class="kpi"><b>${MODULES.length}</b><span>módulos</span></div>
      <div class="kpi"><b>${Object.keys(CHALLENGES).length}</b><span>desafios práticos</span></div>
      <div class="kpi"><b>${total}</b><span>seus pontos</span></div>
    </div>
  </section>
  <h2 class="section-h">Módulos</h2>
  <div class="grid">
    ${MODULES.map((m, i) => {
      const p = moduleProgress(m);
      return `<a class="mcard ${p.pct === 100 ? 'done' : ''}" href="#/m/${m.id}/0">
        <div class="mcard-top"><span class="mcard-icon">${m.icon}</span><span class="tag">Módulo ${i}</span></div>
        <h3>${esc(m.title)}</h3><p>${esc(m.summary)}</p>
        <div class="bar"><span style="width:${p.pct}%"></span></div>
        <small>${p.seen}/${p.total} passos · ${m.duration}</small></a>`;
    }).join('')}
  </div>`;
}

function renderScoreboard() {
  const quizRows = [];
  for (const m of MODULES) m.steps.forEach((s, i) => {
    if (SCORED.includes(s.type)) quizRows.push({ key: `q:${m.id}:${i}`, title: s.title || s.question, mod: m.title, pts: stepPoints(s), href: `#/m/${m.id}/${i}` });
  });
  const chRows = Object.entries(CHALLENGES).map(([id, c]) => ({ key: `ch:${id}`, title: c.title, mod: MODULES.find((m) => m.id === c.module)?.title, pts: c.points, href: challengeHref(id), desc: c.desc }));
  const row = (r) => `<tr class="${Progress.has(r.key) ? 'ok' : ''}"><td>${Progress.has(r.key) ? '✅' : '⬜'}</td>
    <td><a href="${r.href}">${esc(r.title)}</a>${r.desc ? `<div class="muted">${esc(r.desc)}</div>` : ''}</td><td>${esc(r.mod)}</td><td class="num">${r.pts}</td></tr>`;
  $('#view').innerHTML = `
  <h1>Placar</h1>
  <p class="lead">Você tem <b>${Progress.total()}</b> de ${maxPoints()} pontos. O progresso fica salvo neste navegador.</p>
  <h2 class="section-h">🎯 Desafios práticos</h2>
  <table class="table"><thead><tr><th></th><th>Desafio</th><th>Módulo</th><th>Pts</th></tr></thead><tbody>${chRows.map(row).join('')}</tbody></table>
  <h2 class="section-h">🧠 Quizzes, exercícios e cenários</h2>
  <table class="table"><thead><tr><th></th><th>Questão</th><th>Módulo</th><th>Pts</th></tr></thead><tbody>${quizRows.map(row).join('')}</tbody></table>
  <p><button class="btn ghost" id="reset">Zerar meu progresso</button></p>`;
  $('#reset').onclick = () => { if (confirm('Apagar todo o progresso e pontos deste navegador?')) { Progress.reset(); localStorage.removeItem('entra-lab-ca-policies'); renderScoreboard(); } };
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
  const nextHref = idx < m.steps.length - 1 ? `#/m/${m.id}/${idx + 1}` : (MODULES[mi + 1] ? `#/m/${MODULES[mi + 1].id}/0` : '#/placar');
  const nextLabel = idx < m.steps.length - 1 ? 'Próximo →' : (MODULES[mi + 1] ? `Próximo módulo: ${MODULES[mi + 1].title} →` : 'Ver placar →');

  $('#view').innerHTML = `
  <div class="crumbs"><a href="#/">Trilha</a> / Módulo ${mi} · ${esc(m.title)}</div>
  <div class="dots">${m.steps.map((st, i) => `<a href="#/m/${m.id}/${i}" title="${esc(st.title || st.question || '')}" class="dot ${i === idx ? 'cur' : ''} ${Progress.data.seen[`${m.id}:${i}`] ? 'seen' : ''} t-${st.type}"></a>`).join('')}</div>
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
  if (s.type === 'text' || s.type === 'widget' || s.type === 'flow') Progress.see(key);
}

const Renderers = {
  text(el, s) {
    el.innerHTML = `${s.title ? `<h1>${esc(s.title)}</h1>` : ''}<div class="prose">${s.html}</div>`;
  },

  quiz(el, s, ctx) {
    const multi = Array.isArray(s.answer);
    const qkey = `q:${ctx.key}`;
    const already = Progress.has(qkey);
    el.innerHTML = `
      <div class="badge">🧠 Quiz · ${s.points || 10} pts</div>
      <h1>${esc(s.title || 'Verifique seu entendimento')}</h1>
      <p class="question">${s.question}</p>
      ${multi ? '<p class="muted">Selecione todas as corretas.</p>' : ''}
      <div class="options">${s.options.map((o, i) => `<label class="opt"><input type="${multi ? 'checkbox' : 'radio'}" name="q" value="${i}"><span>${o}</span></label>`).join('')}</div>
      <button class="btn" id="check">Responder</button>
      <div class="feedback" id="fb"></div>`;
    if (already) $('#fb', el).innerHTML = '<div class="ok-box">Você já acertou esta questão. ✅</div>';
    $('#check', el).onclick = () => {
      const chosen = $$('input:checked', el).map((i) => +i.value).sort();
      const correct = multi ? [...s.answer].sort() : [s.answer];
      const ok = chosen.length === correct.length && chosen.every((v, i) => v === correct[i]);
      $$('.opt', el).forEach((o, i) => { o.classList.remove('right', 'wrong'); if (ok && correct.includes(i)) o.classList.add('right'); else if (chosen.includes(i) && !correct.includes(i)) o.classList.add('wrong'); });
      $('#fb', el).innerHTML = ok
        ? `<div class="ok-box"><b>Correto!</b> ${s.explain || ''}</div>`
        : `<div class="bad-box"><b>Ainda não.</b> ${s.hint || 'Releia o conteúdo anterior e tente de novo.'}</div>`;
      if (ok) { Progress.see(ctx.key); Progress.award(qkey, s.points || 10); }
    };
  },

  match(el, s, ctx) {
    const qkey = `q:${ctx.key}`;
    el.innerHTML = `
      <div class="badge">🧩 Exercício · ${s.points || 20} pts</div>
      <h1>${esc(s.title)}</h1>
      <div class="prose">${s.intro || ''}</div>
      <div class="match">${s.items.map((it, i) => `
        <div class="match-row" data-i="${i}"><div class="match-q">${it.prompt}</div>
        <select><option value="">— escolha —</option>${(it.options || s.options).map((o) => `<option>${esc(o)}</option>`).join('')}</select>
        <div class="match-why"></div></div>`).join('')}</div>
      <button class="btn" id="check">Verificar</button>
      <div class="feedback" id="fb"></div>`;
    if (Progress.has(qkey)) $('#fb', el).innerHTML = '<div class="ok-box">Você já concluiu este exercício. ✅</div>';
    $('#check', el).onclick = () => {
      let right = 0;
      $$('.match-row', el).forEach((row) => {
        const it = s.items[+row.dataset.i];
        const v = $('select', row).value;
        const accepted = Array.isArray(it.answer) ? it.answer : [it.answer];
        const ok = accepted.includes(v);
        row.classList.toggle('right', ok);
        row.classList.toggle('wrong', !ok);
        $('.match-why', row).innerHTML = ok && it.why ? it.why : (!ok && v && it.wrongWhy ? it.wrongWhy : '');
        if (ok) right++;
      });
      const all = right === s.items.length;
      $('#fb', el).innerHTML = all ? `<div class="ok-box"><b>Perfeito!</b> ${s.explain || ''}</div>` : `<div class="bad-box">${right} de ${s.items.length} corretos. Ajuste os itens em vermelho.</div>`;
      if (all) { Progress.see(ctx.key); Progress.award(qkey, s.points || 20); }
    };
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

  story(el, s, ctx) {
    const qkey = `q:${ctx.key}`;
    const pts = stepPoints(s);
    el.innerHTML = `
      <div class="badge">🧭 Cenário interativo · ${pts} pts</div>
      <h1>${esc(s.title)}</h1>
      <div class="prose">${s.intro || ''}</div>
      ${Progress.has(qkey) ? '<div class="ok-box">Você já chegou ao final correto deste cenário. ✅ Pode jogar de novo para explorar os outros caminhos.</div>' : ''}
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
      if (n.end === 'good') { Progress.see(ctx.key); Progress.award(qkey, pts, s.title); }
      const r = $('#restart', box);
      if (r) r.onclick = () => { trail.length = 0; render(s.start); };
      if (trail.length) box.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    render(s.start);
  },

  widget(el, s, ctx) {
    el.innerHTML = `${s.title ? `<div class="badge">🧪 Laboratório</div><h1>${esc(s.title)}</h1>` : ''}${s.intro ? `<div class="prose">${s.intro}</div>` : ''}<div class="widget"></div>`;
    Widgets[s.widget]($('.widget', el), s, ctx);
    refreshChallengeBadges();
  },
};

function refreshChallengeBadges() {
  $$('[data-challenge]').forEach((b) => {
    const id = b.dataset.challenge;
    const c = CHALLENGES[id];
    const done = Progress.has(`ch:${id}`);
    b.classList.toggle('done', done);
    b.innerHTML = `${done ? '✅' : '🎯'} <b>${esc(c.title)}</b> <span class="pts">${c.points} pts</span><div class="muted">${esc(c.desc)}</div>`;
  });
}
window.refreshChallengeBadges = refreshChallengeBadges;

renderScore();
route();
