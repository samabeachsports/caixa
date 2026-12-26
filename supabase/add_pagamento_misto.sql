-- ============================================================================
-- Suporte a Pagamento Misto (ex: parte em Dinheiro + parte no Pix/Cartão)
-- Execute este script no SQL Editor do Supabase
-- ============================================================================

-- 1. Permite 'misto' na coluna forma_pagamento da tabela vendas
ALTER TABLE public.vendas
  DROP CONSTRAINT IF EXISTS vendas_forma_pagamento_check;

ALTER TABLE public.vendas
  ADD CONSTRAINT vendas_forma_pagamento_check
  CHECK (forma_pagamento IN ('dinheiro', 'pix', 'debito', 'credito', 'misto'));

-- 2. Cria tabela para detalhar os pagamentos de uma venda mista
CREATE TABLE IF NOT EXISTS public.pagamentos_venda (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venda_id UUID NOT NULL REFERENCES public.vendas(id) ON DELETE CASCADE,
  forma_pagamento TEXT NOT NULL CHECK (forma_pagamento IN ('dinheiro', 'pix', 'debito', 'credito')),
  valor NUMERIC(10, 2) NOT NULL CHECK (valor > 0),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pagamentos_venda_venda_id ON public.pagamentos_venda(venda_id);

-- 3. Permissões e RLS
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pagamentos_venda TO authenticated;

ALTER TABLE public.pagamentos_venda ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Acesso autenticado SELECT" ON public.pagamentos_venda;
CREATE POLICY "Acesso autenticado SELECT" ON public.pagamentos_venda
  FOR SELECT TO authenticated
  USING (lower(auth.jwt() ->> 'email') = 'sama.beachsports@gmail.com');

DROP POLICY IF EXISTS "Acesso autenticado INSERT" ON public.pagamentos_venda;
CREATE POLICY "Acesso autenticado INSERT" ON public.pagamentos_venda
  FOR INSERT TO authenticated
  WITH CHECK (lower(auth.jwt() ->> 'email') = 'sama.beachsports@gmail.com');

DROP POLICY IF EXISTS "Acesso autenticado UPDATE" ON public.pagamentos_venda;
CREATE POLICY "Acesso autenticado UPDATE" ON public.pagamentos_venda
  FOR UPDATE TO authenticated
  USING (lower(auth.jwt() ->> 'email') = 'sama.beachsports@gmail.com')
  WITH CHECK (lower(auth.jwt() ->> 'email') = 'sama.beachsports@gmail.com');

DROP POLICY IF EXISTS "Acesso autenticado DELETE" ON public.pagamentos_venda;
CREATE POLICY "Acesso autenticado DELETE" ON public.pagamentos_venda
  FOR DELETE TO authenticated
  USING (lower(auth.jwt() ->> 'email') = 'sama.beachsports@gmail.com');
