# Propozycja: 11 efektów „wow" dla strony KS Wielopole

Demo: `wielopole-wow-demo.html` (otwórz dwuklikiem — działa bez serwera i bez internetu).
Zrzuty: `test-results/wow-print-*.jpg` (hero 1440, boisko w trakcie/po, roczniki 1440, sukcesy 1440,
galeria 1440, mobile 390). Demo nie wykonuje **ani jednego** zapytania do sieci.

Wersja do wysłania/podpisu: **`docs/propozycja-efektow-wielopole.pdf`** (6 stron, A4).
Generuje ją `node scripts/wielopole-pdf.mjs` z drukowalnego źródła `docs/propozycja-efektow-wielopole.html`
— poprawki nanosimy w HTML-u i przegenerowujemy PDF, żeby wersje się nie rozjechały.

Założenia: zero bibliotek (żadnego GSAP/Lottie/jQuery), zero buildu — plik CSS + plik JS do wrzucenia
do motywu potomnego. Demo waży ~44 kB razem z HTML-em; w realnym wdrożeniu to ~10 kB CSS
i ~7 kB JS po odchudzeniu do użytych sekcji. Wszystko na `transform`/`opacity`/`clip-path`.

## 1. Jedenaście efektów (w kolejności na stronie)

| # | Efekt | Co dokładnie robi | Gdzie na stronie | Koszt |
| --- | --- | --- | --- | --- |
| 1 | **Intro z herbem** | ~1,2 s nakładka: herb wskakuje, nazwa klubu się dopisuje, potem overlay znika i „odsłania" hero | pierwsze wejście | ~15 linii CSS + 3 animacje |
| 2 | **Hero: kaskada + paralaksa + reflektor** | nagłówek wjeżdża słowo po słowie (kaskada 75 ms), tło (pas trawy, poświata, łuk) przesuwa się wolniej niż scroll, a za kursorem idzie miękki reflektor (złoto + czerwień). Reflektor tylko dla `pointer: fine` | `front-page.php`, góra strony | ~30 linii JS, `transform` na jednym kontenerze |
| 3 | **Pasek postępu z piłką** | 3 px linia u góry (czerwień → złoto) rośnie z postępem strony, po jej końcu toczy się piłka; jeden zapis `--p` na klatkę, czytają go pasek i piłka (`scaleX`, `left`, `rotate`) | cała strona | ~8 linii JS + 4 linie CSS |
| 4 | **Liczniki** | 10 / 5 / 3 / 1 doliczają się po wejściu w kadr, z easingiem i bez migotania cyfr | pasek pod hero | ~20 linii JS, `IntersectionObserver` |
| 5 | **Tekst kinowy** | akapit o idei klubu dzieli się na słowa i zapala w rytm przewijania; „chcą", „kolega", „drużyny" świecą złotem. Bez JS akapit jest zwykłym tekstem | sekcja „Nasza idea" | ~25 linii JS |
| 6 | **Boisko rysowane scrollem** | sekcja przypięta na 2,6 ekranu: linie kreślą się przez `stroke-dashoffset`, piłka toczy się po obrysie (`getPointAtLength()`); rysowanie kończy się na 86% sekcji, żeby gotowe boisko miało chwilę bezruchu | sekcja „Boisko / gdzie trenujemy" | ~60 linii JS, 1 SVG inline |
| 7 | **Roczniki: snap + tilt 3D** | poziomy pasek kart z `scroll-snap`, karta pod kursorem przechyla się w perspektywie; karty odsłaniają się razem z paskiem (są przycinane przez `overflow`) | „Roczniki 2011–2020" | ~20 linii JS + CPT `rocznik` |
| 8 | **Marquee reagujące na prędkość** | pasek wartości przewija się sam, ale przy szybkim scrollu przyspiesza (`playbackRate`) i przechyla się (`--sk`), po 150 ms bezruchu wraca do pionu | między rocznikami a osiągnięciami | ~10 linii JS |
| 9 | **Sukcesy: poziomy pin** | 5 kart przypiętych na 2,6 ekranu jedzie w bok od pionowego scrolla (`translate3d`), na telefonie i przy `reduced-motion` wraca zwykłe przesuwanie palcem | „Co zostaje z dziecka po sezonie" | ~25 linii JS, 2 reguły `sticky` |
| 10 | **Galeria: maska od dołu** | kafelki odsłaniają się przez `clip-path` (maska idzie w górę), pod kursorem przechodzi pas światła i delikatny zoom; zero własnego JS — ten sam obserwator co reszta odsłaniania | „Klub w obiektywie" | 0 linii JS, kilkanaście linii CSS |
| 11 | **Magnetyczne CTA** | w finale przyciski „ciągną" się do kursora (im bliżej, tym mocniej); na telefonie efekt nie istnieje, więc tapnięcie działa normalnie | sekcja zapisów | ~15 linii JS |

