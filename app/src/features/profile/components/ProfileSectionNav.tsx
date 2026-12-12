import { cn } from "@lib/cn";
import { inputClass } from "@styles/ui";
import type { ProfileSection } from "../types";
import { sectionNavId } from "../utils";

interface ProfileSectionNavProps {
  sections: { id: ProfileSection; label: string }[];
  active: ProfileSection;
  onChange: (section: ProfileSection) => void;
  /** Sections with an error to fix (a red dot) */
  withErrors: ProfileSection[];
  /** Small counts next to a label, e.g. forms still to complete */
  counts?: Partial<Record<ProfileSection, number>>;
}

/**
 * The profile page's section list: a vertical list beside the content on wide screens,
 * a dropdown above it on phones.
 */
export default function ProfileSectionNav({ sections, active, onChange, withErrors, counts = {} }: ProfileSectionNavProps) {
  return (
    <>
      <label className="md:hidden">
        <span className="sr-only">Profile section</span>
        <select value={active} onChange={(e) => onChange(e.target.value as ProfileSection)} className={cn(inputClass, "w-full font-semibold")}>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
              {withErrors.includes(s.id) ? " (has errors)" : ""}
            </option>
          ))}
        </select>
      </label>

      <nav aria-label="Profile sections" className="hidden md:block">
        <ul className="flex flex-col gap-0.5">
          {sections.map((s) => {
            const current = s.id === active;
            const count = counts[s.id] ?? 0;
            return (
              <li key={s.id}>
                <button
                  id={sectionNavId(s.id)}
                  type="button"
                  aria-current={current ? "page" : undefined}
                  onClick={() => onChange(s.id)}
                  className={cn(
                    "flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors",
                    current ? "bg-primary-light font-bold text-primary" : "font-medium hover:bg-hover hover:text-primary",
                  )}>
                  <span className="flex-1">{s.label}</span>
                  {withErrors.includes(s.id) && (
                    <>
                      <span aria-hidden="true" className="size-1.5 rounded-full bg-danger" />
                      <span className="sr-only">(has errors)</span>
                    </>
                  )}
                  {count > 0 && (
                    <span className="rounded-full bg-primary px-1.5 text-2xs font-bold text-white">
                      {count}
                      <span className="sr-only"> to complete</span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
