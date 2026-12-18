import { useState, FormEvent } from 'react';
import { Lock, Mail, AlertCircle, Database } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

export function LoginScreen() {
  const [email, setEmail] = useState('sama.beachsports@gmail.com');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) {
        setError('E-mail ou senha incorretos. Verifique o usuário cadastrado no Supabase Auth.');
      }
    } catch {
      setError('Erro ao conectar com o Supabase.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setError(null);
    setLoading(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (oauthError) {
        setError('Erro ao iniciar login com Google. Verifique se o provedor Google está ativo no Supabase.');
      }
    } catch {
      setError('Erro ao conectar com o Supabase.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-sama-navy via-[#063866] to-sama-royal flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-white/10 overflow-hidden">
        <div className="bg-sama-navy px-6 py-7 text-white text-center border-b-4 border-sama-yellow">
          <img
            src="/sama-logo.png"
            alt="Sama Beach Esportes de Areia"
            className="h-24 w-auto mx-auto mb-2 drop-shadow-md"
          />
          <p className="text-sama-yellow text-xs font-bold tracking-widest uppercase">
            Esporte • Diversão • Bem-Estar
          </p>
          <p className="text-sky-200 text-xs mt-1">Fluxo de Caixa &amp; PDV • São Manuel</p>
        </div>

        <div className="p-6">
          {!isSupabaseConfigured ? (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-amber-800">
                <Database className="w-4 h-4 shrink-0" />
                <span>Configuração do Supabase pendente</span>
              </div>
              <p>Para conectar ao banco do Sama Beach:</p>
              <ol className="list-decimal list-inside space-y-1 text-xs text-amber-800">
                <li>Execute o arquivo <code className="bg-amber-100 px-1 rounded">supabase/schema.sql</code> no SQL Editor do Supabase.</li>
                <li>Crie um usuário em <strong>Authentication → Users</strong> (ex: <code className="bg-amber-100 px-1 rounded">caixa@samabeach.com.br</code>).</li>
                <li>Copie <code className="bg-amber-100 px-1 rounded">.env.example</code> para <code className="bg-amber-100 px-1 rounded">.env</code> e preencha a URL e a chave do projeto.</li>
              </ol>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl p-3 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1.5">
                  E-mail do Balcão
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm"
                    placeholder="sama.beachsports@gmail.com"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1.5">
                  Senha
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-sama-navy hover:bg-sama-navy-light disabled:opacity-60 text-sama-yellow font-bold py-2.5 rounded-xl transition cursor-pointer shadow-sm"
              >
                {loading ? 'Entrando...' : 'Entrar no Caixa'}
              </button>

              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-stone-200" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-stone-400">ou</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full bg-white hover:bg-stone-50 border border-stone-300 text-stone-700 font-semibold py-2.5 rounded-xl transition cursor-pointer flex items-center justify-center gap-2.5 shadow-2xs"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>Entrar com Google</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
