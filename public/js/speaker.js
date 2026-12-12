/* Dados do palestrante — edite para personalizar a apresentação. */
'use strict';

const SPEAKER = {
  name: 'Erick Medeiros',
  headline: 'Microsoft MVP em Azure · Azure Solutions Architect · Technical Account Manager',
  location: 'Pernambuco, Brasil',
  photo: '/img/speaker/erick-medeiros.jpg',
  mvpBadge: '/img/speaker/mvp-badge.png',
  // Logos de marca (ex.: kit oficial do evento). Coloque os arquivos em public/img/brand/.
  // Enquanto o arquivo não existir, o espaço fica escondido. Use só com autorização da Microsoft.
  brandLogos: [
    { src: '/img/brand/microsoft.svg', alt: 'Microsoft' },
    { src: '/img/brand/azure.svg', alt: 'Microsoft Azure' },
  ],
  trademarkNote: 'Microsoft, Azure, Microsoft Entra e os respectivos logotipos são marcas comerciais do grupo de empresas Microsoft. Projeto educacional independente.',
  bio: [
    'Arquiteto Azure com foco em <b>identidade, segurança e redes</b>, atuando como Technical Account Manager e analista de infraestrutura sênior.',
    'Escreve no blog técnico <b>erickbmedeiros.com.br</b> com o propósito de descomplicar temas complexos do Azure com tutoriais passo a passo e boas práticas para ambientes corporativos.',
    'Compartilha no GitHub scripts e laboratórios de Entra ID: contas break-glass, bloqueio de convidados sem MFA, Acesso Condicional por horário, limpeza de app registrations e muito mais.',
  ],
  tags: ['Microsoft Entra ID', 'Azure Security', 'Zero Trust', 'Azure Networking', 'DevOps', 'FinOps'],
  links: [
    { label: 'Blog técnico', icon: '📝', url: 'https://erickbmedeiros.com.br' },
    { label: 'GitHub', icon: '🐙', url: 'https://github.com/ErickMedeiros' },
    { label: 'LinkedIn', icon: '💼', url: 'https://www.linkedin.com/in/erickbmedeiros/' },
  ],
  // Artigos e repositórios do palestrante. "modules" liga o conteúdo aos módulos da aula.
  articles: [
    { title: 'Contas break-glass no Microsoft Entra ID: boas práticas de configuração', url: 'https://erickbmedeiros.com.br/2026/11/15/contas-break-glass-no-microsoft-entra-id-boas-praticas-de-configuracao/', kind: 'Artigo', modules: ['break-glass'] },
    { title: 'Alertas para contas break-glass no Microsoft Entra ID com Azure Monitor', url: 'https://erickbmedeiros.com.br/2026/10/24/alertas-para-contas-break-glass-no-microsoft-entra-id-com-azure-monitor/', kind: 'Artigo', modules: ['break-glass'] },
    { title: 'entra-break-glass-accounts — scripts, KQL, runbook e checklist', url: 'https://github.com/ErickMedeiros/entra-break-glass-accounts', kind: 'Repositório', modules: ['break-glass'] },
    { title: 'PIM for Groups no Microsoft Entra ID: acesso just-in-time para Entra roles e Azure RBAC', url: 'https://erickbmedeiros.com.br/2026/10/16/pim-for-groups-no-microsoft-entra-id-acesso-just-in-time-para-entra-roles-e-azure-rbac/', kind: 'Artigo', modules: ['rbac-pim'] },
    { title: 'Controle de horário de logon via Acesso Condicional', url: 'https://erickbmedeiros.com.br/2026/08/21/controle-de-horario-de-logon-via-condicional-access-entra-id/', kind: 'Artigo', modules: ['acesso-condicional'] },
    { title: 'ac-json-controledehorario — modelo JSON de política de CA com controle de horário', url: 'https://github.com/ErickMedeiros/ac-json-controledehorario', kind: 'Repositório', modules: ['acesso-condicional'] },
    { title: 'Bloqueio automático de convidados sem MFA no Microsoft Entra ID', url: 'https://erickbmedeiros.com.br/2026/08/11/bloqueio-automatico-de-convidados-sem-mfa-no-microsoft-entra-id/', kind: 'Artigo', modules: ['governanca', 'mfa'] },
    { title: 'runbookGuestsSemMfa — bloqueia convidados sem MFA e envia relatório via Graph', url: 'https://github.com/ErickMedeiros/runbookGuestsSemMfa', kind: 'Repositório', modules: ['governanca'] },
    { title: 'Detecção de app registrations sem utilidade no Microsoft Entra ID', url: 'https://erickbmedeiros.com.br/2026/06/24/deteccao-de-aplicativos-app-registration-sem-utilidade-no-microsoft-entra-id/', kind: 'Artigo', modules: ['objetos', 'ataques'] },
    { title: 'entra-apps-inativos — runbook que identifica app registrations inativos', url: 'https://github.com/ErickMedeiros/entra-apps-inativos', kind: 'Repositório', modules: ['objetos'] },
    { title: 'Microsoft Entra Domain Services', url: 'https://erickbmedeiros.com.br/2026/09/09/microsoft-entra-domain-services/', kind: 'Artigo', modules: ['fundamentos'] },
    { title: 'extractReportMfaUsers — relatório de MFA dos usuários via Microsoft Graph', url: 'https://github.com/ErickMedeiros/extractReportMfaUsers', kind: 'Repositório', modules: ['mfa'] },
  ],
};
window.SPEAKER = SPEAKER;
