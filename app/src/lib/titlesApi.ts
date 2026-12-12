import { MAX_TITLE_LENGTH } from "../features/titles/mockData";
import type { DirectoryPerson, MemberProfile, MyGroupChat, MyTeam, Title, TitleMember, TitleWithCount } from "../features/titles/types";
import type { Certificate, Education, Job } from "../features/profile/types";
import { toPaymentInfo } from "./authApi";
import { NOT_SIGNED_IN, dbError, fail, fromJson, myId, type Result } from "./db";
import { avatarUrls, loadPeople, type Person } from "./directory";
import { changed } from "./live";
import { supabaseClient } from "./supabaseClient";

type TitleRow = { id: string; name: string; created_at: string };
const toTitle = (t: TitleRow): Title => ({ id: t.id, name: t.name, createdAt: t.created_at });

/** Every title, by id (other APIs use it for title names) */
export async function loadTitles(): Promise<Map<string, Title>> {
  const { data } = await supabaseClient.from("titles").select("id, name, created_at");
  return new Map((data ?? []).map((t) => [t.id, toTitle(t)]));
}

/** Name of a title id, or "" */
export const titleNameIn = (titles: Map<string, Title>, titleId: string | null | undefined) => (titleId && titles.get(titleId)?.name) || "";

/** Holds a title (admins never do) */
const isMemberOf = (p: Person, titleId: string) => p.titleId === titleId && p.role !== null && p.role !== "admin";

/** People as the Organization/Team page lists them, with their photos */
async function toMembers(people: Person[], meId: string): Promise<TitleMember[]> {
  const photos = await avatarUrls(people.map((p) => p.avatarPath));
  return people
    .map((p) => ({
      id: p.id,
      name: p.name,
      email: p.email,
      role: p.role ?? "intern",
      department: p.department,
      hasProfile: p.hasProfile,
      isMe: p.id === meId,
      ...(p.avatarPath && photos.has(p.avatarPath) && { avatarUrl: photos.get(p.avatarPath) }),
    }))
    .sort((a, b) => Number(b.isMe) - Number(a.isMe) || a.name.localeCompare(b.name));
}

/** Trimmed name, or why it can't be used (`exceptId` = the title being renamed) */
async function checkName(raw: string, exceptId?: string): Promise<{ name: string } | { error: ReturnType<typeof fail> }> {
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name) return { error: fail("Enter a title name") };
  if (name.length > MAX_TITLE_LENGTH) return { error: fail(`Keep the title under ${MAX_TITLE_LENGTH} characters`) };

  const titles = await loadTitles();
  const taken = [...titles.values()].some((t) => t.id !== exceptId && t.name.toLowerCase() === name.toLowerCase());
  if (taken) return { error: fail(`"${name}" already exists`, 409) };
  return { name };
}

/** Every title, sorted by name, with how many accounts hold it */
async function listTitles(): Promise<Result<TitleWithCount[]>> {
  const [{ data, error }, people] = await Promise.all([
    supabaseClient.from("titles").select("id, name, created_at").order("name"),
    loadPeople().catch(() => new Map<string, Person>()),
  ]);
  if (error) return { data: [], error: dbError(error) };
  const all = [...people.values()];
  return {
    data: (data ?? []).map((t) => ({ ...toTitle(t), memberCount: all.filter((p) => isMemberOf(p, t.id)).length })),
    error: null,
  };
}

/** Admin only: adds a title; a trigger creates its group chat */
async function createTitle(rawName: string): Promise<Result<TitleWithCount | null>> {
  const checked = await checkName(rawName);
  if ("error" in checked) return { data: null, error: checked.error };

  const { data, error } = await supabaseClient.from("titles").insert({ name: checked.name }).select("id, name, created_at").single();
  if (error) return { data: null, error: error.code === "23505" ? fail(`"${checked.name}" already exists`, 409) : dbError(error) };
  changed("titles");
  return { data: { ...toTitle(data), memberCount: 0 }, error: null };
}

/** Admin only: renames a title; its members and group chat follow because they use the id */
async function renameTitle(id: string, rawName: string): Promise<Result<Title | null>> {
  const checked = await checkName(rawName, id);
  if ("error" in checked) return { data: null, error: checked.error };

  const { data, error } = await supabaseClient.from("titles").update({ name: checked.name }).eq("id", id).select("id, name, created_at").single();
  if (error) return { data: null, error: error.code === "23505" ? fail(`"${checked.name}" already exists`, 409) : dbError(error) };
  changed("titles");
  return { data: toTitle(data), error: null };
}

/** The title's group chat id (only its members can read it) */
async function groupChatId(titleId: string) {
  const { data } = await supabaseClient.from("conversations").select("id").eq("kind", "title_group").eq("title_id", titleId).maybeSingle();
  return data?.id ?? null;
}

/** The signed-in user's title, department, group chat and everyone sharing the title */
async function getMyTeam(): Promise<Result<MyTeam>> {
  const meId = await myId();
  const empty: MyTeam = { title: null, department: "", chatId: null, members: [] };
  if (!meId) return { data: empty, error: NOT_SIGNED_IN };

  const [people, titles] = await Promise.all([loadPeople(), loadTitles()]);
  const me = people.get(meId);
  if (!me) return { data: empty, error: NOT_SIGNED_IN };

  const title = me.role !== "admin" && me.titleId ? titles.get(me.titleId) : undefined;
  if (!title) return { data: { ...empty, department: me.department }, error: null };

  const members = await toMembers(
    [...people.values()].filter((p) => isMemberOf(p, title.id)),
    meId,
  );
  return { data: { title, department: me.department, chatId: await groupChatId(title.id), members }, error: null };
}

