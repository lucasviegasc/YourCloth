-- =====================================================================
-- YourCloth — esquema completo do banco (GERADO a partir de database/migrations/)
-- Não edite à mão: crie uma nova migration e rode  node database/tools/gerar-schema.js
-- Para criar o banco do zero:  psql -d yourcloth -f database/schema.sql
-- =====================================================================

-- =====================================================================
-- YourCloth — migration 001: schema inicial
-- PostgreSQL 14+
--
-- Convenções:
--   * nomes de tabelas e colunas em português, sem acentos;
--   * dinheiro em NUMERIC(10,2) (nunca float);
--   * datas em TIMESTAMPTZ;
--   * "loja" na interface = "estabelecimento" no banco.
-- =====================================================================

-- ---------- Regiões (bairros atendidos) ----------
CREATE TABLE regioes (
  id        TEXT PRIMARY KEY,
  nome      TEXT NOT NULL,
  latitude  NUMERIC(9,6) NOT NULL CHECK (latitude  BETWEEN -90  AND 90),
  longitude NUMERIC(9,6) NOT NULL CHECK (longitude BETWEEN -180 AND 180)
);

-- ---------- Usuários (clientes e lojistas) ----------
-- Só guardamos o necessário (minimização, LGPD art. 6º, III):
-- CPF e data de nascimento NÃO são armazenados.
CREATE TABLE usuarios (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome       TEXT NOT NULL CHECK (char_length(nome) BETWEEN 2 AND 120),
  email      TEXT NOT NULL CHECK (email = lower(email) AND position('@' IN email) > 1),
  senha_hash TEXT NOT NULL,
  papel      TEXT NOT NULL CHECK (papel IN ('cliente', 'lojista')),
  telefone   TEXT CHECK (telefone IS NULL OR telefone ~ '^[0-9]{10,11}$'),
  ativo      BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX usuarios_email_uq ON usuarios (email);

-- ---------- Lojistas (dados do responsável comercial) ----------
CREATE TABLE lojistas (
  usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  cnpj       TEXT NOT NULL CHECK (cnpj ~ '^[0-9]{14}$')
);
CREATE UNIQUE INDEX lojistas_cnpj_uq ON lojistas (cnpj);

-- ---------- Estabelecimentos (as "lojas" do app) ----------
-- UNIQUE(lojista_id): hoje um lojista tem uma loja (é o que a interface
-- assume). Para permitir várias, basta remover este índice.
CREATE TABLE estabelecimentos (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lojista_id  INTEGER NOT NULL REFERENCES lojistas(usuario_id) ON DELETE CASCADE,
  nome        TEXT NOT NULL CHECK (char_length(nome) BETWEEN 2 AND 80),
  segmento    TEXT NOT NULL CHECK (segmento IN ('Feminino','Masculino','Unissex','Infantil','Esportivo')),
  regiao_id   TEXT NOT NULL REFERENCES regioes(id),
  endereco    TEXT NOT NULL DEFAULT 'Endereço a informar',
  horario     TEXT NOT NULL DEFAULT 'Seg a Sáb, 9h às 18h',
  telefone    TEXT,
  email       TEXT,
  descricao   TEXT NOT NULL DEFAULT '',
  latitude    NUMERIC(9,6) CHECK (latitude  IS NULL OR latitude  BETWEEN -90  AND 90),
  longitude   NUMERIC(9,6) CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX estabelecimentos_lojista_uq ON estabelecimentos (lojista_id);
CREATE INDEX estabelecimentos_regiao_idx ON estabelecimentos (regiao_id);

-- ---------- Categorias ----------
CREATE TABLE categorias (
  id   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome TEXT NOT NULL UNIQUE
);

-- ---------- Produtos ----------
CREATE TABLE produtos (
  id                 INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  estabelecimento_id INTEGER NOT NULL REFERENCES estabelecimentos(id) ON DELETE CASCADE,
  categoria_id       INTEGER NOT NULL REFERENCES categorias(id),
  nome               TEXT NOT NULL CHECK (char_length(nome) BETWEEN 3 AND 60),
  descricao          TEXT NOT NULL CHECK (char_length(descricao) BETWEEN 10 AND 300),
  preco              NUMERIC(10,2) NOT NULL CHECK (preco > 0),
  tamanhos           TEXT[] NOT NULL CHECK (cardinality(tamanhos) > 0),
  cores              TEXT[] NOT NULL CHECK (cardinality(cores) > 0),
  emoji              TEXT NOT NULL DEFAULT '',
  fundo              TEXT NOT NULL DEFAULT '#f2d6c4',
  criado_em          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX produtos_estabelecimento_idx ON produtos (estabelecimento_id);
CREATE INDEX produtos_categoria_idx ON produtos (categoria_id);

-- ---------- Estoque (1 linha por produto) ----------
-- Separado de "produtos" para poder evoluir (por variação, por filial)
-- e para travar a linha (SELECT ... FOR UPDATE) na hora de vender.
CREATE TABLE estoque (
  produto_id    INTEGER PRIMARY KEY REFERENCES produtos(id) ON DELETE CASCADE,
  quantidade    INTEGER NOT NULL CHECK (quantidade >= 0),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Promoções ----------
-- No máximo uma promoção ativa por produto (índice parcial abaixo).
-- Regra "preço promocional < preço" é validada na aplicação.
CREATE TABLE promocoes (
  id                INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  produto_id        INTEGER NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
  preco_promocional NUMERIC(10,2) NOT NULL CHECK (preco_promocional > 0),
  inicio_em         TIMESTAMPTZ NOT NULL DEFAULT now(),
  fim_em            TIMESTAMPTZ,
  ativa             BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (fim_em IS NULL OR fim_em > inicio_em)
);
CREATE UNIQUE INDEX promocoes_ativa_uq ON promocoes (produto_id) WHERE ativa;

-- ---------- Favoritos (lojas favoritas do cliente) ----------
CREATE TABLE favoritos (
  usuario_id         INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  estabelecimento_id INTEGER NOT NULL REFERENCES estabelecimentos(id) ON DELETE CASCADE,
  criado_em          TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (usuario_id, estabelecimento_id)
);

-- ---------- Carrinhos ----------
CREATE TABLE carrinhos (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id    INTEGER NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE CASCADE,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE carrinho_itens (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  carrinho_id INTEGER NOT NULL REFERENCES carrinhos(id) ON DELETE CASCADE,
  produto_id  INTEGER NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
  tamanho     TEXT NOT NULL,
  cor         TEXT NOT NULL,
  quantidade  INTEGER NOT NULL CHECK (quantidade > 0),
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (carrinho_id, produto_id, tamanho, cor)
);

-- ---------- Pedidos ----------
-- Um pedido por loja. Nome e preço dos itens são copiados para o pedido
-- (histórico fiel mesmo se o produto mudar ou for excluído).
CREATE TABLE pedidos (
  id                 INTEGER GENERATED BY DEFAULT AS IDENTITY (START WITH 1001) PRIMARY KEY,
  usuario_id         INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  estabelecimento_id INTEGER NOT NULL REFERENCES estabelecimentos(id),
  cliente_nome       TEXT NOT NULL,
  entrega            TEXT NOT NULL CHECK (entrega IN ('entrega', 'retirada')),
  endereco           TEXT NOT NULL DEFAULT '',
  pagamento          TEXT NOT NULL CHECK (pagamento IN ('cartao', 'pix', 'boleto')),
  status             TEXT NOT NULL DEFAULT 'aguardando'
                     CHECK (status IN ('aguardando','confirmado','preparando','saiu','entregue','recusado')),
  subtotal           NUMERIC(10,2) NOT NULL CHECK (subtotal >= 0),
  frete              NUMERIC(10,2) NOT NULL CHECK (frete >= 0),
  total              NUMERIC(10,2) NOT NULL CHECK (total >= 0),
  criado_em          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (total = subtotal + frete),
  CHECK (entrega = 'retirada' OR char_length(endereco) >= 5)
);
CREATE INDEX pedidos_usuario_idx ON pedidos (usuario_id, criado_em DESC);
CREATE INDEX pedidos_loja_idx ON pedidos (estabelecimento_id, status);

CREATE TABLE pedido_itens (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  pedido_id  INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  produto_id INTEGER REFERENCES produtos(id) ON DELETE SET NULL,
  nome       TEXT NOT NULL,
  preco      NUMERIC(10,2) NOT NULL CHECK (preco > 0),
  quantidade INTEGER NOT NULL CHECK (quantidade > 0),
  tamanho    TEXT NOT NULL,
  cor        TEXT NOT NULL
);
CREATE INDEX pedido_itens_pedido_idx ON pedido_itens (pedido_id);

CREATE TABLE pedido_historico (
  id        INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  status    TEXT NOT NULL
            CHECK (status IN ('aguardando','confirmado','preparando','saiu','entregue','recusado')),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX pedido_historico_pedido_idx ON pedido_historico (pedido_id, criado_em);

-- ---------- Avaliações ----------
-- usuario_id é opcional para permitir avaliações de demonstração.
CREATE TABLE avaliacoes (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  produto_id INTEGER NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
  usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  pedido_id  INTEGER REFERENCES pedidos(id) ON DELETE SET NULL,
  autor_nome TEXT NOT NULL,
  nota       SMALLINT NOT NULL CHECK (nota BETWEEN 1 AND 5),
  comentario TEXT NOT NULL DEFAULT '' CHECK (char_length(comentario) <= 300),
  com_foto   BOOLEAN NOT NULL DEFAULT FALSE,
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX avaliacoes_produto_idx ON avaliacoes (produto_id);
-- Um cliente só avalia cada produto de um pedido uma vez.
CREATE UNIQUE INDEX avaliacoes_pedido_produto_uq ON avaliacoes (pedido_id, produto_id) WHERE pedido_id IS NOT NULL;

-- ---------- Notificações (dentro do app) ----------
CREATE TABLE notificacoes (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo       TEXT NOT NULL CHECK (tipo IN ('loja', 'pedido')),
  texto      TEXT NOT NULL,
  lida       BOOLEAN NOT NULL DEFAULT FALSE,
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX notificacoes_usuario_idx ON notificacoes (usuario_id, criado_em DESC);

-- ---------- Visualizações de produtos ----------
-- Alimentam a recomendação (RF3) e a taxa de conversão da loja (RF10).
CREATE TABLE produto_visualizacoes (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  produto_id INTEGER NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
  usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX visualizacoes_produto_idx ON produto_visualizacoes (produto_id);
CREATE INDEX visualizacoes_usuario_idx ON produto_visualizacoes (usuario_id);
