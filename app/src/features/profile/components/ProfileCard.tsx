import Avatar from "@icons/Avatar";
import { cn } from "@lib/cn";
import type { User } from "../../../lib/supabase.types";
import { ROLE_BADGE_CLASSES, ROLE_LABELS } from "../../login/mockData";
import { useTitles } from "../../titles/hooks";
import type { ProfileDraft } from "../types";
import ProfilePhotoControls from "./ProfilePhotoControls";

/**
 * Summary banner across the top of the profile page. Shows what the user is typing as they
 * type (name, preferred name) next to the admin-managed role, title and department, and
 * the optional profile photo with buttons to upload, change or remove it.
 */
export default function ProfileCard({ user, draft }: { user: User; draft: ProfileDraft }) {
  const { nameOf } = useTitles();
  const name = draft.name.trim() || "Your name";
  const preferred = draft.preferredName.trim();
  // Admins have neither a title nor a department
  const showsTitle = user.role !== "admin";
  const titleLine = showsTitle ? [nameOf(user.titleId) || "No title yet", user.department].filter(Boolean).join(" · ") : "";

  return (
    <section aria-label="Profile summary" className="overflow-hidden rounded-card border bg-surface">
      <div className="h-14 bg-primary-light" />
      <div className="flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-end sm:px-7">
        <div className="-mt-9 shrink-0 self-start rounded-full ring-4 ring-surface">
          <Avatar name={name} size={72} src={user.avatarUrl} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 className="text-lg leading-tight font-extrabold">{name}</h2>
            <span
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-2xs font-bold tracking-wider",
                user.role ? ROLE_BADGE_CLASSES[user.role] : "bg-neutral-100 text-neutral-500",
              )}>
              {user.role ? ROLE_LABELS[user.role].toUpperCase() : "NO ROLE"}
            </span>
          </div>
          <p className="mt-0.5 truncate text-sm text-muted">
            {[preferred && preferred !== name ? `Goes by ${preferred}` : "", user.email].filter(Boolean).join(" · ")}
          </p>
          <ProfilePhotoControls hasPhoto={!!user.avatarUrl} />
        </div>

        {showsTitle && (
          <div className="text-sm sm:text-right">
            <div className="font-semibold">{titleLine}</div>
            <div className="text-2xs text-subtle">Title and department are set by an administrator.</div>
          </div>
        )}
      </div>
    </section>
  );
}
