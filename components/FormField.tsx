import { LucideIcon } from 'lucide-react';

export function FormField({
  icon: Icon,
  label,
  required,
  hint,
  children,
}: {
  icon: LucideIcon;
  label: string;
  required?: boolean;
  /**
   * Krótkie wyjaśnienie pod etykietą — nad ramką pola, żeby nie zlewało się
   * z tekstem wpisanym w środku. Używane m.in. przy polu „Informacja dla
   * rodziców / notatka”, gdzie trener musi wiedzieć, że treść zobaczy rodzic.
   */
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block group min-w-0">
      {/* `mb-1` na telefonie: etykieta i tak stoi bezpośrednio nad ramką
          pola, a formularz z 6–8 polami oszczędza w ten sposób ~28 px —
          czyli jedną całą sekcję na pierwszym ekranie. Od `sm:` wracamy
          do 1.5, bo na szerokim ekranie pola są szersze i potrzebują
          oddechu. */}
      <div className="flex items-center gap-2 mb-1 sm:mb-1.5">
        <Icon className="w-3.5 h-3.5 text-fg-muted group-focus-within:text-ok transition-colors" />
        <span className="text-xs font-semibold text-fg-soft uppercase tracking-wider">
          {label}
          {required && <span className="text-ok ml-1">*</span>}
        </span>
      </div>
      {hint && (
        <span className="mb-1 block text-[11px] leading-snug text-fg-muted">{hint}</span>
      )}
      <div className="field-frame relative w-full min-w-0 bg-overlay-1 border border-line focus-within:border-green-400/60 focus-within:bg-overlay-2 focus-within:ring-2 focus-within:ring-green-400/20 rounded-xl px-3 transition-all">
        {children}
      </div>
    </label>
  );
}