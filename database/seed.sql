-- =====================================================================
-- YourCloth — dados de demonstração (GERADO por database/tools/gerar-seed.js)
--
-- Tudo aqui é FICTÍCIO: lojas, pessoas, CNPJs, endereços e telefones.
-- Contas de demonstração: senha "demo1234" (bcrypt). NUNCA use em produção.
--   cliente demo: ana@exemplo.com
--   loja demo   : contato@marealta.example
-- Executar este arquivo APAGA os dados atuais do app e recria a demonstração.
-- =====================================================================

TRUNCATE TABLE produto_visualizacoes, notificacoes, avaliacoes, pedido_historico, pedido_itens, pedidos,
  carrinho_itens, carrinhos, favoritos, promocoes, estoque, produtos, categorias, estabelecimentos,
  lojistas, usuarios, regioes RESTART IDENTITY CASCADE;

INSERT INTO regioes (id, nome, latitude, longitude) VALUES
  ('centro', 'Centro', -1.0536, -46.7656),
  ('riozinho', 'Riozinho', -1.062, -46.758),
  ('aldeia', 'Aldeia', -1.045, -46.776),
  ('taira', 'Taíra', -1.07, -46.78);

INSERT INTO categorias (nome) VALUES
  ('Blusas e Camisetas'),
  ('Vestidos'),
  ('Calças'),
  ('Shorts e Saias'),
  ('Casacos'),
  ('Calçados'),
  ('Acessórios'),
  ('Infantil');

INSERT INTO usuarios (id, nome, email, senha_hash, papel, telefone) OVERRIDING SYSTEM VALUE VALUES
  (1, 'Ana Souza', 'ana@exemplo.com', '$2b$10$hLmZAOL1XSoNpTX/sZW3WezA7ZItvKqP5i/GTEmX77A9CuTLOb1j.', 'cliente', '91900000100'),
  (2, 'Responsável Ateliê Maré Alta', 'contato@marealta.example', '$2b$10$hLmZAOL1XSoNpTX/sZW3WezA7ZItvKqP5i/GTEmX77A9CuTLOb1j.', 'lojista', '91900000001'),
  (3, 'Responsável Casa Jambu Masculino', 'contato@casajambu.example', '$2b$10$hLmZAOL1XSoNpTX/sZW3WezA7ZItvKqP5i/GTEmX77A9CuTLOb1j.', 'lojista', '91900000002'),
  (4, 'Responsável Rota Urbana', 'contato@rotaurbana.example', '$2b$10$hLmZAOL1XSoNpTX/sZW3WezA7ZItvKqP5i/GTEmX77A9CuTLOb1j.', 'lojista', '91900000003'),
  (5, 'Responsável Mini Tucumã Kids', 'contato@minitucuma.example', '$2b$10$hLmZAOL1XSoNpTX/sZW3WezA7ZItvKqP5i/GTEmX77A9CuTLOb1j.', 'lojista', '91900000004'),
  (6, 'Responsável Raízes Boutique', 'contato@raizes.example', '$2b$10$hLmZAOL1XSoNpTX/sZW3WezA7ZItvKqP5i/GTEmX77A9CuTLOb1j.', 'lojista', '91900000005'),
  (7, 'Responsável Estação Caeté Sports', 'contato@estacaocaete.example', '$2b$10$hLmZAOL1XSoNpTX/sZW3WezA7ZItvKqP5i/GTEmX77A9CuTLOb1j.', 'lojista', '91900000006');

INSERT INTO lojistas (usuario_id, cnpj) VALUES
  (2, '00000000000101'),
  (3, '00000000000102'),
  (4, '00000000000103'),
  (5, '00000000000104'),
  (6, '00000000000105'),
  (7, '00000000000106');

