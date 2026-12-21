// The shapes the backend's JSON API returns.

export type Stage = "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type ContactStatus = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email" | "stage_change";

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  contact_count: number;
  open_deal_count: number;
  open_value: number;
}

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: ContactStatus;
  created_at: string;
  updated_at: string;
}

export interface Deal {
  id: number;
  name: string;
  organization_id: number;
  organization_name: string;
  contact_id: number | null;
  contact_name: string | null;
  stage: Stage;
  value: number;
  probability: number;
  probability_manual: boolean;
  close_date: string | null;
  position: number;
  expected: number;
  late: boolean;
  created_at: string;
  updated_at: string;
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[];
  deals: Deal[];
}

export interface ContactDetail extends Contact {
  organization: { id: number; name: string } | null;
  deals: Deal[];
}

export interface ActivityRecord {
  kind: "contact" | "deal";
  id: number;
  name: string;
  organization_name: string | null;
}

export interface Activity {
  id: number;
  type: ActivityType;
  contact_id: number | null;
  deal_id: number | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  from_stage: Stage | null;
  to_stage: Stage | null;
  created_at: string;
  record: ActivityRecord;
}

export interface MonthFigures {
  month: string;
  revenue_won: number;
  won: number;
  lost: number;
}

export interface FunnelStage {
  stage: Stage;
  label: string;
  count: number;
  value: number;
  expected: number;
}

export interface Dashboard {
  today: string;
  key_figures: {
    won_this_month: number;
    won_last_month: number;
    won_change_percent: number | null;
    open_value: number;
    open_count: number;
    expected_revenue: number;
    deals_won_this_month: number;
    deals_closed_this_month: number;
    overdue_follow_ups: number;
    follow_ups_due_this_week: number;
  };
  series: MonthFigures[];
  totals_12_months: { revenue_won: number; won: number; lost: number };
  funnel: FunnelStage[];
  follow_ups: { overdue: Activity[]; upcoming: Activity[] };
  recent_activity: Activity[];
}

export interface OrganizationImpact {
  contacts: number;
  deals: number;
  activities: number;
}

export interface ContactImpact {
  activities: number;
  deals_unlinked: number;
}

export interface DealImpact {
  activities: number;
}
