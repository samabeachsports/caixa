import { useEffect } from 'react';
import type { FormaPagamento, FormaPagamentoVenda, PagamentoParcial } from '../types/database';
import { formatBRL } from '../lib/format';

interface PagamentoSelectorProps {
  total: number;
  forma: FormaPagamentoVenda;
  onFormaChange: (forma: FormaPagamentoVenda) => void;
  mistoPartes: [PagamentoParcial, PagamentoParcial];
  onMistoPartesChange: (partes: [PagamentoParcial, PagamentoParcial]) => void;
  compact?: boolean;
}

const FORMAS_SIMPLES: { id: FormaPagamento; label: string }[] = [
  { id: 'pix', label: 'Pix' },
  { id: 'dinheiro', label: 'Dinheiro' },
  { id: 'debito', label: 'Débito' },
  { id: 'credito', label: 'Crédito' },
];

export function PagamentoSelector({
  total,
  forma,
  onFormaChange,
  mistoPartes,
  onMistoPartesChange,
  compact = false,
}: PagamentoSelectorProps) {
  const [p1, p2] = mistoPartes;

  useEffect(() => {
    if (forma === 'misto') {
      const restante = Math.max(0, Number((total - p1.valor).toFixed(2)));
      if (Math.abs(p2.valor - restante) > 0.009) {
        onMistoPartesChange([p1, { ...p2, valor: restante }]);
      }
    }
  }, [total, forma]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleValor1Change(raw: string) {
    const val1 = Math.min(total, Math.max(0, parseFloat(raw.replace(',', '.')) || 0));
    const val2 = Math.max(0, Number((total - val1).toFixed(2)));
    onMistoPartesChange([
      { ...p1, valor: val1 },
      { ...p2, valor: val2 },
    ]);
  }

  return (
    <div className="space-y-2">
      <div className={compact ? 'grid grid-cols-5 gap-1' : 'grid grid-cols-2 gap-1.5'}>
        {FORMAS_SIMPLES.map((fp) => (
          <button
            key={fp.id}
            type="button"
            onClick={() => onFormaChange(fp.id)}
            className={`${
              compact ? 'py-1.5 rounded-lg text-[11px]' : 'py-2 rounded-xl text-xs'
            } font-semibold border transition cursor-pointer ${
              forma === fp.id
                ? 'bg-sama-navy border-sama-navy text-sama-yellow'
                : 'border-stone-200 text-stone-600 hover:bg-stone-50'
            }`}
          >
            {fp.label}
          </button>
        ))}

        <button
          type="button"
          onClick={() => {
            onFormaChange('misto');
            if (p1.valor === 0 && total > 0) {
              const metade = Number((total / 2).toFixed(2));
              const resto = Number((total - metade).toFixed(2));
              onMistoPartesChange([
                { ...p1, valor: metade },
                { ...p2, valor: resto },
              ]);
            }
          }}
          className={`${
            compact
              ? 'py-1.5 rounded-lg text-[11px]'
              : 'col-span-2 py-2 rounded-xl text-xs'
          } font-semibold border transition cursor-pointer ${
            forma === 'misto'
              ? 'bg-sama-navy border-sama-navy text-sama-yellow'
              : 'border-stone-200 text-stone-600 hover:bg-stone-50'
          }`}
        >
          {compact ? 'Misto' : 'Pagamento Misto (Dividir)'}
        </button>
      </div>

      {forma === 'misto' && (
        <div className="bg-stone-50 border border-stone-200 rounded-xl p-2.5 space-y-2 text-xs">
          <div className="grid grid-cols-2 gap-1.5 items-center">
            <select
              value={p1.forma_pagamento}
              onChange={(e) =>
                onMistoPartesChange([
                  { ...p1, forma_pagamento: e.target.value as FormaPagamento },
                  p2,
                ])
              }
              className="px-2 py-1.5 rounded-lg border border-stone-300 bg-white outline-none"
            >
              {FORMAS_SIMPLES.map((f) => (
                <option key={f.id} value={f.id}>
                  1ª: {f.label}
                </option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              min="0"
              max={total}
              value={p1.valor || ''}
              onChange={(e) => handleValor1Change(e.target.value)}
              placeholder="Valor (R$)"
              className="px-2 py-1.5 rounded-lg border border-stone-300 bg-white font-semibold outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-1.5 items-center">
            <select
              value={p2.forma_pagamento}
              onChange={(e) =>
                onMistoPartesChange([
                  p1,
                  { ...p2, forma_pagamento: e.target.value as FormaPagamento },
                ])
              }
              className="px-2 py-1.5 rounded-lg border border-stone-300 bg-white outline-none"
            >
              {FORMAS_SIMPLES.map((f) => (
                <option key={f.id} value={f.id}>
                  2ª: {f.label}
                </option>
              ))}
            </select>
            <div className="px-2 py-1.5 rounded-lg bg-white border border-stone-200 font-bold text-sama-royal text-right">
              {formatBRL(p2.valor)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
