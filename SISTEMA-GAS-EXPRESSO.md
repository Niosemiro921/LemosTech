# Gás Expresso — Descrição do Sistema Ponta a Ponta

> Documento de visão geral do sistema **Gás Expresso** (plataforma de entrega de gás
> doméstico), explicando a arquitetura, o fluxo operacional completo e o funcionamento
> de cada perfil. Baseado no código em `gas-expresso/` (backend NestJS + Prisma e
> frontend React + Vite).

---

## 1. O que é o sistema

O **Gás Expresso** é uma plataforma que liga **clientes** que precisam de gás (botijas/
cilindros) a **empresas fornecedoras** de gás e a **entregadores** independentes, com a
plataforma a funcionar como intermediária operacional e financeira.

O sistema cobre todo o ciclo:

1. O **cliente** escolhe o produto e a morada, recebe uma cotação e cria o pedido.
2. A **empresa/fornecedor** aceita, prepara e marca o pedido como pronto para recolha.
3. O módulo de **dispatch** encontra entregadores elegíveis e envia ofertas.
4. O **entregador** aceita, recolhe e entrega, atualizando o estado em tempo real.
5. O **administrador** supervisiona parceiros, pedidos, carteiras, auditoria e
   faturação de assinaturas das empresas.

Cada transação registra explicitamente os valores `grossAmount`, `supplierAmount`,
`driverAmount` e `platformAmount`, garantindo rastreabilidade financeira.

---

## 2. Stack e arquitetura

| Camada | Tecnologia |
|---|---|
| Frontend | React 19 + TypeScript + Vite (SPA), Leaflet/OpenStreetMap para mapas |
| Backend | NestJS 12 (modular monolith) + TypeScript |
| Base de dados | PostgreSQL via Prisma ORM |
| Autenticação | JWT + Passport, bcrypt, revogação server-side de tokens no logout |
| Tempo real | SSE (Server-Sent Events) para localização e chat por pedido |
| Ficheiros | Driver local ou S3-compatível (Cloudflare R2, MinIO, AWS S3) |
| Email | SMTP (módulo de mail) |
| Deploy | Docker Compose (Nginx + proxy) ou Render Blueprint (`render.yaml`) |

- **API base:** `http://<host>:5048/api/v1` (prefixo global `api/v1`).
- **Porta padrão do backend:** `5048` (configurável por `PORT`).
- **Frontend e backend são artefactos separados.** Em produção o frontend é estático
  e o backend corre como serviço Node; o Nginx (opção Docker) faz proxy de `/api/` e
  `/uploads/`.

### Estrutura de pastas

```text
LemosTech/
├── render.yaml                 # Blueprint de deploy no Render
└── gas-expresso/
    ├── backend/                # API NestJS + Prisma
    │   ├── prisma/schema.prisma
    │   └── src/modules/        # 29+ módulos de domínio
    ├── frontend/               # SPA React + Vite
    │   └── src/pages/          # ~70 páginas por perfil
    ├── docs/                   # ARCHITECTURE, DEPLOY, IMPORTACAO
    └── docker-compose.prod.yml
```

### Backend — módulos de domínio

`auth`, `users`, `customers`, `drivers`, `suppliers`, `admin`, `products`, `inventory`,
`orders`, `dispatch`, `deliveries`, `operations`, `driver-finance`, `wallets`, `billing`,
`commissions`, `payments`, `promotions`, `ratings`, `realtime`, `chat`, `mail`, `maps`,
`media`, `analytics`, `notifications`, `support`, `compliance`, `imports`, `vehicles`,
`professionals`.

O backend segue um monolito modular, com separação por módulo em camadas de
`domain`, `application`, `infrastructure` e `presentation`.

---

## 3. Perfis (roles) do sistema

O enum `UserRole` no banco de dados define **quatro perfis**:

```prisma
enum UserRole {
  CUSTOMER   // Cliente
  DRIVER     // Entregador
  SUPPLIER   // Empresa / Fornecedor
  ADMIN      // Administrador
}
```

> Nota: versões antigas da documentação mencionam um perfil `PRESTADOR`. Ele **não
> existe atualmente no enum** de roles do backend e não é registável — foi tratado como
> dívida de produto legada.

Cada utilizador tem também um **estado de conta** (`AccountStatus`):

```text
ACTIVE | PENDING_REVIEW | DOCUMENTS_REQUIRED | REJECTED | SUSPENDED
```

### 3.1 Cliente (`CUSTOMER`)

**Como se cadastra:** `POST /auth/register/customer`. A conta fica **ACTIVE** de
imediato (cadastro público direto).

**O que pode fazer:**

