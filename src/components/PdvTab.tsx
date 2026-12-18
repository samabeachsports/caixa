import { useState, useMemo } from 'react';
import {
  Search,
  ShoppingCart,
  ClipboardList,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  LockOpen,
  UserPlus,
} from 'lucide-react';
import type {
  Caixa,
  CarrinhoItem,
  FormaPagamento,
  Produto,
} from '../types/database';
import {
  abrirComanda,
  adicionarItemComanda,
  excluirComanda,
  fecharComanda,
  registrarVendaDireta,
  removerItemComanda,
  type ComandaComItens,
} from '../lib/api';
import { formatBRL, formatTime, normalizarTexto } from '../lib/format';

interface PdvTabProps {
  caixaAberto: Caixa | null;
  produtos: Produto[];
  comandas: ComandaComItens[];
  onRefresh: () => Promise<void>;
  onAbrirCaixaClick: () => void;
}

const CATEGORIAS = ['Todos', 'Bebidas', 'Salgados', 'Doces', 'Day Use', 'Outros'];
const FORMAS_PAGAMENTO: { id: FormaPagamento; label: string }[] = [
  { id: 'pix', label: 'Pix' },
  { id: 'dinheiro', label: 'Dinheiro' },
  { id: 'debito', label: 'Débito' },
  { id: 'credito', label: 'Crédito' },
];

