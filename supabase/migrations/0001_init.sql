-- ============================================================================
-- Tallyo — initial schema, RLS and storage (Database layer).
-- Money is stored as integer cents. Every tenant table carries account_id and
-- Row-Level Security enforces isolation in the database, not in app code.
-- Apply with: npx supabase db push
-- ============================================================================

-- ============ helpers ============
create schema if not exists private;
grant usage on schema private to authenticated;

-- ============ tenants ============
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  trade text not null default 'general',
  currency char(3) not null default 'USD',
  tax_rate_bps integer not null default 0 check (tax_rate_bps between 0 and 10000),
  default_deposit_pct integer not null default 30 check (default_deposit_pct between 0 and 100),
  stripe_account_id text,
  plan text not null default 'free' check (plan in ('free','solo','team','pro')),
  created_at timestamptz not null default now()
);

create table public.memberships (
  account_id uuid not null references public.accounts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member')),
  created_at timestamptz not null default now(),
  primary key (account_id, user_id)
);
create index on public.memberships (user_id);

-- ============ membership helpers (security definer, non-exposed schema) ============
create or replace function private.is_member(_account uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.account_id = _account and m.user_id = (select auth.uid())
  );
$$;

create or replace function private.has_role(_account uuid, _roles text[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.account_id = _account and m.user_id = (select auth.uid()) and m.role = any(_roles)
  );
$$;

grant execute on function private.is_member(uuid) to authenticated;
grant execute on function private.has_role(uuid, text[]) to authenticated;

-- ============ business tables ============
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  name text not null,
  email text, phone text, address text, notes text,
  created_at timestamptz not null default now()
);

create table public.price_items (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  sku text,
  name text not null,
  category text,
  unit text not null default 'ea',
  unit_cost_cents integer check (unit_cost_cents >= 0),
  unit_price_cents integer not null check (unit_price_cents >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.estimates (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  number text not null default upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 6)),
  title text not null,
  status text not null default 'draft' check (status in ('draft','sent','accepted','declined','expired')),
  currency char(3) not null default 'USD',
  tax_rate_bps integer not null default 0,
  deposit_pct integer not null default 0 check (deposit_pct between 0 and 100),
  subtotal_cents integer not null default 0,
  tax_cents integer not null default 0,
  total_cents integer not null default 0,
  version integer not null default 1,
  valid_until date,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  accepted_at timestamptz
);

create table public.estimate_lines (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  estimate_id uuid not null references public.estimates(id) on delete cascade,
  position integer not null default 0,
  price_item_id uuid references public.price_items(id) on delete set null,
  description text not null,
  quantity numeric(12,3) not null check (quantity > 0),
  unit text not null default 'ea',
  unit_price_cents integer,                       -- null = "needs price" (AI could not match)
  source text not null default 'manual' check (source in ('manual','catalog','ai')),
  confidence numeric(3,2)
);

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  estimate_id uuid not null references public.estimates(id) on delete cascade,
  public_token text not null unique default encode(gen_random_bytes(24), 'hex'),  -- 192-bit, unguessable
  expires_at timestamptz,
  viewed_at timestamptz,
  accepted_at timestamptz,
  accepted_name text,
  accepted_ip text,
  created_at timestamptz not null default now()
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  estimate_id uuid references public.estimates(id) on delete set null,
  number text not null default upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 6)),
  status text not null default 'unpaid' check (status in ('unpaid','partial','paid','void')),
  total_cents integer not null,
  due_date date,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  invoice_id uuid references public.invoices(id) on delete set null,
  amount_cents integer not null check (amount_cents > 0),
  method text not null default 'stripe' check (method in ('stripe','manual')),
  stripe_payment_intent_id text unique,          -- unique = webhook idempotency
  created_at timestamptz not null default now()
);

create table public.audit_events (
  id bigint generated always as identity primary key,
  account_id uuid not null references public.accounts(id) on delete cascade,
  actor_id uuid,
  entity text not null,
  entity_id uuid,
  action text not null,
  diff jsonb,
  created_at timestamptz not null default now()
);

create table public.ai_runs (
  id bigint generated always as identity primary key,
  account_id uuid not null references public.accounts(id) on delete cascade,
  user_id uuid,
  kind text not null default 'estimate_draft',
  model text,
  input_tokens integer, output_tokens integer,
  latency_ms integer,
  status text not null default 'ok',
  created_at timestamptz not null default now()
);

-- useful indexes
create index on public.customers (account_id, created_at desc);
create index on public.price_items (account_id, name);
create index on public.estimates (account_id, created_at desc);
create index on public.estimate_lines (estimate_id, position);
create index on public.proposals (account_id, estimate_id);
create index on public.invoices (account_id, status);
create index on public.ai_runs (account_id, created_at desc);

