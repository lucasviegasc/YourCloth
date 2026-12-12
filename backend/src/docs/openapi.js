'use strict';
// Especificação OpenAPI 3.0 da API (servida em /api/docs e /api/openapi.json).
// Os formatos de resposta seguem o que o front-end do protótipo já consumia.

const jsonBody = (schema) => ({ required: true, content: { 'application/json': { schema } } });
const ok = (descricao, schema, codigo = '200') => ({
  [codigo]: { description: descricao, content: schema ? { 'application/json': { schema } } : undefined }
});
const ref = (nome) => ({ $ref: `#/components/schemas/${nome}` });
const lista = (itens) => ({ type: 'array', items: itens });
const idPath = (nome = 'id') => ({ name: nome, in: 'path', required: true, schema: { type: 'integer' } });
const erros = {
  400: { description: 'Dados inválidos', content: { 'application/json': { schema: ref('Erro') } } },
  401: { description: 'Não autenticado', content: { 'application/json': { schema: ref('Erro') } } },
  403: { description: 'Sem permissão', content: { 'application/json': { schema: ref('Erro') } } },
  404: { description: 'Não encontrado', content: { 'application/json': { schema: ref('Erro') } } },
  409: { description: 'Conflito de regra de negócio', content: { 'application/json': { schema: ref('Erro') } } }
};
const seguro = [{ bearerAuth: [] }];
const op = (tag, resumo, extra = {}) => ({ tags: [tag], summary: resumo, ...extra });

