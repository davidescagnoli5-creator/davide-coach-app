begin;
-- Step 22: foto vere dei prodotti negli integratori (solo dove la foto manca). Prese dalle pagine dei negozi il 7/12/2026.
create temp table m(k text primary key, img text) on commit drop;
insert into m values
  ('prozis/100-real-hydration-8-sticks','https://static.sscontent.com/thumb/500/500/products/124/v1838681_prozis_100-real-hydration-electrolyte-powder-8-sticks_lemon-lime_newin_flavor.jpg'),
  ('prozis/acido-alfa-lipoico-540-mg-60-capsule','https://static.sscontent.com/thumb/500/500/products/124/v1838539_prozis_alpha-lipoic-acid-540-mg-60-caps_newin.jpg'),
  ('prozis/albion-magnesium-bisglycinate-60-veg-caps','https://static.sscontent.com/thumb/500/500/products/124/v1719822_prozis_albion-magnesium-bisglycinate-60-veg-caps_newin.jpg'),
  ('prozis/magnesio-bisglicinato-albion-60-capsule-vegane','https://static.sscontent.com/thumb/500/500/products/124/v1719822_prozis_albion-magnesium-bisglycinate-60-veg-caps_newin.jpg'),
  ('prozis/b-complex-90-tabs','https://static.sscontent.com/thumb/500/500/products/124/v1740605_prozis_b-complex-90-tabs_newin.jpg'),
  ('prozis/bromelina-1500-mg-60-capsule','https://static.sscontent.com/thumb/500/500/products/124/v1837552_prozis_bromelain-1500-mg-60-caps_newin.jpg'),
  ('prozis/concentrato-di-collagene-90-capsule','https://static.sscontent.com/thumb/500/500/products/124/v1862572_prozis_collagen-concentrate-90-caps_newin.jpg'),
  ('prozis/creatina-creapure-300-g','https://static.sscontent.com/thumb/500/500/products/124/v1790936_prozis_creatine-creapure-300g_natural_newin_flavor.jpg'),
  ('prozis/creatina-monoidrato-300g','https://static.sscontent.com/thumb/500/500/products/124/v1799409_prozis_creatine-monohydrate-300g_newin.jpg'),
  ('prozis/cromo-picolinato-120-capsule','https://static.sscontent.com/thumb/500/500/products/124/v1803879_prozis_chromium-picolinate-120-caps_newin.jpg'),
  ('prozis/chromium-picolinate-120-caps','https://static.sscontent.com/thumb/500/500/products/124/v1803879_prozis_chromium-picolinate-120-caps_newin.jpg'),
  ('prozis/digezyme-160-mg-90-capsule-vegane','https://static.sscontent.com/thumb/500/500/products/124/v1864988_prozis_digezyme-160-mg-90-veg-caps_newin.jpg'),
  ('prozis/digezyme-160-mg-90-veg-caps','https://static.sscontent.com/thumb/500/500/products/124/v1864988_prozis_digezyme-160-mg-90-veg-caps_newin.jpg'),
  ('prozis/essential-multivitamin-90-caps','https://static.sscontent.com/thumb/500/500/products/124/v1623866_prozis_essential-multivitamin-90-caps_newin.jpg'),
  ('prozis/estratto-di-ashwagandha-450-mg-90-capsule-vegetariane','https://static.sscontent.com/thumb/500/500/products/124/v1839063_prozis_ashwagandha-extract-450-mg-90-veg-caps_newin.jpg'),
  ('prozis/estratto-di-ashwagandha-450-mg-90-veg-caps','https://static.sscontent.com/thumb/500/500/products/124/v1839063_prozis_ashwagandha-extract-450-mg-90-veg-caps_newin.jpg'),
  ('prozis/ashwagandha-extract-450-mg-90-veg-caps','https://static.sscontent.com/thumb/500/500/products/124/v1839063_prozis_ashwagandha-extract-450-mg-90-veg-caps_newin.jpg'),
  ('prozis/glicina-150-g','https://static.sscontent.com/thumb/500/500/products/124/v1718064_prozis_glycine-150-g_newin.jpg'),
  ('prozis/melatonina-90-capsule','https://static.sscontent.com/thumb/500/500/products/124/v1837603_prozis_melatonin-90-caps_newin.jpg'),
  ('prozis/multi-probiotico-25-miliardi-30-dosi','https://static.sscontent.com/thumb/500/500/products/124/v1734917_prozis_multi-probiotic-25-billion-30-servings_newin.jpg'),
  ('prozis/nac-n-acetil-l-cisteina-60-capsule','https://static.sscontent.com/thumb/500/500/products/124/v1698551_prozis_nac-n-acetyl-l-cysteine-60-caps_newin.jpg'),
  ('prozis/omega-3-90-capsule-molli','https://static.sscontent.com/thumb/500/500/products/124/v1756746_prozis_omega-3-90-softgels_newin.jpg'),
  ('prozis/omega-3-90-softgels','https://static.sscontent.com/thumb/500/500/products/124/v1756746_prozis_omega-3-90-softgels_newin.jpg'),
  ('prozis/omega-3-dha-plus-60-capsule-molli','https://static.sscontent.com/thumb/500/500/products/124/v1757588_prozis_omega-3-dha-plus-60-softgels_newin.jpg'),
  ('prozis/omega-3-epa-plus-90-softgels','https://static.sscontent.com/thumb/500/500/products/124/v1748657_prozis_omega-3-epa-plus-90-softgels_newin.jpg'),
  ('prozis/peptan-hydrolyzed-marine-collagen-peptides-200g','https://static.sscontent.com/thumb/500/500/products/124/v1719536_prozis_peptan-hydrolyzed-marine-collagen-peptides-200g_newin.jpg'),
  ('prozis/te-verde-egcg-600mg-100-capsule','https://static.sscontent.com/thumb/500/500/products/124/v1624173_prozis_green-tea-egcg-600mg-100-caps_newin.jpg'),
  ('prozis/vitamin-k2-mk7-200mcg-60-caps','https://static.sscontent.com/thumb/500/500/products/124/v1839845_prozis_vitamin-k2-mk7-200mcg-60-caps_newin.jpg'),
  ('prozis/vitamina-d3k2-120-capsule-molli','https://static.sscontent.com/thumb/500/500/products/124/v1750139_prozis_vitamin-d3k2-120-softgels_newin.jpg'),
  ('prozis/vitamin-d3k2-120-softgels','https://static.sscontent.com/thumb/500/500/products/124/v1750139_prozis_vitamin-d3k2-120-softgels_newin.jpg'),
  ('prozis/100-hydro-collagen-peptides-300g','https://static.sscontent.com/thumb/500/500/products/124/v1831349_prozis_100-hydro-collagen-peptides-300g_chocolate_newin_flavor.jpg'),
  ('prozis/alpha-lipoic-acid-280mg-60-caps','https://static.sscontent.com/thumb/500/500/products/124/v1796478_prozis_alpha-lipoic-acid-280mg-60-caps_newin.jpg'),
  ('prozis/berberine-30-veg-caps','https://static.sscontent.com/thumb/500/500/products/124/v1837876_prozis_berberine-30-veg-caps_newin.jpg'),
  ('prozis/eaas-essential-amino-acids-30-servings','https://static.sscontent.com/thumb/500/500/products/124/v1804398_prozis_eaas-essential-amino-acids-30-servings_unflavoured_newin_flavor.jpg'),
  ('product/ashwagandha','https://www.zreen.it/wp-content/uploads/2021/12/packshot-ASHWAGHANDA.png'),
  ('product/magnesio-glicinato','https://www.zreen.it/wp-content/uploads/2023/11/packshot-zreen-magnesio-glicinato-12.09.25.png'),
  ('product/melatonina','https://www.zreen.it/wp-content/uploads/2023/11/Packshot-Melatonina-01.08.25.png'),
  ('product/myo-inositolo','https://www.zreen.it/wp-content/uploads/2021/12/Packshot-ZREEN-Myo-Inositolo-151024min.jpg'),
  ('product/omega-3-arktis','https://www.zreen.it/wp-content/uploads/2025/05/packshot26-norsan-omega3-arktis-olio.png'),
  ('product/omega-3-capsule-arktis','https://www.zreen.it/wp-content/uploads/2025/05/packshot26-norsan-omega3-capsule-arktis.png'),
  ('product/omega-3-total','https://www.zreen.it/wp-content/uploads/2021/05/packshot26-norsan-omega3-total-olio.png'),
  ('product/omega-3-vegano','https://www.zreen.it/wp-content/uploads/2022/02/packshot26-norsan-omega3-vegano-olio-e1777544765893.png'),
  ('product/pro-vena','https://www.zreen.it/wp-content/uploads/2026/02/Pro-Vena-trasparente-1024x1024.png'),
  ('product/vitamin-mix-a-z','https://www.zreen.it/wp-content/uploads/2023/12/zreen-VITAMIN-MIX-A-Z-min.png');
