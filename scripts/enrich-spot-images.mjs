import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const FOODSPOTS_DIR = path.join(ROOT, 'public', 'images', 'foodspots');
const CUISINES_DIR = path.join(ROOT, 'public', 'images', 'cuisines');
const DATASET_PATH = path.join(ROOT, 'src', 'data', 'food_dataset.json');
const SQL_OUT_PATH = path.join(ROOT, 'supabase', 'seed_image_updates.sql');

const USER_AGENT = 'TiniderPWA/1.2 (mailto:dev@tinider.app; ust-student-food-finder) Node.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function fnv1aHash(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

// 36 distinct, unbranded JPEG food photos curated via English Wikipedia food article lead images + Commons fallback
const CUISINE_PACK_SPECS = [
  // Filipino (5 variants)
  { file: 'filipino_1.jpg', wiki: 'Sisig', queries: ['Pork sisig dish'] },
  { file: 'filipino_2.jpg', wiki: 'Philippine adobo', queries: ['Chicken adobo'] },
  { file: 'filipino_3.jpg', wiki: 'Lechon kawali', queries: ['Lechon kawali'] },
  { file: 'filipino_4.jpg', wiki: 'Silog', queries: ['Tapsilog'] },
  { file: 'filipino_5.jpg', wiki: 'Kare-kare', queries: ['Kare-kare'] },

  // Coffee & Cafes (5 variants)
  { file: 'coffee_cafe_1.jpg', wiki: 'Iced coffee', queries: ['Iced latte'] },
  { file: 'coffee_cafe_2.jpg', wiki: 'Latte art', queries: ['Latte art'] },
  { file: 'coffee_cafe_3.jpg', wiki: 'Cold brew coffee', queries: ['Cold brew coffee'] },
  { file: 'coffee_cafe_4.jpg', wiki: 'Espresso', queries: ['Espresso cup'] },
  { file: 'coffee_cafe_5.jpg', wiki: 'Cappuccino', queries: ['Cappuccino'] },

  // Milk Tea & Shakes (3 variants)
  { file: 'milktea_1.jpg', wiki: 'Bubble tea', queries: ['Bubble tea'] },
  { file: 'milktea_2.jpg', wiki: 'Milk tea', queries: ['Boba milk tea'] },
  { file: 'milktea_3.jpg', wiki: 'Smoothie', queries: ['Fruit smoothie'] },

  // Chicken & Wings (3 variants)
  { file: 'chicken_1.jpg', wiki: 'Crispy fried chicken', queries: ['Crispy fried chicken'] },
  { file: 'chicken_2.jpg', wiki: 'Buffalo wing', queries: ['Buffalo wings'] },
  { file: 'chicken_3.jpg', wiki: 'Roast chicken', queries: ['Roast chicken'] },

  // Burgers & Sandwiches (3 variants)
  { file: 'burger_fastfood_1.jpg', wiki: 'Hamburger', queries: ['Bacon cheeseburger'] },
  { file: 'burger_fastfood_2.jpg', wiki: 'Club sandwich', queries: ['Club sandwich'] },
  { file: 'burger_fastfood_3.jpg', wiki: 'French fries', queries: ['Burger and fries'] },

  // Pizza & Pasta (3 variants)
  { file: 'pizza_pasta_1.jpg', wiki: 'Pizza Margherita', queries: ['Pizza Margherita'] },
  { file: 'pizza_pasta_2.jpg', wiki: 'Carbonara', queries: ['Spaghetti carbonara'] },
  { file: 'pizza_pasta_3.jpg', wiki: 'New York-style pizza', queries: ['Baked pizza'] },

  // Chinese & Dimsum (2 variants)
  { file: 'chinese_dimsum_1.jpg', wiki: 'Shumai', queries: ['Shumai'] },
  { file: 'chinese_dimsum_2.jpg', wiki: 'Yangzhou fried rice', queries: ['Shrimp fried rice'] },

  // Japanese (3 variants)
  { file: 'japanese_1.jpg', wiki: 'Katsudon', queries: ['Katsudon'] },
  { file: 'japanese_2.jpg', wiki: 'Takoyaki', queries: ['Takoyaki'] },
  { file: 'japanese_3.jpg', wiki: 'Gyudon', queries: ['Gyudon'] },

  // Korean (3 variants)
  { file: 'korean_1.jpg', wiki: 'Bibimbap', queries: ['Bibimbap'] },
  { file: 'korean_2.jpg', wiki: 'Tteokbokki', queries: ['Tteokbokki'] },
  { file: 'korean_3.jpg', wiki: 'Korean fried chicken', queries: ['Korean fried chicken'] },

  // Bakery & Dessert (3 variants)
  { file: 'bakery_dessert_1.jpg', wiki: 'Waffle', queries: ['Belgian waffle'] },
  { file: 'bakery_dessert_2.jpg', wiki: 'Churro', queries: ['Churros'] },
  { file: 'bakery_dessert_3.jpg', wiki: 'Chocolate cake', queries: ['Chocolate cake slice'] },

  // Grill, BBQ, Biryani & Steak (3 variants)
  { file: 'grill_shawarma_1.jpg', wiki: 'Satay', queries: ['Chicken satay'] },
  { file: 'grill_shawarma_2.jpg', wiki: 'Biryani', queries: ['Chicken biryani'] },
  { file: 'grill_shawarma_3.jpg', wiki: 'Pork chop', queries: ['Grilled pork chop'] },

  // Noodles, Soup & Lugaw (3 variants)
  { file: 'noodles_soup_1.jpg', wiki: 'Pancit', queries: ['Pancit bihon'] },
  { file: 'noodles_soup_2.jpg', wiki: 'Pho', queries: ['Pho soup'] },
  { file: 'noodles_soup_3.jpg', wiki: 'Congee', queries: ['Congee'] },
];

