# API REST — resumo

Base: `/api`. Documentação interativa e completa (esquemas, exemplos, códigos): **`/api/docs`**; JSON: `/api/openapi.json`.
Autenticação: `Authorization: Bearer <JWT>` obtido em `POST /api/auth/login`. Erros: `{ "erro": "...", "detalhes": [...] }`.

## Públicas
| Método | Rota | Descrição |
|---|---|---|
| GET | `/saude` | verificação de saúde (inclui banco) |
| GET | `/config` | opções públicas (frete, modo demo) |
| GET | `/regioes`, `/categorias` | bairros e categorias |
| GET | `/lojas` | lojas (filtro por região) |
| GET | `/lojas/proximas?lat&lon&raio` | lojas por distância (Haversine); a posição não é gravada |
| GET | `/lojas/:id` | detalhe da loja |
| GET | `/produtos` | busca: `q`, `regiao`, `categoria`, `tamanho`, `cor`, `precoMin`, `precoMax`, `notaMin`, `lojaId`, paginação |
| GET | `/produtos/:id`, `/produtos/:id/avaliacoes` | detalhe e avaliações |
| POST | `/produtos/:id/visualizacao` | registra visualização (login opcional) |

## Autenticação
| Método | Rota | Descrição |
|---|---|---|
| POST | `/auth/cadastro/cliente` | cria cliente (senha ≥ 8) |
| POST | `/auth/cadastro/loja` | cria lojista + estabelecimento |
| POST | `/auth/login` | devolve token e sessão (limite de tentativas) |
| GET | `/auth/eu` | usuário atual |
| POST | `/auth/demo` | login de demonstração — só com `ENABLE_DEMO=true` |
| POST | `/demo/resetar` | recarrega o seed — só com `ENABLE_DEMO=true` |

## Cliente (`/cliente/*`, papel cliente)
| Método | Rota | Descrição |
|---|---|---|
| GET | `/carrinho` | carrinho |
| POST | `/carrinho/itens` | adiciona item (valida estoque) |
| PATCH | `/carrinho/itens/:itemId` | altera quantidade |
| DELETE | `/carrinho` | esvazia |
| GET / PUT / DELETE | `/favoritos`, `/favoritos/:lojaId` | favoritar lojas |
| GET | `/pedidos`, `/pedidos/:id` | pedidos do cliente |
| POST | `/pedidos` | checkout (um pedido por loja; 402 se pagamento simulado recusado; 409 sem estoque) |
| POST | `/pedidos/:id/avaliacoes` | avalia itens de pedido entregue |
| GET / POST | `/notificacoes`, `/notificacoes/lidas` | avisos |
| GET | `/recomendacoes` | pontuação por categoria |
| PATCH | `/perfil` | nome, telefone, região |
| GET | `/meus-dados` | exporta os dados do titular (LGPD) |
| DELETE | `/conta` | exclui a conta (exige senha) |

## Lojista (`/lojista/*`, papel lojista; a loja vem da sessão)
| Método | Rota | Descrição |
|---|---|---|
| GET | `/pedidos` | pedidos da loja |
| PATCH | `/pedidos/:id/status` | avança/recusa (transições validadas) |
| GET / POST | `/produtos` | lista / cria (com estoque) |
| PUT / DELETE | `/produtos/:id` | edita / exclui (só da própria loja) |
| GET / POST | `/promocoes` | lista / cria |
| DELETE | `/promocoes/:id` | encerra |
| GET | `/metricas?tz=` | vendas, ticket médio, conversão, 7 dias, ranking |
| GET / PATCH | `/loja` | dados da loja |

Códigos usuais: 400 validação · 401 sem/ token inválido · 403 papel/posse · 404 · 409 conflito/estoque · 402 pagamento recusado (simulado) · 429 limite de tentativas.
