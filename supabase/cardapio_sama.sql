-- ============================================================================
-- Cardápio Oficial do Sama Beach (importado da planilha)
-- Execute este script no SQL Editor do Supabase
-- ============================================================================

-- 1. Remove os produtos de exemplo antigos (mantém o Clubinho e itens com vendas)
DELETE FROM public.produtos
WHERE nome <> 'Clubinho Sama (Mensal)'
  AND NOT EXISTS (
    SELECT 1 FROM public.itens_venda WHERE itens_venda.produto_id = produtos.id
  );

-- 2. Insere os 33 produtos do cardápio com estoque inicial = 1
INSERT INTO public.produtos (nome, categoria, preco_venda, preco_custo, controlar_estoque, estoque_atual, estoque_minimo, ativo)
VALUES
  -- SALGADOS
  ('Pão de Queijo', 'Salgados', 1.50, 0.00, TRUE, 1, 0, TRUE),
  ('Assados', 'Salgados', 12.00, 0.00, TRUE, 1, 0, TRUE),
  ('Enroladinho de Salsicha', 'Salgados', 5.00, 0.00, TRUE, 1, 0, TRUE),
  ('Enroladinho de Pre/Queijo', 'Salgados', 7.00, 0.00, TRUE, 1, 0, TRUE),
  ('Lanche Natural', 'Salgados', 7.00, 0.00, TRUE, 1, 0, TRUE),
  ('Coxinha', 'Salgados', 10.00, 0.00, TRUE, 1, 0, TRUE),
  ('Pastel de Carne', 'Salgados', 8.50, 0.00, TRUE, 1, 0, TRUE),
  ('Pastel de Presunto e Queijo', 'Salgados', 8.50, 0.00, TRUE, 1, 0, TRUE),

  -- BEBIDAS
  ('Água com Gás', 'Bebidas', 3.50, 0.00, TRUE, 1, 0, TRUE),
  ('Água', 'Bebidas', 3.00, 0.00, TRUE, 1, 0, TRUE),
  ('Gatorade', 'Bebidas', 8.00, 0.00, TRUE, 1, 0, TRUE),
  ('Powerade', 'Bebidas', 6.50, 0.00, TRUE, 1, 0, TRUE),
  ('Monster', 'Bebidas', 12.00, 0.00, TRUE, 1, 0, TRUE),
  ('Bally', 'Bebidas', 8.00, 0.00, TRUE, 1, 0, TRUE),
  ('Coca', 'Bebidas', 7.00, 0.00, TRUE, 1, 0, TRUE),
  ('Coca Zero', 'Bebidas', 7.00, 0.00, TRUE, 1, 0, TRUE),
  ('Refri Normal', 'Bebidas', 6.00, 0.00, TRUE, 1, 0, TRUE),
  ('Heineken 600ml', 'Bebidas', 18.00, 0.00, TRUE, 1, 0, TRUE),
  ('Heineken 0%', 'Bebidas', 9.00, 0.00, TRUE, 1, 0, TRUE),
  ('Cerveja Lata', 'Bebidas', 8.00, 0.00, TRUE, 1, 0, TRUE),
  ('Del Vale', 'Bebidas', 7.50, 0.00, TRUE, 1, 0, TRUE),
  ('Fresh Lemon', 'Bebidas', 7.50, 0.00, TRUE, 1, 0, TRUE),
  ('Corona', 'Bebidas', 12.00, 0.00, TRUE, 1, 0, TRUE),
  ('Eisenbahn', 'Bebidas', 8.50, 0.00, TRUE, 1, 0, TRUE),
  ('Água de Coco', 'Bebidas', 7.00, 0.00, TRUE, 1, 0, TRUE),
  ('Smirnoff', 'Bebidas', 11.00, 0.00, TRUE, 1, 0, TRUE),
  ('Heineken Lata', 'Bebidas', 8.00, 0.00, TRUE, 1, 0, TRUE),

  -- DOCES
  ('Trento', 'Doces', 5.50, 0.00, TRUE, 1, 0, TRUE),
  ('Halls', 'Doces', 3.00, 0.00, TRUE, 1, 0, TRUE),
  ('Kit Kat', 'Doces', 6.50, 0.00, TRUE, 1, 0, TRUE),
  ('Bis Xtra', 'Doces', 6.50, 0.00, TRUE, 1, 0, TRUE),
  ('Chocolate Lacta', 'Doces', 12.00, 0.00, TRUE, 1, 0, TRUE),
  ('Bombom', 'Doces', 2.00, 0.00, TRUE, 1, 0, TRUE);
