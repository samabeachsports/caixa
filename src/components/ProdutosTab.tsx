import { useState, FormEvent, useMemo } from 'react';
import { Plus, Pencil, Trash2, AlertTriangle, Package, Search } from 'lucide-react';
import type { Produto } from '../types/database';
import { deletarProduto, salvarProduto } from '../lib/api';
import { formatBRL, normalizarTexto } from '../lib/format';

interface ProdutosTabProps {
  produtos: Produto[];
  onRefresh: () => Promise<void>;
}

const CATEGORIAS = ['Bebidas', 'Salgados', 'Doces', 'Day Use', 'Outros'];

export function ProdutosTab({ produtos, onRefresh }: ProdutosTabProps) {
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [busca, setBusca] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  const [nome, setNome] = useState('');
  const [categoria, setCategoria] = useState('Bebidas');
  const [precoVenda, setPrecoVenda] = useState('');
  const [precoCusto, setPrecoCusto] = useState('');
  const [controlarEstoque, setControlarEstoque] = useState(true);
  const [estoqueAtual, setEstoqueAtual] = useState('0');
  const [estoqueMinimo, setEstoqueMinimo] = useState('5');
  const [ativo, setAtivo] = useState(true);
  const [salvando, setSalvando] = useState(false);

  const produtosEstoqueBaixo = produtos.filter(
    (p) => p.ativo && p.controlar_estoque && p.estoque_atual <= p.estoque_minimo
  );

  const produtosFiltrados = useMemo(() => {
    const termo = normalizarTexto(busca);
    if (!termo) return produtos;
    return produtos.filter(
      (p) =>
        normalizarTexto(p.nome).includes(termo) ||
        normalizarTexto(p.categoria).includes(termo)
    );
  }, [produtos, busca]);

  async function handleDeletar(p: Produto) {
    setErro(null);
    const ok = window.confirm(`Tem certeza que deseja excluir "${p.nome}"?`);
    if (!ok) return;
    try {
      await deletarProduto(p.id);
      await onRefresh();
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: string }).message)
          : 'Não foi possível excluir o produto.';
      setErro(msg);
    }
  }

  function abrirNovo() {
    setEditandoId(null);
    setNome('');
    setCategoria('Bebidas');
    setPrecoVenda('');
    setPrecoCusto('0');
    setControlarEstoque(true);
    setEstoqueAtual('0');
    setEstoqueMinimo('5');
    setAtivo(true);
    setMostrarForm(true);
  }

  function abrirEdicao(p: Produto) {
    setEditandoId(p.id);
    setNome(p.nome);
    setCategoria(p.categoria);
    setPrecoVenda(String(p.preco_venda));
    setPrecoCusto(String(p.preco_custo));
    setControlarEstoque(p.controlar_estoque);
    setEstoqueAtual(String(p.estoque_atual));
    setEstoqueMinimo(String(p.estoque_minimo));
    setAtivo(p.ativo);
    setMostrarForm(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      await salvarProduto({
        id: editandoId || undefined,
        nome,
        categoria,
        preco_venda: parseFloat(precoVenda.replace(',', '.')) || 0,
        preco_custo: parseFloat(precoCusto.replace(',', '.')) || 0,
        controlar_estoque: controlarEstoque,
        estoque_atual: parseInt(estoqueAtual, 10) || 0,
        estoque_minimo: parseInt(estoqueMinimo, 10) || 0,
        ativo,
      });
      setMostrarForm(false);
      await onRefresh();
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="space-y-5">
      {produtosEstoqueBaixo.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm mb-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>Aviso de estoque baixo ({produtosEstoqueBaixo.length})</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {produtosEstoqueBaixo.map((p) => (
              <span
                key={p.id}
                className="text-xs bg-white border border-amber-200 text-amber-900 px-2.5 py-1 rounded-lg font-medium"
              >
                {p.nome}: <strong>{p.estoque_atual} un</strong> (mín: {p.estoque_minimo})
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-stone-800">Produtos, Day Use &amp; Estoque</h2>
          <p className="text-xs text-stone-500">
            Cadastre seus itens e defina o estoque mínimo para receber avisos quando estiver acabando.
          </p>
        </div>
        <button
          onClick={abrirNovo}
          className="inline-flex items-center gap-1.5 bg-sama-navy hover:bg-sama-navy-light text-sama-yellow text-sm font-bold px-4 py-2 rounded-xl transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Novo Produto
        </button>
      </div>

      {mostrarForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4 shadow-xs"
        >
          <h3 className="font-semibold text-stone-800">
            {editandoId ? 'Editar Produto' : 'Cadastrar Novo Produto'}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-stone-600 mb-1">Nome</label>
              <input
                type="text"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: Cerveja Long Neck"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">Categoria</label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:ring-2 focus:ring-teal-500 bg-white"
              >
                {CATEGORIAS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                Preço de Venda (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={precoVenda}
                onChange={(e) => setPrecoVenda(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                Preço de Custo (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={precoCusto}
                onChange={(e) => setPrecoCusto(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="flex items-center gap-2 pt-5">
              <input
                id="ctrl-estoque"
                type="checkbox"
                checked={controlarEstoque}
                onChange={(e) => setControlarEstoque(e.target.checked)}
                className="rounded border-stone-300 text-teal-600 focus:ring-teal-500"
              />
              <label htmlFor="ctrl-estoque" className="text-sm text-stone-700">
                Controlar estoque
              </label>
            </div>

            {controlarEstoque && (
              <>
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">
                    Estoque Atual
                  </label>
                  <input
                    type="number"
                    value={estoqueAtual}
                    onChange={(e) => setEstoqueAtual(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">
                    Estoque Mínimo (Alerta)
                  </label>
                  <input
                    type="number"
                    value={estoqueMinimo}
                    onChange={(e) => setEstoqueMinimo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="flex items-center gap-2 text-sm text-stone-700">
              <input
                type="checkbox"
                checked={ativo}
                onChange={(e) => setAtivo(e.target.checked)}
                className="rounded border-stone-300 text-teal-600"
              />
              Produto ativo no balcão
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMostrarForm(false)}
                className="px-4 py-2 rounded-xl border border-stone-200 text-sm font-medium text-stone-600 hover:bg-stone-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvando}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer"
              >
                {salvando ? 'Salvando...' : 'Salvar Produto'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-stone-200 p-3">
        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar produto ou categoria..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-stone-200 focus:ring-2 focus:ring-sama-royal outline-none text-sm"
          />
        </div>
      </div>

      {erro && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3">
          {erro}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3">Produto</th>
                <th className="px-4 py-3">Categoria</th>
                <th className="px-4 py-3">Venda</th>
                <th className="px-4 py-3">Estoque</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {produtosFiltrados.map((p) => {
                const baixo = p.controlar_estoque && p.estoque_atual <= p.estoque_minimo;
                return (
                  <tr key={p.id} className="hover:bg-stone-50/60">
                    <td className="px-4 py-3 font-medium text-stone-800">{p.nome}</td>
                    <td className="px-4 py-3 text-stone-500">{p.categoria}</td>
                    <td className="px-4 py-3 font-semibold text-sama-royal">
                      {formatBRL(p.preco_venda)}
                    </td>
                    <td className="px-4 py-3">
                      {p.controlar_estoque ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${
                            p.estoque_atual <= 0
                              ? 'bg-rose-100 text-rose-700'
                              : baixo
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-stone-100 text-stone-700'
                          }`}
                        >
                          <Package className="w-3 h-3" />
                          {p.estoque_atual} un
                        </span>
                      ) : (
                        <span className="text-xs text-stone-400">Sem controle</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          p.ativo
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-stone-100 text-stone-500'
                        }`}
                      >
                        {p.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-3">
                        <button
                          onClick={() => abrirEdicao(p)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Editar
                        </button>
                        <button
                          onClick={() => handleDeletar(p)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-800 cursor-pointer"
                          title="Excluir produto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Excluir
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