update supp_catalog c set img = m.img from m where coalesce(c.img,'') = '' and substring(c.link from '(prozis/[^/?#\s)]+|product/[^/?#\s)]+)') = m.k;
update supp_plans p set plan = jsonb_set(p.plan, '{items}', (
  select jsonb_agg(case when coalesce(i->>'img','') = '' and m.img is not null then i || jsonb_build_object('img', m.img) else i end order by o)
  from jsonb_array_elements(p.plan->'items') with ordinality t(i, o) left join m on m.k = substring(coalesce(nullif(i->>'link',''), i->>'why') from '(prozis/[^/?#\s)]+|product/[^/?#\s)]+)')))
where jsonb_typeof(p.plan->'items') = 'array' and exists (select 1 from jsonb_array_elements(p.plan->'items') i join m on m.k = substring(coalesce(nullif(i->>'link',''), i->>'why') from '(prozis/[^/?#\s)]+|product/[^/?#\s)]+)') where coalesce(i->>'img','') = '');
update nutrition_templates t set data = jsonb_set(t.data, '{items}', (
  select jsonb_agg(case when coalesce(i->>'img','') = '' and m.img is not null then i || jsonb_build_object('img', m.img) else i end order by o)
  from jsonb_array_elements(t.data->'items') with ordinality x(i, o) left join m on m.k = substring(coalesce(nullif(i->>'link',''), i->>'why') from '(prozis/[^/?#\s)]+|product/[^/?#\s)]+)')))
where t.kind = 'supp' and jsonb_typeof(t.data->'items') = 'array' and exists (select 1 from jsonb_array_elements(t.data->'items') i join m on m.k = substring(coalesce(nullif(i->>'link',''), i->>'why') from '(prozis/[^/?#\s)]+|product/[^/?#\s)]+)') where coalesce(i->>'img','') = '');
commit;
