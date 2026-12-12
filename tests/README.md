# Testes

| Camada | Onde | Como rodar | O que cobre |
|---|---|---|---|
| API + banco | `backend/tests/*.test.js` | `cd backend && npm test` | autenticação, permissões, validação, busca/filtros, geolocalização, carrinho, checkout (preço do banco, estoque, concorrência), status do pedido, avaliações, painel do lojista, métricas, integridade do banco |
| Navegador (E2E) | `tests/e2e/fluxo.e2e.js` | veja abaixo | cliente demo compra → loja confirma/entrega → cliente avalia → loja cria produto em promoção → métricas |
| Comparação visual | `tests/e2e/comparar-visual.js` | veja abaixo | % de pixels diferentes entre o protótipo original e o site integrado |

**Atenção:** os testes da API **apagam e recriam todas as tabelas** do banco apontado por
`DATABASE_URL_TEST`. Use um banco separado do de desenvolvimento
(`createdb yourcloth_test`).

## API + banco
```bash
cd backend
npm install
createdb yourcloth_test            # ou crie pelo seu cliente PostgreSQL
npm test
```

## E2E (navegador)
```bash
# 1) suba o servidor com o seed e ENABLE_DEMO=true (ver README principal)
# 2) em outro terminal:
cd tests/e2e
npm install && npx playwright install chromium
CAPTURAS_DIR=./capturas npm run e2e        # BASE_URL=http://localhost:3000 por padrão
```
O E2E altera o banco (cria pedidos e um produto): rode `npm run db:seed` no `backend/` antes de repetir.
