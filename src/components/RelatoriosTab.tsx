import { useState, useEffect, useCallback } from 'react';
import { TrendingUp, Award, DollarSign, ArrowDownRight, Wallet, Trash2, Calendar } from 'lucide-react';
import { deletarCaixa, getRelatorioPeriodo, listarCaixas, type ProdutoRanking } from '../lib/api';
import { FORMA_PAGAMENTO_LABEL, formatBRL, formatDateTime } from '../lib/format';
import type { Caixa, FormaPagamento, Venda } from '../types/database';

type PeriodoPreset = 'hoje' | 'semana' | 'mes';

function getRangeForPreset(preset: PeriodoPreset): { inicio: string; fim: string } {
  const agora = new Date();
  const fim = new Date(agora);
  fim.setHours(23, 59, 59, 999);

  const inicio = new Date(agora);
  if (preset === 'hoje') {
    inicio.setHours(0, 0, 0, 0);
  } else if (preset === 'semana') {
    inicio.setDate(inicio.getDate() - 6);
    inicio.setHours(0, 0, 0, 0);
  } else {
    inicio.setDate(1);
    inicio.setHours(0, 0, 0, 0);
  }

  return { inicio: inicio.toISOString(), fim: fim.toISOString() };
}

interface RelatoriosTabProps {
  onCaixaChanged?: () => Promise<void>;
}