INSERT INTO estabelecimentos (id, lojista_id, nome, segmento, regiao_id, endereco, horario, telefone, email, descricao, latitude, longitude) OVERRIDING SYSTEM VALUE VALUES
  (1, 2, 'Ateliê Maré Alta', 'Feminino', 'centro', 'Rua das Palmeiras, 120 (fictício)', 'Seg a Sáb, 9h às 18h', '91900000001', 'contato@marealta.example', 'Moda feminina leve para o clima do litoral.', -1.053600, -46.764400),
  (2, 3, 'Casa Jambu Masculino', 'Masculino', 'centro', 'Av. do Porto, 45 (fictício)', 'Seg a Sex, 8h30 às 17h30', '91900000002', 'contato@casajambu.example', 'Camisas, calças e acessórios para o dia a dia.', -1.052100, -46.766800),
  (3, 4, 'Rota Urbana', 'Unissex', 'riozinho', 'Travessa Cais, 8 (fictício)', 'Seg a Sáb, 10h às 19h', '91900000003', 'contato@rotaurbana.example', 'Streetwear com cara de rua e preço de bairro.', -1.063500, -46.756800),
  (4, 5, 'Mini Tucumã Kids', 'Infantil', 'taira', 'Rua do Açaí, 300 (fictício)', 'Seg a Sáb, 9h às 17h', '91900000004', 'contato@minitucuma.example', 'Roupinhas confortáveis para brincar o dia todo.', -1.070000, -46.781200),
  (5, 6, 'Raízes Boutique', 'Feminino', 'aldeia', 'Rua Tapajós, 77 (fictício)', 'Ter a Sáb, 9h às 18h', '91900000005', 'contato@raizes.example', 'Peças autorais com inspiração regional.', -1.043500, -46.774800),
  (6, 7, 'Estação Caeté Sports', 'Esportivo', 'riozinho', 'Av. Beira-Rio, 510 (fictício)', 'Seg a Sáb, 8h às 19h', '91900000006', 'contato@estacaocaete.example', 'Roupas e tênis para treinar e correr.', -1.063500, -46.759200);

