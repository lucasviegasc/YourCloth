'use strict';
// Esquemas de validação (Zod) de tudo que entra pela API.
const { z } = require('zod');

const SEGMENTOS = ['Feminino', 'Masculino', 'Unissex', 'Infantil', 'Esportivo'];
const STATUS = ['aguardando', 'confirmado', 'preparando', 'saiu', 'entregue', 'recusado'];

const texto = (min, max, msg) =>
  z.string({ error: msg }).trim().min(min, msg).max(max, `Use no máximo ${max} caracteres.`);
const digitos = (s) => String(s).replace(/\D/g, '');

const email = z.string({ error: 'Digite um e-mail válido.' }).trim().toLowerCase()
  .max(120).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Digite um e-mail válido.');
const senha = z.string({ error: 'Informe a senha.' }).min(8, 'A senha deve ter no mínimo 8 caracteres.').max(72, 'Senha longa demais (máx. 72).');
const telefone = z.string({ error: 'Use DDD + número.' }).transform(digitos)
  .refine((d) => d.length === 10 || d.length === 11, 'Use DDD + número.');
const cnpj = z.string({ error: 'O CNPJ tem 14 números.' }).transform(digitos)
  .refine((d) => d.length === 14, 'O CNPJ tem 14 números.');

const id = z.coerce.number().int().positive();
const inteiroOpcional = z.coerce.number().int();
const booleanoQuery = z.enum(['true', 'false', '1', '0']).transform((v) => v === 'true' || v === '1');

// ---------- Autenticação ----------
const cadastroCliente = z.object({
  nome: texto(3, 120, 'Digite o nome completo.'),
  email, senha, telefone
});
const cadastroLoja = z.object({
  nome: texto(2, 80, 'Digite o nome da loja.'),
  cnpj, telefone, email, senha,
  segmento: z.enum(SEGMENTOS, { error: 'Segmento inválido.' }),
  regiao: z.string().trim().min(1, 'Escolha o bairro.'),
  descricao: texto(10, 300, 'Conte um pouco mais (mín. 10 letras).')
});
const login = z.object({
  email, senha: z.string().min(1, 'Digite a senha.').max(72),
  tipo: z.enum(['cliente', 'loja']).optional()
});
const demo = z.object({ tipo: z.enum(['cliente', 'loja']) });

// ---------- Catálogo ----------
const buscaProdutos = z.object({
  regiao: z.string().trim().optional(),
  lojaId: id.optional(),
  q: z.string().trim().max(80).optional(),
  categoria: z.string().trim().optional(),
  tamanho: z.string().trim().optional(),
  cor: z.string().trim().optional(),
  precoMin: z.coerce.number().min(0).optional(),
  precoMax: z.coerce.number().min(0).optional(),
  notaMin: z.coerce.number().min(0).max(5).optional(),
  promocao: booleanoQuery.optional(),
  disponiveis: booleanoQuery.optional(),
  ordem: z.enum(['recentes', 'preco_asc', 'preco_desc', 'avaliacao']).default('recentes'),
  limite: z.coerce.number().int().min(1).max(200).default(100),
  pagina: z.coerce.number().int().min(1).default(1)
});
const lojasProximas = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  raioKm: z.coerce.number().positive().max(200).default(10),
  limite: z.coerce.number().int().min(1).max(50).default(20)
});
const listaLojas = z.object({ regiao: z.string().trim().optional() });
const params = { id: z.object({ id }), lojaId: z.object({ lojaId: id }), itemId: z.object({ itemId: id }) };

// ---------- Cliente ----------
const itemCarrinho = z.object({
  produtoId: id,
  tamanho: texto(1, 20, 'Escolha o tamanho.'),
  cor: texto(1, 20, 'Escolha a cor.')
});
const quantidadeCarrinho = z.object({ quantidade: z.coerce.number().int().min(0).max(99) });
const checkout = z.object({
  entrega: z.enum(['entrega', 'retirada'], { error: 'Escolha entrega ou retirada.' }),
  endereco: z.string().trim().max(200).optional().default(''),
  pagamento: z.enum(['cartao', 'pix', 'boleto'], { error: 'Escolha a forma de pagamento.' }),
  // Simulação acadêmica: permite demonstrar o ramo "pagamento recusado".
  simularRecusa: z.boolean().optional().default(false)
}).superRefine((d, ctx) => {
  if (d.entrega === 'entrega' && d.endereco.length < 5) {
    ctx.addIssue({ code: 'custom', path: ['endereco'], message: 'Informe o endereço de entrega (pode ser fictício).' });
  }
});
const avaliacao = z.object({
  produtoId: id,
  nota: z.coerce.number().int().min(1, 'Dê uma nota de 1 a 5.').max(5, 'Dê uma nota de 1 a 5.'),
  comentario: z.string().trim().max(300).optional().default(''),
  comFoto: z.boolean().optional().default(false)
});
const exclusaoConta = z.object({ senha: z.string().min(1, 'Informe a senha.').max(72) });
const perfilCliente = z.object({ nome: texto(3, 120, 'Digite o nome completo.').optional(), telefone: telefone.optional() });

// ---------- Lojista ----------
const produto = z.object({
  nome: texto(3, 60, 'Digite o nome do produto (mín. 3 letras).'),
  categoria: z.string().trim().min(1, 'Escolha a categoria.'),
  preco: z.coerce.number({ error: 'Informe um preço maior que zero.' }).positive('Informe um preço maior que zero.').max(99999),
  precoPromo: z.coerce.number().positive().max(99999).nullable().optional(),
  estoque: z.coerce.number({ error: 'Informe o estoque (0 ou mais).' }).int().min(0, 'Informe o estoque (0 ou mais).').max(100000),
  tamanhos: z.array(z.string().trim().min(1).max(20)).min(1, 'Informe ao menos um tamanho, como P, M, G.').max(15),
  cores: z.array(z.string().trim().min(1).max(20)).min(1, 'Marque ao menos uma cor.').max(15),
  emoji: z.string().max(8).optional().default(''),
  descricao: texto(10, 300, 'Descreva o produto (mín. 10 letras).')
}).superRefine((d, ctx) => {
  if (d.precoPromo != null && d.precoPromo >= d.preco) {
    ctx.addIssue({ code: 'custom', path: ['precoPromo'], message: 'A promoção deve ser menor que o preço.' });
  }
});
const statusPedido = z.object({ status: z.enum(STATUS) });
const promocao = z.object({
  produtoId: id,
  precoPromocional: z.coerce.number().positive().max(99999),
  fimEm: z.coerce.date().optional().nullable()
});
const perfilLoja = z.object({
  endereco: texto(5, 160, 'Informe o endereço.').optional(),
  horario: texto(3, 80, 'Informe o horário.').optional(),
  telefone: telefone.optional(),
  descricao: texto(10, 300, 'Conte um pouco mais (mín. 10 letras).').optional(),
  latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
  longitude: z.coerce.number().min(-180).max(180).nullable().optional()
});
const metricas = z.object({ tz: inteiroOpcional.min(-840).max(840).default(0) });

module.exports = {
  SEGMENTOS, STATUS, cadastroCliente, cadastroLoja, login, demo, buscaProdutos, lojasProximas, listaLojas,
  params, exclusaoConta, itemCarrinho, quantidadeCarrinho, checkout, avaliacao, perfilCliente, produto, statusPedido,
  promocao, perfilLoja, metricas
};
