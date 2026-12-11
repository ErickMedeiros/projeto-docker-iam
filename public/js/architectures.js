/*
 * Arquiteturas Azure animadas — um ou mais diagramas por módulo.
 *
 * Passo do tipo 'arch':
 *   zones: [{ label, x, y, w, h, tone? }]             (% do quadro; tone: bad|good|gray)
 *   nodes: [{ id, icon, label, sub?, x, y, tone? }]   (icon = nome em /img/azure/*.svg ou um emoji)
 *   steps: [{ from, to, packet?, label, detail?, code?, tone?, loot?, defense?, highlight?, bend? }]
 *   attack?: true · outro?: html exibido no último passo · ratio?: 'L / A'
 *
 * Ícones: Microsoft Azure Architecture Icons / Microsoft Entra architecture icons (oficiais, sem
 * alterações), usados conforme os termos da Microsoft para diagramas de arquitetura e material de treinamento.
 * Cada inserção usa "at": o índice do passo no módulo original (inserido antes dele).
 */
'use strict';

const ARCHITECTURES = {
  // ---------------------------------------------------------------------------
  intro: [{ at: 2, step: {
    type: 'arch', title: 'A arquitetura deste laboratório',
    intro: '<p>Tudo roda dentro de <b>um único container</b>. Ele imita as peças que existem na nuvem da Microsoft: o provedor de identidade (Entra ID), a API (Microsoft Graph), um aplicativo cliente e o log de entradas. Acompanhe uma chamada de ponta a ponta.</p>',
    zones: [
      { label: '💻 Seu computador', x: 2, y: 10, w: 20, h: 80, tone: 'gray' },
      { label: '🐳 Container entra-id-lab (porta 8080)', x: 27, y: 10, w: 71, h: 80 },
    ],
    nodes: [
      { id: 'you', icon: 'browser', label: 'Navegador', sub: 'você 🙋', x: 12, y: 50 },
      { id: 'spa', icon: 'app-service', label: 'App "Portal Vendas"', sub: '/lab', x: 40, y: 30 },
      { id: 'idp', icon: 'entra-id', label: 'Entra ID simulado', sub: '/oauth2/v2.0', x: 66, y: 30 },
      { id: 'graph', icon: 'apim', label: 'Graph simulado', sub: '/graph/v1.0', x: 40, y: 72 },
      { id: 'logs', icon: 'log-analytics', label: 'Sign-in logs', sub: '/api/signins', x: 86, y: 72 },
      { id: 'jwks', icon: 'key-vault', label: 'Chaves RS256', sub: 'JWKS', x: 86, y: 30 },
    ],
    steps: [
      { from: 'you', to: 'spa', packet: '🌐', label: 'GET /lab', detail: '<p>Você abre o app. Ele não sabe quem você é — ainda não há token.</p>' },
      { from: 'spa', to: 'idp', packet: '↪️', label: '302 → /authorize', detail: '<p>O app redireciona o navegador para o provedor de identidade com <code>client_id</code>, <code>scope</code>, <code>redirect_uri</code> e o <code>code_challenge</code> do PKCE.</p>' },
      { from: 'you', to: 'idp', packet: '🔑', label: 'usuário + senha (+ MFA)', detail: '<p>A senha vai <b>somente</b> para o provedor de identidade, nunca para o app. Esse é o princípio central do OAuth/OIDC.</p>' },
      { from: 'idp', to: 'logs', packet: '📝', label: 'evento de sign-in', tone: 'warn', detail: '<p>Sucesso ou falha, todo login vira um evento com IP, local, app e código AADSTS. Você vai investigar esses logs nos módulos de ataque.</p>' },
      { from: 'idp', to: 'spa', packet: '🎟️', label: 'redirect com ?code=', detail: '<p>O provedor devolve um <b>authorization code</b> de uso único, válido por poucos minutos.</p>' },
      { from: 'spa', to: 'idp', packet: '🔁', label: 'POST /token (code + verifier)', detail: '<p>O app troca o code por tokens provando o PKCE com o <code>code_verifier</code>.</p>' },
      { from: 'jwks', to: 'idp', packet: '✍️', label: 'assina com a chave privada', highlight: ['jwks'], detail: '<p>Os tokens são JWTs assinados com RS256. A chave pública fica em <code>/discovery/v2.0/keys</code> para qualquer API validar.</p>' },
      { from: 'idp', to: 'spa', packet: '🎫', label: 'id_token + access_token', tone: 'good', detail: '<p>O app recebe o <b>id_token</b> (quem é você) e o <b>access_token</b> (o que o app pode fazer na API).</p>' },
      { from: 'spa', to: 'graph', packet: '🎫', label: 'GET /me (Bearer)', detail: '<p>O access token vai no cabeçalho <code>Authorization: Bearer …</code>. A API valida a assinatura, <code>aud</code>, <code>exp</code> e <code>scp</code>.</p>' },
      { from: 'graph', to: 'spa', packet: '📦', label: '200 OK — seu perfil', tone: 'good', detail: '<p>Pronto: um ciclo completo de identidade. Cada módulo a seguir aprofunda uma dessas setas.</p>' },
    ],
  } }],

  // ---------------------------------------------------------------------------
  fundamentos: [{ at: 2, step: {
    type: 'arch', title: 'Identidade híbrida: do AD on-premises à nuvem',
    intro: '<p>Na maioria das empresas a identidade nasce no <b>Active Directory local</b> e é sincronizada para o <b>Entra ID</b>, que passa a ser o plano de controle de acesso para Microsoft 365, Azure e milhares de apps SaaS.</p>',
    zones: [
      { label: '🏢 On-premises', x: 2, y: 8, w: 24, h: 84, tone: 'gray' },
      { label: '☁️ Microsoft Cloud — tenant contoso', x: 31, y: 8, w: 67, h: 84 },
    ],
    nodes: [
      { id: 'ad', icon: '🗄️', label: 'AD DS', sub: 'contoso.local', x: 14, y: 30 },
      { id: 'sync', icon: 'entra-connect', label: 'Entra Connect', sub: 'Cloud Sync', x: 14, y: 72 },
      { id: 'user', icon: 'users', label: 'Ana', sub: 'colaboradora 👩‍💼', x: 42, y: 72 },
      { id: 'entra', icon: 'entra-id', label: 'Microsoft Entra ID', sub: 'IdP + diretório', x: 55, y: 30 },
      { id: 'm365', icon: '📧', label: 'Microsoft 365', sub: 'Exchange · Teams', x: 86, y: 22 },
      { id: 'azure', icon: 'subscription', label: 'Azure', sub: 'ARM / portal', x: 86, y: 50 },
      { id: 'saas', icon: 'enterprise-apps', label: 'App SaaS', sub: 'SAML / OIDC', x: 86, y: 78 },
    ],
    steps: [
      { from: 'ad', to: 'sync', packet: '👥', label: 'lê usuários e grupos', detail: '<p>O agente do Entra Connect (ou Cloud Sync) lê os objetos do AD a cada 30 minutos (ciclo delta).</p>' },
      { from: 'sync', to: 'entra', packet: '🔄', label: 'sincroniza objetos + hash de senha', detail: '<p>Com <b>Password Hash Sync</b>, um hash do hash da senha é enviado. A autenticação passa a acontecer na nuvem — e o login continua funcionando se o datacenter cair.</p>', defense: 'Prefira PHS a federação (AD FS): menos infraestrutura exposta e detecção de credenciais vazadas pelo Identity Protection.' },
      { from: 'user', to: 'entra', packet: '🔑', label: 'login único (SSO)', detail: '<p>A Ana autentica uma vez no Entra ID e recebe uma sessão (cookie <code>ESTSAUTH</code>) + um Primary Refresh Token no dispositivo.</p>' },
      { from: 'entra', to: 'user', packet: '🍪', label: 'sessão + tokens', tone: 'good', detail: '<p>A partir daqui, cada app pede um token ao Entra ID sem pedir senha de novo.</p>' },
      { from: 'user', to: 'm365', packet: '🎫', label: 'token aud=Exchange', detail: '<p>Cada recurso recebe um token com o <code>aud</code> dele. Um token do Exchange não abre o Azure.</p>' },
      { from: 'user', to: 'azure', packet: '🎫', label: 'token aud=management.azure.com', detail: '<p>No Azure, o token diz <b>quem</b> é a Ana; o que ela pode fazer é decidido pelo <b>Azure RBAC</b> na assinatura.</p>' },
      { from: 'entra', to: 'saas', packet: '📜', label: 'asserção SAML assinada', tone: 'good', detail: '<p>Apps SaaS confiam no Entra ID como IdP. Quando a Ana sai da empresa, desabilitar a conta corta o acesso a todos de uma vez.</p>' },
    ],
  } }],

  // ---------------------------------------------------------------------------
  objetos: [{ at: 2, step: {
    type: 'arch', title: 'Como os objetos se conectam no tenant',
    intro: '<p>Usuários, grupos, app registrations, service principals e managed identities não vivem isolados: o acesso nasce das <b>relações</b> entre eles.</p>',
    zones: [
      { label: '🪪 Microsoft Entra ID — objetos do diretório', x: 2, y: 8, w: 56, h: 84 },
      { label: '🔷 Assinatura Azure — rg-vendas', x: 62, y: 8, w: 36, h: 84 },
    ],
    nodes: [
      { id: 'user', icon: 'users', label: 'Usuário', sub: 'ana.souza', x: 10, y: 28 },
      { id: 'group', icon: 'groups', label: 'Grupo', sub: 'GG-Vendas', x: 28, y: 28 },
      { id: 'appreg', icon: 'app-registrations', label: 'App registration', sub: 'definição global', x: 10, y: 72 },
      { id: 'sp', icon: 'enterprise-apps', label: 'Enterprise app', sub: 'service principal', x: 28, y: 72 },
      { id: 'entra', icon: 'entra-id', label: 'Entra ID', sub: 'token endpoint', x: 48, y: 50 },
      { id: 'mi', icon: 'managed-identity', label: 'Managed identity', sub: 'da Function', x: 74, y: 72 },
      { id: 'func', icon: 'function-app', label: 'Function App', sub: 'fn-relatorios', x: 90, y: 72 },
      { id: 'kv', icon: 'key-vault', label: 'Key Vault', sub: 'kv-vendas', x: 82, y: 28 },
    ],
    steps: [
      { from: 'user', to: 'group', packet: '➕', label: 'membro de', detail: '<p>Atribua acesso a <b>grupos</b>, nunca a pessoas. Grupos dinâmicos (ex.: <code>department -eq "Vendas"</code>) mantêm a lista sozinhos.</p>' },
      { from: 'group', to: 'sp', packet: '🧾', label: 'atribuído ao app', detail: '<p>Com <i>Assignment required = Sim</i>, só os membros do grupo conseguem pedir token para esse app.</p>' },
      { from: 'appreg', to: 'sp', packet: '🧬', label: 'instancia no tenant', detail: '<p>O <b>app registration</b> é a definição (redirect URIs, permissões, segredos). O <b>service principal</b> é a instância local: é ele que recebe consentimento, atribuições e aparece nos logs.</p>', defense: 'Revise app registrations sem uso e credenciais expirando — veja o artigo do palestrante sobre detecção de apps inativos.' },
      { from: 'func', to: 'mi', packet: '🧷', label: 'identidade atribuída', detail: '<p>A Function App ganha uma <b>managed identity</b>: um service principal cujas credenciais o Azure gira sozinho. Nenhum segredo no código.</p>' },
      { from: 'mi', to: 'entra', packet: '🙋', label: 'IMDS: token para vault.azure.net', detail: '<p>O código chama o endpoint local <code>169.254.169.254</code> (ou <code>IDENTITY_ENDPOINT</code>), que obtém o token no Entra ID em nome da identidade.</p>', code: 'GET http://169.254.169.254/metadata/identity/oauth2/token\n    ?resource=https://vault.azure.net&api-version=2018-02-01\nMetadata: true' },
      { from: 'entra', to: 'mi', packet: '🎫', label: 'access token', tone: 'good' },
      { from: 'func', to: 'kv', packet: '🎫', label: 'GET /secrets/conn-sql', detail: '<p>O Key Vault valida o token e verifica o <b>Azure RBAC</b>: a identidade precisa de <i>Key Vault Secrets User</i> no vault.</p>' },
      { from: 'kv', to: 'func', packet: '🔐', label: 'segredo entregue', tone: 'good', detail: '<p>Zero segredos no código, zero rotação manual. Esse é o padrão a seguir para tudo que roda no Azure.</p>' },
    ],
  } }],

  // ---------------------------------------------------------------------------
  protocolos: [{ at: 5, step: {
    type: 'arch', title: 'Arquitetura completa: SPA → APIM → API → Graph (OBO)',
    intro: '<p>Como os protocolos se combinam numa arquitetura real: login com OIDC, token para a sua API, validação na borda pelo <b>API Management</b> e a API chamando o Graph em nome do usuário com <b>On-Behalf-Of</b>.</p>',
    zones: [
      { label: '👤 Cliente', x: 2, y: 8, w: 17, h: 84, tone: 'gray' },
      { label: '🔷 Azure — sua solução', x: 23, y: 8, w: 49, h: 84 },
      { label: '☁️ Microsoft', x: 76, y: 8, w: 22, h: 84, tone: 'good' },
    ],
    nodes: [
      { id: 'spa', icon: 'browser', label: 'SPA', sub: 'React + MSAL.js', x: 10, y: 50 },
      { id: 'apim', icon: 'apim', label: 'API Management', sub: 'validate-jwt', x: 34, y: 50 },
      { id: 'api', icon: 'app-service', label: 'API Pedidos', sub: 'App Service', x: 60, y: 50 },
      { id: 'kv', icon: 'key-vault', label: 'Key Vault', sub: 'certificado da API', x: 60, y: 82 },
      { id: 'entra', icon: 'entra-id', label: 'Entra ID', sub: 'login.microsoftonline.com', x: 87, y: 26 },
      { id: 'graph', icon: '📊', label: 'Microsoft Graph', sub: 'graph.microsoft.com', x: 87, y: 74 },
    ],
    steps: [
      { from: 'spa', to: 'entra', packet: '🔑', label: 'Auth Code + PKCE', bend: -0.1, detail: '<p>O MSAL.js faz o login com OIDC e pede o escopo <code>api://pedidos/Pedidos.Read</code>.</p>' },
      { from: 'entra', to: 'spa', packet: '🎫', label: 'token aud=api://pedidos', tone: 'good', bend: -0.1, detail: '<p>O token é para a <b>sua API</b>, não para o Graph. Ele carrega <code>scp=Pedidos.Read</code>.</p>' },
      { from: 'spa', to: 'apim', packet: '🎫', label: 'GET /pedidos (Bearer)' },
      { from: 'apim', to: 'apim', packet: '🔍', label: 'validate-jwt: iss, aud, scp', detail: '<p>A borda rejeita tokens inválidos antes de chegarem ao backend.</p>', code: '<validate-jwt header-name="Authorization" failed-validation-httpcode="401">\n  <openid-config url="https://login.microsoftonline.com/{tenant}/v2.0/.well-known/openid-configuration" />\n  <audiences><audience>api://pedidos</audience></audiences>\n  <required-claims><claim name="scp" match="any"><value>Pedidos.Read</value></claim></required-claims>\n</validate-jwt>' },
      { from: 'apim', to: 'api', packet: '🎫', label: 'encaminha a requisição', tone: 'good' },
      { from: 'kv', to: 'api', packet: '📜', label: 'certificado (managed identity)', detail: '<p>A API se autentica no Entra ID com um <b>certificado</b> guardado no Key Vault — ou, melhor, com <i>federated credential</i> da managed identity.</p>' },
      { from: 'api', to: 'entra', packet: '🔁', label: 'OBO: troca o token do usuário', detail: '<p>Grant <code>urn:ietf:params:oauth:grant-type:jwt-bearer</code> com <code>requested_token_use=on_behalf_of</code>. O usuário continua sendo o sujeito.</p>' },
      { from: 'entra', to: 'api', packet: '🎫', label: 'token aud=Graph, scp=User.Read', tone: 'good' },
      { from: 'api', to: 'graph', packet: '🎫', label: 'GET /me/manager' },
      { from: 'graph', to: 'api', packet: '📦', label: '200 OK', tone: 'good', detail: '<p>Cada salto tem um token com <b>audiência própria</b>. Repassar o token do SPA direto para o Graph falharia (e seria um erro de design).</p>' },
    ],
  } }],

  // ---------------------------------------------------------------------------
  'lab-oauth': [{ at: 2, step: {
    type: 'arch', title: 'Arquitetura de um daemon: Client Credentials em produção',
    intro: '<p>Antes do laboratório de client credentials, veja como um job sem usuário deve rodar no Azure — e onde ficam as credenciais.</p>',
    zones: [
      { label: '🔷 Assinatura Azure', x: 2, y: 8, w: 52, h: 84 },
      { label: '☁️ Microsoft Entra / Graph', x: 58, y: 8, w: 40, h: 84, tone: 'good' },
    ],
    nodes: [
      { id: 'timer', icon: '⏰', label: 'Timer trigger', sub: 'todo dia 06:00', x: 12, y: 28 },
      { id: 'func', icon: 'function-app', label: 'Daemon Relatórios', sub: 'Function App', x: 30, y: 50 },
      { id: 'kv', icon: 'key-vault', label: 'Key Vault', sub: 'certificado', x: 12, y: 76 },
      { id: 'storage', icon: 'storage', label: 'Storage', sub: 'relatorio.csv', x: 44, y: 80 },
      { id: 'entra', icon: 'entra-id', label: 'Entra ID', sub: '/token', x: 72, y: 28 },
      { id: 'graph', icon: '📊', label: 'Graph', sub: '/users', x: 88, y: 64 },
      { id: 'logs', icon: 'log-analytics', label: 'Service principal sign-ins', x: 70, y: 80 },
    ],
    steps: [
      { from: 'timer', to: 'func', packet: '⏰', label: 'dispara o job' },
      { from: 'kv', to: 'func', packet: '📜', label: 'lê o certificado', detail: '<p>Em produção, nada de <code>client_secret</code> em variável de ambiente. Use certificado no Key Vault ou, melhor ainda, <b>managed identity</b> / workload identity federation.</p>' },
      { from: 'func', to: 'entra', packet: '🔏', label: 'client_assertion (JWT assinado)', detail: '<p>No laboratório você vai usar <code>client_secret</code> por simplicidade. O grant é o mesmo: <code>grant_type=client_credentials</code> e <code>scope=https://graph.microsoft.com/.default</code>.</p>' },
      { from: 'entra', to: 'logs', packet: '📝', label: 'servicePrincipalSignIn', tone: 'warn', detail: '<p>Logins de apps ficam numa aba separada: <b>Service principal sign-ins</b>. Muitos SOCs esquecem de monitorar.</p>' },
      { from: 'entra', to: 'func', packet: '🎫', label: 'token com roles=User.Read.All', tone: 'good', detail: '<p>Sem usuário, o token tem <code>roles</code> (permissões de aplicativo) e <code>idtyp=app</code> — nunca <code>scp</code>.</p>' },
      { from: 'func', to: 'graph', packet: '🎫', label: 'GET /users?$select=…' },
      { from: 'graph', to: 'func', packet: '📦', label: 'lista de usuários', tone: 'good' },
      { from: 'func', to: 'storage', packet: '💾', label: 'grava o relatório', detail: '<p>Permissões de aplicativo valem para o <b>tenant inteiro</b>. Conceda só o necessário e revise com frequência: este é um alvo valioso para atacantes.</p>' },
    ],
  } }],

  // ---------------------------------------------------------------------------
  tokens: [{ at: 2, step: {
    type: 'arch', title: 'Onde cada token vive e quem confia nele',
    intro: '<p>Três tokens, três destinos. Acompanhe o caminho de cada um e quem valida a assinatura.</p>',
    zones: [
      { label: '📱 Dispositivo do usuário', x: 2, y: 8, w: 34, h: 84, tone: 'gray' },
      { label: '☁️ Nuvem', x: 40, y: 8, w: 58, h: 84 },
    ],
    nodes: [
      { id: 'user', icon: '🙋', label: 'Usuário', x: 10, y: 30 },
      { id: 'app', icon: 'browser', label: 'App cliente', sub: 'cache do MSAL', x: 25, y: 60 },
      { id: 'entra', icon: 'entra-id', label: 'Entra ID', sub: 'emite e assina', x: 56, y: 30 },
      { id: 'jwks', icon: 'key-vault', label: 'JWKS', sub: '/discovery/v2.0/keys', x: 86, y: 30 },
      { id: 'api', icon: 'app-service', label: 'API', sub: 'valida o token', x: 70, y: 74 },
    ],
    steps: [
      { from: 'user', to: 'entra', packet: '🔑', label: 'autentica', bend: -0.15 },
      { from: 'entra', to: 'app', packet: '🪪', label: 'id_token (aud = app cliente)', tone: 'good', detail: '<p>O <b>id_token</b> é para o app cliente saber quem logou. Nunca envie o id_token para uma API.</p>' },
      { from: 'entra', to: 'app', packet: '🎫', label: 'access_token (aud = API)', tone: 'good', bend: -0.25, detail: '<p>O <b>access_token</b> é opaco para o cliente: ele só o repassa. Para tokens do Graph, a Microsoft nem garante que o formato seja um JWT legível.</p>' },
      { from: 'entra', to: 'app', packet: '♻️', label: 'refresh_token (só para o Entra ID)', tone: 'warn', bend: 0.25, detail: '<p>O <b>refresh_token</b> é o mais valioso: não é JWT, dura até 90 dias (com janela deslizante) e só o Entra ID o entende. É o que infostealers e AiTM querem.</p>' },
      { from: 'app', to: 'api', packet: '🎫', label: 'Authorization: Bearer …' },
      { from: 'api', to: 'jwks', packet: '🔎', label: 'busca a chave pública (kid)', detail: '<p>A API baixa as chaves de assinatura (com cache) e localiza a que tem o <code>kid</code> do cabeçalho do token.</p>' },
      { from: 'api', to: 'api', packet: '✅', label: 'assinatura · iss · aud · exp · scp', tone: 'good', detail: '<p>Se qualquer verificação falhar: <b>401</b>. Se o token é válido mas falta permissão: <b>403</b>. Você vai provocar os dois no inspetor de JWT.</p>' },
      { from: 'app', to: 'entra', packet: '♻️', label: 'token expirou → refresh', tone: 'warn', bend: 0.2, detail: '<p>Após ~60–90 minutos o access token expira e o MSAL usa o refresh token silenciosamente. Se o Acesso Condicional mudou, o refresh pode exigir login de novo.</p>' },
    ],
  } }],

  // ---------------------------------------------------------------------------
  mfa: [{ at: 1, step: {
    type: 'arch', title: 'Arquitetura do MFA: política, métodos e risco',
    intro: '<p>O que acontece entre digitar a senha e receber o token? Quem decide qual método pedir — e por que a passkey não pode ser repassada por um site falso.</p>',
    zones: [
      { label: '👤 Usuário', x: 2, y: 8, w: 26, h: 84, tone: 'gray' },
      { label: '🪪 Microsoft Entra ID', x: 32, y: 8, w: 66, h: 84 },
    ],
    nodes: [
      { id: 'browser', icon: 'browser', label: 'Navegador', sub: 'login.microsoftonline.com', x: 15, y: 26 },
      { id: 'phone', icon: 'mobile', label: 'Authenticator', sub: 'push / passkey', x: 8, y: 70 },
      { id: 'key', icon: '🔐', label: 'Chave FIDO2', sub: 'YubiKey', x: 22, y: 70 },
      { id: 'entra', icon: 'entra-id', label: 'Serviço de autenticação', x: 46, y: 50 },
      { id: 'policy', icon: 'mfa', label: 'Política de métodos', sub: 'Authentication methods', x: 66, y: 24 },
      { id: 'idp', icon: 'id-protection', label: 'ID Protection', sub: 'risco do login', x: 86, y: 24 },
      { id: 'ca', icon: 'conditional-access', label: 'Acesso Condicional', sub: 'authentication strength', x: 76, y: 74 },
    ],
    steps: [
      { from: 'browser', to: 'entra', packet: '🔑', label: 'usuário + senha', detail: '<p>Primeiro fator verificado. A senha sozinha nunca deveria bastar.</p>' },
      { from: 'entra', to: 'idp', packet: '🧮', label: 'avalia risco (IP, padrão, vazamento)', bend: -0.15, detail: '<p>O Identity Protection calcula o risco do login e do usuário em tempo real.</p>' },
      { from: 'entra', to: 'ca', packet: '⚖️', label: 'qual força de MFA é exigida?', detail: '<p>Uma política de CA pode exigir uma <b>authentication strength</b> específica, como "MFA resistente a phishing" para administradores.</p>' },
      { from: 'entra', to: 'policy', packet: '📋', label: 'quais métodos o usuário pode usar?', detail: '<p>A política de métodos define o que está habilitado para cada grupo: Authenticator, FIDO2, TAP, SMS… Desabilite SMS e voz sempre que puder.</p>' },
      { from: 'entra', to: 'phone', packet: '🔢', label: 'push com number matching', tone: 'warn', detail: '<p>O usuário precisa digitar no celular o número exibido na tela. Isso derrota o bombardeio de push, mas <b>não</b> derrota um proxy AiTM.</p>' },
      { from: 'browser', to: 'key', packet: '🧩', label: 'desafio WebAuthn + origem', detail: '<p>Com passkey, o navegador entrega à chave o desafio <b>e a origem</b> (<code>login.microsoft.com</code>). A chave só assina para o domínio em que foi registrada.</p>' },
      { from: 'key', to: 'entra', packet: '✍️', label: 'assinatura vinculada à origem', tone: 'good', detail: '<p>Um site falso tem outra origem: a chave simplesmente não responde. Por isso FIDO2/passkey é <b>resistente a phishing</b>.</p>' },
      { from: 'entra', to: 'browser', packet: '🎫', label: 'tokens com amr=["pwd","mfa"]', tone: 'good', detail: '<p>A claim <code>amr</code> registra como o usuário autenticou. APIs e o CA podem exigir que ela contenha MFA.</p>' },
    ],
  } }],

  // ---------------------------------------------------------------------------
  'acesso-condicional': [{ at: 1, step: {
    type: 'arch', title: 'O motor de Acesso Condicional e seus sinais',
    intro: '<p>O Acesso Condicional é o <b>motor de políticas Zero Trust</b> do Entra ID. Ele junta sinais de várias fontes e decide: permitir, exigir algo a mais ou bloquear.</p>',
    zones: [
      { label: '📡 Sinais', x: 2, y: 8, w: 30, h: 84, tone: 'gray' },
      { label: '🪪 Entra ID', x: 36, y: 8, w: 28, h: 84 },
      { label: '🎯 Recursos', x: 68, y: 8, w: 30, h: 84, tone: 'good' },
    ],
    nodes: [
      { id: 'user', icon: 'users', label: 'Usuário + grupo', sub: 'admin? convidado?', x: 10, y: 24 },
      { id: 'device', icon: 'intune', label: 'Intune', sub: 'dispositivo conforme', x: 24, y: 24 },
      { id: 'loc', icon: 'global-secure-access', label: 'Local / rede', sub: 'named locations', x: 10, y: 74 },
      { id: 'risk', icon: 'risky-signins', label: 'Risco', sub: 'ID Protection', x: 24, y: 74 },
      { id: 'ca', icon: 'conditional-access', label: 'Acesso Condicional', sub: 'avalia TODAS as políticas', x: 50, y: 50 },
      { id: 'exo', icon: '📧', label: 'Exchange Online', sub: 'CAE habilitado', x: 83, y: 26 },
      { id: 'azure', icon: 'subscription', label: 'Portal Azure', sub: 'Azure management', x: 83, y: 74 },
    ],
    steps: [
      { from: 'user', to: 'ca', packet: '👤', label: 'quem: Ana, grupo Vendas' },
      { from: 'device', to: 'ca', packet: '💻', label: 'dispositivo: conforme ✅' },
      { from: 'loc', to: 'ca', packet: '📍', label: 'local: fora do Brasil ⚠️', tone: 'warn' },
      { from: 'risk', to: 'ca', packet: '🧮', label: 'risco de entrada: médio', tone: 'warn' },
      { from: 'ca', to: 'ca', packet: '⚖️', label: 'todas as políticas aplicáveis somadas', detail: '<p>Todas as políticas que se aplicam são combinadas: um <b>bloqueio</b> vence tudo; os controles de concessão se acumulam (MFA <b>e</b> dispositivo conforme).</p>' },
      { from: 'ca', to: 'exo', packet: '🎫', label: 'concede, após MFA', tone: 'good', detail: '<p>Com o MFA satisfeito, o token é emitido. Políticas de <b>sessão</b> (frequência de login, app enforced restrictions) acompanham o token.</p>' },
      { from: 'ca', to: 'azure', packet: '⛔', label: 'bloqueia: admin fora do país', tone: 'bad', detail: '<p>Uma política específica para <i>Azure management</i> bloqueia logins de fora do país. Veja também o controle de horário de logon do artigo do palestrante.</p>' },
      { from: 'loc', to: 'exo', packet: '📡', label: 'CAE: IP mudou → revoga a sessão', tone: 'bad', bend: 0.18, detail: '<p>Com <b>Continuous Access Evaluation</b>, o Exchange recebe eventos críticos (usuário desabilitado, senha trocada, IP fora da rede) e rejeita o token em minutos, sem esperar ele expirar.</p>' },
    ],
  } }],

  // ---------------------------------------------------------------------------
  'break-glass': [
    { at: 1, step: {
      type: 'arch', title: 'Arquitetura de referência: contas break-glass',
      intro: '<p>Esta é a arquitetura implementada no repositório <a href="https://github.com/ErickMedeiros/entra-break-glass-accounts" target="_blank" rel="noopener">entra-break-glass-accounts</a>. Acompanhe a <b>ordem</b> de montagem — ela importa: a proteção com RMAU vem por último.</p>',
      zones: [
        { label: '🪪 Tenant — contoso.onmicrosoft.com', x: 2, y: 8, w: 70, h: 84 },
        { label: '🏦 Mundo físico — dual control', x: 76, y: 8, w: 22, h: 84, tone: 'gray' },
      ],
      nodes: [
        { id: 'eaa1', icon: 'users', label: 'eaa-01', sub: 'cloud-only', x: 10, y: 28 },
        { id: 'eaa2', icon: 'users', label: 'eaa-02', sub: 'cloud-only', x: 10, y: 72 },
        { id: 'ga', icon: 'roles', label: 'Global Administrator', sub: 'ativa · permanente', x: 30, y: 50 },
        { id: 'grp', icon: 'groups', label: 'CA-Exclude-EmergencyAccess', sub: 'role-assignable', x: 32, y: 20 },
        { id: 'ca', icon: 'conditional-access', label: 'Políticas de CA', sub: 'todas excluem o grupo', x: 56, y: 20 },
        { id: 'pk', icon: 'mfa', label: 'Passkey profile', sub: 'AAGUID + attestation', x: 56, y: 50 },
        { id: 'rmau', icon: 'admin-units', label: 'RMAU-EmergencyAccess', sub: 'restricted management', x: 44, y: 80 },
        { id: 'safeA', icon: '🗄️', label: 'Cofre A', sub: 'chave 1 de cada conta', x: 87, y: 30 },
        { id: 'safeB', icon: '🗄️', label: 'Cofre B', sub: 'chave 2 (outro prédio)', x: 87, y: 72 },
      ],
      steps: [
        { from: 'eaa1', to: 'eaa2', packet: '🆕', label: 'duas contas cloud-only', bend: 0.3, detail: '<p>Duas contas no domínio <code>*.onmicrosoft.com</code>: não dependem de federação, AD local, sync nem DNS customizado. Nome neutro (<code>eaa-01</code>, <code>eaa-02</code>), sem licença, sem caixa postal.</p>' },
        { from: 'eaa1', to: 'ga', packet: '👑', label: 'Global Admin permanente', detail: '<p>Atribuição <b>ativa e permanente</b> — nada de PIM aqui. Se o PIM for o problema (aprovadores indisponíveis), a conta de emergência precisa funcionar mesmo assim.</p>', highlight: ['eaa2'] },
        { from: 'eaa1', to: 'grp', packet: '➕', label: 'membros do grupo de exclusão', detail: '<p>Um grupo <b>role-assignable</b> (só Privileged Role Administrators podem alterá-lo) que entra como <i>exclusão</i> em todas as políticas de CA.</p>' },
        { from: 'grp', to: 'ca', packet: '🚫', label: 'excluído de todas as políticas', tone: 'warn', detail: '<p>Um erro em CA (ex.: bloquear "todos os usuários") não tranca a conta de emergência. Exceção: crie <b>uma</b> política que exija passkey para o próprio grupo.</p>', defense: 'Atenção: o MFA obrigatório da Microsoft para portais de administração <b>ignora</b> exclusões de CA — a conta precisa ter um método forte registrado.' },
        { from: 'pk', to: 'eaa1', packet: '🔐', label: 'FIDO2 obrigatório (AAGUID permitido)', tone: 'good', detail: '<p>Um <b>passkey profile</b> restringe as contas a chaves FIDO2 com <i>attestation</i> e AAGUIDs aprovados (device-bound). O registro inicial usa um <b>Temporary Access Pass</b> — a política de TAP vem desabilitada por padrão.</p>', highlight: ['eaa2'] },
        { from: 'eaa1', to: 'safeA', packet: '🔑', label: '2 chaves por conta, em 2 cofres', detail: '<p>Quatro chaves no total. Cofres à prova de fogo em locais diferentes, abertura com <b>dupla custódia</b> e registro em livro.</p>', highlight: ['safeB', 'eaa2'] },
        { from: 'rmau', to: 'eaa1', packet: '🛡️', label: 'RMAU protege as contas (por último!)', tone: 'good', bend: -0.2, detail: '<p>A <b>restricted management administrative unit</b> impede que até um Global Admin altere as contas. Só funções com escopo na AU (ex.: Privileged Authentication Administrator, elegível no PIM) podem mexer. Por isso ela vem por último: depois dela, nem o script consegue alterar as contas sem esse escopo.</p>', highlight: ['eaa2'] },
      ],
      outro: '✅ Resultado: duas contas independentes de federação, de CA e de MFA por telefone, protegidas contra alteração e guardadas fisicamente sob dupla custódia.',
    } },
    { at: 3, step: {
      type: 'text', title: 'Implementação de referência e lições aprendidas',
      html: `
        <p>O repositório <a href="https://github.com/ErickMedeiros/entra-break-glass-accounts" target="_blank" rel="noopener">ErickMedeiros/entra-break-glass-accounts</a> automatiza a configuração com PowerShell + Microsoft Graph e traz consultas KQL, runbook, checklist e troubleshooting.</p>
        <table class="table"><thead><tr><th>Etapa</th><th>O que é feito</th></tr></thead><tbody>
          <tr><td>1. Contas</td><td>Cria <code>eaa-01</code> e <code>eaa-02</code> cloud-only, sem licença, senha longa aleatória</td></tr>
          <tr><td>2. Função</td><td>Global Administrator <b>ativa e permanente</b> (fora do PIM)</td></tr>
          <tr><td>3. Grupo</td><td><code>CA-Exclude-EmergencyAccess</code> role-assignable, excluído de todas as políticas de CA</td></tr>
          <tr><td>4. Métodos</td><td>Passkey profile com attestation e AAGUIDs permitidos; TAP para o primeiro registro</td></tr>
          <tr><td>5. Chaves</td><td>2 chaves FIDO2 por conta, guardadas em 2 cofres distintos</td></tr>
          <tr><td>6. Alertas</td><td>Regras Sev 0 no Azure Monitor (entrada, métodos, grupo, CA e funções)</td></tr>
          <tr><td>7. Proteção</td><td>RMAU <code>RMAU-EmergencyAccess</code> — <b>sempre por último</b></td></tr>
        </tbody></table>
        <h3>💡 Lições aprendidas na prática</h3>
        <ul>
          <li><b>MFA obrigatório da Microsoft não respeita exclusões de CA.</b> Portais de administração exigem MFA para todos — a conta de emergência precisa ter passkey registrada.</li>
          <li><b>Método diferente do dia a dia.</b> Se os admins usam Authenticator, a break-glass usa FIDO2. Uma falha no serviço de push não pode atingir as duas.</li>
          <li><b>A política de TAP vem desabilitada.</b> Habilite-a só para o grupo de emergência, durante o registro, e desabilite em seguida.</li>
          <li><b>RMAU bloqueia até o Global Admin.</b> Planeje quem terá a função com escopo na AU (elegível no PIM) antes de ativá-la.</li>
          <li><b>Erro 400 "conflicting object"</b> ao recriar: o objeto anterior ainda está na lixeira — restaure ou remova permanentemente.</li>
          <li><b>Teste trimestral</b> com o runbook: abrir o cofre, entrar, verificar o alerta, guardar a chave e registrar a evidência.</li>
        </ul>
        <table class="table"><thead><tr><th>Método</th><th>Para break-glass?</th></tr></thead><tbody>
          <tr><td>Só senha</td><td>❌ Não — o MFA obrigatório vai bloquear</td></tr>
          <tr><td>Authenticator / SMS</td><td>⚠️ Evite — depende de telefone e de rede, e de uma pessoa</td></tr>
          <tr><td>Chave FIDO2 (passkey device-bound)</td><td>✅ Recomendado</td></tr>
          <tr><td>Certificado (CBA)</td><td>✅ Válido com PKI madura</td></tr>
        </tbody></table>` } },
    { at: 4, step: {
      type: 'arch', title: 'Monitoramento: do login ao alerta Sev 0',
      intro: '<p>Toda entrada de uma conta break-glass é um incidente até prova em contrário. Arquitetura do artigo <a href="https://erickbmedeiros.com.br/2026/10/24/alertas-para-contas-break-glass-no-microsoft-entra-id-com-azure-monitor/" target="_blank" rel="noopener">Alertas para contas break-glass com Azure Monitor</a>.</p>',
      zones: [
        { label: '🪪 Microsoft Entra ID', x: 2, y: 8, w: 30, h: 84 },
        { label: '📈 Azure Monitor', x: 36, y: 8, w: 38, h: 84 },
        { label: '🚨 Resposta', x: 78, y: 8, w: 20, h: 84, tone: 'bad' },
      ],
      nodes: [
        { id: 'eaa', icon: 'users', label: 'eaa-01', sub: 'conta de emergência', x: 10, y: 28 },
        { id: 'entra', icon: 'entra-id', label: 'Entra ID', sub: 'Sign-in + Audit logs', x: 22, y: 64 },
        { id: 'diag', icon: '⚙️', label: 'Diagnostic settings', sub: 'exporta os logs', x: 44, y: 76 },
        { id: 'law', icon: 'log-analytics', label: 'Log Analytics', sub: 'SigninLogs · AuditLogs', x: 54, y: 34 },
        { id: 'rule', icon: 'alerts', label: 'Alert rule (KQL)', sub: 'Sev 0 · a cada 5 min', x: 66, y: 76 },
        { id: 'ag', icon: 'monitor', label: 'Action group', sub: 'SMS · e-mail · voz', x: 88, y: 26 },
        { id: 'soc', icon: 'sentinel', label: 'SOC / Sentinel', sub: 'incidente', x: 88, y: 74 },
      ],
      steps: [
        { from: 'eaa', to: 'entra', packet: '🔑', label: 'alguém entrou com eaa-01', tone: 'warn', detail: '<p>Pode ser o teste trimestral, um incidente real… ou um atacante. Não importa: <b>todo uso alerta</b>.</p>' },
        { from: 'entra', to: 'diag', packet: '📝', label: 'evento de sign-in', detail: '<p>As configurações de diagnóstico exportam <code>SigninLogs</code>, <code>AADNonInteractiveUserSignInLogs</code> e <code>AuditLogs</code>.</p>' },
        { from: 'diag', to: 'law', packet: '📥', label: 'ingestão no workspace' },
        { from: 'rule', to: 'law', packet: '🔎', label: 'consulta KQL', detail: '<p>A regra roda a cada 5 minutos e dispara com qualquer resultado (> 0). Use o <b>ObjectId</b>, que não muda se alguém renomear a conta.</p>', code: 'union SigninLogs, AADNonInteractiveUserSignInLogs\n| where UserId in ("<objectId-eaa-01>", "<objectId-eaa-02>")\n| project TimeGenerated, UserPrincipalName, ResultType,\n          IPAddress, Location, AppDisplayName, ConditionalAccessStatus' },
        { from: 'law', to: 'rule', packet: '⚠️', label: '1 resultado → dispara', tone: 'bad' },
        { from: 'rule', to: 'ag', packet: '📣', label: 'alerta Sev 0', tone: 'bad', detail: '<p>O action group avisa várias pessoas por canais diferentes (SMS, voz, e-mail, Teams). Um único canal pode estar fora no dia do incidente.</p>' },
        { from: 'rule', to: 'soc', packet: '🚨', label: 'abre incidente', tone: 'bad', detail: '<p>O SOC confirma: foi um uso autorizado e registrado no runbook? Se não, a conta e as chaves são consideradas comprometidas.</p>' },
        { from: 'entra', to: 'law', packet: '🧾', label: 'AuditLogs: métodos, grupo, CA, funções', tone: 'warn', bend: -0.2, detail: '<p>Crie também alertas para: mudança nos <b>métodos de autenticação</b> das contas, alteração do grupo de exclusão, mudança nas <b>políticas de CA</b> e remoção da função Global Admin. O repositório traz as consultas KQL prontas.</p>' },
      ],
      outro: '✅ Se a conta break-glass for usada sem aviso, o SOC sabe em minutos — não na auditoria do fim do trimestre.',
    } },
  ],

  // ---------------------------------------------------------------------------
  'rbac-pim': [{ at: 3, step: {
    type: 'arch', title: 'PIM for Groups: acesso just-in-time a Entra roles e Azure RBAC',
    intro: '<p>Com <b>PIM for Groups</b>, o administrador é <i>elegível</i> a um grupo que concede, ao mesmo tempo, uma função do Entra e uma função do Azure. Veja o artigo do palestrante sobre o tema.</p>',
    zones: [
      { label: '🪪 Entra ID', x: 2, y: 8, w: 62, h: 84 },
      { label: '🔷 Azure', x: 68, y: 8, w: 30, h: 84 },
    ],
    nodes: [
      { id: 'admin', icon: 'users', label: 'Bruno', sub: 'elegível', x: 10, y: 30 },
      { id: 'pim', icon: 'pim', label: 'PIM', sub: 'justificativa + MFA', x: 30, y: 30 },
      { id: 'approver', icon: '🧑‍⚖️', label: 'Aprovador', sub: 'líder de segurança', x: 30, y: 76 },
      { id: 'group', icon: 'groups', label: 'PIM-Ops-Infra', sub: 'membro por 4h', x: 52, y: 50 },
      { id: 'role', icon: 'roles', label: 'User Administrator', sub: 'Entra role', x: 52, y: 20 },
      { id: 'rg', icon: 'resource-group', label: 'rg-producao', sub: 'Contributor', x: 84, y: 30 },
      { id: 'logs', icon: 'log-analytics', label: 'Audit logs', sub: 'quem, quando, por quê', x: 84, y: 76 },
    ],
    steps: [
      { from: 'admin', to: 'pim', packet: '🙋', label: 'solicita ativação (chamado #4312)', detail: '<p>O Bruno não tem acesso permanente. Ele pede ativação com <b>justificativa</b>, número do chamado e duração.</p>' },
      { from: 'pim', to: 'admin', packet: '🔐', label: 'exige MFA na ativação', tone: 'warn', bend: 0.3 },
      { from: 'pim', to: 'approver', packet: '📨', label: 'pedido de aprovação' },
      { from: 'approver', to: 'pim', packet: '✅', label: 'aprovado', tone: 'good', bend: 0.3 },
      { from: 'pim', to: 'group', packet: '⏳', label: 'membro do grupo por 4h', tone: 'good' },
      { from: 'group', to: 'role', packet: '👑', label: 'herda a função do Entra' },
      { from: 'group', to: 'rg', packet: '🔧', label: 'herda Contributor no RG', detail: '<p>Um único grupo concede a função do Entra <b>e</b> a atribuição de Azure RBAC. Uma ativação, duas camadas.</p>' },
      { from: 'pim', to: 'logs', packet: '🧾', label: 'trilha de auditoria', tone: 'good', detail: '<p>Após 4 horas a associação expira sozinha. O tempo de exposição do privilégio cai de "sempre" para "quando necessário".</p>' },
    ],
  } }],

  // ---------------------------------------------------------------------------
  governanca: [{ at: 2, step: {
    type: 'arch', title: 'Ciclo de vida automatizado: do RH ao bloqueio de convidados',
    intro: '<p>Governança que depende de chamado manual falha. Veja a automação: provisionamento a partir do RH, pacotes de acesso e um runbook que bloqueia convidados sem MFA (projeto do palestrante).</p>',
    zones: [
      { label: '🏢 RH', x: 2, y: 8, w: 18, h: 84, tone: 'gray' },
      { label: '🪪 Entra ID Governance', x: 24, y: 8, w: 44, h: 84 },
      { label: '🔷 Automação no Azure', x: 72, y: 8, w: 26, h: 84 },
    ],
    nodes: [
      { id: 'hr', icon: '🧑‍💼', label: 'Sistema de RH', sub: 'admissão / desligamento', x: 11, y: 50 },
      { id: 'prov', icon: 'id-governance', label: 'Provisionamento', sub: 'inbound', x: 34, y: 26 },
      { id: 'user', icon: 'users', label: 'Usuário', sub: 'atributos do RH', x: 34, y: 74 },
      { id: 'pkg', icon: 'groups', label: 'Grupos dinâmicos', sub: '+ access packages', x: 58, y: 74 },
      { id: 'guest', icon: 'external-id', label: 'Convidados B2B', sub: 'sem MFA?', x: 58, y: 26 },
      { id: 'runbook', icon: 'automation', label: 'Runbook', sub: 'managed identity', x: 85, y: 26 },
      { id: 'mail', icon: '📧', label: 'Relatório', sub: 'Graph sendMail', x: 85, y: 74 },
    ],
    steps: [
      { from: 'hr', to: 'prov', packet: '🆕', label: 'admissão: Carla, Financeiro', detail: '<p><b>Joiner</b>: o RH é a fonte da verdade. O provisionamento cria a conta antes do primeiro dia.</p>' },
      { from: 'prov', to: 'user', packet: '👤', label: 'cria a conta + TAP', tone: 'good', detail: '<p>Um <b>Temporary Access Pass</b> permite registrar a passkey no primeiro dia, sem senha inicial enviada por e-mail.</p>' },
      { from: 'user', to: 'pkg', packet: '🎒', label: 'department=Financeiro → acessos', tone: 'good', detail: '<p>Grupos dinâmicos e políticas de atribuição automática dão os acessos do cargo. <b>Mover</b>: mudou o atributo, mudam os acessos.</p>' },
      { from: 'hr', to: 'user', packet: '🚪', label: 'desligamento → desabilita', tone: 'bad', bend: 0.25, detail: '<p><b>Leaver</b>: desabilitar a conta, revogar sessões (<code>revokeSignInSessions</code>) e remover licenças e grupos.</p>' },
      { from: 'runbook', to: 'guest', packet: '🔎', label: 'lista convidados sem método MFA', detail: '<p>O runbook (Automation + managed identity + Graph) consulta os métodos registrados de cada convidado.</p>', code: 'GET /users?$filter=userType eq \'Guest\'\nGET /reports/authenticationMethods/userRegistrationDetails\n    ?$filter=isMfaRegistered eq false' },
      { from: 'runbook', to: 'guest', packet: '⛔', label: 'accountEnabled = false', tone: 'bad', bend: 0.3 },
      { from: 'runbook', to: 'mail', packet: '📨', label: 'relatório para o time de segurança', tone: 'good', detail: '<p>Governança contínua: o que foge da política é corrigido e reportado sem depender de alguém lembrar. Veja o projeto <i>runbookGuestsSemMfa</i>.</p>' },
    ],
  } }],

  // ---------------------------------------------------------------------------
  'roubo-credenciais': [{ at: 2, step: {
    type: 'arch', attack: true, title: 'Arquitetura de um ataque AiTM (adversary-in-the-middle)',
    intro: '<p>O proxy do atacante fica <b>entre</b> a vítima e o Entra ID verdadeiro. A vítima faz MFA de verdade — e o atacante leva o cookie de sessão.</p>',
    zones: [
      { label: '😇 Vítima', x: 2, y: 8, w: 20, h: 84, tone: 'gray' },
      { label: '☠️ Infraestrutura do atacante', x: 26, y: 8, w: 36, h: 84, tone: 'bad' },
      { label: '☁️ Microsoft (legítimo)', x: 66, y: 8, w: 32, h: 84, tone: 'good' },
    ],
    nodes: [
      { id: 'mail', icon: '📧', label: 'E-mail de phishing', sub: '"Documento compartilhado"', x: 12, y: 24 },
      { id: 'victim', icon: 'browser', label: 'Navegador da Ana', x: 12, y: 70 },
      { id: 'proxy', icon: '🕸️', label: 'Proxy AiTM', sub: 'login-micr0soft.com', x: 38, y: 50, tone: 'bad' },
      { id: 'attacker', icon: '🦹', label: 'Atacante', sub: 'outro país', x: 52, y: 82, tone: 'bad' },
      { id: 'entra', icon: 'entra-id', label: 'Entra ID', sub: 'login real', x: 82, y: 28 },
      { id: 'exo', icon: '📨', label: 'Exchange Online', sub: 'caixa da Ana', x: 82, y: 74 },
    ],
    steps: [
      { from: 'mail', to: 'victim', packet: '🎣', label: 'clica no link', tone: 'bad' },
      { from: 'victim', to: 'proxy', packet: '🔑', label: 'digita usuário + senha', tone: 'bad', loot: '🔑 senha da Ana', detail: '<p>A página é uma <b>cópia ao vivo</b> do login real, servida pelo proxy. O cadeado HTTPS está lá — de outro domínio.</p>' },
      { from: 'proxy', to: 'entra', packet: '🔁', label: 'repassa a senha ao Entra ID real', tone: 'bad' },
      { from: 'entra', to: 'victim', packet: '🔢', label: 'pede MFA (aparece no celular)', tone: 'warn', bend: 0.25, detail: '<p>O Entra ID vê um login legítimo vindo do IP do proxy e pede o MFA normalmente.</p>' },
      { from: 'victim', to: 'proxy', packet: '✅', label: 'aprova o MFA de verdade', tone: 'bad', bend: -0.2 },
      { from: 'entra', to: 'proxy', packet: '🍪', label: 'cookie de sessão ESTSAUTH', tone: 'bad', loot: '🍪 cookie de sessão (MFA já feito)', detail: '<p>O cookie emitido <b>depois do MFA</b> passa pelo proxy. Quem tem o cookie tem a sessão.</p>' },
      { from: 'proxy', to: 'attacker', packet: '🍪', label: 'entrega o cookie', tone: 'bad' },
      { from: 'attacker', to: 'exo', packet: '📬', label: 'abre o e-mail da Ana', tone: 'bad', loot: '📬 caixa postal + regra de encaminhamento', defense: 'Passkey/FIDO2 (a chave não assina para login-micr0soft.com), CA exigindo dispositivo conforme ou token protection, e detecção de sessão anômala no ID Protection.' },
    ],
    outro: '☠️ A senha + MFA foram usados corretamente e mesmo assim a conta caiu. Por isso só métodos <b>resistentes a phishing</b> fecham essa porta.',
  } }],

  // ---------------------------------------------------------------------------
  ataques: [{ at: 7, step: {
    type: 'arch', attack: true, title: 'Consent phishing: do clique ao acesso persistente (e à detecção)',
    intro: '<p>Sem roubar senha nenhuma: o atacante convence o usuário a <b>conceder permissões</b> a um app malicioso. O acesso sobrevive à troca de senha e ao MFA.</p>',
    zones: [
      { label: '☠️ Atacante', x: 2, y: 8, w: 22, h: 84, tone: 'bad' },
      { label: '🪪 Tenant da vítima', x: 28, y: 8, w: 44, h: 84 },
      { label: '🛡️ Defesa', x: 76, y: 8, w: 22, h: 84, tone: 'good' },
    ],
    nodes: [
      { id: 'attacker', icon: '🦹', label: 'Atacante', x: 13, y: 26, tone: 'bad' },
      { id: 'evilapp', icon: 'app-registrations', label: '"PDF Converter Pro"', sub: 'multi-tenant', x: 13, y: 72, tone: 'bad' },
      { id: 'user', icon: 'users', label: 'Ana', x: 38, y: 26 },
      { id: 'entra', icon: 'entra-id', label: 'Entra ID', sub: 'tela de consentimento', x: 56, y: 26 },
      { id: 'sp', icon: 'enterprise-apps', label: 'Service principal', sub: 'criado no tenant', x: 56, y: 72 },
      { id: 'graph', icon: '📊', label: 'Graph', sub: 'Mail.Read · Files.Read', x: 38, y: 72 },
      { id: 'sentinel', icon: 'sentinel', label: 'Sentinel', sub: '"Consent to application"', x: 87, y: 30 },
      { id: 'policy', icon: 'policy', label: 'Política de consentimento', sub: 'só editores verificados', x: 87, y: 74 },
    ],
    steps: [
      { from: 'attacker', to: 'user', packet: '🎣', label: 'link de login real da Microsoft', tone: 'bad', detail: '<p>O link aponta para <code>login.microsoftonline.com</code> de verdade — com o <code>client_id</code> do app do atacante. Nenhum treinamento de "confira o domínio" pega isso.</p>' },
      { from: 'user', to: 'entra', packet: '🖱️', label: '"Aceitar" na tela de permissões', tone: 'bad' },
      { from: 'entra', to: 'sp', packet: '🧬', label: 'service principal + grant criados', tone: 'bad', loot: '🧾 consentimento permanente (offline_access)' },
      { from: 'entra', to: 'evilapp', packet: '🎫', label: 'tokens + refresh token', tone: 'bad', loot: '♻️ refresh token do app', detail: '<p>O token pertence ao <b>app</b>, não à sessão da Ana. Trocar a senha dela não revoga o consentimento.</p>' },
      { from: 'evilapp', to: 'graph', packet: '📬', label: 'GET /me/messages, /me/drive', tone: 'bad', loot: '📬 e-mails e arquivos da Ana' },
      { from: 'entra', to: 'sentinel', packet: '🧾', label: 'AuditLogs: Consent to application', tone: 'good', detail: '<p>O evento <i>Consent to application</i> com permissões sensíveis e um app de editor não verificado é um sinal forte.</p>', code: 'AuditLogs\n| where OperationName == "Consent to application"\n| extend App = tostring(TargetResources[0].displayName)\n| project TimeGenerated, InitiatedBy, App, Result' },
      { from: 'sentinel', to: 'sp', packet: '🧹', label: 'resposta: remover grant e desabilitar SP', tone: 'good', bend: -0.15, detail: '<p>Revogue as permissões (<code>oauth2PermissionGrants</code>), desabilite o service principal e investigue o que foi lido.</p>' },
      { from: 'policy', to: 'entra', packet: '🛡️', label: 'prevenção: admin consent workflow', tone: 'good', bend: 0.2, defense: 'Permita consentimento de usuários só para editores verificados e permissões de baixo risco; o resto passa pelo <b>admin consent workflow</b>.' },
    ],
    outro: '☠️ Sem senha, sem MFA, sem malware. A defesa aqui é <b>governança de consentimento</b> + monitoramento dos AuditLogs.',
  } }],
};

// Insere os passos nos módulos (do maior índice para o menor, para não deslocar os demais).
for (const m of window.MODULES) {
  const add = (ARCHITECTURES[m.id] || []).slice().sort((a, b) => b.at - a.at);
  for (const { at, step } of add) m.steps.splice(at, 0, step);
}
window.ARCHITECTURES = ARCHITECTURES;