INSERT INTO produtos (id, estabelecimento_id, categoria_id, nome, descricao, preco, tamanhos, cores, emoji, fundo, criado_em) OVERRIDING SYSTEM VALUE VALUES
  (1, 1, (SELECT id FROM categorias WHERE nome = 'Vestidos'), 'Vestido Açaí', 'Vestido de viscose com caimento solto e bolsos laterais.', 129.9, ARRAY['P', 'M', 'G']::text[], ARRAY['Vermelho', 'Preto']::text[], '👗', '#f2d6c4', now() - interval '5 hours'),
  (2, 1, (SELECT id FROM categorias WHERE nome = 'Blusas e Camisetas'), 'Blusa Cetim Aurora', 'Blusa de cetim com gola laço, ótima para o trabalho.', 79.9, ARRAY['P', 'M', 'G']::text[], ARRAY['Branco', 'Rosa', 'Bege']::text[], '👚', '#e8cfd8', now() - interval '30 hours'),
  (3, 1, (SELECT id FROM categorias WHERE nome = 'Calças'), 'Calça Alfaiataria Lótus', 'Calça reta de cintura alta, tecido leve e elegante.', 159.9, ARRAY['36', '38', '40', '42']::text[], ARRAY['Preto', 'Bege']::text[], '👖', '#d6dbea', now() - interval '100 hours'),
  (4, 1, (SELECT id FROM categorias WHERE nome = 'Shorts e Saias'), 'Saia Midi Buriti', 'Saia midi plissada com elástico confortável na cintura.', 109.9, ARRAY['P', 'M', 'G']::text[], ARRAY['Bege', 'Verde', 'Preto']::text[], '🧵', '#d9e4d0', now() - interval '220 hours'),
  (5, 2, (SELECT id FROM categorias WHERE nome = 'Blusas e Camisetas'), 'Camisa Linho Praia', 'Camisa de linho fresquinha, manga longa ou dobrada.', 139.9, ARRAY['P', 'M', 'G', 'GG']::text[], ARRAY['Branco', 'Azul', 'Bege']::text[], '👔', '#cfe3e0', now() - interval '8 hours'),
  (6, 2, (SELECT id FROM categorias WHERE nome = 'Calças'), 'Calça Chino Marajó', 'Chino com elastano, corte slim e muito conforto.', 169.9, ARRAY['38', '40', '42', '44']::text[], ARRAY['Bege', 'Azul', 'Preto']::text[], '👖', '#efe2b8', now() - interval '60 hours'),
  (7, 2, (SELECT id FROM categorias WHERE nome = 'Shorts e Saias'), 'Bermuda Sarja Guamá', 'Bermuda de sarja com bolsos funcionais.', 99.9, ARRAY['38', '40', '42', '44']::text[], ARRAY['Azul', 'Verde', 'Bege']::text[], '🩳', '#d6dbea', now() - interval '150 hours'),
  (8, 2, (SELECT id FROM categorias WHERE nome = 'Acessórios'), 'Cinto Couro Vaqueiro', 'Cinto de couro com fivela metálica, ajuste em vários furos.', 69.9, ARRAY['Único']::text[], ARRAY['Preto', 'Marrom']::text[], '🧷', '#f2d6c4', now() - interval '260 hours'),
  (9, 3, (SELECT id FROM categorias WHERE nome = 'Blusas e Camisetas'), 'Camiseta Oversized Maresia', 'Algodão grosso, modelagem ampla e estampa nas costas.', 89.9, ARRAY['M', 'G', 'GG']::text[], ARRAY['Preto', 'Branco', 'Verde']::text[], '👕', '#d9e4d0', now() - interval '20 hours'),
  (10, 3, (SELECT id FROM categorias WHERE nome = 'Casacos'), 'Moletom Canguru Cais', 'Moletom flanelado com capuz e bolso canguru.', 189.9, ARRAY['M', 'G', 'GG']::text[], ARRAY['Cinza', 'Preto']::text[], '🧥', '#d6dbea', now() - interval '200 hours'),
  (11, 3, (SELECT id FROM categorias WHERE nome = 'Casacos'), 'Jaqueta Corta-Vento Tide', 'Jaqueta leve que protege da chuva fina e do vento.', 219.9, ARRAY['M', 'G', 'GG']::text[], ARRAY['Preto', 'Azul']::text[], '🧥', '#cfe3e0', now() - interval '12 hours'),
  (12, 3, (SELECT id FROM categorias WHERE nome = 'Acessórios'), 'Boné Aba Reta Calçada', 'Boné com regulagem e bordado discreto na frente.', 59.9, ARRAY['Único']::text[], ARRAY['Preto', 'Branco', 'Vermelho']::text[], '🧢', '#e8cfd8', now() - interval '300 hours'),
  (13, 3, (SELECT id FROM categorias WHERE nome = 'Calçados'), 'Tênis Calçada Urbano', 'Tênis casual com solado macio e design minimalista.', 249.9, ARRAY['39', '40', '41', '42', '43']::text[], ARRAY['Branco', 'Preto']::text[], '👟', '#efe2b8', now() - interval '48 hours'),
  (14, 4, (SELECT id FROM categorias WHERE nome = 'Infantil'), 'Conjunto Brincadeira', 'Camiseta e short de malha macia para brincar à vontade.', 89.9, ARRAY['2', '4', '6', '8']::text[], ARRAY['Azul', 'Verde', 'Rosa']::text[], '🧸', '#efe2b8', now() - interval '70 hours'),
  (15, 4, (SELECT id FROM categorias WHERE nome = 'Infantil'), 'Vestidinho Ipê', 'Vestidinho rodado de algodão com estampa de flores.', 79.9, ARRAY['2', '4', '6', '8']::text[], ARRAY['Rosa', 'Vermelho']::text[], '👗', '#e8cfd8', now() - interval '24 hours'),
  (16, 4, (SELECT id FROM categorias WHERE nome = 'Infantil'), 'Camiseta Dino Verde', 'Camiseta de algodão com dinossauro que brilha no escuro.', 39.9, ARRAY['2', '4', '6', '8']::text[], ARRAY['Verde', 'Azul']::text[], '🦖', '#d9e4d0', now() - interval '90 hours'),
  (17, 4, (SELECT id FROM categorias WHERE nome = 'Infantil'), 'Sandália Borboleta', 'Sandália leve com velcro, fácil de calçar.', 69.9, ARRAY['24', '26', '28', '30']::text[], ARRAY['Rosa', 'Branco']::text[], '🦋', '#f2d6c4', now() - interval '240 hours'),
  (18, 5, (SELECT id FROM categorias WHERE nome = 'Vestidos'), 'Vestido Longo Cumaru', 'Vestido longo com fenda lateral e alças ajustáveis.', 189.9, ARRAY['P', 'M', 'G']::text[], ARRAY['Verde', 'Preto', 'Bege']::text[], '👗', '#d9e4d0', now() - interval '36 hours'),
  (19, 5, (SELECT id FROM categorias WHERE nome = 'Casacos'), 'Kimono Estampado Jurema', 'Kimono leve para usar por cima de vestidos e blusas.', 149.9, ARRAY['Único']::text[], ARRAY['Bege', 'Rosa']::text[], '🥻', '#e8cfd8', now() - interval '16 hours'),
  (20, 5, (SELECT id FROM categorias WHERE nome = 'Acessórios'), 'Bolsa Palha Trançada', 'Bolsa artesanal de palha com alça de couro.', 119.9, ARRAY['Único']::text[], ARRAY['Bege', 'Marrom']::text[], '👜', '#efe2b8', now() - interval '120 hours'),
  (21, 5, (SELECT id FROM categorias WHERE nome = 'Calçados'), 'Sandália Rasteira Tauá', 'Rasteira de tiras macias, ideal para o dia inteiro.', 99.9, ARRAY['35', '36', '37', '38', '39']::text[], ARRAY['Marrom', 'Bege']::text[], '🩴', '#f2d6c4', now() - interval '72 hours'),
  (22, 5, (SELECT id FROM categorias WHERE nome = 'Shorts e Saias'), 'Shorts Linho Salgado', 'Short de linho com cintura elástica e bolsos.', 89.9, ARRAY['P', 'M', 'G']::text[], ARRAY['Branco', 'Bege']::text[], '🩳', '#cfe3e0', now() - interval '180 hours'),
  (23, 6, (SELECT id FROM categorias WHERE nome = 'Blusas e Camisetas'), 'Camiseta Dry Fit Corrida', 'Tecido que seca rápido e tem proteção contra o sol.', 79.9, ARRAY['P', 'M', 'G', 'GG']::text[], ARRAY['Azul', 'Preto', 'Vermelho']::text[], '🎽', '#d6dbea', now() - interval '10 hours'),
  (24, 6, (SELECT id FROM categorias WHERE nome = 'Shorts e Saias'), 'Shorts Treino Flex', 'Short leve com bolso para celular e forro interno.', 69.9, ARRAY['P', 'M', 'G', 'GG']::text[], ARRAY['Preto', 'Azul']::text[], '🩳', '#efe2b8', now() - interval '44 hours'),
  (25, 6, (SELECT id FROM categorias WHERE nome = 'Calças'), 'Legging Alta Compressão', 'Legging de cintura alta que não fica transparente.', 109.9, ARRAY['P', 'M', 'G']::text[], ARRAY['Preto', 'Cinza']::text[], '🏃', '#d9e4d0', now() - interval '130 hours'),
  (26, 6, (SELECT id FROM categorias WHERE nome = 'Calçados'), 'Tênis Corrida Leve', 'Tênis com amortecimento leve para treinos e corridas.', 279.9, ARRAY['38', '39', '40', '41', '42', '43']::text[], ARRAY['Azul', 'Preto', 'Cinza']::text[], '👟', '#cfe3e0', now() - interval '6 hours');

