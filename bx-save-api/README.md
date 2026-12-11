# BX-SAVE API (Cloudflare Worker + D1)

Backend inicial do BX-SAVE para o catálogo público do BX-GAMES.

## O que já está implementado

- `GET /health`: verificação simples do serviço.
- `GET /api/saves?gameId=...`: consulta somente registros aprovados; aceita filtros `q`, `cusa`, `region`, `version` e `progress`.
- `POST /api/contributions`: recebe metadados e link HTTPS de uma fonte autorizada; valida os campos e registra a contribuição como `pending`.
- CORS limitado ao domínio do BX-GAMES e a origens extras explicitamente configuradas em `ALLOWED_ORIGINS`.
- Limite de corpo, validação de CUSA/região/progresso, campo honeypot, limite de cinco contribuições por endereço de rede/dia (chave SHA-256 rotativa diária) e respostas sem exposição de erros internos.
- Nenhuma contribuição aparece publicamente antes da revisão.

## Banco D1

Crie um banco D1 chamado `bx-save-db` e aplique `schema.sql`. Vincule o banco ao Worker com o nome de binding **BX_SAVE_DB**.

O Worker espera:
- Binding D1: `BX_SAVE_DB`
- Variável opcional: `ALLOWED_ORIGINS` (origens separadas por vírgula; o domínio oficial já está permitido)

## Publicação

1. Crie um Worker chamado `bx-save-api` na sua conta Cloudflare.
2. Configure o binding D1 `BX_SAVE_DB` apontando para o banco criado.
3. Publique `worker.js` como módulo ES.
4. Acesse `https://SEU-WORKER.workers.dev/health` e confirme `{"ok":true,...}`.
5. No arquivo `bx-save-config.js` do BX-GAMES, defina `window.BX_SAVE_API_URL` com a URL base do Worker, sem barra no final.

A configuração do recurso Cloudflare e a publicação ainda não foram executadas nesta etapa.

## Revisão de contribuições

As contribuições chegam em `status='pending'`. Antes de aprovar, confirme a legitimidade da fonte, correspondência do jogo, CUSA, região, versão, estrutura/compatibilidade e integridade. Não conclua compatibilidade apenas pelo CUSA.

Para aprovar uma contribuição revisada no D1 Console, copie os metadados para `saves` e marque a contribuição como aprovada. Exemplo (substitua o ID e execute somente após revisar):

```sql
INSERT INTO saves (
  id, contribution_id, game_id, game_title, title, description, cusa, region,
  game_version, progress, progress_label, source_url, source_label,
  compatibility, instructions, integrity, status
)
SELECT
  lower(hex(randomblob(16))), id, game_id, game_title, title, description, cusa, region,
  game_version, progress, progress_label, source_url, source_label,
  compatibility, instructions, 'Revisada manualmente', 'approved'
FROM contributions
WHERE id = 'ID_DA_CONTRIBUICAO' AND status = 'pending';

UPDATE contributions
SET status = 'approved', reviewed_at = CURRENT_TIMESTAMP
WHERE id = 'ID_DA_CONTRIBUICAO' AND status = 'pending';
```

Para rejeitar:
```sql
UPDATE contributions
SET status = 'rejected', reviewed_at = CURRENT_TIMESTAMP, review_note = 'Motivo da rejeição'
WHERE id = 'ID_DA_CONTRIBUICAO' AND status = 'pending';
```

## Escopo e segurança

Esta primeira versão aceita somente metadados e links HTTPS para fontes legítimas/autorizadas. Não recebe nem hospeda arquivos de save. Não automatiza acesso a contas, não contorna proteção de plataforma e não distribui conteúdo sem autorização. A biblioteca é gratuita e a consulta pública não exige login.

Antes de abrir contribuições ao público em escala, adicione proteção antiabuso (por exemplo, Turnstile validado no servidor e/ou rate limiting) e defina uma rotina de revisão. Não coloque tokens administrativos no frontend.