// Block branded fast-food chains, cutouts, equipment, raw meat, street people, paintings, logos
const BAD_TITLE_RE =
  /\b(logo|icon|map|sign|storefront|building|exterior|menu|flag|diagram|vector|stamp|poster|shop|street|market|vendor|woman|man|person|hand|pot|stove|grinder|preparation|making|raw|uncooked|isolated|white[\s_-]*background|cutout|transparent|noodly|monster|painting|drawing|cartoon|mcdonald|mcdonalds|mcdo|kfc|starbucks|burger[\s_-]*king|wendy|subway|domino|pizza[\s_-]*hut|jollibee|tim[\s_-]*hortons|dunkin|krispy|wrapper|packaging|box|carton|marzocco|watermark)\b/i;

function isValidJpegOrImageBuffer(buf) {
  if (!buf || buf.length < 8192) return false;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return true;
  }
  return false;
}

async function searchWikimediaJpegUrls(query) {
  const apiUrl = new URL('https://commons.wikimedia.org/w/api.php');
  apiUrl.searchParams.set('action', 'query');
  apiUrl.searchParams.set('generator', 'search');
  apiUrl.searchParams.set('gsrnamespace', '6');
  apiUrl.searchParams.set('gsrsearch', query);
  apiUrl.searchParams.set('gsrlimit', '30');
  apiUrl.searchParams.set('prop', 'imageinfo');
  apiUrl.searchParams.set('iiprop', 'url|mime|size');
  apiUrl.searchParams.set('iiurlwidth', '960');
  apiUrl.searchParams.set('format', 'json');

  let res;
  for (let attempt = 0; attempt < 4; attempt++) {
    await sleep(600);
    res = await fetch(apiUrl.toString(), {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(20000),
    });
    if (res.status === 429) {
      await sleep(3000 * (attempt + 1));
      continue;
    }
    break;
  }
  if (!res || !res.ok) {
    throw new Error(`Wikimedia API HTTP ${res?.status ?? 'timeout'}`);
  }
  const data = await res.json();
  const pages = Object.values(data.query?.pages ?? {});
  const candidates = [];

  for (const page of pages) {
    const title = String(page.title ?? '');
    if (BAD_TITLE_RE.test(title)) continue;
    const info = page.imageinfo?.[0];
    if (!info) continue;
    const mime = String(info.mime ?? '');
    // Strictly require image/jpeg to avoid transparent/white-background cutout PNGs
    if (mime !== 'image/jpeg') continue;
    const w = info.width ?? 0;
    const h = info.height ?? 0;
    if (w < 500 || h < 350) continue;
    // Allow normal landscape or portrait food framing (avoid extreme panoramic banners)
    if (w / h > 2.4 || h / w > 1.9) continue;
    if ((info.size ?? 0) < 18000 || (info.size ?? 0) > 8500000) continue;
    const downloadUrl = info.url ? String(info.url).split('?')[0] : '';
    if (downloadUrl) {
      candidates.push({ title, url: downloadUrl });
    }
  }

  return candidates;
}

async function downloadImageWithRetry(url) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(20000),
    });
    if (res.status === 429) {
      await sleep(3500 * (attempt + 1));
      continue;
    }
    if (!res.ok) {
      throw new Error(`Image HTTP ${res.status}`);
    }
    const arrayBuf = await res.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    if (!isValidJpegOrImageBuffer(buf)) {
      throw new Error('Downloaded buffer is not a valid >8KB image');
    }
    return buf;
  }
  throw new Error('Rate-limited downloading image');
}

