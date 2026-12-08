/* Entra ID Lab — conteúdo da aula.
 * Para criar/alterar aulas, edite este arquivo. Tipos de passo:
 *   text   { title, html }
 *   quiz   { question, options[], answer: índice | [índices], explain, hint, points }
 *   match  { title, intro, options[], items:[{prompt, answer, why}], points }
 *   flow   { title, intro, attack?, defense?, actors:[{id,label,icon,tone}], messages:[{from,to,label,detail,code,tone:'bad'|'good'|'warn',loot,defense}], outro }
 *   story  { title, intro, start, nodes:{ id:{ text, choices:[{label,to,note}] | end:'good'|'bad', feedback } }, points }
 *   widget { title, intro, widget: 'oauthLab'|'jwt'|'caSim'|'signins', ...opções }
 */
'use strict';

const CHALLENGES = {
  authcode:              { module: 'lab-oauth', points: 30, title: 'Obter tokens com Authorization Code + PKCE', desc: 'Faça login no IdP simulado e troque o code por tokens.' },
  'graph-me':            { module: 'lab-oauth', points: 20, title: 'Chamar a API /me com sucesso', desc: 'Use o access token delegado para ler o próprio perfil.' },
  'graph-403-delegated': { module: 'lab-oauth', points: 20, title: 'Receber um 403 com token delegado', desc: 'Chame /users com um token que só tem User.Read.' },
  'client-cred':         { module: 'lab-oauth', points: 30, title: 'Token de aplicativo (client credentials)', desc: 'Autentique um daemon com client_id + segredo.' },
  'graph-403-app':       { module: 'lab-oauth', points: 20, title: 'App sem permissão recebe 403', desc: 'Use o "Daemon Sem Permissão" para chamar /users.' },
  'graph-users-app':     { module: 'lab-oauth', points: 20, title: 'Listar usuários como aplicativo', desc: 'Use o daemon que tem a app role User.Read.All.' },
  'device-code':         { module: 'lab-oauth', points: 30, title: 'Concluir o fluxo Device Code', desc: 'Autentique um "dispositivo sem navegador".' },
  refresh:               { module: 'lab-oauth', points: 20, title: 'Renovar com refresh token', desc: 'Obtenha um novo access token sem novo login.' },
  'signin-fail':         { module: 'lab-oauth', points: 10, title: 'Encontrar uma falha nos sign-in logs', desc: 'Erre a senha (ou use a conta desligada) e ache o evento no log.' },
  'jwt-decode':          { module: 'tokens', points: 10, title: 'Decodificar um JWT', desc: 'Abra um token no inspetor.' },
  'jwt-tamper':          { module: 'tokens', points: 20, title: 'Provar que adulterar um token não funciona', desc: 'Altere o payload e veja a validação de assinatura falhar.' },
  'ca-legacy':           { module: 'acesso-condicional', points: 30, title: 'CA: bloquear autenticação legada', desc: 'Legado bloqueado para todos; navegador continua funcionando.' },
  'ca-admin-mfa':        { module: 'acesso-condicional', points: 30, title: 'CA: MFA para administradores', desc: 'Toda função administrativa faz MFA; usuários comuns no escritório não.' },
  'ca-risk':             { module: 'acesso-condicional', points: 30, title: 'CA: bloquear entrada de risco alto', desc: 'Risco alto = bloqueio.' },
  'ca-location':         { module: 'acesso-condicional', points: 30, title: 'CA: MFA fora da rede corporativa', desc: 'Qualquer usuário (inclusive convidados) fora do escritório faz MFA.' },
  'aitm-demo':           { module: 'roubo-credenciais', points: 30, title: 'Ver um ataque AiTM roubar a sessão', desc: 'Caia no phishing (de propósito) e veja o proxy levar o cookie pós-MFA.' },
  'aitm-passkey':        { module: 'roubo-credenciais', points: 30, title: 'Derrotar o AiTM com passkey', desc: 'Repita o ataque com passkey (FIDO2) e veja-o falhar.' },
  'spray-run':           { module: 'ataques', points: 10, title: 'Executar um password spray (simulado)', desc: 'Veja como uma senha previsível cai em várias contas.' },
  'spray-investigate':   { module: 'ataques', points: 40, title: 'Investigar o password spray no SOC', desc: 'Ache o IP, a conta comprometida e a correção.' },
  'mfa-fatigue-report':  { module: 'ataques', points: 30, title: 'Resistir ao MFA fatigue e reportar', desc: 'Não aprove: reporte a atividade suspeita.' },
  'mfa-number-matching': { module: 'ataques', points: 30, title: 'Ver o number matching barrar o bombardeio', desc: 'Repita com number matching ativado.' },
  'ca-breakglass':       { module: 'acesso-condicional', points: 40, title: 'CA: proteger a conta de emergência', desc: 'A conta break-glass nunca pode ser travada pelas suas políticas.' },
};