/** Admin only: everyone with the given title (admins aren't in title group chats, so no chat id) */
async function getTeam(titleId: string): Promise<Result<MyTeam>> {
  const meId = await myId();
  const empty: MyTeam = { title: null, department: "", chatId: null, members: [] };
  if (!meId) return { data: empty, error: NOT_SIGNED_IN };

  const [people, titles] = await Promise.all([loadPeople(), loadTitles()]);
  if (people.get(meId)?.role !== "admin") return { data: empty, error: fail("Only admins can browse every title", 403) };

  const title = titles.get(titleId);
  if (!title) return { data: empty, error: fail("Title not found", 404) };

  const members = await toMembers(
    [...people.values()].filter((p) => isMemberOf(p, title.id)),
    meId,
  );
  return { data: { title, department: "", chatId: null, members }, error: null };
}

/** Every admin account: everyone can see who the admins are and message them */
async function listAdmins(): Promise<Result<TitleMember[]>> {
  const meId = await myId();
  if (!meId) return { data: [], error: NOT_SIGNED_IN };
  const people = await loadPeople();
  return {
    data: await toMembers(
      [...people.values()].filter((p) => p.role === "admin"),
      meId,
    ),
    error: null,
  };
}

/**
 * Someone's profile as the Organization/Team page shows it. RLS decides what comes back:
 * admins see anyone (payment included), everyone else only their own title's members.
 */
async function getMemberProfile(userId: string): Promise<Result<MemberProfile | null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };

  const [people, titles] = await Promise.all([loadPeople(), loadTitles()]);
  const me = people.get(meId);
  const user = people.get(userId);
  if (!me || !user || !user.titleId || user.role === null || user.role === "admin") {
    return { data: null, error: fail("Profile not found", 404) };
  }
  if (me.role !== "admin" && me.titleId !== user.titleId) {
    return { data: null, error: fail("You can only view profiles on your own team", 403) };
  }

  const [details, payment, [member]] = await Promise.all([
    supabaseClient.from("profile_details").select("*").eq("id", userId).maybeSingle(),
    me.role === "admin" ? supabaseClient.from("payment_details").select("*").eq("user_id", userId).maybeSingle() : Promise.resolve({ data: null }),
    toMembers([user], meId),
  ]);
  if (details.error) return { data: null, error: dbError(details.error) };
  const d = details.data;
  const pay = toPaymentInfo(payment.data);

  return {
    data: {
      ...member,
      preferredName: user.preferredName,
      phone: d?.phone ?? "",
      titleName: titleNameIn(titles, user.titleId),
      skills: d?.skills ?? [],
      languages: d?.languages ?? [],
      education: fromJson<Education[]>(d?.education ?? []),
      certificates: fromJson<Certificate[]>(d?.certificates ?? []),
      jobs: fromJson<Job[]>(d?.jobs ?? []),
      ...(pay && { payment: pay }),
    },
    error: null,
  };
}

/** Everyone you can find in the top-bar search (activated accounts, not you), by name */
async function listPeople(): Promise<Result<DirectoryPerson[]>> {
  const meId = await myId();
  if (!meId) return { data: [], error: NOT_SIGNED_IN };

  const [people, titles] = await Promise.all([loadPeople(), loadTitles()]);
  const me = people.get(meId);
  if (!me) return { data: [], error: NOT_SIGNED_IN };

  const list = [...people.values()]
    .filter((p) => p.id !== meId && p.role !== null)
    .map((p): DirectoryPerson => {
      const hasTitle = !!p.titleId && p.role !== "admin";
      return {
        id: p.id,
        name: p.name,
        email: p.email,
        role: p.role ?? "intern",
        titleId: hasTitle ? p.titleId : null,
        titleName: hasTitle ? titleNameIn(titles, p.titleId) : "",
        canViewProfile: hasTitle && (me.role === "admin" || me.titleId === p.titleId),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  return { data: list, error: null };
}

/** Group chats the signed-in user belongs to: the one for their title */
async function listMyGroupChats(): Promise<Result<MyGroupChat[]>> {
  const meId = await myId();
  if (!meId) return { data: [], error: NOT_SIGNED_IN };

  const [people, titles] = await Promise.all([loadPeople(), loadTitles()]);
  const me = people.get(meId);
  if (!me || me.role === "admin" || !me.titleId) return { data: [], error: null };

  const title = titles.get(me.titleId);
  const { data: chat } = await supabaseClient
    .from("conversations")
    .select("id, created_at")
    .eq("kind", "title_group")
    .eq("title_id", me.titleId)
    .maybeSingle();
  if (!title || !chat) return { data: [], error: null };

  const members = [...people.values()].filter((p) => isMemberOf(p, title.id)).map((p) => ({ id: p.id, name: p.name }));
  return { data: [{ id: chat.id, name: title.name, createdAt: chat.created_at, members }], error: null };
}

export const titlesApi = { listTitles, createTitle, renameTitle, getMyTeam, getTeam, listAdmins, getMemberProfile, listPeople, listMyGroupChats };
