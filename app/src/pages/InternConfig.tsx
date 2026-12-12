import { useState } from "react";
import EmptyState from "@components/EmptyState";
import PageHeader from "@components/PageHeader";
import SkeletonRows from "@components/Skeleton";
import { useToast } from "@components/toast/toastContext";
import Avatar from "@icons/Avatar";
import { cn } from "@lib/cn";
import { inputClass, narrowPageClass, sectionCardClass, tableHeadClass } from "@styles/ui";
import RequirementsForm from "../features/internConfig/components/RequirementsForm";
import { useInternConfig } from "../features/internConfig/hooks";
import type { InternRequirementsPatch } from "../features/internConfig/types";
import { describeRequirementsPatch } from "../features/internConfig/utils";
import { formatHours, formatPeriod } from "../features/hoursLog/utils";
import { ROLE_BADGE_CLASSES, ROLE_LABELS } from "../features/login/mockData";

const CELL = "px-5 py-3";
const CHECKBOX = "size-4 cursor-pointer accent-primary";

/**
 * Admin-only Hours Setup page (formerly Hours Log Configuration, and before that Intern / NorthStar Configuration):
 * - Everyone who logs hours (interns, Intern Leaders and NorthStar members),
 *   filterable by name (or email, for people without a profile yet)
 * - Tick one or more people, then set their weekly hours, whole-internship hours
 *   and internship start / end dates (they can only log hours between those dates)
 * - Each person's reserved hours, read only (they earn and use them on their Hours Log)
 */
export default function InternConfigPage() {
  const { interns, loading, error, updateInterns } = useInternConfig();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const toast = useToast();

  const q = query.trim().toLowerCase();
  const visible = q
    ? interns.filter((i) => i.name.toLowerCase().includes(q) || i.email.toLowerCase().includes(q))
    : interns;

  const visibleSelected = visible.filter((i) => selected.has(i.id)).length;
  const allVisibleSelected = visible.length > 0 && visibleSelected === visible.length;

  function toggle(id: string) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  /** Header checkbox: selects / clears every intern matching the current filter */
  function toggleAllVisible() {
    setSelected((s) => {
      const next = new Set(s);
      visible.forEach((i) => (allVisibleSelected ? next.delete(i.id) : next.add(i.id)));
      return next;
    });
  }

  async function apply(patch: InternRequirementsPatch) {
    const count = selected.size;
    const ok = await updateInterns([...selected], patch);

    if (ok) {
      toast(describeRequirementsPatch(patch, count));
      setSelected(new Set());
    }
    return ok;
  }

  return (
    <div className={narrowPageClass}>
      <PageHeader
        title="Hours Setup"
        description="Set internship dates and how many hours interns and NorthStar members must log per week and over the whole internship."
      />

      <div className={sectionCardClass}>
        {/* Filter + selection */}
        <div className="flex flex-col gap-3 border-b px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name…"
            aria-label="Filter people by name"
            className={cn(inputClass, "w-full lg:w-72")}
          />

          <div className="flex items-center gap-2">
            <span className={cn("text-caption", selected.size ? "font-semibold text-primary" : "text-muted")}>
              {selected.size ? `${selected.size} selected` : "No one selected"}
            </span>
            {selected.size > 0 && (
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                className="px-1 text-caption font-semibold text-muted hover:text-primary">
                Clear
              </button>
            )}
          </div>
        </div>

        <RequirementsForm selectedCount={selected.size} onApply={apply} />

        {error && <p className="px-5 pt-2.5 text-caption text-danger">{error}</p>}

        {loading ? (
          <SkeletonRows rows={4} avatar label="Loading people" />
        ) : visible.length === 0 ? (
          <EmptyState
            icon="person"
            message={interns.length === 0 ? "No intern or NorthStar accounts yet" : `No one matches “${query.trim()}”`}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={cn(tableHeadClass, "w-12")}>
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = visibleSelected > 0 && !allVisibleSelected;
                      }}
                      onChange={toggleAllVisible}
                      aria-label="Select everyone shown"
                      className={CHECKBOX}
                    />
                  </th>
                  <th className={tableHeadClass}>Name</th>
                  <th className={tableHeadClass}>Role</th>
                  <th className={tableHeadClass}>Title</th>
                  <th className={tableHeadClass}>Internship dates</th>
                  <th className={cn(tableHeadClass, "text-right")}>Weekly hours</th>
                  <th className={cn(tableHeadClass, "text-right")}>Internship hours</th>
                  <th className={cn(tableHeadClass, "text-right")}>
                    <abbr title="Approved hours over the weekly requirement that the person can use to fill a short week. Read only." className="no-underline">
                      Reserved
                    </abbr>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider text-caption">
                {visible.map((intern) => {
                  const isSelected = selected.has(intern.id);
                  const label = intern.name || intern.email;
                  const period = formatPeriod(intern);

                  return (
                    <tr
                      key={intern.id}
                      onClick={() => toggle(intern.id)}
                      className={cn("cursor-pointer transition-colors", isSelected ? "bg-primary-light" : "hover:bg-hover")}>
                      <td className={CELL}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggle(intern.id)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Select ${label}`}
                          className={CHECKBOX}
                        />
                      </td>
                      <td className={CELL}>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={label} size={28} />
                          <div className="min-w-0">
                            <div className="font-semibold">{intern.name || <span className="text-subtle">No profile yet</span>}</div>
                            <div className="text-2xs text-muted">{intern.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className={CELL}>
                        <span
                          className={cn(
                            "rounded-sm border px-2 py-0.5 text-2xs font-bold tracking-wider whitespace-nowrap",
                            ROLE_BADGE_CLASSES[intern.role],
                          )}>
                          {ROLE_LABELS[intern.role].toUpperCase()}
                        </span>
                      </td>
                      <td className={cn(CELL, "text-muted")}>
                        <div>{intern.title || "—"}</div>
                        {intern.department && <div className="text-2xs text-subtle">{intern.department}</div>}
                      </td>
                      <td className={cn(CELL, "whitespace-nowrap")}>{period ?? <span className="text-subtle">Not set</span>}</td>
                      <td className={cn(CELL, "text-right font-bold whitespace-nowrap text-primary")}>{intern.weeklyHours}h</td>
                      <td className={cn(CELL, "text-right font-bold whitespace-nowrap text-primary")}>
                        {intern.internshipHours}h
                      </td>
                      <td className={cn(CELL, "text-right whitespace-nowrap", intern.reservedHours > 0 ? "font-semibold text-secondary" : "text-subtle")}>
                        {formatHours(intern.reservedHours)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
