<a href="https://demo-nextjs-with-supabase.vercel.app/">
  <img alt="Next.js and Supabase Starter Kit - the fastest way to build apps with Next.js and Supabase" src="https://demo-nextjs-with-supabase.vercel.app/opengraph-image.png">
  <h1 align="center">Next.js and Supabase Starter Kit</h1>
</a>

<p align="center">
 The fastest way to build apps with Next.js and Supabase
</p>

<p align="center">
  <a href="#features"><strong>Features</strong></a> ·
  <a href="#demo"><strong>Demo</strong></a> ·
  <a href="#deploy-to-vercel"><strong>Deploy to Vercel</strong></a> ·
  <a href="#clone-and-run-locally"><strong>Clone and run locally</strong></a> ·
  <a href="#feedback-and-issues"><strong>Feedback and issues</strong></a>
  <a href="#more-supabase-examples"><strong>More Examples</strong></a>
</p>
<br/>

## Features

- Works across the entire [Next.js](https://nextjs.org) stack
  - App Router
  - Pages Router
  - Proxy
  - Client
  - Server
  - It just works!
- supabase-ssr. A package to configure Supabase Auth to use cookies
- Password-based authentication block installed via the [Supabase UI Library](https://supabase.com/ui/docs/nextjs/password-based-auth)
- Styling with [Tailwind CSS](https://tailwindcss.com)
- Components with [shadcn/ui](https://ui.shadcn.com/)
- Optional deployment with [Supabase Vercel Integration and Vercel deploy](#deploy-your-own)
  - Environment variables automatically assigned to Vercel project

## Demo

You can view a fully working demo at [demo-nextjs-with-supabase.vercel.app](https://demo-nextjs-with-supabase.vercel.app/).

## Deploy to Vercel

Vercel deployment will guide you through creating a Supabase account and project.

After installation of the Supabase integration, all relevant environment variables will be assigned to the project so the deployment is fully functioning.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fvercel%2Fnext.js%2Ftree%2Fcanary%2Fexamples%2Fwith-supabase&project-name=nextjs-with-supabase&repository-name=nextjs-with-supabase&demo-title=nextjs-with-supabase&demo-description=This+starter+configures+Supabase+Auth+to+use+cookies%2C+making+the+user%27s+session+available+throughout+the+entire+Next.js+app+-+Client+Components%2C+Server+Components%2C+Route+Handlers%2C+Server+Actions+and+Middleware.&demo-url=https%3A%2F%2Fdemo-nextjs-with-supabase.vercel.app%2F&external-id=https%3A%2F%2Fgithub.com%2Fvercel%2Fnext.js%2Ftree%2Fcanary%2Fexamples%2Fwith-supabase&demo-image=https%3A%2F%2Fdemo-nextjs-with-supabase.vercel.app%2Fopengraph-image.png)

The above will also clone the Starter kit to your GitHub, you can clone that locally and develop locally.

If you wish to just develop locally and not deploy to Vercel, [follow the steps below](#clone-and-run-locally).

## Clone and run locally

1. You'll first need a Supabase project which can be made [via the Supabase dashboard](https://database.new)

2. Create a Next.js app using the Supabase Starter template npx command

   ```bash
   npx create-next-app --example with-supabase with-supabase-app
   ```

   ```bash
   yarn create next-app --example with-supabase with-supabase-app
   ```

   ```bash
   pnpm create next-app --example with-supabase with-supabase-app
   ```

3. Use `cd` to change into the app's directory

   ```bash
   cd with-supabase-app
   ```

4. Rename `.env.example` to `.env.local` and update the following:

  ```env
  NEXT_PUBLIC_SUPABASE_URL=[INSERT SUPABASE PROJECT URL]
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=[INSERT SUPABASE PROJECT API PUBLISHABLE OR ANON KEY]
  ```
  > [!NOTE]
  > This example uses `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, which refers to Supabase's new **publishable** key format.
  > Both legacy **anon** keys and new **publishable** keys can be used with this variable name during the transition period. Supabase's dashboard may show `NEXT_PUBLIC_SUPABASE_ANON_KEY`; its value can be used in this example.
  > See the [full announcement](https://github.com/orgs/supabase/discussions/29260) for more information.

  Both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` can be found in [your Supabase project's API settings](https://supabase.com/dashboard/project/_?showConnect=true)

5. You can now run the Next.js local development server:

   ```bash
   npm run dev
   ```

   The starter kit should now be running on [localhost:3000](http://localhost:3000/).

6. This template comes with the default shadcn/ui style initialized. If you instead want other ui.shadcn styles, delete `components.json` and [re-install shadcn/ui](https://ui.shadcn.com/docs/installation/next)

> Check out [the docs for Local Development](https://supabase.com/docs/guides/getting-started/local-development) to also run Supabase locally.

## Feedback and issues

Please file feedback and issues over on the [Supabase GitHub org](https://github.com/supabase/supabase/issues/new/choose).

## More Supabase examples

- [Next.js Subscription Payments Starter](https://github.com/vercel/nextjs-subscription-payments)
- [Cookie-based Auth and the Next.js 13 App Router (free course)](https://youtube.com/playlist?list=PL5S4mPUpp4OtMhpnp93EFSo42iQ40XjbF)
- [Supabase Auth and the Next.js App Router](https://github.com/supabase/supabase/tree/master/examples/auth/nextjs)

<!-- redeploy trigger: 2026-10-17 09:58:00 -->

## Uprawnienia drużynowe i demo

- Właściciel drużyny ma rolę kierownika; kierownik może edytować ustawienia i skład trenerów. Trener może prowadzić kadrę, wydarzenia i obecności, ale nie może edytować ustawień ani zarządzać członkami.
- Zaproszenia są generowane jako jednorazowe linki ważne 7 dni. Skopiuj link z ustawień drużyny i wyślij go zapraszanej osobie własnym kanałem. Dołączenie wymaga zalogowania na zaproszony adres e-mail.
- Właściciel może zapraszać kierowników i trenerów; kierownicy mogą zapraszać tylko trenerów.
- Przed wdrożeniem zastosuj wszystkie oczekujące migracje z `supabase/migrations`, w tym `20261204205400_team_manager_invites.sql`.
- Demo tworzy osobne konto z fikcyjnymi danymi. Dodaj do środowiska serwerowego Vercel `SUPABASE_SERVICE_ROLE_KEY` oraz długi, losowy `CRON_SECRET`. `DEMO_ACCOUNT_EMAIL` może pozostać `demo@example.com` albo zostać ustawiony na dedykowany, nieużywany adres.
- Vercel uruchamia reset demo codziennie o 04:00 UTC. Pierwsze wejście na `/demo` utworzy konto i przykładową drużynę, jeśli jeszcze ich nie ma.

## Testowanie lokalne

Lokalny Supabase jest odizolowany od danych w `.env.local`. Wymaga Docker Desktop.

```powershell
npm run dev:local
```

Polecenie uruchamia Supabase Auth, bazę, API i Storage, aplikuje lokalny zestaw schematu oraz uruchamia Next.js z lokalnymi kluczami. Pierwszy start pobiera obrazy kontenerów i może potrwać kilka minut. Aplikacja będzie dostępna pod `http://localhost:3000`, Studio pod `http://127.0.0.1:54323`, a lokalna skrzynka testowa pod `http://127.0.0.1:54324`.

Rejestracja e-mail nie wymaga potwierdzenia w lokalnym Supabase. Google OAuth nie jest skonfigurowany lokalnie. Otwórz `/demo`, aby utworzyć fikcyjne konto i dane demonstracyjne. Aby wyczyścić lokalną bazę i zastosować migracje od początku, użyj `npm run db:local:reset`.

## Wydajność landingu

Landing (`public/talent-landing-v10-intro.html`) mierzymy na emulacji Slow 4G z 4x spowolnieniem CPU, bo tak wygląda pierwsze wejście z telefonu w słabym zasięgu.

```bash
npm run build
npm start            # w osobnym terminalu
npm run perf:landing # domyślnie http://localhost:3000/
```

Skrypt (`scripts/measure-landing-perf.mjs`) wypisuje FCP, LCP wraz ze wszystkimi kandydatami, CLS, tonaż transferu i moment dotarcia fontów. Przekroczenie budżetów (`LCP_BUDGET_MS` domyślnie 2500 ms, `CLS_BUDGET` domyślnie 0.1) kończy się kodem wyjścia 1, więc nadaje się na bramkę regresji. `CPU_RATE=1` wyłącza throttling CPU, a `RUNS` ustawia liczbę przebiegów.

Aktualny wynik referencyjny: FCP/LCP ≈ 0,6–0,8 s, CLS ≈ 0,02, 143 KB w 2 żądaniach (HTML + dwa pliki fontów).