INSERT INTO estoque (produto_id, quantidade) VALUES
  (1, 8),
  (2, 12),
  (3, 6),
  (4, 9),
  (5, 10),
  (6, 7),
  (7, 9),
  (8, 14),
  (9, 15),
  (10, 5),
  (11, 4),
  (12, 20),
  (13, 6),
  (14, 10),
  (15, 8),
  (16, 14),
  (17, 6),
  (18, 5),
  (19, 7),
  (20, 9),
  (21, 11),
  (22, 10),
  (23, 18),
  (24, 15),
  (25, 12),
  (26, 5);

INSERT INTO promocoes (produto_id, preco_promocional) VALUES
  (1, 99.9),
  (5, 109.9),
  (9, 69.9),
  (11, 179.9),
  (15, 59.9),
  (19, 119.9),
  (24, 54.9);

INSERT INTO avaliacoes (produto_id, autor_nome, nota, comentario, com_foto, criado_em) VALUES
  (1, 'Marina', 5, 'Caimento lindo e tecido fresquinho.', true, now() - interval '300 hours'),
  (1, 'Luana', 4, 'Bonito, mas o tamanho M ficou um pouco grande.', false, now() - interval '200 hours'),
  (2, 'Rita', 5, 'Cetim de qualidade, recomendo.', false, now() - interval '150 hours'),
  (3, 'Bianca', 4, 'Ótima para trabalhar, serve certinho.', false, now() - interval '120 hours'),
  (5, 'Rafael', 5, 'Fresca e não amassa tanto.', true, now() - interval '100 hours'),
  (6, 'Júlio', 4, 'Boa calça, entrega rápida.', false, now() - interval '90 hours'),
  (9, 'Diego', 5, 'Estampa ótima e malha grossa.', false, now() - interval '80 hours'),
  (11, 'Caio', 4, 'Protege bem da chuva fina.', false, now() - interval '70 hours'),
  (13, 'Léo', 3, 'Bonito, porém o solado é meio duro no começo.', false, now() - interval '65 hours'),
  (15, 'Mônica', 5, 'Minha filha amou o vestidinho!', true, now() - interval '60 hours'),
  (18, 'Ivete', 5, 'Vestido lindo para festa de dia.', false, now() - interval '55 hours'),
  (20, 'Sônia', 4, 'Artesanato caprichado.', false, now() - interval '50 hours'),
  (23, 'Léo', 5, 'Seca rápido, ótima para correr no calor.', false, now() - interval '45 hours'),
  (26, 'Paulo', 4, 'Leve e confortável nos treinos longos.', false, now() - interval '40 hours');

