import Avatar from "@icons/Avatar";
import { cn } from "@lib/cn";
import { ROLE_BADGE_CLASSES, ROLE_LABELS } from "../../login/mockData";
import type { TitleMember } from "../../titles/types";

interface OrgMemberRowProps {
  member: TitleMember;
  /** Opens this member's profile; no button is shown when omitted */
  onViewProfile?: (member: TitleMember) => void;
  /** Opens Direct Messages with this member; no button is shown when omitted */
  onMessage?: (member: TitleMember) => void;
}

const rowButtonClass = "rounded-md border px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors";

/** Renders one teammate: avatar, name, email, department, role, and Profile / Message buttons */
export default function OrgMemberRow({ member, onViewProfile, onMessage }: OrgMemberRowProps) {
  return (
    <div className="flex items-center gap-3 rounded-card border border-divider bg-surface px-3 py-2.5">
      <Avatar name={member.name} size={34} src={member.avatarUrl} />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-bold">
          {member.name}
          {member.isMe && <span className="text-xs font-normal text-muted"> (you)</span>}
        </div>
        <div className="mt-0.5 truncate text-xs text-muted">
          {/* Admins have no department */}
          {member.role === "admin"
            ? member.email
            : `${member.department || "No department"} · ${member.hasProfile ? member.email : "Profile not completed yet"}`}
        </div>
      </div>
      <span className={cn("rounded-md border px-2 py-0.5 text-2xs font-bold whitespace-nowrap", ROLE_BADGE_CLASSES[member.role])}>
        {ROLE_LABELS[member.role]}
      </span>
      {onViewProfile && (
        <button
          type="button"
          onClick={() => onViewProfile(member)}
          aria-label={`View ${member.name}'s profile`}
          className={cn(rowButtonClass, "text-ink hover:bg-hover")}>
          Profile
        </button>
      )}
      {onMessage && (
        <button
          type="button"
          onClick={() => onMessage(member)}
          aria-label={`Message ${member.name}`}
          className={cn(rowButtonClass, "text-primary hover:border-primary hover:bg-primary-light")}>
          Message
        </button>
      )}
    </div>
  );
}
