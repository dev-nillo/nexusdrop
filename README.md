# NexusDrop — Vitrine da Loja

Site estático (HTML) da loja, com catálogo e pedidos no Supabase. Sem frameworks,
sem SDK pesado e sem CDN de fontes/ícones: pensado para celulares e computadores modestos.

## Desenvolvimento local

Abra a pasta em um servidor HTTP local (evite abrir os HTML diretamente com
`file://`, pois a API do Supabase e o cache do navegador podem ser bloqueados).
Com Node.js instalado:

```bash
npx serve .
```

O `serve.json` incluído mantém as URLs `.html?id=...` funcionando e abre
`index.html` na raiz. Depois acesse o endereço mostrado pelo comando,
normalmente `http://localhost:3000`.

## Arquitetura

- `index.html` — vitrine (hero, categorias, busca, ordenação, carrinho e cadastro).
- `produto.html` — página de detalhe do produto (galeria, tamanhos, avaliações com
  fotos, relacionados e barra de compra fixa no celular).
- `assets/nexus-core.js` — cliente REST mínimo do Supabase (`dbGet`, `dbGetCount`,
  `dbInsert`, com timeout de 15 s) e utilitários compartilhados (preço, texto,
  carrinho, toast).
- `assets/nexus.css` — design system da loja (CSS próprio, mobile-first, safe-areas,
  `content-visibility` nos cards e avaliações).
- `assets/icones.svg` — sprite SVG com os ícones da loja.
- `assets/fonts/plus-jakarta-sans-latin.woff2` — fonte variável auto-hospedada
  (~27 KB, subset latin).
- `manifest.json` — manifest PWA básico.
- `serve.json` — configuração do servidor estático local (`npx serve .`).
- `Logo/` — imagens da marca (opcional).

O site publicado fica em `https://dev-nillo.github.io/nexusdrop/`.

## Catálogo e busca

- O catálogo (~17,8 mil produtos) não é baixado inteiro: a vitrine consulta o
  PostgREST do Supabase com paginação (`limit`/`offset`), ordenação (`order`) e
  contagem exata (`Prefer: count=exact`).
- "Ver mais" busca a próxima página no servidor (16 itens no celular, 24 no desktop).
- A busca usa full-text search do PostgreSQL com prefixo (`fts` + `:*`), então
  "fone" encontra "fone"/"fones" sem trazer "telefone". Todos os termos precisam
  aparecer em nome, descrição ou categoria, e funcionam junto com o filtro de categoria.
- Quando a busca exata não retorna nada (erro de digitação, stopwords etc.), entra um
  fallback tolerante: busca por prefixo no servidor e pontuação por semelhança
  (distância de edição) no navegador, sinalizado como "busca aproximada".
- Categorias são derivadas dos produtos (`select=category`, em lotes) e ficam em cache
  no `localStorage`; a última página visitada também é cacheada para primeira pintura rápida.
- Acentos na busca são significativos (limitação do dicionário `portuguese` do
  PostgreSQL): "eletrônicos" e "eletronicos" podem retornar conjuntos diferentes.

As avaliações usam nomes brasileiros gerados de forma determinística no
navegador a partir dos dados públicos da avaliação (id do produto, data, nota
e texto), sem expor dados pessoais de compradores.

## Como publicar no GitHub Pages
1. Crie um repositório **público** no GitHub (ex.: `nexusdrop-loja`).
2. Envie estes arquivos para a branch `main`:
   ```
   git init
   git add .
   git commit -m "Vitrine NexusDrop"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/nexusdrop-loja.git
   git push -u origin main
   ```
3. No repositório: **Settings > Pages**.
4. Em *Source*, escolha **Deploy from a branch** > branch **main** > pasta **/(root)** > **Save**.
5. Em ~1 minuto o site fica em:
   `https://SEU-USUARIO.github.io/nexusdrop-loja/`

## Comportamento offline e dados

- A última página do catálogo, as categorias e o carrinho usam cache local para a
  primeira pintura da página.
- Pedidos são gravados no Supabase quando a rede está disponível e continuam
  sendo enviados por WhatsApp como canal de contingência.
- A chave publicada no HTML é uma chave pública do Supabase. Nunca coloque
  `service_role`, tokens de pagamento ou outras chaves privadas neste projeto.

## Importante
- O painel de administração (**admin/**) e o código do servidor (**api/**)
  **não** fazem parte deste repositório, de propósito.
- A chave que aparece no HTML é a chave **pública** do Supabase
  (projetada para ser pública). A segurança dos dados é garantida pelas
  políticas de acesso (RLS) no banco.
