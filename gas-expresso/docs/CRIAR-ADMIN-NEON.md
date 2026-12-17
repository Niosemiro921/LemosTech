# Criar conta de administrador na base de dados Neon

Este documento explica como criar ou redefinir a conta de administrador (role `ADMIN`) diretamente na base de dados PostgreSQL da Neon, usando o **SQL Editor**.

A aplicação não tem registo público de administrador. A conta criada com este procedimento pode entrar em `/acesso#admin` ou `/entrar?role=ADMIN`.

---

## Pré-requisitos

- Acesso ao projeto Neon da base de dados do Gás Expresso.
- As tabelas do Prisma devem existir na base de dados (`User`, `DriverProfile`, `DriverWallet`, etc.).
- Não é necessário reiniciar o backend após criar o utilizador.
- A extensão `pgcrypto` deve estar habilitada na base de dados (usada por `gen_random_uuid()`). Na Neon geralmente já está disponível; se não estiver, execute `CREATE EXTENSION IF NOT EXISTS pgcrypto;`.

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

### Opção A — Script PL/pgSQL (recomendado)

Substitua os valores entre colchetes antes de executar. Este bloco cria o admin se não existir, ou atualiza se já existir um admin com o mesmo telefone.

```sql
DO $$
DECLARE
    v_phone TEXT := '921531066';                 -- telefone do admin (ex: 900000001)
    v_email TEXT := 'lemosniosemiro@gmail.com';  -- email do admin (pode ser NULL)
    v_name TEXT := 'Niosemiro lemos';            -- nome do admin
    v_password_hash TEXT := '$2b$12$0t3dNYwie9aA3cbNsk8xReJiFX/97VNoRXupRvXo0bQ.L1HSPJs6a';
    v_user_id UUID;
    v_existing_role "UserRole";
    v_matches INTEGER;
BEGIN
    -- Garante que a extensão pgcrypto está disponível para gen_random_uuid()
    IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pgcrypto') THEN
        RAISE EXCEPTION 'Extensão pgcrypto não encontrada. Ative-a na base de dados Neon.';
    END IF;

    -- 1. Bloquear a linha do admin (se já existir) para evitar race conditions
    SELECT id, role
    INTO v_user_id, v_existing_role
    FROM "User"
    WHERE phone = v_phone
      AND role = 'ADMIN'
    FOR UPDATE;

    IF FOUND THEN
        -- 2. Admin já existe: atualizar os dados
        UPDATE "User"
        SET
            name = v_name,
            email = v_email,
            password_hash = v_password_hash,
            status = 'ACTIVE'::"AccountStatus",
            updated_at = NOW(),
            reviewed_at = NOW(),
            review_note = NULL
        WHERE id = v_user_id;

        RAISE NOTICE 'Administrador existente atualizado. ID: %', v_user_id;
    ELSE
        -- 3. Não existe: criar novo administrador
        INSERT INTO "User" (
            id, phone, email, name, password_hash, role, status,
            created_at, updated_at, reviewed_at, review_note
        ) VALUES (
            gen_random_uuid(),
            v_phone,
            v_email,
            v_name,
            v_password_hash,
            'ADMIN'::"UserRole",
            'ACTIVE'::"AccountStatus",
            NOW(),
            NOW(),
            NOW(),
            NULL
        )
        RETURNING id INTO v_user_id;

        RAISE NOTICE 'Administrador criado com sucesso. ID: %', v_user_id;
    END IF;
END $$;
```

> ⚠️ Atenção: no schema atual da aplicação, o campo `phone` é **obrigatório** (`NOT NULL`) e a unicidade é por `[phone, role]`. Não é possível criar um admin sem telefone neste schema. Se precisar de login por email sem telefone, é preciso alterar o schema do Prisma primeiro.

### Opção B — SQL simples com ON CONFLICT

Alternativa mais curta, sem blocos PL/pgSQL:

```sql
-- Substitua os valores antes de executar.
INSERT INTO "User" (
    phone, name, email, password_hash, role, status,
    created_at, updated_at, reviewed_at, review_note
) VALUES (
    '921531066',                                          -- telefone do admin
    'Niosemiro lemos',                                    -- nome
    'lemosniosemiro@gmail.com',                           -- email (ou NULL)
    '$2b$12$COLE_AQUI_O_HASH_GERADO_NO_PASSO_2',          -- hash bcrypt custo 12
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
RETURNING id;
```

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

## Alternativa via script Node

Se preferir não executar SQL manualmente, existe o script:

```powershell
$env:ADMIN_PHONE="900000001"
$env:ADMIN_PASSWORD="SUA_SENHA_FORTE_AQUI"
$env:ADMIN_NAME="Administrador do Sistema"
$env:DATABASE_URL="SUA_LIGACAO_NEON"
npm --prefix gas-expresso/backend run admin:create
```

O script está em `gas-expresso/backend/scripts/create-admin.js` e está registrado como `admin:create` no `package.json` do backend.
