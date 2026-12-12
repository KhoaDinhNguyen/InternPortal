import { useEffect, useState } from "react";
import { subscribe } from "../../lib/live";
import { titlesApi } from "../../lib/titlesApi";
import type { TitleWithCount } from "./types";

/**
 * The admin-managed title list (with member counts). Refreshes when titles change.
 * `create` / `rename` are admin only and resolve to an error message, or null when saved.
 */
export function useTitles() {
  const [titles, setTitles] = useState<TitleWithCount[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () =>
      titlesApi.listTitles().then(({ data }) => {
        setTitles(data);
        setLoading(false);
      });

    load();
    return subscribe("titles", load);
  }, []);

  /** Recounts members, e.g. after an account was created or moved to another title */
  function reload() {
    titlesApi.listTitles().then(({ data }) => setTitles(data));
  }

  async function create(name: string): Promise<string | null> {
    const { data, error } = await titlesApi.createTitle(name);
    if (error || !data) return error?.message ?? "Could not create the title";
    return null;
  }

  async function rename(id: string, name: string): Promise<string | null> {
    const { data, error } = await titlesApi.renameTitle(id, name);
    if (error || !data) return error?.message ?? "Could not rename the title";
    return null;
  }

  /** Name of a title id, or "" */
  const nameOf = (titleId: string | null | undefined) => titles.find((t) => t.id === titleId)?.name ?? "";

  return { titles, loading, create, rename, reload, nameOf };
}
