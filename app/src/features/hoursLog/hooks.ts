import { useEffect, useState } from "react";
import { hoursApi } from "../../lib/hoursApi";
import { DEFAULT_REQUIREMENTS, internConfigApi } from "../../lib/internConfigApi";
import { subscribe } from "../../lib/live";
import type { InternRequirements, InternshipPeriod } from "../internConfig/types";
import type { HourEntry, HourLog, HoursStore, ReserveUse } from "./types";
import { TODAY } from "./mockData";
import { getWeekDates, initialViewDate, isInPeriod, shiftWeeks } from "./utils";

/** `useHoursEntries` controls the signed-in user's hours log, include
 * - A list of entries (pending, approved and rejected)
 * - Their requirements and internship dates (set by admins on Hours Log Configuration)
 * - A submit function; new logs wait for admin approval
 * - Reserved hours they've used, and `applyReserve()` to top up a short week (no approval)
 */
export function useHoursEntries(): HoursStore {
  const [entries, setEntries] = useState<HourEntry[]>([]);
  const [reserveUses, setReserveUses] = useState<ReserveUse[]>([]);
  const [requirements, setRequirements] = useState<InternRequirements>(DEFAULT_REQUIREMENTS);
  const [entriesLoaded, setEntriesLoaded] = useState(false);
  const [requirementsLoaded, setRequirementsLoaded] = useState(false);

  useEffect(() => {
    const loadEntries = () =>
      hoursApi.listMyHours().then(({ data }) => {
        setEntries(data);
        setEntriesLoaded(true);
      });

    loadEntries();
    internConfigApi.getMyRequirements().then(({ data }) => {
      setRequirements(data);
      setRequirementsLoaded(true);
    });

    const loadReserve = () => hoursApi.listMyReserveUses().then(({ data }) => setReserveUses(data));
    loadReserve();

    // Statuses change when an admin reviews a log, possibly in another tab
    const offRequests = subscribe("requests", loadEntries);
    const offReserve = subscribe("reserve", loadReserve);
    return () => {
      offRequests();
      offReserve();
    };
  }, []);

  async function logHours(log: HourLog): Promise<string | null> {
    const { data, error } = await hoursApi.logHours(log);
    if (error || !data) return error?.message ?? "Could not log hours";

    setEntries((es) => (es.some((e) => e.id === data.id) ? es : [...es, data]));
    return null;
  }

  async function applyReserve(weekStart: string): Promise<string | null> {
    const { data, error } = await hoursApi.applyReserve(weekStart);
    if (error || !data) return error?.message ?? "Could not use reserved hours";

    setReserveUses((us) => (us.some((u) => u.id === data.id) ? us : [...us, data]));
    return null;
  }

  return { entries, requirements, loading: !entriesLoaded || !requirementsLoaded, logHours, reserveUses, applyReserve };
}

/**
 * `useHoursWeek` controls which week and day the widget is looking at:
 * - `selectedWeek`: Monday–Friday date keys of the week in view
 * - `viewDate`: the day whose entries are listed (new logs are filed here)
 * - `moveWeek()`: step one week back / forward, staying inside the internship
 *   and never past the current week
 *
 * Mount it once `period` has loaded: the first week shown is picked from it.
 */
export function useHoursWeek(period: InternshipPeriod) {
  const [viewDate, setViewDate] = useState(() => initialViewDate(period, TODAY));
  const [weekAnchor, setWeekAnchor] = useState(() => new Date(viewDate + "T12:00:00"));

  const selectedWeek = getWeekDates(weekAnchor);
  const isCurrentWeek = selectedWeek[0] >= getWeekDates(new Date())[0];

  // Paging stops at the weeks holding the internship's first and last days
  const canGoBack = !period.startDate || getWeekDates(shiftWeeks(weekAnchor, -1))[4] >= period.startDate;
  const canGoForward = !isCurrentWeek && (!period.endDate || getWeekDates(shiftWeeks(weekAnchor, 1))[0] <= period.endDate);

  function moveWeek(direction: -1 | 1) {
    if (direction === -1 ? !canGoBack : !canGoForward) return;

    const next = shiftWeeks(weekAnchor, direction);
    const days = getWeekDates(next);
    setWeekAnchor(next);
    // The week the internship starts in may begin before its first day
    setViewDate(days.find((d) => isInPeriod(d, period)) ?? days[0]);
  }

  return { selectedWeek, isCurrentWeek, canGoBack, canGoForward, viewDate, setViewDate, moveWeek };
}

/**
 * `usePosHoursLog` manages the input from new entries, include:
 * - A description
 * - An amount of hours
 * - Project types
 * - The submit state and the last error
 *
 * *Note*: the date of log is controlled by the `HoursLogWidge`'s `viewDate`, not by this hook
 */
export function usePostHoursLog() {
  const [description, setDescription] = useState("");
  const [hours, setHours] = useState("");
  const [project, setProject] = useState("Engineering");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function reset() {
    setDescription("");
    setHours("");
    setProject("Engineering");
    setError("");
  }

  return {
    description, setDescription,
    hours, setHours,
    project, setProject,
    submitting, setSubmitting,
    error, setError,
    reset
  }
}
