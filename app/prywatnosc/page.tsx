import { BackButton } from '@/components/BackButton';

export const metadata = {
  title: 'Polityka prywatności - Talent',
  description:
    'Polityka prywatności aplikacji Talent - dane trenerów, opiekunów i zawodników oraz zaproszenia do drużyny',
};

export default function PolitykaPrywatnosci() {
  return (
    <main className="min-h-screen bg-surface-0 text-fg-soft py-12 px-6">
      <div className="max-w-3xl mx-auto">
        <BackButton />

        <h1 className="text-3xl md:text-4xl font-black text-fg mb-2">
          Polityka prywatności
        </h1>
        <p className="text-sm text-fg-muted mb-1">
          Wersja 1.1 · obowiązuje od 24 grudnia 2026
        </p>
        <p className="text-sm text-fg-muted mb-6">
          Poprzednia wersja (1.0) obowiązywała od 7 października 2026
        </p>

        <div className="mb-10 rounded-xl border border-line bg-overlay-1 p-4 text-xs leading-relaxed text-fg-soft">
          <p className="font-semibold text-fg mb-1">
            Co zmieniło się w wersji 1.1
          </p>
          <p>
            Opisujemy dane opiekunów i zaproszeń (adres e-mail, numer telefonu,
            skrót tokenu, daty), dostęp opiekuna do danych dziecka, cel
            „zaproszenia i powiadomienia”, retencję zaproszeń oraz pełną listę
            dostawców (Resend, Google, Sentry, usługi powiadomień push). Zmiany
            wchodzą w życie 24 grudnia 2026; o ich wejściu informujemy e-mailem
            i komunikatem w Aplikacji (pkt 10).
          </p>
        </div>

        <div className="space-y-8 text-sm leading-relaxed">

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              1. Postanowienia ogólne
            </h2>
            <p className="mb-3">
              Niniejsza Polityka prywatności opisuje zasady przetwarzania danych
              osobowych w aplikacji internetowej{' '}
              <strong className="text-fg">Talent</strong> (dalej:
              „Aplikacja”), dostępnej pod adresem{' '}
              <strong className="text-fg">https://www.talentapp.pl</strong>,
              służącej do zarządzania drużyną piłkarską - planowania treningów,
              meczów oraz prowadzenia ewidencji obecności zawodników, a także do
              korzystania z modułu Opiekuna (wgląd w plan i deklaracje obecności
              dziecka).
            </p>
            <p>Administratorem danych osobowych (dalej: „Administrator”) jest:</p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>
                <strong className="text-fg">Adam Pilny</strong>
              </li>
              <li>
                E-mail:{' '}
                <strong className="text-fg">kontakt@talentapp.pl</strong>
              </li>
            </ul>
            <p className="mt-3">
              Administrator prowadzi Aplikację i przetwarza dane kont Użytkowników
              (Trenerów i Opiekunów) oraz dane techniczne związane z jej
              działaniem.
            </p>
            <p className="mt-3">
              Ewidencję zawodników prowadzi Trener (lub klub, w imieniu którego
              działa) i to on decyduje o zakresie oraz celu przetwarzania danych
              dziecka. Jeżeli Trener lub klub przetwarza te dane we własnym
              imieniu, Administrator przetwarza je jako podmiot przetwarzający na
              podstawie umowy powierzenia (art. 28 RODO) - wzór umowy
              udostępniamy na żądanie.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              2. Jakie dane przetwarzamy
            </h2>
            <p className="mb-3">
              W Aplikacji przetwarzamy następujące kategorie danych:
            </p>

            <p className="font-semibold text-fg mt-4 mb-2">
              2.1. Dane konta (Trenera i Opiekuna):
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Adres e-mail</li>
              <li>Imię i nazwisko (opcjonalnie - podawane w profilu)</li>
              <li>
                Sposób logowania: hasło albo konto Google (wtedy zapisujemy
                identyfikator konta Google, bez dostępu do hasła)
              </li>
              <li>Data utworzenia konta i ostatniego logowania</li>
              <li>Zaszyfrowane hasło (nie mamy do niego dostępu)</li>
              <li>Rola w drużynie (Trener albo Opiekun) i przypisanie do drużyny</li>
              <li>
                Data i wersja zaakceptowanych dokumentów (Regulaminu i Polityki
                prywatności) oraz informacja o przeglądarce, z której dokonano
                akceptacji
              </li>
            </ul>

            <p className="font-semibold text-fg mt-4 mb-2">
              2.2. Dane Opiekuna związane z kartą zawodnika:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                Numer telefonu i/lub adres e-mail podany przez Kadrę przy
                wystawianiu Zaproszenia
              </li>
              <li>Imię i nazwisko (opcjonalnie - podawane w profilu)</li>
              <li>
                Powiązanie z zawodnikiem (którym dzieckiem opiekuje się dane
                konto) oraz data jego powstania
              </li>
              <li>Zgłoszone deklaracje obecności dziecka wraz z powodem</li>
            </ul>

            <p className="font-semibold text-fg mt-4 mb-2">
              2.3. Dane zawodników (wprowadzane przez Trenera):
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Imię i nazwisko zawodnika</li>
              <li>Rocznik (rok urodzenia)</li>
              <li>Pozycja na boisku (opcjonalnie)</li>
              <li>Numer na koszulce (opcjonalnie)</li>
              <li>Kontakt do rodzica/opiekuna - numer telefonu (opcjonalnie)</li>
              <li>Notatki trenera dotyczące zawodnika (opcjonalnie)</li>
              <li>Status obecności na treningach i meczach</li>
            </ul>

            <p className="font-semibold text-fg mt-4 mb-2">
              2.4. Dane Zaproszeń:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                Adres e-mail i/lub numer telefonu, na który wystawiono
                Zaproszenie
              </li>
              <li>
                Skrót kryptograficzny (SHA-256) jednorazowego tokenu - samego
                tokenu nie przechowujemy
              </li>
              <li>
                Kto wystawił Zaproszenie, dla którego zawodnika i kiedy
              </li>
              <li>Termin ważności, data przyjęcia albo cofnięcia</li>
            </ul>

            <p className="font-semibold text-fg mt-4 mb-2">
              2.5. Dane techniczne i powiadomienia:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Pliki cookies sesji (pkt 9)</li>
              <li>
                Subskrypcje powiadomień push: adres punktu końcowego i klucze
                szyfrujące przeglądarki, potrzebne do doręczenia powiadomienia
              </li>
              <li>
                Zdarzenia techniczne i błędy aplikacji - jeżeli monitoring
                błędów jest włączony (pkt 6)
              </li>
            </ul>

            <p className="mt-3">
              Nie zbieramy celowo danych wrażliwych (art. 9 RODO), danych
              biometrycznych ani medycznych. Pole „powód nieobecności” jest
              dowolne - prosimy nie wpisywać tam informacji o zdrowiu. Jeżeli
              taka informacja trafi do Aplikacji, przetwarzamy ją wyłącznie w
              celu organizacji zajęć i usuwamy na żądanie (pkt 8).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              3. Cel i podstawa prawna przetwarzania
            </h2>
            <p className="mb-3">Dane przetwarzamy w następujących celach:</p>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong className="text-fg">Świadczenie usługi</strong> -
                umożliwienie prowadzenia ewidencji drużyny, planowania
                treningów oraz korzystania z modułu Opiekuna (art. 6 ust. 1
                lit. b RODO - wykonanie umowy).
              </li>
              <li>
                <strong className="text-fg">
                  Zaproszenia i powiadomienia
                </strong>{' '}
                - wystawienie Zaproszenia i przekazanie Linku zaproszenia
                wybranym kanałem (e-mail, wiadomość, numer telefonu) oraz
                informowanie o wydarzeniach, zmianach i deklaracjach obecności
                (art. 6 ust. 1 lit. b i f RODO).
              </li>
              <li>
                <strong className="text-fg">
                  Prawnie uzasadniony interes
                </strong>{' '}
                - zapewnienie bezpieczeństwa i prawidłowego działania Aplikacji,
                obsługa reklamacji, dochodzenie i obrona roszczeń (art. 6 ust. 1
                lit. f RODO).
              </li>
              <li>
                <strong className="text-fg">Zgoda</strong> - rodzica lub
                opiekuna prawnego na przetwarzanie danych dziecka w Aplikacji,
                wyrażana przy przyjęciu Zaproszenia (art. 6 ust. 1 lit. a RODO).
              </li>
              <li>
                <strong className="text-fg">Obowiązki prawne</strong> -
                realizacja obowiązków wynikających z przepisów prawa, w tym
                podatkowych i rachunkowych (art. 6 ust. 1 lit. c RODO).
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              4. Dane osób niepełnoletnich
            </h2>
            <p className="mb-3">
              Aplikacja służy do prowadzenia ewidencji drużyn, w których skład
              wchodzą osoby niepełnoletnie. Dane te są wprowadzane przez Trenera,
              który zobowiązany jest do uzyskania zgody rodzica lub opiekuna
              prawnego na przetwarzanie danych dziecka w Aplikacji przed ich
              wprowadzeniem.
            </p>
            <p className="mb-3">
              Zgodę można wyrazić przez przyjęcie Zaproszenia. W tym momencie
              zapisujemy, że Opiekun zaakceptował Regulamin i Politykę
              prywatności w określonej wersji oraz datę połączenia jego konta z
              kartą zawodnika - to nasz dowód, że zgoda została wyrażona.
              Zakres zgody odpowiada danym wskazanym w pkt 2.2 i 2.3.
            </p>
            <p className="mb-3">
              Opiekun, którego konto jest połączone z kartą dziecka, widzi dane
              tego dziecka w zakresie opisanym w Regulaminie (pkt 6) - i tylko
              tego dziecka. Dane kontaktowe innych rodzin nie są mu udostępniane.
            </p>
            <p className="mb-3">
              Zgodę można w każdej chwili wycofać - kontaktując się z Trenerem
              albo Administratorem. Wycofanie zgody oznacza usunięcie danych
              dziecka z Aplikacji oraz odłączenie konta Opiekuna od karty
              zawodnika; nie wpływa na zgodność z prawem przetwarzania
              dokonanego wcześniej.
            </p>
            <p>
              Zgoda jest dobrowolna. Jej brak nie wyklucza udziału dziecka w
              treningach, jednak uniemożliwia prowadzenie ewidencji obecności w
              Aplikacji.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              5. Okres przechowywania danych
            </h2>
            <p className="mb-3">
              Dane przetwarzamy przez okres korzystania z Aplikacji, a po jego
              zakończeniu - przez okres niezbędny do realizacji celów
              statutowych klubu oraz przez okres wymagany przepisami prawa
              (w szczególności podatkowymi i rachunkowymi).
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong className="text-fg">Konto</strong> - do jego usunięcia
                na żądanie Użytkownika (Regulamin, pkt 12).
              </li>
              <li>
                <strong className="text-fg">Zaproszenia</strong> - Link jest
                ważny 7 dni. Zaproszenia nieprzyjęte (wygasłe lub cofnięte)
                usuwamy automatycznie nie później niż 30 dni po wygaśnięciu.
                Zaproszenia przyjęte przechowujemy do 12 miesięcy jako dowód
                dołączenia do drużyny i wyrażenia zgody.
              </li>
              <li>
                <strong className="text-fg">
                  Obecności i deklaracje obecności
                </strong>{' '}
                - przez okres korzystania z Aplikacji przez drużynę; usuwane
                razem z danymi zawodnika.
              </li>
              <li>
                <strong className="text-fg">Powiadomienia push</strong> - do
                wyrejestrowania urządzenia albo usunięcia konta.
              </li>
              <li>
                <strong className="text-fg">Kopie zapasowe</strong> - dane mogą
                pozostawać w kopiach zapasowych przez czas wynikający z cyklu
                ich tworzenia u dostawcy infrastruktury.
              </li>
            </ul>
            <p className="mt-3">
              Dane są usuwane na żądanie Trenera, Opiekuna albo osoby, której
              dane dotyczą (pkt 8).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              6. Odbiorcy danych
            </h2>
            <p className="mb-3">
              Dane osobowe mogą być przekazywane wyłącznie zaufanym podmiotom
              przetwarzającym, które świadczą usługi na rzecz Administratora w
              zakresie niezbędnym do działania Aplikacji:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong className="text-fg">Supabase Inc.</strong> - baza
                danych, uwierzytelnianie i pliki (przetwarzanie w chmurze)
              </li>
              <li>
                <strong className="text-fg">Vercel Inc.</strong> - hosting
                aplikacji i funkcji serwerowych (region Frankfurt)
              </li>
              <li>
                <strong className="text-fg">
                  Plus Five Five, Inc. (Resend)
                </strong>{' '}
                - wysyłka wiadomości e-mail z Zaproszeniami i powiadomieniami;
                w treści znajduje się imię i nazwisko zawodnika, nazwa drużyny
                oraz Link zaproszenia
              </li>
              <li>
                <strong className="text-fg">Google Ireland Ltd.</strong> -
                logowanie przez konto Google, jeżeli Użytkownik wybierze tę
                metodę
              </li>
              <li>
                <strong className="text-fg">
                  Functional Software, Inc. (Sentry)
                </strong>{' '}
                - monitorowanie błędów aplikacji, jeżeli funkcja jest włączona
                (dane techniczne o błędzie)
              </li>
              <li>
                <strong className="text-fg">
                  dostawcy powiadomień push (Apple, Google, Mozilla)
                </strong>{' '}
                - wyłącznie doręczenie powiadomienia na urządzenie Użytkownika
              </li>
            </ul>
            <p className="mt-3">
              Dane nie są udostępniane podmiotom trzecim w celach marketingowych
              ani sprzedawane. Jeżeli dostawca przetwarza dane poza EOG,
              przekazanie odbywa się na podstawie standardowych klauzul umownych
              (SCC) albo innego mechanizmu zgodnego z RODO. Lista dostawców może
              zmieniać się wraz z rozwojem Aplikacji - o istotnych zmianach
              informujemy w sposób opisany w pkt 10.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              7. Bezpieczeństwo danych
            </h2>
            <p className="mb-3">
              Stosujemy środki techniczne i organizacyjne zapewniające ochronę
              danych, w szczególności:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Szyfrowanie połączenia (HTTPS/TLS)</li>
              <li>Szyfrowanie bazy danych w spoczynku</li>
              <li>Zaszyfrowane hasła użytkowników (bcrypt)</li>
              <li>
                Mechanizm Row Level Security (RLS) - Trener widzi wyłącznie dane
                swojej drużyny, a Opiekun wyłącznie dane swoich dzieci
              </li>
              <li>
                Tokeny Zaproszeń zapisujemy wyłącznie jako skrót SHA-256, a na
                stronie Zaproszenia numer telefonu jest zamaskowany
              </li>
              <li>
                Ograniczanie liczby żądań (rate limiting) przy operacjach
                wrażliwych, w tym przy wystawianiu Zaproszeń
              </li>
              <li>Regularne kopie zapasowe</li>
              <li>Ograniczony dostęp do infrastruktury</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              8. Prawa osób, których dane dotyczą
            </h2>
            <p className="mb-3">
              Każdej osobie, której dane przetwarzamy, przysługują następujące
              prawa:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Prawo dostępu do danych</li>
              <li>Prawo do sprostowania (poprawiania) danych</li>
              <li>Prawo do usunięcia danych („prawo do bycia zapomnianym”)</li>
              <li>Prawo do ograniczenia przetwarzania</li>
              <li>Prawo do przenoszenia danych</li>
              <li>Prawo do wniesienia sprzeciwu wobec przetwarzania</li>
              <li>Prawo do wycofania zgody w dowolnym momencie</li>
              <li>
                Prawo do wniesienia skargi do Prezesa Urzędu Ochrony Danych
                Osobowych (ul. Stawki 2, 00-193 Warszawa)
              </li>
            </ul>
            <p className="mt-3">
              Aby skorzystać z powyższych praw, prosimy o kontakt z
              Administratorem pod adresem:{' '}
              <strong className="text-fg">kontakt@talentapp.pl</strong>
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              9. Pliki cookies
            </h2>
            <p className="mb-3">
              Aplikacja wykorzystuje pliki cookies wyłącznie w celach
              technicznych - do utrzymania sesji zalogowanego użytkownika.
              Nie stosujemy cookies marketingowych, reklamowych ani
              analitycznych.
            </p>
            <p>
              Użytkownik może samodzielnie zarządzać plikami cookies w
              ustawieniach przeglądarki. Wyłączenie cookies technicznych może
              uniemożliwić korzystanie z Aplikacji.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              10. Zmiany Polityki prywatności
            </h2>
            <p className="mb-3">
              10.1. Zastrzegamy sobie prawo do zmiany niniejszej Polityki. O
              istotnych zmianach użytkownicy zostaną poinformowani z co najmniej
              14-dniowym wyprzedzeniem - drogą e-mailową lub poprzez komunikat
              w Aplikacji.
            </p>
            <p>
              10.2. Wersja 1.1 została opublikowana 10 grudnia 2026 i obowiązuje
              od 24 grudnia 2026. Poprzednie wersje udostępniamy na żądanie pod
              adresem wskazanym w pkt 11.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              11. Kontakt
            </h2>
            <p>
              W sprawach dotyczących ochrony danych osobowych prosimy o kontakt
              z Administratorem pod adresem:{' '}
              <strong className="text-fg">kontakt@talentapp.pl</strong>
            </p>
          </section>

        </div>

        <div className="mt-12 pt-6 border-t border-surface-2 text-xs text-fg-faint">
          © 2026 Talent · Wszelkie prawa zastrzeżone
        </div>
      </div>
    </main>
  );
}