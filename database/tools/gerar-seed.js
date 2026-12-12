'use strict';
/*
 * Gera database/seed.sql a partir dos dados fictícios do protótipo original
 * (frontend/js/dados.js, como estava no commit inicial). Assim a demonstração
 * do banco é idêntica à do protótipo: mesmas lojas, produtos, avaliações e pedidos.
 *
 * Uso (na raiz do repositório):
 *   node database/tools/gerar-seed.js [commit-inicial]
 *
 * O seed.sql gerado é versionado; este script só precisa ser rodado de novo
 * se os dados de demonstração mudarem.
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const bcrypt = require('../../backend/node_modules/bcryptjs');

const RAIZ = path.resolve(__dirname, '../..');
const COMMIT = process.argv[2] || 'ea0642a';

function original(arquivo) {
  return execFileSync('git', ['show', `${COMMIT}:frontend/js/${arquivo}`], { cwd: RAIZ, encoding: 'utf8' });
}

// Carrega util.js + dados.js do protótipo em um sandbox (sem tocar no navegador).
const sandbox = { Date, Math, console, localStorage: undefined };
vm.createContext(sandbox);
vm.runInContext(original('util.js') + '\n' + original('dados.js') + `
  globalThis.__dados = { REGIOES, CATEGORIAS, LOJAS_INICIAIS, PRODUTOS_INICIAIS, AVALIACOES_INICIAIS,
    FAVORITOS_INICIAIS, VISUALIZACOES_USUARIO_INICIAIS, NOTIFICACOES_INICIAIS, DEMO_CLIENTE,
    pedidos: gerarPedidosExemplo(), visualizacoes: gerarVisualizacoesExemplo() };
`, sandbox);
const D = sandbox.__dados;

const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const digitos = (s) => String(s).replace(/\D/g, '');
const horasDe = (ms) => Math.round(((Date.now() - ms) / 3600000) * 100) / 100; // quantas horas atrás
const quando = (ms) => `now() - interval '${horasDe(ms)} hours'`;
const arr = (lista) => 'ARRAY[' + lista.map(q).join(', ') + ']::text[]';
const hash = bcrypt.hashSync('demo1234', 10);

const sql = [];
const add = (s) => sql.push(s);

add(`-- =====================================================================
-- YourCloth — dados de demonstração (GERADO por database/tools/gerar-seed.js)
--
-- Tudo aqui é FICTÍCIO: lojas, pessoas, CNPJs, endereços e telefones.
-- Contas de demonstração: senha "demo1234" (bcrypt). NUNCA use em produção.
--   cliente demo: ${D.DEMO_CLIENTE.email}
--   loja demo   : ${D.LOJAS_INICIAIS[0].email}
-- Executar este arquivo APAGA os dados atuais do app e recria a demonstração.
-- =====================================================================

TRUNCATE TABLE produto_visualizacoes, notificacoes, avaliacoes, pedido_historico, pedido_itens, pedidos,
  carrinho_itens, carrinhos, favoritos, promocoes, estoque, produtos, categorias, estabelecimentos,
  lojistas, usuarios, regioes RESTART IDENTITY CASCADE;
`);

// Regiões
add('INSERT INTO regioes (id, nome, latitude, longitude) VALUES');
add(D.REGIOES.map((r) => `  (${q(r.id)}, ${q(r.nome)}, ${r.lat}, ${r.lon})`).join(',\n') + ';\n');

// Categorias
add('INSERT INTO categorias (nome) VALUES');
add(D.CATEGORIAS.map((c) => `  (${q(c)})`).join(',\n') + ';\n');

// Usuários: id 1 = cliente demo; ids 2..7 = lojistas das lojas 1..6
add('INSERT INTO usuarios (id, nome, email, senha_hash, papel, telefone) OVERRIDING SYSTEM VALUE VALUES');
const usuarios = [`  (1, ${q(D.DEMO_CLIENTE.nome)}, ${q(D.DEMO_CLIENTE.email)}, ${q(hash)}, 'cliente', '91900000100')`];
D.LOJAS_INICIAIS.forEach((l) => {
  usuarios.push(`  (${l.id + 1}, ${q('Responsável ' + l.nome)}, ${q(l.email)}, ${q(hash)}, 'lojista', ${q(digitos(l.telefone))})`);
});
add(usuarios.join(',\n') + ';\n');

add('INSERT INTO lojistas (usuario_id, cnpj) VALUES');
add(D.LOJAS_INICIAIS.map((l) => `  (${l.id + 1}, ${q(digitos(l.cnpj))})`).join(',\n') + ';\n');

// Estabelecimentos: coordenadas = centro do bairro + pequeno deslocamento FICTÍCIO
add('INSERT INTO estabelecimentos (id, lojista_id, nome, segmento, regiao_id, endereco, horario, telefone, email, descricao, latitude, longitude) OVERRIDING SYSTEM VALUE VALUES');
add(D.LOJAS_INICIAIS.map((l) => {
  const reg = D.REGIOES.find((r) => r.id === l.regiao);
  const lat = (reg.lat + ((l.id % 3) - 1) * 0.0015).toFixed(6);
  const lon = (reg.lon + ((l.id % 2) ? 0.0012 : -0.0012)).toFixed(6);
  return `  (${l.id}, ${l.id + 1}, ${q(l.nome)}, ${q(l.segmento)}, ${q(l.regiao)}, ${q(l.endereco)}, ${q(l.horario)}, ${q(digitos(l.telefone))}, ${q(l.email)}, ${q(l.descricao)}, ${lat}, ${lon})`;
}).join(',\n') + ';\n');

// Produtos
add('INSERT INTO produtos (id, estabelecimento_id, categoria_id, nome, descricao, preco, tamanhos, cores, emoji, fundo, criado_em) OVERRIDING SYSTEM VALUE VALUES');
add(D.PRODUTOS_INICIAIS.map((p) =>
  `  (${p.id}, ${p.lojaId}, (SELECT id FROM categorias WHERE nome = ${q(p.categoria)}), ${q(p.nome)}, ${q(p.descricao)}, ${p.preco}, ${arr(p.tamanhos)}, ${arr(p.cores)}, ${q(p.emoji)}, ${q(p.fundo)}, ${quando(p.criadoEm)})`
).join(',\n') + ';\n');

add('INSERT INTO estoque (produto_id, quantidade) VALUES');
add(D.PRODUTOS_INICIAIS.map((p) => `  (${p.id}, ${p.estoque})`).join(',\n') + ';\n');

const promos = D.PRODUTOS_INICIAIS.filter((p) => p.precoPromo);
add('INSERT INTO promocoes (produto_id, preco_promocional) VALUES');
add(promos.map((p) => `  (${p.id}, ${p.precoPromo})`).join(',\n') + ';\n');

// Avaliações de demonstração (sem usuário vinculado)
add('INSERT INTO avaliacoes (produto_id, autor_nome, nota, comentario, com_foto, criado_em) VALUES');
add(D.AVALIACOES_INICIAIS.map((a) =>
  `  (${a.produtoId}, ${q(a.autor)}, ${a.nota}, ${q(a.comentario)}, ${a.foto}, ${quando(a.data)})`
).join(',\n') + ';\n');

// Favoritos, visualizações e notificações da cliente demo
add('INSERT INTO favoritos (usuario_id, estabelecimento_id) VALUES');
add(D.FAVORITOS_INICIAIS.map((id) => `  (1, ${id})`).join(',\n') + ';\n');

add('-- Visualizações totais de cada produto (valores inventados) + as da cliente demo');
add(`INSERT INTO produto_visualizacoes (produto_id, usuario_id)
SELECT p.id, NULL FROM produtos p CROSS JOIN LATERAL generate_series(1, 40 + (p.id * 37) % 90);`);
Object.entries(D.VISUALIZACOES_USUARIO_INICIAIS).forEach(([produto, vezes]) => {
  add(`INSERT INTO produto_visualizacoes (produto_id, usuario_id) SELECT ${produto}, 1 FROM generate_series(1, ${vezes});`);
});
add('');

add('INSERT INTO notificacoes (usuario_id, tipo, texto, lida, criado_em) VALUES');
add(D.NOTIFICACOES_INICIAIS.map((n) =>
  `  (1, ${q(n.tipo)}, ${q(n.texto)}, ${n.lida}, ${quando(n.data)})`
).join(',\n') + ';\n');

// Pedidos de exemplo
add('INSERT INTO pedidos (id, usuario_id, estabelecimento_id, cliente_nome, entrega, endereco, pagamento, status, subtotal, frete, total, criado_em) VALUES');
add(D.pedidos.map((p) =>
  `  (${p.id}, ${p.donoEmail ? 1 : 'NULL'}, ${p.lojaId}, ${q(p.cliente)}, ${q(p.entrega)}, ${q(p.endereco)}, ${q(p.pagamento)}, ${q(p.status)}, ${p.subtotal.toFixed(2)}, ${p.frete.toFixed(2)}, ${p.total.toFixed(2)}, ${quando(p.criadoEm)})`
).join(',\n') + ';\n');

add('INSERT INTO pedido_itens (pedido_id, produto_id, nome, preco, quantidade, tamanho, cor) VALUES');
const itens = [];
D.pedidos.forEach((p) => p.itens.forEach((i) =>
  itens.push(`  (${p.id}, ${i.produtoId}, ${q(i.nome)}, ${i.preco}, ${i.qtd}, ${q(i.tamanho)}, ${q(i.cor)})`)));
add(itens.join(',\n') + ';\n');

add('INSERT INTO pedido_historico (pedido_id, status, criado_em) VALUES');
const hist = [];
D.pedidos.forEach((p) => p.historico.forEach((h) =>
  hist.push(`  (${p.id}, ${q(h.status)}, ${quando(h.data)})`)));
add(hist.join(',\n') + ';\n');

// Os ids dos pedidos de exemplo foram informados à mão: ajusta a sequência.
add(`SELECT setval(pg_get_serial_sequence('pedidos', 'id'), (SELECT max(id) FROM pedidos));`);
// Idem para tabelas com ids explícitos (IDENTITY ALWAYS).
['usuarios', 'estabelecimentos', 'produtos'].forEach((t) =>
  add(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), (SELECT max(id) FROM ${t}));`));

fs.writeFileSync(path.join(RAIZ, 'database/seed.sql'), sql.join('\n') + '\n');
console.log('database/seed.sql gerado:',
  `${D.LOJAS_INICIAIS.length} lojas, ${D.PRODUTOS_INICIAIS.length} produtos, ${D.AVALIACOES_INICIAIS.length} avaliações, ${D.pedidos.length} pedidos.`);
