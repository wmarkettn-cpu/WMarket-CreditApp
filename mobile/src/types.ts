export type ClientSummary = {
  id: string;
  name: string;
  phone: string;
  note: string;
  created_at: string;
  total_achats: number;
  total_avance: number;
  reste: number;
  credits_count: number;
  last_reminder_at: string | null;
};

export type AdvanceItem = {
  id: string;
  amount: number;
  date: string;
  note: string;
  global_payment: boolean;
};

export type CreditItem = {
  id: string;
  article: string;
  price: number;
  date: string;
  total_avance: number;
  reste: number;
  paid: boolean;
  advances: AdvanceItem[];
};

export type ClientDetail = ClientSummary & { credits: CreditItem[] };

export type EventType =
  | "client_created"
  | "client_edited"
  | "client_deleted"
  | "credit_added"
  | "credit_edited"
  | "credit_deleted"
  | "advance_added"
  | "advance_deleted"
  | "reminder_sent";

export type EventItem = {
  id: string;
  client_id: string;
  client_name: string;
  type: EventType;
  article: string;
  credit_id: string;
  amount: number;
  details: string;
  date: string;
  created_at: string;
};

export type Dashboard = {
  reminders_due: number;
  reminders_no_phone: number;
  total_reste: number;
  clients_with_debt: number;
  clients_count: number;
  month_collections: number;
  monthly: { month: string; total: number }[];
  top_debtors: { id: string; name: string; phone: string; reste: number }[];
  recent_events: EventItem[];
};

export type ReminderItem = {
  id: string;
  name: string;
  phone: string;
  reste: number;
  oldest_date: string;
  age_days: number;
  last_reminder_at: string | null;
};

export type Reminders = { min_days: number; due: ReminderItem[]; no_phone: ReminderItem[] };

export type ShopSettings = { shop_name: string; d17_number: string };
