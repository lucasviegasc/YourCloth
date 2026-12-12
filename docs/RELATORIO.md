# Relatório de funcionalidades, testes e pendências

## 1. Funcionalidades entregues (ligadas ao banco)
Cadastro/login de cliente e lojista com JWT · permissões por papel · região por GPS (com plano B manual) · lojas e produtos
dinâmicos · busca e filtros no servidor · recomendação "Para você" no servidor · favoritos e avisos de loja favorita ·
carrinho persistente · checkout com um pedido por loja, preço/estoque conferidos no banco · pagamento simulado (com recusa) ·
acompanhamento de pedido · avaliações pós-entrega · painel da loja (pedidos, catálogo, estoque, promoções, métricas, perfil) ·
exportar/excluir conta (API) · Swagger · migrations e seed fictício (Bragança-PA) · Docker · CI · testes.

## 2. Testes — o que foi de fato executado
| Verificação | Resultado |
|---|---|
| `npm test` (backend): 43 testes — auth, permissões, validação, busca, geolocalização, carrinho, checkout, concorrência (4 pedidos simultâneos pelo último item → 1 sucesso, 3×409), transições de status, avaliações, painel, métricas, LGPD, constraints do banco, `schema.sql` × migrations | **43 passaram, 0 falharam** |
| E2E em navegador real (Playwright, 430×860), duas execuções: login, região, recomendações, busca, carrinho, pagamento recusado e aprovado, pedido, fluxo da loja até "entregue", avaliação, avisos, promoção + aviso ao seguidor, métricas | passou; único erro de console foi o 402 esperado |
| Comparação visual original × integrado (2 telas) | 4,98% e 3,40% de pixels diferentes, só em conteúdo; layout/cores iguais |
| Testes manuais com `curl`: cabeçalhos de segurança, 401 genérico, 403 de papel errado | ok |
| `node --check` nos JS do front; `docker compose config`; YAML do CI | ok |
| Migração + seed no PostgreSQL 16 local; `preparar.js` | ok |

**Não executado / não verificado:** build e execução do Docker (sem daemon no ambiente) · execução do GitHub Actions ·
publicação em hospedagem · testes em celulares reais · fluxo de permissão do GPS em navegador real (código do protótipo, não alterado,
mas não exercitado aqui) · auditoria de acessibilidade · teste de carga · pentest. A responsividade foi verificada apenas na
viewport 430×860 do Playwright.

## 3. Pendências e expansão futura
Sem interface no protótipo original (por isso **não** foram adicionadas, para não alterar o layout):
- Mapa Leaflet/OpenStreetMap (a API já tem `lat/lon` e `/lojas/proximas`).
- Botões de exportar/excluir conta (API pronta).
- Paginação na interface (API paginada).

Não implementado:
- Upload de fotos (hoje, emojis/cores do protótipo).
- Pagamento real e PIX.
- Notificações push e tempo real (SSE/WebSocket).
- Recuperação de senha, verificação de e-mail, refresh/revogação de JWT.
- Perfil administrador; exclusão de conta de lojista.
- Estoque por tamanho/cor; promoções agendadas na interface.
- Rate limit compartilhado (Redis) para várias instâncias.
- Auditoria WCAG, testes em dispositivos reais.

## 4. Publicação
O repositório local tem Git com commit inicial do protótipo original. **Não foi criado nem enviado nada ao GitHub**
(sem acesso autorizado); a visibilidade não foi alterada. Para publicar, veja [DEPLOY.md](DEPLOY.md).

## 5. Pontos que a equipe precisa preencher
Nomes dos integrantes e do orientador no README; revisão jurídica da política de privacidade para uso real.