-- ============ lock estimate lines once the estimate is no longer a draft ============
create or replace function private.block_line_edits()
returns trigger language plpgsql set search_path = '' as $$
declare _status text;
begin
  select status into _status from public.estimates
   where id = coalesce(new.estimate_id, old.estimate_id);
  if _status is not null and _status <> 'draft' then
    raise exception 'estimate is locked (status=%)', _status;
  end if;
  return coalesce(new, old);
end $$;

create trigger estimate_lines_lock
before insert or update or delete on public.estimate_lines
for each row execute function private.block_line_edits();

-- ============ invoice payment integrity (status cannot bypass payments) ============
-- An invoice may only become 'paid' when recorded payments cover the total,
-- and a paid invoice's status is immutable. On insert, only 'unpaid'/'void'
-- are allowed (no payments can exist yet for a new invoice).
create or replace function private.enforce_invoice_payment()
returns trigger language plpgsql set search_path = '' as $$
declare _paid_cents integer;
begin
  if tg_op = 'INSERT' then
    if new.status in ('paid', 'partial') then
      raise exception 'new invoice % must start unpaid/void, not %', new.id, new.status;
    end if;
  else
    if new.status = 'paid' and old.status <> 'paid' then
      select coalesce(sum(amount_cents), 0) into _paid_cents
        from public.payments
       where invoice_id = new.id and account_id = new.account_id;
      if _paid_cents < new.total_cents then
        raise exception 'invoice % cannot be marked paid: payments % < total %', new.id, _paid_cents, new.total_cents;
      end if;
    end if;
    if old.status = 'paid' and new.status <> 'paid' then
      raise exception 'paid invoices are immutable (cannot change status to %)', new.status;
    end if;
  end if;
  return new;
end $$;

create trigger invoices_paid_integrity
before insert or update on public.invoices
for each row execute function private.enforce_invoice_payment();

-- ============ account creation (the only way to create a tenant) ============
create or replace function public.create_account(_name text, _trade text default 'general')
returns uuid language plpgsql security definer set search_path = '' as $$
declare _id uuid;
begin
  if (select auth.uid()) is null then raise exception 'not authenticated'; end if;
  insert into public.accounts (name, trade) values (_name, _trade) returning id into _id;
  insert into public.memberships (account_id, user_id, role) values (_id, (select auth.uid()), 'owner');
  return _id;
end $$;

revoke execute on function public.create_account(text, text) from public, anon;
grant execute on function public.create_account(text, text) to authenticated;

-- ============ Row-Level Security ============
alter table public.accounts enable row level security;
alter table public.memberships enable row level security;

create policy accounts_select on public.accounts for select to authenticated
  using (private.is_member(id));
create policy accounts_update on public.accounts for update to authenticated
  using (private.has_role(id, array['owner','admin']))
  with check (private.has_role(id, array['owner','admin']));

create policy memberships_select on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) or private.is_member(account_id));

-- standard tenant tables: members read/write, only owner/admin delete
do $$
declare t text;
begin
  foreach t in array array['customers','price_items','estimates','estimate_lines','proposals','invoices'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (private.is_member(account_id))', t||'_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (private.is_member(account_id))', t||'_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (private.is_member(account_id)) with check (private.is_member(account_id))', t||'_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (private.has_role(account_id, array[''owner'',''admin'']))', t||'_delete', t);
  end loop;
end $$;

-- payments: members can read and append (manual "mark paid" runs as the user);
-- the Stripe webhook writes via the secret key, which bypasses RLS.
alter table public.payments enable row level security;
create policy payments_select on public.payments for select to authenticated
  using (private.is_member(account_id));
-- Client-side inserts are MANUAL payments only: Stripe rows are written by the
-- webhook through the secret key (which bypasses RLS), so method='stripe' can
-- never be forged from a client. The invoice must belong to the same account.
create policy payments_insert on public.payments for insert to authenticated
  with check (
    private.is_member(account_id)
    and method = 'manual'
    and stripe_payment_intent_id is null
    and exists (
      select 1 from public.invoices i
      where i.id = payments.invoice_id
        and i.account_id = payments.account_id
    )
  );

-- audit + AI logs: members can read and append, nobody can edit or delete
alter table public.audit_events enable row level security;
create policy audit_select on public.audit_events for select to authenticated using (private.is_member(account_id));
create policy audit_insert on public.audit_events for insert to authenticated with check (private.is_member(account_id));

alter table public.ai_runs enable row level security;
create policy ai_runs_select on public.ai_runs for select to authenticated using (private.is_member(account_id));
create policy ai_runs_insert on public.ai_runs for insert to authenticated with check (private.is_member(account_id));

-- ============ Storage: private bucket, tenant-scoped paths ============
-- File path convention: {account_id}/{estimate_id}/{filename}
insert into storage.buckets (id, name, public)
values ('captures', 'captures', false)
on conflict (id) do nothing;

create policy captures_tenant_rw on storage.objects for all to authenticated
  using (bucket_id = 'captures' and private.is_member(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'captures' and private.is_member(((storage.foldername(name))[1])::uuid));
