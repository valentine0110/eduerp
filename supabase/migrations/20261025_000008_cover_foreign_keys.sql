-- Add a covering B-tree index for public-schema foreign keys that do not already
-- have an index beginning with the same column sequence. Safe to re-run.
-- The migration is metadata-driven so schema extensions do not need hardcoded IDs.
begin;

do $$
declare
  fk record;
  column_list text;
  index_name text;
begin
  for fk in
    select
      c.conrelid,
      c.conkey,
      c.conname,
      n.nspname as schema_name,
      t.relname as table_name
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where c.contype = 'f'
      and n.nspname = 'public'
      and not exists (
        select 1
        from pg_index i
        join pg_class index_relation on index_relation.oid = i.indexrelid
        join pg_am access_method on access_method.oid = index_relation.relam
        where i.indrelid = c.conrelid
          and i.indisvalid
          and i.indisready
          and i.indpred is null
          and access_method.amname = 'btree'
          and (
            select array_agg(k.attnum order by k.ordinality)
            from unnest(i.indkey::smallint[]) with ordinality as k(attnum, ordinality)
            where k.ordinality <= cardinality(c.conkey)
          ) = c.conkey
      )
  loop
    select string_agg(format('%I', a.attname), ', ' order by k.ordinality)
      into column_list
    from unnest(fk.conkey) with ordinality as k(attnum, ordinality)
    join pg_attribute a
      on a.attrelid = fk.conrelid and a.attnum = k.attnum;

    -- Keep names below PostgreSQL's 63-byte identifier limit while avoiding
    -- collisions when table/constraint names are long.
    index_name := left('ix_' || fk.table_name || '_' || fk.conname, 54)
      || '_' || substr(md5(fk.schema_name || '.' || fk.table_name || '.' || fk.conname), 1, 8);

    execute format(
      'create index if not exists %I on %I.%I (%s)',
      index_name, fk.schema_name, fk.table_name, column_list
    );
  end loop;
end
$$;

commit;
