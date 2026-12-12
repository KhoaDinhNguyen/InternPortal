import PageHeader from "@components/PageHeader";
import { narrowPageClass } from "@styles/ui";
import { useConfirmed } from "@components/toast/toastContext";
import { useAuth } from "../login/useAuth";
import { useTitles } from "../titles/hooks";
import CreateUserCard from "./components/CreateUserCard";
import UsersTable from "./components/UsersTable";
import { useAdminUsers } from "./hooks";

/**
 * Users page (admin only, at /admin): create accounts and browse / edit every user. Titles are managed on
 * Org Setup; profile update requests are reviewed on Request History.
 */
export default function AdminPage() {
  const { user: me } = useAuth();
  const { users, loading, error, createUser, updateAccount } = useAdminUsers();
  const { titles } = useTitles();
  const confirmed = useConfirmed();

  return (
    <div className={narrowPageClass}>
      <PageHeader title="Users" description="Create accounts, and manage everyone's role, title and permissions." />
      <CreateUserCard titles={titles} users={users} onCreate={createUser} />
      <UsersTable users={users} myId={me?.id} titles={titles} loading={loading} error={error} onUpdate={confirmed(updateAccount, "Account updated")} />
    </div>
  );
}
