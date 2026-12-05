import { createClient } from '@/lib/supabase/server';
import { loginAsDemo } from './actions';

export default async function DemoPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ error }, supabase] = await Promise.all([
    searchParams,
    createClient(),
  ]);
  const { data: { user } } = await supabase.auth.getUser();
  const isDemoUser =
    user?.app_metadata?.is_demo === true ||
    user?.email?.toLowerCase() ===
      (process.env.DEMO_ACCOUNT_EMAIL ?? 'demo@example.com').toLowerCase();

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#020617] p-4 text-white">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900/90 p-6 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-green-500/15 text-xl font-black text-green-300">
          T
        </div>
        <h1 className="text-2xl font-bold">Interaktywne demo Talent</h1>
        <p className="mt-3 text-sm leading-relaxed text-white/60">
          Otworzysz wspólne konto demonstracyjne z fikcyjną drużyną i zawodnikami.
          Zmiany mogą być widoczne dla innych odwiedzających, a przykładowe dane
          są odtwarzane codziennie.
        </p>

        {user && !isDemoUser && (
          <label className="mt-5 flex items-start gap-3 rounded-xl border border-amber-400/20 bg-amber-500/5 p-3 text-left text-xs leading-relaxed text-amber-100/80">
            <input
              type="checkbox"
              name="confirmSwitch"
              form="demo-login"
              required
              className="mt-0.5 h-4 w-4 accent-green-500"
            />
            <span>
              Rozumiem, że przejście do demo przełączy bieżącą sesję. Później mogę
              zalogować się ponownie na swoje konto.
            </span>
          </label>
        )}

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-red-400/20 bg-red-500/10 p-3 text-left text-xs text-red-200">
            {error}
          </p>
        )}

        <form id="demo-login" action={loginAsDemo} className="mt-5">
          <button
            type="submit"
            className="w-full rounded-xl bg-green-500 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-green-400"
          >
            Otwórz demo
          </button>
        </form>
      </section>
    </main>
  );
}
