-- ============================================================================
-- Atualização: Função Clubinho Sama + Remoção de Aluguel
-- Execute este script no SQL Editor do Supabase
-- ============================================================================

-- 1. Remove o produto de exemplo "Aluguel de Raquete" caso não tenha vendas vinculadas
DELETE FROM public.produtos WHERE nome = 'Aluguel de Raquete' AND NOT EXISTS (
  SELECT 1 FROM public.itens_venda WHERE itens_venda.produto_id = produtos.id
);

-- 2. Cria a tabela de assinaturas do Clubinho Sama
CREATE TABLE IF NOT EXISTS public.clubinhos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_nome TEXT NOT NULL,
  telefone TEXT,
  valor_pago NUMERIC(10, 2) NOT NULL DEFAULT 100.00 CHECK (valor_pago >= 0),
  forma_pagamento TEXT NOT NULL DEFAULT 'pix' CHECK (forma_pagamento IN ('dinheiro', 'pix', 'debito', 'credito')),
  data_inicio DATE NOT NULL DEFAULT CURRENT_DATE,
  data_vencimento DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '30 days')::DATE,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  observacao TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clubinhos_vencimento ON public.clubinhos(data_vencimento);

-- 3. Garante que o produto "Clubinho Sama" exista (para registrar entradas no fluxo de caixa)
INSERT INTO public.produtos (nome, categoria, preco_venda, preco_custo, controlar_estoque, estoque_atual, estoque_minimo, ativo)
SELECT 'Clubinho Sama (Mensal)', 'Day Use', 100.00, 0.00, FALSE, 0, 0, TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.produtos WHERE nome = 'Clubinho Sama (Mensal)');

-- 4. Segurança RLS para a tabela clubinhos
ALTER TABLE public.clubinhos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Acesso autenticado SELECT" ON public.clubinhos;
CREATE POLICY "Acesso autenticado SELECT" ON public.clubinhos
  FOR SELECT TO authenticated
  USING (lower(auth.jwt() ->> 'email') = 'sama.beachsports@gmail.com');

DROP POLICY IF EXISTS "Acesso autenticado INSERT" ON public.clubinhos;
CREATE POLICY "Acesso autenticado INSERT" ON public.clubinhos
  FOR INSERT TO authenticated
  WITH CHECK (lower(auth.jwt() ->> 'email') = 'sama.beachsports@gmail.com');

DROP POLICY IF EXISTS "Acesso autenticado UPDATE" ON public.clubinhos;
CREATE POLICY "Acesso autenticado UPDATE" ON public.clubinhos
  FOR UPDATE TO authenticated
  USING (lower(auth.jwt() ->> 'email') = 'sama.beachsports@gmail.com')
  WITH CHECK (lower(auth.jwt() ->> 'email') = 'sama.beachsports@gmail.com');

DROP POLICY IF EXISTS "Acesso autenticado DELETE" ON public.clubinhos;
CREATE POLICY "Acesso autenticado DELETE" ON public.clubinhos
  FOR DELETE TO authenticated
  USING (lower(auth.jwt() ->> 'email') = 'sama.beachsports@gmail.com');
