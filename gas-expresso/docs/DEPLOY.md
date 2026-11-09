# Deploy — Gás Expresso

O projeto tem dois artefactos independentes:

| Parte | Saída | Como corre |
| --- | --- | --- |
| Frontend | `frontend/dist` (estático) | CDN / Nginx / Vercel / Netlify |
| Backend | `backend/dist/main.js` (Node) | Contentor Node / Render / Railway / VPS |

Em produção têm de correr em processos/serviços separados. O frontend **não** serve o backend, exceto quando um Nginx faz proxy dos dois (Opção A).

---

## Opção A — Docker Compose no mesmo servidor (recomendada)

Um único domínio: o Nginx do frontend serve o React e faz proxy de `/api/` e `/uploads/` para o backend. Evita CORS.

### 1. Preparar

```bash
cd gas-expresso
cp .env.production.example .env.production
# edite .env.production (password da BD, JWT_SECRET, billing, SMTP)
```

Ajuste `VITE_API_BASE_URL=/api/v1` (já é o default) e `WEB_PORT=80`.

### 2. Arrancar

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
```

O backend aplica `prisma migrate deploy` automaticamente ao arrancar (`RUN_MIGRATIONS=true`).

### 3. Verificar

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml ps
curl -I http://localhost/api/v1
```

### 4. HTTPS

Coloque um proxy TLS à frente do contentor `frontend` (porta 80):

- **Caddy** (mais simples):
  ```caddyfile
  seudominio.com {
      reverse_proxy 127.0.0.1:80
  }
  ```
- Ou Nginx + Certbot.
- Ou Traefik com labels.

O proxy TLS deve repassar os headers `Host`, `X-Forwarded-For` e `X-Forwarded-Proto`.

### 5. Atualizar

```bash
git pull
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
```

### 6. Backup da base de dados

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml exec postgres \
  pg_dump -U gas_expresso gas_expresso > backup.sql
```

---

## Opção B — Frontend e backend em sítios diferentes

Útil para Vercel/Netlify (frontend) + Render/Railway/Fly (backend).

### Frontend (estático)

- Build command: `npm ci && npm run build`
- Publish directory: `dist`
- Variáveis de build:
  ```
  VITE_API_BASE_URL=https://api.seudominio.com/api/v1
  VITE_REALTIME_URL=https://api.seudominio.com
  ```
- Configurar fallback SPA (rewrite de todas as rotas para `index.html`).

### Backend (Node)

- Build: `npm ci && npx prisma generate && npm run build`
- Start: `npm start` (`node dist/main.js`)
- Pré-deploy: `npx prisma migrate deploy`
- Variáveis: as mesmas do `.env.production.example`
- `CORS_ORIGIN=https://app.seudominio.com`
- Volume persistente para `uploads/` ou storage externo (S3/R2).

### Nginx alternativo (frontend estático + proxy da API)

Se não usar Vercel/Netlify, pode usar o `frontend/nginx.conf` como base e publicar `frontend/dist`. Neste caso mantenha o bloco `/api/` e `/uploads/` apontando para a URL pública do backend.

---

## Opção C — Tudo no Render (frontend + backend + base de dados)

Arquitetura: frontend estático, backend em Docker e PostgreSQL no Render. Os uploads ficam no Cloudflare R2 (gratuito), porque o disco do Render free é efémero.

O ficheiro `render.yaml` na raiz cria automaticamente:
| Recurso | Nome | Plano |
| --- | --- | --- |
| Backend NestJS (Docker) | `gas-expresso-api` | free |
| Frontend React/Vite (static) | `gas-expresso-web` | grátis |
| PostgreSQL | `gas-expresso-db` | free (expira em 90 dias) |

### 1. Storage (Cloudflare R2)

1. Crie um bucket (ex.: `gas-expresso-media`).
2. Crie um token de API com permissão de escrita no bucket.
3. Ative acesso público (domínio R2 ou custom domain) e copie a URL.
4. Variáveis do backend:
   ```
   MEDIA_STORAGE_DRIVER=s3
   S3_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
   S3_REGION=auto
   S3_BUCKET=gas-expresso-media
   S3_ACCESS_KEY_ID=<access key>
   S3_SECRET_ACCESS_KEY=<secret key>
   S3_PUBLIC_BASE_URL=https://media.seudominio.com
   S3_FORCE_PATH_STYLE=true
   ```
