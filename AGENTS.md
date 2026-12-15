# LusoPrint — instruções para o agente (Codex)

Site da loja lusoprint.com: Vite + React + TypeScript, dados no Supabase, publicado pela Vercel.

## Antes de mexer em produtos

Leia `CLAUDE.md` (guia completo de produtos em `src/data/shop.ts`).
Para adicionar um produto, siga o passo a passo de `.claude/commands/adicionarproduto.md`.

## Como publicar no site (deploy)

O deploy é automático: **todo push na branch `main` vai para o ar em lusoprint.com** em 1–2 minutos.
Não existe comando de deploy nem CLI da Vercel para rodar.

Sempre nesta ordem:

1. `git pull` — pegar as mudanças mais recentes antes de começar.
2. Fazer as alterações pedidas.
3. `npm run build` — tem que terminar com `✓ built`. Se der erro, corrigir antes de seguir.
   (O aviso de "chunks larger than 500 kB" é normal, pode ignorar.)
4. Mostrar para a pessoa um resumo do que mudou e **pedir confirmação antes de publicar**.
5. `git add` só dos arquivos alterados, `git commit -m "<descrição curta em português>"`, `git push`.
6. Avisar que em ~2 minutos está no ar em https://lusoprint.com

## Regras

- Fotos novas em `public/assets/`: correr `npm run images` (precisa de `brew install webp`) e usar no código o
  caminho `.webp` que ele cria ao lado do original. PNG direto no site pesa 2 MB por foto e deixa a loja lenta.
- SEO: título e descrição de cada página pública estão em `src/seo/meta.ts`; página pública nova entra lá
  (o build gera o sitemap a partir dessa lista).

- Nunca commitar o `.env` (já está no `.gitignore`). Ele precisa existir na pasta para o site rodar localmente.
- Nunca usar `git push --force` nem reescrever histórico.
- Não mexer em `supabase/` (funções e banco) sem pedido explícito.
- Banco: toda mudança de tabela/política vira um ficheiro novo em `supabase/migrations/` (nunca editar um antigo).
  Aplicar com `supabase db query --linked -f supabase/migrations/<ficheiro>.sql`.
- Quem é admin está na tabela `admins` (não no código). As políticas RLS usam `is_admin()`.
- Funções no ar com nome diferente da pasta: `quick-worker` = `functions/notify-order-status`,
  `swift-action` = `functions/notify-stock` (mapeado em `supabase/config.toml`).
  Deploy: `supabase functions deploy <slug> --use-api`.
- Para ver o site localmente antes de publicar: `npm run dev` e abrir o endereço que aparecer.
- Se o push for recusado por mudanças remotas: `git pull --rebase` e depois `git push`.

## Checkout e pagamentos

- O cesto leva para `/checkout`. O servidor (`supabase/functions/checkout`) recalcula o total e confere os preços
  contra `/catalog.json`, que o build gera a partir de `src/data/shop.ts`, `src/data/index.ts` e `src/lib/blackFriday.ts`.
  Mudar preço/promoção nesses ficheiros e publicar já basta.
- Produtos que não estão no catálogo (ex.: Natal, variantes) são aceites com o preço do site, mas o pedido aparece
  no admin com "conferir preço".
