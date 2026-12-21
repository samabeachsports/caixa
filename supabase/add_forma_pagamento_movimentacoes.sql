-- ============================================================================
-- Adiciona forma de pagamento nas movimentações (Despesas, Sangrias, Suprimentos)
-- Execute este script no SQL Editor do Supabase
-- ============================================================================

ALTER TABLE public.movimentacoes_caixa
  ADD COLUMN IF NOT EXISTS forma_pagamento TEXT NOT NULL DEFAULT 'dinheiro'
  CHECK (forma_pagamento IN ('dinheiro', 'pix', 'debito', 'credito'));
