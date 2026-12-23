# Alvedrio

Acervo de recursos digitais de Segundo Almeida e LMX Soluções Digitais. A aplicação reúne catálogo, busca, favoritos, biblioteca, assinaturas e painéis de cliente, autor e administrador.

## Arquitetura

- **Netlify** hospeda a interface React e as funções de borda. O gateway mantém a API na mesma origem do navegador. O Worker também é acessível publicamente e valida sessões, origem de operações e limites de acesso.
- **Cloudflare Workers** executa a API. Um **Durable Object com SQLite** mantém a base relacional privada e suas transações. O projeto utiliza essa opção porque a conta atingiu o limite de bancos D1.
- **Cloudflare R2** armazena arquivos e capas enviados. Os arquivos privados são entregues por links temporários de uso único, após verificação de acesso.
- As compras, cobranças e repasses são **simulados**. Nenhum pagamento real é processado sem a integração de um provedor.

O banco é exclusivo do Alvedrio. Dentro dele, a API restringe dados por usuário e papel. As contas de autores do catálogo inicial não possuem senha e não podem entrar. O administrador pode promover contas cadastradas.

## Desenvolvimento local

Requer Node.js 24 e npm.

```bash
npm ci
npm run dev
```

Abra `http://127.0.0.1:5173`. Na primeira execução, o servidor cria credenciais locais aleatórias em `.local-bootstrap.json`, ignorado pelo Git. O terminal informa a senha administrativa local. Reinicie o servidor após alterar o código do Worker.

## Verificações

```bash
npm run typecheck
npm test
npm run test:worker
npm run build
```

Os testes de Worker usam o runtime local da Cloudflare e armazenamento isolado. Para testar a interface em cinco larguras e o painel móvel, instale Chromium e execute `CHROMIUM=/caminho/do/chromium node tests/responsive.mjs` após os builds. O teste grava capturas temporárias em `/tmp`.

## Publicação

O frontend é compilado por `npm run build` e publicado pelo Netlify. A função de borda precisa da variável de ambiente `ALVEDRIO_API_ORIGIN` com o endereço HTTPS do Worker.

O Worker é compilado com `npm run build:worker`. A configuração está em `wrangler.jsonc`. No ambiente Cloudflare, configure os segredos `ADMIN_EMAIL` e `ADMIN_PASSWORD_HASH`. O hash usa PBKDF2 SHA-256 com 100.000 iterações, no formato `saltHex:hashHex`, com salt textual. Configure `ALLOWED_ORIGIN` com a origem pública exata. O administrador inicial é criado somente na primeira inicialização do banco. Guarde as credenciais fora do repositório.

A política CSP da página usa nonce por resposta e `strict-dynamic`. Scripts externos sem nonce ficam bloqueados. O código não injeta selo de terceiros. Configurações de pós-processamento da plataforma também devem ser verificadas ao publicar.

## Operação

A migração inicial e a carga do catálogo são executadas atomicamente na primeira inicialização do objeto. Novas migrações devem ter versões próprias. A base usa SQLite de Durable Objects e pode utilizar a recuperação pontual oferecida pela Cloudflare. Planeje também exportações e testes de restauração antes de operações comerciais reais.

A aplicação é adequada à demonstração funcional. Pagamentos reais exigem integração com provedor, confirmação por webhook autenticado e revisão dos fluxos financeiros e de privacidade.

## Acesso de demonstração

Na tela de entrada, selecione Cliente, Autor ou Administrador para preencher as credenciais de demonstração e confirme em Entrar. Cada navegador recebe um espaço isolado, separado da produção, com duração de 24 horas. Os arquivos de demonstração usam um prefixo próprio no R2 e são removidos ao expirar o espaço. Contas reais continuam usando o formulário normal.

Execute também `npm run test:demo` para verificar o isolamento e os perfis.
