export type FormaPagamento = 'dinheiro' | 'pix' | 'debito' | 'credito';
export type FormaPagamentoVenda = FormaPagamento | 'misto';

export interface PagamentoParcial {
  forma_pagamento: FormaPagamento;
  valor: number;
}

export type CategoriaProduto = 'Bebidas' | 'Salgados' | 'Doces' | 'Day Use' | 'Outros';

export interface Clubinho {
  id: string;
  cliente_nome: string;
  telefone: string | null;
  valor_pago: number;
  forma_pagamento: FormaPagamento;
  data_inicio: string;
  data_vencimento: string;
  ativo: boolean;
  observacao: string | null;
  criado_em: string;
}

export interface Produto {
  id: string;
  nome: string;
  categoria: string;
  preco_venda: number;
  preco_custo: number;
  controlar_estoque: boolean;
  estoque_atual: number;
  estoque_minimo: number;
  ativo: boolean;
  created_at: string;
}

export interface Caixa {
  id: string;
  aberto_em: string;
  fechado_em: string | null;
  valor_inicial: number;
  valor_dinheiro_informado: number | null;
  observacao_fechamento: string | null;
  status: 'aberto' | 'fechado';
}

export interface Comanda {
  id: string;
  caixa_id: string;
  cliente_nome: string;
  observacao: string | null;
  status: 'aberta' | 'fechada' | 'cancelada';
  aberta_em: string;
  fechada_em: string | null;
}

export interface Venda {
  id: string;
  caixa_id: string;
  comanda_id: string | null;
  cliente_nome: string | null;
  forma_pagamento: FormaPagamentoVenda;
  desconto: number;
  valor_total: number;
  criado_em: string;
}

export interface ItemVenda {
  id: string;
  venda_id: string | null;
  comanda_id: string | null;
  produto_id: string | null;
  produto_nome: string;
  quantidade: number;
  preco_unitario: number;
  criado_em: string;
}

export interface MovimentacaoCaixa {
  id: string;
  caixa_id: string | null;
  tipo: 'sangria' | 'suprimento' | 'despesa';
  categoria: string;
  forma_pagamento?: FormaPagamento;
  descricao: string;
  valor: number;
  criado_em: string;
}

export interface CarrinhoItem {
  produto: Produto;
  quantidade: number;
}