INSERT INTO favoritos (usuario_id, estabelecimento_id) VALUES
  (1, 1);

-- Visualizações totais de cada produto (valores inventados) + as da cliente demo
INSERT INTO produto_visualizacoes (produto_id, usuario_id)
SELECT p.id, NULL FROM produtos p CROSS JOIN LATERAL generate_series(1, 40 + (p.id * 37) % 90);
INSERT INTO produto_visualizacoes (produto_id, usuario_id) SELECT 1, 1 FROM generate_series(1, 3);
INSERT INTO produto_visualizacoes (produto_id, usuario_id) SELECT 2, 1 FROM generate_series(1, 2);
INSERT INTO produto_visualizacoes (produto_id, usuario_id) SELECT 5, 1 FROM generate_series(1, 1);

INSERT INTO notificacoes (usuario_id, tipo, texto, lida, criado_em) VALUES
  (1, 'loja', 'Ateliê Maré Alta colocou o Vestido Açaí em promoção.', false, now() - interval '5 hours'),
  (1, 'pedido', 'Pedido #1017 (Casa Jambu Masculino): sua compra está em preparação.', false, now() - interval '10 hours'),
  (1, 'pedido', 'Pedido #1011 entregue! Que tal avaliar a peça?', true, now() - interval '70 hours');

INSERT INTO pedidos (id, usuario_id, estabelecimento_id, cliente_nome, entrega, endereco, pagamento, status, subtotal, frete, total, criado_em) VALUES
  (1001, NULL, 1, 'Camila R.', 'entrega', 'Rua das Mangueiras, 100 (endereço fictício)', 'pix', 'entregue', 99.90, 8.00, 107.90, now() - interval '144 hours'),
  (1002, NULL, 1, 'Luana P.', 'retirada', '', 'cartao', 'entregue', 159.80, 0.00, 159.80, now() - interval '120 hours'),
  (1003, NULL, 1, 'Rita M.', 'entrega', 'Rua das Mangueiras, 100 (endereço fictício)', 'cartao', 'entregue', 239.80, 8.00, 247.80, now() - interval '96 hours'),
  (1004, NULL, 1, 'Bianca T.', 'retirada', '', 'pix', 'entregue', 109.90, 0.00, 109.90, now() - interval '72 hours'),
  (1005, NULL, 1, 'Sônia A.', 'entrega', 'Rua das Mangueiras, 100 (endereço fictício)', 'boleto', 'entregue', 199.80, 8.00, 207.80, now() - interval '48 hours'),
  (1006, NULL, 1, 'Helena C.', 'entrega', 'Rua das Mangueiras, 100 (endereço fictício)', 'pix', 'saiu', 79.90, 8.00, 87.90, now() - interval '24 hours'),
  (1007, NULL, 1, 'Paula D.', 'retirada', '', 'cartao', 'preparando', 99.90, 0.00, 99.90, now() - interval '7.2 hours'),
  (1008, NULL, 1, 'Vivian S.', 'entrega', 'Rua das Mangueiras, 100 (endereço fictício)', 'pix', 'aguardando', 269.80, 8.00, 277.80, now() - interval '2.4 hours'),
  (1009, NULL, 1, 'Tânia F.', 'retirada', '', 'cartao', 'aguardando', 239.70, 0.00, 239.70, now() - interval '1.2 hours'),
  (1010, NULL, 2, 'Rafael O.', 'entrega', 'Rua das Mangueiras, 100 (endereço fictício)', 'pix', 'entregue', 109.90, 8.00, 117.90, now() - interval '120 hours'),
  (1012, NULL, 3, 'Diego L.', 'entrega', 'Rua das Mangueiras, 100 (endereço fictício)', 'pix', 'entregue', 139.80, 8.00, 147.80, now() - interval '48 hours'),
  (1013, NULL, 3, 'Caio N.', 'retirada', '', 'cartao', 'preparando', 179.90, 0.00, 179.90, now() - interval '24 hours'),
  (1014, NULL, 4, 'Mônica B.', 'entrega', 'Rua das Mangueiras, 100 (endereço fictício)', 'cartao', 'entregue', 59.90, 8.00, 67.90, now() - interval '96 hours'),
  (1015, NULL, 5, 'Ivete G.', 'entrega', 'Rua das Mangueiras, 100 (endereço fictício)', 'pix', 'entregue', 189.90, 8.00, 197.90, now() - interval '48 hours'),
  (1016, NULL, 6, 'Léo K.', 'retirada', '', 'pix', 'entregue', 214.70, 0.00, 214.70, now() - interval '72 hours'),
  (1011, 1, 2, 'Ana Souza', 'retirada', '', 'cartao', 'entregue', 169.90, 0.00, 169.90, now() - interval '72 hours'),
  (1017, 1, 2, 'Ana Souza', 'entrega', 'Rua das Mangueiras, 100 (endereço fictício)', 'pix', 'preparando', 109.90, 8.00, 117.90, now() - interval '12 hours');

