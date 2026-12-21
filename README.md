# Tinider

[![Live Demo](https://img.shields.io/badge/Live_App-tinider--web.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://tinider-web.vercel.app)
[![PWA Ready](https://img.shields.io/badge/PWA-Offline_First-FFD84D?style=for-the-badge&logo=pwa&logoColor=382F27)](https://tinider-web.vercel.app)

[![React](https://img.shields.io/badge/React-18%2B-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0%2B-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-PWA-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-Neo--Brutalist-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-Physics-0055FF?style=flat-square&logo=framer&logoColor=white)](https://www.framer.com/motion/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_Realtime-3FCF8E?style=flat-square&logo=supabase&logoColor=black)](https://supabase.com/)
[![Leaflet](https://img.shields.io/badge/Leaflet-OpenStreetMap-199900?style=flat-square&logo=leaflet&logoColor=white)](https://leafletjs.com/)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](https://opensource.org/licenses/MIT)

> **Offline-first Progressive Web App for fast, zero-friction food decisions around UST and the U-Belt—zero app download required.**

🌐 **Live Application:** [tinider.vercel.app](https://tinider.vercel.app) 
**Original Android Reference (Flutter/Firebase v1.2):** [github.com/dwun03/tinider](https://github.com/dwun03/tinider)

---

### The Problem: The Break-Time Decision Window

University students on **15-to-30-minute class breaks** around the University of Santo Tomas (UST) and the Sampaloc/U-Belt area lose valuable break time to decision fatigue whenever choosing where to eat. Walking out of buildings like St. Raymund's or Roque Ruaño routinely triggers endless group debates across **Dapitan**, **P. Noval**, **Lacson**, and **España**.

Food delivery apps fail in this window: they carry high markups, **35-to-50-minute delivery wait times**, and long scrolling directories—while cellular dead zones inside campus buildings break typical web apps and map directories.

**Tinider** solves this by constraining options to a specific exit gate and student budget, turning group consensus into a fast, offline-capable swipe session with a deterministic fallback so nobody gets stuck hungry.

---

### Key Capabilities

- **Gate & Budget Pre-Filtering:** Forces two fast constraints before showing a single card—nearest UST exit gate (`Dapitan`, `P. Noval`, `Lacson`, or `España`) and localized student budget tier (`Tipid` ≤ ₱99, `Regular` ₱100–₱180, `Deserve 'Ko To` ≥ ₱181)—cutting out irrelevant stalls across campus.
- **Physics-Driven Craving Swiper + Keyboard Navigation:** Built with Framer Motion horizontal drag physics (`angle = dragOffsetX / cardWidth × 0.25` rad), card-stack peeking, live `CRAVE`/`PASS` tilt stamps, tactile `100 px` / `600 px/s` thresholds, and full desktop keyboard support (`ArrowLeft`/`A` to pass, `ArrowRight`/`D` to crave, numeric typing on room codes).
- **Deterministic Quick Match & "Bahala Na" Auto-Pick:** Supports Solo, offline Pass-the-Phone (2–8 players), and online 4-digit rooms (2–8 players). Every deck evaluates scores deterministically (`Right = +1`, `Super-Like = +2`, `Left = 0`), breaking ties by unique likes, shortest walk, and lowest meal price—with zero randomness if everyone passes on the entire deck.
- **3-Tier Offline-First Caching & Free Interactive Map:** Service Worker app-shell precaching paired with a **Supabase → `localStorage` → bundled `food_dataset.json`** fallback chain. Matched WalkCards render a live Leaflet + OpenStreetMap gate-to-stall route map when online, automatically fall back to a clean offline pin card with zero signal, and provide a free Google Maps walking deep link.
- **Zero-Login Saved Spots (CRUD) & Persistent Identity:** Uses silent Supabase Anonymous Sign-Ins (`signInAnonymously()`) so users bookmark WalkCards, toggle visited status, add/edit validated notes (≤ 120 characters), and delete entries across refreshes without creating an account—protected by Row Level Security (`auth.uid() = user_id`) and 8-second dead-zone timeouts.
- **Crowdsourced Updates, `/admin` Review & Tactile Audio:** Students can suggest missing stalls or report price/hours changes through a throttled RPC queue (`submit_spot_feedback`). Developers review, drop/adjust map pins, and publish live updates in one click via the passcode-gated `/?admin=1` dashboard (plus JSON/SQL export). All UI feedback and the match arpeggio run on zero-KB synthesized Web Audio API SFX with a persisted mute toggle.

---

### Live Deployments & Infrastructure

| Component | Platform | Role / Cost Tier |
| :--- | :--- | :--- |
| **Frontend PWA** | Vercel | Static edge hosting & auto-deploys (`Hobby` — $0) |
| **Database, Auth & Realtime** | Supabase | Postgres, RLS, Anonymous Auth, Atomic RPCs (`Free` — $0) |
| **Interactive WalkCard Map** | Leaflet + OpenStreetMap | Gate-to-stall pins & dashed route polyline (No API key — $0) |
| **Turn-by-Turn Navigation** | Google Maps Deep Link | Native walking handoff via `maps/dir/?api=1` ($0) |
| **Original Mobile Build** | Flutter + Firebase (`v1.2`) | [github.com/dwun03/tinider](https://github.com/dwun03/tinider) (Android APK reference) |

---

### System Architecture

Tinider Web is built as an offline-resilient PWA with atomic Postgres RPCs handling multi-user concurrency, owner isolation, and developer moderation—completely eliminating the need for a custom server or `service_role` exposure in the browser.

```text
[ Mobile Browser / Desktop Stage / Installed PWA ]
       │
       ▼
[ React + TypeScript + Vite Frontend (Vercel) ]
   ├── Responsive Shell (Full-bleed mobile / Bounded neo-brutalist desktop frame)
   ├── Screens: Splash · WhereAt · Group · Swipe · Match · WalkCard · Saved · /?admin=1
   ├── matchEngine.ts (Budget Filter, rankVotes Tie-Breaker, "Bahala Na" Fallback)
   ├── soundEffects.ts (Zero-KB Web Audio API SFX + tinider_sfx_muted)
   ├── WalkCardMap.tsx (Leaflet/OSM + Offline Fallback + Google Maps Deep Link)
   └── vite-plugin-pwa (Precached App Shell & Foodspot Assets)
       │
       ├── Tier 1 (Online, 8s Timeout) ──▶ [ Supabase Postgres + Realtime ]
       ├── Tier 2 (Offline / Cached)   ──▶ [ localStorage: tinider_food_spots_cache_v1 ]
       └── Tier 3 (Emergency Fallback) ──▶ [ Bundled src/data/food_dataset.json ]
                                                  │
                                                  ▼
                                 [ Supabase Backend (Free Tier) ]
                                    ├── Tables: food_spots · saved_spots · group_rooms
                                    │           room_members · room_votes · spot_submissions
                                    │           app_secrets (pgcrypto bcrypt, RLS locked)
                                    ├── Room RPCs: create_group_room · join_group_room
                                    │              record_room_swipe · complete_group_room
                                    ├── CRUD RPC:  save_walkcard_spot (preserves note/visited)
                                    └── Crowd/Dev: submit_spot_feedback (5 / 10 min limit)
                                                   admin_* RPCs (passcode verified server-side)
```

---

### Matching Engine & Scoring Rules

All sessions (`Solo`, offline `Pass-the-Phone`, and online `4-digit rooms`) share the same deterministic filter and scoring cascade—with `shuffleDeck = false` so every group member evaluates the exact same ordered deck.

#### Localized Budget Tiers

| Tier Label | Meal Range | Filter Rule (`average_meal`) |
| :--- | :--- | :--- |
| **`₱` Tipid** | Under ₱100 | `average_meal <= 99` |
| **`₱₱` Regular** | ₱100 – ₱180 | `100 <= average_meal <= 180` |
| **`₱₱₱` Deserve 'Ko To** | Above ₱180 | `average_meal >= 181` |

#### Scoring & 4-Step Tie-Breaker Cascade

| Action / Condition | Score | Deterministic Resolution |
| :--- | :--- | :--- |
| **Swipe Left (`Pass`)** | `0` | Recorded as passed; advances progress. |
| **Swipe Right (`Crave`)** | `+1` | Increments `totalScore` and `likeCount`. |
| **Super-Like (`Engine`)** | `+2` | Supported in backend schema/ranking cascade (`+2` weight). |
| **Tie-Breaker Order** | — | `totalScore DESC` → `likeCount DESC` → `walkingTimeMinutes ASC` → `averageMeal ASC`. |
| **"Bahala Na" Auto-Pick** | `top == 0` | If all cards are passed, deterministically selects the closest, cheapest filtered stall. |

---

### Tech Stack

| Domain | Technology | Role |
| :--- | :--- | :--- |
| **Frontend UI** | React 18+, TypeScript 5+, Vite | Component architecture, strict typing, fast mobile bundle (~100–300 KB). |
| **Styling & Motion** | Tailwind CSS, Framer Motion, Plus Jakarta Sans | Exact neo-brutalist design tokens (`#FFF8E9`, `#FFD84D`, `#382F27`), `₱` glyph support, 60fps card physics. |
| **Maps & Audio** | Leaflet, React Leaflet, OpenStreetMap, Web Audio API | Free gate-to-stall route map with offline fallback; zero-asset synthesized SFX. |
| **Icons & PWA** | Lucide React, `vite-plugin-pwa` | Clean iconography, installable manifest, auto-updating Service Worker cache. |
| **Backend & Security** | Supabase (Postgres, Auth, Realtime, RLS, `pgcrypto`) | Live food catalog, Anonymous Sign-In, row-locked RPC transactions, owner-isolated saved spots. |
| **Hosting & Tooling** | Vercel Hobby, Node.js Sync Scripts | Automatic GitHub edge deploys; bidirectional repo-to-DB verification (`sync:spots`, `verify:spots`). |

---

### Validation Benchmark (Original `v1.2` Usability Study)

Prior to migrating to the live-data PWA, the foundational `v1.2` Flutter/Firebase build was evaluated under **ICS26011.3CSC** using a 22-item Google Form instrument + System Usability Scale (SUS) with **N = 23 respondents** (21 on-campus UST students and 2 U-Belt/Sampaloc dormers; goal: ≥ 20):

| Metric | Result | Benchmark / Note |
| :--- | :--- | :--- |
| **Decision Speed (≤ 60 sec)** | **54.55%** (12/22) | 3 in `< 30s`, 9 in `30–60s` (vs. 10–15 min baseline) |
| **Decision Speed (≤ 2 min)** | **90.91%** (20/22) | First-use testing; 9.09% (2/22) took `> 2 min` |
| **Raw SUS Mean (N = 23)** | **76.63** (`SD = 17.54`, `Mdn = 80.00`) | Exceeds the 68 industry usability benchmark |
| **Adjusted SUS Mean (n = 19)** | **82.24** (`SD = 13.61`, `Mdn = 82.50`) | Excludes 4 straight-lined all-5 responses; meets ≥ 80 target |
| **Feature Rating Mean** | **4.58 / 5.00** | Highest: Instant Access / No Login (**4.78 / 5.00**) |

Tester feedback from that study directly drove this web release's three biggest upgrades: **interactive WalkCard maps**, **crowdsourced stall/price updates**, and **zero-install web access**.

---

### Repository Structure

```text
tinider-web/
├── public/
│   ├── icons/                      # PWA manifest icons & tinider_icon.svg
│   └── images/foodspots/           # Local stall photos (prefix-matched by spot.id)
├── scripts/
│   ├── sync-food-spots.mjs         # Exports live Supabase rows -> JSON & seed SQL
│   └── verify-seed.mjs             # Audits price bounds, gates, coords & images
├── src/
│   ├── components/
│   │   ├── TiniderWidgets.tsx      # BackButton, PrimaryButton, ContextPill
│   │   ├── FoodImage.tsx           # Image lookup + deterministic pastel fallback
│   │   └── WalkCardMap.tsx         # Leaflet gate-to-stall map + offline card fallback
│   ├── data/
│   │   └── food_dataset.json       # Tier 3 emergency offline fallback dataset
│   ├── lib/
│   │   ├── supabase.ts             # Supabase client + 8-second timeout wrapper
│   │   ├── matchEngine.ts          # Budget filter, rankVotes() & "Bahala Na" fallback
│   │   ├── foodSpotRepo.ts         # 3-tier stale-while-revalidate loader
│   │   ├── groupRoomService.ts     # 4-digit room RPCs & Realtime subscriptions
│   │   ├── savedSpotsService.ts    # Anonymous auth & Saved Spots CRUD
│   │   └── soundEffects.ts         # Web Audio API tactile SFX + mute persistence
│   ├── screens/
│   │   ├── SplashScreen.tsx        # Zero-login launch screen
│   │   ├── WhereAtScreen.tsx       # Gate, budget, mode selector & Suggest Stall trigger
│   │   ├── GroupScreens.tsx        # Online room keypad/lobby & Offline Pass-the-Phone
│   │   ├── SwipeScreens.tsx        # Framer Motion deck, MatchScreen & WalkCardScreen
│   │   └── SavedSpotsScreen.tsx    # Cloud-synced bookmarks, notes & visit history
│   └── main.tsx
├── supabase/
│   ├── schema.sql                  # Core tables, RLS policies & atomic room/CRUD RPCs
│   └── seed_food_spots.sql         # Idempotent food_spots seed with UST coordinates
├── vercel.json                     # SPA rewrite config
├── .env.example                    # Safe env var template
└── package.json
```
---

### Personal & Institutional Non-Affiliation Disclaimer

**Notice of Independent Development:** Tinider Web is an independent, non-commercial portfolio and educational migration project built on top of our original **ICS26011.3CSC Group 1** coursework app.

- **No Institutional or Commercial Affiliation:** This project is **not** affiliated, associated, authorized, endorsed by, or officially connected with the University of Santo Tomas (UST), any featured restaurant or food stall, GrabFood, Foodpanda, Google Maps, OpenStreetMap, or any third-party brand mentioned herein.
- **Price & Hours Accuracy:** Meal prices, walking times, operating hours, and map coordinates are community-curated estimates and may change without notice. Verify pricing and availability directly at each establishment.
- **Educational "As-Is" Status:** All source code, offline caches, and crowdsourced records are provided on an "as-is" basis without warranties of completeness or real-time accuracy.

---

### Authors & License

- **Web PWA Migration & Lead / CRUD:** Antonio III Buenafe ([GitHub](https://github.com/anton-buen) | [LinkedIn](https://www.linkedin.com/in/antonio-buenafe))
- **Original Flutter/Firebase `v1.2` Team (ICS26011.3CSC — Group 1):** Antonio III Buenafe (Lead / PM) · Dwayne Anthony Ilano (Frontend) · Marc Stephen Pangan (Backend & Logic) · Juan Miguel Quilantang (UI/UX) · Jan Enzo Bactad (QA & Testing)
- **License:** Distributed under the [MIT License](https://opensource.org/licenses/MIT).