- Para uma nova promoção no estilo Black Friday, mudar `BLACK_FRIDAY_WINDOW` e as percentagens em `src/lib/blackFriday.ts`.
- Métodos de pagamento e dados de MB WAY/IBAN são secrets do Supabase (não estão no código):
  `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `MBWAY_PHONE`, `BANK_IBAN`, `BANK_HOLDER`,
  `ORDER_NOTIFY_EMAIL`. Sem nenhum método o site volta ao botão do WhatsApp. MB WAY só aparece para Portugal.
- Newsletter → Resend (`sync-resend-contact`) usa `RESEND_CONTACTS_API_KEY` (chave Full access); a `RESEND_API_KEY`
  é só de envio e o Resend recusa-a nos contactos (401 restricted_api_key).
- Fluxo de avisos (`_shared/shop-notify.ts`): a loja (e-mail `ORDER_NOTIFY_EMAIL` + Telegram `TELEGRAM_BOT_TOKEN`
  e `TELEGRAM_CHAT_ID`, vários ids separados por vírgula) só é avisada quando há algo a fazer:
  cartão → quando o `stripe-webhook` confirma (encomenda já em "Pago"); MB WAY/transferência → quando o cliente
  carrega em "Já fiz o pagamento" na página da encomenda (ação `claim`, grava `orders.payment_claimed_at`;
  continua "Por pagar" até o admin marcar pago). Marcar pago (Stripe ou admin) envia ao cliente
  "Pagamento confirmado" pelo gatilho `order-status-changed` → `notify-order-status`.
- Telegram: o aviso "cliente diz que pagou" leva o botão "✅ Confirmo o recebimento" → função `telegram-webhook`
  (verify_jwt=false; aceita só o cabeçalho secreto derivado do token e cliques de ids em `TELEGRAM_CHAT_ID`)
  marca pago e regista "Telegram · Nome" no histórico. O webhook do bot é registado sozinho (`ensureWebhook`).
- Portes = tabela CTT Expresso no banco (`shipping_zones`, `shipping_rates`, `shipping_countries`,
  `shipping_settings`; migration `20261201120000_shipping_ctt.sql`). Preços guardados SEM IVA; o checkout
  usa o domicílio mais barato para o peso, soma `vat_pct` e arredonda para cima a `round_up_to`.
  Portugal e Espanha escolhem a zona pelo código postal (Madeira 90–94, Açores 95–99; Baleares/Canárias/
  Ceuta/Melilha). Portes grátis = `shipping_zones.free_over_eur` (só `PTC`, hoje €90 — igual ao banner).
  Madeira/Açores: `shipping_zones.fixed_eur` (€12 fixos). Estrangeiro = só Expresso (decisão de 01/12/2026).
  As zonas do Correio Registado Internacional (`POST_EU`/`POST_RM`/`POST_US`, sem IVA, ≤2 kg) existem mas estão
  com `active = false`; se ativas, o checkout compara com o Expresso e cobra o mais barato.
  Os CTT mudam a tabela todos os anos (a de 2026 vale até 31/12/2026): repetir a recolha em
  appserver.ctt.pt/SSC_SelfServiceContract/PriceTable e gerar nova migration.
- Produtos: TUDO o que se põe no cesto tem de estar em `src/data/catalog.ts` (loja, Beauty, Natal em
  `src/data/natal.ts`, variantes como `familia-funko-2p`, `kit-nail-master-15`, `letreiro-custom-23`).
  Produto novo fora dessa lista = preço não conferido no checkout (fica "conferir preço") e sem peso.
  O `/catalog.json` leva preços, pesos e a lista; a função `checkout` copia-a para a tabela `products`
  a cada publicação (ou "Atualizar do site" na aba Produtos). Peso padrão em `src/data/weights.ts`;
  o peso corrigido no admin (`products.weight_override_g`) tem prioridade nos portes.
- Aba Produtos do admin (migration `20261207100000_products_editable.sql`):
  - **Editar** um produto da loja grava por cima do código `price_override`, `description_override` e
    `images_override` (fotos no bucket público `product-images`). A loja (`src/lib/liveProducts.ts`,
    `useShopProducts()`) aplica-as ao abrir e o checkout confere o preço por elas. O código continua a ser a base:
    mudar o preço em `shop.ts` não aparece no site enquanto houver `price_override` (o ↺ no admin volta ao do site).
  - Beauty & Formação (`/beauty`, `src/lib/liveBeauty.ts`): os 4 produtos com preço fixo têm preço, descrição e fotos
    editáveis (`universo_id = 'beauty'`, que NÃO é secção da loja); Kit Nail por kit/tamanho, broca extra e
    personalização só o preço (a página do Kit Nail lê-os por `useNailKitPrices()`).
  - Produtos com preço por opções/tamanhos (`priceFrom`, Funko) e variantes (Natal, letreiros) só têm
    descrição/fotos ou peso editáveis; o preço deles muda-se no código.
  - **+ Novo produto** cria uma linha `source = 'admin'` (só no banco) numa secção (`universo_id`). Aparece primeiro
    nessa secção da loja, sem opções de cor. "Visível na loja" desligado tira-a do site e do checkout.
  - Um gatilho impede o admin de mudar nome/preço/fotos do código de um produto do site (só os campos *_override).
- Textos novos do checkout usam `t()`; faltam traduções em `src/i18n/messages.json`.

## Newsletter

- Tabela `newsletter` (estado, origem, data do consentimento). Só entra quem marcou a caixa (formulário ou checkout).
- Cada inscrição/cancelamento sincroniza com os Contatos do Resend (função `sync-resend-contact`, chamada por gatilho).
  Quem cancela pelo link do e-mail volta como "Cancelado" (função `resend-webhook`).
- Campanhas: escrever e enviar em resend.com → Broadcasts. Secrets: `RESEND_SEGMENT_ID` (opcional), `RESEND_WEBHOOK_SECRET`.

## Materiais e cores

- Desde 07/12 as cores são as reais das bobinas (ex.: `jade white`, nome em minúsculas, `hex` pode ter várias
  cores separadas por vírgula). Entram sozinhas quando a app Filamentos regista ou muda a cor de uma bobina
  (gatilho `filament_spools_ensure_color`); "+ Nova cor" no admin cria uma cor num material sem bobina.
  Migration `20261207180000_cores_reais.sql` apagou as 12 cores genéricas e os pares antigos.
- Aba Materiais: uma linha por material, só com as cores que existem nele (`material_colors`).
- Cada produto escolhe as cores no admin (Produtos → Editar → Cores): `products.color_options`
  (`[{ color, materials }]`, a primeira vem selecionada). Sem escolha (null), a loja usa `colorOptions` de
  `src/data/shop.ts` (lista antiga com cores genéricas, a substituir produto a produto).
- O peso com caixa também se muda no Editar (o mesmo `weight_override_g` da lista).

## Acesso ao admin (código de 6 dígitos)

- O admin pede um código de uma app de autenticação (TOTP). Na primeira entrada mostra um QR code para ativar.
- O banco só deixa ver/alterar dados de admin com o código verificado (`is_admin()` exige `aal2`).
- Perdeu o telemóvel: apagar o fator da pessoa e ela ativa de novo na próxima entrada:
  `delete from auth.mfa_factors where user_id = (select id from auth.users where email = '<email>');`

## Filamentos (app no iPhone)

- `lusoprint.com/filamentos` (`src/pages/FilamentsPage.tsx`, `src/components/filaments/`), só para admins (com o código de 6 dígitos).
  No iPhone: Safari → Partilhar → Adicionar ao ecrã principal (manifesto `public/filamentos.webmanifest`).
- Banco: `filament_spools` (uma linha por bobina, código `F0001`… na etiqueta QR), `filament_movements` (histórico),
  `filament_settings.min_available_g` (mínimo para contar como em stock, 100 g), vista `filament_stock`, fotos no bucket
  `filament-photos`. Operações só pelas funções `filament_receive` (chegada de N bobinas) e `filament_move`
  (usar gramas / corrigir / acabou). Migration `20261207120000_filaments.sql`.
- Um gatilho atualiza `material_colors.available` de cada material × cor que tenha bobinas registadas
  (total restante ≥ mínimo). Pares sem bobinas continuam manuais na aba Materiais. Quando um par volta a ficar
  disponível, o webhook `swift-action` (notify-stock) avisa quem pediu aviso de stock.
- Etiquetas: no telemóvel saem num PDF (18 por A4, 3 × 6, QR em vetor, `labelsPdf.ts`) aberto na partilha, porque
  a app do ecrã principal não imprime a página. O ecrã Etiquetas imprime várias de uma vez; `label_printed_at`
  marca as já impressas (migration `20261207200000_filament_label_printed.sql`).
- O QR leva `https://www.lusoprint.com/filamentos/F0001`: a câmara do iPhone também abre a bobina direto.
- `vercel.json` permite a câmara só no próprio site (`camera=(self)`).
