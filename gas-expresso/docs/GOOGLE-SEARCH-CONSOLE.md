# Colocar o Gás Expresso na Google — guia completo

Este guia descreve tudo o que é necessário para o site aparecer nos resultados de pesquisa do Google.
O sistema actual é servido por **um único serviço Docker no Render** (frontend React/Vite + backend NestJS + PostgreSQL), no domínio:

```text
https://gas-expresso-api-si07.onrender.com
```

> O Google não indexa instantaneamente. Depois de submeter, a indexação pode levar de **alguns dias a algumas semanas**.
> O que controlamos: ficheiros correctos, páginas públicas acessíveis, sitemap válido, pedido de indexação e monitorização.

---

## 0. O que já está preparado no repositório

Estes ficheiros são copiados automaticamente para a raiz do site no build do frontend (Vite copia tudo de `frontend/public/` para `frontend/dist/`):

| URL pública | Ficheiro no repositório | Função |
| --- | --- | --- |
| `/robots.txt` | `gas-expresso/frontend/public/robots.txt` | Diz ao Google o que pode rastrear e indica o sitemap |
| `/sitemap.xml` | `gas-expresso/frontend/public/sitemap.xml` | Lista as páginas públicas a indexar |
| `/og-image.png` | `gas-expresso/frontend/public/og-image.png` | Imagem de partilha (WhatsApp, Facebook, Google) |
| `/favicon.svg` | `gas-expresso/frontend/public/favicon.svg` | Ícone do site |
| `/google877f8fa2d3f04fac.html` | `gas-expresso/frontend/public/google877f8fa2d3f04fac.html` | Verificação de propriedade do Google Search Console |

Também já está configurado:

- `frontend/index.html`: título, descrição, `robots`, `canonical`, Open Graph, Twitter Card e JSON-LD (`Organization` + `WebSite`).
- `frontend/src/components/Seo.tsx`: actualiza título, descrição, `robots` e `canonical` por rota.
  - Páginas públicas (`/`, `/acesso`, `/seguranca-gpl`, `/registar/*`): `index, follow`.
  - Páginas privadas (`/login`, `/admin`, `/driver`, `/fornecedor`, `/empresa`, `/pedir`, etc.): `noindex, follow`.
- `backend/src/main.ts`: serve os ficheiros estáticos de `frontend/dist`; ficheiros inexistentes com extensão devolvem 404 (já não devolvem a página inicial).
- `backend/src/health.controller.ts`: endpoint `GET /api/v1/health` (usado pelo health check do Render).
- `.github/workflows/ci.yml`: valida build do backend e do frontend a cada push.

> Os ficheiros antigos duplicados na raiz do repositório foram removidos. A **única** cópia oficial é `gas-expresso/frontend/public/`.

---

## 1. Fazer o deploy no Render

1. Na pasta do repositório, confirme as alterações e envie para o GitHub:

   ```powershell
   git status
   git add .
   git commit -m "feat: SEO para Google (robots, sitemap, favicon, meta por rota) e correções de UI"
   git push
   ```

2. O Render faz deploy automático do serviço `gas-expresso-api` (`autoDeployTrigger: commit` no `render.yaml`). Se o serviço não estiver a fazer deploy automático:
   - Render Dashboard → serviço `gas-expresso-api` → **Manual Deploy** → **Deploy latest commit**.
   - Aguarde o estado **Live**.

3. Confirme que o serviço está saudável:

   ```powershell
   Invoke-RestMethod "https://gas-expresso-api-si07.onrender.com/api/v1/health"
   ```

   Resposta esperada: `status = ok`.

4. Se algum dia recriar o serviço no Render e o URL mudar, actualize o novo URL nos seguintes sítios:
   - `frontend/index.html` (canonical, `og:url`, `og:image`, `twitter:image`, JSON-LD)
   - `frontend/public/robots.txt` (linha `Sitemap:`)
   - `frontend/public/sitemap.xml` (todas as `<loc>`)
   - `frontend/src/components/Seo.tsx` (constante `SITE_URL`)
   - `render.yaml` (`CORS_ORIGIN`)

---

## 2. Verificar os ficheiros SEO em produção

Execute no PowerShell (ou abra cada URL no navegador):

```powershell
$base = "https://gas-expresso-api-si07.onrender.com"
foreach ($p in "robots.txt","sitemap.xml","google877f8fa2d3f04fac.html","favicon.svg") {
  $r = Invoke-WebRequest "$base/$p" -UseBasicParsing
  "{0,-40} {1} {2} {3}" -f $p, $r.StatusCode, $r.Headers["Content-Type"], $r.Content.Substring(0, [Math]::Min(60, $r.Content.Length))
}
Invoke-WebRequest "$base/og-image.png" -UseBasicParsing | Select-Object StatusCode, @{n='Content-Type';e={$_.Headers['Content-Type']}}
```

