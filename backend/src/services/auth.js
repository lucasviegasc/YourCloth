'use strict';
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const usuarios = require('../models/usuarios');
const { gerarToken } = require('../middlewares/autenticacao');
const { ErroHttp } = require('../middlewares/erros');

// Hash "de mentira" para gastar o mesmo tempo quando o e-mail não existe
// (evita descobrir quais e-mails têm conta pelo tempo de resposta).
const HASH_FALSO = bcrypt.hashSync('senha-que-ninguem-usa', env.bcryptRounds);

const tipoDe = (papel) => (papel === 'lojista' ? 'loja' : 'cliente');

async function resposta(usuario, loja) {
  const l = usuario.papel === 'lojista' ? (loja ?? await usuarios.lojaDoUsuario(usuario.id)) : null;
  return {
    token: gerarToken(usuario),
    usuario: {
      id: usuario.id, nome: usuario.nome, email: usuario.email, tipo: tipoDe(usuario.papel),
      lojaId: l ? l.id : undefined, lojaNome: l ? l.nome : undefined
    }
  };
}

async function cadastrarCliente(d) {
  const senhaHash = await bcrypt.hash(d.senha, env.bcryptRounds);
  try {
    const u = await usuarios.criarCliente({ ...d, senhaHash });
    return resposta(u);
  } catch (e) {
    if (e.code === '23505') throw new ErroHttp(409, 'Já existe uma conta com esse e-mail.');
    throw e;
  }
}

async function cadastrarLoja(d) {
  const senhaHash = await bcrypt.hash(d.senha, env.bcryptRounds);
  try {
    const u = await usuarios.criarLojista({ ...d, senhaHash });
    return resposta(u, u.loja);
  } catch (e) {
    if (e.code === '23505') {
      throw new ErroHttp(409, e.constraint === 'lojistas_cnpj_uq'
        ? 'Já existe uma loja com esse CNPJ.' : 'Já existe uma conta com esse e-mail.');
    }
    throw e;
  }
}

async function entrar({ email, senha, tipo }) {
  const u = await usuarios.buscarPorEmail(email);
  const confere = await bcrypt.compare(senha, u ? u.senha_hash : HASH_FALSO);
  if (!u || !confere) throw new ErroHttp(401, 'E-mail ou senha incorretos.');
  if (tipo && tipoDe(u.papel) !== tipo) {
    throw new ErroHttp(403, u.papel === 'lojista'
      ? 'Esta conta é de loja. Escolha "Tenho loja" para entrar.'
      : 'Esta conta é de cliente. Escolha "Sou cliente" para entrar.');
  }
  return resposta(u);
}

// Atalhos "Entrar como ... demo" (só com ENABLE_DEMO=true).
const CONTAS_DEMO = { cliente: 'ana@exemplo.com', loja: 'contato@marealta.example' };
async function entrarDemo(tipo) {
  const u = await usuarios.buscarPorEmail(CONTAS_DEMO[tipo]);
  if (!u) throw new ErroHttp(404, 'Conta de demonstração não encontrada. Rode "npm run db:seed".');
  return resposta(u);
}

module.exports = { cadastrarCliente, cadastrarLoja, entrar, entrarDemo };
