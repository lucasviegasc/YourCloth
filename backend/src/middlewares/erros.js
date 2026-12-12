'use strict';
const { ZodError } = require('zod');

// Erro "esperado": vira resposta HTTP com mensagem em português para o front-end.
class ErroHttp extends Error {
  constructor(status, mensagem, detalhes) {
    super(mensagem);
    this.status = status;
    this.detalhes = detalhes;
  }
}

function naoEncontrado(req, res) {
  res.status(404).json({ erro: 'Rota não encontrada.' });
}

// Express 5 já encaminha erros de handlers async para cá.
// eslint-disable-next-line no-unused-vars
function tratarErros(erro, req, res, next) {
  if (erro instanceof ErroHttp) {
    return res.status(erro.status).json({ erro: erro.message, detalhes: erro.detalhes });
  }
  if (erro instanceof ZodError) {
    const detalhes = erro.issues.map((i) => ({ campo: i.path.join('.'), mensagem: i.message }));
    return res.status(400).json({ erro: detalhes[0] ? detalhes[0].mensagem : 'Dados inválidos.', detalhes });
  }
  if (erro.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido.' });
  if (erro.type === 'entity.too.large') return res.status(413).json({ erro: 'Corpo da requisição grande demais.' });
  // Violação de unicidade / chave estrangeira / check do PostgreSQL.
  if (erro.code === '23505') return res.status(409).json({ erro: 'Já existe um registro com esses dados.' });
  if (erro.code === '23503') return res.status(409).json({ erro: 'Operação bloqueada: há registros relacionados.' });
  if (erro.code === '23514') return res.status(400).json({ erro: 'Algum valor não respeita as regras do sistema.' });

  // Nunca devolvemos detalhes internos (stack, SQL) ao cliente.
  if (process.env.NODE_ENV !== 'test') console.error('[erro]', req.method, req.path, erro);
  return res.status(500).json({ erro: 'Erro interno. Tente novamente em instantes.' });
}

module.exports = { ErroHttp, naoEncontrado, tratarErros };
