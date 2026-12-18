-- ============================================================================
-- Permite excluir produtos do estoque mantendo o histórico de vendas intacto
-- Execute este script no SQL Editor do Supabase
-- ============================================================================

ALTER TABLE public.itens_venda
  ALTER COLUMN produto_id DROP NOT NULL;

ALTER TABLE public.itens_venda
  DROP CONSTRAINT IF EXISTS itens_venda_produto_id_fkey,
  ADD CONSTRAINT itens_venda_produto_id_fkey
    FOREIGN KEY (produto_id) REFERENCES public.produtos(id) ON DELETE SET NULL;
