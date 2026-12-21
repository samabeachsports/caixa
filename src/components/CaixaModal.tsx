import { useState, useEffect, FormEvent } from 'react';
import { X, LockOpen, Lock, AlertTriangle } from 'lucide-react';
import type { Caixa, FormaPagamento } from '../types/database';
import { abrirCaixa, fecharCaixa, getResumoCaixaAtual } from '../lib/api';
import { formatBRL, formatDateTime } from '../lib/format';

interface CaixaModalProps {
  caixaAberto: Caixa | null;
  qtdComandasAbertas?: number;
  onClose: () => void;
  onUpdated: () => void;
}

export function CaixaModal({
  caixaAberto,
  qtdComandasAbertas = 0,
  onClose,
  onUpdated,
}: CaixaModalProps) {
  const [valorInicial, setValorInicial] = useState('100.00');
  const [valorInformado, setValorInformado] = useState('');
  const [observacao, setObservacao] = useState('');
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [resumo, setResumo] = useState<{
    totalVendas: number;
    qtdVendas: number;
    porForma: Record<FormaPagamento, number>;
    sangrias: number;
    suprimentos: number;
    despesasDinheiro: number;
    despesasOutros: number;
  } | null>(null);

  useEffect(() => {
    if (caixaAberto) {
      getResumoCaixaAtual(caixaAberto.id).then((r) => {
        setResumo(r);
        const esperado =
          Number(caixaAberto.valor_inicial) +
          r.porForma.dinheiro +
          r.suprimentos -
          r.sangrias -
          r.despesasDinheiro;
        setValorInformado(esperado.toFixed(2));
      });
    }
  }, [caixaAberto]);

  async function handleAbrir(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      await abrirCaixa(parseFloat(valorInicial.replace(',', '.')) || 0);
      await onUpdated();
      onClose();
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: string }).message)
          : 'Erro inesperado ao abrir o caixa.';
      setErro(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleFechar(e: FormEvent) {
    e.preventDefault();
    if (!caixaAberto) return;
    setErro(null);
    setLoading(true);
    try {
      const informado = parseFloat(valorInformado.replace(',', '.')) || 0;
      await fecharCaixa(caixaAberto.id, informado, observacao);
      await onUpdated();
      onClose();
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: string }).message)
          : 'Erro inesperado ao fechar o caixa.';
      setErro(msg);
    } finally {
      setLoading(false);
    }
  }

  const dinheiroEsperado =
    caixaAberto && resumo
      ? Number(caixaAberto.valor_inicial) +
        resumo.porForma.dinheiro +
        resumo.suprimentos -
        resumo.sangrias -
        resumo.despesasDinheiro
      : 0;

  const diferenca =
    (parseFloat(valorInformado.replace(',', '.')) || 0) - dinheiroEsperado;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200">
          <div className="flex items-center gap-2 font-semibold text-stone-800">
            {caixaAberto ? (
              <>
                <Lock className="w-5 h-5 text-rose-600" />
                <span>Fechar Caixa</span>
              </>
            ) : (
              <>
                <LockOpen className="w-5 h-5 text-teal-600" />
                <span>Abrir Caixa do Dia</span>
              </>
            )}
          </div>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {!caixaAberto ? (
          <form onSubmit={handleAbrir} className="p-5 space-y-4">
            {erro && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3">
                <strong>Não foi possível abrir o caixa:</strong> {erro}
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1.5">
                Troco inicial na gaveta (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={valorInicial}
                onChange={(e) => setValorInicial(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-teal-500 outline-none text-lg font-semibold"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-teal-600 hover:bg-teal-700 text-white font-semibold py-2.5 rounded-xl transition cursor-pointer"
            >
              {loading ? 'Abrindo...' : 'Confirmar Abertura de Caixa'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleFechar} className="p-5 space-y-4">
            {erro && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3">
                <strong>Não foi possível fechar o caixa:</strong> {erro}
              </div>
            )}
            {qtdComandasAbertas > 0 && (
              <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-xl p-3 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Atenção: ainda {qtdComandasAbertas === 1 ? 'há 1 comanda aberta' : `há ${qtdComandasAbertas} comandas abertas`}. Feche as comandas antes de encerrar o dia para não perder esses valores no caixa.
                </span>
              </div>
            )}

            <div className="text-xs text-stone-500">
              Aberto em: <strong className="text-stone-700">{formatDateTime(caixaAberto.aberto_em)}</strong>
            </div>

            {resumo ? (
              <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-stone-600">Troco inicial:</span>
                  <span className="font-medium">{formatBRL(Number(caixaAberto.valor_inicial))}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600">Vendas em Dinheiro:</span>
                  <span className="font-medium text-emerald-700">+{formatBRL(resumo.porForma.dinheiro)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600">Suprimentos:</span>
                  <span className="font-medium text-emerald-700">+{formatBRL(resumo.suprimentos)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600">Sangrias:</span>
                  <span className="font-medium text-rose-600">-{formatBRL(resumo.sangrias)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600">Despesas em Dinheiro:</span>
                  <span className="font-medium text-rose-600">
                    -{formatBRL(resumo.despesasDinheiro)}
                  </span>
                </div>
                <div className="border-t border-stone-200 pt-1.5 flex justify-between font-bold text-stone-900">
                  <span>Esperado na gaveta:</span>
                  <span>{formatBRL(dinheiroEsperado)}</span>
                </div>
                <div className="border-t border-stone-200 pt-1.5 text-xs text-stone-500 flex justify-between">
                  <span>Pix: {formatBRL(resumo.porForma.pix)}</span>
                  <span>Déb: {formatBRL(resumo.porForma.debito)}</span>
                  <span>Créd: {formatBRL(resumo.porForma.credito)}</span>
                </div>
                {resumo.despesasOutros > 0 && (
                  <div className="text-xs text-stone-500 flex justify-between">
                    <span>Despesas no Pix/Cartão (fora da gaveta):</span>
                    <span className="font-medium text-rose-600">
                      -{formatBRL(resumo.despesasOutros)}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-sm text-stone-500">Calculando resumo...</div>
            )}

            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">
                Dinheiro contado na gaveta (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={valorInformado}
                onChange={(e) => setValorInformado(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 focus:ring-2 focus:ring-teal-500 outline-none font-semibold"
              />
              {resumo && Math.abs(diferenca) >= 0.01 && (
                <div
                  className={`mt-1.5 text-xs flex items-center gap-1 font-medium ${
                    diferenca < 0 ? 'text-rose-600' : 'text-amber-600'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>
                    Diferença de caixa: {diferenca > 0 ? '+' : ''}
                    {formatBRL(diferenca)}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">
                Observação (opcional)
              </label>
              <input
                type="text"
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                placeholder="Ex: Tudo certo no fechamento"
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 focus:ring-2 focus:ring-teal-500 outline-none text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-rose-600 hover:bg-rose-700 text-white font-semibold py-2.5 rounded-xl transition cursor-pointer"
            >
              {loading ? 'Fechando...' : 'Confirmar Fechamento'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
