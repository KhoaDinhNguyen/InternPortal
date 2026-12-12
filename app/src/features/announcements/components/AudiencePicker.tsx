import { labelClass } from "@styles/ui";
import type { AudienceTeam } from "../types";
import { audienceLabel } from "../utils";

interface AudiencePickerProps {
  /** null while the list loads */
  teams: AudienceTeam[] | null;
  selected: Set<string>;
  onTogglePerson: (id: string) => void;
  /** Ticks (or unticks) a whole group at once */
  onSetPeople: (ids: string[], on: boolean) => void;
}

const CHECKBOX = "size-4 shrink-0 cursor-pointer accent-primary";

interface GroupCheckboxProps {
  ids: string[];
  selected: Set<string>;
  onSetPeople: (ids: string[], on: boolean) => void;
}

/** Ticked when everyone in the group is chosen, a dash when only some are; clicking ticks or unticks them all */
function GroupCheckbox({ ids, selected, onSetPeople }: GroupCheckboxProps) {
  const count = ids.filter((id) => selected.has(id)).length;
  const all = ids.length > 0 && count === ids.length;

  return (
    <input
      type="checkbox"
      checked={all}
      ref={(el) => {
        if (el) el.indeterminate = count > 0 && !all;
      }}
      onChange={() => onSetPeople(ids, !all)}
      className={CHECKBOX}
    />
  );
}

const peopleCount = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

/**
 * "Send to" list for a new announcement: Everyone, then each team with its members.
 * Ticking a team ticks everyone on it; people can also be ticked one by one.
 */
export default function AudiencePicker({ teams, selected, onTogglePerson, onSetPeople }: AudiencePickerProps) {
  const allIds = (teams ?? []).flatMap((t) => t.members.map((m) => m.id));

  return (
    <fieldset>
      <legend className={labelClass}>Send to</legend>

      <div className="overflow-hidden rounded-card border bg-surface">
        {teams === null ? (
          <p className="px-3 py-3 text-caption text-muted">Loading people…</p>
        ) : allIds.length === 0 ? (
          <p className="px-3 py-3 text-caption text-muted">There's no one to send it to yet.</p>
        ) : (
          <>
            <label className="flex cursor-pointer items-center gap-2 border-b px-3 py-2 text-sm font-semibold hover:bg-hover">
              <GroupCheckbox ids={allIds} selected={selected} onSetPeople={onSetPeople} />
              Everyone
              <span className="text-xs font-normal text-muted">{peopleCount(allIds.length)}</span>
            </label>

            <div className="max-h-64 divide-y divide-divider overflow-y-auto">
              {teams.map((team) => (
                <div key={team.id} className="px-3 py-2">
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
                    <GroupCheckbox ids={team.members.map((m) => m.id)} selected={selected} onSetPeople={onSetPeople} />
                    {team.name}
                    <span className="text-xs font-normal text-muted">{peopleCount(team.members.length)}</span>
                  </label>

                  <ul aria-label={`${team.name} members`} className="mt-1.5 grid grid-cols-1 gap-x-4 gap-y-1 pl-6 sm:grid-cols-2">
                    {team.members.map((m) => (
                      <li key={m.id}>
                        <label className="flex cursor-pointer items-center gap-2 text-sm" title={m.name}>
                          <input type="checkbox" checked={selected.has(m.id)} onChange={() => onTogglePerson(m.id)} className={CHECKBOX} />
                          <span className="truncate">{m.name}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <p aria-live="polite" className="mt-1.5 text-xs text-muted">
        {selected.size > 0 ? (
          <>
            Sending to <strong className="text-ink">{audienceLabel(selected, teams ?? [])}</strong>
          </>
        ) : (
          "Tick a team to choose everyone on it, or tick people one by one."
        )}
      </p>
    </fieldset>
  );
}