async function fetchWikipediaLeadImageMap(wikiTitles) {
  const unique = [...new Set(wikiTitles.filter(Boolean))];
  const byInputTitle = new Map();
  if (unique.length === 0) return byInputTitle;

  const apiUrl = new URL('https://en.wikipedia.org/w/api.php');
  apiUrl.searchParams.set('action', 'query');
  apiUrl.searchParams.set('redirects', '1');
  apiUrl.searchParams.set('titles', unique.join('|'));
  apiUrl.searchParams.set('prop', 'pageimages');
  apiUrl.searchParams.set('piprop', 'original');
  apiUrl.searchParams.set('format', 'json');

  const res = await fetch(apiUrl.toString(), {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) return byInputTitle;

  const data = await res.json();
  const redirects = new Map();
  for (const r of data.query?.redirects ?? []) {
    redirects.set(r.from, r.to);
  }
  const normalized = new Map();
  for (const n of data.query?.normalized ?? []) {
    normalized.set(n.from, n.to);
  }

  const pageByTitle = new Map();
  for (const p of Object.values(data.query?.pages ?? {})) {
    if (p.title && p.original?.source) {
      pageByTitle.set(p.title, String(p.original.source).split('?')[0]);
    }
  }

  for (const raw of unique) {
    const norm = normalized.get(raw) ?? raw;
    const target = redirects.get(norm) ?? norm;
    const url = pageByTitle.get(target);
    if (url) {
      byInputTitle.set(raw, url);
    }
  }
  return byInputTitle;
}

async function ensureCuisinePhotoPack() {
  fs.mkdirSync(CUISINES_DIR, { recursive: true });
  const usedUrls = new Set();
  const usedTitles = new Set();
  let downloadedCount = 0;
  let cachedCount = 0;

  const missingSpecs = CUISINE_PACK_SPECS.filter((spec) => {
    const outPath = path.join(CUISINES_DIR, spec.file);
    return !(fs.existsSync(outPath) && isValidJpegOrImageBuffer(fs.readFileSync(outPath)));
  });

  const wikiMap = await fetchWikipediaLeadImageMap(missingSpecs.map((s) => s.wiki));

  for (const spec of CUISINE_PACK_SPECS) {
    const outPath = path.join(CUISINES_DIR, spec.file);
    if (fs.existsSync(outPath)) {
      const existingBuf = fs.readFileSync(outPath);
      if (isValidJpegOrImageBuffer(existingBuf)) {
        cachedCount++;
        continue;
      }
    }

    let saved = false;
    const wikiUrl = spec.wiki ? wikiMap.get(spec.wiki) : null;
    if (wikiUrl && !usedUrls.has(wikiUrl)) {
      try {
        await sleep(800);
        const buf = await downloadImageWithRetry(wikiUrl);
        fs.writeFileSync(outPath, buf);
        usedUrls.add(wikiUrl);
        downloadedCount++;
        saved = true;
        console.log(`  [Wikipedia] ✓ ${spec.file} (${Math.round(buf.length / 1024)} KB) <- ${spec.wiki}`);
      } catch (err) {
        console.warn(`  [Wikipedia] Fallback for ${spec.file}: ${err.message}`);
      }
    }

    for (const query of spec.queries) {
      if (saved) break;
      try {
        const candidates = await searchWikimediaJpegUrls(query);
        for (const cand of candidates) {
          if (usedUrls.has(cand.url) || usedTitles.has(cand.title)) continue;
          try {
            await sleep(1100);
            const buf = await downloadImageWithRetry(cand.url);
            fs.writeFileSync(outPath, buf);
            usedUrls.add(cand.url);
            usedTitles.add(cand.title);
            downloadedCount++;
            saved = true;
            console.log(`  [Commons] ✓ ${spec.file} (${Math.round(buf.length / 1024)} KB) <- ${cand.title}`);
            break;
          } catch (dlErr) {
            console.warn(`    [retry next] ${cand.title}: ${dlErr.message}`);
          }
        }
      } catch (err) {
        console.warn(`  [Commons] Search warning for "${query}": ${err.message}`);
      }
    }

    if (!saved) {
      throw new Error(`Could not download cuisine photo for ${spec.file}`);
    }
  }

  console.log(
    `Cuisine pack ready: ${CUISINE_PACK_SPECS.length} files (${downloadedCount} downloaded, ${cachedCount} cached on disk).`
  );
}

function buildBrandLookup(foodspotFiles) {
  const byPrefix = new Map();
  for (const file of foodspotFiles) {
    const prefix = file.split('_')[0].toLowerCase();
    byPrefix.set(prefix, `/images/foodspots/${file}`);
  }

  // Exact normalized brand matchers -> curated local storefront/brand photo + signature menu items
  const rules = [
    { re: /\bjollibee\b/i, url: byPrefix.get('ust-fs-025'), items: ['Chickenjoy w/ Jolly Spaghetti', 'Yumburger'] },
    { re: /\bmcdonald'?s?\b|\bmcdo\b/i, url: byPrefix.get('ust-fs-051'), items: ['1-pc Chicken McDo Meal', 'Big Mac & Fries'] },
    { re: /\bkfc\b|\bkentucky fried chicken\b/i, url: byPrefix.get('ust-fs-053'), items: ['Original Recipe Chicken Meal', 'Zinger Burger & Mash'] },
    { re: /\bchowking\b/i, url: byPrefix.get('ust-fs-054'), items: ['Pork Chao Fan w/ Siomai', 'Chinese-Style Fried Chicken'] },
    { re: /\bmang\s*inasal\b/i, url: byPrefix.get('ust-fs-055'), items: ['Chicken Inasal Paa/Pecho', 'Extra Creamy Halo-Halo'] },
    { re: /\btokyo\s*tokyo\b/i, url: byPrefix.get('ust-fs-056'), items: ['Pork Tonkatsu Bento', 'Beef Misono'] },
    { re: /\bbon\s*chon\b/i, url: byPrefix.get('ust-fs-057'), items: ['Korean Glazed Crispy Chicken', 'Chapchae & Bibimbowl'] },
    { re: /\bstarbuck'?s?\b/i, url: byPrefix.get('ust-fs-058'), items: ['Iced Caramel Macchiato', 'Java Chip Frappuccino'] },
    { re: /\bbo'?s\s*coffee\b/i, url: byPrefix.get('ust-fs-060'), items: ['Iced Creamy Latte', 'Cold White Brew'] },
    { re: /\bseattle'?s\s*best\b/i, url: byPrefix.get('ust-fs-061'), items: ['Javakula Mocha', 'Iced Classic Latte'] },
    { re: /\barmy\s*navy\b/i, url: byPrefix.get('ust-fs-062'), items: ['Classic Burger', 'Steak Burrito & Freedom Fries'] },
    { re: /\byellow\s*cab\b/i, url: byPrefix.get('ust-fs-063'), items: ["New York's Finest Pizza", 'Charlie Chan Chicken Pasta'] },
    { re: /\bshakey'?s\b/i, url: byPrefix.get('ust-fs-064'), items: ["Manager's Choice Thin Crust", 'Chicken & Mojos'] },
    { re: /\btapa\s*king\b/i, url: byPrefix.get('ust-fs-065'), items: ['Tapa King Classic', 'Spicy Beef Tapa'] },
    { re: /\bpancake\s*house\b/i, url: byPrefix.get('ust-fs-066'), items: ['Classic Pan Chicken', 'Golden Buttermilk Pancakes'] },
    { re: /\bpares\s*retiro\b/i, url: byPrefix.get('ust-fs-067'), items: ['Classic Beef Pares w/ Garlic Rice', 'Sizzling Sisig'] },
    { re: /\b24\s*chicken\b/i, url: byPrefix.get('ust-fs-014'), items: ['Jack Daniels Boneless Chicken', 'Yangnyeom Fillet Meal'] },
    { re: /\bturks\b/i, url: byPrefix.get('ust-fs-070'), items: ['Beef Pita Doner Wrap', 'Chicken Shawarma Rice'] },
    { re: /\bkoomi\b/i, url: byPrefix.get('ust-fs-071'), items: ['Purple Rice Yogurt Drink', 'Mango Moo Yogurt'] },
    { re: /\bmacao\s*imperial\b/i, url: byPrefix.get('ust-fs-072'), items: ['Cheesecake Pearl Milk Tea', 'Chestnut Cream Tea'] },
    { re: /\bgong\s*cha\b/i, url: byPrefix.get('ust-fs-073'), items: ['House Special Wintermelon', 'Pearl Milk Tea'] },
    { re: /\bdunkin'?\b/i, url: byPrefix.get('ust-fs-074'), items: ['Choco Butternut Munchkins', 'Iced Coffee'] },
    { re: /\b7[\s-]*eleven\b/i, url: byPrefix.get('ust-fs-075'), items: ['Busog Meals Sisig', 'City Blends Coffee'] },
    { re: /\bdim\s*sum\s*treats\b/i, url: byPrefix.get('ust-fs-002'), items: ['Special Pork Siomai w/ Quail Egg', 'Yangchow Fried Rice'] },
    { re: /\btiger\s*winx\b/i, url: byPrefix.get('ust-fs-006'), items: ['Parmesan Garlic Wings', 'Honey Sriracha Wings'] },
    { re: /\bmad\s*brews\b/i, url: byPrefix.get('ust-fs-044'), items: ['Spanish Latte', 'Salted Caramel Cold Brew'] },
    { re: /\bcalle\s*cafe\b/i, url: byPrefix.get('ust-fs-043'), items: ['Calle Signature Iced Latte', 'Creamy Carbonara'] },
    { re: /\bblack\s*scoop\b/i, url: byPrefix.get('ust-fs-045'), items: ['Brown Sugar Latte', 'Mascarpone Milk Tea'] },
    { re: /\bcotti\s*coffee\b/i, url: byPrefix.get('ust-fs-041'), items: ['Coconut Latte', 'Pampas Oolong Milk Tea'] },
  ].filter((r) => Boolean(r.url));

  return { byPrefix, rules };
}

function pickVariant(spotId, files) {
  const idx = fnv1aHash(spotId) % files.length;
  return `/images/cuisines/${files[idx]}`;
}

/**
 * Unified OSM profile resolver:
 * Evaluates ONLY `spot.name` first, then `spot.cuisine_type[0]` (primary cuisine tag).
 * NEVER reads generated `popular_items` (preventing secondary words like "Sandwiches" or "Pizza"
 * from hijacking coffee shops!), and returns BOTH a matching photo AND matching dish subtitle.
 */
function resolveOsmSpotProfile(spot) {
  const name = String(spot.name ?? '').toLowerCase();
  const primaryCuisine = String(spot.cuisine_type?.[0] ?? '').toLowerCase();
  const allCuisines = (spot.cuisine_type ?? []).join(' ').toLowerCase();

  // 1. Exact dish keywords in stall name (highest specificity)
  if (/churro/.test(name)) {
    return {
      imageUrl: '/images/cuisines/bakery_dessert_2.jpg',
      popularItems: ['Cinnamon Churros & Chocolate Dip', 'Iced Spanish Latte'],
    };
  }
  if (/waffle/.test(name)) {
    return {
      imageUrl: '/images/cuisines/bakery_dessert_1.jpg',
      popularItems: ['Loaded Belgian Waffle', 'Handcrafted Iced Coffee'],
    };
  }
  if (/lola\s*nena/.test(name)) {
    return {
      imageUrl: '/images/cuisines/bakery_dessert_3.jpg',
      popularItems: ['Triple Cheese Donuts & Pichi-Pichi', 'Toasted Siopao'],
    };
  }
  if (/boulangerie|goldilocks|bakery|bakeshop/.test(name)) {
    return {
      imageUrl: '/images/cuisines/bakery_dessert_3.jpg',
      popularItems: ['Artisan Cakes & Pastries', 'Freshly Baked Bread'],
    };
  }
  if (/lugaw|goto/.test(name)) {
    return {
      imageUrl: '/images/cuisines/noodles_soup_3.jpg',
      popularItems: ['Special Beef Goto & Lugaw', "Tokwa't Baboy"],
    };
  }
  if (/bulalo|sabaw|mami|laksa/.test(name)) {
    return {
      imageUrl: '/images/cuisines/noodles_soup_2.jpg',
      popularItems: ['Hot Beef Mami & Bone Broth', 'Beef Pares Bowl'],
    };
  }
  if (/pansit|pancit|noodle/.test(name)) {
    return {
      imageUrl: '/images/cuisines/noodles_soup_1.jpg',
      popularItems: ['Special Stir-Fried Pancit', 'Lumpia & Noodle Platter'],
    };
  }
  if (/sisig/.test(name)) {
    return {
      imageUrl: '/images/cuisines/filipino_1.jpg',
      popularItems: ['Sizzling Pork Sisig w/ Egg', 'Garlic Rice Meal'],
    };
  }
  if (/tapsi|tapa\b|tap\s*and\s*chop/.test(name)) {
    return {
      imageUrl: '/images/cuisines/filipino_4.jpg',
      popularItems: ['Classic Beef Tapsilog', 'Porksilog w/ Garlic Rice'],
    };
  }
  if (/porkchop/.test(name)) {
    return {
      imageUrl: '/images/cuisines/grill_shawarma_3.jpg',
      popularItems: ['Golden Porkchop w/ Rice', 'Gravy Sizzling Meal'],
    };
  }
  if (/steak|sizzling/.test(name)) {
    return {
      imageUrl: '/images/cuisines/grill_shawarma_3.jpg',
      popularItems: ['Sizzling Burger Steak & Gravy', 'Grilled Porkchop Plate'],
    };
  }
  if (/biryani|shawarma|middle\s*eastern/.test(name) || /middle\s*eastern/.test(primaryCuisine)) {
    return {
      imageUrl: '/images/cuisines/grill_shawarma_2.jpg',
      popularItems: ['Spiced Chicken Biryani', 'Beef Shawarma Rice'],
    };
  }
  if (/ihaw|grill\b|barbecue|\bbbq\b/.test(name)) {
    return {
      imageUrl: '/images/cuisines/grill_shawarma_1.jpg',
      popularItems: ['Charcoal Pork BBQ Skewers', 'Inihaw na Liempo Meal'],
    };
  }
  if (/siomai|dim\s*sum|dumpling/.test(name)) {
    return {
      imageUrl: '/images/cuisines/chinese_dimsum_1.jpg',
      popularItems: ['Steamed Pork & Sharksfin Siomai', 'Chilled Gulaman'],
    };
  }
  if (/\bwok\b/.test(name)) {
    return {
      imageUrl: '/images/cuisines/chinese_dimsum_2.jpg',
      popularItems: ['Wok-Fried Chao Fan Rice Bowl', 'Dimsum Topping'],
    };
  }
  if (/soy\s*&\s*bean/.test(name)) {
    return {
      imageUrl: '/images/cuisines/milktea_1.jpg',
      popularItems: ['Chilled Soy Milk & Classic Taho', 'Brown Sugar Boba'],
    };
  }
  if (/subway/.test(name) || /sandwich/.test(primaryCuisine)) {
    return {
      imageUrl: '/images/cuisines/burger_fastfood_2.jpg',
      popularItems: ['Roasted Chicken Sub Sandwich', 'Freshly Baked Cookies'],
    };
  }
  if (/burger|wendy|yvan\s*navy|food\s*truck/.test(name) || /burger/.test(primaryCuisine)) {
    return {
      imageUrl: pickVariant(spot.id, ['burger_fastfood_1.jpg', 'burger_fastfood_3.jpg']),
      popularItems: ['Grilled Cheeseburger & Fries', 'Double Smash Burger'],
    };
  }
  if (/\bwings?\b/.test(name) || /wings/.test(primaryCuisine)) {
    return {
      imageUrl: '/images/cuisines/chicken_2.jpg',
      popularItems: ['Crispy Flavored Chicken Wings', 'Garlic Parmesan Dip & Rice'],
    };
  }
  if (/chooks|andok|baliwag|chicboy/.test(name)) {
    return {
      imageUrl: '/images/cuisines/chicken_3.jpg',
      popularItems: ['Oven-Roasted Manok & Liempo', 'Atchara & Java Rice'],
    };
  }
  if (/chicken|savory|delichows/.test(name) || /fried\s*chicken|^chicken$/.test(primaryCuisine)) {
    return {
      imageUrl: '/images/cuisines/chicken_1.jpg',
      popularItems: ['Crispy Fried Chicken & Gravy Rice', 'Buttered Corn Side'],
    };
  }
  if (/pizza|domino|greenwich|big\s*guys/.test(name) || /^pizza$/.test(primaryCuisine)) {
    return {
      imageUrl: pickVariant(spot.id, ['pizza_pasta_1.jpg', 'pizza_pasta_3.jpg']),
      popularItems: ['Freshly Baked Overload Pizza', 'Cheesy Garlic Bread'],
    };
  }
  if (/chef-o|hashery/.test(name) || /^pasta$|^italian$/.test(primaryCuisine)) {
    return {
      imageUrl: '/images/cuisines/pizza_pasta_2.jpg',
      popularItems: ['Creamy Carbonara Pasta', 'Toasted Garlic Bread'],
    };
  }
  if (/donburi/.test(name)) {
    return {
      imageUrl: '/images/cuisines/japanese_3.jpg',
      popularItems: ['Savory Beef Gyudon Donburi', 'Miso Soup'],
    };
  }
  if (/papjap|tori\s*box|tsubaki|momiji|ichiro/.test(name) || /^japanese$/.test(primaryCuisine)) {
    const url = pickVariant(spot.id, ['japanese_1.jpg', 'japanese_2.jpg', 'japanese_3.jpg']);
    const subtitle = url.endsWith('_2.jpg')
      ? ['Authentic Osaka Takoyaki', 'Teriyaki Rice Bowl']
      : url.endsWith('_3.jpg')
      ? ['Savory Beef Gyudon Bowl', 'Miso Soup']
      : ['Crispy Pork Katsudon Set', 'Shredded Cabbage & Miso'];
    return { imageUrl: url, popularItems: subtitle };
  }
  if (/samgyup|kkulhyanggi|\bpobi\b|chun\s*chon/.test(name) || /^korean$/.test(primaryCuisine)) {
    const url = pickVariant(spot.id, ['korean_1.jpg', 'korean_2.jpg', 'korean_3.jpg']);
    const subtitle = url.endsWith('_2.jpg')
      ? ['Cheesy Tteokbokki & Kimchi', 'Korean Rice Bowl']
      : url.endsWith('_3.jpg')
      ? ['Yangnyeom Korean Fried Chicken', 'Steamed Rice & Side Dishes']
      : ['Dolsot Bibimbap Rice Bowl', 'Korean BBQ & Banchan'];
    return { imageUrl: url, popularItems: subtitle };
  }
  if (/shakes|zagu|tianlala|yowell/.test(name) || /^juice$/.test(primaryCuisine) && !/infinitea/.test(name)) {
    return {
      imageUrl: '/images/cuisines/milktea_3.jpg',
      popularItems: ['Creamy Fruit Shake & Smoothie', 'Refreshing Pearl Cooler'],
    };
  }
  if (
    /serenitea|infinitea|royaltea|frappeetea|d'?cream|dakasi|bigbrew|milk\s*tea|bubble\s*tea/.test(name) ||
    /milk\s*tea|bubble\s*tea|^tea$/.test(primaryCuisine)
  ) {
    return {
      imageUrl: pickVariant(spot.id, ['milktea_1.jpg', 'milktea_2.jpg']),
      popularItems: ['Signature Pearl Milk Tea', 'Wintermelon Cream Cheese'],
    };
  }

  // Cafeterias (school/hospital canteens tagged as amenity=cafe in OSM) -> Filipino rice meals
  if (/cafeteria|food\s*court|hepa\s*lane|food\s*park|food\s*hub|tayuman/.test(name)) {
    return {
      imageUrl: pickVariant(spot.id, ['filipino_2.jpg', 'filipino_3.jpg', 'filipino_5.jpg']),
      popularItems: ['Budget Student Rice Meal', 'Home-Cooked Filipino Viands'],
    };
  }

  // 2. Coffee Shops & Study Cafes (matches Redbuck's, MaiCafe, Amo Yamie Crib, ZUS, Coffee Project, etc.)
  if (
    /cafe|coffee|kape|caffeine|brewing|tea\s*leaf|\bzus\b|tomoro|bookafe|redbuck|amo\s*yamie|smynoshery|hoppers|tambayan|mineski/.test(
      name
    ) ||
    /coffee\s*shop|^cafe$|^coffee$/.test(primaryCuisine)
  ) {
    const url = pickVariant(spot.id, [
      'coffee_cafe_1.jpg',
      'coffee_cafe_2.jpg',
      'coffee_cafe_3.jpg',
      'coffee_cafe_4.jpg',
      'coffee_cafe_5.jpg',
    ]);
    const subtitle = url.endsWith('_1.jpg')
      ? ['Iced Spanish Latte', 'Caramel Macchiato']
      : url.endsWith('_3.jpg')
      ? ['Sea Salt Cold Brew Coffee', 'Iced Americano']
      : url.endsWith('_5.jpg')
      ? ['Creamy Café Cappuccino', 'Freshly Baked Pastries']
      : ['Handcrafted Café Latte', 'Fresh Espresso & Pastry'];
    return { imageUrl: url, popularItems: subtitle };
  }

  // 3. Secondary Grill / Chicken / Chinese checks on primary cuisine
  if (/grilled|barbecue/.test(primaryCuisine)) {
    return {
      imageUrl: '/images/cuisines/grill_shawarma_1.jpg',
      popularItems: ['Charcoal Grilled Pork & Chicken', 'Java Rice Meal'],
    };
  }
  if (/chinese/.test(allCuisines)) {
    return {
      imageUrl: '/images/cuisines/chinese_dimsum_2.jpg',
      popularItems: ['Chinese Fried Rice & Dimsum', 'Sweet & Sour Pork'],
    };
  }
  if (/american|diner/.test(primaryCuisine)) {
    return {
      imageUrl: '/images/cuisines/burger_fastfood_3.jpg',
      popularItems: ['Diner Cheeseburger & Fries', 'All-Day Breakfast Plate'],
    };
  }

  // 4. Default: Filipino Eatery / Carinderia / Lutong Bahay (spread cleanly across 5 distinct Filipino dishes)
  const filUrl = pickVariant(spot.id, [
    'filipino_1.jpg',
    'filipino_2.jpg',
    'filipino_3.jpg',
    'filipino_4.jpg',
    'filipino_5.jpg',
  ]);
  const filSubtitleByPhoto = {
    '/images/cuisines/filipino_1.jpg': ['Sizzling Pork Sisig Meal', 'Lutong-Bahay Rice Plate'],
    '/images/cuisines/filipino_2.jpg': ['Classic Chicken & Pork Adobo', 'Steamed Rice & Soup'],
    '/images/cuisines/filipino_3.jpg': ['Crispy Lechon Kawali Meal', 'Pinoy Lutong-Bahay'],
    '/images/cuisines/filipino_4.jpg': ['All-Day Silog Rice Meal', 'Fried Egg & Sinangag'],
    '/images/cuisines/filipino_5.jpg': ['Rich Peanut Kare-Kare & Rice', 'Home-Cooked Filipino Ulam'],
  };
  return {
    imageUrl: filUrl,
    popularItems: filSubtitleByPhoto[filUrl] ?? ['Classic Filipino Rice Meal', 'Lutong-Bahay Ulam'],
  };
}

const escSql = (s) => `'${String(s).replace(/'/g, "''")}'`;
const escSqlArray = (arr) => `ARRAY[${arr.map(escSql).join(', ')}]::text[]`;

async function main() {
  console.log('====================================================================');
  console.log(' Tinider Automated $0 Image & Menu Alignment Pipeline v2');
  console.log('====================================================================');

  await ensureCuisinePhotoPack();

  const foodspotFiles = fs.existsSync(FOODSPOTS_DIR) ? fs.readdirSync(FOODSPOTS_DIR) : [];
  const { byPrefix, rules } = buildBrandLookup(foodspotFiles);

  const dataset = JSON.parse(fs.readFileSync(DATASET_PATH, 'utf8'));
  const spots = dataset.food_spots ?? [];

  let curatedCount = 0;
  let brandReuseCount = 0;
  let cuisinePackCount = 0;
  let missingCount = 0;
  const sqlStatements = [];

  for (const spot of spots) {
    const idLower = String(spot.id).toLowerCase();

    // Clean noisy OSM semicolon name on UST-FS-134 ("Elconal Photo Services;Lugawan ni Carlos")
    if (spot.id === 'UST-FS-134' && spot.name.includes(';')) {
      spot.name = 'Lugawan ni Carlos';
    }

    // 0. Original curated storefront photo in public/images/foodspots/ (UST-FS-001..UST-FS-075)
    if (byPrefix.has(idLower)) {
      spot.image_url = byPrefix.get(idLower);
      curatedCount++;
      continue;
    }

    // Layer A — Exact Brand / Branch Reuse
    const matchedBrand = rules.find((r) => r.re.test(spot.name));
    if (matchedBrand) {
      spot.image_url = matchedBrand.url;
      spot.popular_items = matchedBrand.items;
      brandReuseCount++;
      sqlStatements.push(
        `UPDATE public.food_spots SET name = ${escSql(spot.name)}, image_url = ${escSql(spot.image_url)}, popular_items = ${escSqlArray(spot.popular_items)}, updated_at = now() WHERE id = ${escSql(spot.id)};`
      );
      continue;
    }

    // Layer B — Unified Dish Subtitle + Local Royalty-Free Cuisine Photo Pack
    const profile = resolveOsmSpotProfile(spot);
    const diskCheck = path.join(ROOT, 'public', profile.imageUrl);

    if (fs.existsSync(diskCheck)) {
      spot.image_url = profile.imageUrl;
      spot.popular_items = profile.popularItems;
      cuisinePackCount++;
      sqlStatements.push(
        `UPDATE public.food_spots SET name = ${escSql(spot.name)}, image_url = ${escSql(spot.image_url)}, popular_items = ${escSqlArray(spot.popular_items)}, updated_at = now() WHERE id = ${escSql(spot.id)};`
      );
    } else {
      missingCount++;
    }
  }

  // Save enriched src/data/food_dataset.json
  fs.writeFileSync(DATASET_PATH, `${JSON.stringify(dataset, null, 2)}\n`, 'utf8');

  // Save idempotent supabase/seed_image_updates.sql (updates OSM spots UST-FS-076..UST-FS-261 cleanly,
  // overwriting any prior mismatched cuisine preview paths while never touching curated UST-FS-001..075)
  const sqlHeader = `-- Idempotent Image & Dish Subtitle Alignment Updates for Tinider public.food_spots (${sqlStatements.length} OSM spots)
-- Safely updates UST-FS-076..UST-FS-261 without touching curated UST-FS-001..UST-FS-075 rows.

BEGIN;

${sqlStatements.join('\n')}

COMMIT;
`;
  fs.writeFileSync(SQL_OUT_PATH, sqlHeader, 'utf8');

  console.log('\nEnrichment Summary:');
  console.log(`  ✓ Direct curated stall photos (/images/foodspots/): ${curatedCount}`);
  console.log(`  ✓ Layer A — Exact brand/branch photo reuse:         ${brandReuseCount}`);
  console.log(`  ✓ Layer B — Aligned cuisine pack (/images/cuisines/): ${cuisinePackCount}`);
  console.log(`  ✓ Stalls remaining without a photo:                 ${missingCount}`);
  console.log(`  ✓ Wrote ${sqlStatements.length} UPDATE statements -> supabase/seed_image_updates.sql`);
  console.log('====================================================================');

  if (missingCount > 0) {
    throw new Error(`${missingCount} spots still lack a photo!`);
  }
}

main().catch((err) => {
  console.error('[enrich:images] Error:', err.message);
  process.exitCode = 1;
});
