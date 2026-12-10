import { BackButton } from '@/components/BackButton';

export const metadata = {
  title: 'Regulamin - Talent',
  description:
    'Regulamin korzystania z aplikacji Talent - zarządzanie drużyną piłkarską, zaproszenia dla opiekunów i ewidencja obecności',
};

export default function Regulamin() {
  return (
    <main className="min-h-screen bg-surface-0 text-fg-soft py-12 px-6">
      <div className="max-w-3xl mx-auto">
        <BackButton />

        <h1 className="text-3xl md:text-4xl font-black text-fg mb-2">
          Regulamin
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
            Regulamin obejmuje opiekunów zawodników: zaproszenia do drużyny
            (wysyłane na adres e-mail albo numer telefonu), dostęp opiekuna do
            danych jego dziecka oraz powiadomienia. Zmiany wchodzą w życie
            24 grudnia 2026 - o ich wejściu informujemy e-mailem i komunikatem
            w Aplikacji (pkt 14). Korzystanie z Aplikacji po tej dacie oznacza
            akceptację nowej wersji.
          </p>
        </div>

        <div className="space-y-8 text-sm leading-relaxed">

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              1. Postanowienia ogólne
            </h2>
            <p className="mb-3">
              Niniejszy Regulamin określa zasady korzystania z aplikacji
              internetowej <strong className="text-fg">Talent</strong>{' '}
              (dalej: „Aplikacja”), dostępnej pod adresem{' '}
              <strong className="text-fg">https://www.talentapp.pl</strong>,
              służącej trenerom piłki nożnej do zarządzania drużyną, planowania
              treningów oraz prowadzenia ewidencji obecności, a także opiekunom
              zawodników - do wglądu w plan i zgłaszania obecności dziecka.
            </p>
            <p className="mb-3">
              Operatorem i właścicielem Aplikacji (dalej: „Operator”) jest:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong className="text-fg">Adam Pilny</strong>
              </li>
              <li>
                E-mail:{' '}
                <strong className="text-fg">kontakt@talentapp.pl</strong>
              </li>
            </ul>
            <p className="mt-3">
              Korzystanie z Aplikacji oznacza pełną akceptację postanowień
              niniejszego Regulaminu.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">2. Definicje</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong className="text-fg">Aplikacja</strong> - serwis
                internetowy „Talent” działający pod adresem wskazanym w pkt 1.
              </li>
              <li>
                <strong className="text-fg">Użytkownik</strong> - osoba
                fizyczna, która utworzyła konto w Aplikacji: Trener albo
                Opiekun.
              </li>
              <li>
                <strong className="text-fg">Trener</strong> - Użytkownik
                prowadzący drużynę w Aplikacji (rola „admin” albo „trener”),
                wprowadzający dane zawodników i wydarzeń.
              </li>
              <li>
                <strong className="text-fg">Opiekun</strong> - rodzic lub
                opiekun prawny zawodnika, którego konto zostało połączone z
                kartą tego zawodnika.
              </li>
              <li>
                <strong className="text-fg">Konto</strong> - indywidualny
                dostęp do Aplikacji chroniony adresem e-mail i hasłem albo
                kontem Google.
              </li>
              <li>
                <strong className="text-fg">Zawodnik</strong> - osoba
                niepełnoletnia wpisana przez Trenera do ewidencji drużyny.
              </li>
              <li>
                <strong className="text-fg">Drużyna</strong> - zbiór zawodników
                oraz kont Trenerów i Opiekunów połączonych z tą drużyną.
              </li>
              <li>
                <strong className="text-fg">Kadra</strong> - Trenerzy danej
                drużyny.
              </li>
              <li>
                <strong className="text-fg">Zaproszenie</strong> - wystawione
                przez Kadrę uprawnienie do połączenia konta z drużyną (a w
                przypadku Opiekuna - z kartą wskazanego zawodnika).
              </li>
              <li>
                <strong className="text-fg">Link zaproszenia</strong> - adres
                zawierający jednorazowy token Zaproszenia, przekazywany przez
                Kadrę wybranym kanałem (e-mail, wiadomość, numer telefonu).
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">3. Zakres usług</h2>
            <p className="mb-3">Aplikacja umożliwia w szczególności:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Tworzenie i prowadzenie listy zawodników drużyny</li>
              <li>Planowanie treningów, meczów, sparingów i turniejów</li>
              <li>Ustawianie wydarzeń cyklicznych (np. trening co tydzień)</li>
              <li>Ewidencję obecności zawodników na treningach</li>
              <li>Śledzenie statystyk frekwencji drużyny</li>
              <li>Eksport planu tygodnia do pliku PDF</li>
              <li>
                Zapraszanie Opiekunów do drużyny i łączenie ich kont z kartami
                zawodników
              </li>
              <li>
                Wgląd Opiekuna w plan drużyny oraz dane jego dziecka, w tym w
                deklaracje obecności
              </li>
              <li>
                Zgłaszanie przez Opiekuna obecności lub nieobecności dziecka na
                wydarzeniu wraz z powodem
              </li>
              <li>Powiadomienia o wydarzeniach i zmianach w drużynie</li>
            </ul>
            <p className="mt-3">
              Zakres funkcji widocznych dla danego Użytkownika wynika z jego roli
              w drużynie. Opiekun widzi wyłącznie dane zawodników, z którymi ma
              połączone konto, i nie widzi danych kontaktowych innych rodzin.
            </p>
            <p className="mt-3">
              Operator zastrzega sobie prawo do zmiany zakresu usług,
              rozszerzania funkcjonalności oraz czasowego wyłączenia Aplikacji
              w celu przeprowadzenia prac technicznych.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              4. Rejestracja i konto Użytkownika
            </h2>
            <p className="mb-3">
              4.1. Korzystanie z Aplikacji wymaga utworzenia konta. Konto
              zakłada się poprzez rejestrację z użyciem adresu e-mail i hasła,
              rejestrację z użyciem konta Google albo przyjęcie Zaproszenia -
              w tym drugim przypadku istniejące konto Użytkownika zostaje
              połączone z drużyną i kartą wskazanego zawodnika.
            </p>
            <p className="mb-3">4.2. Warunkiem utworzenia konta jest:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Ukończenie 18 lat przez Użytkownika</li>
              <li>
                Podanie prawdziwego adresu e-mail i - w przypadku Opiekuna -
                danych kontaktowych zgodnych ze stanem faktycznym
              </li>
              <li>Akceptacja Regulaminu i Polityki prywatności</li>
            </ul>
            <p className="mt-3 mb-3">4.3. Użytkownik zobowiązany jest do:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Nieudostępniania danych logowania osobom trzecim</li>
              <li>
                Niezwłocznego informowania Operatora o podejrzeniu
                nieautoryzowanego dostępu do konta
              </li>
              <li>Wprowadzania danych zgodnych z prawdą</li>
              <li>
                Przestrzegania przepisów RODO wobec danych osobowych zawodników
                - uzyskania zgody rodziców/opiekunów przed wprowadzeniem danych
                dziecka do Aplikacji
              </li>
              <li>
                Nieprzekazywania Linku zaproszenia osobom, które nie są jego
                adresatem
              </li>
            </ul>
            <p className="mt-3">
              4.4. Jedno konto może być połączone z wieloma drużynami i pełnić w
              nich różne role. Opiekun może być jednocześnie Trenerem innej
              drużyny.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              5. Zaproszenia do drużyny
            </h2>
            <p className="mb-3">
              5.1. Kadra może zaprosić Opiekuna do drużyny, wskazując zawodnika
              oraz adres e-mail i/lub numer telefonu Opiekuna. Zaproszenia do
              Kadry wymagają adresu e-mail i dotyczą konta Trenera.
            </p>
            <p className="mb-3">
              5.2. Zaproszenie ma postać Linku zaproszenia z jednorazowym
              tokenem. Link jest ważny 7 dni od wystawienia, może zostać w każdej
              chwili cofnięty przez Kadrę, a po przyjęciu nie może być użyty
              ponownie.
            </p>
            <p className="mb-3">
              5.3. Link zaproszenia jest uprawnieniem: osoba, która go użyje,
              może połączyć swoje konto z kartą wskazanego zawodnika. Kadra
              zobowiązana jest przekazywać Link wyłącznie właściwej osobie i
              zweryfikować dane kontaktowe przed jego wysłaniem. Operator nie
              weryfikuje, czy numer telefonu lub adres e-mail należą do osoby
              wskazanej przez Kadrę.
            </p>
            <p className="mb-3">
              5.4. Jeżeli Zaproszenie zawiera adres e-mail, przyjęcie wymaga
              zalogowania na ten adres. Jeżeli zawiera wyłącznie numer telefonu,
              uprawnieniem jest sam token - tak jak w linku jednorazowym.
            </p>
            <p className="mb-3">
              5.5. Strona Zaproszenia pokazuje wyłącznie zamaskowany numer
              telefonu (np. „+48 600 ••• •20”) albo adres e-mail, aby adresat
              rozpoznał Zaproszenie. Pełne dane kontaktowe nie są publicznie
              dostępne.
            </p>
            <p className="mb-3">
              5.6. Jeżeli Link zaproszenia trafił w niepowołane ręce, Kadra
              powinna niezwłocznie cofnąć Zaproszenie, a Użytkownik -
              poinformować Operatora. Cofnięcie powoduje, że Link przestaje
              działać.
            </p>
            <p>
              5.7. Dane związane z Zaproszeniem (dane kontaktowe, token w postaci
              skrótu, daty) przetwarzamy zgodnie z Polityką prywatności, w tym
              przez okres wskazany w jej pkt 5.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              6. Dostęp Opiekuna do danych zawodnika
            </h2>
            <p className="mb-3">
              6.1. Po przyjęciu Zaproszenia Opiekun widzi w Aplikacji kartę
              swojego dziecka, plan drużyny, historię obecności oraz złożone
              deklaracje obecności - wyłącznie w zakresie funkcji udostępnionych
              dla roli Opiekuna i wyłącznie dla zawodników, z którymi ma
              połączone konto.
            </p>
            <p className="mb-3">
              6.2. Opiekun może zgłosić obecność lub nieobecność dziecka na
              wydarzeniu wraz z powodem. Kadra może te deklaracje zmienić.
            </p>
            <p className="mb-3">
              6.3. Opiekun może w każdej chwili zażądać odłączenia swojego konta
              od karty zawodnika - kontaktując się z Kadrą albo Operatorem.
              Odłączenie nie usuwa konta i nie wpływa na dane innych zawodników.
            </p>
            <p className="mb-3">
              6.4. Za podstawę prawną przetwarzania danych dziecka odpowiada
              Kadra wprowadzająca dane do Aplikacji. Operator udostępnia funkcję
              Zaproszenia jako narzędzie techniczne; przyjęcie Zaproszenia przez
              Opiekuna jest potwierdzeniem, że jest on rodzicem lub opiekunem
              prawnym zawodnika i akceptuje przetwarzanie danych dziecka w
              zakresie opisanym w Polityce prywatności.
            </p>
            <p>
              6.5. Jeżeli z kartą zawodnika połączonych jest kilka kont
              Opiekunów, każde z nich widzi te same dane dziecka w zakresie
              opisanym w pkt 6.1.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              7. Obowiązki Użytkownika
            </h2>
            <p className="mb-3">Zabronione jest:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                Wykorzystywanie Aplikacji do celów niezgodnych z prawem lub
                niniejszym Regulaminem
              </li>
              <li>
                Wprowadzanie danych osób trzecich bez zgody tych osób lub ich
                opiekunów prawnych
              </li>
              <li>
                Podejmowanie prób uzyskania nieautoryzowanego dostępu do danych
                innych Użytkowników
              </li>
              <li>
                Udostępnianie konta wielu osobom jednocześnie lub jego
                odsprzedaż
              </li>
              <li>
                Kopiowanie, modyfikowanie i rozpowszechnianie treści Aplikacji
                bez zgody Operatora
              </li>
              <li>
                Prowadzenie działań zakłócających pracę Aplikacji (ataki DDoS,
                scraping, inżynieria odwrotna)
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              9. Odpowiedzialność
            </h2>
            <p className="mb-3">9.1. Operator nie ponosi odpowiedzialności za:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                Dane wprowadzone przez Użytkownika i skutki ich wykorzystania
              </li>
              <li>
                Sposób wykorzystania danych zawodników przez Użytkownika (w tym
                brak wymaganych zgód rodziców)
              </li>
              <li>
                Przerwy w działaniu Aplikacji wynikające z awarii dostawców
                infrastruktury, siły wyższej lub działań osób trzecich
              </li>
              <li>
                Utratę danych wynikającą z działań Użytkownika (np. usunięcie
                zawodnika lub treningu)
              </li>
              <li>Skutki nieprawidłowego korzystania z Aplikacji</li>
            </ul>
            <p className="mt-3 mb-3">
              9.2. Użytkownik ponosi pełną odpowiedzialność za:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                Zgodność z przepisami RODO wobec danych osobowych zawodników
              </li>
              <li>Uzyskanie zgody rodziców/opiekunów na przetwarzanie danych</li>
              <li>
                Treść danych wprowadzonych do Aplikacji oraz skutki ich
                wykorzystania
              </li>
              <li>
                Bezpieczeństwo swojego konta (w tym hasła i danych dostępowych)
              </li>
            </ul>
            <p className="mt-3">
              9.3. Operator nie odpowiada za skutki przekazania Linku
              zaproszenia osobie nieuprawnionej ani za przyjęcie Zaproszenia
              przez osobę inną niż adresat, jeżeli Kadra wskazała błędne dane
              kontaktowe. W takim przypadku Kadra powinna niezwłocznie cofnąć
              Zaproszenie i poinformować Operatora.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              10. Dostępność usługi
            </h2>
            <p>
              Operator dokłada starań, aby Aplikacja działała nieprzerwanie i
              bezawaryjnie. Zastrzega jednak prawo do czasowego wyłączenia
              Aplikacji w celu przeprowadzenia prac technicznych, aktualizacji
              lub modernizacji. O planowanych przerwach Operator będzie
              informować z odpowiednim wyprzedzeniem - drogą e-mailową lub
              komunikatem w Aplikacji.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              11. Własność intelektualna
            </h2>
            <p>
              Wszystkie elementy Aplikacji - w tym kod źródłowy, wygląd
              graficzny, logo, nazwy, treści oraz układ interfejsu - są
              chronione prawem autorskim i stanowią własność Operatora.
              Kopiowanie, modyfikowanie, rozpowszechnianie, dekompilacja i
              wykorzystywanie komercyjne bez pisemnej zgody Operatora jest
              zabronione.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              12. Rozwiązanie umowy i usunięcie konta
            </h2>
            <p className="mb-3">
              12.1. Użytkownik może w każdej chwili zrezygnować z korzystania z
              Aplikacji. W tym celu powinien skontaktować się z Operatorem w
              celu usunięcia konta i wszystkich danych z nim związanych.
            </p>
            <p className="mb-3">
              12.2. Operator zastrzega sobie prawo do zablokowania lub usunięcia
              konta w przypadku:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Naruszenia postanowień niniejszego Regulaminu</li>
              <li>Podejrzenia działań niezgodnych z prawem</li>
              <li>Długotrwałego braku aktywności (powyżej 24 miesięcy)</li>
            </ul>
            <p className="mt-3 mb-3">
              12.3. Usunięcie konta wiąże się z trwałym usunięciem wszystkich
              danych Użytkownika i jego drużyny z Aplikacji.
            </p>
            <p>
              12.4. Opiekun może zrezygnować z dostępu do karty zawodnika bez
              usuwania konta - przez odłączenie opisane w pkt 6.3. Usunięcie
              konta Opiekuna nie usuwa danych zawodnika, chyba że z żądaniem
              usunięcia danych dziecka wystąpi jego przedstawiciel ustawowy.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">13. Opłaty</h2>
            <p>
              Korzystanie z Aplikacji jest obecnie bezpłatne. Operator
              zastrzega sobie prawo do wprowadzenia odpłatności za wybrane
              funkcje w przyszłości. O zmianach Użytkownicy zostaną
              poinformowani z co najmniej 30-dniowym wyprzedzeniem. Korzystanie
              z Aplikacji po wprowadzeniu opłat będzie równoznaczne z akceptacją
              nowych warunków lub możliwością rezygnacji z usługi.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              14. Zmiany Regulaminu
            </h2>
            <p className="mb-3">
              14.1. Operator zastrzega sobie prawo do zmiany Regulaminu. O
              istotnych zmianach Użytkownicy zostaną poinformowani z co najmniej
              14-dniowym wyprzedzeniem - drogą e-mailową lub poprzez komunikat
              w Aplikacji. Dalsze korzystanie z Aplikacji po wejściu zmian w
              życie oznacza akceptację nowego Regulaminu.
            </p>
            <p>
              14.2. Wersja 1.1 została opublikowana 10 grudnia 2026 i obowiązuje
              od 24 grudnia 2026. Użytkownik, który nie akceptuje zmian, może do
              dnia ich wejścia w życie zrezygnować z korzystania z Aplikacji i
              zażądać usunięcia konta (pkt 12).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">15. Reklamacje</h2>
            <p className="mb-3">
              Reklamacje dotyczące działania Aplikacji można składać na adres
              e-mail:{' '}
              <strong className="text-fg">kontakt@talentapp.pl</strong>
            </p>
            <p>
              Reklamacja powinna zawierać: dane Użytkownika, opis problemu oraz
              oczekiwany sposób rozwiązania. Operator rozpatruje reklamacje w
              terminie do 14 dni roboczych od ich otrzymania.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">
              16. Postanowienia końcowe
            </h2>
            <p>
              W sprawach nieuregulowanych niniejszym Regulaminem zastosowanie
              mają przepisy prawa polskiego, w szczególności Kodeksu cywilnego
              oraz ustawy o świadczeniu usług drogą elektroniczną. Wszelkie
              spory będą rozstrzygane przez sąd właściwy dla siedziby
              Operatora.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-fg mb-2">17. Kontakt</h2>
            <p>
              W sprawach związanych z Regulaminem prosimy o kontakt z
              Operatorem pod adresem:{' '}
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