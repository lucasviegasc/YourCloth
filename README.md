# YourCloth

> **Sua moda, do seu jeito.** Plataforma de vestuário baseada em geolocalização para o comércio local.

Projeto Integrador do curso Técnico em Informática — **Instituto Federal do Pará (IFPA), Campus Bragança**.

O YourCloth conecta consumidores a lojas de roupas do próprio bairro, incentivando o comércio local e a
digitalização de pequenos estabelecimentos. Este repositório contém o **site original (protótipo em HTML/CSS/JS)
integrado a um back-end real**: API REST em Node.js/Express, banco PostgreSQL, autenticação JWT e testes automatizados.

| Entrada | Início (cliente) | Painel da loja |
|---|---|---|
| ![Entrada](docs/capturas/01-entrada.png) | ![Início](docs/capturas/02-home.png) | ![Métricas](docs/capturas/09-loja-metricas.png) |

> As capturas são do site integrado, com dados **fictícios** de Bragança-PA. A identidade visual do protótipo
> original foi preservada (veja [docs/ALTERACOES-NO-FRONTEND.md](docs/ALTERACOES-NO-FRONTEND.md)).

## Sumário
1. [Contextualização acadêmica](#1-contextualização-acadêmica)
2. [Funcionalidades](#2-funcionalidades)
3. [Tecnologias](#3-tecnologias)
4. [Arquitetura](#4-arquitetura)
5. [Estrutura do repositório](#5-estrutura-do-repositório)
6. [Como executar](#6-como-executar)
7. [Banco de dados](#7-banco-de-dados)
8. [API](#8-api)
9. [Testes](#9-testes)
10. [Segurança e privacidade](#10-segurança-e-privacidade)
11. [Publicação](#11-publicação)
12. [Equipe](#12-equipe)
13. [Roadmap](#13-roadmap)

## 1. Contextualização acadêmica

**Problema.** Pequenos lojistas de roupas têm pouca visibilidade digital, e o consumidor não encontra com
facilidade o que existe perto de casa: grandes marketplaces concentram a atenção e o comércio de bairro fica
invisível.

**Justificativa.** Uma plataforma local, que mostra só o que está na região do usuário (com retirada na loja ou
entrega), reduz a distância entre quem vende e quem compra e dá ao lojista uma ferramenta simples de catálogo,
estoque e pedidos.

**Objetivo geral.** Desenvolver uma plataforma digital de vestuário baseada em geolocalização que conecte
consumidores a lojas de roupas próximas.

**Objetivos específicos.**
- Mostrar lojas e produtos da região do usuário (GPS com plano B manual).
- Permitir que o lojista gerencie catálogo, estoque, promoções e pedidos.
- Oferecer busca com filtros, favoritos, carrinho, pedidos com acompanhamento e avaliações.
- Fornecer ao lojista métricas simples de vendas.
- Tratar dados pessoais com segurança e em conformidade com os princípios da LGPD.

> Os requisitos (RF1–RF10 e RNF1–RNF10) vêm do artigo do projeto e estão mapeados no
> [protótipo original](docs/LEIA-ME-prototipo-original.md). O relatório do que foi concluído (e do que não foi)
> está em [docs/RELATORIO.md](docs/RELATORIO.md).

## 2. Funcionalidades

**Implementadas e ligadas ao banco de dados**

| Área | O que funciona |
|---|---|
| Contas | Cadastro e login de **cliente** e de **lojista** (JWT), senha com hash bcrypt, permissões por papel |
| Região / geolocalização | GPS do navegador (com autorização) escolhe o bairro; seletor manual; lojas só da região; API de lojas por distância |
| Catálogo | Produtos dinâmicos por região; busca por texto, categoria, tamanho, cor, faixa de preço e nota mínima (no servidor) |
| Recomendação | "Para você": pontuação por categoria (visualizações, compras e lojas favoritas), calculada no servidor |
| Favoritos | Favoritar lojas; aba "Favoritos"; aviso quando a loja favorita lança produto ou promoção |
| Carrinho e pedidos | Carrinho no servidor; entrega ou retirada; **um pedido por loja**; preço e estoque conferidos no banco; pagamento **simulado** (com opção de recusa para demonstrar "tentar novamente") |
| Acompanhamento | Linha do tempo (aguardando → confirmado → preparando → saiu/pronto → entregue ou recusado); avisos dentro do app |
| Avaliações | Só após a entrega, uma por produto de cada pedido |
| Painel da loja | Pedidos (confirmar/recusar/avançar), catálogo (criar/editar/excluir), estoque, promoções, métricas (vendas, ticket médio, conversão, 7 dias, mais vendidos), dados da loja |
| LGPD | Exportar meus dados e excluir minha conta (API) |
| Operação | Swagger em `/api/docs`, migrations, seed de demonstração, Docker, CI |

**Ainda não implementadas** (documentadas como expansão): mapa Leaflet na interface, upload de fotos, pagamento
real, notificações push, recuperação de senha, entre outras — lista completa em [docs/RELATORIO.md](docs/RELATORIO.md).

## 3. Tecnologias

| Camada | Tecnologia |
|---|---|
| Front-end | HTML5, CSS3 e JavaScript puro (o protótipo original, sem framework) |
| Back-end | Node.js 22 + Express 5 |
| Banco | PostgreSQL 16 (driver `pg`, SQL parametrizado) |
| Autenticação | JWT (`jsonwebtoken`) + `bcryptjs` |
| Validação | Zod |
| Segurança HTTP | Helmet (CSP), CORS configurável, `express-rate-limit` |
| Documentação da API | OpenAPI 3 + Swagger UI |
| Testes | `node:test` + Supertest (API/banco); Playwright (navegador) |
| Infra | Docker / Docker Compose, GitHub Actions |
| Mapas (planejado) | Leaflet + OpenStreetMap |

## 4. Arquitetura

O mesmo servidor Express entrega o **site** (pasta `frontend/`) e a **API** (`/api`). Assim não há CORS nem
duas hospedagens para o projeto acadêmico, e o front-end pode ser separado depois (`frontend/js/config.js`).

```mermaid
flowchart LR
  subgraph Navegador
    P[Páginas HTML<br/>index / cliente / loja]
    JS[JS do site<br/>api.js + app-*.js]
    GPS[(navigator.geolocation)]
    P --- JS
    GPS -. posição fica só no navegador .-> JS
  end
  subgraph Servidor["Servidor Node.js (Express)"]
    MW[Middlewares<br/>Helmet · CORS · rate limit<br/>JWT · papéis · validação Zod]
    R[Rotas /api] --> C[Controllers]
    C --> S[Services<br/>checkout · status · avaliação · promoções]
    S --> M[Models<br/>SQL parametrizado]
    ST[Arquivos estáticos<br/>frontend/]
  end
  DB[(PostgreSQL)]
  JS -- "fetch + Bearer JWT" --> MW --> R
  P -- "GET /" --> ST
  M --> DB
  SW[Swagger UI<br/>/api/docs] --- R
```

**Fluxo de uma compra** (o servidor nunca confia no preço enviado pelo navegador):

```mermaid
sequenceDiagram
  actor Cli as Cliente
  participant FE as Site (api.js)
  participant API as API Express
  participant DB as PostgreSQL
  actor Loja as Lojista
  Cli->>FE: Confirmar pedido
  FE->>API: POST /api/cliente/pedidos (JWT)
  API->>DB: BEGIN
  API->>DB: SELECT estoque ... FOR UPDATE
  API->>DB: preços atuais, 1 pedido por loja, baixa de estoque, histórico, aviso
  API->>DB: COMMIT
  API-->>FE: 201 pedidos criados (402 se pagamento simulado recusado)
  Loja->>API: PATCH /api/lojista/pedidos/:id/status
  API->>DB: valida transição, histórico, aviso (devolve estoque se recusar)
  FE->>API: GET /api/cliente/pedidos (a cada 10 s)
  API-->>FE: linha do tempo atualizada
```

Mais detalhes em [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## 5. Estrutura do repositório

```text
YourCloth/
├── frontend/                  # SITE ORIGINAL integrado à API (mesmas páginas, mesmo visual)
│   ├── index.html  cliente.html  loja.html
│   ├── css/estilo.css
│   └── js/  config.js api.js util.js dados.js app-login.js app-cliente.js app-loja.js
├── backend/
│   ├── src/
│   │   ├── config/            # env, conexão, migrações, seed
│   │   ├── routes/            # mapa de rotas
│   │   ├── controllers/       # entrada/saída HTTP
│   │   ├── services/          # regras de negócio (checkout, status, contas...)
│   │   ├── models/            # consultas SQL
│   │   ├── middlewares/       # autenticação, validação, erros, segurança
│   │   └── docs/openapi.js    # especificação Swagger
│   ├── tests/                 # testes automatizados da API e do banco
│   └── package.json
├── database/
│   ├── migrations/            # 001_schema_inicial.sql
│   ├── schema.sql             # esquema completo (gerado das migrations)
│   ├── seed.sql               # dados fictícios de Bragança-PA (gerado)
│   └── tools/                 # geradores de seed.sql e schema.sql
├── docs/                      # arquitetura, API, segurança, deploy, relatório, capturas
├── tests/                     # E2E (navegador) e comparação visual
├── .github/workflows/ci.yml
├── Dockerfile  docker-compose.yml  .env.example  .gitignore
└── README.md
```

## 6. Como executar

### Opção A — Docker (mais simples)
Requer Docker e Docker Compose.
```bash
cp .env.example .env              # edite o JWT_SECRET (32+ caracteres aleatórios)
docker compose up --build
```
Abra **http://localhost:3000**. Na primeira subida o banco é criado e recebe os dados de demonstração.
Documentação da API: http://localhost:3000/api/docs.

> O `docker-compose.yml` foi validado sintaticamente (`docker compose config`), mas **a imagem não foi
> construída nem executada** no ambiente em que o projeto foi gerado (sem daemon Docker). Se algo falhar,
> use a Opção B e abra uma issue.

### Opção B — Node.js + PostgreSQL locais
Requer Node 20+ e PostgreSQL 14+.
```bash
# 1) banco (exemplo; ajuste usuário/senha)
createuser -P yourcloth            # senha: yourcloth
createdb -O yourcloth yourcloth
createdb -O yourcloth yourcloth_test

# 2) configuração
cp .env.example .env               # edite o JWT_SECRET

# 3) back-end
cd backend
npm install
npm run db:migrate                 # cria as tabelas
npm run db:seed                    # dados fictícios de demonstração (APAGA o que houver)
npm start                          # http://localhost:3000
```
Contas de demonstração (senha **`demo1234`**, só com `ENABLE_DEMO=true`):
- cliente: `ana@exemplo.com` — loja: `contato@marealta.example`
- ou use os botões "Entrar como cliente/loja demo" na tela inicial.

**Roteiro de demonstração (3 min):** entre como cliente → escolha "Centro" → busque e filtre → abra o *Vestido Açaí*
→ carrinho → confirme (teste também "simular pagamento recusado") → em outra aba entre como loja → confirme e avance
o status → volte ao cliente (atualiza em até 10 s) → avalie. A loja pode criar um produto em promoção e ver as métricas.

> **Importante:** o site agora precisa do servidor. Abrir `index.html` com duplo clique (`file://`) não funciona mais.

## 7. Banco de dados

PostgreSQL com migrations versionadas em `database/migrations/` (aplicadas por `npm run db:migrate`, que registra
o que já rodou em `schema_migrations`). O esquema completo está em [`database/schema.sql`](database/schema.sql).

```mermaid
erDiagram
  regioes ||--o{ estabelecimentos : "fica em"
  usuarios ||--o| lojistas : "é"
  lojistas ||--|| estabelecimentos : "possui"
  estabelecimentos ||--o{ produtos : "vende"
  categorias ||--o{ produtos : "classifica"
  produtos ||--|| estoque : "tem"
  produtos ||--o{ promocoes : "recebe"
  usuarios ||--o{ favoritos : "marca"
  estabelecimentos ||--o{ favoritos : "é marcada"
  usuarios ||--o| carrinhos : "tem"
  carrinhos ||--o{ carrinho_itens : "contém"
  produtos ||--o{ carrinho_itens : "em"
  usuarios ||--o{ pedidos : "faz"
  estabelecimentos ||--o{ pedidos : "recebe"
  pedidos ||--o{ pedido_itens : "contém"
  pedidos ||--o{ pedido_historico : "registra"
  produtos ||--o{ avaliacoes : "recebe"
  usuarios ||--o{ notificacoes : "recebe"
  produtos ||--o{ produto_visualizacoes : "gera"
```

Decisões de modelagem (detalhes em [docs/ARQUITETURA.md](docs/ARQUITETURA.md)): dinheiro em `NUMERIC(10,2)`;
`CHECK` para status, notas, quantidades e totais (`total = subtotal + frete`); uma promoção ativa por produto
(índice parcial único); itens do pedido guardam nome e preço da época; excluir um produto não apaga o histórico de vendas.

**Dados de demonstração:** `database/seed.sql` recria 6 lojas, 26 produtos, 14 avaliações e 17 pedidos em 4 bairros de
Bragança-PA. Tudo é **fictício** (nomes, CNPJs, endereços, telefones e coordenadas), sem dados pessoais reais e sem
atribuir informações inventadas a estabelecimentos reais.

## 8. API

Documentação interativa (Swagger UI): **`/api/docs`** · especificação: `/api/openapi.json` ·
resumo das rotas em [docs/API.md](docs/API.md).

Autenticação: `POST /api/auth/login` devolve um JWT; envie `Authorization: Bearer <token>`.
Rotas `/api/cliente/*` exigem papel cliente e `/api/lojista/*`, papel lojista (a loja vem sempre da sessão, nunca de
um parâmetro). Erros têm o formato `{ "erro": "mensagem em português", "detalhes": [...] }`.

## 9. Testes

```bash
cd backend && npm test
```
**43 testes** cobrem autenticação, permissões, validação, busca/filtros, geolocalização, carrinho, checkout
(inclusive disputa simultânea pelo último item do estoque), máquina de estados do pedido, avaliações, painel do
lojista, métricas, LGPD e integridade do banco. Também há teste de ponta a ponta em navegador real e comparação
visual com o protótipo original — veja [tests/README.md](tests/README.md).

Os testes da API **apagam as tabelas** do banco de `DATABASE_URL_TEST`: use um banco separado.

## 10. Segurança e privacidade

Resumo (detalhes e limitações em [docs/SEGURANCA-LGPD.md](docs/SEGURANCA-LGPD.md)):
senhas com bcrypt · JWT com expiração · validação de toda entrada (Zod) · SQL sempre parametrizado · permissões por
papel e isolamento entre lojas · preço/estoque decididos no servidor · transações e travas de linha no checkout ·
Helmet/CSP, rate limit nas rotas de login · segredos só em variáveis de ambiente · **CPF e data de nascimento não são
enviados nem armazenados** · a posição do GPS fica no navegador (só é enviada se a API de "lojas próximas" for usada, e nunca é gravada) ·
exportação e exclusão de conta · pagamentos 100% **simulados**.

## 11. Publicação

O GitHub Pages **não** serve para este projeto (não executa Node.js nem PostgreSQL). Use uma hospedagem com
servidor e banco (ex.: Render, Railway ou Fly.io) — passo a passo em [docs/DEPLOY.md](docs/DEPLOY.md). O repositório
publicado no GitHub guarda o código; a hospedagem executa a imagem Docker.

## 12. Equipe

| Papel | Nome |
|---|---|
| Integrantes | _A preencher pela equipe_ |
| Orientador(a) | _A preencher pela equipe_ |
| Curso / turma | Técnico em Informática — IFPA Campus Bragança |

## 13. Roadmap

- [x] Protótipo navegável (HTML/CSS/JS) — fase anterior
- [x] API REST, banco PostgreSQL, autenticação, painel da loja, testes, Docker, CI
- [ ] Mapa com Leaflet/OpenStreetMap na tela de região e na ficha da loja (a API já entrega `lat/lon` e `/lojas/proximas`)
- [ ] Upload de fotos dos produtos (armazenamento de arquivos)
- [ ] Recuperação de senha e confirmação de e-mail
- [ ] Notificações em tempo real (SSE/WebSocket) e push (PWA)
- [ ] Pagamento real (gateway) e PIX por QR Code
- [ ] Estoque por tamanho/cor; promoções agendadas na interface
- [ ] Auditoria de acessibilidade (WCAG 2.1 AA) e testes em dispositivos reais
- [ ] Recomendação com aprendizado sobre o histórico de todos os clientes
