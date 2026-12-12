# Arquitetura do YourCloth

## Visão geral
Aplicação em três camadas servida por um único processo Node.js (Express 5):

1. **Apresentação** — o protótipo original (`frontend/`), HTML/CSS/JS puro, sem framework.
2. **API REST** — `backend/src`, organizada em *routes → controllers → services → models*.
3. **Dados** — PostgreSQL 16, esquema versionado em `database/migrations`.

```mermaid
flowchart TB
  subgraph FE["frontend/ (protótipo original)"]
    A[index.html<br/>login/cadastro] --- U[util.js / api.js]
    B[cliente.html] --- U
    C[loja.html] --- U
  end
  subgraph BE["backend/src"]
    MW[middlewares] --> RT[routes] --> CT[controllers] --> SV[services] --> MD[models]
  end
  U -- "fetch /api + JWT" --> MW
  MD --> PG[(PostgreSQL)]
```

| Camada | Responsabilidade | Não deve |
|---|---|---|
| `routes` | declarar caminhos, ligar validação e papéis | conter regra de negócio |
| `controllers` | traduzir HTTP ↔ chamadas | falar com o banco |
| `services` | regras (checkout, transições de status, avaliações, LGPD) e transações | conhecer `req`/`res` |
| `models` | SQL parametrizado e mapeamento para o formato que o front consome | decidir regras |
| `middlewares` | autenticação, papéis, validação Zod, erros, segurança HTTP | — |

## Como o front-end original foi mantido
As funções de desenho (`desenhar...`) continuam síncronas e lendo dados por `lerDado(chave)`. Para chaves que agora
pertencem ao servidor (`lojas`, `produtos`, `avaliacoes`, `pedidos`, `favoritos`, `notificacoes`, `carrinho`,
`pontosCategorias`), `lerDado` devolve um **cache em memória** preenchido por chamadas à API antes de cada tela ser
desenhada. Só os carregamentos e as ações (adicionar ao carrinho, confirmar pedido etc.) viraram `async`.
O JSON da API usa os mesmos nomes de campo que o protótipo já esperava (`lojaId`, `precoPromo`, `criadoEm` em ms...).

## Fluxo de checkout
```mermaid
sequenceDiagram
  actor Cli as Cliente
  participant API
  participant DB as PostgreSQL
  Cli->>API: POST /api/cliente/pedidos {entrega, endereço, pagamento}
  API->>DB: BEGIN
  API->>DB: carrinho do usuário
  API->>DB: SELECT ... FROM estoque FOR UPDATE (ordem fixa por id)
  alt estoque insuficiente
    API-->>Cli: 409 (nada é gravado)
  else ok
    API->>DB: preços atuais + promoção vigente
    API->>DB: 1 pedido por loja + itens + histórico + aviso ao lojista
    API->>DB: baixa de estoque, esvazia carrinho
    alt pagamento simulado recusado
      API->>DB: ROLLBACK
      API-->>Cli: 402 (estoque e carrinho intactos)
    else aprovado
      API->>DB: COMMIT
      API-->>Cli: 201
    end
  end
```

## Máquina de estados do pedido
```mermaid
stateDiagram-v2
  [*] --> aguardando
  aguardando --> confirmado
  aguardando --> recusado
  confirmado --> preparando
  preparando --> saiu: entrega
  preparando --> pronto: retirada
  saiu --> entregue
  pronto --> entregue
  recusado --> [*]
  entregue --> [*]
```
Recusar devolve o estoque. A avaliação só é aceita com o pedido `entregue`.

## Modelo de dados (resumo)
Diagrama ER completo no [README](../README.md#7-banco-de-dados). Decisões:
- Dinheiro em `NUMERIC(10,2)`; `CHECK (total = subtotal + frete)`.
- `usuarios.papel ∈ {cliente, lojista}`; lojista 1—1 estabelecimento.
- `estoque` separado de `produtos`; trava `FOR UPDATE` no checkout evita vender o mesmo item duas vezes (testado com 4 pedidos simultâneos).
- Índice parcial único: no máximo **uma promoção ativa por produto**.
- `pedido_itens` guarda nome e preço da época e `produto_id ON DELETE SET NULL`: excluir produto não apaga o histórico.
- `produto_visualizacoes` alimenta a recomendação e a conversão das métricas.
- Distância por fórmula de Haversine em SQL (sem PostGIS), suficiente para o volume do projeto.

## Decisões e limites conhecidos
- Sincronização entre abas por *polling* de 10 s (no protótipo era o evento `storage`). Tempo real fica para SSE/WebSocket.
- O rate limit usa memória do processo; com várias instâncias seria preciso um repositório compartilhado (ex.: Redis).
- Sem PostGIS: consultas por raio fazem varredura; aceitável para centenas de lojas.
