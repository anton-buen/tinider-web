import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadLocalEnv() {
  const env = {
    VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || '',
    VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY || '',
  };

  const envFile = path.join(ROOT, '.env.local');
  if (fs.existsSync(envFile)) {
    const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const idx = line.indexOf('=');
      if (idx > 0) {
        const key = line.slice(0, idx).trim();
        const val = line.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '');
        if ((key === 'VITE_SUPABASE_URL' || key === 'VITE_SUPABASE_ANON_KEY') && val) {
          env[key] = val;
        }
      }
    }
  }
  return env;
}

const escSql = (str) => `'${String(str).replace(/'/g, "''")}'`;
const escSqlArray = (arr) => {
  if (!Array.isArray(arr) || arr.length === 0) return `'{}'::text[]`;
  return `ARRAY[${arr.map(escSql).join(', ')}]::text[]`;
};

async function main() {
  const { VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY } = loadLocalEnv();
  if (!VITE_SUPABASE_URL || !VITE_SUPABASE_ANON_KEY) {
    console.error('[sync:spots] Missing Supabase credentials in .env.local.');
    process.exit(1);
  }

  const endpoint = `${VITE_SUPABASE_URL.replace(/\/$/, '')}/rest/v1/food_spots?select=id,name,street_address,nearest_gate,walking_time_minutes,cuisine_type,price_min,price_max,average_meal,popular_items,operating_hours,tags,image_url,latitude,longitude,is_active&is_active=eq.true&order=id.asc`;

  const response = await fetch(endpoint, {
    headers: {
      apikey: VITE_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${VITE_SUPABASE_ANON_KEY}`,
    },
  });

  if (!response.ok) {
    console.error(`[sync:spots] Supabase request failed with HTTP ${response.status}.`);
    process.exit(1);
  }

  const rows = await response.json();
  if (!Array.isArray(rows) || rows.length === 0) {
    console.warn(
      '[sync:spots] Supabase returned 0 active rows — skipping overwrite to protect local dataset.'
    );
    return;
  }

  // Deduplicate by id in deterministic ascending order
  const uniqueMap = new Map();
  for (const row of rows) {
    if (row?.id && !uniqueMap.has(row.id)) {
      uniqueMap.set(row.id, row);
    }
  }
  const cleanRows = Array.from(uniqueMap.values()).sort((a, b) =>
    String(a.id).localeCompare(String(b.id))
  );

  const datasetPath = path.join(ROOT, 'src', 'data', 'food_dataset.json');
  const existingImageById = new Map();
  if (fs.existsSync(datasetPath)) {
    try {
      const prev = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));
      for (const s of prev.food_spots ?? []) {
        if (s?.id && s?.image_url) existingImageById.set(String(s.id), String(s.image_url));
      }
    } catch {}
  }

  // 1. Write deterministic src/data/food_dataset.json
  const datasetJson = {
    dataset_info: {
      title: `UST Campus Perimeter Food Spots Dataset (${cleanRows.length} Active)`,
      university: 'University of Santo Tomas (UST), Sampaloc, Manila',
      currency: 'PHP',
      last_updated: new Date().toISOString().slice(0, 7),
      total_entries: cleanRows.length,
      gates_reference: {
        'Gate 1 & Gate 2':
          'España Boulevard (Main / Arch of the Centuries / The One Santo Tomas side)',
        'Gate 3': 'España Boulevard (Central / UST Hospital / Main Bldg side)',
        'Gate 5 & Gate 6': 'Governor Forbes / A.H. Lacson Avenue (UST Hospital / Carpark side)',
        'Gate 7 & Gate 8': 'P. Noval Street (Engineering / Architecture / Beato Angelico side)',
        'Gate 10 & Gate 11': 'Dapitan Street (TARC / Alfredo M. Velayo / Albertus Magnus side)',
        'Gate 14': 'Dapitan Street corner A.H. Lacson Avenue',
      },
    },
    food_spots: cleanRows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      street_address: String(r.street_address ?? ''),
      nearest_gate: String(r.nearest_gate ?? ''),
      walking_time_minutes: Number(r.walking_time_minutes ?? 3),
      cuisine_type: Array.isArray(r.cuisine_type) ? r.cuisine_type.map(String) : [],
      price_range_php: {
        min: Number(r.price_min ?? 0),
        max: Number(r.price_max ?? 0),
        average_meal: Number(r.average_meal ?? 0),
      },
      popular_items: Array.isArray(r.popular_items) ? r.popular_items.map(String) : [],
      operating_hours: String(r.operating_hours ?? ''),
      tags: Array.isArray(r.tags) ? r.tags.map(String) : [],
      image_url: r.image_url || existingImageById.get(String(r.id)) || null,
    })),
  };

  fs.writeFileSync(datasetPath, `${JSON.stringify(datasetJson, null, 2)}\n`, 'utf8');

  // 2. Write deterministic supabase/seed_food_spots.sql
  const valuesSql = cleanRows.map((r) => {
    const imgSql = r.image_url ? escSql(r.image_url) : 'NULL';
    const latSql =
      r.latitude !== null && r.latitude !== undefined && Number.isFinite(Number(r.latitude))
        ? Number(r.latitude).toFixed(6)
        : 'NULL';
    const lngSql =
      r.longitude !== null && r.longitude !== undefined && Number.isFinite(Number(r.longitude))
        ? Number(r.longitude).toFixed(6)
        : 'NULL';

    return (
      `  (\n` +
      `    ${escSql(r.id)},\n` +
      `    ${escSql(r.name)},\n` +
      `    ${escSql(r.street_address ?? '')},\n` +
      `    ${escSql(r.nearest_gate ?? '')},\n` +
      `    ${Number(r.walking_time_minutes ?? 3)},\n` +
      `    ${escSqlArray(r.cuisine_type)},\n` +
      `    ${Number(r.price_min ?? 0)},\n` +
      `    ${Number(r.price_max ?? 0)},\n` +
      `    ${Number(r.average_meal ?? 0)},\n` +
      `    ${escSqlArray(r.popular_items)},\n` +
      `    ${escSql(r.operating_hours ?? '')},\n` +
      `    ${escSqlArray(r.tags)},\n` +
      `    ${imgSql},\n` +
      `    ${latSql},\n` +
      `    ${lngSql},\n` +
      `    true,\n` +
      `    now()\n` +
      `  )`
    );
  });

  const seedSql = `-- Idempotent Supabase seed script for Tinider UST Campus Perimeter Food Spots
-- Synced from live Supabase public.food_spots (${cleanRows.length} active spots)

INSERT INTO public.food_spots (
  id,
  name,
  street_address,
  nearest_gate,
  walking_time_minutes,
  cuisine_type,
  price_min,
  price_max,
  average_meal,
  popular_items,
  operating_hours,
  tags,
  image_url,
  latitude,
  longitude,
  is_active,
  updated_at
)
VALUES
${valuesSql.join(',\n')}
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  street_address = EXCLUDED.street_address,
  nearest_gate = EXCLUDED.nearest_gate,
  walking_time_minutes = EXCLUDED.walking_time_minutes,
  cuisine_type = EXCLUDED.cuisine_type,
  price_min = EXCLUDED.price_min,
  price_max = EXCLUDED.price_max,
  average_meal = EXCLUDED.average_meal,
  popular_items = EXCLUDED.popular_items,
  operating_hours = EXCLUDED.operating_hours,
  tags = EXCLUDED.tags,
  image_url = EXCLUDED.image_url,
  latitude = EXCLUDED.latitude,
  longitude = EXCLUDED.longitude,
  is_active = EXCLUDED.is_active,
  updated_at = now();
`;

  const seedPath = path.join(ROOT, 'supabase', 'seed_food_spots.sql');
  fs.writeFileSync(seedPath, seedSql, 'utf8');

  console.log(
    `[sync:spots] ✓ Synced ${cleanRows.length} active spots -> src/data/food_dataset.json & supabase/seed_food_spots.sql`
  );
}

main().catch((err) => {
  console.error('[sync:spots] Error:', err.message);
  process.exit(1);
});