export function PdvTab({
  caixaAberto,
  produtos,
  comandas,
  onRefresh,
  onAbrirCaixaClick,
}: PdvTabProps) {
  const [busca, setBusca] = useState('');
  const [categoria, setCategoria] = useState('Todos');
  const [modo, setModo] = useState<'balcao' | 'comandas'>('balcao');

  // Estado Venda Direta
  const [carrinho, setCarrinho] = useState<CarrinhoItem[]>([]);
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>('pix');
  const [desconto, setDesconto] = useState('');
  const [clienteBalcao, setClienteBalcao] = useState('');

  // Estado Comandas
  const [comandaSelecionadaId, setComandaSelecionadaId] = useState<string | null>(null);
  const [novaComandaNome, setNovaComandaNome] = useState('');
  const [formaPagamentoComanda, setFormaPagamentoComanda] = useState<FormaPagamento>('pix');
  const [descontoComanda, setDescontoComanda] = useState('');

  const [salvando, setSalvando] = useState(false);
  const [mensagemSucesso, setMensagemSucesso] = useState<string | null>(null);

  const produtosFiltrados = useMemo(() => {
    const termo = normalizarTexto(busca);
    return produtos.filter((p) => {
      if (!p.ativo) return false;
      if (categoria !== 'Todos' && p.categoria !== categoria) return false;
      if (termo && !normalizarTexto(p.nome).includes(termo)) return false;
      return true;
    });
  }, [produtos, categoria, busca]);

  const comandaSelecionada = useMemo(
    () => comandas.find((c) => c.id === comandaSelecionadaId) || null,
    [comandas, comandaSelecionadaId]
  );

  const subtotalBalcao = carrinho.reduce(
    (acc, item) => acc + item.produto.preco_venda * item.quantidade,
    0
  );
  const valorDescontoBalcao = parseFloat(desconto.replace(',', '.')) || 0;
  const totalBalcao = Math.max(0, subtotalBalcao - valorDescontoBalcao);

  function showToast(msg: string) {
    setMensagemSucesso(msg);
    setTimeout(() => setMensagemSucesso(null), 3000);
  }

  async function handleCliqueProduto(produto: Produto) {
    if (!caixaAberto) {
      onAbrirCaixaClick();
      return;
    }

    if (modo === 'balcao') {
      setCarrinho((prev) => {
        const idx = prev.findIndex((i) => i.produto.id === produto.id);
        if (idx >= 0) {
          return prev.map((item, i) =>
            i === idx ? { ...item, quantidade: item.quantidade + 1 } : item
          );
        }
        return [...prev, { produto, quantidade: 1 }];
      });
    } else {
      if (!comandaSelecionada) {
        alert('Selecione ou abra uma comanda à direita antes de adicionar itens.');
        return;
      }
      setSalvando(true);
      try {
        await adicionarItemComanda(comandaSelecionada.id, produto, 1);
        await onRefresh();
      } finally {
        setSalvando(false);
      }
    }
  }

  function alterarQtdCarrinho(produtoId: string, delta: number) {
    setCarrinho((prev) =>
      prev
        .map((item) =>
          item.produto.id === produtoId
            ? { ...item, quantidade: item.quantidade + delta }
            : item
        )
        .filter((item) => item.quantidade > 0)
    );
  }

  async function handleFinalizarVendaDireta() {
    if (!caixaAberto || carrinho.length === 0) return;
    setSalvando(true);
    try {
      await registrarVendaDireta({
        caixaId: caixaAberto.id,
        itens: carrinho,
        formaPagamento,
        desconto: valorDescontoBalcao,
        clienteNome: clienteBalcao,
      });
      setCarrinho([]);
      setDesconto('');
      setClienteBalcao('');
      await onRefresh();
      showToast('Venda registrada com sucesso!');
    } finally {
      setSalvando(false);
    }
  }

  async function handleAbrirComanda() {
    if (!caixaAberto || !novaComandaNome.trim()) return;
    setSalvando(true);
    try {
      const nova = await abrirComanda(caixaAberto.id, novaComandaNome);
      setNovaComandaNome('');
      await onRefresh();
      setComandaSelecionadaId(nova.id);
    } finally {
      setSalvando(false);
    }
  }

  async function handleFecharComanda() {
    if (!caixaAberto || !comandaSelecionada) return;
    setSalvando(true);
    try {
      const desc = parseFloat(descontoComanda.replace(',', '.')) || 0;
      await fecharComanda({
        caixaId: caixaAberto.id,
        comanda: comandaSelecionada,
        formaPagamento: formaPagamentoComanda,
        desconto: desc,
      });
      setComandaSelecionadaId(null);
      setDescontoComanda('');
      await onRefresh();
      showToast(`Comanda de ${comandaSelecionada.cliente_nome} fechada!`);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="space-y-4">
      {!caixaAberto && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-amber-900">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <p className="font-semibold text-sm">O caixa ainda está fechado</p>
              <p className="text-xs text-amber-700">
                Abra o caixa do dia informando o troco inicial para começar a registrar vendas e comandas.
              </p>
            </div>
          </div>
          <button
            onClick={onAbrirCaixaClick}
            className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition cursor-pointer shrink-0"
          >
            <LockOpen className="w-4 h-4" />
            Abrir Caixa Agora
          </button>
        </div>
      )}

      {mensagemSucesso && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl flex items-center gap-2 text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{mensagemSucesso}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Coluna Esquerda: Catálogo de Produtos */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar bebida, porção, day use..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-stone-200 focus:ring-2 focus:ring-teal-500 outline-none text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CATEGORIAS.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoria(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                    categoria === cat
                      ? 'bg-sama-navy text-sama-yellow'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
            {produtosFiltrados.map((prod) => {
              const estoqueBaixo =
                prod.controlar_estoque && prod.estoque_atual <= prod.estoque_minimo;
              const semEstoque = prod.controlar_estoque && prod.estoque_atual <= 0;

              return (
                <button
                  key={prod.id}
                  onClick={() => handleCliqueProduto(prod)}
                  disabled={salvando}
                  className={`text-left bg-white rounded-2xl border p-3.5 transition hover:shadow-md active:scale-[0.98] cursor-pointer flex flex-col justify-between min-h-[112px] ${
                    semEstoque
                      ? 'border-rose-200 bg-rose-50/30'
                      : estoqueBaixo
                      ? 'border-amber-300'
                      : 'border-stone-200 hover:border-teal-400'
                  }`}
                >
                  <div>
                    <span className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
                      {prod.categoria}
                    </span>
                    <h3 className="font-semibold text-stone-800 text-sm leading-snug mt-0.5 line-clamp-2">
                      {prod.nome}
                    </h3>
                  </div>

                  <div className="mt-3 flex items-end justify-between gap-1">
                    <span className="text-base font-bold text-sama-royal">
                      {formatBRL(prod.preco_venda)}
                    </span>
                    {prod.controlar_estoque && (
                      <span
                        className={`text-[11px] px-1.5 py-0.5 rounded-md font-medium ${
                          semEstoque
                            ? 'bg-rose-100 text-rose-700'
                            : estoqueBaixo
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-stone-100 text-stone-600'
                        }`}
                      >
                        {prod.estoque_atual} un
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Coluna Direita: Carrinho ou Comandas */}
        <div className="lg:col-span-5 xl:col-span-4">
          <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden sticky top-4">
            <div className="grid grid-cols-2 border-b border-stone-200 bg-stone-50 p-1 gap-1">
              <button
                onClick={() => setModo('balcao')}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  modo === 'balcao'
                    ? 'bg-white text-teal-700 shadow-xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <ShoppingCart className="w-4 h-4" />
                Venda Rápida
              </button>
              <button
                onClick={() => setModo('comandas')}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  modo === 'comandas'
                    ? 'bg-white text-teal-700 shadow-xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <ClipboardList className="w-4 h-4" />
                Comandas ({comandas.length})
              </button>
            </div>

            {modo === 'balcao' ? (
              <div className="p-4 space-y-4">
                {carrinho.length === 0 ? (
                  <div className="py-10 text-center text-stone-400 text-sm">
                    Clique nos produtos ao lado para montar a venda.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {carrinho.map((item) => (
                      <div
                        key={item.produto.id}
                        className="flex items-center justify-between gap-2 bg-stone-50 rounded-xl p-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-stone-800 truncate">
                            {item.produto.nome}
                          </p>
                          <p className="text-xs text-stone-500">
                            {formatBRL(item.produto.preco_venda)} cada
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => alterarQtdCarrinho(item.produto.id, -1)}
                            className="w-7 h-7 rounded-lg bg-white border border-stone-200 flex items-center justify-center hover:bg-stone-100 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 text-center text-sm font-semibold">
                            {item.quantidade}
                          </span>
                          <button
                            onClick={() => alterarQtdCarrinho(item.produto.id, 1)}
                            className="w-7 h-7 rounded-lg bg-white border border-stone-200 flex items-center justify-center hover:bg-stone-100 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={clienteBalcao}
                    onChange={(e) => setClienteBalcao(e.target.value)}
                    placeholder="Cliente (opcional)"
                    className="px-3 py-2 rounded-xl border border-stone-200 text-xs outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={desconto}
                    onChange={(e) => setDesconto(e.target.value)}
                    placeholder="Desconto (R$)"
                    className="px-3 py-2 rounded-xl border border-stone-200 text-xs outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1.5">
                    Forma de Pagamento
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {FORMAS_PAGAMENTO.map((fp) => (
                      <button
                        key={fp.id}
                        type="button"
                        onClick={() => setFormaPagamento(fp.id)}
                        className={`py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                          formaPagamento === fp.id
                            ? 'bg-teal-50 border-teal-600 text-teal-700'
                            : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                        }`}
                      >
                        {fp.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-stone-200 pt-3 flex items-center justify-between">
                  <span className="text-sm text-stone-600 font-medium">Total a Pagar</span>
                  <span className="text-2xl font-bold text-stone-900">
                    {formatBRL(totalBalcao)}
                  </span>
                </div>

                <button
                  onClick={handleFinalizarVendaDireta}
                  disabled={!caixaAberto || carrinho.length === 0 || salvando}
                  className="w-full bg-sama-navy hover:bg-sama-navy-light disabled:opacity-50 text-sama-yellow font-bold py-3 rounded-xl transition cursor-pointer shadow-xs"
                >
                  {salvando ? 'Registrando...' : 'Finalizar Venda'}
                </button>
              </div>
            ) : (
              <div className="p-4 space-y-4">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={novaComandaNome}
                    onChange={(e) => setNovaComandaNome(e.target.value)}
                    placeholder="Nome do cliente / quadra..."
                    className="flex-1 px-3 py-2 rounded-xl border border-stone-200 text-sm outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <button
                    onClick={handleAbrirComanda}
                    disabled={!caixaAberto || !novaComandaNome.trim() || salvando}
                    className="bg-sama-navy hover:bg-sama-navy-light disabled:opacity-50 text-sama-yellow px-3 py-2 rounded-xl text-sm font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    Abrir
                  </button>
                </div>

                {comandas.length === 0 ? (
                  <p className="text-center text-sm text-stone-400 py-6">
                    Nenhuma comanda aberta no momento.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {comandas.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => setComandaSelecionadaId(c.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                          comandaSelecionadaId === c.id
                            ? 'bg-teal-600 border-teal-600 text-white'
                            : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100'
                        }`}
                      >
                        {c.cliente_nome} • {formatBRL(c.total)}
                      </button>
                    ))}
                  </div>
                )}

                {comandaSelecionada && (
                  <div className="border-t border-stone-200 pt-3 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-bold text-stone-800">
                          {comandaSelecionada.cliente_nome}
                        </h4>
                        <p className="text-xs text-stone-400">
                          Aberta às {formatTime(comandaSelecionada.aberta_em)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold text-teal-700">
                          {formatBRL(
                            Math.max(
                              0,
                              comandaSelecionada.total -
                                (parseFloat(descontoComanda.replace(',', '.')) || 0)
                            )
                          )}
                        </span>
                        <button
                          onClick={async () => {
                            const ok = window.confirm(
                              `Excluir a comanda de ${comandaSelecionada.cliente_nome}? Os itens voltarão para o estoque.`
                            );
                            if (!ok) return;
                            setSalvando(true);
                            try {
                              await excluirComanda(comandaSelecionada);
                              setComandaSelecionadaId(null);
                              await onRefresh();
                              showToast(`Comanda de ${comandaSelecionada.cliente_nome} excluída.`);
                            } finally {
                              setSalvando(false);
                            }
                          }}
                          disabled={salvando}
                          className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                          title="Excluir comanda"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-teal-700 bg-teal-50 rounded-lg px-2.5 py-1.5">
                      Clique nos produtos à esquerda para lançar nesta comanda.
                    </p>

                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {comandaSelecionada.itens.length === 0 ? (
                        <p className="text-xs text-stone-400 text-center py-3">
                          Comanda ainda sem itens.
                        </p>
                      ) : (
                        comandaSelecionada.itens.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between text-xs bg-stone-50 rounded-lg px-2.5 py-2"
                          >
                            <span>
                              <strong>{item.quantidade}x</strong> {item.produto_nome}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold">
                                {formatBRL(item.preco_unitario * item.quantidade)}
                              </span>
                              <button
                                onClick={async () => {
                                  setSalvando(true);
                                  try {
                                    await removerItemComanda(item);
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
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={descontoComanda}
                      onChange={(e) => setDescontoComanda(e.target.value)}
                      placeholder="Desconto (R$)"
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs outline-none focus:ring-2 focus:ring-teal-500"
                    />

                    <div className="grid grid-cols-2 gap-1.5">
                      {FORMAS_PAGAMENTO.map((fp) => (
                        <button
                          key={fp.id}
                          type="button"
                          onClick={() => setFormaPagamentoComanda(fp.id)}
                          className={`py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                            formaPagamentoComanda === fp.id
                              ? 'bg-teal-50 border-teal-600 text-teal-700'
                              : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                          }`}
                        >
                          {fp.label}
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={handleFecharComanda}
                      disabled={comandaSelecionada.itens.length === 0 || salvando}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl transition cursor-pointer"
                    >
                      {salvando ? 'Fechando...' : 'Fechar e Receber Comanda'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
