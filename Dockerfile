# API HTTP de numeros-fr : docker run -p 8080:8080 ghcr.io/pdg-yns/numeros-fr
FROM node:22-alpine
LABEL org.opencontainers.image.source="https://github.com/pdg-yns/numeros-fr" \
      org.opencontainers.image.description="API HTTP pour comprendre un numéro de téléphone français (plan de l'Arcep)" \
      org.opencontainers.image.licenses="MIT"
WORKDIR /app
COPY package.json ./
COPY bin ./bin
COPY src ./src
COPY data ./data
ENV NODE_ENV=production PORT=8080 HOST=0.0.0.0
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://127.0.0.1:8080/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "bin/numeros-fr.js", "serve"]
