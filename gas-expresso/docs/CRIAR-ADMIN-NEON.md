# Criar conta de administrador na base de dados Neon

Este documento explica como criar ou redefinir a conta de administrador (role `ADMIN`) diretamente na base de dados PostgreSQL da Neon, usando o **SQL Editor**.

A aplicação não tem registo público de administrador. A conta criada com este procedimento pode entrar em `/acesso#admin` ou `/entrar?role=ADMIN`.

---

## Pré-requisitos

- Acesso ao projeto Neon da base de dados do Gás Expresso.
- As tabelas do Prisma devem existir na base de dados (`User`, `DriverProfile`, `DriverWallet`, etc.).
- Não é necessário reiniciar o backend após criar o utilizador.

---

## Passo 1 — Abrir o SQL Editor na Neon

1. Aceda ao painel da Neon: `https://console.neon.tech`.
2. Escolha o projeto da base de dados do Gás Expresso.
3. Vá a **SQL Editor**.
4. Selecione a base de dados correta (exemplo: `gas_expresso`).
5. Confirme que as tabelas existem executando:

   ```sql
   SELECT table_name
   FROM information_schema.tables
   WHERE table_schema = 'public'
   ORDER BY table_name;
   ```

   Se a lista estiver vazia ou não contiver `User`, `DriverProfile` e `DriverWallet`, as migrações ainda não foram aplicadas ao Neon. Nesse caso, no terminal do repositório (`gas-expresso/backend`), aponte para o Neon e execute:

   ```powershell
   $env:DATABASE_URL="SUA_LIGACAO_NEON"
   npx prisma generate
   npx prisma migrate deploy
   ```

   Ou, para criar as tabelas diretamente pelo esquema:

   ```powershell
   $env:DATABASE_URL="SUA_LIGACAO_NEON"
   npx prisma db push
   ```

---

## Passo 2 — Gerar o hash da palavra-passe

O campo `passwordHash` precisa de um hash **bcrypt com custo 12**. A Neon não gera isto no SQL.

No computador, na raiz do repositório (`LemosTech`), execute:

```powershell
node -e "const bcrypt=require('./gas-expresso/backend/node_modules/bcrypt'); bcrypt.hash('<SUA_SENHA>', 12).then(h=>console.log(h)).catch(e=>{console.error(e);process.exit(1)})"
```

Substitua `<SUA_SENHA>` por uma palavra-passe com pelo menos 10 carateres. Copie o hash gerado (começa com `$2b$12$...`).

---

## Passo 3 — Executar o SQL

```sql
-- Substitua os valores entre colchetes antes de executar.
WITH u AS (
  INSERT INTO "User" (
    phone, name, email, password_hash, role, status,
    created_at, updated_at, reviewed_at, review_note
  ) VALUES (
    '921531066',           -- exemplo: 900000001
    'Niosemiro lemos',               -- exemplo: Administrador do Sistema
    'niosemirol@gmail.com',               -- exemplo: admin@seudominio.com ou NULL
    '$2b$12$0t3dNYwie9aA3cbNsk8xReJiFX/97VNoRXupRvXo0bQ.L1HSPJs6a',          -- cole o resultado do passo 2
    'ADMIN'::"UserRole",
    'ACTIVE'::"AccountStatus",
    now(), now(), now(), NULL
  )
  ON CONFLICT (phone, role) DO UPDATE SET
    name = EXCLUDED.name,
    email = EXCLUDED.email,
    password_hash = EXCLUDED.password_hash,
    status = 'ACTIVE'::"AccountStatus",
    reviewed_at = now(),
    review_note = NULL,
    updated_at = now()
  RETURNING id
),
p AS (
  INSERT INTO "DriverProfile" (
    user_id, full_name, document_number, vehicle_type,
    vehicle_capacity_kg, experience_years, rating_average,
    acceptance_rate, created_at, updated_at
  )
  SELECT
    id,
    '<NOME_DO_ADMIN>',
    'ADMIN-' || upper(substring(id::text from 1 for 8)),
    'ADMIN',
    45,
    0,
    5,
    1,
    now(),
    now()
  FROM u
  ON CONFLICT (user_id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    vehicle_type = EXCLUDED.vehicle_type,
    updated_at = now()
  RETURNING id
)
INSERT INTO "DriverWallet" (
  driver_id, balance, reserved_balance, minimum_operating_balance,
  created_at, updated_at
)
SELECT
  id, 0, 0, 10000, now(), now()
FROM p
ON CONFLICT (driver_id) DO UPDATE SET
  minimum_operating_balance = EXCLUDED.minimum_operating_balance,
  updated_at = now();
```

O que este SQL faz:
- Cria ou atualiza o utilizador com `role = ADMIN` e `status = ACTIVE`.
- Cria o perfil de administrador em `DriverProfile` com tipo de veículo `ADMIN`.
- Cria a carteira operacional em `DriverWallet` com saldo mínimo `10000`.

---

## Passo 4 — Verificar se foi criado

No mesmo SQL Editor, execute:

```sql
SELECT id, phone, name, email, role, status, reviewed_at
FROM "User"
WHERE role = 'ADMIN'
ORDER BY created_at DESC
LIMIT 5;
```

Deve aparecer o utilizador com `role = ADMIN` e `status = ACTIVE`.

Opcionalmente, confirme o perfil e carteira:

```sql
SELECT dp.user_id, dp.full_name, dp.vehicle_type, dw.balance, dw.minimum_operating_balance
FROM "DriverProfile" dp
JOIN "DriverWallet" dw ON dw.driver_id = dp.id
WHERE dp.vehicle_type = 'ADMIN';
```

---

## Passo 5 — Fazer login

Abra o sistema e escolha o perfil Administração:

- `https://gas-expresso-api-si07.onrender.com/acesso#admin`
- ou `https://gas-expresso-api-si07.onrender.com/entrar?role=ADMIN`

Use o telefone e a palavra-passe definidos no passo 2/3.

---

## Segurança

- Altere a palavra-passe inicial após o primeiro acesso.
- Não partilhe o `DATABASE_URL` nem hashes de senha em canais públicos.
- Não faça commit de ficheiros `.env` com credenciais reais.
- Se já existir um administrador com o mesmo telefone, o SQL acima atualiza essa conta em vez de duplicar.

---

## Alternativa via script

Se preferir não executar SQL manualmente, existe o script:

```powershell
$env:ADMIN_PHONE="900000001"
$env:ADMIN_PASSWORD="SUA_SENHA_FORTE_AQUI"
$env:ADMIN_NAME="Administrador do Sistema"
$env:DATABASE_URL="SUA_LIGACAO_NEON"
npm --prefix gas-expresso/backend run admin:create
```

O script está em `gas-expresso/backend/scripts/create-admin.js` e está registrado como `admin:create` no `package.json` do backend.
