-- ============================================================================
-- Sama Beach — Sistema de Fluxo de Caixa, PDV, Comandas e Estoque
-- Execute este script no SQL Editor do seu projeto Supabase
-- ============================================================================

-- 1. Tabela de Produtos e Serviços (Bebidas, Porções, Day Use, Aluguel)
CREATE TABLE IF NOT EXISTS public.produtos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  categoria TEXT NOT NULL DEFAULT 'Bebidas',
  preco_venda NUMERIC(10, 2) NOT NULL CHECK (preco_venda >= 0),
  preco_custo NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (preco_custo >= 0),
  controlar_estoque BOOLEAN NOT NULL DEFAULT TRUE,
  estoque_atual INTEGER NOT NULL DEFAULT 0,
  estoque_minimo INTEGER NOT NULL DEFAULT 5,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabela de Sessões de Caixa (Abertura e Fechamento)
CREATE TABLE IF NOT EXISTS public.caixas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  aberto_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fechado_em TIMESTAMPTZ,
  valor_inicial NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (valor_inicial >= 0),
  valor_dinheiro_informado NUMERIC(10, 2),
  observacao_fechamento TEXT,
  status TEXT NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto', 'fechado'))
);

-- 3. Tabela de Comandas Abertas
CREATE TABLE IF NOT EXISTS public.comandas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  caixa_id UUID NOT NULL REFERENCES public.caixas(id) ON DELETE RESTRICT,
  cliente_nome TEXT NOT NULL,
  observacao TEXT,
  status TEXT NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta', 'fechada', 'cancelada')),
  aberta_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fechada_em TIMESTAMPTZ
);

-- 4. Tabela de Vendas (Entradas de Caixa)
CREATE TABLE IF NOT EXISTS public.vendas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  caixa_id UUID NOT NULL REFERENCES public.caixas(id) ON DELETE RESTRICT,
  comanda_id UUID REFERENCES public.comandas(id) ON DELETE SET NULL,
  cliente_nome TEXT,
  forma_pagamento TEXT NOT NULL CHECK (forma_pagamento IN ('dinheiro', 'pix', 'debito', 'credito', 'misto')),
  desconto NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (desconto >= 0),
  valor_total NUMERIC(10, 2) NOT NULL CHECK (valor_total >= 0),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Tabela de Itens da Venda / Comanda (Base para o ranking de mais vendidos)
