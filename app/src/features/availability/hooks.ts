import { useEffect, useState } from "react";
import { availabilityApi } from "../../lib/availabilityApi";
import { subscribe } from "../../lib/live";
import type { AuthError } from "../../lib/supabase.types";
import { DEFAULT_RANGE, WORKDAYS } from "./mockData";
import type { Availability, OverrideInput, PersonAvailability, SchedulePreset, TimeRange, WeekSchedule } from "./types";
import { applyPreset, copyDayTo, emptyWeek, sameWeek, sortRanges, weekErrors } from "./utils";

/**
 * The signed-in user's availability plus the actions. Each action resolves to an
 * error message, or null when it went through; the data reloads on its own.
 */
export function useMyAvailability() {
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () =>
      availabilityApi.getMyAvailability().then(({ data }) => {
        setAvailability(data);
        setLoading(false);
      });

    load();
    // Saving on the page updates the dashboard widget too, also in another tab
    return subscribe("availability", load);
  }, []);

  const run = async (call: Promise<{ error: AuthError | null }>, fallback: string) => {
    const { error } = await call;
    return error ? error.message || fallback : null;
  };

  return {
    availability,
    loading,
    saveWeekly: (weekly: WeekSchedule) => run(availabilityApi.saveWeekly(weekly), "Could not save your schedule"),
    saveOverride: (input: OverrideInput) => run(availabilityApi.saveOverride(input), "Could not save the exception"),
    removeOverride: (id: string) => run(availabilityApi.removeOverride(id), "Could not remove the exception"),
  };
}

/** Everyone's availability for the team grid; refreshes when anyone saves theirs */
export function useTeamAvailability() {
  const [people, setPeople] = useState<PersonAvailability[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () =>
      availabilityApi.listTeamAvailability().then(({ data }) => {
        setPeople(data);
        setLoading(false);
      });

    load();
    return subscribe("availability", load);
  }, []);

  return { people, loading };
}

export type SaveStatus = "idle" | "saving" | "saved";

/**
 * Unsaved edits to the weekly schedule. `saved` is the stored week; `dirty` is
 * true while the draft differs from it, and `errors` holds a message per weekday.
 */
export function useWeeklyDraft(saved: WeekSchedule, onSave: (week: WeekSchedule) => Promise<string | null>) {
  const [draft, setDraft] = useState<WeekSchedule>(saved);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState("");

  const errors = weekErrors(draft);
  const dirty = !sameWeek(draft, saved);

  function change(next: WeekSchedule) {
    setDraft(next);
    setStatus("idle");
    setSaveError("");
  }

  const setDay = (day: number, ranges: TimeRange[]) => change(draft.map((r, i) => (i === day ? ranges : r)));

  async function save() {
    if (Object.keys(errors).length) return;
    const week = draft.map((day) => sortRanges(day));
    setDraft(week);
    setStatus("saving");
    const error = await onSave(week);
    setStatus(error ? "idle" : "saved");
    setSaveError(error ?? "");
  }

  return {
    draft,
    errors,
    dirty,
    status,
    saveError,
    setDay,
    /** Switching a day on gives it the default 9–5; off clears it */
    toggleDay: (day: number, on: boolean) => setDay(day, on ? [{ ...DEFAULT_RANGE }] : []),
    copyToWeekdays: (day: number) => change(copyDayTo(draft, day, WORKDAYS)),
    applyPreset: (preset: SchedulePreset) => change(applyPreset(preset)),
    clear: () => change(emptyWeek()),
    discard: () => change(saved),
    save,
  };
}
