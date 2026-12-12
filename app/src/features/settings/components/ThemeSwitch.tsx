import { cn } from "@lib/cn";
import { useTheme } from "../hooks";
import type { Theme } from "../types";

const OPTIONS: { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/** Light / Dark segmented control; the change applies straight away and is remembered on this device */
export default function ThemeSwitch() {
  const { theme, setTheme } = useTheme();

  return (
    <div role="radiogroup" aria-label="Theme" className="flex rounded-lg border p-0.5">
      {OPTIONS.map((o) => {
        const active = o.value === theme;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(o.value)}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-semibold transition-colors",
              active ? "bg-primary text-white" : "text-muted hover:text-primary",
            )}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
