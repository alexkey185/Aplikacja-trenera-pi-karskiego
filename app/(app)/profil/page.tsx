import { redirect } from 'next/navigation';

/**
 * `/profil` → `/ustawienia`.
 *
 * Ekran konta był drugim, równoległym panelem obok Ustawień: te same dane,
 * ten sam formularz (`ProfilForm`), a do tego zgody RODO i kopia zapasowa JSON,
 * których poza nim nie było nigdzie — i do których nie prowadził żaden link
 * w nawigacji. Zamiast dwóch ekranów jest jeden: Ustawienia mają teraz profil,
 * wygląd, push, zgody i eksport danych, a `/profil` zostaje jako
 * przekierowanie, żeby nie wygasić starych linków (mail po zmianie e-maila,
 * `/auth/update-password`, `/auth/error`).
 *
 * Logo klubu (dawniej tylko tutaj) zostaje w `/druzyny/[id]/edytuj` — karta
 * drużyny jest jego naturalnym miejscem, a formularz i akcję
 * (`components/ClubLogoUpload.tsx`, `app/(app)/profil/logo-actions.ts`)
 * zostawiamy pod tymi samymi ścieżkami, żeby nie ruszać przekierowań
 * i rewalidacji zapisu.
 *
 * Trasa dalej należy do `(app)`, więc rodzic zobaczy `/rodzic` (layout
 * przekierowuje), a gość `/auth/login` (proxy). Własny `loading.tsx` zniknął
 * razem z ekranem — szkielet nie ma czego pokazywać, skoro strona od razu
 * przekierowuje.
 */
export default function Profil() {
  redirect('/ustawienia');
}
