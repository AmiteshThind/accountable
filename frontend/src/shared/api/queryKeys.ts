export const queryKeys = {
  organizations: ["organizations"] as const,
  organization: (id: number) => ["organizations", id] as const,
  contacts: ["contacts"] as const,
  contact: (id: number) => ["contacts", id] as const,
  deals: ["deals"] as const,
  deal: (id: number) => ["deals", id] as const,
  timeline: (kind: "contact" | "deal", id: number) => ["timeline", kind, id] as const,
  dashboard: ["dashboard"] as const,
  impact: (kind: string, id: number) => ["impact", kind, id] as const,
};
