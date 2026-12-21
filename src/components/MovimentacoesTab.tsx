import { useState, FormEvent } from 'react';
import { ArrowDownCircle, ArrowUpCircle, Receipt } from 'lucide-react';
import type { Caixa, FormaPagamento, MovimentacaoCaixa } from '../types/database';
import { registrarMovimentacao } from '../lib/api';
import { FORMA_PAGAMENTO_LABEL, formatBRL, formatDateTime } from '../lib/format';

interface MovimentacoesTabProps {
  caixaAberto: Caixa | null;
  movimentacoes: MovimentacaoCaixa[];
  onRefresh: () => Promise<void>;
}

const CATEGORIAS_DESPESA = ['Fornecedores', 'Energia / Água', 'Manutenção', 'Gelo / Gás', 'Outros'];

export function MovimentacoesTab({
  caixaAberto,
  movimentacoes,
  onRefresh,
}: MovimentacoesTabProps) {
  const [tipo, setTipo] = useState<'sangria' | 'suprimento' | 'despesa'>('despesa');
  const [categoria, setCategoria] = useState('Fornecedores');
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>('dinheiro');
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [salvando, setSalvando] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const val = parseFloat(valor.replace(',', '.')) || 0;
    if (val <= 0 || !descricao.trim()) return;

    if ((tipo === 'sangria' || tipo === 'suprimento') && !caixaAberto) {
      alert('Abra o caixa antes de registrar uma sangria ou suprimento da gaveta.');
      return;
    }

    setSalvando(true);
    try {
      await registrarMovimentacao({
        caixa_id: tipo === 'despesa' ? caixaAberto?.id || null : caixaAberto!.id,
        tipo,
        categoria:
          tipo === 'sangria' ? 'Sangria' : tipo === 'suprimento' ? 'Troco' : categoria,
        forma_pagamento: tipo === 'despesa' ? formaPagamento : 'dinheiro',
        descricao,
        valor: val,
      });
      setDescricao('');
      setValor('');
      await onRefresh();
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5">
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4"
        >
          <h2 className="text-lg font-bold text-stone-800">Registrar Saída / Movimentação</h2>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => setTipo('despesa')}
              className={`py-2 px-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                tipo === 'despesa'
                  ? 'bg-rose-50 border-rose-500 text-rose-700'
                  : 'border-stone-200 text-stone-600'
              }`}
            >
              Despesa Geral
            </button>
            <button
              type="button"
              onClick={() => setTipo('sangria')}
              className={`py-2 px-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                tipo === 'sangria'
                  ? 'bg-amber-50 border-amber-500 text-amber-800'
                  : 'border-stone-200 text-stone-600'
              }`}
            >
              Sangria (Gaveta)
            </button>
            <button
              type="button"
              onClick={() => setTipo('suprimento')}
              className={`py-2 px-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                tipo === 'suprimento'
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                  : 'border-stone-200 text-stone-600'
              }`}
            >
              Suprimento (Troco)
            </button>
          </div>

          {tipo === 'despesa' && (
            <>
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">Categoria</label>
                <select
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {CATEGORIAS_DESPESA.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Como foi pago?
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'dinheiro', label: 'Dinheiro (Gaveta)' },
                      { id: 'pix', label: 'Pix' },
                      { id: 'debito', label: 'Débito' },
                      { id: 'credito', label: 'Crédito' },
                    ] as const
                  ).map((fp) => (
                    <button
                      key={fp.id}
                      type="button"
                      onClick={() => setFormaPagamento(fp.id)}
                      className={`py-2 px-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                        formaPagamento === fp.id
                          ? 'bg-sama-navy border-sama-navy text-sama-yellow'
                          : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      {fp.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1">Descrição</label>
            <input
              type="text"
              required
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder={
                tipo === 'sangria'
                  ? 'Ex: Retirada para cofre / pagar gelo'
                  : tipo === 'suprimento'
                  ? 'Ex: Troco colocado na gaveta'
                  : 'Ex: Reposição de bebidas / conta de luz'
              }
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1">Valor (R$)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              placeholder="0,00"
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <button
            type="submit"
            disabled={salvando}
            className="w-full bg-stone-900 hover:bg-stone-800 text-white font-semibold py-2.5 rounded-xl transition cursor-pointer"
          >
            {salvando ? 'Salvando...' : 'Registrar Movimentação'}
          </button>
        </form>
      </div>

      <div className="lg:col-span-7">
        <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-200 flex items-center gap-2">
            <Receipt className="w-4 h-4 text-stone-500" />
            <h3 className="font-semibold text-stone-800">Últimas Movimentações</h3>
          </div>
          <div className="divide-y divide-stone-100 max-h-[500px] overflow-y-auto">
            {movimentacoes.length === 0 ? (
              <p className="text-sm text-stone-400 text-center py-10">
                Nenhuma sangria ou despesa registrada ainda.
              </p>
            ) : (
              movimentacoes.map((m) => (
                <div key={m.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {m.tipo === 'suprimento' ? (
                      <ArrowUpCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                    ) : (
                      <ArrowDownCircle className="w-5 h-5 text-rose-500 shrink-0" />
                    )}
                    <div>
                      <p className="text-sm font-medium text-stone-800">{m.descricao}</p>
                      <p className="text-xs text-stone-400">
                        {m.tipo.toUpperCase()} • {m.categoria} •{' '}
                        {FORMA_PAGAMENTO_LABEL[m.forma_pagamento || 'dinheiro'] || 'Dinheiro'} •{' '}
                        {formatDateTime(m.criado_em)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`font-bold text-sm ${
                      m.tipo === 'suprimento' ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {m.tipo === 'suprimento' ? '+' : '-'}
                    {formatBRL(m.valor)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