Resultado correcto:

- `/robots.txt` → `200 text/plain` e mostra `User-agent: *` (NÃO o HTML do site).
- `/sitemap.xml` → `200 application/xml` ou `text/xml` e mostra `<?xml`.
- `/google877f8fa2d3f04fac.html` → `200 text/html` e mostra `google-site-verification: google877f8fa2d3f04fac.html`.
- `/favicon.svg` → `200 image/svg+xml`.
- `/og-image.png` → `200 image/png`.

Se algum mostrar a página do site (HTML com `<div id="root">`), o deploy ainda não inclui os ficheiros ou o build falhou. Verifique no Render → **Logs** se o passo `npm run build` do frontend ocorreu sem erros.

Outras verificações úteis:

- Abra `https://gas-expresso-api-si07.onrender.com/` no telemóvel e confirme que carrega bem.
- Confirme que o conteúdo de `/robots.txt` refere o mesmo domínio do site.
- Teste uma rota privada (ex.: `/login`): no DevTools → Elements deve aparecer `<meta name="robots" content="noindex, follow">` (o componente `Seo` altera-a depois do React carregar).

---

## 3. Google Search Console — adicionar e verificar o site

1. Aceda a <https://search.google.com/search-console> com a conta Google da empresa.
2. Clique em **Adicionar propriedade**.
3. Escolha **Prefixo do URL** e introduza exactamente:

   ```text
   https://gas-expresso-api-si07.onrender.com/
   ```

   > Use esta opção enquanto estiver no subdomínio `onrender.com`. A opção "Domínio" (DNS) só funciona com um domínio próprio.
4. No método de verificação, escolha **Ficheiro HTML**:
   - O Google mostra o nome `google877f8fa2d3f04fac.html`.
   - Confirme que `https://gas-expresso-api-si07.onrender.com/google877f8fa2d3f04fac.html` devolve o texto de verificação (passo 2).
   - Clique em **Verificar**.
5. Se der erro "Não foi possível obter o ficheiro":
   - Confirme que o deploy terminou e que abriu o URL numa janela anónima.
   - Aguarde 1–2 minutos e tente novamente.
   - Em último caso, use o método **Tag HTML** (adicione a tag dentro de `<head>` em `frontend/index.html`), faça deploy e verifique.

Depois de verificado, o domínio fica listado na conta.

---

## 4. Enviar o sitemap

1. Search Console → propriedade `https://gas-expresso-api-si07.onrender.com/` → menu **Sitemaps**.
2. Em "Adicionar um novo sitemap", introduza:

   ```text
   sitemap.xml
   ```

   (o Google completa com `https://gas-expresso-api-si07.onrender.com/sitemap.xml`).
3. Clique em **Enviar**.
4. O estado deve ficar **Êxito** ao fim de alguns minutos/horas.
   - Se ficar "Não foi possível obter", confirme o passo 2 e volte a enviar.

O sitemap lista apenas páginas públicas:

- `/`
- `/acesso`
- `/seguranca-gpl`
- `/registar/customer`
- `/registar/driver`
- `/registar/empresa`

---

## 5. Pedir a indexação das páginas principais

O Google pode demorar semanas a descobrir páginas só pelo sitemap. Para acelerar:

1. Search Console → **Inspecção de URL** (barra superior).
2. Cole cada URL pública, uma de cada vez:

   ```text
   https://gas-expresso-api-si07.onrender.com/
   https://gas-expresso-api-si07.onrender.com/acesso
   https://gas-expresso-api-si07.onrender.com/seguranca-gpl
   https://gas-expresso-api-si07.onrender.com/registar/customer
   https://gas-expresso-api-si07.onrender.com/registar/driver
   https://gas-expresso-api-si07.onrender.com/registar/empresa
   ```

3. Clique em **Testar URL ao vivo** e confirme:
   - "O URL está disponível para o Google" (não bloqueado por robots).
   - "A indexação é permitida" (sem `noindex`).
   - "Não foram encontrados problemas" em dados estruturados.
4. Se estiver tudo correcto, clique em **Pedir indexação**.

> Não repita "Pedir indexação" várias vezes no mesmo dia para o mesmo URL — há limite de pedidos e não acelera mais do que uma vez.

### Verificar páginas privadas

Repita a inspecção para `https://gas-expresso-api-si07.onrender.com/login`:

- Deve indicar **"A indexação não é permitida: excluído por meta tag 'noindex'"** ou estar bloqueado por `robots.txt`. É o comportamento desejado.

---

## 6. Ferramentas complementares (recomendado)

