'use strict';
const db = require('../config/db');
const env = require('../config/env');
const carrinho = require('../models/carrinho');
const produtos = require('../models/produtos');
const pedidosModel = require('../models/pedidos');
const notificacoes = require('../models/notificacoes');
const { ErroHttp } = require('../middlewares/erros');

// Máquina de estados do pedido (RF5): quem pode ir para onde.
const TRANSICOES = {
  aguardando: ['confirmado', 'recusado'],
  confirmado: ['preparando'],
  preparando: ['saiu'],
  saiu: ['entregue']
};

// Fecha o carrinho do cliente: cria UM pedido por loja, baixa o estoque e avisa o cliente.
// Preços e nomes vêm do BANCO, nunca do que o navegador mandou. Tudo numa transação:
// se qualquer item falhar, nada é gravado.
async function finalizar(usuario, d) {
  if (d.simularRecusa) throw new ErroHttp(402, 'Pagamento não aprovado (simulado).');

  const criadosIds = await db.transacao(async (c) => {
    const itens = (await c.query(
      `SELECT ci.produto_id, ci.tamanho, ci.cor, ci.quantidade
         FROM carrinho_itens ci JOIN carrinhos ca ON ca.id = ci.carrinho_id
        WHERE ca.usuario_id = $1 ORDER BY ci.id`, [usuario.id])).rows;
    if (!itens.length) throw new ErroHttp(409, 'Seu carrinho está vazio.');

    // Trava as linhas de estoque (em ordem fixa, para não gerar deadlock entre pedidos simultâneos).
    const ids = [...new Set(itens.map((i) => i.produto_id))].sort((a, b) => a - b);
    const estoque = new Map((await c.query(
      'SELECT produto_id, quantidade FROM estoque WHERE produto_id = ANY($1::int[]) ORDER BY produto_id FOR UPDATE', [ids]
    )).rows.map((r) => [r.produto_id, r.quantidade]));
    const prods = new Map((await produtos.porIds(ids, c)).map((p) => [p.id, p]));

    // Confere o estoque somando todas as linhas do mesmo produto (tamanhos/cores diferentes).
    const pedidoPorProduto = new Map();
    itens.forEach((i) => pedidoPorProduto.set(i.produto_id, (pedidoPorProduto.get(i.produto_id) || 0) + i.quantidade));
    for (const [pid, qtd] of pedidoPorProduto) {
      if (qtd > (estoque.get(pid) || 0)) {
        throw new ErroHttp(409, `Estoque insuficiente para ${prods.get(pid).nome}. Ajuste a quantidade.`);
      }
    }

    // Agrupa por loja.
    const porLoja = new Map();
    itens.forEach((i) => {
      const lojaId = prods.get(i.produto_id).lojaId;
      if (!porLoja.has(lojaId)) porLoja.set(lojaId, []);
      porLoja.get(lojaId).push(i);
    });

    const criados = [];
    for (const [lojaId, linhas] of porLoja) {
      let subtotal = 0;
      linhas.forEach((i) => {
        const p = prods.get(i.produto_id);
        subtotal += (p.precoPromo ?? p.preco) * i.quantidade;
      });
      subtotal = Math.round(subtotal * 100) / 100;
      const frete = d.entrega === 'entrega' ? env.freteEntrega : 0;

      const ped = await c.query(
        `INSERT INTO pedidos (usuario_id, estabelecimento_id, cliente_nome, entrega, endereco, pagamento,
                              status, subtotal, frete, total)
         VALUES ($1,$2,$3,$4,$5,$6,'aguardando',$7,$8,$9) RETURNING id`,
        [usuario.id, lojaId, usuario.nome, d.entrega, d.entrega === 'entrega' ? d.endereco : '',
          d.pagamento, subtotal, frete, subtotal + frete]);
      const pedidoId = ped.rows[0].id;

      for (const i of linhas) {
        const p = prods.get(i.produto_id);
        await c.query(
          `INSERT INTO pedido_itens (pedido_id, produto_id, nome, preco, quantidade, tamanho, cor)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [pedidoId, p.id, p.nome, p.precoPromo ?? p.preco, i.quantidade, i.tamanho, i.cor]);
        await c.query(
          'UPDATE estoque SET quantidade = quantidade - $2, atualizado_em = now() WHERE produto_id = $1',
          [p.id, i.quantidade]);
      }
      await c.query(`INSERT INTO pedido_historico (pedido_id, status) VALUES ($1, 'aguardando')`, [pedidoId]);

      const nomeLoja = (await c.query('SELECT nome FROM estabelecimentos WHERE id = $1', [lojaId])).rows[0].nome;
      await notificacoes.criar(c, usuario.id, 'pedido',
        `Pedido #${pedidoId} enviado para ${nomeLoja}. Aguardando a loja confirmar.`);
      criados.push(pedidoId);
    }
    await carrinho.limpar(usuario.id, c);
    return criados;
  });

  return pedidosModel.porIdsDoCliente(usuario.id, criadosIds);
}

const TEXTOS_STATUS = (p) => ({
  confirmado: 'foi confirmado pela loja.',
  preparando: 'está sendo preparado.',
  saiu: p.entrega === 'entrega' ? 'saiu para entrega.' : 'está pronto para retirada.',
  entregue: p.entrega === 'entrega' ? 'foi entregue! Que tal avaliar?' : 'foi retirado! Que tal avaliar?',
  recusado: 'foi recusado pela loja (sem estoque ou indisponível).'
});

// A loja muda o status. Só o dono do pedido (a loja) pode; só transições válidas.
async function mudarStatus(lojaId, pedidoId, novoStatus) {
  await db.transacao(async (c) => {
    const { rows } = await c.query(
      `SELECT p.id, p.status, p.entrega, p.usuario_id, e.nome AS loja
         FROM pedidos p JOIN estabelecimentos e ON e.id = p.estabelecimento_id
        WHERE p.id = $1 AND p.estabelecimento_id = $2 FOR UPDATE OF p`, [pedidoId, lojaId]);
    const p = rows[0];
    if (!p) throw new ErroHttp(404, 'Pedido não encontrado.');
    if (!(TRANSICOES[p.status] || []).includes(novoStatus)) {
      throw new ErroHttp(409, `Não é possível mudar de "${p.status}" para "${novoStatus}".`);
    }
    if (novoStatus === 'recusado') {
      // Recusado: as peças voltam para o estoque.
      await c.query(
        `UPDATE estoque e SET quantidade = e.quantidade + s.qtd, atualizado_em = now()
           FROM (SELECT produto_id, sum(quantidade)::int AS qtd FROM pedido_itens
                  WHERE pedido_id = $1 AND produto_id IS NOT NULL GROUP BY produto_id) s
          WHERE e.produto_id = s.produto_id`, [pedidoId]);
    }
    await c.query('UPDATE pedidos SET status = $2 WHERE id = $1', [pedidoId, novoStatus]);
    await c.query('INSERT INTO pedido_historico (pedido_id, status) VALUES ($1, $2)', [pedidoId, novoStatus]);
    if (p.usuario_id) {
      await notificacoes.criar(c, p.usuario_id, 'pedido', `Pedido #${p.id} (${p.loja}) ${TEXTOS_STATUS(p)[novoStatus]}`);
    }
  });
  return pedidosModel.daLojaPorId(lojaId, pedidoId);
}

// RF7: só depois de entregue, só o dono, só produtos do pedido, uma vez por produto.
async function avaliar(usuario, pedidoId, d) {
  return db.transacao(async (c) => {
    const ped = await pedidosModel.doClientePorId(usuario.id, pedidoId, c);
    if (!ped) throw new ErroHttp(404, 'Pedido não encontrado.');
    if (ped.status !== 'entregue') throw new ErroHttp(409, 'Você poderá avaliar depois que o pedido for entregue.');
    if (!ped.itens.some((i) => i.produtoId === d.produtoId)) throw new ErroHttp(400, 'Esse produto não faz parte do pedido.');
    if (ped.avaliados.includes(d.produtoId)) throw new ErroHttp(409, 'Você já avaliou este produto neste pedido.');
    await c.query(
      `INSERT INTO avaliacoes (produto_id, usuario_id, pedido_id, autor_nome, nota, comentario, com_foto)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [d.produtoId, usuario.id, pedidoId, usuario.nome.split(' ')[0], d.nota, d.comentario || '(sem comentário)', d.comFoto]);
    return pedidosModel.doClientePorId(usuario.id, pedidoId, c);
  });
}

module.exports = { finalizar, mudarStatus, avaliar, TRANSICOES };
