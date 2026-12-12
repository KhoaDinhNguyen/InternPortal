import { useEffect, useState } from "react";
import { internConfigApi } from "../../lib/internConfigApi";
import type { InternConfig, InternRequirementsPatch } from "./types";

/** Admin view of every intern with their hours targets and internship dates */
export function useInternConfig() {
  const [interns, setInterns] = useState<InternConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    internConfigApi.listInterns().then(({ data, error }) => {
      setInterns(data);
      setError(error?.message ?? "");
      setLoading(false);
    });
  }, []);

  /** Applies the same changes to all `ids`; fields left out of `patch` stay as they are. Returns true when saved. */
  async function updateInterns(ids: string[], patch: InternRequirementsPatch) {
    const { data, error } = await internConfigApi.updateInterns(ids, patch);
    if (error || !data) {
      setError(error?.message ?? "Could not save the changes");
      return false;
    }

    setError("");
    setInterns((list) => list.map((i) => (data[i.id] ? { ...i, ...data[i.id] } : i)));
    // A new weekly target or new dates change how many hours each person has in reserve
    internConfigApi.listInterns().then(({ data: fresh, error: listError }) => !listError && setInterns(fresh));
    return true;
  }

  return { interns, loading, error, updateInterns };
}
