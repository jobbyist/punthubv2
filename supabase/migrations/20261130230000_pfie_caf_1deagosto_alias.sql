create or replace function private.pfie_team_match_key(p_name text)
returns text
language plpgsql
immutable
parallel safe
set search_path = pg_catalog, public, private, pg_temp
as $$
declare
  v_name text;
begin
  if p_name is null or btrim(p_name) = '' then return null; end if;
  v_name := lower(btrim(p_name));
  v_name := translate(v_name,
    'áàâäãåéèêëíìîïóòôöõúùûüçñ',
    'aaaaaaeeeeiiiiooooouuuucn');
  v_name := replace(v_name, '.', '');
  v_name := replace(v_name, '&', ' and ');
  v_name := regexp_replace(v_name, '[^a-z0-9]+', ' ', 'g');
  v_name := ' ' || v_name || ' ';
  v_name := regexp_replace(v_name, ' (fc|afc|cf|sc|ac|the|club|football) ', ' ', 'g');
  v_name := btrim(regexp_replace(v_name, '\s+', ' ', 'g'));

  return case v_name
    when 'far rabat' then 'royal armed forces'
    when 'as far rabat' then 'royal armed forces'
    when 'far de rabat' then 'royal armed forces'
    when 'as far' then 'royal armed forces'
    when '1 de agosto' then 'primeiro de agosto'
    when 'wolves' then 'wolverhampton wanderers'
    when 'blackburn' then 'blackburn rovers'
    when 'preston' then 'preston north end'
    when 'norwich' then 'norwich city'
    when 'bolton' then 'bolton wanderers'
    when 'derby' then 'derby county'
    when 'cardiff' then 'cardiff city'
    when 'qpr' then 'queens park rangers'
    when 'west brom' then 'west bromwich albion'
    when 'man city' then 'manchester city'
    when 'man utd' then 'manchester united'
    when 'manchester utd' then 'manchester united'
    when 'man united' then 'manchester united'
    when 'spurs' then 'tottenham hotspur'
    when 'swansea' then 'swansea city'
    when 'stoke' then 'stoke city'
    when 'birmingham' then 'birmingham city'
    when 'sheffield utd' then 'sheffield united'
    when 'nottm forest' then 'nottingham forest'
    else v_name
  end;
end;
$$;
