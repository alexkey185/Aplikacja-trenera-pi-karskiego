/**
 * Wordmark `talent.` — znak marki rysowany jako SVG wprost w HTML.
 *
 * Dlaczego nie plik z `public/` (jak wcześniej):
 *
 *  - tło CSS albo `<img>` pobiera się osobnym żądaniem, więc na telefonie
 *    z zimnym cache napis „wskakiwał” dopiero po kilkuset ms — to był ten
 *    przeskok widać przy starcie aplikacji,
 *  - SVG w HTML maluje się razem z pierwszą klatką: bez migotania, bez
 *    czekania na sieć i bez zależności od cache (działa też offline).
 *
 * Dlaczego NIE `<text>` z Intera:
 *
 *  - wzór marki to gruby, ciasno zestawiony krój (Inter 900, tracking -0.03em),
 *    ale napis z fontu podmieniałby się w momencie wczytania `.woff2` — na
 *    zimnym starcie widać było najpierw krój zapasowy, a potem skok szerokości.
 *    Tutaj krzywe są **wypalone w `d`-path**, więc wygląd nie zależy ani od
 *    sieci, ani od fontów.
 *
 * Skąd te krzywe: `scripts/generate-wordmark.mjs` bierze zmienny Inter (ten
 * sam, którego używa `next/font` w `app/layout.tsx`), ustawia wagę 900
 * i tracking -0.03em, a wynik zapisuje **tutaj** oraz w
 * `public/wordmark-bold.svg` (plik brandingu do podglądu u grafika).
 * Nie edytuj bloku SCIEZKA-WORDMARKA ręcznie — nadpisz go generatorem.
 *
 * Kolory: litery z tokenu `--color-fg`, kropka z `--color-ok`. `fill` jest
 * podany wprost z tokenu (a nie `currentColor`), bo napis nie może dziedziczyć
 * koloru po kontenerze — przygaszony `color` rodzica „szarzył” logo na ciemnym
 * tle. Jedna definicja obsługuje oba motywy, bez pliku na motyw.
 */