- Escolher produto/variação de gás (catálogo real via `GET /products`).
- Pedir cotação (`POST /orders/quote`) — o servidor procura fornecedor ativo com stock
  suficiente e localização conhecida e calcula preço, entrega, comissão e ETA.
- Criar pedido (`POST /orders`, idempotente via `Idempotency-Key`).
- Pagar na entrega (`PAY_ON_DELIVERY`) — método único na V1.
- Acompanhar o pedido em tempo real (`GET /orders/mine/:id/tracking`).
- Conversar por chat e (quando aplicável) chamada associada ao pedido.
- Gerir endereços, notificações, suporte e histórico.

**Área do frontend:** `/perfil` (e fluxo `/pedir` → `/confirmar` → `/pagamento` →
`/rastrear`, além de `/enderecos`, `/notificacoes`, `/suporte`).

**Fluxo de pedido (UX):** 3 etapas — Produto → Entrega → Localização — com resumo
persistente, cotação do servidor como fonte de verdade, GPS/pesquisa/mapa.

### 3.2 Entregador (`DRIVER`)

**Como se cadastra:** `POST /auth/register/driver` (candidatura). A conta entra em
**PENDING_REVIEW** e só opera após **aprovação administrativa**. Documentos podem passar
por `DOCUMENTS_REQUIRED` / `REJECTED`.

**O que pode fazer (após aprovação):**

- Ficar **online/offline** (`POST /drivers/me/online|offline`), enviando localização
  apenas enquanto online.
- Receber **ofertas** de pedidos (`GET /drivers/me/offers`), ordenadas por
  `distanceToPickupKm`; aceitar ou recusar ofertas.
- Executar o ciclo de entrega completo (ver secção 4).
- Gerir **carteira operacional** em AOA/Kz: saldo, recargas (com aprovação admin),
  levantamentos (PENDING → APPROVED → PAID/REJECTED), ganhos.
- Consultar documentos, incidentes e perfil.

**Área do frontend:** `/driver` (Início · Pedidos · Carteira · Histórico · Perfil),
com `/driver/pedidos`, `/driver/pedido/:orderId`, `/driver/saldo`, `/driver/ganhos`,
`/driver/documentos`, `/driver/incidentes`, `/driver/perfil`.

**Critérios de elegibilidade para dispatch:** conta ACTIVE, `isOnline=true`,
localização recente, veículo com capacidade para o peso do pedido, dentro de
`DISPATCH_RADIUS_KM`.

### 3.3 Empresa / Fornecedor (`SUPPLIER`)

**Como se cadastra:** `POST /auth/register/supplier` (razão social, nome comercial, NIF,
responsável, telefone, email, password). A conta entra em **PENDING_REVIEW** e só opera
após aprovação.

**O que pode fazer:**

- Gerir **pedidos recebidos**: aceitar → preparar → pronto (ou cancelar com motivo).
- Iniciar o **dispatch** dos próprios pedidos (`POST /dispatch/orders/:id/start`).
- Gerir **inventário/stock** por variante (disponível, reservado, nível de reposição),
  com motivo obrigatório em ajustes.
- Gerir **localização** (mapa Leaflet + GPS), **horários** semanais, **documentos** e
  **equipa**.
- Acompanhar **financeiro/relatórios** derivados de pedidos reais.
- Gerir **assinatura** (planos, faturas de subscrição) e módulos ERP/CRM.

**Área do frontend:** `/fornecedor` (portal próprio com `SupplierShell`, sidebar ERP/CRM).
Rotas principais: `/fornecedor/pedidos`, `/fornecedor/pedido/:orderId`,
`/fornecedor/stock`, `/fornecedor/lotes`, `/fornecedor/financeiro`,
`/fornecedor/assinatura`, `/fornecedor/perfil`, `/empresa/documentos`,
`/empresa/equipa`, `/empresa/horarios`, entre outras. Os aliases `/empresa` e
`/supplier` redirecionam para `/fornecedor`.

> Nota de transparência: módulos de ERP/CRM e lotes que ainda não têm contrato de
> gravação no backend aparecem marcados como **integração pendente**, sem dados
> fictícios.

### 3.4 Administrador (`ADMIN`)

**Como é criado:** não existe cadastro público. É criado de forma controlada via script
(`scripts/create-admin.js`) ou seed.

**O que pode fazer (backoffice restrito):**

- **Dashboard/overview** com métricas reais (atualização automática a cada 15s).
- **Candidaturas** de entregadores e empresas: aprovar, rejeitar, pedir documentos,
  suspender/reativar parceiros (com auditoria).
- **Pedidos** e **dispatch** (iniciar dispatch de qualquer pedido permitido).
- **Carteiras**: aprovar/recusar recargas e levantamentos de entregadores, marcar como
  pagos.
