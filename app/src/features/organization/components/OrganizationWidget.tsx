import EmptyState from "@components/EmptyState";
import { primaryButtonClass, smallLabelClass } from "@styles/ui";
import type { MyTeam, TitleMember } from "../../titles/types";
import OrgMemberRow from "./OrgMemberRow";

interface OrganizationWidgetProps {
  team: MyTeam;
  /** An admin browsing a title with the title picker (admins hold no title, so no "your department" tile) */
  isAdmin?: boolean;
  /** Opens a member's profile (you get no button) */
  onViewProfile?: (member: TitleMember) => void;
  /** Opens Direct Messages with a teammate (you get no button) */
  onMessage?: (member: TitleMember) => void;
  /** Opens the title's group chat */
  onOpenGroupChat?: (chatId: string) => void;
}

/**
 * Renders the people who share a title (the title is the key that groups users):
 * - Summary banner (title, team size) with a button to the title's group chat
 * - Title / department / members tiles
 * - Member list, each with buttons to view their profile and message them
 */
export default function OrganizationWidget({ team, isAdmin = false, onViewProfile, onMessage, onOpenGroupChat }: OrganizationWidgetProps) {
  const { title, department, chatId, members } = team;

  if (!title) {
    return (
      <EmptyState
        icon="team"
        message={isAdmin ? "There are no titles yet" : "You don't have a title yet"}
        hint={
          isAdmin
            ? "Add one on Org Setup, then assign it to accounts on Users."
            : "There's no team to show until an admin gives your account a title."
        }
        className="rounded-card border bg-surface"
      />
    );
  }

  const departmentNames = [...new Set(members.map((m) => m.department).filter(Boolean))].sort();
  const departments = departmentNames.length;
  const tiles = isAdmin
    ? [
        { label: "Title", value: title.name },
        { label: "Departments", value: departmentNames.join(", ") || "—" },
        { label: "Members", value: `${members.length} ${members.length === 1 ? "person" : "people"}` },
      ]
    : [
        { label: "Title", value: title.name },
        { label: "Your department", value: department || "—" },
        { label: "Members", value: `${members.length} people · ${departments} departments` },
      ];

  return (
    <div>
      <div className="mb-4.5 flex flex-wrap items-center justify-between gap-3 rounded-card bg-primary-light px-4 py-3.5">
        <div>
          <div className="text-xs font-semibold text-primary">{isAdmin ? "Title group" : "Your title group"}</div>
          <div className="mt-1 text-lg font-bold">{title.name}</div>
          <p className="mt-1 text-caption text-muted">
            {isAdmin
              ? `Everyone with the ${title.name} title. Pick another title above to see its members.`
              : `Everyone with the ${title.name} title is listed here and in its group chat.`}
          </p>
        </div>
        {chatId && onOpenGroupChat && (
          <button type="button" onClick={() => onOpenGroupChat(chatId)} className={primaryButtonClass}>
            Open group chat
          </button>
        )}
      </div>

      <div className="mb-4.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {tiles.map((item) => (
          <div key={item.label} className="rounded-card border bg-surface px-3.5 py-3">
            <div className={smallLabelClass}>{item.label}</div>
            <div className="mt-1 text-sm leading-tight font-semibold">{item.value}</div>
          </div>
        ))}
      </div>

      <h2 className="mb-2 text-sm font-bold">{title.name} members</h2>
      {members.length === 0 ? (
        <EmptyState compact icon="team" message="No one has this title yet" className="rounded-card border bg-surface" />
      ) : (
        <div className="flex flex-col gap-1">
          {members.map((member) => (
            <OrgMemberRow
              key={member.id}
              member={member}
              onViewProfile={member.isMe ? undefined : onViewProfile}
              onMessage={member.isMe ? undefined : onMessage}
            />
          ))}
        </div>
      )}
    </div>
  );
}