/* >>> SCIEZKA-WORDMARKA — generowane przez scripts/generate-wordmark.mjs */
export const SCIEZKA_WORDMARKA = 'M100.1 79L100.1 108L27 108L27 79ZM41.1 52.5L81 52.5L81 154.3Q81 157.8 82.8 159.6Q84.6 161.3 88.6 161.3Q90.4 161.3 93.8 160.8Q97.2 160.4 98.3 160L103.1 188.5Q96.2 190.4 90.2 191Q84.1 191.7 78.7 191.7Q60.1 191.7 50.6 183.1Q41.1 174.6 41.1 158ZM142.3 191.8Q131.6 191.8 123.4 188.3Q115.2 184.7 110.7 177.6Q106.1 170.4 106.1 159.4Q106.1 150.3 109.2 143.8Q112.3 137.4 117.8 133.2Q123.4 129.1 130.8 126.9Q138.2 124.6 146.8 124Q156.2 123.4 161.8 122.4Q167.4 121.4 169.9 119.4Q172.5 117.5 172.5 114.3L172.5 113.9Q172.5 111 170.9 109Q169.4 107.1 166.6 106Q163.8 105 159.9 105Q156.2 105 153.1 106.1Q150 107.2 148 109.3Q145.9 111.5 145.2 114.9L109.3 111.3Q110.9 102 117 94.3Q123.2 86.7 134.1 82.1Q144.9 77.6 160.5 77.6Q172.4 77.6 181.9 80.3Q191.5 83.1 198.3 88.1Q205.1 93.1 208.8 99.7Q212.4 106.3 212.4 113.9L212.4 190L175 190L175 174.3L174.2 174.3Q170.9 180.6 166.2 184.4Q161.4 188.2 155.5 190Q149.5 191.8 142.3 191.8ZM155.2 166.6Q159.7 166.6 163.8 164.7Q167.8 162.8 170.3 159.3Q172.9 155.7 172.9 150.7L172.9 141.5Q171.3 142.1 169.5 142.7Q167.7 143.3 165.7 143.8Q163.6 144.3 161.5 144.7Q159.3 145.1 157 145.5Q152.3 146.2 149.4 147.8Q146.4 149.5 145 151.8Q143.7 154.1 143.7 157Q143.7 160.1 145.1 162.2Q146.6 164.4 149.2 165.5Q151.8 166.6 155.2 166.6ZM266.5 42L266.5 190L226.6 190L226.6 42ZM333.9 192Q316.1 192 303.2 185.2Q290.4 178.4 283.5 165.6Q276.7 152.8 276.7 134.8Q276.7 117.6 283.6 104.7Q290.5 91.9 303.1 84.7Q315.7 77.6 332.9 77.6Q345.5 77.6 355.7 81.5Q365.9 85.4 373.1 92.8Q380.4 100.2 384.2 110.7Q388.1 121.3 388.1 134.6L388.1 143.7L289 143.7L289 121.9L369.4 121.9L350.8 126.4Q350.8 119.7 348.8 115.1Q346.8 110.4 342.9 108Q339 105.6 333.3 105.6Q327.5 105.6 323.7 108Q319.8 110.4 317.8 115.1Q315.8 119.7 315.8 126.4L315.8 142.3Q315.8 149.7 318.1 154.5Q320.5 159.3 324.7 161.6Q329 164 334.7 164Q338.7 164 342.1 162.8Q345.4 161.7 347.8 159.6Q350.2 157.4 351.4 154.3L386.5 159.5Q383.7 169.4 376.7 176.7Q369.6 184 358.9 188Q348.1 192 333.9 192ZM437.8 127.6L437.8 190L397.9 190L397.9 79L435.4 79L436.1 107.4L435 107.4Q438.7 94.7 447.2 86.2Q455.7 77.6 471 77.6Q482.8 77.6 491.5 82.9Q500.2 88.3 505 97.7Q509.7 107.2 509.7 119.3L509.7 190L469.8 190L469.8 127.6Q469.8 119.4 465.6 114.7Q461.5 109.9 453.9 109.9Q449.1 109.9 445.4 112.1Q441.8 114.2 439.8 118.1Q437.8 122.1 437.8 127.6ZM588.9 79L588.9 108L515.8 108L515.8 79ZM529.9 52.5L569.8 52.5L569.8 154.3Q569.8 157.8 571.6 159.6Q573.4 161.3 577.3 161.3Q579.1 161.3 582.6 160.8Q586 160.4 587.1 160L591.8 188.5Q585 190.4 578.9 191Q572.9 191.7 567.5 191.7Q548.8 191.7 539.4 183.1Q529.9 174.6 529.9 158Z';
/** Wymiary viewBoxa logo — proporcje pilnuje strażnik w testach. */
export const VIEWBOX_WORDMARKA = '0 0 672.8 250';
/** Kropka marki: siedzi na linii bazowej, w kolorze `--color-ok`. */
export const KROPKA_WORDMARKA = { cx: 624.8, cy: 167, r: 23 };
/* <<< SCIEZKA-WORDMARKA */

export function WordmarkTalent({
  className = '',
  kompakt = false,
}: {
  className?: string;
  /** Mniejsza wersja do nagłówka karty logowania/rejestracji (≈112 px). */
  kompakt?: boolean;
}) {
  return (
    <svg
      viewBox={VIEWBOX_WORDMARKA}
      role="img"
      aria-label="Talent — aplikacja trenera"
      className={`h-auto ${kompakt ? 'w-28' : 'w-[min(70vw,260px)]'} ${className}`}
    >
      <path d={SCIEZKA_WORDMARKA} fill="var(--color-fg)" />
      <circle
        cx={KROPKA_WORDMARKA.cx}
        cy={KROPKA_WORDMARKA.cy}
        r={KROPKA_WORDMARKA.r}
        fill="var(--color-ok)"
      />
    </svg>
  );
}
