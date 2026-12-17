-- Roadmap rows: plans sharing a track (e.g. "정보처리산업기사 (제1회)") render as bars on one row.
alter table public.study_plans
  add column track text check (track is null or char_length(track) between 1 and 40);
