import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  type BeforeInstallPromptEvent,
  type OknoPromptu,
  utworzMagazynPromptu,
  ZDARZENIE_PROMPT_GOTOWY,
  ZDARZENIE_ZAINSTALOWANO,
} from './install-prompt';

/**
 * Regresja z Androida: Chrome wysyłał `beforeinstallprompt` przed hydratacją
 * Reacta, a zdarzenie jest jednorazowe — przycisk instalacji PWA nigdy się
 * nie pojawiał. Testy pilnują magazynu, który czyta zapis sprzed hydratacji
 * (`window.__deferredInstallPrompt`), reaguje na `talent:install-prompt-ready`
 * i zeruje referencję po `prompt()`. Na końcu strażnik źródła: skrypt
 * w `app/layout.tsx` i wspólny hook w obu ekranach.
 *
 * Środowisko testowe to Node (bez jsdom), więc magazyn dostaje własny obiekt
 * „okna” z rejestrem nasłuchów — bez globalnego DOM-u.
 */

type Sluchacz = (zdarzenie: Event) => void;

type OknoTestowe = OknoPromptu & {
  wyslij: (typ: string, zdarzenie?: Event) => void;
  nasluchy: (typ: string) => number;
};

function utworzOkno(startowy: BeforeInstallPromptEvent | null = null): OknoTestowe {
  const sluchacze = new Map<string, Set<Sluchacz>>();

  return {
    __deferredInstallPrompt: startowy,
    addEventListener(typ, sluchacz) {
      const zbior = sluchacze.get(typ) ?? new Set<Sluchacz>();
      zbior.add(sluchacz);
      sluchacze.set(typ, zbior);
    },
    wyslij(typ, zdarzenie) {
      for (const sluchacz of sluchacze.get(typ) ?? []) {
        sluchacz(zdarzenie ?? new Event(typ));
      }
    },
    nasluchy(typ) {
      return sluchacze.get(typ)?.size ?? 0;
    },
  };
}

function zdarzenieInstalacji(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const zdarzenie = new Event('beforeinstallprompt') as BeforeInstallPromptEvent;
  const prompt = vi.fn(async () => {});

  Object.defineProperty(zdarzenie, 'prompt', { value: prompt });
  Object.defineProperty(zdarzenie, 'userChoice', {
    value: Promise.resolve({ outcome }),
  });

  return { zdarzenie, prompt };
}

describe('magazyn instalacji PWA', () => {
  it('czyta zdarzenie zapisane przez skrypt przed hydratacją', () => {
    const { zdarzenie } = zdarzenieInstalacji();
    const okno = utworzOkno(zdarzenie);
    const magazyn = utworzMagazynPromptu(okno);

    magazyn.subskrybuj(() => {});

    expect(magazyn.getSnapshot().prompt).toBe(zdarzenie);
    // Nasłuchy podpinamy dopiero przy pierwszej subskrypcji — dokładnie raz.
    expect(okno.nasluchy('beforeinstallprompt')).toBe(1);
    expect(okno.nasluchy('appinstalled')).toBe(1);
  });

  it("reaguje na 'talent:install-prompt-ready' (zdarzenie z early scriptu)", () => {
    const okno = utworzOkno();
    const magazyn = utworzMagazynPromptu(okno);
    let zmian = 0;
    magazyn.subskrybuj(() => {
      zmian += 1;
    });

    const { zdarzenie } = zdarzenieInstalacji();
    okno.__deferredInstallPrompt = zdarzenie;
    okno.wyslij(ZDARZENIE_PROMPT_GOTOWY);

    expect(magazyn.getSnapshot().prompt).toBe(zdarzenie);
    expect(zmian).toBe(1);
  });

  it('przechwytuje spóźnione beforeinstallprompt i blokuje domyślne okienko', () => {
    const okno = utworzOkno();
    const magazyn = utworzMagazynPromptu(okno);
    magazyn.subskrybuj(() => {});

    const { zdarzenie } = zdarzenieInstalacji();
    const preventDefault = vi.spyOn(zdarzenie, 'preventDefault');
    okno.wyslij('beforeinstallprompt', zdarzenie);

    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(okno.__deferredInstallPrompt).toBe(zdarzenie);
    expect(magazyn.getSnapshot().prompt).toBe(zdarzenie);
  });

  it('akceptacja: prompt() raz, czyszczenie globalne i stan „zainstalowano”', async () => {
    const { zdarzenie, prompt } = zdarzenieInstalacji('accepted');
    const okno = utworzOkno(zdarzenie);
    const magazyn = utworzMagazynPromptu(okno);
    magazyn.subskrybuj(() => {});

    const wynik = await magazyn.zainstaluj();

    expect(prompt).toHaveBeenCalledTimes(1);
    expect(wynik).toBe('accepted');
    expect(okno.__deferredInstallPrompt).toBeNull();
    expect(magazyn.getSnapshot()).toEqual({ prompt: null, zainstalowano: true });
  });

  it('anulowanie: czyści zdarzenie, ale nie ogłasza instalacji', async () => {
    const { zdarzenie } = zdarzenieInstalacji('dismissed');
    const okno = utworzOkno(zdarzenie);
    const magazyn = utworzMagazynPromptu(okno);
    magazyn.subskrybuj(() => {});

    const wynik = await magazyn.zainstaluj();

    expect(wynik).toBe('dismissed');
    expect(okno.__deferredInstallPrompt).toBeNull();
    expect(magazyn.getSnapshot()).toEqual({ prompt: null, zainstalowano: false });
  });

  it('bez zdarzenia zainstaluj zwraca null i nic nie woła', async () => {
    const okno = utworzOkno();
    const magazyn = utworzMagazynPromptu(okno);
    magazyn.subskrybuj(() => {});

    expect(await magazyn.zainstaluj()).toBeNull();
    expect(magazyn.getSnapshot()).toEqual({ prompt: null, zainstalowano: false });
  });

  it('appinstalled i talent:app-installed kończą stan instalacji', () => {
    for (const typ of ['appinstalled', ZDARZENIE_ZAINSTALOWANO]) {
      const { zdarzenie } = zdarzenieInstalacji();
      const okno = utworzOkno(zdarzenie);
      const magazyn = utworzMagazynPromptu(okno);
      magazyn.subskrybuj(() => {});

      okno.wyslij(typ);

      expect(okno.__deferredInstallPrompt, typ).toBeNull();
      expect(magazyn.getSnapshot(), typ).toEqual({
        prompt: null,
        zainstalowano: true,
      });
    }
  });
});

