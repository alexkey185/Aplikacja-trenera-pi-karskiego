import type { Metadata } from 'next';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'talent. – aplikacja dla trenerów piłki nożnej',
  description:
    'Obecność i plan treningów w jednym miejscu. Aplikacja dla trenerów piłki nożnej młodzieżowej, stworzona przez trenera.',
  openGraph: {
    title: 'talent. – Twoja drużyna, Twoje zasady.',
    description: 'Kadra, kalendarz, frekwencja i statystyki w jednym miejscu.',
  },
};

export default function Page() {
  return (
    <iframe
      title="talent. – aplikacja dla trenerów piłki nożnej"
      src="/talent-landing-v10-intro.html"
      className="block h-[100dvh] min-h-screen w-full border-0"
    />
  );
}