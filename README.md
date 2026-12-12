# 🔐 Identidade em Ação — Microsoft Entra ID por dentro

> Arquiteturas Azure animadas, fluxos de autenticação, tokens, ataques reais e contas break-glass — tudo em uma imagem Docker, pronto para aula ou palestra.

Laboratório **autocontido** para ensinar Identity & Access Management com **Microsoft Entra ID**.
Um `docker run`, abre o navegador, e o aluno (ou a plateia) percorre módulos com **arquiteturas Azure animadas**,
**fluxos de autenticação animados**, **ataques demonstrados ao vivo**, **laboratórios práticos** contra um provedor
de identidade simulado. Tem **modo apresentação** para palestras. Sem pontuação nem placar: só conteúdo.

Criado por **Erick Medeiros** — Microsoft MVP em Azure · [blog](https://erickbmedeiros.com.br) ·
[GitHub](https://github.com/ErickMedeiros) · [LinkedIn](https://www.linkedin.com/in/erickbmedeiros/)

> Inspirado em `docker/getting-started`, OWASP WebGoat, OWASP Juice Shop e Semperis EntraGoat.
> Veja a análise em [docs/PESQUISA.md](docs/PESQUISA.md).

## ▶️ Como rodar

Imagem pronta no GitHub Container Registry (Intel/AMD e Apple Silicon):

```bash
docker run --rm -p 8080:8080 ghcr.io/erickmedeiros/projeto-docker-iam:latest
# abra http://localhost:8080
```

Ou a partir do código:

```bash
git clone https://github.com/ErickMedeiros/projeto-docker-iam.git
cd projeto-docker-iam
docker compose up --build
```

Sem Docker (Node.js 18+): `npm start`. Não há dependências npm.

### Publicar uma nova versão da imagem

```bash
echo $(gh auth token) | docker login ghcr.io -u ErickMedeiros --password-stdin
docker buildx build --platform linux/amd64,linux/arm64 \
  --annotation "index:org.opencontainers.image.source=https://github.com/ErickMedeiros/projeto-docker-iam" \
  -t ghcr.io/erickmedeiros/projeto-docker-iam:latest \
  -t ghcr.io/erickmedeiros/projeto-docker-iam:1.3.0 --push .
```

> A anotação `index:...source` liga o pacote ao repositório (em imagens multi-arquitetura o GHCR lê o índice, não a imagem).

> ⚠️ Use a porta **8080** no host. Os redirect URIs são validados com o host/porta que o navegador usa
> (`http://localhost:8080/lab/callback`). Se mudar (ex.: `-p 9000:8080`), tudo continua funcionando,
> pois o redirect é calculado a partir do host da requisição.

## 📚 Conteúdo (13 módulos · 88 passos · 14 arquiteturas animadas · 29 fluxos animados · ~5h)

Todo módulo tem uma **arquitetura Azure animada** com os **ícones oficiais** da Microsoft: o token 🎫, o cookie 🍪,
a senha 🔑 e os alertas 🚨 viajam entre os componentes (Entra ID, Key Vault, APIM, Log Analytics, Sentinel…) passo
a passo, com legenda numerada e explicação de cada chamada. Além disso, há **fluxos animados** (diagramas de sequência). Nos fluxos de ataque as setas ficam
vermelhas e um painel **"O atacante já tem"** vai se enchendo; os fluxos de defesa aparecem em verde.

| # | Módulo | Destaques |
|---|---|---|
| 0 | Boas-vindas | fluxo "seu primeiro login neste lab" |
| 1 | Fundamentos de IAM | fluxo de **SSO** (sessão/PRT), AuthN x AuthZ, Entra x AD DS |
| 2 | Identidades e objetos | fluxos de **managed identity** e **consentimento criando service principal** |
| 3 | OAuth 2.0 e OIDC | 4 fluxos: Auth Code + PKCE, Client Credentials, Device Code, **On-Behalf-Of** |
| 4 | Laboratório: fluxos na prática | fluxos reais contra o IdP simulado, fluxo de **refresh/revogação**, logs, AADSTS |
| 5 | Tokens JWT | fluxo de **validação na API (JWKS)**, inspetor e adulteração de token |
| 6 | MFA e métodos | fluxos de **number matching** e **passkey (FIDO2)** |
| 7 | Acesso Condicional | fluxos de avaliação e **CAE**, simulador What If com 5 cenários de teste |
| 8 | **Contas de emergência (break-glass)** | **arquitetura de referência** (eaa-01/eaa-02, grupo de exclusão de CA, passkey profile, cofres, RMAU), **arquitetura de alertas Sev 0** com Azure Monitor e KQL, lições aprendidas, fluxo do incidente de lockout, **cenário interativo** 2h da manhã — baseado no repositório [entra-break-glass-accounts](https://github.com/ErickMedeiros/entra-break-glass-accounts) |
| 9 | Funções e PIM | menor privilégio, fluxo de ativação no PIM |
| 10 | Governança | fluxos de **Leaver automatizado** e **Access Review** |
| 11 | **Como atacantes roubam credenciais** | fluxos de phishing, **AiTM**, passkey x AiTM, **infostealer**, engenharia social no helpdesk · **demo AiTM ao vivo** · tabela "legítimo ou phishing?" |
| 12 | **Ataques ao Entra ID e resposta** | fluxos de password spray, MFA fatigue, consent phishing, device code phishing, escalada via service principal · **spray ao vivo + investigação no SOC** · **MFA fatigue com celular simulado** · **cenário de resposta a incidente** |

Sem quizzes, pontuação ou placar: o foco é demonstração e prática.

> As demonstrações de ataque são **simulações didáticas**: rodam na própria página ou geram eventos no tenant
> fictício do container. Nada é enviado para fora e nenhum serviço real é tocado.

## 🧱 Arquitetura

```
┌──────────────────── container (node:22-alpine, sem dependências) ───────────────────┐
│ server/server.js                                                                     │
│  ├─ Portal da aula (public/)           GET  /                                        │
│  ├─ IdP simulado estilo Entra v2.0     GET  /{tenant}/v2.0/.well-known/openid-configuration │
│  │                                     GET  /{tenant}/discovery/v2.0/keys  (JWKS)    │
│  │                                     GET  /{tenant}/oauth2/v2.0/authorize          │
│  │                                     POST /{tenant}/oauth2/v2.0/token              │
│  │                                     POST /{tenant}/oauth2/v2.0/devicecode         │
│  │                                     GET  /devicelogin                             │
│  ├─ Graph simulada                     GET  /graph/v1.0/me  ·  /graph/v1.0/users     │
│  └─ API do portal                      /api/directory · /api/signins · /api/verify   │
│ server/directory.js  → usuários, grupos, apps (edite para sua turma)                 │
│ public/js/content.js → TODO o conteúdo da aula (edite para criar/alterar módulos)    │
│ public/js/widgets.js → laboratórios interativos (OAuth, JWT, CA, logs)               │
│ public/js/architectures.js → arquiteturas Azure animadas (uma ou mais por módulo)   │
│ public/js/speaker.js → dados do palestrante (foto, MVP, links, artigos)              │
│ public/js/app.js     → motor: rotas, progresso, fluxo, arquitetura, apresentação     │
└──────────────────────────────────────────────────────────────────────────────────────┘
```

- Tokens **JWT RS256 reais**; a chave é gerada a cada start (tokens antigos ficam inválidos ao reiniciar).
- Erros com **códigos AADSTS reais** para treinar troubleshooting.
- Estado (codes, consentimentos, logs) **em memória** — reiniciar o container zera o ambiente.
- O IdP simulado é claramente identificado como simulador e não imita a página de login da Microsoft.

### Contas do laboratório

Senha de todas: `Lab@2026` · Código MFA: `123456` (alteráveis por `LAB_PASSWORD` / `LAB_OTP`).

| Conta | Perfil |
|---|---|
| `ana.souza@contoso-lab.local` | usuária comum, sem MFA |
| `bruno.lima@contoso-lab.local` | Helpdesk Admin, com MFA |
| `carla.admin@contoso-lab.local` | Global Admin, com MFA (pode dar consentimento de admin) |
| `diego.ex@contoso-lab.local` | conta desabilitada (leaver) |

Apps: Portal Vendas (SPA, PKCE) · Daemon Relatórios (client credentials com `User.Read.All`) ·
Daemon Sem Permissão · CLI Lab (device code). Detalhes na página **Tenant do lab**.

### Usar pelo terminal (curl)

```bash
T=c0a7e5b1-1ab0-4f00-9e1d-1ab000000001
curl -s localhost:8080/$T/v2.0/.well-known/openid-configuration | jq

TOKEN=$(curl -s -X POST localhost:8080/$T/oauth2/v2.0/token \
  -d grant_type=client_credentials \
  -d client_id=22222222-2222-4222-8222-222222222222 \
  -d "client_secret=Lab~Daemon.Secret-2026" \
  -d "scope=https://graph.microsoft.com/.default" | jq -r .access_token)

curl -s localhost:8080/graph/v1.0/users -H "Authorization: Bearer $TOKEN" | jq
```

## ✏️ Personalizar

- **Novo conteúdo**: edite `public/js/content.js`. Tipos de passo: `text`, `flow` (com `attack`/`defense`, `tone` e `loot`), `story` (cenário com escolhas), `widget` e `arch`.
- **Arquiteturas**: edite `public/js/architectures.js`: zonas, nós (ícone de `public/img/azure/` ou emoji) posicionados em %, e os passos (`from`, `to`, `packet`, `label`, `detail`, `code`, `tone`, `loot`, `defense`).
- **Palestrante**: troque foto, selo, bio, links e artigos em `public/js/speaker.js` e `public/img/speaker/`.
- **Logos de marca (Microsoft/Azure)**: coloque `microsoft.svg` e `azure.svg` em `public/img/brand/` (ex.: do kit oficial do evento). Eles aparecem no topo, na capa do palestrante e no rodapé do modo apresentação; sem os arquivos, os espaços ficam escondidos. Os arquivos não vão para o git: use-os só com autorização da Microsoft.
- **Usuários/apps**: `server/directory.js`.
- Rebuild: `docker build -t identidade-em-acao .`

## 🧪 Testes

```bash
npm test                                  # sobe o servidor e testa todos os fluxos OAuth
BASE=http://localhost:8080 npm test       # testa um container já rodando
```

## 🎤 Modo apresentação (palestras)

Clique em **🎤 Apresentar** ou tecle **P**: a barra lateral some, as fontes e os diagramas crescem e um rodapé
com foto, nome e selo Microsoft MVP fica fixo na tela.

| Tecla | Ação |
|---|---|
| `→` / `PageDown` / `espaço` (no modo apresentação) | próximo passo da animação; no fim, próximo slide (funciona com passadores de slide) |
| `←` / `PageUp` | passo anterior |
| `P` | liga/desliga o modo apresentação |
| `F` | tela cheia |

## 🎓 Roteiro sugerido para o instrutor

1. **Abertura (10 min)** — Módulos 0–1. Pergunte à turma onde já viram "AADSTS" em chamados.
2. **Objetos e protocolos (40 min)** — Módulos 2–3. Projete os fluxos animados e avance passo a passo.
3. **Mão na massa (40 min)** — Módulo 4. Desafio: "quem consegue primeiro um 403 e explica o porquê?".
4. **Tokens (15 min)** — Módulo 5: decodifiquem o próprio token e comparem `amr` entre Ana e Bruno.
5. **MFA + Acesso Condicional (50 min)** — Módulos 6–7. Monte políticas que passem nos 5 cenários de teste sem travar a break-glass.
6. **Privilégio, governança e ataques (45 min)** — Módulos 8–10.
7. **Fechamento** — página do palestrante e próximos passos (tenant de teste real, SC-300, EntraGoat).

## Licença

MIT. Microsoft, Azure, Microsoft Entra e os respectivos logotipos são marcas comerciais do grupo de empresas Microsoft;
este projeto é educacional e independente. Os logos de marca não fazem parte do repositório nem da licença MIT.

Ícones em `public/img/azure/`: [Microsoft Azure Architecture Icons](https://learn.microsoft.com/azure/architecture/icons/)
e [Microsoft Entra architecture icons](https://learn.microsoft.com/entra/architecture/architecture-icons), usados sem
alterações em diagramas de arquitetura e material de treinamento, conforme os termos de uso da Microsoft. Eles não
são cobertos pela licença MIT. O selo Microsoft MVP é usado pelo próprio autor, que é MVP.
