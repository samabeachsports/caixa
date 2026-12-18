import { useState, useEffect, useCallback } from 'react';
import {
  ClipboardList,
  Plus,
  Trash2,
  CheckCircle2,
  LockOpen,
  UserPlus,
  Clock,
  Eye,
} from 'lucide-react';
import type { Caixa, FormaPagamento, Produto } from '../types/database';
import {
  abrirComanda,
  adicionarItemComanda,
  excluirComanda,
  fecharComanda,
  listarComandas,
  removerItemComanda,
  type ComandaComItens,
} from '../lib/api';
import { formatBRL, formatTime } from '../lib/format';

interface ComandasTabProps {
  caixaAberto: Caixa | null;
  produtos: Produto[];
  onRefresh: () => Promise<void>;
  onAbrirCaixaClick: () => void;
}

const FORMAS_PAGAMENTO: { id: FormaPagamento; label: string }[] = [
  { id: 'pix', label: 'Pix' },
  { id: 'dinheiro', label: 'Dinheiro' },
  { id: 'debito', label: 'Débito' },
  { id: 'credito', label: 'Crédito' },
];

export function ComandasTab({
  caixaAberto,
  produtos,
  onRefresh,
  onAbrirCaixaClick,
}: ComandasTabProps) {
  const [exibirTodas, setExibirTodas] = useState(false);
  const [comandas, setComandas] = useState<ComandaComItens[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [novaComandaNome, setNovaComandaNome] = useState('');
  const [comandaAtivaId, setComandaAtivaId] = useState<string | null>(null);
  const [produtoSelecionadoId, setProdutoSelecionadoId] = useState<string>('');
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>('pix');
  const [desconto, setDesconto] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);

  const carregarComandas = useCallback(async () => {
    if (!caixaAberto) {
      setComandas([]);
      return;
    }
    setCarregando(true);
    try {
      const lista = await listarComandas(caixaAberto.id, exibirTodas);
      setComandas(lista);
    } finally {
      setCarregando(false);
    }
  }, [caixaAberto, exibirTodas]);

  useEffect(() => {
    carregarComandas();
  }, [carregarComandas]);

  const produtosAtivos = produtos.filter((p) => p.ativo);

  function showToast(msg: string) {
    setMensagem(msg);
    setTimeout(() => setMensagem(null), 3000);
  }

  async function handleAbrirComanda() {
    if (!caixaAberto || !novaComandaNome.trim()) return;
    setSalvando(true);
    try {
      const nova = await abrirComanda(caixaAberto.id, novaComandaNome);
      setNovaComandaNome('');
      await carregarComandas();
      await onRefresh();
      setComandaAtivaId(nova.id);
    } finally {
      setSalvando(false);
    }
  }

  async function handleAdicionarItem(comandaId: string) {
    const prod = produtosAtivos.find((p) => p.id === produtoSelecionadoId);
    if (!prod) return;
    setSalvando(true);
    try {
      await adicionarItemComanda(comandaId, prod, 1);
      await carregarComandas();
      await onRefresh();
    } finally {
      setSalvando(false);
    }
  }

  async function handleFechar(comanda: ComandaComItens) {
    if (!caixaAberto) return;
    setSalvando(true);
    try {
      const desc = parseFloat(desconto.replace(',', '.')) || 0;
      await fecharComanda({
        caixaId: caixaAberto.id,
        comanda,
        formaPagamento,
        desconto: desc,
      });
      setDesconto('');
      setComandaAtivaId(null);
      await carregarComandas();
      await onRefresh();
      showToast(`Comanda de ${comanda.cliente_nome} fechada!`);
    } finally {
      setSalvando(false);
    }
  }

  async function handleExcluir(comanda: ComandaComItens) {
    const ok = window.confirm(
      `Tem certeza que deseja excluir a comanda de ${comanda.cliente_nome}? Os itens lançados voltarão para o estoque.`
    );
    if (!ok) return;
    setSalvando(true);
    try {
      await excluirComanda(comanda);
      if (comandaAtivaId === comanda.id) {
        setComandaAtivaId(null);
      }
      await carregarComandas();
      await onRefresh();
      showToast(`Comanda de ${comanda.cliente_nome} excluída.`);
    } finally {
      setSalvando(false);
    }
  }

  if (!caixaAberto) {
    return (
      <div className="bg-amber-50 border border-amber-300 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-bold text-amber-900">O caixa ainda está fechado</h2>
          <p className="text-xs text-amber-700 mt-1">
            Abra o caixa do dia para visualizar, abrir e fechar comandas.
          </p>
        </div>
        <button
          onClick={onAbrirCaixaClick}
          className="inline-flex items-center gap-2 bg-sama-navy hover:bg-sama-navy-light text-sama-yellow text-sm font-bold px-4 py-2.5 rounded-xl transition cursor-pointer shrink-0"
        >
          <LockOpen className="w-4 h-4" />
          Abrir Caixa Agora
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-stone-800 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-sama-royal" />
            Comandas {exibirTodas ? '(Abertas e Fechadas)' : 'em Aberto'}
          </h2>
          <p className="text-xs text-stone-500">
            Por padrão são exibidas apenas as comandas em aberto.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setExibirTodas((v) => !v)}
          aria-pressed={exibirTodas}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer self-start ${
            exibirTodas
              ? 'bg-sama-navy border-sama-navy text-sama-yellow'
              : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-50'
          }`}
        >
          <Eye className="w-4 h-4" />
          <span>{exibirTodas ? 'Mostrando todas (abertas e fechadas)' : 'Exibir todas as comandas'}</span>
        </button>
      </div>

      {mensagem && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl flex items-center gap-2 text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{mensagem}</span>
        </div>
      )}

      {/* Abrir nova comanda */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={novaComandaNome}
          onChange={(e) => setNovaComandaNome(e.target.value)}
          placeholder="Abrir nova comanda (nome do cliente ou quadra)..."
          className="flex-1 px-3.5 py-2 rounded-xl border border-stone-200 text-sm outline-none focus:ring-2 focus:ring-sama-royal"
        />
        <button
          onClick={handleAbrirComanda}
          disabled={!novaComandaNome.trim() || salvando}
          className="bg-sama-navy hover:bg-sama-navy-light disabled:opacity-50 text-sama-yellow px-4 py-2 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          Abrir Comanda
        </button>
      </div>

      {carregando ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-sm text-stone-400">
          Carregando comandas...
        </div>
      ) : comandas.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-sm text-stone-400">
          {exibirTodas
            ? 'Nenhuma comanda registrada neste caixa.'
            : 'Nenhuma comanda em aberto no momento.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {comandas.map((c) => {
            const aberta = c.status === 'aberta';
            const expandida = comandaAtivaId === c.id;
            const totalComDesconto = Math.max(
              0,
              c.total - (expandida ? parseFloat(desconto.replace(',', '.')) || 0 : 0)
            );

            return (
              <div
                key={c.id}
                className={`bg-white rounded-2xl border p-4 flex flex-col justify-between space-y-3 ${
                  aberta ? 'border-stone-200 shadow-xs' : 'border-stone-200/70 bg-stone-50/70 opacity-85'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-stone-900">{c.cliente_nome}</h3>
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                            aberta
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-stone-200 text-stone-600'
                          }`}
                        >
                          {aberta ? 'Aberta' : 'Fechada'}
                        </span>
                      </div>
                      <p className="text-xs text-stone-400 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        Aberta às {formatTime(c.aberta_em)}
                        {c.fechada_em && ` • Fechada às ${formatTime(c.fechada_em)}`}
                      </p>
                    </div>
                    <span className="text-lg font-bold text-sama-royal">
                      {formatBRL(c.total)}
                    </span>
                  </div>

                  {/* Itens */}
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {c.itens.length === 0 ? (
                      <p className="text-xs text-stone-400 italic py-2">Sem itens lançados.</p>
                    ) : (
                      c.itens.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between text-xs bg-stone-50 rounded-lg px-2.5 py-1.5"
                        >
                          <span>
                            <strong>{item.quantidade}x</strong> {item.produto_nome}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">
                              {formatBRL(item.preco_unitario * item.quantidade)}
                            </span>
                            {aberta && (
                              <button
                                onClick={async () => {
                                  setSalvando(true);
                                  try {
                                    await removerItemComanda(item);
                                    await carregarComandas();
                                    await onRefresh();
                                  } finally {
                                    setSalvando(false);
                                  }
                                }}
                                className="text-rose-500 hover:text-rose-700 cursor-pointer"
                                title="Remover item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {aberta && (
                  <div className="border-t border-stone-100 pt-3 space-y-2.5">
                    {!expandida ? (
                      <button
                        onClick={() => {
                          setComandaAtivaId(c.id);
                          setDesconto('');
                        }}
                        className="w-full bg-sama-navy hover:bg-sama-navy-light text-sama-yellow text-xs font-bold py-2 rounded-xl transition cursor-pointer"
                      >
                        Lançar item / Fechar comanda
                      </button>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="flex gap-1.5">
                          <select
                            value={produtoSelecionadoId}
                            onChange={(e) => setProdutoSelecionadoId(e.target.value)}
                            className="flex-1 px-2.5 py-1.5 rounded-xl border border-stone-300 text-xs bg-white outline-none"
                          >
                            <option value="">Selecionar produto...</option>
                            {produtosAtivos.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.nome} ({formatBRL(p.preco_venda)})
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() => handleAdicionarItem(c.id)}
                            disabled={!produtoSelecionadoId || salvando}
                            className="bg-sama-royal hover:bg-sama-navy text-white px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Add
                          </button>
                        </div>

                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={desconto}
                          onChange={(e) => setDesconto(e.target.value)}
                          placeholder="Desconto (R$)"
                          className="w-full px-2.5 py-1.5 rounded-xl border border-stone-200 text-xs outline-none"
                        />

                        <div className="grid grid-cols-4 gap-1">
                          {FORMAS_PAGAMENTO.map((fp) => (
                            <button
                              key={fp.id}
                              type="button"
                              onClick={() => setFormaPagamento(fp.id)}
                              className={`py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                                formaPagamento === fp.id
                                  ? 'bg-sama-navy border-sama-navy text-sama-yellow'
                                  : 'border-stone-200 text-stone-600'
                              }`}
                            >
                              {fp.label}
                            </button>
                          ))}
                        </div>

                        <div className="flex gap-1.5">
                          <button
                            onClick={() => setComandaAtivaId(null)}
                            className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-medium text-stone-600 cursor-pointer"
                          >
                            Recolher
                          </button>
                          <button
                            onClick={() => handleExcluir(c)}
                            disabled={salvando}
                            className="px-3 py-2 rounded-xl border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Excluir comanda"
                          >
                            Excluir
                          </button>
                          <button
                            onClick={() => handleFechar(c)}
                            disabled={c.itens.length === 0 || salvando}
                            className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold py-2 rounded-xl cursor-pointer"
                          >
                            Receber {formatBRL(totalComDesconto)}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
