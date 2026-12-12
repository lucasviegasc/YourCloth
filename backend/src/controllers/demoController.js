'use strict';
const { semear } = require('../config/semear');
const { pool } = require('../config/db');
const env = require('../config/env');
const { ErroHttp } = require('../middlewares/erros');

// "Resetar dados de demonstração": recarrega o seed. Só existe com ENABLE_DEMO=true
// e apaga os dados de TODOS os usuários, por isso nunca deve ficar ligado em produção real.
exports.resetar = async (req, res) => {
  if (!env.habilitarDemo) throw new ErroHttp(404, 'Rota não encontrada.');
  await semear(pool);
  res.status(204).end();
};
