import type { InternRequirements } from "../internConfig/types";
import type { RequestStatus } from "../requests/types";

/** What an intern fills in when logging hours */
export interface HourLog {
  /** `YYYY-MM-DD` day the work was done */
  date: string;
  project: string;
  description: string;
  hours: number;
}

/** A logged entry on the Hours Log page; it only counts toward requirements once approved */
export interface HourEntry extends HourLog {
  /** Id of the hour-log request the entry was submitted as */
  id: string;
  status: RequestStatus;
  /** Set when an admin left a note while reviewing */
  adminNote?: string;
}

/**
 * Reserved hours moved into a short week. Approved hours over the weekly requirement go
 * into the reserve by themselves; using them is always the user's own choice.
 */
export interface ReserveUse {
  id: string;
  userId: string;
  /** Monday (`YYYY-MM-DD`) of the week the hours were added to */
  weekStart: string;
  hours: number;
  usedAt: string;
}

/** A user's reserve, worked out from their approved hours and what they've used */
export interface ReserveSummary {
  /** Hours available to use now */
  balance: number;
  /** Every hour approved over the weekly requirement, across all weeks */
  earned: number;
  /** Every reserved hour already moved into a week */
  used: number;
  /** Reserved hours added to each week, keyed by its Monday */
  usedByWeek: Record<string, number>;
}

/** What `useHoursEntries` returns; passed to the widget as one object */
export interface HoursStore {
  /** The signed-in user's entries, every status */
  entries: HourEntry[];
  /** Weekly / internship targets and internship dates (set by admins on Hours Log Configuration) */
  requirements: InternRequirements;
  /** True until entries and requirements have loaded */
  loading: boolean;
  /** Submits the log for admin approval. Resolves to an error message, or null on success. */
  logHours: (log: HourLog) => Promise<string | null>;
  /** Reserved hours the user has moved into weeks */
  reserveUses: ReserveUse[];
  /**
   * Tops up the week starting `weekStart` from the reserve (as much as it is short, up to
   * what is reserved). Applies straight away. Resolves to an error message, or null on success.
   */
  applyReserve: (weekStart: string) => Promise<string | null>;
}
