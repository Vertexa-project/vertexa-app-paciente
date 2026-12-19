import { MsIcon, type MsIconName } from "@/components/icons";
import { useAppTheme, type AppTheme } from "@/lib/theme/theme";

const OPTS: { v: AppTheme; label: string; icon: MsIconName }[] = [
  { v: "dark", label: "Escuro", icon: "dark_mode" },
  { v: "light", label: "Claro", icon: "light_mode" },
];

/** Perfil > Aparência: escuro ou claro (Quadro #3445). */
export default function ThemeChoice() {
  const [theme, set] = useAppTheme();
  return (
    <div className="flex items-center gap-3 px-4 py-3.5 border-b border-border" data-testid="profile-theme">
      <span className="flex-1 text-sm text-foreground">Aparência</span>
      <div role="radiogroup" aria-label="Aparência" className="flex rounded-full bg-secondary p-1">
        {OPTS.map((o) => (
          <button
            key={o.v}
            type="button"
            role="radio"
            aria-checked={theme === o.v}
            onClick={() => set(o.v)}
            className={`flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium ${theme === o.v ? "bg-card text-foreground shadow-card" : "text-muted-foreground"}`}
          >
            <MsIcon name={o.icon} size={16} />
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