Dlaczego to pasuje do klubu: efekty opowiadają treść, którą klub ma (roczniki, boisko, nabór),
a nie „animację dla animacji". Kolorystyka to wyłącznie czerwień `#e21e22` i złoto `#efc62c`
na atramentowym tle — bez nowych barw w identyfikacji.

## 2. Co jest sprawdzone w demo

- brak błędów konsoli i `pageerror` (Chromium: 1440×900, 1280×800, 390×844, 360×740),
- brak poziomego przewijania na 390 i 360 px (pasek „spisu efektów", sekcja sukcesów i galeria nie rozpychają strony),
- odsłanianie treści działa też dla kart w poziomym pasku — obserwujemy pasek, nie pojedyncze karty
  (te są przycinane przez `overflow` rodzica i nigdy nie „przecinają" viewportu),
- pasek postępu: `--p` rośnie 0 → 0,566 przy 3864 z 6828 px → 1,0, piłka przejeżdża całą szerokość,
- tekst kinowy: 29 słów, 3 złote; w połowie sekcji zapalone 20, po przewinięciu do końca — 29,
- sukcesy: `sticky` trzyma panel na `top: 0` przez całe 1440 px sekcji, karty jadą o 626 px
  (2092 px treści w oknie 1440 px); przy 390 px sekcja ma 567 px i wraca do zwykłego scrolla,
- galeria: 4 kafelki dostają stan `.in`, `clip-path` kończy na `inset(0px)`,
- marquee: przy szybkim scrollu skos 3,36°, po 150 ms bezruchu wraca do 0°,
- `prefers-reduced-motion: reduce` wyłącza intro, reflektor, piłkę w pasku, tekst kinowy (od razu biały),
  przypinanie boiska i sukcesów oraz maskę galerii — wszystko jest od razu widoczne i statyczne,
- sticky-boisko nie wchodzi pod sticky-nav i nie nachodzi na nagłówek sekcji (15 px zapasu przy 1280×800).

Czego demo nie mierzy: realnego CLS na produkcji i czasu wejścia na telefonie — to warto sprawdzić
po wdrożeniu (PageSpeed). Wszystkie animacje idą jednak na `transform`/`opacity`, więc ryzyko jest małe.

## 3. Wdrożenie w WordPress (motyw potomny, bez Elementora)

Struktura:

```
wp-content/themes/ks_wielopole-child/
├── style.css                (nagłówek Template: ks_wielopole + drobne nadpisania)
├── functions.php            (enqueue + dane dla JS)
└── assets/
    ├── wow.css              (wszystkie sekcje z demo, ~10 kB)
    └── wow.js               (IIFE, bez zależności, ~7 kB)
```

`functions.php` — wersjonowanie z `filemtime`, żeby nie walczyć z cache:

```php
add_action( 'wp_enqueue_scripts', function () {
    $dir = get_stylesheet_directory();
    $uri = get_stylesheet_directory_uri();

    wp_enqueue_style( 'ksw-child', get_stylesheet_uri(), [], filemtime( $dir . '/style.css' ) );
    wp_enqueue_style( 'ksw-wow', "$uri/assets/wow.css", [ 'ksw-child' ], filemtime( $dir . '/assets/wow.css' ) );
    wp_enqueue_script( 'ksw-wow', "$uri/assets/wow.js", [], filemtime( $dir . '/assets/wow.js' ), true );

    wp_localize_script( 'ksw-wow', 'KSW', [
        'stats'    => [ [ 'value' => 10, 'label' => 'roczników' ], /* … */ ],
        'roczniki' => ksw_get_roczniki(),   // CPT „rocznik" → karty w pasku
    ] );
} );
```

Markup — sekcje z demo przenosimy 1:1 jako szablony:

| Demo | W WordPressie |
| --- | --- |
| `.hero` | `front-page.php` (lub wzorzec strony); H1 rozbijamy w PHP na `<span class="w">`, żeby zachować kaskadę |
| `.prog` | jeden `<div>` w `header.php`, poza `<main>` — pasek działa wtedy na każdej stronie |
| `.stats` | pętla po `KSW.stats` albo pola ACF w opcjach motywu |
| `.manifest` | akapit z edytora; złote wyrazy wskazuje JS (lista słów), żeby redakcja nie pisała HTML-a |
| `.pitch-sec` | statyczny SVG w szablonie — jeden `id`, żeby JS policzył długość ścieżki |
| `.rail` | `WP_Query` po CPT `rocznik` (pola: trenerzy, godzina, status naboru) → karty |
| `.pin-sec` | CPT `osiagniecie` lub repeater ACF (liczba + opis) → karty w `.pin-track` |
| `.gal` | galeria WordPressa / ACF; `clip-path` działa na dowolnym `img`, więc zdjęcia podmieniamy bez zmian w kodzie |
| `.final` | dwa CTA (zapis + telefon) przez `esc_url()` |

Zasady, które chronią przed regresem:

1. Klasę `js` dodaje sam `wow.js` na `<html>`. Bez niej wszystko jest widoczne — strona działa, gdy JS padnie.
2. `wow.js` w stopce (`true`), bez jQuery, bez `wp_add_inline_script`.
3. `body { overflow-x: hidden }` zamienić na `overflow-x: clip` — `hidden` potrafi zepsuć
   `position: sticky` (boisko, sukcesy).
4. `#intro` tylko na stronie głównej i tylko przy `!prefers-reduced-motion`; warto dopisać `sessionStorage`,
   żeby overlay nie wracał przy każdym wejściu.
5. Nie ruszać Smart Slidera 3 — demo żyje w sekcjach statycznych, slider zostaje tam, gdzie jest.
6. Pasek „spis efektów" (chipsy 1–11) to element demo — na produkcji do usunięcia.

## 4. Etapy (kolejność wdrożenia)

1. **Etap 1 — start** (największy zysk, najmniejsze ryzyko): intro, hero z reflektorem, pasek postępu
   i liczniki. Efekt widoczny od pierwszego ekranu, nie dotyka treści.
2. **Etap 2 — opowieść**: tekst kinowy + boisko rysowane scrollem (jeden SVG + sticky). Po wdrożeniu
   sprawdzić na iOS (Safari bywa kapryśny przy `100vh` → `100dvh`).
3. **Etap 3 — drużyny**: pasek roczników (snap + tilt) podpięty do CPT, marquee z reakcją na prędkość,
   magnetyczne CTA. Najwięcej pracy redakcyjnej, najmniej kodu.
4. **Etap 4 — domknięcie**: sekcja sukcesów przypięta na 2,6 ekranu + galeria z maską `clip-path`;
   oba gotowe do wyłączenia jednym `@media`.

Każdy etap jest samodzielny — można zatrzymać się po pierwszym i strona dalej wygląda spójnie.

## 5. Świadomie poza zakresem

- brak bibliotek animacyjnych i brak buildu (mniej do utrzymania, mniejszy koszt startu),
- brak paralaksy i reflektorów na telefonach (prąd i płynność) — tam zostaje samo odsłanianie treści,
- brak przechwytywania scrolla: przypięte sekcje (boisko, sukcesy) na wąskich ekranach wracają
  do naturalnego przewijania palcem,
- brak autoplay video i brak dźwięku,
- brak zmian w treści: demo używa danych, które klub ma na stronie (roczniki, godziny, telefon).