- **Auditoria** (`AuditLog`), **email**, **analytics** e **billing** (confirmar/rejeitar
  pagamentos de assinaturas).
- **Importações** de dados.

**Área do frontend:** `/admin`, `/admin/applications`, `/admin/partners`,
`/admin/orders`, `/admin/dispatch`, `/admin/audit`, `/admin/wallet/top-ups`,
`/admin/wallet/withdrawals`, `/admin/email`, `/admin/analytics`, `/admin/billing`,
`/admin/importar`.

---

## 4. Fluxo ponta a ponta de um pedido

### 4.1 Estados do pedido (`OrderStatus`)

```text
CREATED
  ↓
AWAITING_SUPPLIER_ACCEPTANCE   ← pedido criado, stock reservado
  ↓
SUPPLIER_ACCEPTED
  ↓
PREPARING
  ↓
READY_FOR_PICKUP
  ↓
DRIVER_SEARCHING               ← dispatch inicia ofertas
  ↓
DRIVER_ASSIGNED / DRIVER_ACCEPTED
  ↓
PICKED_UP
  ↓
IN_TRANSIT
  ↓
ARRIVED
  ↓
DELIVERED
  ↓
COMPLETED
```

Estados terminais alternativos: `CANCELLED`, `FAILED`.

Cada transição:
- é validada pelo backend;
- registra entrada em `OrderStatusHistory`;
- usa atualização condicional dentro de transação PostgreSQL (evita corrida/dupla
  atribuição);
- ao cancelar, liberta a reserva de stock.

### 4.2 Estados da entrega (`DeliveryStatus`)

```text
ASSIGNED → TO_PICKUP → AT_PICKUP → PICKED_UP → IN_TRANSIT → ARRIVED → DELIVERED
```

Cada transição gera `DeliveryStatusHistory` (com nota e localização opcionais) e
sincroniza o estado do `Order`. Em `DELIVERED`, o pedido passa para `COMPLETED`.

### 4.3 Resumo do fluxo

1. **Cliente** cota (`/orders/quote`) e cria o pedido (`POST /orders` idempotente).
2. **PostgreSQL** reserva o stock de forma transacional e o pedido entra em
   `AWAITING_SUPPLIER_ACCEPTANCE`.
3. **Empresa** aceita → prepara → marca pronto.
4. **Dispatch** procura entregadores ACTIVE, online, dentro do raio
   (`DISPATCH_RADIUS_KM=15`, raio inicial `3 km`) e cria ofertas com TTL
   (`DISPATCH_OFFER_TTL_SECONDS=30`). Vários entregadores recebem a mesma vaga, mas só
   um consegue aceitar; ao aceitar, as restantes ofertas são rejeitadas.
5. **Entregador** executa o ciclo de entrega, com tracking em tempo real (SSE).
6. Pedido passa a `COMPLETED`; financeiro é registrado por pedido.

---

## 5. Regras financeiras

- **Comissão da plataforma:** congelada no pedido (`platformFee`), padrão **8%** do
  subtotal, configurável por `PLATFORM_COMMISSION_RATE`.
- **Método de pagamento da V1:** `PAY_ON_DELIVERY` (dinheiro na entrega; não há
  integração Multicaixa Express nesta versão).
- **Carteira do entregador:** saldo, saldo reservado e saldo mínimo operacional
  (`MINIMUM_DRIVER_OPERATING_BALANCE`, padrão 10 000 Kz).
  - Recarga (`WalletTopUp`): PENDING → APPROVED / REJECTED (confirmação admin).
  - Levantamento (`WalletWithdrawal`): PENDING → APPROVED → PAID / REJECTED.
- **Assinatura das empresas:** `BillingPlan`, `CompanySubscription` (TRIAL/ACTIVE/...),
  `SubscriptionInvoice` com comprovativo e confirmação admin.
- Valores em inteiros, moeda padrão **AOA** (`currency`).

---

## 6. Dados principais (modelo Prisma)

- **User** (telefone único por role, email opcional, passwordHash, role, status) +
  perfis: `CustomerProfile`, `DriverProfile`, `SupplierProfile`.
- **Catálogo:** `Product`, `ProductVariant` (sku, peso, preço, preço de cilindro novo).
- **Inventário:** `InventoryItem` (disponível/reservado) + `InventoryMovement`
  (STOCK_IN, RESERVE, RELEASE, OUTBOUND, ADJUSTMENT).
- **Pedido:** `Order`, `OrderItem`, `OrderStatusHistory`.
- **Dispatch/Entrega:** `DriverOffer`, `Delivery`, `DeliveryStatusHistory`.
- **Financeiro:** `DriverWallet`, `WalletTransaction`, `WalletTopUp`,
  `WalletWithdrawal`, `BillingPlan`, `CompanySubscription`, `SubscriptionInvoice`.
