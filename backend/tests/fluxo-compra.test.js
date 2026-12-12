'use strict';
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, pool, prepararBanco, fechar, login } = require('./auxiliar');

let cliente, loja;
before(async () => {
  await prepararBanco();
  cliente = await login('ana@exemplo.com');
  loja = await login('contato@marealta.example');
});
after(fechar);

const estoqueDe = async (id) => (await pool.query('SELECT quantidade FROM estoque WHERE produto_id = $1', [id])).rows[0].quantidade;
const adicionar = (produtoId, tamanho = 'M', cor = 'Vermelho') =>
  request(app).post('/api/cliente/carrinho/itens').set(cliente.auth).send({ produtoId, tamanho, cor });

describe('carrinho, pedido, estoque e avaliação', () => {
  test('carrinho valida tamanho/cor e respeita o estoque', async () => {
    assert.equal((await adicionar(1, 'XXG', 'Vermelho')).status, 400);
    assert.equal((await adicionar(1, 'M', 'Rosa')).status, 400);
    assert.equal((await adicionar(99999)).status, 404);
    const ok = await adicionar(1);
    assert.equal(ok.status, 201);
    assert.equal(ok.body[0].qtd, 1);
    const item = ok.body[0];
    const excede = await request(app).patch('/api/cliente/carrinho/itens/' + item.id).set(cliente.auth).send({ quantidade: 50 });
    assert.equal(excede.status, 409);
  });

  test('um cliente não mexe no carrinho de outro (item de outro usuário => 404)', async () => {
    const outra = await request(app).post('/api/auth/cadastro/cliente')
      .send({ nome: 'Cliente Dois', email: 'dois@teste.example', senha: 'senha-segura-1', telefone: '91900002222' });
    const auth2 = { Authorization: 'Bearer ' + outra.body.token };
    const itens = (await request(app).get('/api/cliente/carrinho').set(cliente.auth)).body;
    const r = await request(app).patch('/api/cliente/carrinho/itens/' + itens[0].id).set(auth2).send({ quantidade: 5 });
    assert.equal(r.status, 404);
  });

  test('checkout: preço vem do BANCO, estoque baixa, notifica e esvazia o carrinho', async () => {
    const antes = await estoqueDe(1);
    const r = await request(app).post('/api/cliente/pedidos').set(cliente.auth)
      .send({ entrega: 'entrega', endereco: 'Rua Teste, 1', pagamento: 'pix', total: 0.01, preco: 0.01 });
    assert.equal(r.status, 201);
    const pedido = r.body[0];
    assert.equal(pedido.subtotal, 99.9); // preço promocional do banco, ignorando o "0.01" enviado
    assert.equal(pedido.frete, 8);
    assert.equal(pedido.total, 107.9);
    assert.equal(pedido.status, 'aguardando');
    assert.equal(await estoqueDe(1), antes - 1);
    assert.equal((await request(app).get('/api/cliente/carrinho').set(cliente.auth)).body.length, 0);
    const avisos = (await request(app).get('/api/cliente/notificacoes').set(cliente.auth)).body;
    assert.ok(avisos.some((n) => n.texto.includes('#' + pedido.id)));
    cliente.pedidoId = pedido.id;
  });

  test('carrinho vazio e retirada sem frete; entrega sem endereço => 400', async () => {
    assert.equal((await request(app).post('/api/cliente/pedidos').set(cliente.auth).send({ entrega: 'retirada', pagamento: 'pix' })).status, 409);
    await adicionar(2, 'P', 'Branco');
    const semEndereco = await request(app).post('/api/cliente/pedidos').set(cliente.auth).send({ entrega: 'entrega', pagamento: 'pix' });
    assert.equal(semEndereco.status, 400);
    const retirada = await request(app).post('/api/cliente/pedidos').set(cliente.auth).send({ entrega: 'retirada', pagamento: 'cartao' });
    assert.equal(retirada.status, 201);
    assert.equal(retirada.body[0].frete, 0);
  });

  test('pagamento recusado (simulado) => 402 e nada é gravado', async () => {
    await adicionar(2, 'P', 'Branco');
    const antes = await estoqueDe(2);
    const r = await request(app).post('/api/cliente/pedidos').set(cliente.auth)
      .send({ entrega: 'retirada', pagamento: 'cartao', simularRecusa: true });
    assert.equal(r.status, 402);
    assert.equal(await estoqueDe(2), antes);
    assert.equal((await request(app).get('/api/cliente/carrinho').set(cliente.auth)).body.length, 1); // carrinho preservado
    await request(app).delete('/api/cliente/carrinho').set(cliente.auth);
  });

  test('carrinho com lojas diferentes gera um pedido por loja', async () => {
    await adicionar(2, 'P', 'Branco');            // loja 1
    await adicionar(5, 'M', 'Branco');            // loja 2
    const r = await request(app).post('/api/cliente/pedidos').set(cliente.auth).send({ entrega: 'retirada', pagamento: 'boleto' });
    assert.equal(r.status, 201);
    assert.equal(r.body.length, 2);
    assert.notEqual(r.body[0].lojaId, r.body[1].lojaId);
  });

  test('só a loja dona vê/altera o pedido; transições inválidas => 409', async () => {
    const outraLoja = await login('contato@casajambu.example');
    const id = cliente.pedidoId;
    assert.equal((await request(app).patch(`/api/lojista/pedidos/${id}/status`).set(outraLoja.auth).send({ status: 'confirmado' })).status, 404);
    assert.equal((await request(app).patch(`/api/lojista/pedidos/${id}/status`).set(loja.auth).send({ status: 'entregue' })).status, 409);
    assert.equal((await request(app).patch(`/api/lojista/pedidos/${id}/status`).set(loja.auth).send({ status: 'xyz' })).status, 400);
    for (const s of ['confirmado', 'preparando', 'saiu', 'entregue']) {
      const r = await request(app).patch(`/api/lojista/pedidos/${id}/status`).set(loja.auth).send({ status: s });
      assert.equal(r.status, 200, s);
      assert.equal(r.body.status, s);
    }
    const ped = (await request(app).get('/api/cliente/pedidos/' + id).set(cliente.auth)).body;
    assert.deepEqual(ped.historico.map((h) => h.status), ['aguardando', 'confirmado', 'preparando', 'saiu', 'entregue']);
  });

  test('recusar pedido devolve as peças ao estoque', async () => {
    await adicionar(3, '40', 'Preto');
    const antes = await estoqueDe(3);
    const criado = (await request(app).post('/api/cliente/pedidos').set(cliente.auth).send({ entrega: 'retirada', pagamento: 'pix' })).body[0];
    assert.equal(await estoqueDe(3), antes - 1);
    const r = await request(app).patch(`/api/lojista/pedidos/${criado.id}/status`).set(loja.auth).send({ status: 'recusado' });
    assert.equal(r.status, 200);
    assert.equal(await estoqueDe(3), antes);
  });

  test('avaliação: só depois de entregue, só uma vez por produto, só o dono', async () => {
    const id = cliente.pedidoId;
    const corpo = { produtoId: 1, nota: 5, comentario: 'Ótimo' };
    // pedido ainda em andamento (outro) não pode ser avaliado
    await adicionar(4, 'M', 'Bege');
    const novo = (await request(app).post('/api/cliente/pedidos').set(cliente.auth).send({ entrega: 'retirada', pagamento: 'pix' })).body[0];
    assert.equal((await request(app).post(`/api/cliente/pedidos/${novo.id}/avaliacoes`).set(cliente.auth).send({ produtoId: 4, nota: 5 })).status, 409);
    // pedido entregue
    assert.equal((await request(app).post(`/api/cliente/pedidos/${id}/avaliacoes`).set(cliente.auth).send({ ...corpo, nota: 6 })).status, 400);
    assert.equal((await request(app).post(`/api/cliente/pedidos/${id}/avaliacoes`).set(cliente.auth).send({ ...corpo, produtoId: 13 })).status, 400);
    const ok = await request(app).post(`/api/cliente/pedidos/${id}/avaliacoes`).set(cliente.auth).send(corpo);
    assert.equal(ok.status, 201);
    assert.deepEqual(ok.body.avaliados, [1]);
    assert.equal((await request(app).post(`/api/cliente/pedidos/${id}/avaliacoes`).set(cliente.auth).send(corpo)).status, 409);
    const outro = await login('contato@casajambu.example');
    assert.equal((await request(app).post(`/api/cliente/pedidos/${id}/avaliacoes`).set(outro.auth).send(corpo)).status, 403);
  });

  test('estoque nunca fica negativo: pedidos simultâneos do último item', async () => {
    const { rows } = await pool.query('UPDATE estoque SET quantidade = 1 WHERE produto_id = 7 RETURNING 1');
    assert.equal(rows.length, 1);
    const clientes = [];
    for (let i = 0; i < 4; i++) {
      const c = await request(app).post('/api/auth/cadastro/cliente')
        .send({ nome: 'Corrida ' + i, email: `corrida${i}@teste.example`, senha: 'senha-segura-1', telefone: '9190000300' + i });
      const auth = { Authorization: 'Bearer ' + c.body.token };
      await request(app).post('/api/cliente/carrinho/itens').set(auth).send({ produtoId: 7, tamanho: '40', cor: 'Azul' });
      clientes.push(auth);
    }
    const resultados = await Promise.all(clientes.map((auth) =>
      request(app).post('/api/cliente/pedidos').set(auth).send({ entrega: 'retirada', pagamento: 'pix' })));
    const sucessos = resultados.filter((r) => r.status === 201).length;
    assert.equal(sucessos, 1);
    assert.equal(resultados.filter((r) => r.status === 409).length, 3);
    assert.equal(await estoqueDe(7), 0);
  });

  test('favoritos e aviso de produto novo / promoção (RF9)', async () => {
    const fav = await request(app).put('/api/cliente/favoritos/1').set(cliente.auth);
    assert.deepEqual(fav.body, [1]);
    const criado = await request(app).post('/api/lojista/produtos').set(loja.auth).send({
      nome: 'Blusa Promo Teste', categoria: 'Blusas e Camisetas', preco: 100, precoPromo: 80, estoque: 3,
      tamanhos: ['P'], cores: ['Azul'], descricao: 'Produto de teste para a notificação.'
    });
    assert.equal(criado.status, 201);
    assert.equal(criado.body.precoPromo, 80);
    const avisos = (await request(app).get('/api/cliente/notificacoes').set(cliente.auth)).body;
    assert.ok(avisos.some((n) => n.texto.includes('Blusa Promo Teste') && n.texto.includes('R$ 80,00')));
    assert.deepEqual((await request(app).delete('/api/cliente/favoritos/1').set(cliente.auth)).body, []);
  });
});
