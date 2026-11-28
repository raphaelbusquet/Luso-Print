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
