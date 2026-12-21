import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
];

// UST / Sampaloc bounding box: south, west, north, east
const BBOX = '14.6015,120.9825,14.6165,120.9965';

const UST_GATES = [
  { key: 'Dapitan', label: 'Gate 11 (Dapitan)', lat: 14.6119, lng: 120.9875 },
  { key: 'P. Noval', label: 'Gate 7 (P. Noval)', lat: 14.6085, lng: 120.9866 },
  { key: 'Lacson', label: 'Gate 6 (Lacson)', lat: 14.6114, lng: 120.9921 },
  { key: 'España', label: 'Gate 2 (España)', lat: 14.6075, lng: 120.9905 },
];

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function normalizeCoreName(name) {
  return String(name ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\(.*?\)/g, ' ')
    .replace(/\b(ust|dapitan|espana|lacson|noval|p noval|sampaloc|manila|u belt|ubelt|the one|santo tomas|branch)\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function nameTokens(name) {
  return normalizeCoreName(name)
    .split(' ')
    .filter((t) => t.length >= 3 && !['the', 'and', 'cafe', 'food', 'house', 'rest'].includes(t));
}

function isSimilarName(a, b) {
  const na = normalizeCoreName(a);
  const nb = normalizeCoreName(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 5 && nb.length >= 5 && (na.includes(nb) || nb.includes(na))) {
    return true;
  }
  const ta = nameTokens(a);
  const tb = new Set(nameTokens(b));
  if (ta.length > 0 && tb.size > 0) {
    const shared = ta.filter((t) => tb.has(t)).length;
    if (shared >= Math.min(ta.length, tb.size) && shared >= 1) {
      return true;
    }
  }
  return false;
}

function loadExistingSpots() {
  const datasetPath = path.join(ROOT, 'src', 'data', 'food_dataset.json');
  const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));
  const spots = dataset.food_spots ?? [];

  // Parse coordinates from ustCoordinates.ts
  const coordsPath = path.join(ROOT, 'src', 'utils', 'ustCoordinates.ts');
  const coordsMap = new Map();
  if (fs.existsSync(coordsPath)) {
    const src = fs.readFileSync(coordsPath, 'utf8');
    const re = /'(UST-FS-\d+)':\s*\{\s*lat:\s*([\d.]+),\s*lng:\s*([\d.]+)\s*\}/g;
    let m;
    while ((m = re.exec(src)) !== null) {
      coordsMap.set(m[1].toUpperCase(), { lat: Number(m[2]), lng: Number(m[3]) });
    }
  }

  let maxIdNum = 75;
  const enriched = spots.map((s) => {
    const idMatch = String(s.id).match(/^UST-FS-(\d+)$/i);
    if (idMatch) maxIdNum = Math.max(maxIdNum, Number(idMatch[1]));
    const c = coordsMap.get(String(s.id).toUpperCase());
    return {
      ...s,
      lat: c?.lat ?? null,
      lng: c?.lng ?? null,
    };
  });

  return { existingSpots: enriched, maxIdNum };
}

