import { useEffect, useState } from "react";
import { adminApi, type AccountUpdate, type NewAccount } from "../../lib/adminApi";
import { priorityTasksApi } from "../../lib/priorityTasksApi";
import { QUICK_TOUR_TASK } from "../priorityTasks/mockData";
import type { User } from "../../lib/supabase.types";
import type { UserRole } from "../login/types";

export type { AccountUpdate, NewAccount };

const loadUsers = () => adminApi.listUsers();

export function useAdminUsers() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadUsers().then(({ data, error }) => {
      setUsers(data);
      setError(error?.message ?? "");
      setLoading(false);
    });
  }, []);

  /**
   * Creates the account (award forms are sent from Assign Forms). Everyone but an admin also
   * gets a "Click the Quick tour button" priority task they can close themselves.
   * Resolves to the error, or null.
   */
  async function createUser(input: NewAccount) {
    const { data, error } = await adminApi.createUser(input);
    const created = data;
    if (created) {
      setUsers((us) => [...us, created]);
      if (created.role !== "admin") await priorityTasksApi.createTask({ ...QUICK_TOUR_TASK, userId: created.id });
    }
    return error;
  }

  async function reload() {
    const { data } = await loadUsers();
    setUsers(data);
  }

  /** Role, title or department change; shown right away and rolled back if it's refused. Returns true when saved. */
  async function updateAccount(id: string, attrs: AccountUpdate) {
    setUsers((us) => us.map((u) => (u.id === id ? { ...u, ...attrs } : u)));
    const { data, error } = await adminApi.updateAccount(id, attrs);

    if (error || !data) {
      setError(error?.message ?? "Could not update the account");
      await reload();
      return false;
    }

    setError("");
    const saved = data;
    setUsers((us) => us.map((u) => (u.id === id ? saved : u)));
    return true;
  }

  const setRole = (id: string, role: UserRole) => updateAccount(id, { role });

  return { users, loading, error, createUser, setRole, updateAccount, reload };
}
