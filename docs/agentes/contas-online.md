# Contas online do Poose Work

A fase 1 cobre login, área de conta, cadastro e reenvio de convite por administrador/suporte, ativação e recuperação por e-mail. O calendário online, a atribuição, os grupos compartilhados e a política de exclusão de usuários ficam para as fases seguintes. O calendário local continua usando a mesma origem, as mesmas chaves e o mesmo banco IndexedDB.

## Desenvolvimento e homologação

1. Use Node 24 e um PostgreSQL de desenvolvimento. Copie `.env.example` para `.env` e preencha `DATABASE_URL`. Execute `npm run api:migrar`.
2. Preencha as variáveis `POOSE_ADMIN_*` e execute `npm run api:criar-admin`. O comando cria exclusivamente o primeiro administrador. Remova `POOSE_ADMIN_SENHA` do ambiente depois do uso.
3. Configure um remetente verificado e uma chave de teste em `POOSE_EMAIL_FROM` e `RESEND_API_KEY`. Execute `npm run api:dev` e `npm run dev -- --port 5180` em terminais separados. Abra `http://localhost:5180/login`. Use `VITE_POOSE_CONTAS=1` para homologar apenas as rotas online.
4. Rode `npm run api:tipos` e `npm run api:test`. O teste exige `TEST_DATABASE_URL`, cria um esquema temporário e captura os e-mails em memória, sem chamar o provedor.

O login usa cookie de sessão HttpOnly. A API armazena hash do token da sessão e hashes PBKDF2 das senhas definitivas e temporárias. Convites expiram após 24 horas e recuperações após 30 minutos. O link leva um token no fragmento da URL. A senha temporária só funciona com esse token, na rota correspondente. A troca invalida a credencial e encerra as sessões na mesma transação.

## Configuração da Cloudflare

Use `server/wrangler.example.toml` como referência. Configure a variável `POOSE_SITE_URL` com a URL completa do frontend (incluindo o subcaminho e a barra final), o binding Hyperdrive com **cache de consultas desativado** e a chave Resend como segredo do Worker. Aplique a migração diretamente ao PostgreSQL com um usuário de migração. Use uma credencial de execução separada e restrita no Hyperdrive.

Sirva a API na mesma origem do frontend ou em um subdomínio do mesmo site HTTPS, como `app.example.com` e `api.example.com`. Configure `VITE_POOSE_API_URL` com a origem da API se usar um subdomínio. O cookie SameSite Strict exige que frontend e API pertençam ao mesmo site. Para usar GitHub Pages com uma API nesse outro subdomínio, configure também um domínio personalizado no frontend.

Antes de disponibilizar a versão online, verifique a licença da Armstrong para o uso pretendido, teste um envio real em homologação e configure a limpeza periódica dos registros expirados em `limites_autenticacao`, `sessoes_login` e `credenciais_temporarias`.

- [PostgreSQL com Hyperdrive](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/)
- [Envio de e-mail com Resend](https://resend.com/docs/api-reference/emails/send-email)
