/** Fictional people for local demos. The seed script creates them and refuses to run against a hosted project by default. */
export const DEMO_PASSWORD = "Brindlewick-demo-2026";
export const DEMO_USERS = [
  { email: "nadia@brindlewick.example", name: "Nadia Brandt", role: "admin", title: "Chief Operating Officer", department: "Management" },
  { email: "tomas@brindlewick.example", name: "Tomas Okafor", role: "manager", title: "Head of Growth", department: "Management" },
  { email: "priya@brindlewick.example", name: "Priya Raman", role: "sales", title: "Senior Closer", department: "Sales" },
  { email: "leo@brindlewick.example", name: "Leo Fontaine", role: "sales", title: "Closer", department: "Sales" },
  { email: "marcus@brindlewick.example", name: "Marcus Webb", role: "sales", title: "Closer", department: "Sales" },
  { email: "hana@brindlewick.example", name: "Hana Sato", role: "sales", title: "Closer", department: "Sales" },
  { email: "elif@brindlewick.example", name: "Elif Kaya", role: "marketing", title: "Media Buyer", department: "Marketing" },
  { email: "jonas@brindlewick.example", name: "Jonas Lind", role: "marketing", title: "Tracking Specialist", department: "Marketing" },
  { email: "ruby@brindlewick.example", name: "Ruby Castellan", role: "employee", title: "Account Coordinator", department: "Client Services" },
  { email: "owen@brindlewick.example", name: "Owen Hart", role: "employee", title: "Designer", department: "Client Services" },
] as const;
/** One account per role, offered on the login page when NEXT_PUBLIC_DEMO_LOGIN is "true". */
export const DEMO_LOGINS = ["admin", "manager", "sales", "marketing", "employee"].map((r) => DEMO_USERS.find((u) => u.role === r)!);
