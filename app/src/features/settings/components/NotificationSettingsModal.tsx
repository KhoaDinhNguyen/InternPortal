import Modal from "@components/Modal";
import SkeletonRows from "@components/Skeleton";
import CloseIcon from "@icons/CloseIcon";
import { cn } from "@lib/cn";
import { iconButtonClass, inputClass, primaryButtonClass } from "@styles/ui";
import type { UserRole } from "../../login/types";
import { logsHours } from "../../login/utils";
import { browserPushSupported, useNotificationSettings } from "../hooks";
import type { DigestFrequency, DmAlertLevel, EventReminder } from "../types";
import { DIGEST_OPTIONS, DM_ALERT_OPTIONS, EVENT_REMINDER_OPTIONS } from "../utils";
import Switch from "./Switch";

interface NotificationSettingsModalProps {
  role: UserRole | null;
  onClose: () => void;
}

/**
 * Notification settings, opened from the account menu:
 * - Notify me about: one row per feature
 * - Reminders: events, forms due soon, weekly hours
 * - How I'm notified: the bell is always on; browser notifications and an email digest are optional
 * Rows that don't apply to the role (forms and hours for admins) are left out.
 */
export default function NotificationSettingsModal({ role, onClose }: NotificationSettingsModalProps) {
  const { draft, set, setBrowserPush, loading, saving, error, save } = useNotificationSettings(onClose);
  const isAdmin = role === "admin";
  const showHoursReminder = logsHours(role);
  const pushSupported = browserPushSupported();

  return (
    <Modal onClose={onClose} widthClass="max-w-lg" label="Notification settings">
      <div className="flex items-start justify-between gap-3 border-b px-6 py-4">
        <div>
          <h2 className="font-bold">Notification settings</h2>
          <p className="mt-0.5 text-caption text-muted">Choose what you hear about and how.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className={iconButtonClass}>
          <CloseIcon size={12} />
        </button>
      </div>

      {loading ? (
        <SkeletonRows rows={4} label="Loading notification settings" />
      ) : (
        <>
          <Section title="Notify me about">
            <SelectRow
              id="notif-dms"
              label="Direct messages"
              value={draft.features.directMessages}
              options={DM_ALERT_OPTIONS}
              onChange={(v) => set("features", "directMessages", v as DmAlertLevel)}
            />
            <SwitchRow id="notif-announcements" label="Announcements" checked={draft.features.announcements} onChange={(v) => set("features", "announcements", v)} />
            {!isAdmin && (
              <SwitchRow
                id="notif-forms"
                label="Forms sent to me"
                checked={draft.features.formsAssigned}
                onChange={(v) => set("features", "formsAssigned", v)}
              />
            )}
            <SwitchRow
              id="notif-requests"
              label={isAdmin ? "New requests to review" : "Request updates"}
              hint={isAdmin ? "Profile changes, hours and forms waiting for you" : "When an admin approves or rejects your profile changes or hours"}
              checked={draft.features.requests}
              onChange={(v) => set("features", "requests", v)}
            />
            <SwitchRow id="notif-tickets" label="Tickets assigned to me" checked={draft.features.ticketsAssigned} onChange={(v) => set("features", "ticketsAssigned", v)} />
            <SwitchRow
              id="notif-events"
              label="Events and schedule changes"
              hint="New events, and meetings you're in being added, moved or cancelled"
              checked={draft.features.eventsAndSchedule}
              onChange={(v) => set("features", "eventsAndSchedule", v)}
            />
          </Section>

          <Section title="Reminders">
            <SelectRow
              id="notif-event-reminder"
              label="Before an event or meeting"
              value={draft.reminders.eventReminder}
              options={EVENT_REMINDER_OPTIONS}
              onChange={(v) => set("reminders", "eventReminder", v as EventReminder)}
            />
            {!isAdmin && (
              <SwitchRow id="notif-form-due" label="A form is due soon" checked={draft.reminders.formDueSoon} onChange={(v) => set("reminders", "formDueSoon", v)} />
            )}
            {showHoursReminder && (
              <SwitchRow
                id="notif-hours"
                label="Log my hours"
                hint="Every Friday afternoon"
                checked={draft.reminders.weeklyHoursLog}
                onChange={(v) => set("reminders", "weeklyHoursLog", v)}
              />
            )}
          </Section>

          <Section title="How I'm notified">
            <Row id="notif-bell" label="In the portal" hint="The bell in the top bar. Always on.">
              <span className="text-xs font-semibold text-muted">On</span>
            </Row>
            <SwitchRow
              id="notif-push"
              label="Browser notifications"
              hint={pushSupported ? "Pop-ups on this device, even when the portal is in another tab" : "This browser doesn't support notifications"}
              checked={draft.channels.browserPush}
              disabled={!pushSupported}
              onChange={setBrowserPush}
            />
            <SelectRow
              id="notif-digest"
              label="Email summary"
              hint="Everything you missed, in one email"
              value={draft.channels.emailDigest}
              options={DIGEST_OPTIONS}
              onChange={(v) => set("channels", "emailDigest", v as DigestFrequency)}
            />
          </Section>
        </>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t bg-hover/50 px-6 py-4">
        <p role="alert" className="min-w-0 flex-1 text-xs text-danger">
          {error}
        </p>
        <button type="button" onClick={onClose} className="rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-hover">
          Cancel
        </button>
        <button type="button" onClick={save} disabled={loading || saving} className={primaryButtonClass}>
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </Modal>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-b px-6 py-4 last:border-b-0">
      <h3 className="mb-1 text-xs font-bold tracking-wider text-muted uppercase">{title}</h3>
      <div className="divide-y divide-divider">{children}</div>
    </section>
  );
}

/** Label (and optional hint) on the left, the control on the right */
function Row({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 py-2.5">
      <div className="min-w-0 flex-1">
        <div id={`${id}-label`} className="text-sm font-semibold">
          {label}
        </div>
        {hint && <div className="text-xs text-subtle">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

interface SwitchRowProps {
  id: string;
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

function SwitchRow({ id, label, hint, checked, disabled, onChange }: SwitchRowProps) {
  return (
    <Row id={id} label={label} hint={hint}>
      <Switch checked={checked} onChange={onChange} labelledBy={`${id}-label`} disabled={disabled} />
    </Row>
  );
}

interface SelectRowProps {
  id: string;
  label: string;
  hint?: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}

function SelectRow({ id, label, hint, value, options, onChange }: SelectRowProps) {
  return (
    <Row id={id} label={label} hint={hint}>
      <select aria-labelledby={`${id}-label`} value={value} onChange={(e) => onChange(e.target.value)} className={cn(inputClass, "py-1.5 text-caption")}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Row>
  );
}
