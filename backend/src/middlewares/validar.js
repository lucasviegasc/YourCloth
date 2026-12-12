'use strict';
// validar({ body, query, params }) valida com Zod e guarda o resultado em req.dados.
// (No Express 5, req.query é somente leitura; por isso não sobrescrevemos.)
function validar(esquemas) {
  return (req, res, next) => {
    req.dados = {};
    for (const parte of ['params', 'query', 'body']) {
      if (esquemas[parte]) req.dados[parte] = esquemas[parte].parse(req[parte] ?? {});
    }
    next();
  };
}
module.exports = { validar };
