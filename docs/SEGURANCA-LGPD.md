# Segurança e privacidade (LGPD)

## Controles implementados
| Tema | Implementação |
|---|---|
| Senhas | `bcryptjs` (custo configurável); nunca retornam em respostas; tempo de resposta equalizado para e-mail inexistente |
| Sessão | JWT HS256 com expiração (`JWT_EXPIRES_IN`); o usuário é recarregado do banco a cada requisição; segredo ≥ 32 caracteres obrigatório em produção |
| Permissões | `exigirPapel('cliente' \| 'lojista')`; a loja do lojista vem sempre da sessão, nunca de parâmetro (isolamento testado) |
| Validação | Zod em corpo, query e parâmetros; limites de tamanho; mensagens em português |
| SQL | 100% parametrizado; `%`/`_` da busca são escapados (testado) |
| Regras no servidor | preço, promoção e estoque são lidos do banco no checkout; transação + `FOR UPDATE` |
| HTTP | Helmet com CSP (scripts só `'self'`), CORS restrito por `CORS_ORIGIN`, rate limit (30 tentativas/15 min nas rotas de auth; 300/min geral) |
| Segredos | só em variáveis de ambiente; `.env` no `.gitignore`; `.env.example` sem valores reais |
| Logs | não registram query string (poderia conter lat/lon) |
| Pagamento | **simulado**: nenhum dado de cartão é coletado ou guardado |

## Minimização e direitos do titular
- **CPF e data de nascimento**: validados no navegador, **não enviados nem armazenados**.
- **GPS**: solicitado só por ação do usuário, com plano B manual. O bairro é calculado no navegador; a posição não vai ao servidor. (Se a API `/lojas/proximas` for chamada, lat/lon são usadas na consulta e não gravadas.)
- **Acesso/portabilidade**: `GET /api/cliente/meus-dados`.
- **Eliminação**: `DELETE /api/cliente/conta` (exige senha). Pedidos são mantidos de forma anonimizada ("Cliente removido", endereço de entrega apagado) para preservar o histórico da loja; favoritos, carrinho e avisos são removidos.
- Dados do seed são fictícios, sem pessoas ou estabelecimentos reais.

## Limitações conhecidas (não esconder)
- O JWT fica no `localStorage`: um XSS roubaria a sessão. Mitigações: CSP restritiva e escape de saída; alternativa futura: cookie `HttpOnly`.
- Sem revogação/refresh de token, sem recuperação de senha nem verificação de e-mail.
- Rate limit em memória (uma instância).
- Exportar/excluir conta existem na **API**, mas não têm botão na interface (o layout original não os prevê).
- Não há perfil de administrador; as rotas de demonstração são desligadas por `ENABLE_DEMO=false`.
- **Modo demo (`ENABLE_DEMO=true`) em produção é arriscado**: `/demo/resetar` apaga todos os dados. Deixe `false` com usuários reais.
- Não foi feita auditoria de segurança independente nem teste de intrusão; os itens acima foram verificados apenas pelos testes automatizados do projeto.
- Esta documentação não substitui parecer jurídico: a política de privacidade e a base legal de um uso real precisam de revisão.
