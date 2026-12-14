import type { Metadata } from 'next';
import { WordmarkTalent } from '@/components/WordmarkTalent';

export const metadata: Metadata = {
  title: 'Talent.',
  description: 'Twoja drużyna, Twoje zasady',
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // `px-4` zamiast `p-4` na całości: na telefonie karta ma równy, czysty
    // margines 16 px i pełną szerokość. Wcześniej podwójny padding (layout
    // + karta z własnym `max-width` i `padding: 2rem`) ściskał formularz do
    // wąskiego paska na 360–390 px. `max-w-md` zostaje na desktopie.
    <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-surface-0 px-4 py-8">
      <div className="flex w-full max-w-md flex-col gap-5">
        <div className="flex justify-center">
          <WordmarkTalent kompakt />
        </div>
        <div className="relative z-10 w-full">{children}</div>
      </div>
    </div>
  );
}