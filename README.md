# NexusDrop — Vitrine da Loja

Site estático (HTML) da loja, com catálogo e pedidos no Supabase.

## Desenvolvimento local

Abra a pasta em um servidor HTTP local (evite abrir os HTML diretamente com
`file://`, pois módulos externos, o Supabase e o service worker podem ser
bloqueados pelo navegador). Com Node.js instalado:

```bash
npx serve .
```

Depois acesse o endereço mostrado pelo comando, normalmente
`http://localhost:3000`.

## Arquivos
- `index.html`  - vitrine (catálogo, busca, carrinho, checkout por WhatsApp)
- `produto.html` - página de detalhe do produto (galeria, tamanhos, avaliações)
- `assets/nexus.css` - design system da loja (CSS próprio, sem CDN de UI)
- `assets/icones.svg` - sprite SVG com os ícones da loja
- `Logo/`       - imagens da marca (opcional)

O site publicado fica em `https://dev-nillo.github.io/nexusdrop/`.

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

- O catálogo e o carrinho usam cache local para a primeira pintura da página.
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
