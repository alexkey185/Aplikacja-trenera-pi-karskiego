// ═══════════════════════════════════════════════════════════
// Generator kodu QR do stopki planu tygodnia
//
// Po co: arkusz A4 planu tygodnia (trener i rodzic) ma w stopce PRAWDZIWY kod
// QR prowadzący do panelu rodzica (`/rodzic/kalendarz`). Kod jest statycznym
// plikiem w `public/`, a nie generowanym w przeglądarce obrazkiem z CDN-a —
// dzięki temu działa na wydruku, w PDF-ie, offline i nie zależy od cudzej
// domeny (ani od `img-src` w CSP).
//
// Adres jest JEDEN i stały: `lib/plan-tygodnia.ts` → `LINK_PLANU_RODZICA`.
// Zmieniasz adres → zmieniasz go w OBU miejscach i przegenerowujesz plik.
//
// Użycie:
//   node scripts/qr-plan-tygodnia.mjs
//
// Skrypt nadpisuje `public/qr-rodzic-kalendarz.svg`. Biblioteka `qrcode`
// leci przez `npx` (nie jest zależnością aplikacji) — w runtime kod jest już
// tylko statycznym SVG.
// ═══════════════════════════════════════════════════════════

import { execFileSync } from 'node:child_process';

const URL_PLANU = 'https://www.talentapp.pl/rodzic/kalendarz';
const WYJSCIE = 'public/qr-rodzic-kalendarz.svg';

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
console.log(`Generuję ${WYJSCIE} dla ${URL_PLANU}…`);
execFileSync(
  npx,
  ['--yes', 'qrcode', '-t', 'svg', '-e', 'M', '-o', WYJSCIE, URL_PLANU],
  { stdio: 'inherit' },
);
console.log('Gotowe.');