function titleCase(str) {
  return str
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function inferMetadataFromOsm(tags, gateKey) {
  const name = String(tags.name ?? '').trim();
  const lower = `${name} ${tags.cuisine ?? ''} ${tags.amenity ?? ''}`.toLowerCase();
  const rawCuisines = String(tags.cuisine ?? '')
    .split(/[;,]/)
    .map((c) => c.trim())
    .filter(Boolean);

  let cuisines = rawCuisines.map(titleCase);
  if (cuisines.length === 0) {
    if (tags.amenity === 'cafe' || /coffee|cafe|tea|brew|latte/.test(lower)) {
      cuisines = ['Cafe', 'Coffee'];
    } else if (tags.amenity === 'fast_food') {
      cuisines = ['Fast Food', 'Quick Meals'];
    } else if (tags.amenity === 'food_court') {
      cuisines = ['Food Court', 'Multi-Cuisine'];
    } else {
      cuisines = ['Filipino', 'Casual Dining'];
    }
  }

  // Realistic Manila U-Belt student price range inference
  let priceMin = 95;
  let averageMeal = 145;
  let priceMax = 215;
  let popularItems = ['House Specialty Meal', 'Student Rice Bowl'];

  if (/carinderia|eatery|canteen|tapsi|silog|pares|lugaw|goto|mami|siomai|bakery|panaderia|street/.test(lower)) {
    priceMin = 60;
    averageMeal = 90;
    priceMax = 135;
    popularItems = ['Silog Meal', 'Lutong Bahay Ulam', 'Budget Rice Combo'];
  } else if (/milk\s*tea|bubble_tea|tea|shake|juice|donut|shawarma|takoyaki|snack|burger_machine|7-eleven|ministop/.test(lower)) {
    priceMin = 70;
    averageMeal = 110;
    priceMax = 165;
    popularItems = ['Signature Milk Tea', 'Quick Bite Snack'];
  } else if (tags.amenity === 'fast_food' || /jollibee|mcdonald|kfc|chowking|wendy|greenwich|burger\s*king|subway|popeyes/.test(lower)) {
    priceMin = 85;
    averageMeal = 135;
    priceMax = 205;
    popularItems = ['Value Rice Meal', 'Combo Meal with Drink'];
  } else if (tags.amenity === 'cafe' || /coffee|cafe|starbucks|espresso|roaster|bakeshop|pastry/.test(lower)) {
    priceMin = 110;
    averageMeal = 160;
    priceMax = 240;
    popularItems = ['Iced Spanish Latte', 'Pastries & Sandwiches'];
  } else if (/samgyup|bbq|grill|steak|pizza|ramen|korean|japanese|buffet|bistro|wings/.test(lower)) {
    priceMin = 140;
    averageMeal = 195;
    priceMax = 295;
    popularItems = ['Group Sharing Platter', 'Signature Rice Bowl'];
  }

  // Operating hours
  let operatingHours = '09:00 - 21:30 (Daily)';
  if (tags.opening_hours) {
    const oh = String(tags.opening_hours).trim();
    if (oh === '24/7') {
      operatingHours = '24 Hours (Daily)';
    } else if (oh.length <= 48) {
      operatingHours = oh;
    }
  } else if (tags.amenity === 'cafe') {
    operatingHours = '09:00 - 22:30 (Daily)';
  } else if (tags.amenity === 'fast_food') {
    operatingHours = '07:00 - 23:00 (Daily)';
  }

  // Street address
  const street = tags['addr:street'] || tags['addr:place'] || '';
  const house = tags['addr:housenumber'] || '';
  const unit = tags['addr:floor'] ? `${tags['addr:floor']}/F ` : '';
  let streetAddress = '';
  if (street) {
    streetAddress = `${unit}${house ? `${house} ` : ''}${street}, Sampaloc, Manila`;
  } else {
    streetAddress = `Near ${gateKey} Perimeter, Sampaloc, Manila`;
  }

  // Tags
  const spotTags = ['osm-verified'];
  if (averageMeal <= 99) spotTags.push('budget');
  if (tags.amenity === 'cafe') spotTags.push('study-cafe');
  if (tags.internet_access === 'wlan' || tags.internet_access === 'yes') spotTags.push('wifi');
  if (tags.takeaway === 'yes') spotTags.push('takeout-friendly');
  if (operatingHours.includes('24')) spotTags.push('24-hours');

  return {
    cuisines: cuisines.slice(0, 4),
    priceMin,
    averageMeal,
    priceMax,
    popularItems,
    operatingHours,
    streetAddress,
    tags: spotTags,
  };
}

async function fetchOverpassElements() {
  const query = `
[out:json][timeout:30];
(
  node["amenity"~"^(restaurant|fast_food|cafe|food_court)$"]["name"](${BBOX});
  way["amenity"~"^(restaurant|fast_food|cafe|food_court)$"]["name"](${BBOX});
);
out center tags;
`.trim();

  let lastErr = null;
  for (const url of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': 'TiniderUSTFoodFinder/1.1 (UST Campus PWA Catalog Generator)',
          Accept: 'application/json',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} from ${url}`);
      }
      const json = await res.json();
      if (Array.isArray(json.elements)) {
        return { elements: json.elements, endpoint: url };
      }
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr ?? new Error('All Overpass endpoints failed');
}

function matchesBudgetSmart(spot, budget) {
  const min = spot.price_range_php.min;
  const max = spot.price_range_php.max;
  const avg = spot.price_range_php.average_meal;
  if (budget === 'Tipid') return min <= 99 || avg <= 99;
  if (budget === 'Regular') return (min <= 180 && max >= 100) || (avg >= 100 && avg <= 180);
  if (budget === "Deserve 'Ko To") return max >= 181 || avg >= 181;
  return true;
}

function countMatrix(spots) {
  const budgets = ['Tipid', 'Regular', "Deserve 'Ko To", 'Any'];
  const matrix = {};
  for (const g of UST_GATES) {
    matrix[g.key] = {};
    for (const b of budgets) {
      matrix[g.key][b] = spots.filter(
        (s) =>
          String(s.nearest_gate).toLowerCase().includes(g.key.toLowerCase()) &&
          matchesBudgetSmart(s, b)
      ).length;
    }
  }
  return matrix;
}

const escSql = (str) => `'${String(str).replace(/'/g, "''")}'`;
const escSqlArray = (arr) => {
  if (!arr || arr.length === 0) return `'{}'::text[]`;
  return `ARRAY[${arr.map(escSql).join(', ')}]::text[]`;
};

