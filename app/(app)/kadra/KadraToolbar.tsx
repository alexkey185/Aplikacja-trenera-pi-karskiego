'use client';

import { useDeferredValue, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Search, ArrowUpDown, Users, Upload } from 'lucide-react';
import {
  DOMYSLNY_SORT_KADRY,
  ETYKIETY_SORT_KADRY,
  porownajAlpha,
  porownajFrekwencje,
  porownajRocznik,
  type KierunekSortowaniaKadry,
} from '@/lib/kadra-sortowanie';

/**
 * Kolejność chipów = kolejność, jakiej oczekuje trener: najpierw kto chodzi
 * najczęściej (frekwencja), potem rocznik, na końcu alfabetycznie. Sortowania
 * po numerze koszulki nie ma — numery są opcjonalne i mieszają listę bez
 * wartości dla planowania składu. Domyślnie aktywna jest Frekwencja — ten sam
 * klucz sortuje listę już na serwerze, więc hydracja nie zmienia kolejności.
 */
export function KadraToolbar() {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<KierunekSortowaniaKadry>(DOMYSLNY_SORT_KADRY);
  const deferredQ = useDeferredValue(q);
  const pasekSortowania = useRef<HTMLDivElement>(null);
  const [moznaPrzewinac, setMoznaPrzewinac] = useState(false);

  /**
   * Trzy chipy sortowania (Frekwencja / Rocznik / Alfabetycznie) mieszczą się
   * w jednym rzędzie na 360 px. `overflow-x-auto` zostaje bezpiecznikiem
   * (np. przy skrajnie dużym foncie), ale wtedy prawa krawędź dostaje
   * delikatny gradient — inaczej trener nie wie, że ostatni chip czeka za
   * krawędzią. Gradient znika po przewinięciu do końca.
   */
  useEffect(() => {
    const el = pasekSortowania.current;
    if (!el) return;

    const sprawdz = () => {
      const jestZapas = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      setMoznaPrzewinac(el.scrollWidth > el.clientWidth + 1 && jestZapas);
    };

    sprawdz();
    const obserwator = new ResizeObserver(sprawdz);
    obserwator.observe(el);
    el.addEventListener('scroll', sprawdz, { passive: true });
    window.addEventListener('resize', sprawdz);
    return () => {
      obserwator.disconnect();
      el.removeEventListener('scroll', sprawdz);
      window.removeEventListener('resize', sprawdz);
    };
  }, []);

  useEffect(() => {
    const list = document.getElementById('kadra-list');
    if (!list) return;

    const items = Array.from(
      list.querySelectorAll<HTMLLIElement>('li[data-search]'),
    );
    const needle = deferredQ.trim().toLowerCase();

    // 1) Filter
    let visibleCount = 0;
    for (const li of items) {
      const match = !needle || (li.dataset.search ?? '').includes(needle);
      li.hidden = !match;
      if (match) visibleCount += 1;
    }

    // 2) Sort — ten sam komparator co w renderze serwerowym (`lib/kadra-sortowanie`).
    const porownaj =
      sort === 'alpha' ? porownajAlpha : sort === 'rocznik' ? porownajRocznik : porownajFrekwencje;
    const dane = (li: HTMLLIElement) => ({
      imie: li.dataset.imie ?? '',
      nazwisko: li.dataset.nazwisko ?? '',
      rocznik: Number(li.dataset.rocznik ?? 0) || null,
      obecni: Number(li.dataset.obecni ?? 0),
      total: Number(li.dataset.total ?? 0),
    });
    items.sort((a, b) => porownaj(dane(a), dane(b)));
    for (const li of items) list.appendChild(li);

    // Renumber ordinals
    items.forEach((li, idx) => {
      const el = li.querySelector<HTMLElement>('[data-ordinal]');
      if (el) el.textContent = `${idx + 1}.`;
    });

    // Toggle empty-search message
    const emptyEl = document.getElementById('kadra-empty-search');
    if (emptyEl) {
      if (visibleCount === 0 && needle) {
        emptyEl.removeAttribute('hidden');
      } else {
        emptyEl.setAttribute('hidden', '');
      }
    }
  }, [deferredQ, sort]);

  return (
    <>
      <div className="flex min-w-0 gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-2.5 md:left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 md:w-4 md:h-4 text-fg-faint" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Szukaj..."
            autoComplete="off"
            inputMode="search"
            className="min-h-[44px] w-full bg-surface-1/70 border border-line rounded-lg md:rounded-2xl pl-8 md:pl-11 pr-3 md:pr-4 py-2 md:py-3 text-fg placeholder:text-fg-faint outline-none focus:border-green-400/50 transition-colors text-base md:text-sm md:min-h-0"
          />
        </div>
        <div className="flex flex-shrink-0 gap-2">
          {/* Na telefonie dodawanie zawodnika ma tylko FAB („+” w prawym dolnym
              rogu). Wcześniej ten sam formularz otwierały dwa przyciski
              jednocześnie, a ten zabierał ~130 px wyszukiwarce — placeholder
              „Szukaj zawodnika...” ucinał się do „Szukaj zawodn”. Od `md` w górę
              FAB jest ukryty, więc przycisk wraca do paska. */}
          <Link
            href="/zawodnicy/nowy"
            className="hidden md:inline-flex items-center gap-2 px-3 md:px-4 py-2 md:py-3 rounded-lg md:rounded-2xl bg-blue-500/10 hover:bg-blue-500/20 border border-blue-400/30 hover:border-blue-400/50 text-info-strong hover:text-info-soft text-xs md:text-sm font-semibold transition-colors"
            title="Dodaj zawodnika"
            aria-label="Dodaj zawodnika"
          >
            <Users className="w-3.5 h-3.5 md:w-4 md:h-4" />
            <span>Dodaj zawodnika</span>
          </Link>
          {/* Import jest akcją rzadszą niż dodanie zawodnika, więc dostaje
              neutralny wariant (obrys + token tekstu) — zielony to kolor
              głównej akcji aplikacji, nie miejsce na hierarchię odwrotną. */}
          <Link
            href="/zawodnicy/import"
            className="inline-flex min-h-[44px] min-w-[44px] touch-manipulation items-center justify-center gap-2 rounded-lg border border-line bg-overlay-1 px-2.5 text-xs font-semibold text-fg-soft transition-colors hover:border-line-strong hover:bg-overlay-2 hover:text-fg sm:px-3 md:min-h-0 md:min-w-0 md:rounded-2xl md:px-4 md:py-3 md:text-sm"
            title="Import zawodników"
            aria-label="Import zawodników z CSV"
          >
            <Upload className="w-3.5 h-3.5 md:w-4 md:h-4" />
            <span className="hidden sm:inline">Import</span>
          </Link>
        </div>
      </div>

      <div className="mt-3">
        <div className="flex items-center gap-2 mb-1.5">
          <ArrowUpDown className="w-3 h-3 text-fg-faint" />
          <span className="text-[10px] md:text-xs font-bold text-fg-muted uppercase tracking-widest">
            Sortuj
          </span>
        </div>
        <div className="relative">
          <div
            ref={pasekSortowania}
            className="flex gap-1 overflow-x-auto pb-1 -mx-3 px-3 sm:gap-1.5 md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden"
          >
            {(Object.keys(ETYKIETY_SORT_KADRY) as KierunekSortowaniaKadry[]).map((key) => {
              const active = sort === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSort(key)}
                  aria-pressed={active}
                  className={`flex min-h-[44px] flex-shrink-0 touch-manipulation items-center rounded-full border px-3 text-[11px] font-semibold transition-colors sm:px-3 md:min-h-0 md:px-4 md:py-2 md:text-xs ${
                    active
                      ? 'bg-green-500/15 border-green-400/50 text-ok'
                      : 'bg-overlay-1 border-line text-fg-soft hover:bg-overlay-2 hover:border-line-strong'
                  }`}
                >
                  {ETYKIETY_SORT_KADRY[key]}
                </button>
              );
            })}
          </div>
          {moznaPrzewinac && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-surface-0 via-surface-0/80 to-transparent md:hidden"
            />
          )}
        </div>
      </div>
    </>
  );
}