- **Teste de resultados enriquecidos (Rich Results)**: <https://search.google.com/test/rich-results>
  - Teste `https://gas-expresso-api-si07.onrender.com/` para validar o JSON-LD (`Organization` e `WebSite`).
- **PageSpeed Insights**: <https://pagespeed.web.dev/>
  - Introduza o URL da página inicial e corrija pontos críticos de desempenho/acessibilidade se aparecerem.
- **Bing Webmaster Tools** (opcional): <https://www.bing.com/webmasters>
  - Pode importar a propriedade directamente do Google Search Console.
- **Google Business Profile** (opcional, importante para pesquisa local/perto de Angola): <https://business.google.com/>
  - Crie o perfil da empresa "Gás Expresso" com o mesmo nome, logótipo e website.

---

## 7. Verificar o resultado no Google

1. Depois de alguns dias, pesquise no Google:

   ```text
   site:gas-expresso-api-si07.onrender.com
   ```

   Deve mostrar as páginas públicas indexadas.

2. No Search Console acompanhe:
   - **Indexação → Páginas**: quantas páginas estão indexadas e quais foram excluídas (e porquê).
   - **Experiência → Core Web Vitals**.
   - **Sitemaps**: estado do sitemap.
   - **Remoções** (não usar salvo necessidade).

3. Erros comuns e significado:
   - **"Detetada, mas não indexada no momento"** → normal nos primeiros dias/semanas; aguardar.
   - **"Rastreada, mas não indexada"** → conteúdo ainda pouco relevante ou duplicado; melhorar textos únicos, links internos e aguardar.
   - **"Excluída por noindex"** → esperado nas páginas privadas; se aparecer numa página pública, verifique o `Seo.tsx`.
   - **"Bloqueada por robots.txt"** → esperado em `/api/` e rotas privadas.
   - **"Não encontrada (404)"** → links antigos; corrigir ou remover.

---

## 8. Domínio próprio (opcional, mas recomendado)

Um domínio próprio (ex.: `gas-expresso.ao`) passa mais credibilidade no Google e nas partilhas.

1. Compre o domínio e crie no Render, no serviço `gas-expresso-api`, **Settings → Custom Domains** → adicione o domínio.
2. No painel DNS do registador, crie os registos indicados pelo Render (normalmente `CNAME` para o domínio `*.onrender.com`).
3. Aguarde a emissão automática do certificado HTTPS (Render faz isto sozinho).
4. Actualize o URL em **todos** estes locais:
   - `frontend/index.html` (canonical, `og:url`, `og:image`, `twitter:image`, JSON-LD)
   - `frontend/public/robots.txt` (`Sitemap:`)
   - `frontend/public/sitemap.xml` (todas as `<loc>`)
   - `frontend/src/components/Seo.tsx` (`SITE_URL`)
   - `render.yaml` (`CORS_ORIGIN`)
5. Faça deploy, confirme os ficheiros no novo domínio (passo 2) e:
   - Adicione o novo domínio no Search Console como **Domínio** (verificação por DNS) ou **Prefixo do URL**.
   - Envie o sitemap do novo domínio e peça indexação da página inicial.
   - Mantenha o URL antigo acessível durante uns tempos; o `canonical` novo indica ao Google qual é a versão oficial.

---

## 9. Quando adicionar novas páginas públicas

Sempre que criar uma nova página pública (ex.: `/areas`):

1. Adicione a rota em `frontend/src/app/routes.tsx`.
2. Adicione a entrada correspondente em `PUBLIC_PAGES` no `frontend/src/components/Seo.tsx` (título e descrição próprios).
3. Adicione o URL em `frontend/public/sitemap.xml`.
4. Confirme que `frontend/public/robots.txt` não bloqueia essa rota.
5. Faça deploy e, no Search Console, use **Inspecção de URL → Pedir indexação** e volte a enviar o sitemap.

---

## 10. Checklist final

- [ ] Deploy no Render concluído com estado **Live**
- [ ] `GET /api/v1/health` devolve `status: ok`
- [ ] `/robots.txt`, `/sitemap.xml`, `/og-image.png`, `/favicon.svg` e `/google877f8fa2d3f04fac.html` devolvem 200 com o conteúdo correcto
- [ ] Propriedade adicionada e verificada no Google Search Console
- [ ] Sitemap enviado com estado **Êxito**
- [ ] Home, `/acesso` e `/seguranca-gpl` testadas com "Testar URL ao vivo" sem erros
- [ ] Indexação pedida para as páginas públicas
- [ ] Páginas privadas com `noindex` (verificado em `/login`)
- [ ] Teste de Rich Results sem erros no JSON-LD
- [ ] `site:gas-expresso-api-si07.onrender.com` devolve páginas após alguns dias
