-- Atualizar admin existente com este telefone
UPDATE "User"
SET "email" = 'lemosniosemiro@gmail.com',
    "name" = 'Niosemiro lemos',
    "passwordHash" = '$2b$12$0t3dNYwie9aA3cbNsk8xReJiFX/97VNoRXupRvXo0bQ.L1HSPJs6a',
    "updatedAt" = now()
WHERE "phone" = '921531066' AND "role" = 'ADMIN';

-- Converter usuário existente (qualquer role não-admin) para admin
UPDATE "User"
SET "role" = 'ADMIN',
    "email" = 'lemosniosemiro@gmail.com',
    "name" = 'Niosemiro lemos',
    "passwordHash" = '$2b$12$0t3dNYwie9aA3cbNsk8xReJiFX/97VNoRXupRvXo0bQ.L1HSPJs6a',
    "status" = 'ACTIVE',
    "updatedAt" = now()
WHERE "phone" = '921531066' AND "role" <> 'ADMIN';

-- Inserir novo admin se não existir nenhum com este telefone
INSERT INTO "User" ("id", "phone", "email", "name", "passwordHash", "role", "status", "createdAt", "updatedAt")
SELECT gen_random_uuid(), '921531066', 'lemosniosemiro@gmail.com', 'Niosemiro lemos',
       '$2b$12$0t3dNYwie9aA3cbNsk8xReJiFX/97VNoRXupRvXo0bQ.L1HSPJs6a', 'ADMIN', 'ACTIVE', now(), now()
WHERE NOT EXISTS (SELECT 1 FROM "User" WHERE "phone" = '921531066');
