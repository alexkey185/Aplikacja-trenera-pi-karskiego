import Link from 'next/link';
import { Plus } from 'lucide-react';

export function KadraFAB() {
  return (
    <Link
      href="/zawodnicy/nowy"
      className="group fixed bottom-24 right-5 md:bottom-8 md:right-8 z-40 w-14 h-14 rounded-full bg-gradient-to-br from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 flex items-center justify-center text-white shadow-2xl shadow-green-500/50 hover:shadow-green-400/70 transition-all hover:scale-110 active:scale-95"
      title="Dodaj zawodnika"
    >
      <Plus
        className="w-7 h-7 group-hover:rotate-90 transition-transform"
        strokeWidth={2.5}
      />
    </Link>
  );
}