-- Invoice payment reminders (v1): the daily cron emails overdue invoices,
-- at most one reminder per invoice per 3 days (tracked here).
alter table public.invoices
  add column if not exists last_reminder_sent_at timestamptz;
