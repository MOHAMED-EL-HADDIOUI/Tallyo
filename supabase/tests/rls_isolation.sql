-- ============================================================================
-- Manual RLS isolation test — run in the Supabase SQL editor BEFORE any
-- customer data exists. Automate with a local Supabase stack in CI later.
-- ============================================================================

begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"<USER_A_UUID>","role":"authenticated"}';

-- user A sees only their own account's rows
select count(*) from public.estimates;                       -- only account A's rows
select count(*) from public.estimates
  where account_id = '<ACCOUNT_B_UUID>';                     -- MUST return 0
select count(*) from public.price_items
  where account_id = '<ACCOUNT_B_UUID>';                     -- MUST return 0

-- user A can append a payment to their OWN account, but not to B's
-- (insert with account_id = ACCOUNT_B must fail with RLS violation)
select count(*) from public.payments
  where account_id = '<ACCOUNT_B_UUID>';                     -- MUST return 0

-- user A cannot write into account B (insert must fail with RLS violation)
-- insert into public.estimates (account_id, title) values ('<ACCOUNT_B_UUID>', 'x');  -- expect ERROR

rollback;

-- repeat with USER_B_UUID / ACCOUNT_A_UUID to check the other direction