INSERT INTO pedido_itens (pedido_id, produto_id, nome, preco, quantidade, tamanho, cor) VALUES
  (1001, 1, 'Vestido Açaí', 99.9, 1, 'M', 'Vermelho'),
  (1002, 2, 'Blusa Cetim Aurora', 79.9, 2, 'P', 'Branco'),
  (1003, 3, 'Calça Alfaiataria Lótus', 159.9, 1, '40', 'Preto'),
  (1003, 2, 'Blusa Cetim Aurora', 79.9, 1, 'M', 'Rosa'),
  (1004, 4, 'Saia Midi Buriti', 109.9, 1, 'M', 'Bege'),
  (1005, 1, 'Vestido Açaí', 99.9, 2, 'G', 'Preto'),
  (1006, 2, 'Blusa Cetim Aurora', 79.9, 1, 'G', 'Bege'),
  (1007, 1, 'Vestido Açaí', 99.9, 1, 'P', 'Vermelho'),
  (1008, 3, 'Calça Alfaiataria Lótus', 159.9, 1, '38', 'Preto'),
  (1008, 4, 'Saia Midi Buriti', 109.9, 1, 'P', 'Bege'),
  (1009, 2, 'Blusa Cetim Aurora', 79.9, 3, 'M', 'Branco'),
  (1010, 5, 'Camisa Linho Praia', 109.9, 1, 'M', 'Branco'),
  (1012, 9, 'Camiseta Oversized Maresia', 69.9, 2, 'G', 'Preto'),
  (1013, 11, 'Jaqueta Corta-Vento Tide', 179.9, 1, 'M', 'Preto'),
  (1014, 15, 'Vestidinho Ipê', 59.9, 1, '4', 'Rosa'),
  (1015, 18, 'Vestido Longo Cumaru', 189.9, 1, 'M', 'Verde'),
  (1016, 23, 'Camiseta Dry Fit Corrida', 79.9, 2, 'M', 'Azul'),
  (1016, 24, 'Shorts Treino Flex', 54.9, 1, 'M', 'Preto'),
  (1011, 6, 'Calça Chino Marajó', 169.9, 1, '40', 'Bege'),
  (1017, 5, 'Camisa Linho Praia', 109.9, 1, 'G', 'Azul');

