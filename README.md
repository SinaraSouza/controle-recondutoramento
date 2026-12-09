# Controle de Recondutoramento

Acompanhamento de Recondutoramento por parte da Regional.

## Estrutura técnica

- Interface: HTML, CSS e JavaScript estáticos.
- Hospedagem e API: Vercel.
- Código-fonte: GitHub.
- Banco de dados: Neon PostgreSQL.
- API: funções Node.js na pasta `/api`.

## Configuração

A integração Neon/Vercel deve disponibilizar `DATABASE_URL` como variável de ambiente sensível nos ambientes Production e Preview.

A dependência `@neondatabase/serverless` é instalada durante o deploy a partir de `package.json`.

## Teste de conexão

Após um deploy bem-sucedido, abra:

`/api/health`

Uma resposta com `ok: true` e `database: "connected"` confirma que a função conseguiu consultar o banco.

## Banco de dados

O esquema inicial está em `db/schema.sql`. Ele deve ser aplicado uma única vez no banco Neon de produção, após conferência. Não execute em bancos que contenham dados que precisem ser preservados sem revisar a migração.

## Segurança e próximos passos

- Não colocar credenciais no código ou no navegador.
- Implementar sessão/autenticação e validação de papel no servidor antes de expor operações de leitura ou escrita.
- Papéis previstos: `admin`, `editor` e `viewer`.
- Não habilitar cadastro público de usuários sem fluxo de aprovação.
- Migrar dados de navegador somente após exportação e validação.