const q = (nome, tipo = 'string', descricao) => ({ name: nome, in: 'query', required: false, schema: { type: tipo }, description: descricao });

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'YourCloth API',
    version: '1.0.0',
    description: 'API REST do YourCloth — plataforma de vestuário baseada em geolocalização para o comércio local ' +
      '(Projeto Integrador, IFPA Campus Bragança). Dados de demonstração fictícios.\n\n' +
      'Autenticação: faça login em `/auth/login` e envie `Authorization: Bearer <token>`. ' +
      'Rotas `/cliente/*` exigem papel cliente; `/lojista/*`, papel lojista.'
  },
  servers: [{ url: '/api' }],
  tags: [
    { name: 'Público' }, { name: 'Autenticação' }, { name: 'Cliente' }, { name: 'Lojista' }, { name: 'Demonstração' }
  ],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Erro: { type: 'object', properties: { erro: { type: 'string' }, detalhes: { type: 'array', items: { type: 'object' } } } },
      Sessao: {
        type: 'object',
        properties: {
          token: { type: 'string' },
          usuario: { type: 'object', properties: { id: { type: 'integer' }, nome: { type: 'string' }, email: { type: 'string' }, tipo: { type: 'string', enum: ['cliente', 'loja'] }, lojaId: { type: 'integer' } } }
        }
      },
      Loja: {
        type: 'object',
        properties: { id: { type: 'integer' }, nome: { type: 'string' }, segmento: { type: 'string' }, regiao: { type: 'string' }, endereco: { type: 'string' }, horario: { type: 'string' }, telefone: { type: 'string' }, descricao: { type: 'string' }, latitude: { type: 'number', nullable: true }, longitude: { type: 'number', nullable: true } }
      },
      Produto: {
        type: 'object',
        properties: { id: { type: 'integer' }, lojaId: { type: 'integer' }, nome: { type: 'string' }, categoria: { type: 'string' }, preco: { type: 'number' }, precoPromo: { type: 'number', nullable: true }, tamanhos: lista({ type: 'string' }), cores: lista({ type: 'string' }), emoji: { type: 'string' }, fundo: { type: 'string' }, estoque: { type: 'integer' }, criadoEm: { type: 'integer', description: 'ms desde 1970' }, descricao: { type: 'string' }, media: { type: 'number' }, totalAvaliacoes: { type: 'integer' } }
      },
      ProdutoEntrada: {
        type: 'object',
        required: ['nome', 'categoria', 'preco', 'estoque', 'tamanhos', 'cores', 'descricao'],
        properties: { nome: { type: 'string' }, categoria: { type: 'string' }, preco: { type: 'number' }, precoPromo: { type: 'number', nullable: true }, estoque: { type: 'integer' }, tamanhos: lista({ type: 'string' }), cores: lista({ type: 'string' }), emoji: { type: 'string' }, descricao: { type: 'string' } }
      },
      Pedido: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, lojaId: { type: 'integer' }, cliente: { type: 'string' },
          itens: lista({ type: 'object', properties: { produtoId: { type: 'integer' }, nome: { type: 'string' }, preco: { type: 'number' }, qtd: { type: 'integer' }, tamanho: { type: 'string' }, cor: { type: 'string' } } }),
          subtotal: { type: 'number' }, frete: { type: 'number' }, total: { type: 'number' },
          entrega: { type: 'string', enum: ['entrega', 'retirada'] }, endereco: { type: 'string' },
          pagamento: { type: 'string', enum: ['cartao', 'pix', 'boleto'] },
          status: { type: 'string', enum: ['aguardando', 'confirmado', 'preparando', 'saiu', 'entregue', 'recusado'] },
          historico: lista({ type: 'object', properties: { status: { type: 'string' }, data: { type: 'integer' } } }),
          avaliados: lista({ type: 'integer' }), criadoEm: { type: 'integer' }
        }
      }
    }
  },
  paths: {
    '/saude': { get: op('Público', 'Verifica API e banco', { responses: ok('Tudo certo', { type: 'object', properties: { status: { type: 'string' } } }) }) },
    '/config': { get: op('Público', 'Configurações públicas (frete, demo ligado?)', { responses: ok('Configuração') }) },
    '/regioes': { get: op('Público', 'Bairros atendidos, com coordenadas aproximadas', { responses: ok('Lista de regiões') }) },
    '/categorias': { get: op('Público', 'Categorias de produto', { responses: ok('Lista de nomes', lista({ type: 'string' })) }) },
    '/lojas': { get: op('Público', 'Lista lojas (filtro opcional por região)', { parameters: [q('regiao')], responses: ok('Lojas', lista(ref('Loja'))) }) },
    '/lojas/proximas': {
      get: op('Público', 'Lojas próximas de uma coordenada (geolocalização)', {
        description: 'A coordenada é usada só nesta consulta; não é gravada nem registrada em log.',
        parameters: [{ ...q('lat', 'number'), required: true }, { ...q('lon', 'number'), required: true }, q('raioKm', 'number', 'padrão 10'), q('limite', 'integer')],
        responses: { ...ok('Lojas com distanciaKm', lista(ref('Loja'))), 400: erros[400] }
      })
    },
    '/lojas/{id}': { get: op('Público', 'Detalhe da loja', { parameters: [idPath()], responses: { ...ok('Loja', ref('Loja')), 404: erros[404] } }) },
    '/produtos': {
      get: op('Público', 'Busca de produtos com filtros (RF4)', {
        parameters: [q('regiao'), q('lojaId', 'integer'), q('q', 'string', 'texto livre'), q('categoria'), q('tamanho'), q('cor'), q('precoMin', 'number'), q('precoMax', 'number'), q('notaMin', 'number'), q('promocao', 'boolean'), q('disponiveis', 'boolean'),
          { name: 'ordem', in: 'query', schema: { type: 'string', enum: ['recentes', 'preco_asc', 'preco_desc', 'avaliacao'] } }, q('limite', 'integer'), q('pagina', 'integer')],
        responses: ok('Produtos', lista(ref('Produto')))
      })
    },
    '/produtos/{id}': { get: op('Público', 'Detalhe do produto', { parameters: [idPath()], responses: { ...ok('Produto', ref('Produto')), 404: erros[404] } }) },
    '/produtos/{id}/avaliacoes': { get: op('Público', 'Avaliações do produto', { parameters: [idPath()], responses: ok('Avaliações') }) },
    '/produtos/{id}/visualizacao': { post: op('Público', 'Registra uma visualização (alimenta recomendação e conversão)', { parameters: [idPath()], responses: { 204: { description: 'Registrada' } } }) },

    '/auth/cadastro/cliente': {
      post: op('Autenticação', 'Cria conta de cliente', {
        description: 'CPF e data de nascimento NÃO são enviados nem armazenados (minimização de dados — LGPD).',
        requestBody: jsonBody({ type: 'object', required: ['nome', 'email', 'senha', 'telefone'], properties: { nome: { type: 'string' }, email: { type: 'string' }, senha: { type: 'string', minLength: 8 }, telefone: { type: 'string' } } }),
        responses: { ...ok('Conta criada', ref('Sessao'), '201'), 400: erros[400], 409: erros[409] }
      })
    },
    '/auth/cadastro/loja': {
      post: op('Autenticação', 'Cria conta de lojista + loja', {
        requestBody: jsonBody({ type: 'object', required: ['nome', 'cnpj', 'telefone', 'email', 'senha', 'segmento', 'regiao', 'descricao'], properties: { nome: { type: 'string' }, cnpj: { type: 'string' }, telefone: { type: 'string' }, email: { type: 'string' }, senha: { type: 'string', minLength: 8 }, segmento: { type: 'string', enum: ['Feminino', 'Masculino', 'Unissex', 'Infantil', 'Esportivo'] }, regiao: { type: 'string' }, descricao: { type: 'string' } } }),
        responses: { ...ok('Conta criada', ref('Sessao'), '201'), 400: erros[400], 409: erros[409] }
      })
    },
    '/auth/login': {
      post: op('Autenticação', 'Entrar (devolve JWT)', {
        requestBody: jsonBody({ type: 'object', required: ['email', 'senha'], properties: { email: { type: 'string' }, senha: { type: 'string' }, tipo: { type: 'string', enum: ['cliente', 'loja'] } } }),
        responses: { ...ok('Sessão', ref('Sessao')), 401: erros[401], 403: erros[403] }
      })
    },
    '/auth/demo': { post: op('Demonstração', 'Entra com conta fictícia (só com ENABLE_DEMO=true)', { requestBody: jsonBody({ type: 'object', properties: { tipo: { type: 'string', enum: ['cliente', 'loja'] } } }), responses: ok('Sessão', ref('Sessao')) }) },
    '/auth/eu': { get: op('Autenticação', 'Dados da sessão atual', { security: seguro, responses: { ...ok('Usuário'), 401: erros[401] } }) },
    '/demo/resetar': { post: op('Demonstração', 'Recarrega os dados fictícios (só com ENABLE_DEMO=true)', { responses: { 204: { description: 'Dados restaurados' } } }) },

    '/cliente/carrinho': {
      get: op('Cliente', 'Itens do carrinho', { security: seguro, responses: ok('Itens') }),
      delete: op('Cliente', 'Esvazia o carrinho', { security: seguro, responses: { 204: { description: 'Vazio' } } })
    },
    '/cliente/carrinho/itens': {
      post: op('Cliente', 'Adiciona 1 unidade (produto + tamanho + cor)', {
        security: seguro,
        requestBody: jsonBody({ type: 'object', required: ['produtoId', 'tamanho', 'cor'], properties: { produtoId: { type: 'integer' }, tamanho: { type: 'string' }, cor: { type: 'string' } } }),
        responses: { ...ok('Carrinho atualizado', undefined, '201'), 409: erros[409] }
      })
    },
    '/cliente/carrinho/itens/{itemId}': {
      patch: op('Cliente', 'Define a quantidade (0 remove)', { security: seguro, parameters: [idPath('itemId')], requestBody: jsonBody({ type: 'object', properties: { quantidade: { type: 'integer' } } }), responses: { ...ok('Carrinho atualizado'), 409: erros[409] } })
    },
    '/cliente/favoritos': { get: op('Cliente', 'Ids das lojas favoritas', { security: seguro, responses: ok('Ids', lista({ type: 'integer' })) }) },
    '/cliente/favoritos/{lojaId}': {
      put: op('Cliente', 'Favorita a loja', { security: seguro, parameters: [idPath('lojaId')], responses: ok('Ids das favoritas') }),
      delete: op('Cliente', 'Remove dos favoritos', { security: seguro, parameters: [idPath('lojaId')], responses: ok('Ids das favoritas') })
    },
    '/cliente/pedidos': {
      get: op('Cliente', 'Meus pedidos', { security: seguro, responses: ok('Pedidos', lista(ref('Pedido'))) }),
      post: op('Cliente', 'Finaliza o carrinho (um pedido por loja; pagamento simulado)', {
        security: seguro,
        requestBody: jsonBody({ type: 'object', required: ['entrega', 'pagamento'], properties: { entrega: { type: 'string', enum: ['entrega', 'retirada'] }, endereco: { type: 'string' }, pagamento: { type: 'string', enum: ['cartao', 'pix', 'boleto'] }, simularRecusa: { type: 'boolean' } } }),
        responses: { ...ok('Pedidos criados', lista(ref('Pedido')), '201'), 402: { description: 'Pagamento recusado (simulado)' }, 409: erros[409] }
      })
    },
    '/cliente/pedidos/{id}': { get: op('Cliente', 'Detalhe de um pedido meu', { security: seguro, parameters: [idPath()], responses: { ...ok('Pedido', ref('Pedido')), 404: erros[404] } }) },
    '/cliente/pedidos/{id}/avaliacoes': {
      post: op('Cliente', 'Avalia um produto de pedido entregue (RF7)', {
        security: seguro, parameters: [idPath()],
        requestBody: jsonBody({ type: 'object', required: ['produtoId', 'nota'], properties: { produtoId: { type: 'integer' }, nota: { type: 'integer', minimum: 1, maximum: 5 }, comentario: { type: 'string' }, comFoto: { type: 'boolean' } } }),
        responses: { ...ok('Pedido atualizado', ref('Pedido'), '201'), 409: erros[409] }
      })
    },
    '/cliente/notificacoes': { get: op('Cliente', 'Avisos do app', { security: seguro, responses: ok('Notificações') }) },
    '/cliente/notificacoes/lidas': { post: op('Cliente', 'Marca todas como lidas', { security: seguro, responses: { 204: { description: 'Ok' } } }) },
    '/cliente/recomendacoes': { get: op('Cliente', 'Pontos por categoria (base da recomendação "Para você", RF3)', { security: seguro, responses: ok('{ pontosCategorias: { categoria: pontos } }') }) },
    '/cliente/meus-dados': { get: op('Cliente', 'Cópia dos meus dados pessoais (LGPD art. 18)', { security: seguro, responses: ok('Dados do titular') }) },
    '/cliente/conta': { delete: op('Cliente', 'Exclui minha conta (LGPD art. 18, VI); pedidos ficam anonimizados', { security: seguro, requestBody: jsonBody({ type: 'object', required: ['senha'], properties: { senha: { type: 'string' } } }), responses: { 204: { description: 'Conta excluída' }, 401: erros[401] } }) },
    '/cliente/perfil': { patch: op('Cliente', 'Atualiza nome/telefone', { security: seguro, requestBody: jsonBody({ type: 'object', properties: { nome: { type: 'string' }, telefone: { type: 'string' } } }), responses: ok('Perfil') }) },

    '/lojista/pedidos': { get: op('Lojista', 'Pedidos recebidos pela minha loja', { security: seguro, responses: ok('Pedidos', lista(ref('Pedido'))) }) },
    '/lojista/pedidos/{id}/status': {
      patch: op('Lojista', 'Muda o status (aguardando→confirmado/recusado→preparando→saiu→entregue)', {
        security: seguro, parameters: [idPath()],
        requestBody: jsonBody({ type: 'object', required: ['status'], properties: { status: { type: 'string' } } }),
        responses: { ...ok('Pedido atualizado', ref('Pedido')), 409: erros[409] }
      })
    },
    '/lojista/produtos': {
      get: op('Lojista', 'Catálogo da minha loja', { security: seguro, responses: ok('Produtos', lista(ref('Produto'))) }),
      post: op('Lojista', 'Cria produto (+ estoque e promoção opcional)', { security: seguro, requestBody: jsonBody(ref('ProdutoEntrada')), responses: { ...ok('Criado', ref('Produto'), '201'), 400: erros[400] } })
    },
    '/lojista/produtos/{id}': {
      put: op('Lojista', 'Edita produto', { security: seguro, parameters: [idPath()], requestBody: jsonBody(ref('ProdutoEntrada')), responses: { ...ok('Atualizado', ref('Produto')), 404: erros[404] } }),
      delete: op('Lojista', 'Exclui produto', { security: seguro, parameters: [idPath()], responses: { 204: { description: 'Excluído' }, 404: erros[404] } })
    },
    '/lojista/promocoes': {
      get: op('Lojista', 'Promoções ativas', { security: seguro, responses: ok('Promoções') }),
      post: op('Lojista', 'Cria promoção (com data de término opcional)', { security: seguro, requestBody: jsonBody({ type: 'object', required: ['produtoId', 'precoPromocional'], properties: { produtoId: { type: 'integer' }, precoPromocional: { type: 'number' }, fimEm: { type: 'string', format: 'date-time' } } }), responses: ok('Produto em promoção', ref('Produto'), '201') })
    },
    '/lojista/promocoes/{id}': { delete: op('Lojista', 'Encerra promoção', { security: seguro, parameters: [idPath()], responses: { 204: { description: 'Encerrada' } } }) },
    '/lojista/metricas': { get: op('Lojista', 'Dashboard (RF10)', { security: seguro, parameters: [q('tz', 'integer', 'getTimezoneOffset() do navegador')], responses: ok('Métricas') }) },
    '/lojista/loja': {
      get: op('Lojista', 'Dados da minha loja (inclui CNPJ)', { security: seguro, responses: ok('Loja') }),
      patch: op('Lojista', 'Atualiza endereço, horário, telefone, descrição e coordenadas', { security: seguro, requestBody: jsonBody({ type: 'object', properties: { endereco: { type: 'string' }, horario: { type: 'string' }, telefone: { type: 'string' }, descricao: { type: 'string' }, latitude: { type: 'number' }, longitude: { type: 'number' } } }), responses: ok('Loja') })
    }
  }
};