const KORZEN = process.cwd();

function zrodlo(plik: string): string {
  return readFileSync(join(KORZEN, plik), 'utf8');
}

/** Stała ze skryptem inline z `app/layout.tsx` (bez komentarzy wokół). */
function skryptWLayoucie(nazwa: string): string {
  const layout = zrodlo('app/layout.tsx');
  const prefiks = `const ${nazwa} = \``;
  const start = layout.indexOf(prefiks);
  expect(start, `brak stałej ${nazwa} w app/layout.tsx`).toBeGreaterThan(-1);

  const od = start + prefiks.length;
  const koniec = layout.indexOf('`;', od);
  expect(koniec, `niezamknięta stała ${nazwa}`).toBeGreaterThan(od);

  return layout.slice(od, koniec);
}

describe('wczesny nasłuch w app/layout.tsx', () => {
  it('skrypt przed hydratacją zapisuje zdarzenie i emituje własne eventy', () => {
    const kod = skryptWLayoucie('SKRYPT_INSTALACJI');

    // Inicjalizacja globalnego schowka i przechwycenie zdarzenia.
    expect(kod).toContain('window.__deferredInstallPrompt=null');
    expect(kod).toContain("window.addEventListener('beforeinstallprompt'");
    expect(kod).toContain('e.preventDefault()');
    expect(kod).toContain('window.__deferredInstallPrompt=e');
    expect(kod).toContain("new Event('talent:install-prompt-ready')");

    // Instalacja czyści schowek i informuje Reacta.
    expect(kod).toContain("window.addEventListener('appinstalled'");
    expect(kod).toContain('window.__deferredInstallPrompt=null');
    expect(kod).toContain("new Event('talent:app-installed')");
  });

  it('skrypt instalacji renderuje się przed skryptem motywu i drzewem aplikacji', () => {
    const layout = zrodlo('app/layout.tsx');
    const instalacja = layout.indexOf('__html: SKRYPT_INSTALACJI');
    const motyw = layout.indexOf('__html: SKRYPT_MOTYWU');
    const provider = layout.indexOf('<ThemeProvider>');

    expect(instalacja).toBeGreaterThan(-1);
    expect(motyw).toBeGreaterThan(instalacja);
    expect(provider).toBeGreaterThan(motyw);
  });

  it('karta instalacji i /instalacja korzystają ze wspólnego hooka', () => {
    for (const plik of [
      'components/PWAInstallPrompt.tsx',
      'app/instalacja/InstalacjaAplikacji.tsx',
    ]) {
      const kod = zrodlo(plik);

      expect(kod, plik).toContain("from '@/lib/install-prompt'");
      expect(kod, plik).toContain('useInstallPrompt(');
      // Żadnego drugiego, własnego nasłuchu — to on przegrywał wyścig z Chrome.
      expect(kod, plik).not.toContain("addEventListener('beforeinstallprompt'");
    }
  });
});

