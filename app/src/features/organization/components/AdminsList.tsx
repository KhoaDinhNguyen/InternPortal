import SkeletonRows from "@components/Skeleton";
import type { TitleMember } from "../../titles/types";
import OrgMemberRow from "./OrgMemberRow";

interface AdminsListProps {
  admins: TitleMember[];
  loading: boolean;
  /** Opens Direct Messages with an admin (you get no button) */
  onMessage: (member: TitleMember) => void;
}

/** The program's admins, under the team: anyone can message them directly */
export default function AdminsList({ admins, loading, onMessage }: AdminsListProps) {
  return (
    <section aria-labelledby="org-admins-heading" className="mt-6">
      <h2 id="org-admins-heading" className="text-sm font-bold">
        Admins
      </h2>
      <p className="mb-2 text-caption text-muted">They run the program. Message one directly if you need help.</p>
      {loading ? (
        <SkeletonRows rows={2} avatar label="Loading admins" className="rounded-card border bg-surface" />
      ) : admins.length === 0 ? (
        <p className="text-sm text-subtle">There are no admins yet.</p>
      ) : (
        <div className="flex flex-col gap-1">
          {admins.map((admin) => (
            <OrgMemberRow key={admin.id} member={admin} onMessage={admin.isMe ? undefined : onMessage} />
          ))}
        </div>
      )}
    </section>
  );
}