CREATE TABLE IF NOT EXISTS public.itens_venda (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venda_id UUID REFERENCES public.vendas(id) ON DELETE CASCADE,
  comanda_id UUID REFERENCES public.comandas(id) ON DELETE CASCADE,
  produto_id UUID REFERENCES public.produtos(id) ON DELETE SET NULL,
  produto_nome TEXT NOT NULL,
  quantidade INTEGER NOT NULL CHECK (quantidade > 0),
  preco_unitario NUMERIC(10, 2) NOT NULL CHECK (preco_unitario >= 0),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Tabela de Movimentações e Despesas (Sangrias, Suprimentos, Despesas Gerais)
CREATE TABLE IF NOT EXISTS public.movimentacoes_caixa (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  caixa_id UUID REFERENCES public.caixas(id) ON DELETE SET NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('sangria', 'suprimento', 'despesa')),
  categoria TEXT NOT NULL DEFAULT 'Geral',
  forma_pagamento TEXT NOT NULL DEFAULT 'dinheiro' CHECK (forma_pagamento IN ('dinheiro', 'pix', 'debito', 'credito')),
  descricao TEXT NOT NULL,
  valor NUMERIC(10, 2) NOT NULL CHECK (valor > 0),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices para acelerar relatórios e consultas no balcão
CREATE INDEX IF NOT EXISTS idx_vendas_caixa_id ON public.vendas(caixa_id);
CREATE INDEX IF NOT EXISTS idx_vendas_criado_em ON public.vendas(criado_em DESC);
CREATE INDEX IF NOT EXISTS idx_itens_venda_venda_id ON public.itens_venda(venda_id);
CREATE INDEX IF NOT EXISTS idx_itens_venda_comanda_id ON public.itens_venda(comanda_id);
CREATE INDEX IF NOT EXISTS idx_itens_venda_produto_id ON public.itens_venda(produto_id);
CREATE INDEX IF NOT EXISTS idx_comandas_caixa_status ON public.comandas(caixa_id, status);
CREATE INDEX IF NOT EXISTS idx_movimentacoes_criado_em ON public.movimentacoes_caixa(criado_em DESC);

-- ============================================================================
-- Segurança (Row Level Security - RLS) e Permissões da Data API
-- Apenas o e-mail autorizado do Sama Beach tem acesso aos dados
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

ALTER TABLE public.produtos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.caixas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comandas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itens_venda ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movimentacoes_caixa ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['produtos', 'caixas', 'comandas', 'vendas', 'itens_venda', 'movimentacoes_caixa']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Acesso autenticado SELECT" ON public.%I;', tbl);
    EXECUTE format('CREATE POLICY "Acesso autenticado SELECT" ON public.%I FOR SELECT TO authenticated USING (lower(auth.jwt() ->> ''email'') = ''sama.beachsports@gmail.com'');', tbl);

    EXECUTE format('DROP POLICY IF EXISTS "Acesso autenticado INSERT" ON public.%I;', tbl);
    EXECUTE format('CREATE POLICY "Acesso autenticado INSERT" ON public.%I FOR INSERT TO authenticated WITH CHECK (lower(auth.jwt() ->> ''email'') = ''sama.beachsports@gmail.com'');', tbl);

    EXECUTE format('DROP POLICY IF EXISTS "Acesso autenticado UPDATE" ON public.%I;', tbl);
    EXECUTE format('CREATE POLICY "Acesso autenticado UPDATE" ON public.%I FOR UPDATE TO authenticated USING (lower(auth.jwt() ->> ''email'') = ''sama.beachsports@gmail.com'') WITH CHECK (lower(auth.jwt() ->> ''email'') = ''sama.beachsports@gmail.com'');', tbl);

    EXECUTE format('DROP POLICY IF EXISTS "Acesso autenticado DELETE" ON public.%I;', tbl);
    EXECUTE format('CREATE POLICY "Acesso autenticado DELETE" ON public.%I FOR DELETE TO authenticated USING (lower(auth.jwt() ->> ''email'') = ''sama.beachsports@gmail.com'');', tbl);
  END LOOP;
END $$;

-- ============================================================================
-- Dados iniciais de exemplo para o Sama Beach (só insere se a tabela estiver vazia)
-- ============================================================================
INSERT INTO public.produtos (nome, categoria, preco_venda, preco_custo, controlar_estoque, estoque_atual, estoque_minimo)
SELECT * FROM (VALUES
  ('Água Mineral 500ml', 'Bebidas', 5.00, 1.50, TRUE, 48, 12),
  ('Água com Gás 500ml', 'Bebidas', 6.00, 1.80, TRUE, 24, 10),
  ('Gatorade / Isotônico', 'Bebidas', 10.00, 4.50, TRUE, 20, 6),
  ('Cerveja Long Neck', 'Bebidas', 12.00, 5.50, TRUE, 48, 12),
  ('Refrigerante Lata', 'Bebidas', 7.00, 2.80, TRUE, 36, 10),
  ('Água de Coco', 'Bebidas', 9.00, 3.50, TRUE, 18, 6),
  ('Porção Batata Frita', 'Porções', 28.00, 10.00, FALSE, 0, 0),
  ('Espetinho / Lanche', 'Porções', 15.00, 6.00, TRUE, 20, 5),
  ('Day Use Quadra', 'Day Use', 25.00, 0.00, FALSE, 0, 0)
) AS v(nome, categoria, preco_venda, preco_custo, controlar_estoque, estoque_atual, estoque_minimo)
WHERE NOT EXISTS (SELECT 1 FROM public.produtos LIMIT 1);
