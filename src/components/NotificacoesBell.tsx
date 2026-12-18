import { useState, useRef, useEffect, useMemo } from 'react';
import {
  Bell,
  AlertTriangle,
  BellRing,
  Clock,
  PackageX,
  Package,
  Award,
  CheckCircle2,
  X,
} from 'lucide-react';
import type { Caixa, Clubinho, Produto } from '../types/database';
import type { ComandaComItens } from '../lib/api';
import { diasParaVencimento, formatDateBR } from '../lib/format';

export type AbaDestino = 'pdv' | 'comandas' | 'clubinho' | 'produtos' | 'movimentacoes' | 'relatorios';

interface NotificacoesBellProps {
  caixaAberto: Caixa | null;
  produtos: Produto[];
  comandas: ComandaComItens[];
  clubinhos: Clubinho[];
  onNavigate: (aba: AbaDestino) => void;
  onAbrirFecharCaixa: () => void;
}

interface NotificacaoItem {
  id: string;
  nivel: 'urgente' | 'atencao';
  titulo: string;
  detalhe: string;
  categoria: 'caixa' | 'comanda' | 'clubinho' | 'estoque';
  acaoLabel: string;
  onClick: () => void;
}

export function NotificacoesBell({
  caixaAberto,
  produtos,
  comandas,
  clubinhos,
  onNavigate,
  onAbrirFecharCaixa,
}: NotificacoesBellProps) {
  const [aberto, setAberto] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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

  const notificacoes = useMemo<NotificacaoItem[]>(() => {
    const lista: NotificacaoItem[] = [];

    // 1. Caixa aberto de outro dia
    if (caixaAberto) {
      const abertoEm = new Date(caixaAberto.aberto_em);
      const hoje = new Date();
      if (abertoEm.toDateString() !== hoje.toDateString()) {
        lista.push({
          id: 'caixa-antigo',
          nivel: 'urgente',
          titulo: 'Caixa aberto de outro dia',
          detalhe: `Aberto em ${abertoEm.toLocaleDateString('pt-BR')}. Feche antes de continuar.`,
          categoria: 'caixa',
          acaoLabel: 'Fechar caixa',
          onClick: () => {
            setAberto(false);
            onAbrirFecharCaixa();
          },
        });
      }
    }

    // 2. Comandas abertas há mais de 3 horas
    const agoraMs = Date.now();
    for (const c of comandas) {
      const horas = (agoraMs - new Date(c.aberta_em).getTime()) / (1000 * 60 * 60);
      if (horas >= 3) {
        lista.push({
          id: `comanda-${c.id}`,
          nivel: 'atencao',
          titulo: `Comanda aberta há ${Math.floor(horas)}h`,
          detalhe: `${c.cliente_nome} — confira se já fechou a conta.`,
          categoria: 'comanda',
          acaoLabel: 'Ver comanda',
          onClick: () => {
            setAberto(false);
            onNavigate('comandas');
          },
        });
      }
    }

    // 3. Clubinho (1 dia/hoje, vencido, última semana)
    for (const cl of clubinhos) {
      if (!cl.ativo) continue;
      const dias = diasParaVencimento(cl.data_vencimento);
      if (dias < 0) {
        lista.push({
          id: `club-venc-${cl.id}`,
          nivel: 'urgente',
          titulo: `Clubinho vencido: ${cl.cliente_nome}`,
          detalhe: `Venceu em ${formatDateBR(cl.data_vencimento)} (há ${Math.abs(dias)}d).`,
          categoria: 'clubinho',
          acaoLabel: 'Renovar',
          onClick: () => {
            setAberto(false);
            onNavigate('clubinho');
          },
        });
      } else if (dias <= 1) {
        lista.push({
          id: `club-urg-${cl.id}`,
          nivel: 'urgente',
          titulo:
            dias === 0
              ? `Clubinho vence HOJE: ${cl.cliente_nome}`
              : `Falta 1 dia: ${cl.cliente_nome}`,
          detalhe: `Vencimento em ${formatDateBR(cl.data_vencimento)}.`,
          categoria: 'clubinho',
          acaoLabel: 'Ver Clubinho',
          onClick: () => {
            setAberto(false);
            onNavigate('clubinho');
          },
        });
      } else if (dias <= 7) {
        lista.push({
          id: `club-sem-${cl.id}`,
          nivel: 'atencao',
          titulo: `Última semana: ${cl.cliente_nome}`,
          detalhe: `Faltam ${dias} dias (vence ${formatDateBR(cl.data_vencimento)}).`,
          categoria: 'clubinho',
          acaoLabel: 'Ver Clubinho',
          onClick: () => {
            setAberto(false);
            onNavigate('clubinho');
          },
        });
      }
    }

    // 4. Estoque zerado e estoque baixo
    for (const p of produtos) {
      if (!p.ativo || !p.controlar_estoque) continue;
      if (p.estoque_atual <= 0) {
        lista.push({
          id: `est-zero-${p.id}`,
          nivel: 'urgente',
          titulo: `Estoque zerado: ${p.nome}`,
          detalhe: '0 unidades disponíveis no balcão.',
          categoria: 'estoque',
          acaoLabel: 'Repor',
          onClick: () => {
            setAberto(false);
            onNavigate('produtos');
          },
        });
      } else if (p.estoque_atual <= p.estoque_minimo) {
        lista.push({
          id: `est-baixo-${p.id}`,
          nivel: 'atencao',
          titulo: `Estoque baixo: ${p.nome}`,
          detalhe: `Restam ${p.estoque_atual} un (mínimo: ${p.estoque_minimo}).`,
          categoria: 'estoque',
          acaoLabel: 'Ver estoque',
          onClick: () => {
            setAberto(false);
            onNavigate('produtos');
          },
        });
      }
    }

    // Ordenar urgentes primeiro
    return lista.sort((a, b) => {
      if (a.nivel === b.nivel) return 0;
      return a.nivel === 'urgente' ? -1 : 1;
    });
  }, [caixaAberto, comandas, clubinhos, produtos, onNavigate, onAbrirFecharCaixa]);

  const temUrgente = notificacoes.some((n) => n.nivel === 'urgente');

  function renderIcon(n: NotificacaoItem) {
    if (n.categoria === 'comanda') return <Clock className="w-4 h-4 text-amber-600 shrink-0" />;
    if (n.categoria === 'clubinho')
      return n.nivel === 'urgente' ? (
        <BellRing className="w-4 h-4 text-rose-600 shrink-0" />
      ) : (
        <Award className="w-4 h-4 text-amber-600 shrink-0" />
      );
    if (n.categoria === 'estoque')
      return n.nivel === 'urgente' ? (
        <PackageX className="w-4 h-4 text-rose-600 shrink-0" />
      ) : (
        <Package className="w-4 h-4 text-amber-600 shrink-0" />
      );
    return <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />;
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        onClick={() => setAberto((v) => !v)}
        className={`relative p-2 rounded-xl transition cursor-pointer ${
          aberto
            ? 'bg-white/20 text-sama-yellow'
            : 'text-sky-100 hover:text-white hover:bg-white/10'
        }`}
        title="Notificações"
      >
        <Bell className="w-5 h-5" />
        {notificacoes.length > 0 && (
          <span
            className={`absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center shadow-xs ${
              temUrgente
                ? 'bg-rose-500 text-white'
                : 'bg-sama-yellow text-sama-navy'
            }`}
          >
            {notificacoes.length}
          </span>
        )}
      </button>

      {aberto && (
        <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-full sm:mt-2 w-[calc(100vw-24px)] sm:w-96 bg-white text-stone-800 rounded-2xl shadow-2xl border border-stone-200 overflow-hidden z-50">
          <div className="px-4 py-3 bg-sama-navy text-white flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Bell className="w-4 h-4 text-sama-yellow" />
              <span>Notificações ({notificacoes.length})</span>
            </div>
            <button
              onClick={() => setAberto(false)}
              className="text-sky-200 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-stone-100">
            {notificacoes.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                <p className="text-sm font-medium text-stone-700">Tudo em ordem por aqui!</p>
                <p className="text-xs text-stone-400">
                  Nenhum alerta de estoque, comanda ou clubinho no momento.
                </p>
              </div>
            ) : (
              notificacoes.map((n) => (
                <div
                  key={n.id}
                  className={`p-3.5 flex items-start gap-3 transition hover:bg-stone-50 ${
                    n.nivel === 'urgente' ? 'bg-rose-50/40' : ''
                  }`}
                >
                  <div className="mt-0.5">{renderIcon(n)}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-stone-900">{n.titulo}</p>
                    <p className="text-xs text-stone-500 mt-0.5">{n.detalhe}</p>
                  </div>
                  <button
                    onClick={n.onClick}
                    className="text-[11px] font-bold text-sama-royal hover:underline shrink-0 cursor-pointer"
                  >
                    {n.acaoLabel}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