async function main() {
  console.log('====================================================================');
  console.log(' Tinider Free OpenStreetMap Overpass UST Expansion Generator ($0)');
  console.log('====================================================================');

  const { existingSpots, maxIdNum } = loadExistingSpots();
  console.log(`Loaded ${existingSpots.length} existing curated spots (max ID: UST-FS-${String(maxIdNum).padStart(3, '0')}).`);

  const { elements, endpoint } = await fetchOverpassElements();
  console.log(`Fetched ${elements.length} raw OSM food amenities via ${new URL(endpoint).hostname}.`);

  const newCandidates = [];
  let skippedFar = 0;
  let skippedDuplicate = 0;

  for (const el of elements) {
    const tags = el.tags ?? {};
    const name = String(tags.name ?? '').trim();
    if (!name || name.length < 2) continue;

    const lat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
    const lng = typeof el.lon === 'number' ? el.lon : el.center?.lon;
    if (typeof lat !== 'number' || typeof lng !== 'number') continue;

    // Find closest UST gate
    let bestGate = UST_GATES[0];
    let minDist = Infinity;
    for (const g of UST_GATES) {
      const d = haversineMeters(lat, lng, g.lat, g.lng);
      if (d < minDist) {
        minDist = d;
        bestGate = g;
      }
    }

    const walkMins = Math.max(1, Math.round(minDist / 75));
    if (walkMins > 12) {
      skippedFar++;
      continue;
    }

    // Deduplicate against existing curated spots
    const dupExisting = existingSpots.some((ex) => {
      const sameGate = String(ex.nearest_gate).toLowerCase().includes(bestGate.key.toLowerCase());
      const dist =
        ex.lat !== null && ex.lng !== null ? haversineMeters(lat, lng, ex.lat, ex.lng) : Infinity;

      if (normalizeCoreName(ex.name) === normalizeCoreName(name) && (sameGate || dist < 220)) {
        return true;
      }
      if (dist <= 30 && isSimilarName(ex.name, name)) {
        return true;
      }
      if (sameGate && dist <= 120 && isSimilarName(ex.name, name)) {
        return true;
      }
      return false;
    });

    if (dupExisting) {
      skippedDuplicate++;
      continue;
    }

    // Deduplicate against already-accepted OSM candidates (e.g. node + way for same venue)
    const dupOsm = newCandidates.some((cand) => {
      const dist = haversineMeters(lat, lng, cand.latitude, cand.longitude);
      if (dist <= 35 && isSimilarName(cand.name, name)) return true;
      if (
        cand.gateKey === bestGate.key &&
        normalizeCoreName(cand.name) === normalizeCoreName(name) &&
        dist <= 160
      ) {
        return true;
      }
      return false;
    });

    if (dupOsm) {
      skippedDuplicate++;
      continue;
    }

    const meta = inferMetadataFromOsm(tags, bestGate.key);
    newCandidates.push({
      name,
      gateKey: bestGate.key,
      nearest_gate: bestGate.label,
      walking_time_minutes: walkMins,
      distMeters: Math.round(minDist),
      street_address: meta.streetAddress,
      cuisine_type: meta.cuisines,
      price_range_php: {
        min: meta.priceMin,
        max: meta.priceMax,
        average_meal: meta.averageMeal,
      },
      popular_items: meta.popularItems,
      operating_hours: meta.operatingHours,
      tags: meta.tags,
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lng.toFixed(6)),
    });
  }

  // Sort deterministically by gate, walking time, then name, and assign sequential UST-FS-XXX IDs
  newCandidates.sort((a, b) => {
    if (a.gateKey !== b.gateKey) return a.gateKey.localeCompare(b.gateKey);
    if (a.walking_time_minutes !== b.walking_time_minutes) {
      return a.walking_time_minutes - b.walking_time_minutes;
    }
    return a.name.localeCompare(b.name);
  });

  newCandidates.forEach((cand, idx) => {
    cand.id = `UST-FS-${String(maxIdNum + idx + 1).padStart(3, '0')}`;
  });

  // Write idempotent supabase/seed_osm_expansion.sql
  const sqlPath = path.join(ROOT, 'supabase', 'seed_osm_expansion.sql');
  if (newCandidates.length > 0) {
    const valuesSql = newCandidates.map(
      (s) =>
        `  (\n` +
        `    ${escSql(s.id)},\n` +
        `    ${escSql(s.name)},\n` +
        `    ${escSql(s.street_address)},\n` +
        `    ${escSql(s.nearest_gate)},\n` +
        `    ${s.walking_time_minutes},\n` +
        `    ${escSqlArray(s.cuisine_type)},\n` +
        `    ${s.price_range_php.min},\n` +
        `    ${s.price_range_php.max},\n` +
        `    ${s.price_range_php.average_meal},\n` +
        `    ${escSqlArray(s.popular_items)},\n` +
        `    ${escSql(s.operating_hours)},\n` +
        `    ${escSqlArray(s.tags)},\n` +
        `    NULL,\n` +
        `    ${s.latitude.toFixed(6)},\n` +
        `    ${s.longitude.toFixed(6)},\n` +
        `    true,\n` +
        `    now()\n` +
        `  )`
    );

    const sqlContent = `-- OpenStreetMap Overpass UST / Sampaloc Food Spots Expansion (${newCandidates.length} new spots)
-- Bounding box: (${BBOX}), <= 12 min walk from UST gates
-- Safe & idempotent: ON CONFLICT (id) DO NOTHING preserves all existing curated spots!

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
ON CONFLICT (id) DO NOTHING;
`;
    fs.writeFileSync(sqlPath, sqlContent, 'utf8');
  }

  console.log(
    `Filtered results: +${newCandidates.length} net-new UST stalls (${skippedDuplicate} duplicates skipped, ${skippedFar} >12 min walk skipped).`
  );
  console.log(`Wrote SQL -> supabase/seed_osm_expansion.sql\n`);

  // Compute Before vs After matrices
  const beforeMatrix = countMatrix(existingSpots);
  const afterMatrix = countMatrix([...existingSpots, ...newCandidates]);

  console.log('Gate × Budget Coverage (Smart Menu-Range Overlap) — BEFORE -> AFTER:');
  console.log('--------------------------------------------------------------------');
  console.log(
    `${'Gate'.padEnd(11)} | ${'Tipid (₱)'.padEnd(13)} | ${'Regular (₱₱)'.padEnd(14)} | ${"Deserve (₱₱₱)".padEnd(15)} | ${'Any (All)'.padEnd(11)}`
  );
  console.log('--------------------------------------------------------------------');
  for (const g of UST_GATES) {
    const b = beforeMatrix[g.key];
    const a = afterMatrix[g.key];
    const fmt = (k) => `${String(b[k]).padStart(2)} -> ${String(a[k]).padStart(3)}`;
    console.log(
      `${g.key.padEnd(11)} | ${fmt('Tipid').padEnd(13)} | ${fmt('Regular').padEnd(14)} | ${fmt("Deserve 'Ko To").padEnd(15)} | ${fmt('Any').padEnd(11)}`
    );
  }
  console.log('--------------------------------------------------------------------');
  console.log(`Total Catalog: ${existingSpots.length} -> ${existingSpots.length + newCandidates.length} stalls`);
  console.log('====================================================================');
}

main().catch((err) => {
  console.error('[expand:osm] Error:', err.message);
  process.exitCode = 1;
});