export function RelatoriosTab({ onCaixaChanged }: RelatoriosTabProps) {
  const [preset, setPreset] = useState<PeriodoPreset>('hoje');
  const [ordenarRanking, setOrdenarRanking] = useState<'quantidade' | 'faturamento'>('quantidade');
  const [loading, setLoading] = useState(true);
  const [caixas, setCaixas] = useState<Caixa[]>([]);
  const [dados, setDados] = useState<{
    vendas: Venda[];
    totalEntradas: number;
    totalSaidas: number;
    saldoLiquido: number;
    porForma: Record<FormaPagamento, number>;
    rankingPorQuantidade: ProdutoRanking[];
  } | null>(null);

  const carregar = useCallback(async () => {
    setLoading(true);
    try {
      const { inicio, fim } = getRangeForPreset(preset);
      const [res, listaCaixas] = await Promise.all([
        getRelatorioPeriodo(inicio, fim),
        listarCaixas(),
      ]);
      setDados(res);
      setCaixas(listaCaixas);
    } finally {
      setLoading(false);
    }
  }, [preset]);

  async function handleExcluirCaixa(c: Caixa) {
    const ok = window.confirm(
      `Tem certeza que deseja excluir o caixa aberto em ${formatDateTime(c.aberto_em)}?\n\nTodas as vendas, comandas e movimentações ligadas a esse caixa também serão removidas.`
    );
    if (!ok) return;
    await deletarCaixa(c.id);
    await carregar();
    if (onCaixaChanged) {
      await onCaixaChanged();
    }
  }

  useEffect(() => {
    carregar();
  }, [carregar]);

  const rankingOrdenado = dados
    ? [...dados.rankingPorQuantidade].sort((a, b) =>
        ordenarRanking === 'quantidade'
          ? b.quantidade_total - a.quantidade_total
          : b.faturamento_total - a.faturamento_total
      )
    : [];

  const maxValorRanking =
    rankingOrdenado.length > 0
      ? ordenarRanking === 'quantidade'
        ? rankingOrdenado[0].quantidade_total
        : rankingOrdenado[0].faturamento_total
      : 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-stone-800">Relatórios &amp; Fluxo de Caixa</h2>
          <p className="text-xs text-stone-500">
            Acompanhe as entradas por pagamento, saídas e os produtos que mais saem no Sama Beach.
          </p>
        </div>

        <div className="flex bg-white border border-stone-200 rounded-xl p-1 gap-1 self-start">
          {(
            [
              { id: 'hoje', label: 'Hoje' },
              { id: 'semana', label: 'Últimos 7 dias' },
              { id: 'mes', label: 'Este Mês' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              onClick={() => setPreset(p.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                preset === p.id
                  ? 'bg-sama-navy text-sama-yellow'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {loading || !dados ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-sm text-stone-400">
          Carregando indicadores...
        </div>
      ) : (
        <>
          {/* Cards de Resumo */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-stone-200 p-4">
              <div className="flex items-center justify-between text-stone-500 text-xs font-medium">
                <span>Entradas (Vendas)</span>
                <TrendingUp className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-bold text-emerald-700 mt-1">
                {formatBRL(dados.totalEntradas)}
              </p>
              <p className="text-xs text-stone-400 mt-1">{dados.vendas.length} vendas no período</p>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200 p-4">
              <div className="flex items-center justify-between text-stone-500 text-xs font-medium">
                <span>Saídas (Sangrias &amp; Despesas)</span>
                <ArrowDownRight className="w-4 h-4 text-rose-500" />
              </div>
              <p className="text-2xl font-bold text-rose-600 mt-1">
                {formatBRL(dados.totalSaidas)}
              </p>
              <p className="text-xs text-stone-400 mt-1">Total retirado/pago</p>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200 p-4">
              <div className="flex items-center justify-between text-stone-500 text-xs font-medium">
                <span>Saldo Líquido</span>
                <Wallet className="w-4 h-4 text-teal-600" />
              </div>
              <p
                className={`text-2xl font-bold mt-1 ${
                  dados.saldoLiquido >= 0 ? 'text-teal-700' : 'text-rose-600'
                }`}
              >
                {formatBRL(dados.saldoLiquido)}
              </p>
              <p className="text-xs text-stone-400 mt-1">Entradas menos saídas</p>
            </div>
          </div>

          {/* Entradas por Forma de Pagamento + Ranking de Produtos */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
              <div className="flex items-center gap-2 font-semibold text-stone-800">
                <DollarSign className="w-4 h-4 text-teal-600" />
                <h3>Entradas por Forma de Pagamento</h3>
              </div>

              <div className="space-y-3">
                {(['pix', 'dinheiro', 'debito', 'credito'] as FormaPagamento[]).map((fp) => {
                  const val = dados.porForma[fp];
                  const pct =
                    dados.totalEntradas > 0
                      ? Math.round((val / dados.totalEntradas) * 100)
                      : 0;
                  return (
                    <div key={fp} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="text-stone-600 font-medium">
                          {FORMA_PAGAMENTO_LABEL[fp]}
                        </span>
                        <span className="font-bold text-stone-800">
                          {formatBRL(val)}{' '}
                          <span className="text-xs font-normal text-stone-400">({pct}%)</span>
                        </span>
                      </div>
                      <div className="h-2 bg-stone-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-sama-royal rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7 bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-stone-800">
                  <Award className="w-4 h-4 text-amber-500" />
                  <h3>Produtos que Mais Saem</h3>
                </div>

                <div className="flex bg-stone-100 rounded-lg p-0.5 text-xs">
                  <button
                    onClick={() => setOrdenarRanking('quantidade')}
                    className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                      ordenarRanking === 'quantidade'
                        ? 'bg-white text-stone-800 shadow-xs'
                        : 'text-stone-500'
                    }`}
                  >
                    Por Quantidade
                  </button>
                  <button
                    onClick={() => setOrdenarRanking('faturamento')}
                    className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                      ordenarRanking === 'faturamento'
                        ? 'bg-white text-stone-800 shadow-xs'
                        : 'text-stone-500'
                    }`}
                  >
                    Por Valor (R$)
                  </button>
                </div>
              </div>

              {rankingOrdenado.length === 0 ? (
                <p className="text-sm text-stone-400 text-center py-8">
                  Nenhuma venda registrada neste período.
                </p>
              ) : (
                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  {rankingOrdenado.map((item, index) => {
                    const atual =
                      ordenarRanking === 'quantidade'
                        ? item.quantidade_total
                        : item.faturamento_total;
                    const pct = Math.max(4, Math.round((atual / maxValorRanking) * 100));
                    return (
                      <div key={item.produto_id} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium text-stone-800">
                            <span className="text-stone-400 mr-1.5">#{index + 1}</span>
                            {item.produto_nome}
                          </span>
                          <span className="text-xs font-semibold text-stone-700">
                            {item.quantidade_total} un • {formatBRL(item.faturamento_total)}
                          </span>
                        </div>
                        <div className="h-2 bg-stone-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-sama-yellow rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Últimas Vendas do Período */}
          <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-stone-200 font-semibold text-stone-800 text-sm">
              Histórico de Vendas no Período
            </div>
            <div className="divide-y divide-stone-100 max-h-72 overflow-y-auto">
              {dados.vendas.length === 0 ? (
                <p className="text-sm text-stone-400 text-center py-8">Sem vendas registradas.</p>
              ) : (
                dados.vendas.map((v) => (
                  <div
                    key={v.id}
                    className="px-5 py-2.5 flex items-center justify-between text-sm"
                  >
                    <div>
                      <span className="font-medium text-stone-800">
                        {v.cliente_nome || 'Venda Balcão'}
                      </span>
                      <span className="text-xs text-stone-400 ml-2">
                        {formatDateTime(v.criado_em)} •{' '}
                        {FORMA_PAGAMENTO_LABEL[v.forma_pagamento] || v.forma_pagamento}
                      </span>
                    </div>
                    <span className="font-bold text-emerald-700">
                      {formatBRL(v.valor_total)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Histórico de Caixas (para conferência e exclusão) */}
          <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-stone-200 font-semibold text-stone-800 text-sm flex items-center gap-2">
              <Calendar className="w-4 h-4 text-sama-royal" />
              <span>Histórico de Caixas (Aberturas e Fechamentos)</span>
            </div>
            <div className="divide-y divide-stone-100 max-h-72 overflow-y-auto">
              {caixas.length === 0 ? (
                <p className="text-sm text-stone-400 text-center py-8">Nenhum caixa registrado.</p>
              ) : (
                caixas.map((c) => (
                  <div
                    key={c.id}
                    className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-stone-800">
                          Aberto em {formatDateTime(c.aberto_em)}
                        </span>
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                            c.status === 'aberto'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {c.status === 'aberto' ? 'Aberto' : 'Fechado'}
                        </span>
                      </div>
                      <p className="text-xs text-stone-400 mt-0.5">
                        Troco inicial: {formatBRL(c.valor_inicial)}
                        {c.fechado_em && ` • Fechado em ${formatDateTime(c.fechado_em)}`}
                        {c.valor_dinheiro_informado !== null &&
                          ` • Gaveta: ${formatBRL(c.valor_dinheiro_informado)}`}
                      </p>
                    </div>

                    <button
                      onClick={() => handleExcluirCaixa(c)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-800 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 transition cursor-pointer"
                      title="Excluir este caixa"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Excluir caixa
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
