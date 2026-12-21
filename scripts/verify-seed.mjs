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

function hasValidGateKeyword(nearestGate) {
  const g = String(nearestGate ?? '').toLowerCase();
  return (
    g.includes('dapitan') ||
    g.includes('p. noval') ||
    g.includes('lacson') ||
    g.includes('españa') ||
    g.includes('espana')
  );
}

async function main() {
  console.log('============================================================');
  console.log(' Tinider Food Spots Dataset & Live Supabase Audit');
  console.log('============================================================');

  const warnings = [];
  const passes = [];

  // 1. Load local bundled JSON
  const jsonPath = path.join(ROOT, 'src', 'data', 'food_dataset.json');
  const rawDataset = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const rawSpots = rawDataset.food_spots ?? [];

  const localById = new Map();
  let duplicateJsonCount = 0;
  for (const s of rawSpots) {
    if (localById.has(s.id)) {
      duplicateJsonCount++;
    } else {
      localById.set(s.id, s);
    }
  }

  if (duplicateJsonCount > 0) {
    warnings.push(`Local food_dataset.json has ${duplicateJsonCount} duplicate raw entries.`);
  } else {
    passes.push(`Local food_dataset.json has ${localById.size} unique, deduplicated entries.`);
  }

  // 2. Load local foodspot prefix lookup
  const foodspotsDir = path.join(ROOT, 'public', 'images', 'foodspots');
  const foodspotFiles = fs.existsSync(foodspotsDir) ? fs.readdirSync(foodspotsDir) : [];
  const imageByPrefix = new Map();
  for (const file of foodspotFiles) {
    const prefix = file.split('_')[0].toLowerCase();
    imageByPrefix.set(prefix, `/images/foodspots/${file}`);
  }

  // 3. Audit local dataset gates, prices & image existence (/images/foodspots/ + /images/cuisines/)
  let badLocalGates = 0;
  let badLocalPrices = 0;
  let storefrontImageCount = 0;
  let cuisinePackImageCount = 0;
  let missingLocalPhotos = 0;
  let brokenLocalPaths = 0;

  for (const spot of localById.values()) {
    if (!hasValidGateKeyword(spot.nearest_gate)) {
      badLocalGates++;
      warnings.push(`[Local ${spot.id}] Unrecognized nearest_gate: "${spot.nearest_gate}"`);
    }

    const { min, max, average_meal: avg } = spot.price_range_php ?? {};
    if (!(Number.isFinite(min) && Number.isFinite(avg) && Number.isFinite(max) && min <= avg && avg <= max)) {
      badLocalPrices++;
      warnings.push(`[Local ${spot.id}] Invalid price bounds: min=${min}, avg=${avg}, max=${max}`);
    }

    const effectiveImg = spot.image_url || imageByPrefix.get(String(spot.id).toLowerCase()) || null;
    if (!effectiveImg) {
      missingLocalPhotos++;
    } else if (effectiveImg.startsWith('/images/')) {
      const diskPath = path.join(ROOT, 'public', effectiveImg);
      if (!fs.existsSync(diskPath) || fs.statSync(diskPath).size < 1024) {
        brokenLocalPaths++;
        warnings.push(`[Local ${spot.id}] Missing or empty image file on disk: ${effectiveImg}`);
      } else if (effectiveImg.startsWith('/images/foodspots/')) {
        storefrontImageCount++;
      } else if (effectiveImg.startsWith('/images/cuisines/')) {
        cuisinePackImageCount++;
      }
    }
  }

  if (badLocalGates === 0) {
    passes.push(`All ${localById.size} local spots match valid UST gates (Dapitan, P. Noval, Lacson, España).`);
  }
  if (badLocalPrices === 0) {
    passes.push(`All ${localById.size} local spots satisfy price_min <= average_meal <= price_max.`);
  }
  if (missingLocalPhotos === 0 && brokenLocalPaths === 0) {
    passes.push(
      `All ${localById.size} local spots have verified photos on disk (${storefrontImageCount} in /images/foodspots/, ${cuisinePackImageCount} in /images/cuisines/).`
    );
  } else if (missingLocalPhotos > 0) {
    warnings.push(`${missingLocalPhotos} local spot(s) have no local photo assigned.`);
  }

  // 4. Audit live Supabase public.food_spots
  const { VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY } = loadLocalEnv();
  if (!VITE_SUPABASE_URL || !VITE_SUPABASE_ANON_KEY) {
    warnings.push('Supabase credentials not found in .env.local — skipped live DB comparison.');
  } else {
    try {
      const endpoint = `${VITE_SUPABASE_URL.replace(/\/$/, '')}/rest/v1/food_spots?select=id,name,nearest_gate,price_min,price_max,average_meal,image_url,latitude,longitude,is_active&is_active=eq.true&order=id.asc`;
      const res = await fetch(endpoint, {
        headers: {
          apikey: VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${VITE_SUPABASE_ANON_KEY}`,
        },
      });

      if (!res.ok) {
        warnings.push(`Live Supabase query returned HTTP ${res.status}.`);
      } else {
        const dbRows = await res.json();
        if (!Array.isArray(dbRows) || dbRows.length === 0) {
          warnings.push('Live Supabase public.food_spots returned 0 active rows.');
        } else {
          if (dbRows.length === localById.size) {
            passes.push(`Row-count parity verified: ${dbRows.length} active Supabase rows == ${localById.size} unique local spots.`);
          } else {
            warnings.push(
              `Row-count delta: Supabase has ${dbRows.length} active rows vs ${localById.size} unique local spots.`
            );
          }

          let badDbGates = 0;
          let badDbPrices = 0;
          let badDbCoords = 0;
          let missingDbImages = 0;
          let nullDbImageUrls = 0;

          for (const row of dbRows) {
            if (!hasValidGateKeyword(row.nearest_gate)) badDbGates++;

            const min = Number(row.price_min);
            const avg = Number(row.average_meal);
            const max = Number(row.price_max);
            if (!(Number.isFinite(min) && Number.isFinite(avg) && Number.isFinite(max) && min <= avg && avg <= max)) {
              badDbPrices++;
            }

            const lat = row.latitude !== null ? Number(row.latitude) : NaN;
            const lng = row.longitude !== null ? Number(row.longitude) : NaN;
            if (!(lat >= 14.6 && lat <= 14.62 && lng >= 120.98 && lng <= 121.0)) {
              badDbCoords++;
            }

            if (!row.image_url) {
              nullDbImageUrls++;
            } else if (
              row.image_url.startsWith('/images/foodspots/') ||
              row.image_url.startsWith('/images/cuisines/')
            ) {
              const diskPath = path.join(ROOT, 'public', row.image_url);
              if (!fs.existsSync(diskPath)) {
                missingDbImages++;
                warnings.push(`[Supabase ${row.id}] Missing local image file: ${row.image_url}`);
              }
            }
          }

          if (badDbGates === 0) passes.push(`All ${dbRows.length} Supabase rows have valid UST gates.`);
          if (badDbPrices === 0) passes.push(`All ${dbRows.length} Supabase rows satisfy price_min <= average_meal <= price_max.`);
          if (badDbCoords === 0) {
            passes.push(
              `All ${dbRows.length} Supabase rows have valid UST/Sampaloc coordinates (lat 14.600..14.620, lng 120.980..121.000).`
            );
          }
          if (missingDbImages === 0) {
            passes.push(`All populated Supabase image_url paths exist on disk (/images/foodspots/ & /images/cuisines/).`);
          }
          if (nullDbImageUrls > 0) {
            warnings.push(
              `${nullDbImageUrls} Supabase rows currently have image_url = NULL (run supabase/seed_image_updates.sql in SQL Editor to sync cloud image_url column).`
            );
          }
        }
      }
    } catch (err) {
      warnings.push(`Could not reach live Supabase (${err.message}).`);
    }
  }

  console.log('\nPASS CHECKS:');
  for (const p of passes) {
    console.log(`  ✓ ${p}`);
  }

  if (warnings.length > 0) {
    console.log('\nWARNINGS:');
    for (const w of warnings) {
      console.log(`  ⚠ ${w}`);
    }
  } else {
    console.log('\nWARNINGS:\n  None — 100% clean!');
  }

  console.log('============================================================');
}

main().catch((err) => {
  console.error('[verify:spots] Fatal error:', err.message);
  process.exitCode = 1;
});
