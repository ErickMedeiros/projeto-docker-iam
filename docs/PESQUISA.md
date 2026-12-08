# Pesquisa: aulas interativas distribuídas como imagem Docker

Objetivo: entender como projetos da comunidade entregam "uma aula dentro de um container" e aplicar o modelo a uma aula de **IAM / Microsoft Entra ID**.

## Projetos analisados

| Projeto | Como funciona | O que aproveitamos |
|---|---|---|
| **docker/getting-started** (github.com/docker/getting-started) | `docker run -d -p 80:80 docker/getting-started` sobe um site de tutorial (MkDocs servido por nginx) em `localhost`. O aluno lê e executa os passos. | Um único `docker run` e o navegador já abre a aula. Zero instalação além do Docker. |
| **OWASP WebGoat** | Aplicação deliberadamente vulnerável com **lições + exercícios validados pelo servidor**. Cada lição tem teoria, dicas e uma tarefa que fica verde quando resolvida. | Teoria → prática → validação automática. Os laboratórios validam no servidor (tokens reais, erros reais). |
| **OWASP Juice Shop** | App vulnerável com **Score Board** de desafios, dificuldade em estrelas, dicas e modo CTF. | Placar com pontos por desafio, gamificação e motivação. |
| **Play with Docker / training.play-with-docker.com** | Labs no navegador com terminal; sessões de 2 h. | Instruções lado a lado com execução real. Comandos `curl` prontos para copiar. |
| **collabnix/dockerlabs** | Centenas de tutoriais curtos executáveis no navegador. | Módulos curtos e independentes. |
| **Semperis EntraGoat** (github.com/Semperis/EntraGoat, apresentado na DEF CON 33) | Ambiente Entra ID **deliberadamente vulnerável** criado em um tenant de teste real via PowerShell/Microsoft Graph. Cenários com flags (escalada de privilégio, abuso de owner de app, PIM, certificados). **Não roda em Docker**: exige tenant e Global Admin. | Conteúdo de ataques ao Entra (Módulo 10) e indicação como "fase 2" da aula. |

## Padrão comum identificado

1. **Distribuição**: uma imagem leve; `docker run -p PORTA:PORTA imagem`; abrir `http://localhost`.
2. **Conteúdo em passos curtos** com navegação e progresso.
3. **Interatividade real**: o aluno executa algo e recebe feedback do sistema (não só leitura).
4. **Validação automática + gamificação** (WebGoat/Juice Shop).
5. **Ambiente seguro para errar**, sem tocar produção.

## Desafio específico do Entra ID

O Entra ID é SaaS — não dá para "colocar o Entra dentro de um container". As opções são:

- **A) Exigir um tenant real** (como o EntraGoat): realista, mas cada aluno precisa de tenant, licenças P1/P2 e permissão de admin — difícil em sala de aula.
- **B) Simular o Entra ID** dentro do container: funciona offline, sem custo, sem risco, e todos os alunos têm o mesmo ambiente.

**Decisão:** opção B, com fidelidade alta onde importa:

- Endpoints no **mesmo formato** do Entra v2.0 (`/{tenant}/oauth2/v2.0/authorize|token|devicecode`, discovery OIDC, JWKS).
- **Tokens JWT reais** assinados com RS256, com as mesmas claims (`aud`, `iss`, `scp`, `roles`, `amr`, `wids`, `oid`, `tid`, `idtyp`…).
- **Códigos de erro AADSTS reais** (50011, 700016, 7000215, 50126, 50057, 70008, 501481…).
- Uma **"Graph" mínima** (`/me`, `/users`) que devolve 401/403 corretos para treinar permissões delegadas x de aplicativo.
- Acesso Condicional como **simulador What If** (a avaliação de políticas é lógica pura e pode ser reproduzida fielmente).

Assim o aluno aprende com o que vai ver em produção, e o instrutor pode depois levar a turma a um tenant de teste real (ou ao EntraGoat).

## Fontes

- https://github.com/docker/getting-started
- https://www.docker.com/blog/best-way-learn-docker-free-play-docker-pwd/
- https://github.com/collabnix/dockerlabs
- https://github.com/semperis/EntraGoat
- https://www.semperis.com/blog/what-is-entragoat-entra-id-simulation-environment/
- https://www.helpnetsecurity.com/2025/08/12/entragoat-vulnerable-microsoft-entra-id-simulate-identity-security-misconfigurations/
- OWASP WebGoat e OWASP Juice Shop (owasp.org)
