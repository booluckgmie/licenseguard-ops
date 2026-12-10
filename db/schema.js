// Single source of truth for the database schema (used by api/setup.js and db/setup.mjs).
export const SCHEMA = `
create table if not exists clients (
  client_id           text primary key,
  company_name        text not null,
  contact_name        text not null,
  contact_email       text not null,
  subscription_tier   text not null default 'BASIC' check (subscription_tier in ('BASIC','PRO','ENTERPRISE')),
  subscription_status text not null default 'ACTIVE' check (subscription_status in ('ACTIVE','SUSPENDED')),
  account_manager_tg  text,
  created_at          timestamptz not null default now()
);

create table if not exists licenses (
  license_id     text primary key,
  client_id      text not null references clients(client_id) on delete cascade,
  license_type   text not null,
  authority      text not null,
  license_number text not null,
  expiry_date    date not null,
  renewal_status text not null default 'PENDING' check (renewal_status in ('PENDING','RENEWAL_IN_PROGRESS','RENEWED')),
  alerts_sent    text[] not null default '{}',
  created_at     timestamptz not null default now()
);
create index if not exists licenses_client_idx on licenses(client_id);
create index if not exists licenses_expiry_idx on licenses(expiry_date);

create table if not exists notification_log (
  id         bigserial primary key,
  license_id text not null references licenses(license_id) on delete cascade,
  stage      text not null,
  channel    text not null check (channel in ('EMAIL','TELEGRAM')),
  status     text not null,
  detail     text,
  created_at timestamptz not null default now()
);
`;

export const statements = () =>
  SCHEMA.split(';')
    .map((s) => s.trim())
    .filter(Boolean);