const MODULES = [
  // ===========================================================================
  {
    id: 'intro', icon: '👋', title: 'Boas-vindas', duration: '5 min',
    summary: 'Como funciona o laboratório, o tenant simulado e o sistema de pontos.',
    steps: [
      { type: 'text', title: 'Bem-vindo ao Entra ID Lab', html: `
        <p>Esta aula roda <b>inteira dentro de um container Docker</b>. Nada aqui toca um tenant real da Microsoft — por isso você pode errar à vontade.</p>
        <div class="cards3">
          <div class="mini"><b>📖 Conceitos</b><p>Textos curtos e diretos, com analogias e boas práticas de mercado.</p></div>
          <div class="mini"><b>🎬 Fluxos animados</b><p>Diagramas de sequência que você avança passo a passo, vendo cada requisição HTTP.</p></div>
          <div class="mini"><b>🧪 Laboratórios</b><p>Um provedor de identidade simulado emite <b>tokens JWT reais</b> que você usa contra uma API.</p></div>
        </div>
        <p>A cada quiz, exercício e desafio você ganha pontos. Acompanhe no canto superior direito e na página <a href="#/placar">Placar</a>.</p>
        <h3>Como navegar</h3>
        <ul><li>Use <b>Próximo →</b> ou clique nas bolinhas acima para pular entre passos.</li>
        <li>O menu lateral mostra seu progresso em cada módulo.</li>
        <li>O progresso fica salvo <b>no seu navegador</b> (localStorage).</li></ul>` },
      { type: 'text', title: 'O que tem dentro do container', html: `
        <pre class="diagram">
┌──────────────────────── container: entra-id-lab ────────────────────────┐
│                                                                          │
│   🌐 Portal da aula  ──────►  /            (esta página)                 │
│                                                                          │
│   🛡️ IdP simulado    ──────►  /{tenant}/oauth2/v2.0/authorize            │
│      (estilo Entra ID v2)     /{tenant}/oauth2/v2.0/token                │
│                               /{tenant}/oauth2/v2.0/devicecode           │
│                               /{tenant}/v2.0/.well-known/openid-config…  │
│                               /{tenant}/discovery/v2.0/keys   (JWKS)     │
│                                                                          │
│   📊 "Graph" simulada ──────►  /graph/v1.0/me   /graph/v1.0/users        │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘</pre>
        <p>Os endpoints seguem o <b>mesmo formato</b> do Microsoft Entra ID (v2.0), e os erros usam os <b>mesmos códigos AADSTS</b> que você verá no mundo real. Assim o que você aprende aqui vale para o tenant de produção.</p>
        <p>Veja as contas, apps e endpoints na página <a href="#/tenant">Tenant do lab</a>. Você também pode usar <code>curl</code>, Postman ou uma biblioteca MSAL apontando para este container.</p>` },
      { type: 'flow', title: 'Seu primeiro login neste laboratório', intro: '<p>Antes de tudo, veja o caminho que uma requisição percorre aqui dentro. Clique em <b>Próximo passo</b> (ou <b>Auto</b>) — todos os módulos têm fluxos assim.</p>',
        actors: [{ id: 'aluno', label: 'Você (navegador)', icon: '🧑‍🎓' }, { id: 'portal', label: 'Portal da aula', icon: '🌐' }, { id: 'idp', label: 'IdP simulado', icon: '🛡️' }, { id: 'graph', label: 'Graph simulada', icon: '📊' }],
        messages: [
          { from: 'aluno', to: 'portal', label: 'Abre http://localhost:8080', detail: '<p>O container responde com o portal (HTML + JavaScript). Seu progresso fica no <code>localStorage</code> do navegador.</p>' },
          { from: 'portal', to: 'idp', label: 'Redireciona para /authorize', detail: '<p>Nos laboratórios, o portal age como um <b>app cliente</b> registrado no tenant <code>contoso-lab.local</code>.</p>' },
          { from: 'idp', to: 'aluno', label: 'Tela de login + MFA', detail: '<p>O IdP simulado mostra uma tela própria (com a faixa amarela de <b>simulador</b>). Senha do lab: <code>Lab@2026</code>, MFA: <code>123456</code>.</p>' },
          { from: 'idp', to: 'portal', label: 'Code → POST /token → JWT', detail: '<p>Tokens <b>reais</b>, assinados com RS256 por uma chave gerada quando o container sobe.</p>' },
          { from: 'portal', to: 'graph', label: 'GET /me com Bearer token', detail: '<p>A "Graph" do lab valida assinatura, audience, expiração e escopos — e devolve 200, 401 ou 403 como a real.</p>' },
          { from: 'graph', to: 'portal', label: '200 OK + seus dados', detail: '<p>Tudo isso acontece dentro do container: nada toca a Microsoft.</p>' },
        ], outro: 'Pronto: você já sabe navegar nos fluxos. Vermelho = ataque, verde = defesa.' },
      { type: 'quiz', question: 'Ao executar este laboratório, onde ficam as identidades que você vai usar?', options: ['No tenant Microsoft da sua empresa', 'Em um diretório simulado dentro do container', 'Em um Active Directory local', 'Na conta pessoal Microsoft do aluno'], answer: 1, explain: 'Tudo é simulado no container — ambiente seguro para errar.' },
    ],
  },

  // ===========================================================================
  {
    id: 'fundamentos', icon: '🧱', title: 'Fundamentos de IAM', duration: '15 min',
    summary: 'Identidade, autenticação x autorização, e onde o Entra ID se encaixa.',
    steps: [
      { type: 'text', title: 'IAM em uma frase', html: `
        <p><b>Identity and Access Management</b> é garantir que <b>a pessoa (ou sistema) certa</b> tenha <b>o acesso certo</b>, <b>aos recursos certos</b>, <b>pelo tempo certo</b> — e que isso seja <b>auditável</b>.</p>
        <div class="cards3">
          <div class="mini"><b>🪪 Identificação</b><p>"Quem você diz ser?" — o nome de usuário, o UPN, o client_id.</p></div>
          <div class="mini"><b>🔑 Autenticação (AuthN)</b><p>"Prove!" — senha, MFA, passkey, certificado. Resultado: um <i>token</i> ou sessão.</p></div>
          <div class="mini"><b>🚪 Autorização (AuthZ)</b><p>"O que você pode fazer?" — funções, grupos, escopos, permissões.</p></div>
        </div>
        <div class="callout">💡 <b>Analogia do aeroporto:</b> o documento no check-in é a <b>autenticação</b>; o cartão de embarque que diz voo, portão e assento é a <b>autorização</b>. O cartão de embarque é o <i>token</i>: o portão confia nele sem pedir seu RG de novo.</div>
        <h3>Os pilares do IAM moderno</h3>
        <ul>
          <li><b>Zero Trust</b>: "nunca confie, sempre verifique" — cada acesso é avaliado com sinais (usuário, dispositivo, local, risco).</li>
          <li><b>Menor privilégio</b>: só o necessário, só pelo tempo necessário (JIT).</li>
          <li><b>Identidade é o novo perímetro</b>: com SaaS e trabalho remoto, o firewall não protege mais o acesso — a identidade sim.</li>
          <li><b>Ciclo de vida</b>: Joiner → Mover → Leaver. Acesso que não é removido vira risco.</li>
        </ul>` },
      { type: 'text', title: 'O que é o Microsoft Entra ID', html: `
        <p>O <b>Microsoft Entra ID</b> (nome do antigo <i>Azure Active Directory</i> desde 2023) é o serviço de identidade em nuvem da Microsoft. Ele autentica usuários e aplicativos para o Microsoft 365, Azure e milhares de apps SaaS e aplicativos próprios.</p>
        <h3>Tenant</h3>
        <p>Um <b>tenant</b> é uma instância dedicada do Entra ID para uma organização. Ele tem um <b>Tenant ID</b> (GUID) e um ou mais domínios (ex.: <code>contoso.com</code>, <code>contoso.onmicrosoft.com</code>). Tudo — usuários, grupos, apps, políticas — vive dentro de um tenant.</p>
        <h3>Entra ID ≠ Active Directory "de servidor"</h3>
        <table class="table"><thead><tr><th></th><th>AD DS (on-premises)</th><th>Microsoft Entra ID</th></tr></thead><tbody>
          <tr><td>Protocolos</td><td>Kerberos, NTLM, LDAP</td><td>OAuth 2.0, OpenID Connect, SAML 2.0, SCIM</td></tr>
          <tr><td>Estrutura</td><td>Florestas, domínios, OUs, GPOs</td><td>Tenant plano, unidades administrativas, políticas de CA</td></tr>
          <tr><td>Dispositivos</td><td>Ingresso no domínio + GPO</td><td>Entra joined / registered + Intune</td></tr>
          <tr><td>Acesso</td><td>Rede interna</td><td>Internet, qualquer lugar (Zero Trust)</td></tr>
        </tbody></table>
        <p>Em ambientes <b>híbridos</b>, o <b>Entra Connect</b> ou o <b>Entra Cloud Sync</b> sincronizam usuários do AD DS para o Entra ID (com Password Hash Sync, Pass-through Auth ou federação).</p>
        <h3>Licenciamento (resumo)</h3>
        <ul><li><b>Free</b>: diretório, SSO, MFA via <i>Security Defaults</i>.</li>
        <li><b>P1</b>: Acesso Condicional, grupos dinâmicos, SSPR com writeback.</li>
        <li><b>P2</b>: ID Protection (risco), PIM, Access Reviews.</li>
        <li><b>Entra ID Governance</b>: Lifecycle Workflows, Entitlement Management avançado.</li></ul>` },
      { type: 'flow', title: 'Single Sign-On: um login, vários apps', intro: '<p>O SSO é o que faz o Entra ID ser o "porteiro único" da empresa. Repare onde nasce a <b>sessão</b> — ela é ao mesmo tempo conveniência e alvo de ataque.</p>',
        actors: [{ id: 'user', label: 'Usuário', icon: '👤' }, { id: 'mail', label: 'App A (E-mail)', icon: '📧' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }, { id: 'crm', label: 'App B (CRM)', icon: '📈' }],
        messages: [
          { from: 'user', to: 'mail', label: 'Abre o e-mail', detail: '<p>O app não sabe quem é o usuário: não há sessão local.</p>' },
          { from: 'mail', to: 'idp', label: 'Redireciona para login', detail: '<p>Via OIDC (ou SAML, em apps legados). O app <b>confia</b> no Entra para autenticar.</p>' },
          { from: 'idp', to: 'user', label: 'Senha + MFA', detail: '<p>Autenticação forte acontece <b>uma vez</b>, no IdP.</p>' },
          { from: 'idp', to: 'idp', label: 'Cria a sessão SSO (cookie no IdP)', detail: '<p>O Entra grava um cookie de sessão no navegador para o domínio de login (e, em dispositivos Entra-joined, o <b>PRT</b> — Primary Refresh Token).</p>', loot: 'Sessão SSO (cookie/PRT)' },
          { from: 'idp', to: 'mail', label: 'Token do App A', detail: '<p>O app A recebe o id_token/access token e cria a própria sessão.</p>' },
          { from: 'user', to: 'crm', label: 'Abre o CRM', detail: '<p>Outro app, outro domínio.</p>' },
          { from: 'crm', to: 'idp', label: 'Redireciona para login', detail: '<p>Mesmo IdP.</p>' },
          { from: 'idp', to: 'idp', label: 'Reconhece a sessão — sem pedir senha', detail: '<p>O Entra vê o cookie de sessão válido. <b>O Acesso Condicional é avaliado de novo</b> para este app (pode exigir MFA ou dispositivo).</p>', tone: 'good' },
          { from: 'idp', to: 'crm', label: 'Token do App B', detail: '<p>Login transparente. Um login → vários apps.</p>' },
        ], lootTitle: '🔑 Sessão criada', outro: '⚠️ Se um atacante roubar a <b>sessão</b> (cookie/PRT), ele ganha o SSO inteiro sem senha nem MFA. Veremos isso no módulo "Como atacantes roubam credenciais".' },
      { type: 'quiz', question: 'Um usuário consegue entrar no Microsoft 365 mas recebe "acesso negado" ao abrir o app de RH. Qual etapa falhou?', options: ['Identificação', 'Autenticação', 'Autorização', 'Federação'], answer: 2, explain: 'Ele provou quem é (autenticou), mas não tem permissão para aquele recurso: falha de autorização. Em HTTP isso costuma ser 403, enquanto falha de autenticação é 401.' },
      { type: 'match', title: 'AD DS ou Entra ID?', intro: '<p>Classifique cada conceito.</p>', options: ['AD DS (on-premises)', 'Microsoft Entra ID', 'Ambos (híbrido)'], points: 20, items: [
        { prompt: 'Tickets Kerberos e NTLM', answer: 'AD DS (on-premises)' },
        { prompt: 'Políticas de Acesso Condicional', answer: 'Microsoft Entra ID' },
        { prompt: 'Group Policy Objects (GPO) e OUs', answer: 'AD DS (on-premises)' },
        { prompt: 'Tokens OAuth 2.0 / OpenID Connect', answer: 'Microsoft Entra ID' },
        { prompt: 'Usuário sincronizado via Entra Connect', answer: 'Ambos (híbrido)', why: 'O objeto nasce no AD DS e é projetado no Entra ID (onPremisesSyncEnabled = true).' },
        { prompt: 'Privileged Identity Management (PIM)', answer: 'Microsoft Entra ID' },
      ] },
      { type: 'quiz', question: 'Quais afirmações sobre um tenant do Entra ID estão corretas?', options: ['É identificado por um GUID (Tenant ID)', 'Pode ter vários domínios verificados', 'Precisa de um controlador de domínio on-premises', 'Contém usuários, grupos, apps e políticas'], answer: [0, 1, 3], explain: 'O tenant é 100% nuvem; AD DS só entra em cenários híbridos.' },
    ],
  },

  // ===========================================================================
  {
    id: 'objetos', icon: '👥', title: 'Identidades e objetos', duration: '15 min',
    summary: 'Usuários, convidados, grupos, app registrations, service principals e managed identities.',
    steps: [
      { type: 'text', title: 'Usuários e grupos', html: `
        <h3>Tipos de usuário</h3>
        <ul>
          <li><b>Member</b>: colaborador da organização. Pode ser <i>cloud-only</i> ou <i>sincronizado</i> do AD.</li>
          <li><b>Guest (B2B)</b>: identidade externa convidada (parceiro, fornecedor). Autentica no tenant <i>dele</i> e acessa recursos no <i>seu</i>. UPN típico: <code>joao_parceiro.com#EXT#@contoso.onmicrosoft.com</code>.</li>
        </ul>
        <div class="callout">🔎 Identificador imutável: <b>Object ID (oid)</b>. O UPN e o e-mail podem mudar (casamento, troca de domínio). Use o <code>oid</code> para vincular permissões em aplicações.</div>
        <h3>Grupos</h3>
        <table class="table"><thead><tr><th>Tipo</th><th>Para quê</th></tr></thead><tbody>
          <tr><td><b>Segurança</b></td><td>Conceder acesso (apps, CA, RBAC, licenças).</td></tr>
          <tr><td><b>Microsoft 365</b></td><td>Colaboração: caixa compartilhada, Teams, SharePoint.</td></tr>
        </tbody></table>
        <p>Associação <b>atribuída</b> (manual) ou <b>dinâmica</b> (regra sobre atributos, ex.: <code>user.department -eq "Vendas"</code>). Grupos dinâmicos são a base da automação de <i>Joiner/Mover</i>.</p>` },
      { type: 'text', title: 'Identidades de aplicativos', html: `
        <p>Aplicações também têm identidade — e são o alvo preferido de atacantes, porque raramente têm MFA.</p>
        <div class="cards3">
          <div class="mini"><b>🧩 App registration</b><p>A <b>definição</b> global do app (objeto <i>Application</i>): client ID, redirect URIs, segredos/certificados, permissões que ele <i>pode</i> pedir.</p></div>
          <div class="mini"><b>🏢 Enterprise app (Service Principal)</b><p>A <b>instância</b> do app dentro de um tenant. É nela que ficam consentimentos, atribuição de usuários, SSO e logs.</p></div>
          <div class="mini"><b>🤖 Managed identity</b><p>Service principal gerenciado pelo Azure para um recurso (VM, Function…). <b>Sem segredo para vazar</b> — a plataforma rotaciona a credencial.</p></div>
        </div>
        <div class="callout">💡 <b>Analogia:</b> o <i>App registration</i> é a "planta da casa"; o <i>Service principal</i> é a casa construída em cada terreno (tenant). Um app multi-tenant tem 1 registration e N service principals.</div>
        <h3>Credenciais de app — do pior ao melhor</h3>
        <ol><li>Client secret (senha) — vaza em repositórios, expira e quebra produção.</li>
        <li>Certificado — melhor, chave privada não trafega.</li>
        <li><b>Federated credentials</b> (workload identity federation, ex.: GitHub Actions) ou <b>managed identity</b> — sem segredo armazenado.</li></ol>` },
      { type: 'flow', title: 'Managed identity: token sem nenhum segredo', defense: true, intro: '<p>Uma VM do Azure precisa ler um segredo no Key Vault. Repare que <b>ninguém</b> guarda senha ou client secret.</p>',
        actors: [{ id: 'vm', label: 'VM / app no Azure', icon: '⚙️' }, { id: 'imds', label: 'Endpoint de identidade local', icon: '🏷️' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }, { id: 'kv', label: 'Key Vault', icon: '🔐' }],
        messages: [
          { from: 'vm', to: 'imds', label: 'GET token (só acessível de dentro da VM)', code: 'GET http://169.254.169.254/metadata/identity/oauth2/token\n    ?api-version=2018-02-01&resource=https://vault.azure.net\nMetadata: true', detail: '<p>O IMDS só responde de dentro da própria VM. (Em App Service/Functions o endpoint vem na variável <code>IDENTITY_ENDPOINT</code>.)</p>' },
          { from: 'imds', to: 'idp', label: 'Plataforma autentica o service principal', detail: '<p>A credencial da managed identity é gerenciada e <b>rotacionada pelo Azure</b>. Ninguém a vê.</p>', tone: 'good' },
          { from: 'idp', to: 'imds', label: 'access_token (aud = Key Vault)' },
          { from: 'imds', to: 'vm', label: 'Token entregue ao código' },
          { from: 'vm', to: 'kv', label: 'GET /secrets/db-password (Bearer)', detail: '<p>O Key Vault checa o Azure RBAC: a identidade tem <code>Key Vault Secrets User</code>?</p>' },
          { from: 'kv', to: 'vm', label: '200 OK — segredo', tone: 'good' },
        ], outro: 'Sem segredo no código, no repositório ou no pipeline: nada para vazar. Prefira managed identity sempre que o workload roda no Azure.' },
      { type: 'flow', title: 'Consentimento: como um app SaaS entra no seu tenant', intro: '<p>Quando alguém consente um app multi-tenant, o Entra cria um <b>service principal</b> no seu tenant. É assim que apps (bons ou maliciosos) ganham permissões.</p>',
        actors: [{ id: 'adm', label: 'Admin', icon: '🧑‍💼' }, { id: 'saas', label: 'App SaaS', icon: '🧩' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }, { id: 'ten', label: 'Seu tenant', icon: '🗂️' }],
        messages: [
          { from: 'adm', to: 'saas', label: 'Clica em "Conectar com a conta corporativa"' },
          { from: 'saas', to: 'idp', label: '/authorize com as permissões desejadas', detail: '<p>O app pede escopos (ex.: <code>User.Read</code>, <code>Calendars.Read</code>) ou permissões de aplicativo.</p>' },
          { from: 'idp', to: 'adm', label: 'Tela de consentimento', detail: '<p>Mostra editor (verificado ou não), permissões e a opção <b>"Consentir em nome da organização"</b>.</p>' },
          { from: 'adm', to: 'idp', label: 'Aceita' },
          { from: 'idp', to: 'ten', label: 'Cria o Service Principal + concessões', detail: '<p>Surge um <b>Enterprise app</b> e objetos de concessão (<code>oauth2PermissionGrant</code> para delegadas, <code>appRoleAssignment</code> para de aplicativo).</p>', tone: 'warn' },
          { from: 'idp', to: 'saas', label: 'Tokens emitidos', detail: '<p>A partir daqui o app acessa os dados conforme o consentimento — até alguém <b>revogar</b>.</p>' },
        ], outro: 'Revise periodicamente <b>Enterprise apps → Permissões</b>. Consentimento é uma porta de entrada — veja o ataque de consent phishing no módulo de ataques.' },
      { type: 'match', title: 'Que identidade usar?', intro: '<p>Para cada cenário, escolha o tipo de identidade mais adequado.</p>', options: ['Usuário Member', 'Usuário Guest (B2B)', 'Managed identity', 'App registration com certificado/federação', 'Grupo dinâmico'], items: [
        { prompt: 'Uma Azure Function precisa ler segredos do Key Vault', answer: 'Managed identity', why: 'Recurso Azure → managed identity, sem segredo para gerenciar.' },
        { prompt: 'Consultor de uma empresa parceira precisa acessar um site do SharePoint', answer: 'Usuário Guest (B2B)' },
        { prompt: 'Um pipeline do GitHub Actions faz deploy no Azure', answer: 'App registration com certificado/federação', why: 'Workload identity federation: o GitHub troca seu token OIDC por um token do Entra — sem secret no repositório.' },
        { prompt: 'Todos do departamento Financeiro devem receber acesso ao ERP automaticamente', answer: 'Grupo dinâmico' },
        { prompt: 'Nova analista contratada pelo RH', answer: 'Usuário Member' },
      ] },
      { type: 'quiz', question: 'Um app SaaS multi-tenant é usado por 50 empresas. Quantos objetos <i>Application</i> e quantos <i>Service principals</i> existem?', options: ['50 Applications e 50 Service principals', '1 Application e 50 Service principals', '1 Application e 1 Service principal', '50 Applications e 1 Service principal'], answer: 1, explain: 'A definição (Application) fica no tenant do fornecedor; cada cliente recebe um service principal no próprio tenant quando consente.' },
    ],
  },

  // ===========================================================================
  {
    id: 'protocolos', icon: '🔄', title: 'OAuth 2.0 e OpenID Connect', duration: '25 min',
    summary: 'Os fluxos que todo profissional de IAM precisa enxergar: Auth Code + PKCE, Client Credentials e Device Code.',
    steps: [
      { type: 'text', title: 'Três protocolos, três papéis', html: `
        <table class="table"><thead><tr><th>Protocolo</th><th>Serve para</th><th>Entrega</th></tr></thead><tbody>
          <tr><td><b>OAuth 2.0</b></td><td><b>Autorização delegada</b>: um app acessar uma API</td><td>access token (+ refresh token)</td></tr>
          <tr><td><b>OpenID Connect</b></td><td><b>Autenticação</b>: saber quem é o usuário (camada sobre o OAuth)</td><td>id_token (JWT)</td></tr>
          <tr><td><b>SAML 2.0</b></td><td>SSO web em apps corporativos legados/SaaS</td><td>Assertion XML assinada</td></tr>
        </tbody></table>
        <h3>Papéis do OAuth</h3>
        <ul><li><b>Resource owner</b> — o usuário dono dos dados.</li>
        <li><b>Client</b> — o aplicativo que quer acessar.</li>
        <li><b>Authorization server</b> — o Entra ID (emite tokens).</li>
        <li><b>Resource server</b> — a API (ex.: Microsoft Graph) que valida o token.</li></ul>
        <h3>Tipos de cliente</h3>
        <ul><li><b>Confidencial</b>: roda em servidor e guarda segredo/certificado (web app, daemon).</li>
        <li><b>Público</b>: não consegue guardar segredo (SPA, mobile, desktop, CLI) → usa <b>PKCE</b>.</li></ul>
        <div class="callout">⚠️ <b>Implicit flow e ROPC (usuário+senha direto para o app) são legados.</b> Não suportam bem MFA/CA e expõem credenciais/tokens. Use Authorization Code + PKCE.</div>` },
      { type: 'flow', title: 'Authorization Code + PKCE (usuário em um app)', intro: '<p>O fluxo mais importante: usado por apps web, SPAs, mobile e desktop. Avance passo a passo e observe o que trafega.</p>',
        actors: [{ id: 'user', label: 'Usuário / Navegador', icon: '👤' }, { id: 'app', label: 'App cliente', icon: '🧩' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }, { id: 'api', label: 'API (Graph)', icon: '📊' }],
        messages: [
          { from: 'user', to: 'app', label: 'Clica em "Entrar"', detail: '<p>O app não tem sessão para o usuário e inicia o login.</p>' },
          { from: 'app', to: 'app', label: 'Gera code_verifier e code_challenge', detail: '<p><b>PKCE</b> (Proof Key for Code Exchange): o app cria um segredo aleatório (<code>code_verifier</code>) e calcula <code>code_challenge = BASE64URL(SHA256(code_verifier))</code>. Só o hash vai na URL.</p><p>Também gera <code>state</code> (anti-CSRF) e <code>nonce</code> (anti-replay do id_token).</p>' },
          { from: 'app', to: 'idp', label: 'Redireciona para /authorize', detail: '<p>Front-channel: o navegador é redirecionado ao Entra ID.</p>', code: 'GET https://login.microsoftonline.com/{tenant}/oauth2/v2.0/authorize\n  ?client_id=11111111-...\n  &response_type=code\n  &redirect_uri=https://app.contoso.com/callback\n  &scope=openid profile offline_access User.Read\n  &state=xyz&nonce=abc\n  &code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM\n  &code_challenge_method=S256' },
          { from: 'idp', to: 'user', label: 'Login + MFA + consentimento', detail: '<p>Aqui acontece tudo que é "do Entra": senha/passkey, avaliação de <b>Acesso Condicional</b>, MFA, e a tela de <b>consentimento</b> se o app pede permissões ainda não aprovadas.</p><p>O app <b>nunca vê a senha</b> do usuário.</p>' },
          { from: 'user', to: 'idp', label: 'Credenciais + segundo fator', detail: '<p>Se a autenticação falhar você verá códigos como <code>AADSTS50126</code> (senha) ou <code>AADSTS50076</code> (MFA exigido).</p>' },
          { from: 'idp', to: 'app', label: '302 → redirect_uri?code=…&state=…', detail: '<p>O Entra redireciona de volta com um <b>authorization code</b> de uso único (~10 min). O app confere se o <code>state</code> é o mesmo que enviou.</p><p>O redirect_uri precisa bater <b>exatamente</b> com o registrado — senão <code>AADSTS50011</code>.</p>', code: 'HTTP/1.1 302 Found\nLocation: https://app.contoso.com/callback?code=0.AXkA...&state=xyz' },
          { from: 'app', to: 'idp', label: 'POST /token (code + code_verifier)', detail: '<p>Back-channel (sem passar pela barra de endereço). O Entra recalcula o hash do <code>code_verifier</code> e compara com o <code>code_challenge</code>. Um atacante que roubou o code não tem o verifier → <b>PKCE bloqueia a interceptação</b>.</p><p>Clientes confidenciais também enviam o segredo/certificado.</p>', code: 'POST /{tenant}/oauth2/v2.0/token\nContent-Type: application/x-www-form-urlencoded\n\ngrant_type=authorization_code\n&client_id=11111111-...\n&code=0.AXkA...\n&redirect_uri=https://app.contoso.com/callback\n&code_verifier=dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk' },
          { from: 'idp', to: 'app', label: 'id_token + access_token + refresh_token', detail: '<ul><li><b>id_token</b>: quem é o usuário — para o <i>app</i>.</li><li><b>access_token</b>: credencial para a <i>API</i> (aud = API).</li><li><b>refresh_token</b>: renova tokens sem novo login (pediu <code>offline_access</code>).</li></ul>' },
          { from: 'app', to: 'api', label: 'GET /me — Authorization: Bearer …', detail: '<p>O app envia o access token no header. Ele é um "bearer token": <b>quem tiver, usa</b> — por isso o roubo de tokens é tão perigoso.</p>', code: 'GET https://graph.microsoft.com/v1.0/me\nAuthorization: Bearer eyJ0eXAiOiJKV1Qi...' },
          { from: 'api', to: 'app', label: '200 OK (após validar o token)', detail: '<p>A API valida: <b>assinatura</b> (chave pública do JWKS), <b>iss</b> (tenant certo), <b>aud</b> (sou eu?), <b>exp/nbf</b>, e as permissões em <b>scp</b>/<b>roles</b>. Sem o escopo → 403.</p>' },
        ],
        outro: 'Você viu o fluxo completo. No Módulo 4 você vai executá-lo de verdade contra o IdP do container.' },
      { type: 'flow', title: 'Client Credentials (app sem usuário)', intro: '<p>Para <b>daemons, jobs e integrações servidor-a-servidor</b>. Não há usuário, logo não há MFA, consentimento interativo nem <code>scp</code>.</p>',
        actors: [{ id: 'app', label: 'Daemon / serviço', icon: '⚙️' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }, { id: 'api', label: 'API (Graph)', icon: '📊' }],
        messages: [
          { from: 'app', to: 'idp', label: 'POST /token (client_id + segredo/certificado)', detail: '<p>O escopo é sempre <code>{recurso}/.default</code>: "me dê todas as permissões de aplicativo já concedidas para este recurso".</p>', code: 'POST /{tenant}/oauth2/v2.0/token\n\ngrant_type=client_credentials\n&client_id=22222222-...\n&client_secret=***\n&scope=https://graph.microsoft.com/.default' },
          { from: 'idp', to: 'idp', label: 'Valida credencial e busca app roles concedidas', detail: '<p>Permissões de <b>aplicativo</b> (ex.: <code>User.Read.All</code>) exigem <b>consentimento de administrador</b>. Elas valem para o tenant inteiro — por isso são tão sensíveis.</p>' },
          { from: 'idp', to: 'app', label: 'access_token (roles, idtyp=app)', detail: '<p>O token traz <code>roles: ["User.Read.All"]</code> e nenhum <code>scp</code>. Sem refresh token: o app simplesmente pede outro quando expirar.</p>' },
          { from: 'app', to: 'api', label: 'GET /users — Bearer …', detail: '<p>Note que <code>/me</code> não faz sentido aqui: não existe "eu" num token de aplicativo.</p>' },
          { from: 'api', to: 'app', label: '200 OK ou 403 (sem a role)', detail: '<p>Se o app não tiver a permissão concedida, o token vem <b>sem</b> a claim <code>roles</code> e a API responde 403.</p>' },
        ] },
      { type: 'flow', title: 'Device Code (dispositivos sem navegador)', intro: '<p>Para CLIs (Azure CLI, PowerShell), TVs e IoT. O usuário autentica em <b>outro</b> dispositivo.</p>',
        actors: [{ id: 'dev', label: 'CLI / TV', icon: '📺' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }, { id: 'user', label: 'Usuário (celular/PC)', icon: '📱' }],
        messages: [
          { from: 'dev', to: 'idp', label: 'POST /devicecode', code: 'POST /{tenant}/oauth2/v2.0/devicecode\n\nclient_id=44444444-...&scope=User.Read offline_access' },
          { from: 'idp', to: 'dev', label: 'device_code + user_code + verification_uri', detail: '<p>O <code>device_code</code> é secreto (fica no dispositivo); o <code>user_code</code> (ex.: <code>A1B2C3D4</code>) é mostrado ao usuário.</p>' },
          { from: 'dev', to: 'user', label: '"Acesse …/devicelogin e digite A1B2C3D4"' },
          { from: 'user', to: 'idp', label: 'Digita o código, autentica, consente', detail: '<p>⚠️ <b>Device code phishing</b>: o atacante inicia o fluxo e manda o código para a vítima por e-mail/Teams. A vítima autentica e o <i>atacante</i> recebe os tokens. Mitigação: política de Acesso Condicional com a condição <b>Authentication flows → Device code flow</b> bloqueando quem não precisa.</p>' },
          { from: 'dev', to: 'idp', label: 'Polling POST /token (authorization_pending…)', detail: '<p>O dispositivo pergunta a cada <code>interval</code> segundos. Enquanto o usuário não termina: <code>authorization_pending</code>; se perguntar rápido demais: <code>slow_down</code>.</p>' },
          { from: 'idp', to: 'dev', label: 'access_token + refresh_token', detail: '<p>Pronto — o CLI está autenticado como o usuário.</p>' },
        ] },
      { type: 'flow', title: 'On-Behalf-Of: uma API chamando outra pelo usuário', intro: '<p>Arquiteturas reais têm cadeias: o SPA chama a <b>sua API</b>, que precisa chamar a <b>Graph</b> como o mesmo usuário. Para isso existe o fluxo <b>OBO</b>.</p>',
        actors: [{ id: 'spa', label: 'SPA', icon: '🧩' }, { id: 'api', label: 'Sua API', icon: '⚙️' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }, { id: 'graph', label: 'Graph', icon: '📊' }],
        messages: [
          { from: 'spa', to: 'api', label: 'Bearer token (aud = Sua API)', detail: '<p>O token do SPA foi emitido <b>para a sua API</b>, não para a Graph. A API não pode repassá-lo (aud errada → 401).</p>' },
          { from: 'api', to: 'idp', label: 'POST /token (jwt-bearer, on_behalf_of)', code: 'grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer\n&client_id=<API>&client_secret=***   (ou certificado)\n&assertion=<token recebido do SPA>\n&scope=https://graph.microsoft.com/User.Read\n&requested_token_use=on_behalf_of' },
          { from: 'idp', to: 'idp', label: 'Valida o token original e o consentimento', detail: '<p>O usuário continua o mesmo; MFA/CA do token original são respeitados.</p>' },
          { from: 'idp', to: 'api', label: 'Novo token (aud = Graph, mesmo usuário)' },
          { from: 'api', to: 'graph', label: 'GET /me em nome do usuário' },
          { from: 'graph', to: 'api', label: '200 OK' },
        ], outro: 'Cada salto tem um token com a audience certa. Nunca reutilize um token de uma API em outra.' },
      { type: 'text', title: 'Permissões delegadas x de aplicativo e consentimento', html: `
        <table class="table"><thead><tr><th></th><th>Delegada (scope)</th><th>Aplicativo (app role)</th></tr></thead><tbody>
          <tr><td>Quem age</td><td>O app <b>em nome de um usuário</b></td><td>O app <b>por conta própria</b></td></tr>
          <tr><td>Claim no token</td><td><code>scp</code></td><td><code>roles</code></td></tr>
          <tr><td>Acesso efetivo</td><td>Interseção: permissão do app ∩ permissão do usuário</td><td>Tudo que a permissão cobre, no tenant inteiro</td></tr>
          <tr><td>Consentimento</td><td>Usuário (se permitido) ou admin</td><td>Sempre <b>admin</b></td></tr>
          <tr><td>Fluxos</td><td>Auth Code, Device Code, OBO</td><td>Client Credentials</td></tr>
        </tbody></table>
        <div class="callout">🔐 <b>Boas práticas de consentimento:</b> restrinja o consentimento do usuário a apps de editores verificados com permissões de baixo risco, ative o <b>admin consent workflow</b> e revise periodicamente apps com permissões como <code>Mail.Read</code>, <code>Files.Read.All</code> ou <code>Directory.ReadWrite.All</code>.</div>` },
      { type: 'quiz', question: 'Um SPA em React precisa chamar a Graph em nome do usuário. Qual fluxo usar?', options: ['Implicit flow', 'Client credentials com segredo no JavaScript', 'Authorization Code com PKCE', 'ROPC (enviar usuário e senha ao app)'], answer: 2, explain: 'SPAs são clientes públicos: não guardam segredo. Auth Code + PKCE é o padrão recomendado (e o que a MSAL.js 2+ usa).' },
      { type: 'quiz', question: 'Um script noturno exporta todos os usuários para o sistema de RH, sem ninguém logado. O que ele precisa?', options: ['Permissão delegada User.Read', 'Permissão de aplicativo User.Read.All com consentimento de admin + fluxo client credentials', 'Uma conta de serviço com senha e MFA desabilitado', 'Device code flow agendado'], answer: 1, explain: 'Sem usuário → client credentials + permissão de aplicativo. Contas de "usuário de serviço" sem MFA são um anti-padrão (e conflitam com MFA obrigatório).' },
      { type: 'quiz', question: 'O que o PKCE protege?', options: ['Impede que o usuário digite a senha errada', 'Impede que alguém que interceptou o authorization code o troque por tokens', 'Criptografa o access token', 'Substitui a necessidade de HTTPS'], answer: 1, explain: 'Sem o code_verifier original, o code roubado é inútil.' },
    ],
  },

  // ===========================================================================
  {
    id: 'lab-oauth', icon: '🧪', title: 'Laboratório: fluxos na prática', duration: '30 min',
    summary: 'Execute Auth Code + PKCE, Client Credentials, Device Code e Refresh contra o IdP do container.',
    steps: [
      { type: 'text', title: 'Preparação do laboratório', html: `
        <p>Agora é com você. Os laboratórios a seguir conversam de verdade com o IdP simulado do container. Contas e segredos estão na página <a href="#/tenant">Tenant do lab</a>.</p>
        <div class="kv"><span>Senha de todas as contas</span><code>Lab@2026</code><span>Código MFA (OTP)</span><code>123456</code></div>
        <h3>Experimentos sugeridos</h3>
        <ul><li>Entre como <code>ana.souza@contoso-lab.local</code> (sem MFA) e depois como <code>bruno.lima@contoso-lab.local</code> (com MFA). Compare a claim <code>amr</code>.</li>
        <li>Tente <code>diego.ex@contoso-lab.local</code> — conta de um ex-colaborador desabilitada.</li>
        <li>Erre a senha de propósito e veja o código <code>AADSTS50126</code> — e depois o evento no log.</li>
        <li>Adicione <code>User.Read.All</code> ao escopo e entre como Ana (bloqueio por consentimento de admin). Depois entre como Carla (admin) e consinta pela organização.</li></ul>
        <h3>Prefere o terminal?</h3>
        <pre class="code">curl -s http://localhost:8080/c0a7e5b1-1ab0-4f00-9e1d-1ab000000001/v2.0/.well-known/openid-configuration | jq

# token de aplicativo
curl -s -X POST http://localhost:8080/contoso-lab.local/oauth2/v2.0/token \\
  -d grant_type=client_credentials \\
  -d client_id=22222222-2222-4222-8222-222222222222 \\
  -d "client_secret=Lab~Daemon.Secret-2026" \\
  -d "scope=https://graph.microsoft.com/.default" | jq</pre>` },
      { type: 'widget', widget: 'oauthLab', flow: 'authcode', challenges: ['authcode', 'graph-me', 'graph-403-delegated'], title: 'Authorization Code + PKCE', intro: '<p>Você é o <b>app SPA "Portal Vendas"</b>. Monte a requisição, faça login e troque o code por tokens.</p>' },
      { type: 'widget', widget: 'oauthLab', flow: 'client', challenges: ['client-cred', 'graph-403-app', 'graph-users-app'], title: 'Client Credentials', intro: '<p>Você é um <b>daemon</b>. Compare o que acontece com o app que tem a permissão <code>User.Read.All</code> e com o que não tem nenhuma. Tente também um segredo errado.</p>' },
      { type: 'widget', widget: 'oauthLab', flow: 'device', challenges: ['device-code'], title: 'Device Code', intro: '<p>Você é uma <b>ferramenta de linha de comando</b>. Inicie o fluxo, abra o link em outra aba e acompanhe o polling.</p>' },
      { type: 'flow', title: 'Refresh token: como a sessão continua (e como termina)', intro: '<p>Access tokens duram ~1 hora. Veja o que o app faz quando ele expira — e o que acontece quando o admin desliga a conta.</p>',
        actors: [{ id: 'app', label: 'App', icon: '🧩' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }, { id: 'api', label: 'API', icon: '📊' }],
        messages: [
          { from: 'app', to: 'api', label: 'GET /me com token expirado', tone: 'warn' },
          { from: 'api', to: 'app', label: '401 — token expirado (exp)', tone: 'warn' },
          { from: 'app', to: 'idp', label: 'POST /token grant_type=refresh_token' },
          { from: 'idp', to: 'idp', label: 'Checa sessão, conta habilitada e reavalia CA', detail: '<p>Renovar <b>não</b> é automático: o Entra confere se a conta está ativa, se a senha mudou, se as sessões foram revogadas e reaplica o Acesso Condicional.</p>' },
          { from: 'idp', to: 'app', label: 'Novo access token + NOVO refresh token', detail: '<p><b>Rotação</b>: o refresh token antigo deixa de valer. Se um ladrão usar o antigo, falha.</p>', tone: 'good' },
          { from: 'app', to: 'api', label: 'GET /me → 200', tone: 'good' },
          { from: 'idp', to: 'idp', label: 'Admin desabilita a conta / revoga sessões', tone: 'bad', detail: '<p><code>Revoke-MgUserSignInSession</code> (ou "Revogar sessões" no portal) invalida os refresh tokens.</p>' },
          { from: 'app', to: 'idp', label: 'Tenta renovar de novo' },
          { from: 'idp', to: 'app', label: 'invalid_grant (AADSTS50057) — faça login', tone: 'bad' },
        ], outro: 'No próximo passo você testa a renovação e a rotação na prática.' },
      { type: 'widget', widget: 'oauthLab', flow: 'refresh', challenges: ['refresh'], title: 'Refresh token e rotação', intro: '' },
      { type: 'widget', widget: 'signins', challenge: true, challenges: ['signin-fail'], title: 'Sign-in logs', intro: '<p>Todo login (sucesso ou falha) gera um evento. No Entra real: <b>Monitoramento → Logs de entrada</b>, exportáveis para Log Analytics/Sentinel. Gere uma falha (senha errada ou conta desabilitada) e encontre-a aqui.</p>' },
      { type: 'match', title: 'Troubleshooting: códigos AADSTS', intro: '<p>Os códigos de erro do Entra ID são seus melhores amigos no suporte. Associe cada código à causa. (Dica: vários deles você provocou nos laboratórios.)</p>', points: 30, options: ['Redirect URI não confere com o registrado', 'Aplicativo (client_id) não encontrado no tenant', 'Segredo do cliente inválido', 'Usuário ou senha inválidos', 'Conta desabilitada', 'Bloqueado por Acesso Condicional', 'Authorization code inválido, expirado ou já usado'], items: [
        { prompt: '<code>AADSTS50011</code>', answer: 'Redirect URI não confere com o registrado' },
        { prompt: '<code>AADSTS700016</code>', answer: 'Aplicativo (client_id) não encontrado no tenant', why: 'Também acontece quando o app existe, mas em OUTRO tenant.' },
        { prompt: '<code>AADSTS7000215</code>', answer: 'Segredo do cliente inválido', why: 'Clássico: copiar o "Secret ID" no lugar do "Value".' },
        { prompt: '<code>AADSTS50126</code>', answer: 'Usuário ou senha inválidos' },
        { prompt: '<code>AADSTS50057</code>', answer: 'Conta desabilitada' },
        { prompt: '<code>AADSTS53003</code>', answer: 'Bloqueado por Acesso Condicional' },
        { prompt: '<code>AADSTS70008</code>', answer: 'Authorization code inválido, expirado ou já usado' },
      ] },
    ],
  },

  // ===========================================================================
  {
    id: 'tokens', icon: '🎫', title: 'Tokens JWT por dentro', duration: '15 min',
    summary: 'Anatomia de id_token e access_token, claims importantes e validação.',
    steps: [
      { type: 'text', title: 'id_token, access_token e refresh_token', html: `
        <table class="table"><thead><tr><th>Token</th><th>Para quem?</th><th>Formato</th><th>Validade típica</th></tr></thead><tbody>
          <tr><td><b>id_token</b></td><td>O <b>app cliente</b> (aud = client_id). Diz quem logou.</td><td>JWT</td><td>~1 h</td></tr>
          <tr><td><b>access_token</b></td><td>A <b>API</b> (aud = API). Diz o que o app pode fazer.</td><td>JWT (opaco para o cliente!)</td><td>60–90 min</td></tr>
          <tr><td><b>refresh_token</b></td><td>O Entra ID. Renova os outros.</td><td>Opaco</td><td>Até 90 dias (sliding), revogável</td></tr>
        </tbody></table>
        <h3>Anatomia de um JWT</h3>
        <pre class="code jwt"><span class="jh">eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9</span>.<span class="jp">eyJhdWQiOiIwMDAwMDAwMy0uLi4iLCJzY3AiOiJVc2VyLlJlYWQifQ</span>.<span class="js">SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c</span></pre>
        <p><span class="jh-t">■ Header</span> (algoritmo, kid) · <span class="jp-t">■ Payload</span> (claims) · <span class="js-t">■ Assinatura</span></p>
        <div class="callout">⚠️ Um JWT é <b>assinado</b>, não <b>criptografado</b>. Qualquer um decodifica o Base64URL e lê as claims. Nunca coloque segredos em claims — e trate tokens como senhas.</div>
        <div class="callout">🧭 Regra de ouro: o <b>cliente não deve interpretar o access token</b>. Ele pertence à API. No Entra real, tokens da Graph podem até ter formato diferente. Para saber quem é o usuário, o app usa o <b>id_token</b>.</div>` },
      { type: 'text', title: 'Como uma API valida um token', html: `
        <ol>
          <li>Separa header, payload e assinatura.</li>
          <li>Pega o <code>kid</code> do header e busca a chave pública no <b>JWKS</b> (descoberto via <code>/.well-known/openid-configuration</code> → <code>jwks_uri</code>).</li>
          <li><b>Verifica a assinatura</b>. Se alguém alterou um único caractere do payload, falha.</li>
          <li>Confere <code>iss</code> (tenant esperado), <code>aud</code> (sou eu), <code>exp</code>/<code>nbf</code>.</li>
          <li>Autoriza com <code>scp</code> (delegado) ou <code>roles</code> (aplicativo), usando <code>oid</code> + <code>tid</code> como identidade.</li>
        </ol>
        <p>No próximo passo você vai abrir os tokens que gerou — e tentar adulterar um.</p>` },
      { type: 'flow', title: 'Por dentro da API: validando um token', defense: true, intro: '<p>O que uma API bem feita faz em cada requisição, em poucos milissegundos.</p>',
        actors: [{ id: 'app', label: 'App cliente', icon: '🧩' }, { id: 'api', label: 'Sua API', icon: '⚙️' }, { id: 'meta', label: 'Metadados do Entra (OIDC/JWKS)', icon: '🔑' }],
        messages: [
          { from: 'app', to: 'api', label: 'Authorization: Bearer eyJ…' },
          { from: 'api', to: 'meta', label: 'GET /.well-known/openid-configuration (em cache)', detail: '<p>Descobre <code>issuer</code> e <code>jwks_uri</code>. Bibliotecas (Microsoft.Identity.Web, MSAL, passport-azure-ad…) fazem cache.</p>' },
          { from: 'meta', to: 'api', label: 'issuer + jwks_uri' },
          { from: 'api', to: 'meta', label: 'GET /discovery/v2.0/keys' },
          { from: 'meta', to: 'api', label: 'Chaves públicas (por kid)', detail: '<p>As chaves <b>rotacionam</b>. Nunca fixe uma chave no código: busque pelo <code>kid</code>.</p>' },
          { from: 'api', to: 'api', label: '1. Verifica assinatura RS256', tone: 'good', detail: '<p>Um bit alterado no payload → assinatura inválida → 401. (Você vai provar isso no próximo passo.)</p>' },
          { from: 'api', to: 'api', label: '2. iss, aud, exp, nbf, tid', tone: 'good', detail: '<p>Token de outro tenant? De outra API? Expirado? → 401.</p>' },
          { from: 'api', to: 'api', label: '3. Autoriza: scp / roles', tone: 'good', detail: '<p>Token válido mas sem a permissão → <b>403</b>.</p>' },
          { from: 'api', to: 'app', label: '200 / 401 / 403' },
        ] },
      { type: 'widget', widget: 'jwt', challenges: ['jwt-decode', 'jwt-tamper'], title: 'Inspetor de JWT', intro: '<p>Escolha um token gerado nos laboratórios (botões) ou cole um. Passe o olho nas explicações de cada claim.</p>' },
      { type: 'quiz', question: 'Sua aplicação guarda as permissões do usuário em um banco. Qual claim usar como chave para identificar o usuário?', options: ['email', 'preferred_username / upn', 'oid (+ tid)', 'name'], answer: 2, explain: 'oid é imutável e único no tenant (com tid, único globalmente). E-mail e UPN podem mudar ou ser reaproveitados.' },
      { type: 'match', title: 'Qual claim responde?', intro: '<p>Associe cada pergunta à claim que a responde.</p>', options: ['aud', 'iss', 'exp', 'scp', 'roles', 'amr', 'tid', 'idtyp'], items: [
        { prompt: 'Este token foi emitido para a MINHA API?', answer: 'aud' },
        { prompt: 'O usuário fez MFA?', answer: 'amr' },
        { prompt: 'Quais permissões delegadas o app recebeu?', answer: 'scp' },
        { prompt: 'Quais permissões de aplicativo o daemon tem?', answer: 'roles' },
        { prompt: 'Quem emitiu este token?', answer: 'iss' },
        { prompt: 'De qual organização é este usuário?', answer: 'tid' },
        { prompt: 'Até quando posso aceitar este token?', answer: 'exp' },
        { prompt: 'É um token de usuário ou de aplicativo?', answer: 'idtyp' },
      ] },
    ],
  },

  // ===========================================================================
  {
    id: 'mfa', icon: '🔑', title: 'MFA e métodos de autenticação', duration: '15 min',
    summary: 'Força dos métodos, phishing-resistant, passkeys, SSPR e Authentication Strengths.',
    steps: [
      { type: 'text', title: 'Nem todo MFA é igual', html: `
        <p>MFA bloqueia a grande maioria dos ataques de credencial — mas atacantes evoluíram para <b>MFA fatigue</b> (bombardeio de notificações) e <b>AiTM</b> (proxy reverso que rouba o cookie de sessão depois do MFA).</p>
        <div class="strength">
          <div class="lvl l1"><b>Fraco</b><span>Só senha</span></div>
          <div class="lvl l2"><b>Melhor</b><span>SMS, ligação de voz</span></div>
          <div class="lvl l3"><b>Bom</b><span>Microsoft Authenticator (push com <i>number matching</i>), TOTP</span></div>
          <div class="lvl l4"><b>Resistente a phishing</b><span>Passkeys (FIDO2) · Windows Hello for Business · Certificado (CBA) · Platform SSO</span></div>
        </div>
        <h3>Por que "resistente a phishing"?</h3>
        <p>Passkeys/FIDO2 fazem uma assinatura criptográfica <b>vinculada à origem</b> (o domínio real). Num site falso, o autenticador simplesmente não responde — não existe código para o usuário "entregar".</p>
        <h3>Recursos para conhecer</h3>
        <ul><li><b>Authentication methods policy</b>: quais métodos cada grupo pode usar.</li>
        <li><b>Authentication strengths</b>: no Acesso Condicional, exigir não só "MFA" mas "MFA resistente a phishing".</li>
        <li><b>Temporary Access Pass (TAP)</b>: senha temporária para onboarding e cadastro de passkey sem senha.</li>
        <li><b>SSPR</b>: redefinição de senha self-service (reduz chamados no helpdesk).</li>
        <li><b>Security Defaults</b>: pacote gratuito de proteções básicas, para tenants sem Acesso Condicional.</li></ul>` },
      { type: 'flow', title: 'Push com number matching', intro: '<p>Como o app autenticador comprova que <b>quem está no celular</b> é quem está na tela de login.</p>',
        actors: [{ id: 'user', label: 'Usuário no PC', icon: '💻' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }, { id: 'phone', label: 'App autenticador', icon: '📱' }],
        messages: [
          { from: 'user', to: 'idp', label: 'Senha correta' },
          { from: 'idp', to: 'user', label: 'Mostra um número na tela: 47', detail: '<p>Só quem está <b>olhando a tela de login</b> vê o número.</p>' },
          { from: 'idp', to: 'phone', label: 'Push: "Digite o número" + local e app', detail: '<p>Contexto adicional: cidade aproximada do IP e nome do aplicativo. Se aparecer "Moscou" e você está em Recife…</p>' },
          { from: 'user', to: 'phone', label: 'Digita 47 e confirma com biometria' },
          { from: 'phone', to: 'idp', label: 'Resposta assinada pela chave do dispositivo', tone: 'good' },
          { from: 'idp', to: 'user', label: 'MFA ok — token com amr ["pwd","mfa"]', tone: 'good' },
        ], outro: 'Contra MFA fatigue funciona muito bem: a vítima não sabe o número da tela do atacante. Contra AiTM <b>não</b> resolve — a vítima está vendo a página (falsa) e digita o número certo.' },
      { type: 'flow', title: 'Passkey (FIDO2): por que é resistente a phishing', defense: true, intro: '<p>O segredo nunca sai do dispositivo e a assinatura é <b>presa ao domínio</b>.</p>',
        actors: [{ id: 'user', label: 'Usuário', icon: '👤' }, { id: 'br', label: 'Navegador', icon: '🌐' }, { id: 'key', label: 'Autenticador (chave/celular)', icon: '🔑' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }],
        messages: [
          { from: 'user', to: 'br', label: 'Acessa login.contoso.com' },
          { from: 'idp', to: 'br', label: 'Desafio aleatório + rpId "contoso.com"' },
          { from: 'br', to: 'key', label: 'navigator.credentials.get(desafio, origem real)', detail: '<p>Quem informa a origem é o <b>navegador</b>, não o site. Um site falso não consegue mentir sobre seu próprio domínio.</p>' },
          { from: 'key', to: 'key', label: 'Biometria/PIN local + chave privada do rpId', detail: '<p>A biometria nunca sai do dispositivo; ela só destrava a chave privada.</p>' },
          { from: 'key', to: 'br', label: 'Assinatura(desafio + origem)', tone: 'good' },
          { from: 'br', to: 'idp', label: 'Envia a asserção' },
          { from: 'idp', to: 'idp', label: 'Valida com a chave pública cadastrada', tone: 'good' },
          { from: 'idp', to: 'user', label: 'Logado — sem senha', tone: 'good' },
        ], outro: 'Em um domínio falso o autenticador não tem chave para aquela origem: <b>não há nada para roubar</b>. Você verá isso ao vivo no módulo de roubo de credenciais.' },
      { type: 'match', title: 'Classifique os métodos', options: ['Resistente a phishing', 'MFA, mas phishável', 'Não é MFA'], items: [
        { prompt: 'Passkey FIDO2 em chave de segurança', answer: 'Resistente a phishing' },
        { prompt: 'Windows Hello for Business', answer: 'Resistente a phishing' },
        { prompt: 'Código por SMS', answer: 'MFA, mas phishável', why: 'Também vulnerável a SIM swap.' },
        { prompt: 'Push no Authenticator com number matching', answer: 'MFA, mas phishável', why: 'Number matching reduz MFA fatigue, mas um proxy AiTM ainda pode capturar a sessão.' },
        { prompt: 'Senha longa e complexa', answer: 'Não é MFA' },
        { prompt: 'Autenticação baseada em certificado (CBA)', answer: 'Resistente a phishing' },
        { prompt: 'Senha + pergunta de segurança', answer: 'Não é MFA', why: 'Dois fatores da mesma categoria ("algo que você sabe") não são multifator.' },
      ] },
      { type: 'quiz', question: 'Um usuário relata ter recebido 30 notificações de aprovação de MFA às 3h da manhã. O que isso indica e qual a melhor ação?', options: ['Bug do app — reinstalar o Authenticator', 'Senha comprometida + ataque de MFA fatigue: redefinir a senha, revogar sessões e migrar para métodos resistentes a phishing', 'Normal — sincronização de e-mail', 'Desativar o MFA do usuário para evitar incômodo'], answer: 1, explain: 'Se há prompts de MFA, o atacante já passou da senha. Responda ao incidente e reduza a superfície: number matching, contexto geográfico, passkeys.' },
      { type: 'quiz', question: 'Qual recurso permite exigir especificamente "MFA resistente a phishing" para administradores no Acesso Condicional?', options: ['Security Defaults', 'Authentication strengths', 'SSPR', 'Named locations'], answer: 1 },
    ],
  },

  // ===========================================================================
  {
    id: 'acesso-condicional', icon: '⚖️', title: 'Acesso Condicional', duration: '35 min',
    summary: 'O motor de políticas Zero Trust do Entra ID — com simulador What If e desafios.',
    steps: [
      { type: 'text', title: 'Se… então…', html: `
        <p>O <b>Acesso Condicional (CA)</b> é o motor de políticas do Entra ID. Cada política é um <b>"SE &lt;sinais&gt; ENTÃO &lt;decisão&gt;"</b> avaliado <b>depois</b> da autenticação primária.</p>
        <pre class="diagram">
  SINAIS (atribuições)               DECISÃO                    CONTROLES
  ─────────────────────              ────────                   ─────────
  👤 Usuários / grupos / funções  ┐                           ⛔ Bloquear
  📦 Apps / recursos              │                           🔑 Exigir MFA / authentication strength
  📍 Local (IP, país)             ├──►  ⚖️ Motor de CA  ──►   💻 Dispositivo em conformidade / híbrido
  💻 Plataforma / dispositivo     │                           📜 Termos de uso, troca de senha
  🖥️ App cliente (legado?)         │                           ⏱️ Sessão: frequência de login, app restrictions
  ⚠️ Risco de entrada / usuário   ┘</pre>
        <h3>Regras de avaliação que você PRECISA saber</h3>
        <ul>
          <li><b>Todas</b> as políticas aplicáveis são avaliadas. Não há ordem nem prioridade.</li>
          <li><b>Bloquear sempre vence.</b></li>
          <li>Os controles de todas as políticas aplicáveis são <b>combinados (E)</b>: se uma pede MFA e outra pede dispositivo conforme, precisa dos dois.</li>
          <li><b>Exclusões vencem inclusões.</b></li>
          <li>Nenhuma política aplicável = acesso só com a autenticação primária.</li>
          <li><b>Somente relatório</b> (report-only) avalia e registra no log, sem aplicar — use antes de ativar.</li>
        </ul>
        <div class="callout">🚨 <b>Contas de emergência (break-glass):</b> tenha 2 contas cloud-only com Global Admin, credenciais fortes (idealmente FIDO2), monitoradas, e <b>excluídas</b> das políticas que poderiam travar o tenant. Um erro de CA pode trancar todos os admins para fora.</div>` },
      { type: 'flow', title: 'O que acontece num login com CA', actors: [{ id: 'user', label: 'Usuário', icon: '👤' }, { id: 'idp', label: 'Entra ID (AuthN)', icon: '🛡️' }, { id: 'ca', label: 'Motor de CA', icon: '⚖️' }, { id: 'app', label: 'Aplicativo', icon: '📦' }],
        messages: [
          { from: 'user', to: 'idp', label: 'Autenticação primária (senha / passkey)', detail: '<p>Primeiro o Entra verifica a credencial. Se a senha estiver errada, o CA nem é avaliado (o log mostra "Não aplicado").</p>' },
          { from: 'idp', to: 'ca', label: 'Envia os sinais da sessão', detail: '<p>Usuário e grupos, app de destino, IP e named location, plataforma, estado do dispositivo (Intune), app cliente, risco calculado pelo ID Protection.</p>' },
          { from: 'ca', to: 'ca', label: 'Avalia TODAS as políticas ativas', detail: '<p>Para cada política: o usuário está no escopo? Não está excluído? O app está no escopo? As condições batem? Monta a lista de políticas aplicáveis e combina os controles.</p>' },
          { from: 'ca', to: 'idp', label: 'Resultado: bloquear, ou conceder com controles', detail: '<p>Se alguma política bloqueia → <code>AADSTS53003</code>. Se exige MFA e ainda não houve → <code>AADSTS50076</code> (o usuário é desafiado).</p>' },
          { from: 'idp', to: 'user', label: 'Desafio de MFA', detail: '<p>Se o método disponível não atende à <i>authentication strength</i> exigida, o usuário não consegue prosseguir.</p>' },
          { from: 'user', to: 'idp', label: 'Completa o MFA' },
          { from: 'idp', to: 'app', label: 'Token emitido (amr inclui mfa)', detail: '<p>Controles de sessão (frequência de login, restrições do app) viajam junto.</p>' },
          { from: 'ca', to: 'ca', label: 'Avaliação contínua (CAE)', detail: '<p><b>Continuous Access Evaluation</b>: serviços compatíveis (Exchange, SharePoint, Teams) revogam o acesso quase em tempo real se a conta for desabilitada, a senha trocada ou o IP mudar para fora da rede permitida — sem esperar o token expirar.</p>' },
        ] },
      { type: 'flow', title: 'Continuous Access Evaluation: revogação quase em tempo real', defense: true, intro: '<p>Sem CAE, um token roubado ou de um ex-funcionário vale até expirar (~1 h). Com CAE, serviços críticos recebem eventos e cortam o acesso em minutos.</p>',
        actors: [{ id: 'adm', label: 'Admin / ID Protection', icon: '🧑‍💼' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }, { id: 'exo', label: 'Exchange / SharePoint', icon: '📧' }, { id: 'app', label: 'App do usuário', icon: '💻' }],
        messages: [
          { from: 'adm', to: 'idp', label: 'Conta desabilitada / sessões revogadas / risco alto', tone: 'bad' },
          { from: 'idp', to: 'exo', label: 'Evento crítico (CAE)', tone: 'good', detail: '<p>Eventos: conta desabilitada ou excluída, senha alterada, sessões revogadas, risco de usuário alto, MFA habilitado. Também mudanças de IP versus locais permitidos.</p>' },
          { from: 'app', to: 'exo', label: 'Requisição com token ainda "válido" (exp em 50 min)' },
          { from: 'exo', to: 'app', label: '401 + claims challenge', tone: 'good', detail: '<p>O serviço rejeita o token mesmo antes do <code>exp</code> e pede reautenticação. Apps compatíveis com CAE recebem tokens de até 28 h — porque agora podem ser revogados a qualquer momento.</p>' },
          { from: 'app', to: 'idp', label: 'Tenta renovar' },
          { from: 'idp', to: 'app', label: 'Negado — acesso encerrado', tone: 'good' },
        ] },
      { type: 'text', title: 'Antes de começar o simulador', html: `
        <p>No próximo passo você vai administrar o Acesso Condicional do tenant Contoso Lab.</p>
        <ul><li>À esquerda: crie e edite <b>políticas</b>.</li>
        <li>À direita: a ferramenta <b>What If</b> simula uma entrada e mostra quais políticas se aplicam e por quê.</li>
        <li>Embaixo: <b>5 desafios</b> com testes automáticos. Eles ficam verdes quando suas políticas produzem o resultado esperado.</li></ul>
        <p>Dica de profissional: nomeie as políticas com um padrão (ex.: <code>CA001-Global-BlockLegacyAuth</code>) — em tenants reais são dezenas.</p>` },
      { type: 'widget', widget: 'caSim', challenges: ['ca-legacy', 'ca-admin-mfa', 'ca-risk', 'ca-location', 'ca-breakglass'], title: 'Simulador de Acesso Condicional', intro: '' },
      { type: 'quiz', question: 'Política A (todos os usuários, todos os apps): exigir MFA. Política B (grupo Vendas, Portal Vendas): exigir dispositivo em conformidade. A Ana (Vendas) acessa o Portal Vendas. O que ela precisa?', options: ['Só MFA — a política A vem primeiro', 'Só dispositivo em conformidade — a B é mais específica', 'MFA E dispositivo em conformidade', 'Qualquer um dos dois'], answer: 2, explain: 'Não existe ordem nem "mais específica": todas as políticas aplicáveis são combinadas com E.' },
      { type: 'quiz', question: 'Qual é a forma mais segura de implantar uma nova política de CA que afeta todos os usuários?', options: ['Ativar direto numa sexta à noite', 'Criar em modo Somente relatório, analisar o impacto nos logs/workbook, comunicar, e então ativar — com break-glass excluída', 'Testar só com a própria conta de Global Admin', 'Desativar o MFA durante o teste'], answer: 1 },
    ],
  },

  // ===========================================================================
  {
    id: 'break-glass', icon: '🆘', title: 'Contas de emergência (break-glass)', duration: '25 min',
    summary: 'Como não ficar trancado fora do próprio tenant: desenho, proteção, monitoramento e o dia do incidente.',
    steps: [
      { type: 'text', title: 'O que é uma conta break-glass', html: `
        <p>Uma <b>conta de acesso de emergência</b> é uma conta com Global Administrator usada <b>somente</b> quando os administradores normais não conseguem entrar. É o "quebre o vidro em caso de incêndio" do tenant.</p>
        <h3>Situações reais de lockout</h3>
        <div class="cards3">
          <div class="mini"><b>⚖️ Acesso Condicional mal configurado</b><p>Uma política "bloquear tudo fora do Brasil" ou "exigir dispositivo em conformidade" ativada sem exclusões tranca todos os admins.</p></div>
          <div class="mini"><b>🌩️ Falha de dependência</b><p>Interrupção do serviço de MFA, do AD FS / IdP federado, do Entra Connect (PTA) ou da rede on-premises.</p></div>
          <div class="mini"><b>👋 Pessoas</b><p>Os únicos admins saíram da empresa, perderam o celular do MFA ou estão incomunicáveis.</p></div>
        </div>
        <div class="callout">🔐 Desde que a Microsoft passou a exigir <b>MFA obrigatório</b> para os portais de administração (Azure, Entra, Intune), a break-glass também precisa de MFA — a recomendação é <b>FIDO2/passkey ou autenticação por certificado</b>, guardados com segurança.</div>
        <p>O paradoxo: ela precisa ser <b>a conta mais poderosa</b> e ao mesmo tempo <b>a menos usada e mais vigiada</b> do tenant.</p>` },
      { type: 'flow', title: 'O dia do incidente: o CA trancou todos os admins', intro: '<p>Uma terça-feira, 18h. Uma mudança de Acesso Condicional deu errado. Acompanhe o runbook.</p>',
        actors: [{ id: 'adm', label: 'Admin de plantão', icon: '🧑‍💻' }, { id: 'ca', label: 'Acesso Condicional', icon: '⚖️' }, { id: 'cofre', label: 'Cofre (2 custodiantes)', icon: '🗄️' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }, { id: 'soc', label: 'SOC', icon: '🚨' }],
        messages: [
          { from: 'adm', to: 'ca', label: 'Ativa "Exigir dispositivo em conformidade — todos"', tone: 'bad', detail: '<p>Sem passar por <b>somente relatório</b> e sem excluir as contas de emergência.</p>' },
          { from: 'ca', to: 'adm', label: 'Todos os admins: AADSTS53000 (dispositivo não conforme)', tone: 'bad', detail: '<p>Os notebooks dos admins ainda não estavam no Intune. Ninguém consegue abrir o portal para desfazer.</p>' },
          { from: 'adm', to: 'cofre', label: 'Aciona o runbook: abrir o cofre', detail: '<p><b>Dupla custódia</b>: dois custodiantes diferentes (ex.: um tem a chave do cofre, outro o PIN da chave FIDO2). Ninguém usa a conta sozinho.</p>' },
          { from: 'cofre', to: 'adm', label: 'Chave FIDO2 da emergencia1@…onmicrosoft.com', tone: 'good' },
          { from: 'adm', to: 'idp', label: 'Login com a break-glass + FIDO2', tone: 'good' },
          { from: 'ca', to: 'ca', label: 'Conta está no grupo excluído → política não se aplica', tone: 'good', detail: '<p>Por isso a exclusão existe. Se a break-glass estivesse incluída, o tenant ficaria trancado até um chamado de recuperação na Microsoft.</p>' },
          { from: 'idp', to: 'soc', label: '🚨 Alerta: conta de emergência usada!', tone: 'good', detail: '<p>Todo uso dispara alerta. O SOC confirma com o plantonista que é legítimo.</p>' },
          { from: 'adm', to: 'ca', label: 'Coloca a política em "Somente relatório"', tone: 'good', detail: '<p>A correção <b>mínima</b>: não desativar tudo, não criar novos admins.</p>' },
          { from: 'adm', to: 'cofre', label: 'Devolve a chave, registra incidente e lições', detail: '<p>Pós-incidente: por que a mudança não passou por report-only? O processo de mudança de CA precisa de revisão.</p>' },
        ], outro: 'Acesso restaurado em minutos, com rastreabilidade total. Sem break-glass, seriam horas ou dias.' },
      { type: 'text', title: 'Checklist de boas práticas', html: `
        <table class="table"><thead><tr><th>Item</th><th>Recomendação</th><th>Por quê</th></tr></thead><tbody>
          <tr><td>Quantidade</td><td><b>2 ou mais</b> contas</td><td>Redundância; credenciais e métodos diferentes</td></tr>
          <tr><td>Origem</td><td><b>Cloud-only</b>, domínio <code>*.onmicrosoft.com</code></td><td>Não depende de AD, sincronização ou federação</td></tr>
          <tr><td>Função</td><td>Global Admin <b>ativo permanente</b> (não elegível no PIM)</td><td>Ativação no PIM pode depender de MFA/aprovador indisponível</td></tr>
          <tr><td>Autenticação</td><td><b>FIDO2/passkey ou CBA</b>, guardados em cofres separados</td><td>Resistente a phishing e independente de celular pessoal</td></tr>
          <tr><td>Acesso Condicional</td><td><b>Excluída</b> (via grupo dedicado) das políticas que podem trancar o tenant</td><td>É o caminho que sobra quando o CA dá errado</td></tr>
          <tr><td>Pessoa</td><td>Conta <b>genérica</b>, não associada a um funcionário</td><td>Funcionários saem; a conta precisa ficar</td></tr>
          <tr><td>Monitoramento</td><td><b>Alerta imediato</b> a cada login</td><td>Uso legítimo é raríssimo: qualquer uso é evento</td></tr>
          <tr><td>Testes</td><td>Validar login periodicamente (ex.: a cada 90 dias) e após mudanças</td><td>Descobrir a falha antes da emergência</td></tr>
          <tr><td>Uso</td><td>Só emergência; sem licença, sem caixa de correio, sem uso diário</td><td>Menos superfície de ataque</td></tr>
          <tr><td>Processo</td><td>Runbook escrito, dupla custódia, registro de cada uso</td><td>Às 3h da manhã ninguém deve improvisar</td></tr>
        </tbody></table>` },
      { type: 'match', title: 'Auditoria: conserte a conta de emergência', intro: '<p>Você herdou o tenant e encontrou esta configuração na conta <code>emergencia@contoso.com</code>. Escolha a configuração correta para cada item.</p>', points: 40, options: [],
        items: [
          { prompt: '🌐 Domínio do UPN', options: ['contoso.com (federado com AD FS)', 'contoso.onmicrosoft.com (gerenciado pelo Entra)'], answer: 'contoso.onmicrosoft.com (gerenciado pelo Entra)', why: 'Se o AD FS cair, contas federadas não autenticam.' },
          { prompt: '🏗️ Origem da conta', options: ['Sincronizada do AD local', 'Criada direto no Entra (cloud-only)'], answer: 'Criada direto no Entra (cloud-only)', why: 'Não depende do AD, da sincronização nem de quem administra o on-premises.' },
          { prompt: '👑 Global Administrator', options: ['Elegível no PIM, com aprovação', 'Ativo e permanente'], answer: 'Ativo e permanente', why: 'Em uma emergência o aprovador ou o próprio PIM podem estar inacessíveis.' },
          { prompt: '🔑 Método de autenticação', options: ['SMS para o celular do gerente de TI', 'Authenticator no celular pessoal do admin', 'Chaves FIDO2 guardadas em cofres separados'], answer: 'Chaves FIDO2 guardadas em cofres separados', why: 'Resistente a phishing, atende o MFA obrigatório e não depende de uma pessoa.' },
          { prompt: '⚖️ Acesso Condicional', options: ['Incluída em todas as políticas, como qualquer admin', 'Excluída (por grupo dedicado) das políticas que podem trancar o tenant'], answer: 'Excluída (por grupo dedicado) das políticas que podem trancar o tenant' },
          { prompt: '🚨 Monitoramento', options: ['Revisar os logs uma vez por ano', 'Alerta imediato a cada login (Log Analytics/Sentinel)'], answer: 'Alerta imediato a cada login (Log Analytics/Sentinel)' },
          { prompt: '🔢 Quantidade', options: ['1 conta', '2 ou mais contas, com credenciais diferentes'], answer: '2 ou mais contas, com credenciais diferentes' },
          { prompt: '🧪 Testes', options: ['Nunca — só usar na emergência', 'Validar o login periodicamente e após mudanças relevantes'], answer: 'Validar o login periodicamente e após mudanças relevantes', why: 'A pior hora para descobrir que a chave FIDO2 foi resetada é durante o incidente.' },
          { prompt: '👤 Vínculo', options: ['Conta pessoal do CTO, que "sempre está disponível"', 'Conta genérica, não associada a um funcionário'], answer: 'Conta genérica, não associada a um funcionário' },
        ] },
      { type: 'flow', title: 'Monitoramento: todo uso vira alerta', defense: true, intro: '<p>Como garantir que ninguém use a break-glass em silêncio (incluindo um atacante que a comprometeu).</p>',
        actors: [{ id: 'bg', label: 'Conta break-glass', icon: '🆘' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }, { id: 'la', label: 'Log Analytics', icon: '📊' }, { id: 'rule', label: 'Regra de alerta', icon: '⏰' }, { id: 'soc', label: 'SOC / Teams', icon: '🚨' }],
        messages: [
          { from: 'bg', to: 'idp', label: 'Qualquer tentativa de login (sucesso ou falha)' },
          { from: 'idp', to: 'la', label: 'SigninLogs (diagnostic settings)', detail: '<p>Configure o envio dos logs de entrada e auditoria para um workspace do Log Analytics (ou Sentinel).</p>' },
          { from: 'rule', to: 'la', label: 'Consulta KQL a cada 5 minutos', code: 'SigninLogs\n| where UserPrincipalName in~ ("emergencia1@contoso.onmicrosoft.com",\n                              "emergencia2@contoso.onmicrosoft.com")\n| project TimeGenerated, UserPrincipalName, IPAddress,\n          Location, ResultType, AppDisplayName' },
          { from: 'la', to: 'rule', label: 'Resultados > 0' },
          { from: 'rule', to: 'soc', label: 'Alerta de severidade alta', tone: 'good', detail: '<p>E-mail, SMS, Teams, ticket. Também monitore <b>alterações</b> na conta (AuditLogs: reset de método, mudança de grupo).</p>' },
          { from: 'soc', to: 'soc', label: 'Confirma com o runbook: uso autorizado?', detail: '<p>Se ninguém abriu o cofre → incidente de segurança imediato.</p>' },
        ] },
      { type: 'story', title: 'Incidente: 2h da manhã, ninguém consegue entrar', points: 40, intro: '<p>Você está de plantão. Cada escolha muda o rumo. Busque o final correto.</p>', start: 's1', nodes: {
        s1: { text: '📟 Uma mudança noturna ativou uma política de Acesso Condicional. Agora <b>todos os administradores</b> recebem <code>AADSTS53003</code>. A diretoria quer o ambiente de volta antes das 8h. Primeira ação?', choices: [
          { label: 'Abrir um chamado no suporte da Microsoft e esperar', to: 'e_wait' },
          { label: 'Seguir o runbook de emergência e usar a conta break-glass', to: 's2' },
          { label: 'Pedir para um usuário comum tentar desfazer a política', to: 'e_user' } ] },
        e_wait: { end: 'bad', text: '⏳ O chamado entra na fila de recuperação de acesso administrativo, com verificação de propriedade do tenant.', feedback: 'É o caminho quando NÃO existe break-glass — pode levar horas ou dias. Sua empresa tem uma: use-a.' },
        e_user: { end: 'bad', text: '🙅 Usuários comuns não têm permissão para alterar Acesso Condicional (e isso é bom).', feedback: 'Não há atalho: só um administrador (ou a break-glass) resolve.' },
        s2: { text: '🗄️ O runbook exige <b>dois custodiantes</b>: você tem a chave do cofre, mas o PIN da chave FIDO2 está com sua colega, que não atende o telefone.', choices: [
          { label: 'Acionar o próximo custodiante na lista de escalonamento', to: 's3' },
          { label: 'Usar a senha da break-glass que você anotou no celular "por precaução"', to: 'e_note' },
          { label: 'Forçar o cofre sozinho — é emergência', to: 'e_force' } ] },
        e_note: { end: 'bad', text: '📱 Funciona… e revela que a credencial de emergência existia fora do cofre, num celular pessoal.', feedback: 'A break-glass agora deve ser considerada comprometida. Credencial fora do cofre anula todo o controle.' },
        e_force: { end: 'bad', text: '🔨 Você abre o cofre, mas não tem o PIN da chave FIDO2.', feedback: 'A dupla custódia existe justamente para que uma pessoa sozinha não use a conta. A lista de escalonamento tem reservas — use-a.' },
        s3: { text: '✅ O segundo custodiante chega. Você entra com <code>emergencia1@contoso.onmicrosoft.com</code> + FIDO2. O SOC liga: "Recebemos o alerta de uso da break-glass, é você?" — você confirma. O que fazer no portal?', choices: [
          { label: 'Desativar TODAS as políticas de Acesso Condicional para garantir', to: 'e_all' },
          { label: 'Criar um Global Admin permanente para você, para não passar por isso de novo', to: 'e_ga' },
          { label: 'Colocar apenas a política problemática em "Somente relatório"', to: 's4' } ] },
        e_all: { end: 'bad', text: '🔓 O acesso volta — e o tenant inteiro fica sem MFA, sem bloqueio de legado, sem nada.', feedback: 'Correção excessiva abre uma janela de ataque. Mexa só no que causou o problema.' },
        e_ga: { end: 'bad', text: '👑 Você cria <code>adm-voce</code> com GA permanente.', feedback: 'Isso é exatamente o que um atacante faria para ganhar persistência — e o SOC deveria tratar como incidente. Privilégios permanentes vão contra o PIM.' },
        s4: { text: '😮‍💨 Os admins voltam a entrar. São 2h40. E agora?', choices: [
          { label: 'Ótimo, voltar a dormir', to: 'e_sleep' },
          { label: 'Sair da break-glass, devolver a chave ao cofre, registrar o incidente e agendar a revisão do processo de mudança', to: 'e_good' } ] },
        e_sleep: { end: 'bad', text: '😴 Você dorme. A chave FIDO2 ficou na mesa.', feedback: 'Faltou fechar o ciclo: devolver credenciais, documentar, explicar o alerta e corrigir a causa (mudança sem report-only).' },
        e_good: { end: 'good', text: '📝 Incidente registrado: causa raiz = política ativada sem modo somente relatório. Ação: toda mudança de CA passa 7 dias em report-only, com revisão por pares.', feedback: 'Runbook seguido, dupla custódia respeitada, correção mínima, alerta confirmado e lição aprendida.' },
      } },
      { type: 'quiz', question: 'Com o MFA obrigatório nos portais de administração da Microsoft, como a conta break-glass deve se autenticar?', options: ['Excluí-la do MFA via Acesso Condicional', 'Com método resistente a phishing, como chave FIDO2/passkey ou certificado, guardado com dupla custódia', 'SMS para o celular do diretor', 'Senha longa compartilhada no chat do time'], answer: 1, explain: 'O MFA obrigatório não é controlado por políticas de CA. FIDO2 e CBA atendem o requisito sem depender do celular de alguém.' },
      { type: 'quiz', question: 'Qual destas é um sinal de que a break-glass pode ter sido comprometida?', options: ['Login validado no teste trimestral, registrado no runbook', 'Um login às 3h sem nenhum registro de abertura do cofre', 'O alerta do SOC disparou durante um incidente documentado', 'A conta não tem licença'], answer: 1, explain: 'Todo uso precisa bater com o runbook. Uso sem registro = incidente imediato.' },
    ],
  },

  // ===========================================================================
  {
    id: 'rbac-pim', icon: '🛂', title: 'Funções, menor privilégio e PIM', duration: '20 min',
    summary: 'Funções do Entra x RBAC do Azure, unidades administrativas e acesso just-in-time.',
    steps: [
      { type: 'text', title: 'Dois planos de permissão', html: `
        <table class="table"><thead><tr><th></th><th>Funções do Microsoft Entra</th><th>Azure RBAC</th></tr></thead><tbody>
          <tr><td>Controla</td><td>O <b>diretório</b> e serviços M365: usuários, apps, políticas</td><td><b>Recursos do Azure</b>: VMs, storage, redes</td></tr>
          <tr><td>Exemplos</td><td>Global Administrator, User Administrator, Helpdesk Administrator</td><td>Owner, Contributor, Reader, User Access Administrator</td></tr>
          <tr><td>Escopo</td><td>Tenant ou <b>Unidade Administrativa</b></td><td>Management group → subscription → resource group → recurso</td></tr>
        </tbody></table>
        <div class="callout">⚠️ Global Administrator pode se <b>elevar</b> para User Access Administrator na raiz do Azure. Ou seja: GA comprometido = Azure comprometido. Mantenha <b>menos de 5</b> GAs.</div>
        <h3>Menor privilégio na prática</h3>
        <ul><li>Use a função <b>mais restrita</b> que resolve a tarefa.</li>
        <li>Restrinja por <b>Unidades Administrativas</b> (ex.: helpdesk da filial de Recife só gerencia usuários de Recife).</li>
        <li>Nada de atribuição permanente para funções privilegiadas: use <b>PIM</b>.</li>
        <li>Contas administrativas <b>separadas</b> e cloud-only (ex.: <code>adm-carla@…</code>).</li></ul>` },
      { type: 'match', title: 'Escolha a função de menor privilégio', intro: '<p>Para cada pedido que chegou ao time de identidade, escolha a função <b>mais restrita</b> que atende. (Global Administrator nunca é a resposta certa aqui. 😉)</p>', points: 40,
        options: ['Global Administrator', 'Global Reader', 'User Administrator', 'Helpdesk Administrator', 'Password Administrator', 'License Administrator', 'Application Administrator', 'Application Developer', 'Conditional Access Administrator', 'Security Reader', 'Privileged Role Administrator'],
        items: [
          { prompt: 'Suporte N1 precisa redefinir senhas de usuários comuns', answer: ['Helpdesk Administrator', 'Password Administrator'], wrongWhy: 'Procure uma função focada em senhas/helpdesk.' },
          { prompt: 'Analista precisa criar usuários e gerenciar grupos', answer: 'User Administrator' },
          { prompt: 'Auditor externo precisa VER todas as configurações do tenant, sem alterar nada', answer: 'Global Reader' },
          { prompt: 'Time de licenciamento atribui licenças do Microsoft 365', answer: 'License Administrator' },
          { prompt: 'Arquiteto vai criar e manter as políticas de Acesso Condicional', answer: 'Conditional Access Administrator' },
          { prompt: 'Analista do SOC precisa ler relatórios e alertas de segurança', answer: 'Security Reader' },
          { prompt: 'Time de apps configura SSO SAML de qualquer enterprise app', answer: 'Application Administrator' },
          { prompt: 'Desenvolvedor só precisa registrar os próprios apps (com criação bloqueada para usuários)', answer: 'Application Developer' },
          { prompt: 'Responsável por administrar atribuições de funções e configurações do PIM', answer: 'Privileged Role Administrator' },
        ] },
      { type: 'text', title: 'Privileged Identity Management (PIM)', html: `
        <p>O PIM transforma privilégio <b>permanente</b> em privilégio <b>sob demanda</b> (just-in-time).</p>
        <div class="cards3">
          <div class="mini"><b>🟡 Elegível</b><p>O usuário <i>pode</i> ativar a função quando precisar. Não tem o privilégio agora.</p></div>
          <div class="mini"><b>🟢 Ativa</b><p>Privilégio em vigor, por tempo limitado (ex.: 2 h), com justificativa e ticket.</p></div>
          <div class="mini"><b>📋 Auditoria</b><p>Quem ativou, quando, por quê, quem aprovou. Alertas e access reviews das atribuições.</p></div>
        </div>
        <p>Configurações típicas por função: duração máxima, <b>MFA (ou authentication context) na ativação</b>, justificativa obrigatória, <b>aprovação</b>, notificações. PIM também funciona para <b>grupos</b> (PIM for Groups) e funções do Azure RBAC.</p>` },
      { type: 'flow', title: 'Ativação de função no PIM', actors: [{ id: 'adm', label: 'Admin elegível', icon: '🧑‍💻' }, { id: 'pim', label: 'PIM', icon: '⏱️' }, { id: 'apr', label: 'Aprovador', icon: '✅' }, { id: 'dir', label: 'Diretório', icon: '🗂️' }],
        messages: [
          { from: 'adm', to: 'pim', label: 'Solicita ativar "Exchange Administrator" por 2h', detail: '<p>Com justificativa ("Ticket CHG-1234: ajuste de conector") e número do ticket.</p>' },
          { from: 'pim', to: 'adm', label: 'Exige MFA / authentication context', detail: '<p>Mesmo que o admin já tenha feito MFA no login, a ativação pode exigir um método resistente a phishing via authentication context no CA.</p>' },
          { from: 'pim', to: 'apr', label: 'Notifica o aprovador' },
          { from: 'apr', to: 'pim', label: 'Aprova (com comentário)' },
          { from: 'pim', to: 'dir', label: 'Atribuição ATIVA com expiração', detail: '<p>A função aparece no token como <code>wids</code> nas próximas emissões.</p>' },
          { from: 'dir', to: 'dir', label: 'Expira sozinha em 2h · tudo auditado', detail: '<p>Sem "esqueci de remover o acesso". Os logs de auditoria do PIM alimentam o SIEM.</p>' },
        ] },
      { type: 'quiz', question: 'Qual destas é a MELHOR prática para Global Administrators?', options: ['Todos os admins de TI com GA permanente para agilizar', 'Poucos GAs, elegíveis via PIM com aprovação e MFA resistente a phishing, + 2 contas break-glass monitoradas', 'Um único GA compartilhado pela equipe', 'GA na conta do dia a dia do usuário, que também lê e-mail'], answer: 1 },
    ],
  },

  // ===========================================================================
  {
    id: 'governanca', icon: '🔁', title: 'Governança e ciclo de vida', duration: '15 min',
    summary: 'Joiner-Mover-Leaver, access packages, access reviews e lifecycle workflows.',
    steps: [
      { type: 'text', title: 'Joiner · Mover · Leaver', html: `
        <p>Governança de identidade responde: <b>quem tem acesso a quê, por que, e isso ainda faz sentido?</b></p>
        <pre class="diagram">
  RH (Workday/SuccessFactors/SAP)  ──provisionamento──►  Entra ID  ──SCIM──►  SaaS (Salesforce, ServiceNow…)
           │
   ┌───────┴──────────┬──────────────────────┬────────────────────────┐
   JOINER             MOVER                   LEAVER
   conta criada       atributos mudam         conta desabilitada
   grupos dinâmicos   acessos recalculados    sessões revogadas
   TAP p/ onboarding  acessos antigos         licenças/grupos removidos
   access packages    REMOVIDOS               dados transferidos</pre>
        <h3>Ferramentas do Entra ID Governance</h3>
        <ul>
          <li><b>Provisionamento a partir do RH</b> (inbound) e <b>SCIM</b> para SaaS (outbound).</li>
          <li><b>Lifecycle Workflows</b>: tarefas automáticas antes/no dia/depois da contratação ou desligamento.</li>
          <li><b>Entitlement Management / Access packages</b>: pacotes de acesso (grupos + apps + sites) solicitáveis, com aprovação e <b>expiração</b> — ótimo para convidados.</li>
          <li><b>Access Reviews</b>: gestores ou donos recertificam periodicamente quem deve manter o acesso. Pode remover automaticamente quem não for aprovado.</li>
        </ul>
        <div class="callout">💥 O <b>Mover</b> é o mais esquecido: o colaborador acumula acessos de cada área por onde passou (<i>privilege creep</i>).</div>` },
      { type: 'match', title: 'Evento → ação de governança', options: ['Provisionamento do RH + grupos dinâmicos + Temporary Access Pass', 'Atributos atualizados; grupos/pacotes recalculados e acessos antigos removidos', 'Desabilitar conta, revogar sessões, remover licenças e grupos', 'Access package com expiração automática', 'Access review recorrente', 'Ativação just-in-time no PIM'], items: [
        { prompt: 'Nova colaboradora cadastrada no sistema de RH', answer: 'Provisionamento do RH + grupos dinâmicos + Temporary Access Pass' },
        { prompt: 'Colaborador transferido de Vendas para Financeiro', answer: 'Atributos atualizados; grupos/pacotes recalculados e acessos antigos removidos' },
        { prompt: 'Colaborador desligado hoje', answer: 'Desabilitar conta, revogar sessões, remover licenças e grupos', why: 'Desabilitar não basta: revogue as sessões/refresh tokens (revokeSignInSessions) — CAE ajuda a aplicar isso rápido.' },
        { prompt: 'Consultor externo precisa de acesso por 90 dias', answer: 'Access package com expiração automática' },
        { prompt: 'Gestor deve confirmar a cada trimestre quem acessa o ERP', answer: 'Access review recorrente' },
        { prompt: 'Admin precisa de privilégio elevado para uma mudança agendada', answer: 'Ativação just-in-time no PIM' },
      ] },
      { type: 'flow', title: 'Leaver automatizado: do RH ao corte de acesso', defense: true, intro: '<p>Desligamento bem feito em minutos, sem depender de alguém lembrar de cada sistema.</p>',
        actors: [{ id: 'rh', label: 'Sistema de RH', icon: '🏢' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }, { id: 'lcw', label: 'Lifecycle Workflows', icon: '🔁' }, { id: 'saas', label: 'SaaS (via SCIM)', icon: '☁️' }],
        messages: [
          { from: 'rh', to: 'idp', label: 'Data de desligamento + status inativo', detail: '<p>Provisionamento inbound (Workday, SuccessFactors, API-driven) atualiza o usuário.</p>' },
          { from: 'idp', to: 'idp', label: 'accountEnabled = false', tone: 'good' },
          { from: 'idp', to: 'lcw', label: 'Dispara o workflow de saída', detail: '<p>Tarefas: remover de grupos e Teams, remover licenças, revogar sessões, avisar o gestor, e após N dias excluir a conta.</p>' },
          { from: 'lcw', to: 'idp', label: 'Revoga sessões e remove grupos/licenças', tone: 'good' },
          { from: 'idp', to: 'saas', label: 'SCIM: desativa a conta no Salesforce, ServiceNow…', tone: 'good', detail: '<p>Sem SCIM, a conta do SaaS continua viva — e pode ter login local!</p>' },
          { from: 'lcw', to: 'rh', label: 'Gestor notificado: transferir arquivos/caixa', detail: '<p>Dados do OneDrive/caixa de correio vão para o gestor antes da exclusão.</p>' },
        ] },
      { type: 'flow', title: 'Access review: recertificação trimestral', defense: true,
        actors: [{ id: 'adm', label: 'Admin de governança', icon: '🧑‍💼' }, { id: 'ar', label: 'Access Reviews', icon: '📋' }, { id: 'mgr', label: 'Gestores', icon: '👔' }, { id: 'grp', label: 'Grupo "ERP-Financeiro"', icon: '👥' }],
        messages: [
          { from: 'adm', to: 'ar', label: 'Cria revisão trimestral do grupo', detail: '<p>Revisores: gestor de cada membro. Se não responder: remover acesso (fail closed).</p>' },
          { from: 'ar', to: 'mgr', label: 'E-mail: revise 23 acessos', detail: '<p>Com <b>recomendações</b>: "Sem login há 47 dias → negar".</p>' },
          { from: 'mgr', to: 'ar', label: 'Aprova 19, nega 4 (com justificativa)' },
          { from: 'ar', to: 'grp', label: 'Aplica automaticamente: remove os 4', tone: 'good' },
          { from: 'ar', to: 'adm', label: 'Relatório para auditoria (SOX, ISO 27001)', tone: 'good' },
        ] },
      { type: 'quiz', question: 'No laboratório, o login de diego.ex@contoso-lab.local falha com AADSTS50057. Em um processo de Leaver completo, o que mais deveria ter acontecido além de desabilitar a conta?', options: ['Nada — desabilitar resolve tudo instantaneamente', 'Revogar sessões e refresh tokens, remover de grupos/licenças, rotacionar segredos de apps que ele possuía e transferir dados', 'Excluir a conta imediatamente sem backup', 'Trocar a senha e manter habilitada'], answer: 1, explain: 'Tokens já emitidos podem continuar válidos até expirarem; apps em que ele era owner continuam com segredos que ele conhecia.' },
    ],
  },

  // ===========================================================================
  {
    id: 'roubo-credenciais', icon: '🎣', title: 'Como atacantes roubam credenciais', duration: '35 min',
    summary: 'Phishing, AiTM, infostealers e engenharia social — com demonstrações animadas e um ataque ao vivo.',
    steps: [
      { type: 'text', title: 'O atacante não invade — ele faz login', html: `
        <p>A maioria dos incidentes de identidade não começa com um exploit sofisticado: começa com <b>credenciais válidas</b> nas mãos erradas. As principais formas:</p>
        <div class="cards3">
          <div class="mini"><b>🎣 Phishing de senha</b><p>Página falsa coleta usuário e senha. Barrado pelo MFA… na maioria das vezes.</p></div>
          <div class="mini"><b>🕸️ AiTM (adversary-in-the-middle)</b><p>Proxy reverso entre vítima e site real. Rouba o <b>cookie de sessão depois do MFA</b>. Vendido como serviço (phishing-as-a-service).</p></div>
          <div class="mini"><b>🦠 Infostealers</b><p>Malware que copia senhas salvas e cookies do navegador e os vende em mercados.</p></div>
          <div class="mini"><b>🔁 Reuso de senha</b><p>Senhas vazadas de outros sites testadas no Entra (credential stuffing).</p></div>
          <div class="mini"><b>📞 Engenharia social no helpdesk</b><p>O atacante liga se passando pelo funcionário e pede reset de senha/MFA.</p></div>
          <div class="mini"><b>📱 Device code / consent phishing</b><p>A vítima autentica no site <b>verdadeiro</b> — e entrega o acesso ao atacante.</p></div>
        </div>
        <div class="callout">🧠 Ideia central deste módulo: <b>MFA comum protege a senha, não a sessão.</b> Os ataques modernos miram a sessão e os tokens. A defesa definitiva é autenticação <b>resistente a phishing</b> + dispositivo confiável.</div>` },
      { type: 'flow', attack: true, title: 'Phishing clássico: a página falsa', intro: '<p>O ataque mais antigo — e ainda o mais comum. Acompanhe o painel à direita: é o que o atacante acumula.</p>',
        actors: [{ id: 'atk', label: 'Atacante', icon: '☠️', tone: 'bad' }, { id: 'vit', label: 'Vítima', icon: '👤' }, { id: 'fake', label: 'Site falso', icon: '🎣', tone: 'bad' }, { id: 'idp', label: 'Entra ID (real)', icon: '🛡️' }],
        messages: [
          { from: 'atk', to: 'vit', label: 'E-mail: "Sua senha expira hoje"', tone: 'bad', detail: '<p>Urgência, medo, logo copiado e um remetente parecido (<code>ti@contoso-suporte.co</code>).</p>', defense: 'Filtros anti-phishing, autenticação de e-mail (SPF/DKIM/DMARC), banner de remetente externo e treinamento.' },
          { from: 'vit', to: 'fake', label: 'Clica e vê um login idêntico', tone: 'bad', detail: '<p>Domínio parecido: <code>login.contoso.com.verify-account.co</code>. O cadeado HTTPS <b>não</b> significa que o site é legítimo — só que a conexão é cifrada.</p>' },
          { from: 'vit', to: 'fake', label: 'Digita usuário e senha', tone: 'bad', loot: 'Usuário + senha', defense: 'Gerenciador de senhas corporativo não preenche em domínio falso — um ótimo alarme.' },
          { from: 'fake', to: 'atk', label: 'Envia as credenciais (Telegram/painel)', tone: 'bad' },
          { from: 'atk', to: 'idp', label: 'Tenta logar com a senha', tone: 'bad', detail: '<p>Normalmente de um IP em outro país ou de proxy residencial.</p>' },
          { from: 'idp', to: 'atk', label: 'Sem MFA: acesso total. Com MFA: bloqueado no 2º fator', tone: 'warn', loot: 'Acesso à conta (se não houver MFA)', detail: '<p>Aqui o MFA salva o dia. Por isso os atacantes evoluíram para o AiTM (próximo fluxo).</p>', defense: 'MFA para todos, bloqueio de autenticação legada (que não suporta MFA) e ID Protection (risco de entrada).' },
        ], outro: 'Com MFA o ataque para aqui… a não ser que o atacante fique <b>no meio</b> da conversa.' },
      { type: 'flow', attack: true, title: 'AiTM: roubando a sessão DEPOIS do MFA', intro: '<p>Kits de phishing modernos funcionam como <b>proxy reverso</b>: a vítima conversa com o site real através do atacante. Tudo é real — inclusive o MFA.</p>',
        actors: [{ id: 'vit', label: 'Vítima', icon: '👤' }, { id: 'proxy', label: 'Proxy do atacante', icon: '🕸️', tone: 'bad' }, { id: 'idp', label: 'Entra ID (real)', icon: '🛡️' }, { id: 'atk', label: 'Atacante', icon: '☠️', tone: 'bad' }],
        messages: [
          { from: 'vit', to: 'proxy', label: 'Abre o link do e-mail', tone: 'bad', detail: '<p>Domínio do atacante, com certificado válido.</p>' },
          { from: 'proxy', to: 'idp', label: 'Busca a página de login REAL', tone: 'bad', detail: '<p>O proxy baixa a página verdadeira e a devolve para a vítima — pixel a pixel igual, porque <b>é</b> a original.</p>' },
          { from: 'vit', to: 'proxy', label: 'Digita usuário e senha', tone: 'bad', loot: 'Usuário + senha' },
          { from: 'proxy', to: 'idp', label: 'Repassa a senha ao Entra', tone: 'bad' },
          { from: 'idp', to: 'vit', label: 'Desafio de MFA (real!)', detail: '<p>Push, SMS ou código: chegam de verdade, porque o login é real.</p>' },
          { from: 'vit', to: 'idp', label: 'Aprova o MFA', detail: '<p>A vítima faz tudo certo do ponto de vista dela.</p>' },
          { from: 'idp', to: 'proxy', label: 'Cookie de sessão (MFA já satisfeito)', tone: 'bad', loot: 'Cookie de sessão pós-MFA', detail: '<p>O Entra entrega o cookie de sessão… para o proxy, que o copia antes de repassar.</p>' },
          { from: 'proxy', to: 'vit', label: 'Redireciona para o Office real', detail: '<p>A vítima cai na caixa de entrada verdadeira e não percebe nada.</p>' },
          { from: 'proxy', to: 'atk', label: 'Entrega o cookie', tone: 'bad' },
          { from: 'atk', to: 'idp', label: 'Importa o cookie no próprio navegador', tone: 'bad', loot: 'E-mail, OneDrive, Teams — sem senha e sem MFA', detail: '<p>Ataques seguintes típicos: regra de encaminhamento de e-mail, fraude de pagamento (BEC), registrar novo método de MFA para persistência.</p>', defense: 'Passkey/WHfB/CBA (resistentes a phishing), CA exigindo dispositivo em conformidade, Token Protection, CAE e detecções de ID Protection (Anomalous token, Attacker in the Middle).' },
        ], outro: 'O MFA funcionou e mesmo assim a conta caiu. Agora faça você mesmo o papel da vítima no próximo passo.' },
      { type: 'widget', widget: 'aitmDemo', challenges: ['aitm-demo', 'aitm-passkey'], title: 'Ao vivo: caia (de propósito) num AiTM', intro: '<p>À esquerda, o que a vítima vê. À direita, o que o servidor do atacante registra em tempo real. Faça primeiro com <b>senha + push</b>; depois troque para <b>passkey</b> e repita.</p>' },
      { type: 'flow', defense: true, title: 'O mesmo ataque, agora contra uma passkey', intro: '<p>Mesma vítima, mesmo e-mail, mesmo proxy. Só mudou o método de autenticação.</p>',
        actors: [{ id: 'vit', label: 'Vítima', icon: '👤' }, { id: 'br', label: 'Navegador', icon: '🌐', tone: 'good' }, { id: 'proxy', label: 'Proxy do atacante', icon: '🕸️', tone: 'bad' }, { id: 'idp', label: 'Entra ID (real)', icon: '🛡️' }],
        messages: [
          { from: 'vit', to: 'proxy', label: 'Abre o link falso', tone: 'bad' },
          { from: 'proxy', to: 'idp', label: 'Pede o desafio WebAuthn ao Entra', tone: 'bad' },
          { from: 'idp', to: 'proxy', label: 'Desafio para rpId "contoso.com"' },
          { from: 'proxy', to: 'br', label: 'Repassa o desafio', tone: 'bad' },
          { from: 'br', to: 'br', label: 'Origem atual = verify-session.co ≠ contoso.com', tone: 'good', detail: '<p>O navegador (não o site) informa a origem ao autenticador. Não há passkey registrada para o domínio falso.</p>' },
          { from: 'br', to: 'vit', label: '"Nenhuma passkey disponível para este site"', tone: 'good' },
          { from: 'proxy', to: 'proxy', label: 'Nada capturado. Ataque falhou.', tone: 'good' },
        ], outro: 'A segurança não depende de a vítima perceber o golpe. É isso que significa <b>resistente a phishing</b>.' },
      { type: 'flow', attack: true, title: 'Infostealer: roubando senhas e cookies do navegador', intro: '<p>Sem e-mail falso: o malware rouba direto do computador da vítima.</p>',
        actors: [{ id: 'vit', label: 'Vítima', icon: '👤' }, { id: 'mal', label: 'Infostealer', icon: '🦠', tone: 'bad' }, { id: 'mkt', label: 'Mercado / atacante', icon: '🛒', tone: 'bad' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }],
        messages: [
          { from: 'vit', to: 'mal', label: 'Instala "crack", extensão ou anexo', tone: 'bad', detail: '<p>Muitas vezes no <b>computador pessoal</b>, onde a pessoa também acessa o e-mail da empresa.</p>', defense: 'Acesso só de dispositivos gerenciados (CA: dispositivo em conformidade/Entra joined) e EDR.' },
          { from: 'mal', to: 'mal', label: 'Lê senhas salvas e cookies do navegador', tone: 'bad', loot: 'Senhas salvas no navegador', detail: '<p>Em segundos, copia o banco de senhas, cookies de sessão, carteiras e tokens de apps.</p>' },
          { from: 'mal', to: 'mkt', label: 'Exfiltra o "log" da vítima', tone: 'bad', loot: 'Cookies de sessão ativos' },
          { from: 'mkt', to: 'idp', label: 'Reutiliza o cookie (pass-the-cookie)', tone: 'bad', detail: '<p>Se a sessão ainda é válida, entra sem senha nem MFA.</p>', defense: 'Token Protection (token preso ao dispositivo), frequência de login menor para apps sensíveis, CAE e detecção de token anômalo.' },
          { from: 'idp', to: 'mkt', label: 'Acesso concedido (sessão válida)', tone: 'bad', loot: 'Acesso aos apps corporativos' },
        ], outro: 'Não salve senhas corporativas no navegador pessoal, use dispositivos gerenciados e trate "login de dispositivo não gerenciado" como risco.' },
      { type: 'flow', attack: true, title: 'Engenharia social no helpdesk', intro: '<p>Grupos como o Octo Tempest (Scattered Spider) ficaram famosos por ligar para o suporte. O alvo é o <b>processo</b>, não a tecnologia.</p>',
        actors: [{ id: 'atk', label: 'Atacante', icon: '☠️', tone: 'bad' }, { id: 'hd', label: 'Helpdesk', icon: '🎧' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }],
        messages: [
          { from: 'atk', to: 'atk', label: 'Pesquisa a vítima (LinkedIn, vazamentos)', tone: 'bad', loot: 'Nome, cargo, matrícula, gestor' },
          { from: 'atk', to: 'hd', label: '"Sou o Bruno, troquei de celular, preciso resetar o MFA"', tone: 'bad', detail: '<p>Pressão: "estou em reunião com a diretoria", sotaque e jargão internos.</p>' },
          { from: 'hd', to: 'idp', label: 'Sem verificação forte: reseta senha e MFA', tone: 'bad', defense: 'Verificação de identidade robusta: callback para o número cadastrado, aprovação do gestor, Verified ID, TAP só após verificação.' },
          { from: 'atk', to: 'idp', label: 'Registra o próprio app autenticador', tone: 'bad', loot: 'Método de MFA do atacante (persistência)', defense: 'Alertas para "método de autenticação registrado" e CA exigindo local/dispositivo confiável para registro de informações de segurança.' },
          { from: 'idp', to: 'atk', label: 'Acesso como Bruno (Helpdesk Admin!)', tone: 'bad', loot: 'Conta com privilégio administrativo' },
        ], outro: 'Contas administrativas devem ter regras ainda mais rígidas de reset — e o helpdesk nunca deve conseguir resetar MFA de admins sem um segundo par de olhos.' },
      { type: 'match', title: 'Legítimo ou phishing?', intro: '<p>Olhe o <b>domínio real</b> de cada endereço: é a parte imediatamente antes do primeiro <code>/</code> — lida da direita para a esquerda.</p>', points: 30, options: ['Legítimo', 'Phishing'], items: [
        { prompt: '<code>https://login.microsoftonline.com/common/oauth2/v2.0/authorize</code>', answer: 'Legítimo' },
        { prompt: '<code>https://login.microsoftonline.com.secure-auth.co/</code>', answer: 'Phishing', why: 'O domínio real é <b>secure-auth.co</b>; o resto é subdomínio decorativo.' },
        { prompt: '<code>https://Iogin.microsoftonline.com</code> (com "I" maiúsculo no lugar do "l")', answer: 'Phishing', why: 'Ataque de homógrafo/typosquatting.' },
        { prompt: '<code>https://mysignins.microsoft.com/security-info</code>', answer: 'Legítimo' },
        { prompt: 'Mensagem no Teams de "TI": "digite o código K7Q2-PLM em microsoft.com/devicelogin para entrar na reunião"', answer: 'Phishing', why: 'O site é real, mas o código foi gerado pelo atacante: device code phishing.' },
        { prompt: '<code>https://contoso.sharepoint.com.document-view.net/arquivo.pdf</code>', answer: 'Phishing' },
        { prompt: '<code>https://contoso.sharepoint.com/sites/Financeiro</code>', answer: 'Legítimo' },
      ] },
      { type: 'quiz', question: 'Qual controle derrota, sozinho, tanto o phishing clássico quanto o AiTM?', options: ['Senha com 20 caracteres', 'Push com number matching', 'Passkey / Windows Hello for Business (resistente a phishing)', 'Trocar a senha a cada 30 dias'], answer: 2, explain: 'Number matching resolve MFA fatigue, mas no AiTM a vítima vê a tela (falsa) e digita o número. Só a vinculação criptográfica à origem resolve.' },
    ],
  },

  // ===========================================================================
  {
    id: 'ataques', icon: '🕵️', title: 'Ataques ao Entra ID e resposta', duration: '45 min',
    summary: 'Password spray e MFA fatigue ao vivo, consent e device code phishing, escalada via apps e resposta a incidente.',
    steps: [
      { type: 'text', title: 'Como atacantes entram pela identidade', html: `
        <table class="table"><thead><tr><th>Ataque</th><th>Como funciona</th><th>Defesa principal</th></tr></thead><tbody>
          <tr><td><b>Password spray</b></td><td>Poucas senhas comuns contra muitas contas</td><td>MFA, Smart Lockout, banned passwords, bloquear legado</td></tr>
          <tr><td><b>MFA fatigue</b></td><td>Bombardeio de pushes até a vítima aprovar</td><td>Number matching, contexto, passkeys</td></tr>
          <tr><td><b>AiTM / roubo de token</b></td><td>Proxy reverso captura o cookie após o MFA</td><td>MFA resistente a phishing, dispositivo conforme, Token Protection, CAE</td></tr>
          <tr><td><b>Consent phishing</b></td><td>App malicioso pede permissões; usuário consente</td><td>Restringir consentimento, admin consent workflow, revisar apps</td></tr>
          <tr><td><b>Device code phishing</b></td><td>Vítima digita código do atacante no devicelogin</td><td>CA bloqueando o fluxo device code</td></tr>
          <tr><td><b>Abuso de service principal</b></td><td>Owner de app adiciona segredo e usa as permissões do app</td><td>Revisar owners e permissões; alertas de novas credenciais</td></tr>
        </tbody></table>
        <h3>Detecção</h3>
        <ul><li><b>ID Protection</b>: risco de entrada/usuário (viagem atípica, IP anônimo, credenciais vazadas, token anômalo).</li>
        <li><b>Sign-in logs</b> e <b>Audit logs</b> → Log Analytics / Microsoft Sentinel.</li>
        <li><b>Defender for Identity / Defender XDR</b> para correlação com endpoint e e-mail.</li></ul>
        <p>Nos próximos passos você vai ver cada ataque animado e executar alguns <b>ao vivo</b> contra o tenant do lab.</p>
        <div class="callout">🐐 Quer ir além? O projeto open-source <b>EntraGoat</b> (Semperis) cria cenários vulneráveis num tenant de teste para praticar escalada de privilégio no Entra ID — ótimo como "fase 2" desta aula.</div>` },
      { type: 'flow', attack: true, title: 'Password spray', intro: '<p>Em vez de muitas senhas contra uma conta (que bloqueia), <b>poucas senhas contra muitas contas</b>. Fica abaixo do limite de bloqueio de cada conta.</p>',
        actors: [{ id: 'atk', label: 'Atacante', icon: '☠️', tone: 'bad' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }, { id: 'acc', label: 'Contas do tenant', icon: '👥' }],
        messages: [
          { from: 'atk', to: 'atk', label: 'Monta lista: LinkedIn + padrão nome.sobrenome', tone: 'bad', loot: 'Lista de usuários prováveis' },
          { from: 'atk', to: 'idp', label: 'Testa quais contas existem', tone: 'bad', detail: '<p>Códigos diferentes revelam contas válidas: <code>AADSTS50034</code> (não existe) x <code>AADSTS50126</code> (existe, senha errada).</p>', loot: 'Contas válidas confirmadas' },
          { from: 'atk', to: 'idp', label: '"Contoso@2026" contra TODAS as contas', tone: 'bad', detail: '<p>Uma tentativa por conta, IPs rotativos, devagar. O Smart Lockout (padrão: 10 falhas) nem é acionado.</p>', defense: 'Lista de senhas proibidas personalizada (nome da empresa, cidade, ano), detecção de password spray do ID Protection.' },
          { from: 'idp', to: 'atk', label: '95% falham…', tone: 'warn' },
          { from: 'idp', to: 'atk', label: '…mas a conta sem MFA entra', tone: 'bad', loot: 'Conta comprometida (sem MFA)', defense: 'MFA para 100% dos usuários e bloqueio de autenticação legada — protocolos como IMAP/SMTP básico não pedem MFA.' },
          { from: 'atk', to: 'acc', label: 'Usa a conta para phishing interno', tone: 'bad', detail: '<p>E-mail vindo de um colega real tem taxa de clique muito maior.</p>' },
        ] },
      { type: 'widget', widget: 'sprayLab', challenges: ['spray-run', 'spray-investigate'], title: 'Ao vivo: password spray contra o tenant do lab', intro: '<p>Rode o ataque (simulado — ele só gera eventos no log do tenant fictício) e depois investigue como analista do SOC.</p>' },
      { type: 'flow', attack: true, title: 'MFA fatigue (bombardeio de push)', intro: '<p>O atacante já tem a senha (spray, phishing, vazamento). Falta o MFA — então ele aposta no cansaço.</p>',
        actors: [{ id: 'atk', label: 'Atacante', icon: '☠️', tone: 'bad' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }, { id: 'ph', label: 'Celular da vítima', icon: '📱' }],
        messages: [
          { from: 'atk', to: 'idp', label: 'Login com a senha correta (3h da manhã)', tone: 'bad' },
          { from: 'idp', to: 'ph', label: 'Push #1: "Aprovar entrada?"' },
          { from: 'ph', to: 'idp', label: 'Negado', tone: 'good' },
          { from: 'atk', to: 'idp', label: 'De novo… e de novo… (30x)', tone: 'bad', detail: '<p>Variante: o atacante liga ou manda mensagem se passando pela TI: "estamos testando, aprove por favor".</p>' },
          { from: 'ph', to: 'idp', label: 'Vítima cansada aprova para "fazer parar"', tone: 'bad', loot: 'Sessão autenticada com MFA' },
          { from: 'atk', to: 'idp', label: 'Registra novo método de MFA (persistência)', tone: 'bad', loot: 'Persistência na conta', defense: 'Number matching + contexto geográfico (já padrão no Authenticator), botão "Reportar atividade suspeita", política de risco do usuário e passkeys.' },
        ] },
      { type: 'widget', widget: 'mfaFatigue', challenges: ['mfa-fatigue-report', 'mfa-number-matching'], title: 'Ao vivo: sobreviva ao MFA fatigue', intro: '<p>Você é o Bruno. São 3h12 e o celular não para. Primeiro tente sem number matching; depois ative e repita.</p>' },
      { type: 'flow', attack: true, title: 'Consent phishing (illicit consent grant)', intro: '<p>A vítima faz login no site <b>real</b> da Microsoft, com MFA real — e mesmo assim entrega acesso por meses.</p>',
        actors: [{ id: 'atk', label: 'Atacante', icon: '☠️', tone: 'bad' }, { id: 'vit', label: 'Vítima', icon: '👤' }, { id: 'idp', label: 'Entra ID (real)', icon: '🛡️' }, { id: 'data', label: 'E-mails e arquivos', icon: '📂' }],
        messages: [
          { from: 'atk', to: 'atk', label: 'Registra app multi-tenant "PDF Viewer Online"', tone: 'bad', detail: '<p>Nome e logo convincentes. Editor não verificado.</p>' },
          { from: 'atk', to: 'vit', label: 'Envia link de /authorize (domínio REAL da Microsoft)', tone: 'bad', detail: '<p>Nenhum filtro de URL acha estranho: o link é do login oficial.</p>' },
          { from: 'vit', to: 'idp', label: 'Login + MFA legítimos' },
          { from: 'idp', to: 'vit', label: 'Consentimento: Mail.Read, Files.Read.All, offline_access', tone: 'warn' },
          { from: 'vit', to: 'idp', label: 'Aceita', tone: 'bad' },
          { from: 'idp', to: 'atk', label: 'Tokens do app (incluindo refresh)', tone: 'bad', loot: 'Refresh token do app malicioso' },
          { from: 'atk', to: 'data', label: 'Lê e-mails e arquivos pela Graph', tone: 'bad', loot: 'E-mails e arquivos da vítima', detail: '<p>Trocar a senha da vítima não remove o consentimento: é preciso <b>revogar as concessões e remover o service principal</b>.</p>', defense: 'Restringir consentimento do usuário a editores verificados e permissões de baixo risco, admin consent workflow e revisão periódica de apps (App governance).' },
        ] },
      { type: 'flow', attack: true, title: 'Device code phishing', intro: '<p>Abuso do fluxo Device Code (Módulo 3). Campanhas reais, como a do grupo Storm-2372 relatada pela Microsoft em 2025, usaram convites falsos de reunião.</p>',
        actors: [{ id: 'atk', label: 'Atacante', icon: '☠️', tone: 'bad' }, { id: 'idp', label: 'Entra ID (real)', icon: '🛡️' }, { id: 'vit', label: 'Vítima', icon: '👤' }],
        messages: [
          { from: 'atk', to: 'idp', label: 'POST /devicecode (client_id de app legítimo)', tone: 'bad' },
          { from: 'idp', to: 'atk', label: 'user_code K7Q2PLM (válido por 15 min)', loot: 'Código de dispositivo' },
          { from: 'atk', to: 'vit', label: 'Teams: "digite o código para entrar na reunião"', tone: 'bad' },
          { from: 'vit', to: 'idp', label: 'Abre a página REAL de devicelogin, digita o código, faz MFA', detail: '<p>Tudo parece legítimo — porque o site é legítimo.</p>' },
          { from: 'atk', to: 'idp', label: 'Polling no /token…', tone: 'bad' },
          { from: 'idp', to: 'atk', label: 'access + refresh token da vítima', tone: 'bad', loot: 'Tokens da vítima', defense: 'Acesso Condicional → condição "Authentication flows" bloqueando Device code flow para quem não precisa (a maioria dos usuários).' },
        ] },
      { type: 'flow', attack: true, title: 'Escalada de privilégio via service principal', intro: '<p>Um clássico do Entra (explorado no EntraGoat): ser <b>owner</b> de um app poderoso equivale a ter as permissões dele.</p>',
        actors: [{ id: 'atk', label: 'Atacante (conta comum comprometida)', icon: '☠️', tone: 'bad' }, { id: 'idp', label: 'Entra ID', icon: '🛡️' }, { id: 'graph', label: 'Graph', icon: '📊' }],
        messages: [
          { from: 'atk', to: 'graph', label: 'Lista apps onde sou owner', tone: 'bad', detail: '<p>Descobre que a conta é owner do app "Automação-RH", que tem <code>RoleManagement.ReadWrite.Directory</code> (permissão de aplicativo).</p>' },
          { from: 'atk', to: 'graph', label: 'Adiciona um novo client secret ao app', tone: 'bad', loot: 'Segredo do app' },
          { from: 'atk', to: 'idp', label: 'client_credentials como o app', tone: 'bad' },
          { from: 'idp', to: 'atk', label: 'Token com roles: RoleManagement.ReadWrite.Directory', tone: 'bad', loot: 'Token de app com privilégio de diretório' },
          { from: 'atk', to: 'graph', label: 'Atribui Global Administrator a si mesmo', tone: 'bad', loot: '👑 Global Administrator', defense: 'Revisar owners de apps privilegiados, alertar sobre "credencial adicionada a service principal", limitar permissões de aplicativo de alto impacto e preferir certificados/managed identities.' },
        ], outro: 'Ninguém atacou o Global Admin diretamente. O caminho foi um app esquecido com permissão demais.' },
      { type: 'story', title: 'Resposta a incidente: a conta da Ana foi comprometida', points: 40, intro: '<p>O alerta: <b>"Login bem-sucedido de IP Tor + regra de encaminhamento externo criada"</b> na conta <code>ana.souza</code>. Você coordena a resposta.</p>', start: 'r1', nodes: {
        r1: { text: '🚨 São 9h05. Qual a primeira ação?', choices: [
          { label: 'Trocar a senha da Ana', to: 'r1b', note: '⚠️ Ajuda, mas não encerra sessões já abertas.' },
          { label: 'Desabilitar temporariamente a conta e revogar todas as sessões', to: 'r2' },
          { label: 'Excluir a conta da Ana', to: 'e_del' } ] },
        r1b: { text: '🔑 Senha trocada. Mas às 9h40 o atacante ainda lê e-mails. Por quê?', choices: [
          { label: 'Os tokens e cookies já emitidos continuam válidos: revogar sessões agora', to: 'r2' },
          { label: 'Deve ser um bug; aguardar', to: 'e_wait2' } ] },
        e_del: { end: 'bad', text: '🗑️ Conta excluída.', feedback: 'Você destruiu evidências, interrompeu o trabalho da Ana e não investigou persistência (regras, apps, métodos de MFA).' },
        e_wait2: { end: 'bad', text: '⏳ O atacante envia 300 e-mails de phishing a partir da caixa da Ana.', feedback: 'Sessões e refresh tokens precisam ser revogados explicitamente (Revoke-MgUserSignInSession / "Revogar sessões").' },
        r2: { text: '🧯 Contido: conta desabilitada, sessões revogadas. Agora a erradicação. O que você investiga?', choices: [
          { label: 'Nada, a senha já mudou', to: 'e_noinv' },
          { label: 'Regras de caixa de correio, métodos de MFA registrados, apps consentidos, dispositivos registrados e logs de auditoria', to: 'r3' } ] },
        e_noinv: { end: 'bad', text: '🔁 Uma semana depois, a conta volta a ser usada pelo atacante.', feedback: 'Ele havia registrado o próprio app autenticador e consentido um app malicioso: persistência que a troca de senha não remove.' },
        r3: { text: '🔍 Você encontra: regra encaminhando tudo para um e-mail externo, um número de telefone desconhecido como método de MFA e um app "PDF Viewer Online" consentido. O que fazer?', choices: [
          { label: 'Remover a regra, o método de MFA e o consentimento do app; redefinir senha; reabilitar exigindo novo cadastro com passkey', to: 'r4' },
          { label: 'Remover só a regra de encaminhamento, que é o que causa dano', to: 'e_half' } ] },
        e_half: { end: 'bad', text: '🕳️ O método de MFA e o app continuam lá.', feedback: 'Erradicação incompleta: o atacante continua com acesso por outro caminho.' },
        r4: { text: '✅ Conta limpa e devolvida à Ana. Qual a lição para evitar o próximo?', choices: [
          { label: 'Mandar um e-mail pedindo para a Ana tomar mais cuidado', to: 'e_aware' },
          { label: 'Fechar a causa raiz: MFA para todos (Ana não tinha!), bloquear autenticação legada, política de risco de entrada e restringir consentimento de apps', to: 'e_good' } ] },
        e_aware: { end: 'bad', text: '📧 E-mail enviado.', feedback: 'Conscientização ajuda, mas não substitui controle técnico. A causa raiz era uma conta sem MFA.' },
        e_good: { end: 'good', text: '🛡️ Políticas criadas, primeiro em somente relatório, depois ativadas. Incidente documentado com linha do tempo.', feedback: 'Contenção → erradicação → recuperação → lições aprendidas, na ordem certa.' },
      } },
      { type: 'match', title: 'Investigue os sinais', intro: '<p>Você está no SOC. Associe cada sinal ao ataque mais provável.</p>', points: 30, options: ['Password spray', 'MFA fatigue', 'AiTM / roubo de token de sessão', 'Consent phishing', 'Device code phishing', 'Viagem impossível', 'Escalada via service principal'], items: [
        { prompt: 'Centenas de contas com 1–2 falhas de senha cada (AADSTS50126), vindas da mesma faixa de IPs', answer: 'Password spray' },
        { prompt: 'Usuário recebe dezenas de pedidos de aprovação no Authenticator de madrugada', answer: 'MFA fatigue' },
        { prompt: 'Login com MFA bem-sucedido; minutos depois a mesma sessão é usada de outro país e um forwarding rule é criado na caixa', answer: 'AiTM / roubo de token de sessão' },
        { prompt: 'App desconhecido "PDF Viewer Online" com Mail.Read e Files.Read.All consentido por 40 usuários', answer: 'Consent phishing' },
        { prompt: 'E-mail interno pede para "validar sua conta" digitando um código em microsoft.com/devicelogin', answer: 'Device code phishing' },
        { prompt: 'Login em São Paulo e, 20 minutos depois, em Frankfurt — ambos com senha', answer: 'Viagem impossível' },
        { prompt: 'Usuário comum vira owner de um app com RoleManagement.ReadWrite.Directory e adiciona um novo client secret', answer: 'Escalada via service principal' },
      ] },
      { type: 'quiz', question: 'Qual combinação mais reduz o risco de AiTM (roubo de sessão após MFA)?', options: ['SMS + senha mais longa', 'Métodos resistentes a phishing (passkeys/WHfB) + exigir dispositivo em conformidade no CA', 'Trocar a senha a cada 30 dias', 'Desabilitar o SSPR'], answer: 1, explain: 'Passkeys não funcionam no domínio falso do proxy, e o requisito de dispositivo gerenciado impede o uso do cookie roubado em máquina do atacante.' },
      { type: 'text', title: 'Parabéns! 🎉 Próximos passos', html: `
        <p>Você percorreu o caminho completo: fundamentos, objetos, protocolos, tokens, MFA, Acesso Condicional, privilégios, governança e ataques. Confira seus pontos no <a href="#/placar">Placar</a>.</p>
        <h3>Para continuar</h3>
        <ul>
          <li><b>Tenant de testes real</b>: use um tenant de desenvolvimento/trial e repita os fluxos com o <b>Graph Explorer</b> e o <b>Postman</b>.</li>
          <li><b>Certificação SC-300</b> (Microsoft Identity and Access Administrator) — o conteúdo desta aula cobre boa parte dos domínios.</li>
          <li><b>Microsoft Learn</b>: trilhas de Entra ID, MSAL e Acesso Condicional.</li>
          <li><b>EntraGoat</b> (github.com/Semperis/EntraGoat): CTF de segurança ofensiva em Entra ID.</li>
          <li><b>Conditional Access templates</b> e o guia de implantação Zero Trust da Microsoft.</li>
        </ul>` },
    ],
  },
];

window.MODULES = MODULES;
window.CHALLENGES = CHALLENGES;