- **Operação:** `ChatThread`, `ChatMessage`, `CallSession`, `Notification`,
  `SupportTicket`, `Incident`, `BusinessDocument`, `AuditLog`, `AnalyticsEvent`.
- **Empresa extra:** `SupplierSchedule`, `SupplierProductionLot`, `SupplierInvoice`,
  `SupplierCustomerInteraction`.

---

## 7. Segurança

- **JWT + Passport** em todas as rotas privadas; `RequireAuth` valida role no frontend
  e as rotas do backend exigem role + conta ACTIVE.
- **Revogação de token** server-side no logout (`RevokedToken`).
- **Validação** global com `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`).
- **Helmet** para cabeçalhos HTTP, **CORS** restrito por `CORS_ORIGIN`.
- **Throttler** global (120 requisições/minuto por omissão).
- **Idempotência** na criação de pedidos.
- **Atualizações condicionais transacionais** para evitar dupla atribuição e stock
  negativo.
- **Uploads** com `X-Content-Type-Options: nosniff`; PDFs servidos como attachment.

---

## 8. Registo e aprovação de contas

```text
Cliente       → ACTIVE (imediato)
Entregador    → PENDING_REVIEW → (aprovação admin) → ACTIVE
Fornecedor    → PENDING_REVIEW → (aprovação admin) → ACTIVE
Administrador → criação controlada (sem cadastro público)
```

Entregadores e empresas passam por **revisão documental** antes de operar. O frontend
mostra o estado da candidatura em `/estado-candidatura` e nunca simula aprovação.

---

## 9. Deploy

- **Opção A (recomendada):** Docker Compose no mesmo servidor — Nginx serve o React
  estático e faz proxy de `/api/` e `/uploads/` para o backend (sem CORS). HTTPS via
  Caddy/Nginx/Certbot/Traefik à frente.
- **Opção B:** frontend estático (Vercel/Netlify) + backend Node (Render/Railway/VPS),
  com `VITE_API_BASE_URL` e `VITE_REALTIME_URL` apontando para a API.
- **Opção C:** tudo no Render via `render.yaml` — `gas-expresso-api` (Docker),
  `gas-expresso-web` (static) e `gas-expresso-db` (PostgreSQL). Uploads no Cloudflare R2
  porque o disco do Render free é efémero.

Migrações em produção sempre com `prisma migrate deploy` (nunca `migrate dev`). O
backend aplica migrations automaticamente ao arrancar com `RUN_MIGRATIONS=true`.

---

## 10. Mapa de rotas do frontend por perfil

| Perfil | Área principal | Rotas principais |
|---|---|---|
| CUSTOMER | `/perfil` | `/pedir`, `/confirmar`, `/pagamento`, `/rastrear`, `/enderecos`, `/notificacoes`, `/suporte`, `/chat/pedido/:orderId` |
| DRIVER | `/driver` | `/driver/pedidos`, `/driver/pedido/:orderId`, `/driver/saldo`, `/driver/ganhos`, `/driver/documentos`, `/driver/incidentes`, `/driver/perfil` |
| SUPPLIER | `/fornecedor` | `/fornecedor/pedidos`, `/fornecedor/pedido/:orderId`, `/fornecedor/stock`, `/fornecedor/lotes`, `/fornecedor/financeiro`, `/fornecedor/assinatura`, `/empresa/documentos`, `/empresa/equipa`, `/empresa/horarios` |
| ADMIN | `/admin` | `/admin/applications`, `/admin/partners`, `/admin/orders`, `/admin/dispatch`, `/admin/audit`, `/admin/wallet/top-ups`, `/admin/wallet/withdrawals`, `/admin/email`, `/admin/analytics`, `/admin/billing`, `/admin/importar` |

Rotas públicas: `/`, `/acesso` (seletor de perfis), `/login`, `/registar/:role`,
`/seguranca-gpl`. Rotas privadas aplicam `RequireAuth` com restrição de role.

---

## 11. Notas e limitações conhecidas

- Pagamento é apenas **na entrega** (V1); sem gateway online.
- Pesquisa/reverse-geocoding no frontend usa **Nominatim público** — recomenda-se proxy
  de backend antes de produção pública.
- Alguns módulos ERP/CRM/lotes da área empresarial estão marcados como **integração
  pendente** no frontend (sem dados fictícios).
- O perfil `PRESTADOR` é legado e não existe no enum atual.
- O Plano free do Render suspende o backend por inatividade e apaga a BD após 90 dias —
  considerar Neon ou plano pago para uso contínuo.
