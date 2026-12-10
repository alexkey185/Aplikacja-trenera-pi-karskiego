/**
 * Wersje dokumentów prawnych — jedno źródło prawdy.
 *
 * `lib/consents.ts` zapisuje je do `user_consents` i jest `server-only`, więc
 * komponent kliencki (formularz rejestracji) nie może zaimportować go bez
 * wywrócenia builda. Wersje żyją dlatego tutaj — w module bez zależności
 * serwerowych — a `consents.ts` je re-eksportuje.
 *
 * Podbicie wersji to nie kosmetyka: `user_consents.terms_version` jest dowodem,
 * na którą wersję dokumentu zgodził się użytkownik. Kolejność zmian:
 *
 *   1. zmieniasz treść `app/regulamin/page.tsx` albo `app/prywatnosc/page.tsx`,
 *   2. podbijasz wersję tutaj,
 *   3. w dokumencie zmieniasz datę i opisujesz zakres zmiany (pkt „Zmiany”),
 *   4. o zmianie informujesz z 14-dniowym wyprzedzeniem (regulamin §13) —
 *      nowa wersja obowiązuje od dnia wskazanego w dokumencie, nie od deployu.
 *
 * Wersja 1.1 (dokumenty obowiązują od 24 grudnia 2026): moduł opiekuna —
 * zaproszenia (e-mail albo numer telefonu), dostęp opiekuna do danych dziecka,
 * powiadomienia, retencja zaproszeń. Szczegóły w nagłówku każdego dokumentu.
 */
export const TERMS_VERSION = '1.1';
export const PRIVACY_VERSION = '1.1';
