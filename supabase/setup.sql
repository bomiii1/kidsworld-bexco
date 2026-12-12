-- =====================================================================
-- 상상체험 키즈월드 · Supabase 설정
-- Supabase 대시보드 > SQL Editor 에 전체를 붙여넣고 Run 하세요.
-- 여러 번 실행해도 안전합니다.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- 1. 관리자 목록
--    Authentication > Users 에서 만든 계정 중, 여기 등록된 계정만 관리자입니다.
-- ---------------------------------------------------------------------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

drop policy if exists "admins: read self" on public.admins;
create policy "admins: read self" on public.admins
  for select to authenticated using (user_id = auth.uid());

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------
-- 2. 사이트 콘텐츠 (시즌·기구·문구 등) — 한 줄짜리 JSON
--    누구나 읽기 / 관리자만 쓰기
-- ---------------------------------------------------------------------
create table if not exists public.site_content (
  id         int primary key default 1 check (id = 1),
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.site_content enable row level security;

drop policy if exists "content: public read" on public.site_content;
create policy "content: public read" on public.site_content
  for select using (true);

drop policy if exists "content: admin insert" on public.site_content;
create policy "content: admin insert" on public.site_content
  for insert to authenticated with check (public.is_admin());

drop policy if exists "content: admin update" on public.site_content;
create policy "content: admin update" on public.site_content
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 3. Q&A
--    방문자는 테이블에 직접 접근할 수 없고, 아래 함수로만 쓰고 읽습니다.
--    (비밀글 내용·비밀번호 해시가 새어나가지 않도록)
-- ---------------------------------------------------------------------
create table if not exists public.qna (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 20),
  category    text not null default '일반' check (char_length(category) between 1 and 20),
  title       text not null check (char_length(title) between 1 and 80),
  body        text not null check (char_length(body) between 1 and 2000),
  secret      boolean not null default false,
  pw_hash     text not null,
  answer      text not null default '',
  answered_at timestamptz,
  hidden      boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists qna_created_at_idx on public.qna (created_at desc);
alter table public.qna enable row level security;

drop policy if exists "qna: admin all" on public.qna;
create policy "qna: admin all" on public.qna
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 이름 가리기: 홍길동 → 홍*동
create or replace function public.mask_name(n text)
returns text language sql immutable as $$
  select case
    when char_length(n) <= 1 then n
    when char_length(n) = 2 then left(n, 1) || '*'
    else left(n, 1) || repeat('*', char_length(n) - 2) || right(n, 1)
  end;
$$;

-- 질문 등록 (비밀번호는 서버에서 bcrypt 로 저장)
create or replace function public.qna_create(
  p_name text, p_category text, p_title text, p_body text, p_secret boolean, p_password text
)
returns uuid
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  new_id uuid;
begin
  if coalesce(char_length(p_password), 0) < 4 then
    raise exception '비밀번호는 4자 이상이어야 합니다';
  end if;
  -- 도배 방지: 전체 1분 30건 제한
  if (select count(*) from public.qna where created_at > now() - interval '1 minute') >= 30 then
    raise exception '잠시 후 다시 시도해주세요';
  end if;
  insert into public.qna (name, category, title, body, secret, pw_hash)
  values (trim(p_name), coalesce(nullif(trim(p_category), ''), '일반'), trim(p_title), trim(p_body),
          coalesce(p_secret, false), crypt(p_password, gen_salt('bf')))
  returning id into new_id;
  return new_id;
end;
$$;

-- 게시판 목록 (비밀글은 제목·내용·답변을 가림)
create or replace function public.qna_list()
returns table (
  id uuid, name text, category text, title text, body text, secret boolean,
  answered boolean, answer text, answered_at timestamptz, created_at timestamptz
)
language sql stable security definer
set search_path = public
as $$
  select q.id, public.mask_name(q.name), q.category,
         case when q.secret then '비밀글입니다' else q.title end,
         case when q.secret then '' else q.body end,
         q.secret,
         q.answer <> '',
         case when q.secret then '' else q.answer end,
         q.answered_at, q.created_at
  from public.qna q
  where not q.hidden
  order by q.created_at desc
  limit 300;
$$;

-- 글 하나 보기 (비밀글은 비밀번호가 맞을 때만)
create or replace function public.qna_get(p_id uuid, p_password text default null)
returns table (
  id uuid, name text, category text, title text, body text, secret boolean,
  answered boolean, answer text, answered_at timestamptz, created_at timestamptz
)
language sql stable security definer
set search_path = public, extensions
as $$
  select q.id, public.mask_name(q.name), q.category, q.title, q.body, q.secret,
         q.answer <> '', q.answer, q.answered_at, q.created_at
  from public.qna q
  where q.id = p_id
    and not q.hidden
    and (not q.secret or (p_password is not null and q.pw_hash = crypt(p_password, q.pw_hash)));
$$;

-- 권한: 방문자(anon)는 함수만 실행
revoke all on public.qna from anon;
revoke all on public.admins from anon;
grant execute on function public.qna_create(text, text, text, text, boolean, text) to anon, authenticated;
grant execute on function public.qna_list() to anon, authenticated;
grant execute on function public.qna_get(uuid, text) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- =====================================================================
-- 4. 관리자 등록 (계정 만든 뒤 이메일만 바꿔서 실행)
--    Authentication > Users > Add user 로 이메일/비밀번호 계정을 먼저 만드세요.
-- =====================================================================
-- insert into public.admins (user_id)
-- select id from auth.users where email = '관리자이메일@example.com'
-- on conflict do nothing;
