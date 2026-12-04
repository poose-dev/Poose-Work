begin;
create table usuarios (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(trim(email))),
  nome text not null,
  senha_hash text,
  tipo text not null check (tipo in ('administrador', 'suporte', 'padrao')),
  status text not null check (status in ('convidado', 'ativo', 'desativado')),
  criado_em timestamptz not null default now(),
  check (status <> 'ativo' or senha_hash is not null)
);

create table credenciais_temporarias (
  token_hash text primary key,
  usuario_id uuid not null references usuarios on delete cascade,
  tipo text not null check (tipo in ('convite', 'recuperacao')),
  senha_hash text not null,
  expira_em timestamptz not null,
  consumido_em timestamptz,
  tentativas integer not null default 0,
  enviado boolean not null default false
);
create unique index credencial_aberta on credenciais_temporarias (usuario_id, tipo)
  where consumido_em is null;

create table sessoes_login (
  token_hash text primary key,
  usuario_id uuid not null references usuarios on delete cascade,
  expira_em timestamptz not null
);
create index sessoes_usuario on sessoes_login (usuario_id);

create table limites_autenticacao (
  chave text primary key,
  expira_em timestamptz not null,
  tentativas integer not null
);

create table auditoria_adm (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid references usuarios on delete set null,
  usuario_alvo_id uuid references usuarios on delete set null,
  acao text not null,
  em timestamptz not null default now()
);
commit;
