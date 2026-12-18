import { useState, useEffect, useCallback } from 'react';
import {
  ShoppingBag,
  Package,
  ArrowLeftRight,
  BarChart3,
  Award,
  ClipboardList,
  LogOut,
  LockOpen,
  Lock,
  AlertTriangle,
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import {
  getCaixaAberto,
  listarClubinhos,
  listarComandasAbertas,
  listarMovimentacoes,
  listarProdutos,
  type ComandaComItens,
} from './lib/api';
import type { Caixa, Clubinho, MovimentacaoCaixa, Produto } from './types/database';
import { LoginScreen } from './components/LoginScreen';
import { CaixaModal } from './components/CaixaModal';
import { NotificacoesBell } from './components/NotificacoesBell';
import { PdvTab } from './components/PdvTab';
import { ComandasTab } from './components/ComandasTab';
import { ClubinhoTab } from './components/ClubinhoTab';
import { ProdutosTab } from './components/ProdutosTab';
import { MovimentacoesTab } from './components/MovimentacoesTab';
import { RelatoriosTab } from './components/RelatoriosTab';

type Aba = 'pdv' | 'comandas' | 'clubinho' | 'produtos' | 'movimentacoes' | 'relatorios';

const ALLOWED_EMAIL = 'sama.beachsports@gmail.com';

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [aba, setAba] = useState<Aba>('pdv');
  const [caixaAberto, setCaixaAberto] = useState<Caixa | null>(null);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [clubinhos, setClubinhos] = useState<Clubinho[]>([]);
  const [comandas, setComandas] = useState<ComandaComItens[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<MovimentacaoCaixa[]>([]);
  const [mostrarCaixaModal, setMostrarCaixaModal] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthReady(true);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  const carregarDados = useCallback(async () => {
    if (!session) return;
    const [caixa, prods, movs, clubs] = await Promise.all([
      getCaixaAberto(),
      listarProdutos(false),
      listarMovimentacoes(),
      listarClubinhos().catch(() => []),
    ]);
    setCaixaAberto(caixa);
    setProdutos(prods);
    setMovimentacoes(movs);
    setClubinhos(clubs);

    if (caixa) {
      const coms = await listarComandasAbertas(caixa.id);
      setComandas(coms);
    } else {
      setComandas([]);
    }
  }, [session]);

  useEffect(() => {
    if (session) {
      carregarDados();
    }
  }, [session, carregarDados]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center text-stone-500 text-sm">
        Carregando Sama Beach Caixa...
      </div>
    );
  }

  if (!isSupabaseConfigured || !session) {
    return <LoginScreen />;
  }

  const userEmail = session.user.email?.toLowerCase() || '';
  if (userEmail !== ALLOWED_EMAIL) {
    return (
      <div className="min-h-screen bg-sama-navy flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-rose-600 mx-auto" />
          <h2 className="text-lg font-bold text-stone-900">Acesso não autorizado</h2>
          <p className="text-sm text-stone-600">
            A conta <strong>{session.user.email}</strong> não tem permissão para acessar o caixa do Sama Beach.
            Entre usando <strong>{ALLOWED_EMAIL}</strong>.
          </p>
          <button
            onClick={() => supabase.auth.signOut()}
            className="w-full bg-sama-navy hover:bg-sama-navy-light text-sama-yellow font-bold py-2.5 rounded-xl transition cursor-pointer"
          >
            Sair e trocar de conta
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-sama-sand/50 flex flex-col">
      {/* Header */}
      <header className="bg-sama-navy text-white border-b-4 border-sama-yellow sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/sama-logo.png"
              alt="Sama Beach"
              className="h-12 w-auto drop-shadow-xs"
            />
            <div>
              <h1 className="font-bold text-white leading-tight tracking-tight">Sama Beach</h1>
              <p className="text-[11px] text-sama-yellow font-medium">
                Fluxo de Caixa &amp; PDV • São Manuel
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <NotificacoesBell
              caixaAberto={caixaAberto}
              produtos={produtos}
              comandas={comandas}
              clubinhos={clubinhos}
              onNavigate={setAba}
              onAbrirFecharCaixa={() => setMostrarCaixaModal(true)}
            />

            <button
              onClick={() => setMostrarCaixaModal(true)}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border transition cursor-pointer ${
                caixaAberto
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30'
                  : 'bg-rose-500/20 border-rose-400/50 text-rose-200 hover:bg-rose-500/30'
              }`}
            >
              {caixaAberto ? (
                <>
                  <LockOpen className="w-3.5 h-3.5" />
                  Caixa Aberto (Fechar)
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  Caixa Fechado (Abrir)
                </>
              )}
            </button>

            <button
              onClick={() => supabase.auth.signOut()}
              className="p-2 text-sky-200 hover:text-white rounded-xl hover:bg-white/10 transition cursor-pointer"
              title="Sair"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navegação */}
        <nav className="max-w-7xl mx-auto px-4 flex gap-1 overflow-x-auto bg-sama-navy-light/60">
          {(
            [
              { id: 'pdv', label: 'Balcão & PDV', icon: ShoppingBag },
              {
                id: 'comandas',
                label: comandas.length > 0 ? `Comandas (${comandas.length})` : 'Comandas',
                icon: ClipboardList,
              },
              { id: 'clubinho', label: 'Clubinho', icon: Award },
              { id: 'produtos', label: 'Produtos & Estoque', icon: Package },
              { id: 'movimentacoes', label: 'Saídas & Despesas', icon: ArrowLeftRight },
              { id: 'relatorios', label: 'Relatórios', icon: BarChart3 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = aba === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setAba(item.id)}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-sama-yellow text-sama-yellow'
                    : 'border-transparent text-sky-100/80 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Conteúdo */}
      <main className="max-w-7xl w-full mx-auto px-4 py-5 flex-1">
        {aba === 'pdv' && (
          <PdvTab
            caixaAberto={caixaAberto}
            produtos={produtos}
            comandas={comandas}
            onRefresh={carregarDados}
            onAbrirCaixaClick={() => setMostrarCaixaModal(true)}
          />
        )}
        {aba === 'comandas' && (
          <ComandasTab
            caixaAberto={caixaAberto}
            produtos={produtos}
            onRefresh={carregarDados}
            onAbrirCaixaClick={() => setMostrarCaixaModal(true)}
          />
        )}
        {aba === 'clubinho' && (
          <ClubinhoTab
            caixaAberto={caixaAberto}
            clubinhos={clubinhos}
            onRefresh={carregarDados}
            onAbrirCaixaClick={() => setMostrarCaixaModal(true)}
          />
        )}
        {aba === 'produtos' && (
          <ProdutosTab produtos={produtos} onRefresh={carregarDados} />
        )}
        {aba === 'movimentacoes' && (
          <MovimentacoesTab
            caixaAberto={caixaAberto}
            movimentacoes={movimentacoes}
            onRefresh={carregarDados}
          />
        )}
        {aba === 'relatorios' && <RelatoriosTab onCaixaChanged={carregarDados} />}
      </main>

      {mostrarCaixaModal && (
        <CaixaModal
          caixaAberto={caixaAberto}
          qtdComandasAbertas={comandas.length}
          onClose={() => setMostrarCaixaModal(false)}
          onUpdated={carregarDados}
        />
      )}
    </div>
  );
}

export default App;