5. Adicione uma regra CORS no bucket permitindo `GET` do domínio do frontend (`https://gas-expresso-web.onrender.com`).

### 2. Deploy no Render

1. No Render: **New > Blueprint** e selecione este repositório (usa `render.yaml` na raiz).
2. Preencha no dashboard apenas as variáveis marcadas `sync: false` (`JWT_SECRET`, credenciais `S3_*`, SMTP, billing).
3. `DATABASE_URL` e `CORS_ORIGIN` já são ligados automaticamente pelo Blueprint.
4. O backend aplica `prisma migrate deploy` ao arrancar (`RUN_MIGRATIONS=true`).
5. URLs finais:
   - Frontend: `https://gas-expresso-web.onrender.com`
   - Backend: `https://gas-expresso-api.onrender.com/api/v1`

> O plano free do Render suspende o backend após ~15 min de inatividade; o primeiro pedido após suspensão demora a responder.
>
> O PostgreSQL free do Render é **apagado após 90 dias**. Para uso contínuo, mude o plano da BD para pago ou troque `DATABASE_URL` para o Neon (gratuito e sem expiração) — nesse caso remova o bloco `databases` do `render.yaml`.

### 3. Verificação

```bash
curl -I https://gas-expresso-api.onrender.com/api/v1
curl -I https://gas-expresso-web.onrender.com
```

Teste login, envio de fotografia/comprovativo e confirme que a URL devolvida aponta para o domínio R2.

### Checklist de variáveis

| Serviço | Variável | Onde obter |
| --- | --- | --- |
| Render | `JWT_SECRET` | `openssl rand -base64 48` |
| Render | `S3_ENDPOINT` | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` |
| Render | `S3_BUCKET` | nome do bucket R2 |
| Render | `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | token de API R2 |
| Render | `S3_PUBLIC_BASE_URL` | domínio público do bucket |
| Render | `DATABASE_URL` | automático (`gas-expresso-db`) |
| Render | `CORS_ORIGIN` | automático (`gas-expresso-web.onrender.com`) |
| Render | `VITE_API_BASE_URL` / `VITE_REALTIME_URL` | automático no static site |

---

## Uploads

O backend suporta dois drivers de armazenamento (`MEDIA_STORAGE_DRIVER`):

| Driver | Quando usar | Variáveis |
| --- | --- | --- |
| `local` | VPS/Docker com volume persistente | `MEDIA_STORAGE_PATH`, `MEDIA_PUBLIC_BASE_URL` |
| `s3` | Render/Fly/Cloud Run (disco efémero) e múltiplas instâncias | `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL` |

Se `MEDIA_STORAGE_DRIVER` estiver vazio, o S3 é ativado automaticamente quando as credenciais estiverem preenchidas; caso contrário usa disco local.

- Em Docker Compose: volume `uploads` já configurado (driver `local`).
- Em PaaS: **use `s3`**; disco local é apagado em cada deploy.
- Compatível com Cloudflare R2, Supabase Storage, AWS S3, MinIO (defina `S3_FORCE_PATH_STYLE=true` para R2/MinIO).

Sem storage externo em PaaS, comprovativos e fotografias desaparecem em cada deploy.

---

## Migrações

```bash
# dentro do backend
npx prisma migrate deploy
```

Nunca use `migrate dev` em produção.

Se `RUN_MIGRATIONS=false`, execute a migração como passo separado antes de subir a nova versão.

---

## Criação do primeiro administrador

Com o backend e a base de dados a correr:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml exec backend \
  node scripts/create-admin.js <telefone> <nome> "<palavra-passe>" [email]
```

Exemplo:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml exec backend \
  node scripts/create-admin.js 921531066 "Administrador" "PalavraPasseForte2026" admin@exemplo.com
```

> A imagem de produção não inclui dependências de desenvolvimento (`npm prune --omit=dev`), por isso use o script JS em vez de `prisma/seed.ts`.

---

## CI

O workflow `.github/workflows/ci.yml` valida a cada push/PR:

- backend: `npm ci` → `prisma generate` → `npm run build`
- frontend: `npm ci` → `npm run build`
- build das imagens Docker

Para deploy automático, acrescente um passo de push das imagens para o registry e um passo de `docker compose pull && up -d` no servidor (ou deploy hook do PaaS).
