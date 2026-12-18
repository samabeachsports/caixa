import { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDateBR, getTodayDateStr } from '../lib/format';

interface DatePickerBRProps {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  required?: boolean;
}

const MESES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function parseIsoParts(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = (iso || getTodayDateStr()).split('-').map(Number);
  return {
    year: y || new Date().getFullYear(),
    month: (m || new Date().getMonth() + 1) - 1,
    day: d || new Date().getDate(),
  };
}

function toIsoDate(year: number, month: number, day: number): string {
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function DatePickerBR({ value, onChange, required }: DatePickerBRProps) {
  const [aberto, setAberto] = useState(false);
  const [textoInput, setTextoInput] = useState(formatDateBR(value));
  const initial = parseIsoParts(value);
  const [mesVisivel, setMesVisivel] = useState(initial.month);
  const [anoVisivel, setAnoVisivel] = useState(initial.year);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTextoInput(formatDateBR(value));
    const parts = parseIsoParts(value);
    setMesVisivel(parts.month);
    setAnoVisivel(parts.year);
  }, [value]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setAberto(false);
      }
    }
    if (aberto) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [aberto]);

  function handleInputChange(raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    let masked = digits;
    if (digits.length > 2) masked = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    if (digits.length > 4) masked = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    setTextoInput(masked);

    if (digits.length === 8) {
      const dd = Number(digits.slice(0, 2));
      const mm = Number(digits.slice(2, 4));
      const yyyy = Number(digits.slice(4, 8));
      const dt = new Date(yyyy, mm - 1, dd);
      if (
        dt.getFullYear() === yyyy &&
        dt.getMonth() === mm - 1 &&
        dt.getDate() === dd
      ) {
        onChange(toIsoDate(yyyy, mm - 1, dd));
      }
    }
  }

  function mudarMes(delta: number) {
    let novoMes = mesVisivel + delta;
    let novoAno = anoVisivel;
    if (novoMes < 0) {
      novoMes = 11;
      novoAno -= 1;
    } else if (novoMes > 11) {
      novoMes = 0;
      novoAno += 1;
    }
    setMesVisivel(novoMes);
    setAnoVisivel(novoAno);
  }

  const primeiroDiaSemana = new Date(anoVisivel, mesVisivel, 1).getDay();
  const diasNoMes = new Date(anoVisivel, mesVisivel + 1, 0).getDate();
  const hojeStr = getTodayDateStr();

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <input
          type="text"
          inputMode="numeric"
          required={required}
          value={textoInput}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => setAberto(true)}
          placeholder="DD/MM/AAAA"
          className="w-full pl-3 pr-10 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:ring-2 focus:ring-sama-royal"
        />
        <button
          type="button"
          onClick={() => setAberto((v) => !v)}
          className="absolute right-2.5 text-stone-400 hover:text-sama-royal cursor-pointer"
          title="Abrir calendário"
        >
          <Calendar className="w-4 h-4" />
        </button>
      </div>

      {aberto && (
        <div className="absolute left-0 top-full mt-1.5 w-72 bg-white rounded-2xl shadow-xl border border-stone-200 p-3 z-50">
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={() => mudarMes(-1)}
              className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-600 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-bold text-stone-800">
              {MESES_PT[mesVisivel]} {anoVisivel}
            </span>
            <button
              type="button"
              onClick={() => mudarMes(1)}
              className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-600 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-stone-400 mb-1">
            {DIAS_SEMANA.map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {Array.from({ length: primeiroDiaSemana }).map((_, idx) => (
              <div key={`empty-${idx}`} />
            ))}
            {Array.from({ length: diasNoMes }).map((_, idx) => {
              const dia = idx + 1;
              const iso = toIsoDate(anoVisivel, mesVisivel, dia);
              const selecionado = iso === value;
              const ehHoje = iso === hojeStr;
              return (
                <button
                  key={dia}
                  type="button"
                  onClick={() => {
                    onChange(iso);
                    setAberto(false);
                  }}
                  className={`h-8 rounded-lg font-medium transition cursor-pointer ${
                    selecionado
                      ? 'bg-sama-navy text-sama-yellow font-bold'
                      : ehHoje
                      ? 'bg-sky-50 text-sama-royal font-bold border border-sama-royal/30'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {dia}
                </button>
              );
            })}
          </div>

          <div className="mt-2 pt-2 border-t border-stone-100 flex justify-between items-center">
            <button
              type="button"
              onClick={() => {
                onChange(hojeStr);
                setAberto(false);
              }}
              className="text-xs font-bold text-sama-royal hover:underline cursor-pointer"
            >
              Hoje ({formatDateBR(hojeStr)})
            </button>
            <button
              type="button"
              onClick={() => setAberto(false)}
              className="text-xs text-stone-500 hover:text-stone-800 cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