INSERT INTO pedido_historico (pedido_id, status, criado_em) VALUES
  (1001, 'aguardando', now() - interval '144 hours'),
  (1001, 'confirmado', now() - interval '142 hours'),
  (1001, 'preparando', now() - interval '140 hours'),
  (1001, 'saiu', now() - interval '138 hours'),
  (1001, 'entregue', now() - interval '136 hours'),
  (1002, 'aguardando', now() - interval '120 hours'),
  (1002, 'confirmado', now() - interval '118 hours'),
  (1002, 'preparando', now() - interval '116 hours'),
  (1002, 'saiu', now() - interval '114 hours'),
  (1002, 'entregue', now() - interval '112 hours'),
  (1003, 'aguardando', now() - interval '96 hours'),
  (1003, 'confirmado', now() - interval '94 hours'),
  (1003, 'preparando', now() - interval '92 hours'),
  (1003, 'saiu', now() - interval '90 hours'),
  (1003, 'entregue', now() - interval '88 hours'),
  (1004, 'aguardando', now() - interval '72 hours'),
  (1004, 'confirmado', now() - interval '70 hours'),
  (1004, 'preparando', now() - interval '68 hours'),
  (1004, 'saiu', now() - interval '66 hours'),
  (1004, 'entregue', now() - interval '64 hours'),
  (1005, 'aguardando', now() - interval '48 hours'),
  (1005, 'confirmado', now() - interval '46 hours'),
  (1005, 'preparando', now() - interval '44 hours'),
  (1005, 'saiu', now() - interval '42 hours'),
  (1005, 'entregue', now() - interval '40 hours'),
  (1006, 'aguardando', now() - interval '24 hours'),
  (1006, 'confirmado', now() - interval '22 hours'),
  (1006, 'preparando', now() - interval '20 hours'),
  (1006, 'saiu', now() - interval '18 hours'),
  (1007, 'aguardando', now() - interval '7.2 hours'),
  (1007, 'confirmado', now() - interval '5.2 hours'),
  (1007, 'preparando', now() - interval '3.2 hours'),
  (1008, 'aguardando', now() - interval '2.4 hours'),
  (1009, 'aguardando', now() - interval '1.2 hours'),
  (1010, 'aguardando', now() - interval '120 hours'),
  (1010, 'confirmado', now() - interval '118 hours'),
  (1010, 'preparando', now() - interval '116 hours'),
  (1010, 'saiu', now() - interval '114 hours'),
  (1010, 'entregue', now() - interval '112 hours'),
  (1012, 'aguardando', now() - interval '48 hours'),
  (1012, 'confirmado', now() - interval '46 hours'),
  (1012, 'preparando', now() - interval '44 hours'),
  (1012, 'saiu', now() - interval '42 hours'),
  (1012, 'entregue', now() - interval '40 hours'),
  (1013, 'aguardando', now() - interval '24 hours'),
  (1013, 'confirmado', now() - interval '22 hours'),
  (1013, 'preparando', now() - interval '20 hours'),
  (1014, 'aguardando', now() - interval '96 hours'),
  (1014, 'confirmado', now() - interval '94 hours'),
  (1014, 'preparando', now() - interval '92 hours'),
  (1014, 'saiu', now() - interval '90 hours'),
  (1014, 'entregue', now() - interval '88 hours'),
  (1015, 'aguardando', now() - interval '48 hours'),
  (1015, 'confirmado', now() - interval '46 hours'),
  (1015, 'preparando', now() - interval '44 hours'),
  (1015, 'saiu', now() - interval '42 hours'),
  (1015, 'entregue', now() - interval '40 hours'),
  (1016, 'aguardando', now() - interval '72 hours'),
  (1016, 'confirmado', now() - interval '70 hours'),
  (1016, 'preparando', now() - interval '68 hours'),
  (1016, 'saiu', now() - interval '66 hours'),
  (1016, 'entregue', now() - interval '64 hours'),
  (1011, 'aguardando', now() - interval '72 hours'),
  (1011, 'confirmado', now() - interval '70 hours'),
  (1011, 'preparando', now() - interval '68 hours'),
  (1011, 'saiu', now() - interval '66 hours'),
  (1011, 'entregue', now() - interval '64 hours'),
  (1017, 'aguardando', now() - interval '12 hours'),
  (1017, 'confirmado', now() - interval '10 hours'),
  (1017, 'preparando', now() - interval '8 hours');

SELECT setval(pg_get_serial_sequence('pedidos', 'id'), (SELECT max(id) FROM pedidos));
SELECT setval(pg_get_serial_sequence('usuarios', 'id'), (SELECT max(id) FROM usuarios));
SELECT setval(pg_get_serial_sequence('estabelecimentos', 'id'), (SELECT max(id) FROM estabelecimentos));
SELECT setval(pg_get_serial_sequence('produtos', 'id'), (SELECT max(id) FROM produtos));
