'use strict';
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, prepararBanco, fechar, login } = require('./auxiliar');

before(prepararBanco);
after(fechar);

describe('autenticação e permissões', () => {
  test('cadastro de cliente devolve token e NÃO expõe a senha', async () => {
    const r = await request(app).post('/api/auth/cadastro/cliente')
      .send({ nome: 'Maria Teste', email: 'Maria@Teste.Example', senha: 'senha-segura-1', telefone: '(91) 90000-1234' });
    assert.equal(r.status, 201);
    assert.ok(r.body.token);
    assert.equal(r.body.usuario.email, 'maria@teste.example'); // normaliza para minúsculas
    assert.equal(r.body.usuario.tipo, 'cliente');
    assert.ok(!JSON.stringify(r.body).includes('senha'));
  });

  test('senha é guardada como hash (bcrypt), nunca em texto', async () => {
    const { pool } = require('./auxiliar');
    const { rows } = await pool.query("SELECT senha_hash FROM usuarios WHERE email = 'maria@teste.example'");
    assert.match(rows[0].senha_hash, /^\$2[aby]\$/);
    assert.ok(!rows[0].senha_hash.includes('senha-segura-1'));
  });

  test('e-mail duplicado => 409', async () => {
    const r = await request(app).post('/api/auth/cadastro/cliente')
      .send({ nome: 'Outra Maria', email: 'maria@teste.example', senha: 'senha-segura-1', telefone: '91900001234' });
    assert.equal(r.status, 409);
  });

  test('validação: senha curta, e-mail inválido e telefone ruim => 400 com mensagem', async () => {
    const r = await request(app).post('/api/auth/cadastro/cliente')
      .send({ nome: 'Fulano', email: 'sem-arroba', senha: '123', telefone: '12' });
    assert.equal(r.status, 400);
    assert.ok(r.body.detalhes.length >= 3);
  });

  test('cadastro de loja cria usuário + lojista + estabelecimento', async () => {
    const r = await request(app).post('/api/auth/cadastro/loja').send({
      nome: 'Loja Nova Teste', cnpj: '11.222.333/0001-81', telefone: '91900009999', email: 'nova@loja.example',
      senha: 'senha-segura-2', segmento: 'Unissex', regiao: 'centro', descricao: 'Loja criada no teste automatizado.'
    });
    assert.equal(r.status, 201);
    assert.equal(r.body.usuario.tipo, 'loja');
    assert.ok(r.body.usuario.lojaId);
    const minha = await request(app).get('/api/lojista/loja').set('Authorization', 'Bearer ' + r.body.token);
    assert.equal(minha.body.cnpj, '11.222.333/0001-81');
  });

  test('login: senha errada e e-mail inexistente dão a MESMA resposta 401', async () => {
    const a = await request(app).post('/api/auth/login').send({ email: 'ana@exemplo.com', senha: 'errada-errada' });
    const b = await request(app).post('/api/auth/login').send({ email: 'ninguem@exemplo.com', senha: 'errada-errada' });
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.equal(a.body.erro, b.body.erro);
  });

  test('login com tipo trocado (cliente entrando como loja) => 403', async () => {
    const r = await request(app).post('/api/auth/login').send({ email: 'ana@exemplo.com', senha: 'demo1234', tipo: 'loja' });
    assert.equal(r.status, 403);
  });

  test('rotas protegidas exigem token; token inválido => 401', async () => {
    assert.equal((await request(app).get('/api/cliente/carrinho')).status, 401);
    const r = await request(app).get('/api/cliente/carrinho').set('Authorization', 'Bearer abc.def.ghi');
    assert.equal(r.status, 401);
  });

  test('cliente não acessa rotas de lojista e vice-versa => 403', async () => {
    const cliente = await login('ana@exemplo.com');
    const loja = await login('contato@marealta.example');
    assert.equal((await request(app).get('/api/lojista/pedidos').set(cliente.auth)).status, 403);
    assert.equal((await request(app).get('/api/cliente/pedidos').set(loja.auth)).status, 403);
  });

  test('token com assinatura adulterada é rejeitado', async () => {
    const { token } = await login('ana@exemplo.com');
    const partes = token.split('.');
    const forjado = partes[0] + '.' + Buffer.from(JSON.stringify({ sub: '2', papel: 'lojista' })).toString('base64url') + '.' + partes[2];
    const r = await request(app).get('/api/lojista/pedidos').set('Authorization', 'Bearer ' + forjado);
    assert.equal(r.status, 401);
  });

  test('cabeçalhos de segurança estão presentes', async () => {
    const r = await request(app).get('/api/saude');
    assert.ok(r.headers['content-security-policy']);
    assert.equal(r.headers['x-content-type-options'], 'nosniff');
    assert.equal(r.headers['x-powered-by'], undefined);
  });

  test('LGPD: titular exporta seus dados e exclui a conta (com senha); pedidos ficam anônimos', async () => {
    const { pool } = require('./auxiliar');
    const c = await request(app).post('/api/auth/cadastro/cliente')
      .send({ nome: 'Titular Teste', email: 'titular@teste.example', senha: 'senha-segura-1', telefone: '91900007777' });
    const auth = { Authorization: 'Bearer ' + c.body.token };
    await request(app).post('/api/cliente/carrinho/itens').set(auth).send({ produtoId: 2, tamanho: 'P', cor: 'Branco' });
    const ped = await request(app).post('/api/cliente/pedidos').set(auth).send({ entrega: 'entrega', endereco: 'Rua Privada, 99', pagamento: 'pix' });
    const dados = await request(app).get('/api/cliente/meus-dados').set(auth);
    assert.equal(dados.status, 200);
    assert.equal(dados.body.usuario.email, 'titular@teste.example');
    assert.equal(dados.body.pedidos.length, 1);
    assert.ok(!JSON.stringify(dados.body).includes('senha'));

    assert.equal((await request(app).delete('/api/cliente/conta').set(auth).send({ senha: 'errada' })).status, 401);
    assert.equal((await request(app).delete('/api/cliente/conta').set(auth).send({ senha: 'senha-segura-1' })).status, 204);
    assert.equal((await request(app).get('/api/cliente/carrinho').set(auth)).status, 401); // token deixou de valer
    const { rows } = await pool.query('SELECT cliente_nome, endereco, usuario_id FROM pedidos WHERE id = $1', [ped.body[0].id]);
    assert.equal(rows[0].cliente_nome, 'Cliente removido');
    assert.ok(!rows[0].endereco.includes('Privada'));
    assert.equal(rows[0].usuario_id, null);
    const login = await request(app).post('/api/auth/login').send({ email: 'titular@teste.example', senha: 'senha-segura-1' });
    assert.equal(login.status, 401);
  });
});
