import { supabase } from './supabase';
import type {
  Caixa,
  CarrinhoItem,
  Clubinho,
  Comanda,
  FormaPagamento,
  FormaPagamentoVenda,
  ItemVenda,
  MovimentacaoCaixa,
  PagamentoParcial,
  Produto,
  Venda,
} from '../types/database';
import { addDaysToDateStr, getTodayDateStr } from './format';

export interface ComandaComItens extends Comanda {
  itens: ItemVenda[];
  total: number;
}

export async function getCaixaAberto(): Promise<Caixa | null> {
  const { data, error } = await supabase
    .from('caixas')
    .select('*')
    .eq('status', 'aberto')
    .order('aberto_em', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function abrirCaixa(valorInicial: number): Promise<Caixa> {
  const { data, error } = await supabase
    .from('caixas')
    .insert({ valor_inicial: valorInicial, status: 'aberto' })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function fecharCaixa(
  caixaId: string,
  valorDinheiroInformado: number,
  observacao: string
): Promise<void> {
  const { error } = await supabase
    .from('caixas')
    .update({
      status: 'fechado',
      fechado_em: new Date().toISOString(),
      valor_dinheiro_informado: valorDinheiroInformado,
      observacao_fechamento: observacao || null,
    })
    .eq('id', caixaId);

  if (error) throw error;
}

export async function listarCaixas(): Promise<Caixa[]> {
  const { data, error } = await supabase
    .from('caixas')
    .select('*')
    .order('aberto_em', { ascending: false })
    .limit(50);

  if (error) throw error;
  return (data || []).map((c) => ({
    ...c,
    valor_inicial: Number(c.valor_inicial),
    valor_dinheiro_informado:
      c.valor_dinheiro_informado !== null ? Number(c.valor_dinheiro_informado) : null,
  }));
}

export async function deletarCaixa(caixaId: string): Promise<void> {
  const { error: comErr } = await supabase.from('comandas').delete().eq('caixa_id', caixaId);
  if (comErr) throw comErr;

  const { error: venErr } = await supabase.from('vendas').delete().eq('caixa_id', caixaId);
  if (venErr) throw venErr;

  const { error: movErr } = await supabase
    .from('movimentacoes_caixa')
    .delete()
    .eq('caixa_id', caixaId);
  if (movErr) throw movErr;

  const { error: cxErr } = await supabase.from('caixas').delete().eq('id', caixaId);
  if (cxErr) throw cxErr;
}

export async function listarProdutos(apenasAtivos = false): Promise<Produto[]> {
  let query = supabase
    .from('produtos')
    .select('*')
    .order('categoria', { ascending: true })
    .order('nome', { ascending: true });

  if (apenasAtivos) {
    query = query.eq('ativo', true);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map((p) => ({
    ...p,
    preco_venda: Number(p.preco_venda),
    preco_custo: Number(p.preco_custo),
  }));
}

export async function salvarProduto(
  produto: Omit<Produto, 'id' | 'created_at'> & { id?: string }
): Promise<void> {
  const payload = {
    nome: produto.nome.trim(),
    categoria: produto.categoria,
    preco_venda: produto.preco_venda,
    preco_custo: produto.preco_custo,
    controlar_estoque: produto.controlar_estoque,
    estoque_atual: produto.controlar_estoque ? produto.estoque_atual : 0,
    estoque_minimo: produto.controlar_estoque ? produto.estoque_minimo : 0,
    ativo: produto.ativo,
  };

  if (produto.id) {
    const { error } = await supabase.from('produtos').update(payload).eq('id', produto.id);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('produtos').insert(payload);
    if (error) throw error;
  }
}

export async function deletarProduto(id: string): Promise<void> {
  const { error } = await supabase.from('produtos').delete().eq('id', id);
  if (error) {
    if (error.code === '23503') {
      throw new Error(
        'Execute o arquivo supabase/allow_delete_produto.sql no Supabase para liberar a exclusão de produtos que já possuem vendas.'
      );
    }
    throw error;
  }
}

async function ajustarEstoque(produtoId: string, delta: number): Promise<void> {
  const { data: prod, error: fetchError } = await supabase
    .from('produtos')
    .select('controlar_estoque, estoque_atual')
    .eq('id', produtoId)
    .single();

  if (fetchError) throw fetchError;
  if (!prod || !prod.controlar_estoque) return;

  const novoEstoque = Math.max(0, (prod.estoque_atual || 0) + delta);
  const { error: updateError } = await supabase
    .from('produtos')
    .update({ estoque_atual: novoEstoque })
    .eq('id', produtoId);

  if (updateError) throw updateError;
}

async function salvarPagamentosMistos(
  vendaId: string,
  pagamentos?: PagamentoParcial[]
): Promise<void> {
  const validos = (pagamentos || []).filter((p) => p.valor > 0);
  if (validos.length === 0) return;

  const { error } = await supabase.from('pagamentos_venda').insert(
    validos.map((p) => ({
      venda_id: vendaId,
      forma_pagamento: p.forma_pagamento,
      valor: p.valor,
    }))
  );
  if (error) throw error;
}

export async function registrarVendaDireta(params: {
  caixaId: string;
  itens: CarrinhoItem[];
  formaPagamento: FormaPagamentoVenda;
  pagamentosMistos?: PagamentoParcial[];
  desconto: number;
  clienteNome?: string;
}): Promise<Venda> {
  const subtotal = params.itens.reduce(
    (acc, item) => acc + item.produto.preco_venda * item.quantidade,
    0
  );
  const valorTotal = Math.max(0, subtotal - params.desconto);

  const { data: venda, error: vendaError } = await supabase
    .from('vendas')
    .insert({
      caixa_id: params.caixaId,
      forma_pagamento: params.formaPagamento,
      desconto: params.desconto,
      valor_total: valorTotal,
      cliente_nome: params.clienteNome?.trim() || null,
    })
    .select()
    .single();

  if (vendaError) throw vendaError;

  if (params.formaPagamento === 'misto') {
    await salvarPagamentosMistos(venda.id, params.pagamentosMistos);
  }

  const itensPayload = params.itens.map((item) => ({
    venda_id: venda.id,
    produto_id: item.produto.id,
    produto_nome: item.produto.nome,
    quantidade: item.quantidade,
    preco_unitario: item.produto.preco_venda,
  }));

  const { error: itensError } = await supabase.from('itens_venda').insert(itensPayload);
  if (itensError) throw itensError;

  for (const item of params.itens) {
    if (item.produto.controlar_estoque) {
      await ajustarEstoque(item.produto.id, -item.quantidade);
    }
  }

  return venda;
}

export async function listarComandasAbertas(caixaId: string): Promise<ComandaComItens[]> {
  return listarComandas(caixaId, false);
}

export async function listarComandas(
  caixaId: string,
  incluirFechadas = false
): Promise<ComandaComItens[]> {
  let query = supabase
    .from('comandas')
    .select('*')
    .eq('caixa_id', caixaId);

  if (!incluirFechadas) {
    query = query.eq('status', 'aberta');
  }

  const { data: comandas, error } = await query
    .order('status', { ascending: true })
    .order('aberta_em', { ascending: false });

  if (error) throw error;
  if (!comandas || comandas.length === 0) return [];

  const comandaIds = comandas.map((c) => c.id);
  const { data: itens, error: itensError } = await supabase
    .from('itens_venda')
    .select('*')
    .in('comanda_id', comandaIds)
    .order('criado_em', { ascending: true });

  if (itensError) throw itensError;

  return comandas.map((comanda) => {
    const itensDaComanda = (itens || [])
      .filter((i) => i.comanda_id === comanda.id)
      .map((i) => ({ ...i, preco_unitario: Number(i.preco_unitario) }));

    const total = itensDaComanda.reduce(
      (acc, item) => acc + item.preco_unitario * item.quantidade,
      0
    );

    return {
      ...comanda,
      itens: itensDaComanda,
      total,
    };
  });
}

export async function abrirComanda(
  caixaId: string,
  clienteNome: string,
  observacao?: string
): Promise<Comanda> {
  const { data, error } = await supabase
    .from('comandas')
    .insert({
      caixa_id: caixaId,
      cliente_nome: clienteNome.trim(),
      observacao: observacao?.trim() || null,
      status: 'aberta',
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function adicionarItemComanda(
  comandaId: string,
  produto: Produto,
  quantidade: number
): Promise<void> {
  const { error } = await supabase.from('itens_venda').insert({
    comanda_id: comandaId,
    produto_id: produto.id,
    produto_nome: produto.nome,
    quantidade,
    preco_unitario: produto.preco_venda,
  });

  if (error) throw error;

  if (produto.controlar_estoque) {
    await ajustarEstoque(produto.id, -quantidade);
  }
}

export async function removerItemComanda(item: ItemVenda): Promise<void> {
  const { error } = await supabase.from('itens_venda').delete().eq('id', item.id);
  if (error) throw error;

  if (item.produto_id) {
    await ajustarEstoque(item.produto_id, item.quantidade);
  }
}

export async function excluirComanda(comanda: ComandaComItens): Promise<void> {
  if (comanda.status === 'aberta') {
    for (const item of comanda.itens) {
      if (item.produto_id) {
        await ajustarEstoque(item.produto_id, item.quantidade);
      }
    }
  }

  const { error } = await supabase.from('comandas').delete().eq('id', comanda.id);
  if (error) throw error;
}

export async function fecharComanda(params: {
  caixaId: string;
  comanda: ComandaComItens;
  formaPagamento: FormaPagamentoVenda;
  pagamentosMistos?: PagamentoParcial[];
  desconto: number;
}): Promise<void> {
  const valorTotal = Math.max(0, params.comanda.total - params.desconto);

  const { data: venda, error: vendaError } = await supabase
    .from('vendas')
    .insert({
      caixa_id: params.caixaId,
      comanda_id: params.comanda.id,
      cliente_nome: params.comanda.cliente_nome,
      forma_pagamento: params.formaPagamento,
      desconto: params.desconto,
      valor_total: valorTotal,
    })
    .select()
    .single();

  if (vendaError) throw vendaError;

  if (params.formaPagamento === 'misto') {
    await salvarPagamentosMistos(venda.id, params.pagamentosMistos);
  }

  const { error: linkError } = await supabase
    .from('itens_venda')
    .update({ venda_id: venda.id })
    .eq('comanda_id', params.comanda.id);

  if (linkError) throw linkError;

  const { error: comandaError } = await supabase
    .from('comandas')
    .update({
      status: 'fechada',
      fechada_em: new Date().toISOString(),
    })
    .eq('id', params.comanda.id);

  if (comandaError) throw comandaError;
}

export async function registrarMovimentacao(
  mov: Omit<MovimentacaoCaixa, 'id' | 'criado_em'>
): Promise<void> {
  const { error } = await supabase.from('movimentacoes_caixa').insert({
    caixa_id: mov.caixa_id,
    tipo: mov.tipo,
    categoria: mov.categoria,
    forma_pagamento: mov.forma_pagamento || 'dinheiro',
    descricao: mov.descricao.trim(),
    valor: mov.valor,
  });

  if (error) throw error;
}

export async function listarMovimentacoes(
  dataInicio?: string,
  dataFim?: string
): Promise<MovimentacaoCaixa[]> {
  let query = supabase
    .from('movimentacoes_caixa')
    .select('*')
    .order('criado_em', { ascending: false });

  if (dataInicio) query = query.gte('criado_em', dataInicio);
  if (dataFim) query = query.lte('criado_em', dataFim);

  const { data, error } = await query.limit(200);
  if (error) throw error;
  return (data || []).map((m) => ({ ...m, valor: Number(m.valor) }));
}

async function calcularTotaisPorForma(
  vendas: Array<{ id: string; forma_pagamento: string; valor_total: number | string }>
): Promise<{ total: number; porForma: Record<FormaPagamento, number> }> {
  const porForma: Record<FormaPagamento, number> = {
    dinheiro: 0,
    pix: 0,
    debito: 0,
    credito: 0,
  };

  const mistasIds = vendas
    .filter((v) => v.forma_pagamento === 'misto')
    .map((v) => v.id);

  const pagamentosMistoMap = new Map<string, PagamentoParcial[]>();
  if (mistasIds.length > 0) {
    const { data: pags, error } = await supabase
      .from('pagamentos_venda')
      .select('venda_id, forma_pagamento, valor')
      .in('venda_id', mistasIds);

    if (!error && pags) {
      for (const p of pags) {
        const list = pagamentosMistoMap.get(p.venda_id) || [];
        list.push({
          forma_pagamento: p.forma_pagamento as FormaPagamento,
          valor: Number(p.valor),
        });
        pagamentosMistoMap.set(p.venda_id, list);
      }
    }
  }

  let total = 0;
  for (const v of vendas) {
    const val = Number(v.valor_total);
    total += val;
    if (v.forma_pagamento === 'misto') {
      const partes = pagamentosMistoMap.get(v.id) || [];
      for (const p of partes) {
        if (p.forma_pagamento in porForma) {
          porForma[p.forma_pagamento] += p.valor;
        }
      }
    } else if (v.forma_pagamento in porForma) {
      porForma[v.forma_pagamento as FormaPagamento] += val;
    }
  }

  return { total, porForma };
}

export async function getResumoCaixaAtual(caixaId: string) {
  const [{ data: vendas, error: vErr }, { data: movs, error: mErr }] = await Promise.all([
    supabase.from('vendas').select('*').eq('caixa_id', caixaId),
    supabase.from('movimentacoes_caixa').select('*').eq('caixa_id', caixaId),
  ]);

  if (vErr) throw vErr;
  if (mErr) throw mErr;

  const { total: totalVendas, porForma } = await calcularTotaisPorForma(vendas || []);

  let sangrias = 0;
  let suprimentos = 0;
  let despesasDinheiro = 0;
  let despesasOutros = 0;
  for (const m of movs || []) {
    const val = Number(m.valor);
    if (m.tipo === 'sangria') sangrias += val;
    if (m.tipo === 'suprimento') suprimentos += val;
    if (m.tipo === 'despesa') {
      if ((m.forma_pagamento || 'dinheiro') === 'dinheiro') {
        despesasDinheiro += val;
      } else {
        despesasOutros += val;
      }
    }
  }

  return {
    totalVendas,
    qtdVendas: (vendas || []).length,
    porForma,
    sangrias,
    suprimentos,
    despesasDinheiro,
    despesasOutros,
  };
}

export interface ProdutoRanking {
  produto_id: string;
  produto_nome: string;
  quantidade_total: number;
  faturamento_total: number;
}

export async function getRelatorioPeriodo(dataInicioIso: string, dataFimIso: string) {
  const [{ data: vendas, error: vErr }, { data: movs, error: mErr }] = await Promise.all([
    supabase
      .from('vendas')
      .select('*')
      .gte('criado_em', dataInicioIso)
      .lte('criado_em', dataFimIso)
      .order('criado_em', { ascending: false }),
    supabase
      .from('movimentacoes_caixa')
      .select('*')
      .gte('criado_em', dataInicioIso)
      .lte('criado_em', dataFimIso)
      .order('criado_em', { ascending: false }),
  ]);

  if (vErr) throw vErr;
  if (mErr) throw mErr;

  const vendaIds = (vendas || []).map((v) => v.id);
  let itens: ItemVenda[] = [];

  if (vendaIds.length > 0) {
    const { data: itensData, error: iErr } = await supabase
      .from('itens_venda')
      .select('*')
      .in('venda_id', vendaIds);
    if (iErr) throw iErr;
    itens = (itensData || []).map((i) => ({ ...i, preco_unitario: Number(i.preco_unitario) }));
  }

  const { total: totalEntradas, porForma } = await calcularTotaisPorForma(vendas || []);

  let totalSaidas = 0;
  for (const m of movs || []) {
    if (m.tipo === 'sangria' || m.tipo === 'despesa') {
      totalSaidas += Number(m.valor);
    }
  }

  const rankingMap = new Map<string, ProdutoRanking>();
  for (const item of itens) {
    const key = item.produto_id || `deleted:${item.produto_nome}`;
    const existing = rankingMap.get(key) || {
      produto_id: key,
      produto_nome: item.produto_nome,
      quantidade_total: 0,
      faturamento_total: 0,
    };
    existing.quantidade_total += item.quantidade;
    existing.faturamento_total += item.quantidade * item.preco_unitario;
    rankingMap.set(key, existing);
  }

  const rankingPorQuantidade = Array.from(rankingMap.values()).sort(
    (a, b) => b.quantidade_total - a.quantidade_total
  );

  return {
    vendas: (vendas || []).map((v) => ({ ...v, valor_total: Number(v.valor_total), desconto: Number(v.desconto) })),
    movimentacoes: (movs || []).map((m) => ({ ...m, valor: Number(m.valor) })),
    totalEntradas,
    totalSaidas,
    saldoLiquido: totalEntradas - totalSaidas,
    porForma,
    rankingPorQuantidade,
  };
}

// ============================================================================
// Clubinho Sama
// ============================================================================

export async function listarClubinhos(): Promise<Clubinho[]> {
  const { data, error } = await supabase
    .from('clubinhos')
    .select('*')
    .order('ativo', { ascending: false })
    .order('data_vencimento', { ascending: true });

  if (error) throw error;
  return (data || []).map((c) => ({ ...c, valor_pago: Number(c.valor_pago) }));
}

async function getOuCriarProdutoClubinho(valorPadrao: number): Promise<Produto> {
  const { data: existente } = await supabase
    .from('produtos')
    .select('*')
    .eq('nome', 'Clubinho Sama (Mensal)')
    .limit(1)
    .maybeSingle();

  if (existente) {
    return {
      ...existente,
      preco_venda: Number(existente.preco_venda),
      preco_custo: Number(existente.preco_custo),
    };
  }

  const { data: criado, error } = await supabase
    .from('produtos')
    .insert({
      nome: 'Clubinho Sama (Mensal)',
      categoria: 'Day Use',
      preco_venda: valorPadrao,
      preco_custo: 0,
      controlar_estoque: false,
      estoque_atual: 0,
      estoque_minimo: 0,
      ativo: true,
    })
    .select()
    .single();

  if (error) throw error;
  return {
    ...criado,
    preco_venda: Number(criado.preco_venda),
    preco_custo: Number(criado.preco_custo),
  };
}

async function registrarEntradaClubinhoNoCaixa(params: {
  caixaId: string;
  clienteNome: string;
  valorPago: number;
  formaPagamento: FormaPagamento;
}): Promise<void> {
  const prod = await getOuCriarProdutoClubinho(params.valorPago);

  const { data: venda, error: vErr } = await supabase
    .from('vendas')
    .insert({
      caixa_id: params.caixaId,
      cliente_nome: `Clubinho: ${params.clienteNome.trim()}`,
      forma_pagamento: params.formaPagamento,
      desconto: 0,
      valor_total: params.valorPago,
    })
    .select()
    .single();

  if (vErr) throw vErr;

  const { error: iErr } = await supabase.from('itens_venda').insert({
    venda_id: venda.id,
    produto_id: prod.id,
    produto_nome: prod.nome,
    quantidade: 1,
    preco_unitario: params.valorPago,
  });

  if (iErr) throw iErr;
}

export async function cadastrarClubinho(params: {
  caixaId: string | null;
  clienteNome: string;
  telefone?: string;
  valorPago: number;
  formaPagamento: FormaPagamento;
  dataInicio: string;
  observacao?: string;
}): Promise<void> {
  const dataVencimento = addDaysToDateStr(params.dataInicio, 30);

  const { error } = await supabase.from('clubinhos').insert({
    cliente_nome: params.clienteNome.trim(),
    telefone: params.telefone?.trim() || null,
    valor_pago: params.valorPago,
    forma_pagamento: params.formaPagamento,
    data_inicio: params.dataInicio,
    data_vencimento: dataVencimento,
    ativo: true,
    observacao: params.observacao?.trim() || null,
  });

  if (error) throw error;

  if (params.caixaId && params.valorPago > 0) {
    await registrarEntradaClubinhoNoCaixa({
      caixaId: params.caixaId,
      clienteNome: params.clienteNome,
      valorPago: params.valorPago,
      formaPagamento: params.formaPagamento,
    });
  }
}

export async function renovarClubinho(params: {
  caixaId: string | null;
  clubinho: Clubinho;
  valorPago: number;
  formaPagamento: FormaPagamento;
}): Promise<void> {
  const hoje = getTodayDateStr();
  const novoVencimento = addDaysToDateStr(hoje, 30);

  const { error } = await supabase
    .from('clubinhos')
    .update({
      data_inicio: hoje,
      data_vencimento: novoVencimento,
      valor_pago: params.valorPago,
      forma_pagamento: params.formaPagamento,
      ativo: true,
    })
    .eq('id', params.clubinho.id);

  if (error) throw error;

  if (params.caixaId && params.valorPago > 0) {
    await registrarEntradaClubinhoNoCaixa({
      caixaId: params.caixaId,
      clienteNome: params.clubinho.cliente_nome,
      valorPago: params.valorPago,
      formaPagamento: params.formaPagamento,
    });
  }
}

export async function alternarStatusClubinho(id: string, ativo: boolean): Promise<void> {
  const { error } = await supabase.from('clubinhos').update({ ativo }).eq('id', id);
  if (error) throw error;
}
