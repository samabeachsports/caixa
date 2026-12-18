import { useState, FormEvent, useMemo } from 'react';
import {
  Award,
  AlertTriangle,
  BellRing,
  Plus,
  RefreshCw,
  Search,
  Phone,
  CheckCircle2,
  UserX,
  UserCheck,
} from 'lucide-react';
import type { Caixa, Clubinho, FormaPagamento } from '../types/database';
import {
  alternarStatusClubinho,
  cadastrarClubinho,
  renovarClubinho,
} from '../lib/api';
import {
  addDaysToDateStr,
  diasParaVencimento,
  FORMA_PAGAMENTO_LABEL,
  formatBRL,
  formatDateBR,
  getTodayDateStr,
  normalizarTexto,
} from '../lib/format';

interface ClubinhoTabProps {
  caixaAberto: Caixa | null;
  clubinhos: Clubinho[];
  onRefresh: () => Promise<void>;
  onAbrirCaixaClick: () => void;
}

export function ClubinhoTab({
  caixaAberto,
  clubinhos,
  onRefresh,
  onAbrirCaixaClick,
}: ClubinhoTabProps) {
  const [busca, setBusca] = useState('');
  const [mostrarForm, setMostrarForm] = useState(false);

  const [clienteNome, setClienteNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [valorPago, setValorPago] = useState('100.00');
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>('pix');
  const [dataInicio, setDataInicio] = useState(getTodayDateStr());
  const [observacao, setObservacao] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);

  const dataVencimentoPrevista = addDaysToDateStr(dataInicio || getTodayDateStr(), 30);

  const alertas = useMemo(() => {
    const ativos = clubinhos.filter((c) => c.ativo);
    const faltaUmDiaOuHoje: (Clubinho & { dias: number })[] = [];
    const ultimaSemana: (Clubinho & { dias: number })[] = [];
    const vencidos: (Clubinho & { dias: number })[] = [];

    for (const c of ativos) {
      const dias = diasParaVencimento(c.data_vencimento);
      if (dias < 0) {
        vencidos.push({ ...c, dias });
      } else if (dias <= 1) {
        faltaUmDiaOuHoje.push({ ...c, dias });
      } else if (dias <= 7) {
        ultimaSemana.push({ ...c, dias });
      }
    }

    return { faltaUmDiaOuHoje, ultimaSemana, vencidos };
  }, [clubinhos]);

  const clubinhosFiltrados = useMemo(() => {
    const termo = normalizarTexto(busca);
    return clubinhos.filter((c) => {
      if (!termo) return true;
      return (
        normalizarTexto(c.cliente_nome).includes(termo) ||
        (c.telefone && c.telefone.includes(busca.trim()))
      );
    });
  }, [clubinhos, busca]);

  function showToast(msg: string) {
    setMensagem(msg);
    setTimeout(() => setMensagem(null), 3500);
  }

  async function handleCadastrar(e: FormEvent) {
    e.preventDefault();
    if (!clienteNome.trim()) return;

    if (!caixaAberto) {
      const confirmar = window.confirm(
        'O caixa está fechado. Deseja abrir o caixa antes para contabilizar a entrada de R$ ' +
          valorPago +
          ' no fluxo de caixa de hoje?'
      );
      if (confirmar) {
        onAbrirCaixaClick();
        return;
      }
    }

    setSalvando(true);
    try {
      await cadastrarClubinho({
        caixaId: caixaAberto?.id || null,
        clienteNome,
        telefone,
        valorPago: parseFloat(valorPago.replace(',', '.')) || 100,
        formaPagamento,
        dataInicio,
        observacao,
      });
      setClienteNome('');
      setTelefone('');
      setObservacao('');
      setMostrarForm(false);
      await onRefresh();
      showToast('Clubinho cadastrado! Vencimento em 30 dias.');
    } finally {
      setSalvando(false);
    }
  }

  async function handleRenovar(c: Clubinho) {
    if (!caixaAberto) {
      const confirmar = window.confirm(
        'O caixa está fechado. Deseja abrir o caixa antes para lançar a renovação no fluxo de caixa?'
      );
      if (confirmar) {
        onAbrirCaixaClick();
        return;
      }
    }

    const ok = window.confirm(
      `Renovar o Clubinho de ${c.cliente_nome} por +30 dias (${formatBRL(c.valor_pago)})?`
    );
    if (!ok) return;

    setSalvando(true);
    try {
      await renovarClubinho({
        caixaId: caixaAberto?.id || null,
        clubinho: c,
        valorPago: c.valor_pago || 100,
        formaPagamento: c.forma_pagamento || 'pix',
      });
      await onRefresh();
      showToast(`Clubinho de ${c.cliente_nome} renovado por +30 dias!`);
    } finally {
      setSalvando(false);
    }
  }

  function renderStatusBadge(c: Clubinho) {
    if (!c.ativo) {
      return (
        <span className="text-xs px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-500 font-medium">
          Inativo
        </span>
      );
    }
    const dias = diasParaVencimento(c.data_vencimento);
    if (dias < 0) {
      return (
        <span className="text-xs px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold">
          Vencido há {Math.abs(dias)} {Math.abs(dias) === 1 ? 'dia' : 'dias'}
        </span>
      );
    }
    if (dias === 0) {
      return (
        <span className="text-xs px-2.5 py-0.5 rounded-full bg-rose-600 text-white font-bold">
          Vence HOJE!
        </span>
      );
    }
    if (dias === 1) {
      return (
        <span className="text-xs px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">
          Falta 1 dia!
        </span>
      );
    }
    if (dias <= 7) {
      return (
        <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
          Última semana ({dias} dias)
        </span>
      );
    }
    return (
      <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
        Em dia ({dias} dias)
      </span>
    );
  }

  return (
    <div className="space-y-5">
      {/* Alertas de 1 dia / hoje */}
      {alertas.faltaUmDiaOuHoje.length > 0 && (
        <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-rose-800 font-bold text-sm">
            <BellRing className="w-4 h-4 text-rose-600" />
            <span>
              Atenção Urgente: {alertas.faltaUmDiaOuHoje.length}{' '}
              {alertas.faltaUmDiaOuHoje.length === 1
                ? 'clubinho vence hoje ou amanhã!'
                : 'clubinhos vencem hoje ou amanhã!'}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {alertas.faltaUmDiaOuHoje.map((c) => (
              <div
                key={c.id}
                className="bg-white border border-rose-200 rounded-xl px-3 py-2 text-xs flex items-center gap-3"
              >
                <div>
                  <strong className="text-stone-900">{c.cliente_nome}</strong>
                  <span className="text-rose-700 font-bold ml-1.5">
                    • {c.dias === 0 ? 'Vence HOJE' : 'Falta 1 dia'}
                  </span>
                </div>
                <button
                  onClick={() => handleRenovar(c)}
                  className="bg-sama-navy text-sama-yellow px-2.5 py-1 rounded-lg font-bold hover:bg-sama-navy-light cursor-pointer"
                >
                  Renovar
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Alertas da última semana (2 a 7 dias) */}
      {alertas.ultimaSemana.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>Última semana do Clubinho ({alertas.ultimaSemana.length})</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {alertas.ultimaSemana.map((c) => (
              <span
                key={c.id}
                className="bg-white border border-amber-200 text-amber-900 text-xs px-3 py-1.5 rounded-xl font-medium"
              >
                <strong>{c.cliente_nome}</strong> — faltam {c.dias} dias (vence{' '}
                {formatDateBR(c.data_vencimento)})
              </span>
            ))}
          </div>
        </div>
      )}

      {mensagem && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl flex items-center gap-2 text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{mensagem}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-stone-800 flex items-center gap-2">
            <Award className="w-5 h-5 text-sama-royal" />
            Clubinho Sama (Mensal • 30 dias)
          </h2>
          <p className="text-xs text-stone-500">
            O vencimento conta 30 dias a partir da data de início e lança a entrada direto no caixa.
          </p>
        </div>

        <button
          onClick={() => setMostrarForm((v) => !v)}
          className="inline-flex items-center gap-1.5 bg-sama-navy hover:bg-sama-navy-light text-sama-yellow text-sm font-bold px-4 py-2 rounded-xl transition cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          Novo Clubinho
        </button>
      </div>

      {mostrarForm && (
        <form
          onSubmit={handleCadastrar}
          className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4 shadow-xs"
        >
          <h3 className="font-semibold text-stone-800">Cadastrar Assinante do Clubinho</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                Nome do Cliente *
              </label>
              <input
                type="text"
                required
                value={clienteNome}
                onChange={(e) => setClienteNome(e.target.value)}
                placeholder="Ex: João Silva"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:ring-2 focus:ring-sama-royal"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                WhatsApp / Telefone (opcional)
              </label>
              <input
                type="text"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="(14) 99999-9999"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:ring-2 focus:ring-sama-royal"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                Data de Início (já conta hoje)
              </label>
              <input
                type="date"
                required
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:ring-2 focus:ring-sama-royal"
              />
              <p className="text-[11px] text-sama-royal font-medium mt-1">
                Vence em: <strong>{formatDateBR(dataVencimentoPrevista)}</strong> (30 dias)
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                Valor Pago (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={valorPago}
                onChange={(e) => setValorPago(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold outline-none focus:ring-2 focus:ring-sama-royal"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                Forma de Pagamento
              </label>
              <select
                value={formaPagamento}
                onChange={(e) => setFormaPagamento(e.target.value as FormaPagamento)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white outline-none focus:ring-2 focus:ring-sama-royal"
              >
                <option value="pix">Pix</option>
                <option value="dinheiro">Dinheiro</option>
                <option value="debito">Cartão Débito</option>
                <option value="credito">Cartão Crédito</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                Observação (opcional)
              </label>
              <input
                type="text"
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                placeholder="Ex: Beach Tennis"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:ring-2 focus:ring-sama-royal"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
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
              className="px-4 py-2 rounded-xl bg-sama-navy hover:bg-sama-navy-light text-sama-yellow text-sm font-bold cursor-pointer"
            >
              {salvando ? 'Salvando...' : 'Confirmar Clubinho'}
            </button>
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
            placeholder="Buscar assinante por nome ou telefone..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-stone-200 focus:ring-2 focus:ring-sama-royal outline-none text-sm"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Início</th>
                <th className="px-4 py-3">Vencimento</th>
                <th className="px-4 py-3">Valor / Pgto</th>
                <th className="px-4 py-3">Situação</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {clubinhosFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-stone-400">
                    Nenhum assinante do Clubinho cadastrado ainda.
                  </td>
                </tr>
              ) : (
                clubinhosFiltrados.map((c) => (
                  <tr key={c.id} className="hover:bg-stone-50/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-stone-800">{c.cliente_nome}</p>
                      {c.telefone && (
                        <p className="text-xs text-stone-400 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3" />
                          {c.telefone}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-stone-600">{formatDateBR(c.data_inicio)}</td>
                    <td className="px-4 py-3 font-medium text-stone-800">
                      {formatDateBR(c.data_vencimento)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-sama-royal">
                        {formatBRL(c.valor_pago)}
                      </span>
                      <span className="text-xs text-stone-400 block">
                        {FORMA_PAGAMENTO_LABEL[c.forma_pagamento] || c.forma_pagamento}
                      </span>
                    </td>
                    <td className="px-4 py-3">{renderStatusBadge(c)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => handleRenovar(c)}
                          disabled={salvando}
                          className="inline-flex items-center gap-1 text-xs font-bold bg-sama-navy text-sama-yellow px-2.5 py-1.5 rounded-lg hover:bg-sama-navy-light cursor-pointer"
                          title="Renovar por +30 dias"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Renovar
                        </button>
                        <button
                          onClick={async () => {
                            await alternarStatusClubinho(c.id, !c.ativo);
                            await onRefresh();
                          }}
                          className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100 cursor-pointer"
                          title={c.ativo ? 'Desativar assinante' : 'Reativar assinante'}
                        >
                          {c.ativo ? (
                            <UserX className="w-4 h-4" />
                          ) : (
                            <UserCheck className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
