import type { DemoAccount, MockUser, UserRole } from "./types";

// Single source of truth for the mock backend: credentials, role, title and profile live together.
// `role: null` means the account exists but hasn't been activated by an admin yet.
// `mustChangePassword`: still on the admin-given password, so the first login asks for a new one.
// Title ids come from `titles/mockData` SEED_TITLES; admins have no title or department.
const INTERN_2027 = "title-intern-2027";
const NS_ENGINEERING = "title-ns-engineering";
const NS_PRODUCT = "title-ns-product";
const SOC_2026 = "title-soc-2026";

const profile = (name: string, phone: string) => ({ name, preferredName: name.split(" ")[0], phone });

export const MOCK_USERS: MockUser[] = [
  { id: "8f1c2a4e-0001", email: "new@portal.com", password: "new123", role: null, profile: null, titleId: null, department: "", mustChangePassword: true },
  {
    id: "8f1c2a4e-0002",
    email: "admin@portal.com",
    password: "admin123",
    role: "admin",
    profile: profile("Admin User", "555-000-0000"),
    titleId: null,
    department: "",
  },
  // Intern-2027: Maya (first login: profile and password not set yet), Jamie (Intern Leader), Alex and Sam
  { id: "8f1c2a4e-0003", email: "maya@portal.com", password: "maya123", role: "intern", profile: null, titleId: INTERN_2027, department: "Engineering", mustChangePassword: true },
  {
    id: "8f1c2a4e-0005",
    email: "lead@portal.com",
    password: "lead123",
    role: "intern_leader",
    profile: profile("Jamie Tran", "555-000-0005"),
    titleId: INTERN_2027,
    department: "Engineering",
  },
  {
    id: "8f1c2a4e-0006",
    email: "alex.kim@portal.com",
    password: "alex123",
    role: "intern",
    profile: profile("Alex Kim", "555-000-0006"),
    titleId: INTERN_2027,
    department: "Engineering",
  },
  {
    id: "8f1c2a4e-0007",
    email: "sam.lee@portal.com",
    password: "sam123",
    role: "intern",
    profile: profile("Sam Lee", "555-000-0007"),
    titleId: INTERN_2027,
    department: "Design",
  },
  // NorthStar-Engineering: Priya (first login: profile and password not set yet), Nora and Omar
  { id: "8f1c2a4e-0004", email: "priya@portal.com", password: "priya123", role: "northstar", profile: null, titleId: NS_ENGINEERING, department: "Platform", mustChangePassword: true },
  {
    id: "8f1c2a4e-0008",
    email: "nora@portal.com",
    password: "nora123",
    role: "northstar",
    profile: profile("Nora Patel", "555-000-0008"),
    titleId: NS_ENGINEERING,
    department: "Platform",
  },
  {
    id: "8f1c2a4e-0009",
    email: "omar@portal.com",
    password: "omar123",
    role: "northstar",
    profile: profile("Omar Haddad", "555-000-0009"),
    titleId: NS_ENGINEERING,
    department: "Infrastructure",
  },
  // NorthStar-Product: Lucia and Ben
  {
    id: "8f1c2a4e-0010",
    email: "lucia@portal.com",
    password: "lucia123",
    role: "northstar",
    profile: profile("Lucia Gomez", "555-000-0010"),
    titleId: NS_PRODUCT,
    department: "Product Design",
  },
  {
    id: "8f1c2a4e-0011",
    email: "ben@portal.com",
    password: "ben123",
    role: "northstar",
    profile: profile("Ben Carter", "555-000-0011"),
    titleId: NS_PRODUCT,
    department: "Growth",
  },
  // SOC-Scholarship-2026: a made-up scholarship winner who has the award form to fill in
  {
    id: "8f1c2a4e-0012",
    email: "taylor@portal.com",
    password: "taylor123",
    role: "northstar",
    profile: profile("Taylor Brooks", "555-000-0012"),
    titleId: SOC_2026,
    department: "North Star",
  },
];

/** Chips on the sign-in page that fill in a demo account */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  { label: "Admin", email: "admin@portal.com", password: "admin123" },
  { label: "Intern", email: "maya@portal.com", password: "maya123" },
  { label: "NorthStar", email: "priya@portal.com", password: "priya123" },
];

/**
 * The demo accounts don't exist in Supabase, so the chips only show when
 * `VITE_SHOW_DEMO_ACCOUNTS=true` is set for a project where they were created
 */
export const SHOW_DEMO_ACCOUNTS = import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === "true";

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Admin",
  northstar: "NorthStar",
  intern: "Intern",
  intern_leader: "Intern Leader",
};

/** Badge classes per role (border colour is used by the admin role picker) */
export const ROLE_BADGE_CLASSES: Record<UserRole, string> = {
  admin: "border-primary bg-primary/13 text-primary",
  northstar: "border-tertiary bg-tertiary/13 text-tertiary",
  intern: "border-secondary bg-secondary/13 text-secondary",
  intern_leader: "border-amber-600 bg-amber-500/13 text-amber-700",
};
