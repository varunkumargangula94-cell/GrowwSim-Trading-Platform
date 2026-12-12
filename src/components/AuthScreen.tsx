import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Lock,
  Mail,
  ShieldCheck,
  TrendingUp,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function AuthScreen() {
  const {
    isConfigured,
    error,
    clearError,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isConfigured) return;
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(name, email, password);
      }
    } catch {
      // Error state is handled in AuthContext
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    if (!isConfigured) return;
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch {
      // Error state is handled in AuthContext
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl grid md:grid-cols-2 gap-6 bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
        {/* Left: Brand & Platform Highlights */}
        <div className="p-8 md:p-10 bg-gradient-to-br from-emerald-950/70 via-slate-900 to-slate-950 flex flex-col justify-between border-b md:border-b-0 md:border-r border-slate-800">
          <div>
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/25">
                <TrendingUp className="w-6 h-6 text-slate-950" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-white">
                  GrowwSim
                </h1>
                <p className="text-xs text-emerald-400 font-medium">
                  Multi-Asset Trading & Analytics Suite
                </p>
              </div>
            </div>

            <h2 className="text-2xl font-bold text-white leading-snug mb-3">
              Simulate Markets. Test Strategies. Sync Across Devices.
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed mb-6">
              An integrated financial trading simulator featuring multi-asset
              charts, automated candlestick pattern recognition, custom strategy
              rules, and real-time analytics backed by Firebase.
            </p>

            <div className="space-y-3 text-sm">
              {[
                'Cloud-synced Watchlists, Holdings & Indicator Settings',
                'Live Multi-Asset Comparison (Stocks, Bonds & Crypto)',
                'Automated Candlestick Pattern Recognition & Signals',
                'Virtual ₹10,00,000 Portfolio Simulator & Strategy Engine',
              ].map((item) => (
                <div key={item} className="flex items-start gap-2.5 text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Firebase Auth & Firestore
            </span>
            <span className="flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-sky-400" />
              Educational Simulation Only
            </span>
          </div>
        </div>

        {/* Right: Auth Form */}
        <div className="p-8 md:p-10 flex flex-col justify-center">
          {!isConfigured && (
            <div className="mb-6 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs leading-relaxed">
              <p className="font-semibold text-amber-300 mb-1 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" />
                Firebase Configuration Needed (.env)
              </p>
              <p>
                Copy <code className="text-amber-100">.env.example</code> to{' '}
                <code className="text-amber-100">.env</code> and add your Firebase
                Web App credentials (<code className="text-amber-100">VITE_FIREBASE_*</code>)
                to enable live login and Firestore sync.
              </p>
            </div>
          )}

          <div className="flex gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                clearError();
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${
                mode === 'signin'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                clearError();
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${
                mode === 'signup'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Varunkumar Gangula"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!isConfigured || submitting}
              className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-semibold text-sm transition cursor-pointer"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'signin'
                ? 'Sign In to GrowwSim'
                : 'Create Free Account'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-slate-500">
            <div className="h-px flex-1 bg-slate-800" />
            <span>OR</span>
            <div className="h-px flex-1 bg-slate-800" />
          </div>

          <button
            type="button"
            disabled={!isConfigured || submitting}
            onClick={handleGoogle}
            className="w-full py-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 disabled:opacity-50 disabled:cursor-not-allowed text-slate-200 font-medium text-sm transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
              />
            </svg>
            Continue with Google
          </button>
        </div>
      </div>
    </div>
  );
}
