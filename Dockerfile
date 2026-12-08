# Entra ID Lab — aula interativa de IAM em uma imagem Docker
# Sem dependências npm: apenas Node.js + arquivos estáticos (imagem ~50 MB)
FROM node:22-alpine

LABEL org.opencontainers.image.title="entra-id-lab" \
      org.opencontainers.image.description="Laboratório interativo de IAM / Microsoft Entra ID com IdP OAuth2/OIDC simulado" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.source="https://github.com/ErickMedeiros/projeto-docker-iam"

ENV NODE_ENV=production PORT=8080
WORKDIR /app
COPY server/ ./server/
COPY public/ ./public/

USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/api/health || exit 1
CMD ["node", "server/server.js"]
