-- Additive: old clients keep working, existing cards keep their chosen theme.
alter table public.qard_appearance
  add column if not exists ornament text not null default 'none'
  check (ornament in ('none','flame','aster','spark','stellar','silk','lace','branch','scroll','orbit','ribbon','roots','weave'));
