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

## Opção C — Tudo no Render (frontend + backend + base de dados) — arquitectura actual

Arquitectura em uso: **um único web service Docker** (`gas-expresso-api`) que compila o frontend React/Vite e o backend NestJS. O NestJS serve a API em `/api/v1` e o frontend compilado no mesmo domínio (uma única URL, sem CORS). A base de dados é um PostgreSQL no Render.

O ficheiro `render.yaml` na **raiz do repositório** cria automaticamente:

| Recurso | Nome | Plano |
| --- | --- | --- |
| Web service Docker (frontend + backend) | `gas-expresso-api` | free |
| PostgreSQL | `gas-expresso-db` | free (expira em 90 dias) |

URL pública actual: `https://gas-expresso-api-si07.onrender.com` (o Render acrescenta um sufixo ao nome do serviço).

Ficheiros relevantes:

- `render.yaml` (raiz do repositório): blueprint do Render.
- `gas-expresso/Dockerfile`: multi-stage que compila backend + frontend e arranca o NestJS com `FRONTEND_DIST_PATH=/app/frontend-dist`.
- `gas-expresso/backend/src/main.ts`: serve `frontend/dist`, com fallback SPA apenas para rotas HTML.
- `gas-expresso/backend/src/health.controller.ts`: `GET /api/v1/health` (health check do Render).
- `gas-expresso/frontend/public/`: ficheiros estáticos servidos na raiz (`robots.txt`, `sitemap.xml`, `og-image.png`, `favicon.svg`, verificação Google).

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
5. Adicione uma regra CORS no bucket permitindo `GET` do domínio do site (`https://gas-expresso-api-si07.onrender.com`).

Sem as variáveis `S3_*` os uploads (fotos/comprovativos) perdem-se em cada deploy, porque o disco do Render free é efémero.

### 2. Deploy no Render

1. No Render: **New > Blueprint** e selecione este repositório (usa `render.yaml` na raiz). Se o serviço já existir, basta fazer push para o GitHub (deploy automático) ou **Manual Deploy > Deploy latest commit**.
2. Preencha no dashboard apenas as variáveis marcadas `sync: false` (`JWT_SECRET`, credenciais `S3_*`, SMTP, billing).
3. `DATABASE_URL` já é ligado automaticamente pelo Blueprint. Confirme que `CORS_ORIGIN` corresponde ao URL real do serviço (actualmente `https://gas-expresso-api-si07.onrender.com`).
4. O backend aplica `prisma migrate deploy` ao arrancar (`RUN_MIGRATIONS=true`).
5. Verificação: `GET https://gas-expresso-api-si07.onrender.com/api/v1/health` deve devolver `status: ok`.

> O plano free do Render suspende o serviço após ~15 min de inatividade; o primeiro pedido após suspensão demora a responder.
>
> O PostgreSQL free do Render é **apagado após 90 dias**. Para uso contínuo, mude o plano da BD para pago ou troque `DATABASE_URL` para o Neon (gratuito e sem expiração) — nesse caso remova o bloco `databases` do `render.yaml`.

### 3. Verificação

```powershell
Invoke-RestMethod https://gas-expresso-api-si07.onrender.com/api/v1/health
foreach ($p in "robots.txt","sitemap.xml","favicon.svg","og-image.png","google877f8fa2d3f04fac.html") {
  $r = Invoke-WebRequest "https://gas-expresso-api-si07.onrender.com/$p" -UseBasicParsing
  "$p -> $($r.StatusCode) $($r.Headers['Content-Type'])"
}
```

Teste login, envio de fotografia/comprovativo e confirme que a URL devolvida aponta para o domínio R2.

### 4. SEO / Google

Consulte o guia completo em [`docs/GOOGLE-SEARCH-CONSOLE.md`](GOOGLE-SEARCH-CONSOLE.md) para verificar os ficheiros SEO, adicionar o site ao Google Search Console, enviar o sitemap e pedir indexação.

### Checklist de variáveis

| Serviço | Variável | Onde obter |
| --- | --- | --- |
| Render | `JWT_SECRET` | `openssl rand -base64 48` |
| Render | `S3_ENDPOINT` | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` |
| Render | `S3_BUCKET` | nome do bucket R2 |
| Render | `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | token de API R2 |
| Render | `S3_PUBLIC_BASE_URL` | domínio público do bucket |
| Render | `DATABASE_URL` | automático (`gas-expresso-db`) |
| Render | `CORS_ORIGIN` | URL real do serviço (ex.: `https://gas-expresso-api-si07.onrender.com`) |
| Frontend | `VITE_API_BASE_URL` | definido no Dockerfile (`/api/v1`) |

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
