// Diretório simulado do tenant de laboratório.
// Edite este arquivo para adaptar usuários, grupos e apps à sua turma.

const TENANT = {
  id: 'c0a7e5b1-1ab0-4f00-9e1d-1ab000000001',
  domain: 'contoso-lab.local',
  displayName: 'Contoso Lab',
  labPassword: process.env.LAB_PASSWORD || 'Lab@2026',
  labOtp: process.env.LAB_OTP || '123456',
};

// App ID "bem conhecido" da Microsoft Graph — o mesmo usado no Entra ID real
const GRAPH_APP_ID = '00000003-0000-0000-c000-000000000000';

// IDs de template das funções (roles) — iguais aos do Entra ID real (claim "wids")
const ROLE_TEMPLATES = {
  'Global Administrator': '62e90394-69f5-4237-9190-012177145e10',
  'Privileged Role Administrator': 'e8611ab8-c189-46e8-94e1-60213ab1f814',
  'Helpdesk Administrator': '729827e3-9c14-49f7-bb1b-9608f156bbb8',
  'Security Reader': '5d6b6bb7-de71-4623-b4af-96380a352509',
};

const GROUPS = {
  Vendas: 'a1000000-0000-0000-0000-000000000001',
  TI: 'a1000000-0000-0000-0000-000000000002',
  Admins: 'a1000000-0000-0000-0000-000000000003',
};

const u = (o) => ({ roles: [], groups: [], mfa: false, canSignIn: true, disabled: false, type: 'Member', ...o, groupIds: (o.groups || []).map((g) => GROUPS[g]) });

const USERS = [
  u({ upn: 'ana.souza@contoso-lab.local', name: 'Ana Souza', oid: 'b2000000-0000-0000-0000-00000000a001', groups: ['Vendas'], jobTitle: 'Executiva de Contas', department: 'Vendas', note: 'Usuária comum, sem MFA cadastrado' }),
  u({ upn: 'bruno.lima@contoso-lab.local', name: 'Bruno Lima', oid: 'b2000000-0000-0000-0000-00000000a002', groups: ['TI'], roles: ['Helpdesk Administrator'], mfa: true, jobTitle: 'Analista de Suporte', department: 'TI', note: 'Helpdesk Admin, com MFA' }),
  u({ upn: 'carla.admin@contoso-lab.local', name: 'Carla Mendes (Admin)', oid: 'b2000000-0000-0000-0000-00000000a003', groups: ['TI', 'Admins'], roles: ['Global Administrator'], mfa: true, jobTitle: 'Arquiteta de Identidade', department: 'TI', note: 'Global Admin, com MFA — pode dar consentimento de admin' }),
  u({ upn: 'diego.ex@contoso-lab.local', name: 'Diego Ramos (desligado)', oid: 'b2000000-0000-0000-0000-00000000a004', groups: ['Vendas'], disabled: true, jobTitle: 'Ex-vendedor', department: 'Vendas', note: 'Conta DESABILITADA (leaver)' }),
  u({ upn: 'emergencia@contoso-lab.local', name: 'Conta de Emergência', oid: 'b2000000-0000-0000-0000-00000000a005', roles: ['Global Administrator'], canSignIn: false, jobTitle: 'Break-glass', department: 'TI', note: 'Break-glass (não usada nos fluxos)' }),
  u({ upn: 'joao_parceiro.com#EXT#@contoso-lab.local', name: 'João (Parceiro)', oid: 'b2000000-0000-0000-0000-00000000a006', type: 'Guest', canSignIn: false, jobTitle: 'Consultor externo', department: 'Externo', note: 'Convidado B2B' }),
];

const APPS = [
  {
    name: 'Portal Vendas (SPA)', clientId: '11111111-1111-4111-8111-111111111111', spObjectId: 'c3000000-0000-0000-0000-00000000c001',
    kind: 'spa', redirectPath: '/lab/callback', flows: ['authorization_code', 'refresh_token'],
    delegated: ['openid', 'profile', 'email', 'offline_access', 'User.Read', 'User.Read.All'], appRolesGranted: [],
  },
  {
    name: 'Daemon Relatórios', clientId: '22222222-2222-4222-8222-222222222222', spObjectId: 'c3000000-0000-0000-0000-00000000c002',
    kind: 'confidential', secret: 'Lab~Daemon.Secret-2026', flows: ['client_credentials'], delegated: [], appRolesGranted: ['User.Read.All'],
  },
  {
    name: 'Daemon Sem Permissão', clientId: '33333333-3333-4333-8333-333333333333', spObjectId: 'c3000000-0000-0000-0000-00000000c003',
    kind: 'confidential', secret: 'Lab~NoPerm.Secret-2026', flows: ['client_credentials'], delegated: [], appRolesGranted: [],
  },
  {
    name: 'CLI Lab (cliente público)', clientId: '44444444-4444-4444-8444-444444444444', spObjectId: 'c3000000-0000-0000-0000-00000000c004',
    kind: 'public', flows: ['device_code', 'refresh_token'], delegated: ['openid', 'profile', 'offline_access', 'User.Read'], appRolesGranted: [],
  },
];

module.exports = { TENANT, USERS, APPS, GROUPS, GRAPH_APP_ID, ROLE_TEMPLATES };
