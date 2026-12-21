export interface LatLngPoint {
  lat: number;
  lng: number;
}

// University of Santo Tomas (UST) Sampaloc, Manila perimeter gate coordinates
export const UST_GATE_COORDINATES: Record<string, LatLngPoint> = {
  Dapitan: { lat: 14.6115, lng: 120.9873 },
  'P. Noval': { lat: 14.6081, lng: 120.9871 },
  Lacson: { lat: 14.6114, lng: 120.9911 },
  'España': { lat: 14.6070, lng: 120.9894 },
  Espana: { lat: 14.6070, lng: 120.9894 },
};

export function getGateCoordinates(gate: string): LatLngPoint {
  const normalized = gate.trim().toLowerCase();
  if (normalized.includes('dapitan')) return UST_GATE_COORDINATES.Dapitan;
  if (normalized.includes('noval')) return UST_GATE_COORDINATES['P. Noval'];
  if (normalized.includes('lacson')) return UST_GATE_COORDINATES.Lacson;
  if (normalized.includes('espa') || normalized.includes('españa')) {
    return UST_GATE_COORDINATES['España'];
  }
  return UST_GATE_COORDINATES['P. Noval'];
}

// Realistic Sampaloc / UST Manila street coordinates matched to each spot's nearest_gate and street_address
export const SPOT_COORDINATES: Record<string, LatLngPoint> = {
  'UST-FS-001': { lat: 14.6073, lng: 120.9872 }, // Mang Tootz — P. Noval cor. J. Barlin
  'UST-FS-002': { lat: 14.6121, lng: 120.9872 }, // Dimsum Treats — 1217 Juaning St. off Dapitan
  'UST-FS-003': { lat: 14.6112, lng: 120.9862 }, // Angkong Dimsum House — Asturias St. near Dapitan
  'UST-FS-004': { lat: 14.6113, lng: 120.9860 }, // Lovelite — 1224 Asturias St.
  'UST-FS-005': { lat: 14.6095, lng: 120.9859 }, // Santorini Korean — P. Noval near Dapitan
  'UST-FS-006': { lat: 14.6127, lng: 120.9876 }, // Tiger Winx — V. Concepcion / Dapitan
  'UST-FS-007': { lat: 14.6114, lng: 120.9861 }, // Chew York — Asturias St.
  'UST-FS-008': { lat: 14.6116, lng: 120.9859 }, // La Frontera Tex-Mex — 1240 Asturias St.
  'UST-FS-009': { lat: 14.6120, lng: 120.9876 }, // Dimsum Kitchen — Dapitan near Antonio
  'UST-FS-010': { lat: 14.6097, lng: 120.9858 }, // Las Tres Marias — 1177 P. Noval near Dapitan
  'UST-FS-011': { lat: 14.6062, lng: 120.9888 }, // Greens Carinderia — España beside The One
  'UST-FS-013': { lat: 14.6126, lng: 120.9906 }, // Ilar's Tapsilogan — A.H. Lacson cor. P. Florentino
  'UST-FS-014': { lat: 14.6121, lng: 120.9877 }, // 24 Chicken (Dapitan) — Dapitan near Antonio
  'UST-FS-015': { lat: 14.6115, lng: 120.9863 }, // Yeoubi Cafe — Asturias / Dapitan
  'UST-FS-016': { lat: 14.6078, lng: 120.9870 }, // Cow-Wow Sausage Haus — P. Noval
  'UST-FS-017': { lat: 14.6058, lng: 120.9889 }, // Lopez Canteen — P. Campa near España
  'UST-FS-018': { lat: 14.6079, lng: 120.9869 }, // J&G Foodhouse — P. Noval
  'UST-FS-019': { lat: 14.6116, lng: 120.9922 }, // iChill Theater Cafe — 1125 Dos Castillas St.
  'UST-FS-020': { lat: 14.6061, lng: 120.9885 }, // The One Santo Tomas Food Court — España cor. P. Noval
  'UST-FS-021': { lat: 14.6063, lng: 120.9889 }, // Funhan Mart — España near P. Noval
  'UST-FS-022': { lat: 14.6080, lng: 120.9865 }, // I. Delos Reyes Night Street Food Market
  'UST-FS-023': { lat: 14.6125, lng: 120.9879 }, // Midnight Coffee — Dapitan Area
  'UST-FS-024': { lat: 14.6137, lng: 120.9899 }, // James & Che BBQ House — Dapitan / Lacson Perimeter
  'UST-FS-025': { lat: 14.6062, lng: 120.9884 }, // Jollibee (España - P. Noval)
  'UST-FS-026': { lat: 14.6134, lng: 120.9897 }, // Nomu Cafe — 200 A.H. Lacson cor. Dapitan
  'UST-FS-027': { lat: 14.6077, lng: 120.9871 }, // Manila Cafe — 1015 P. Noval St.
  'UST-FS-028': { lat: 14.6114, lng: 120.9862 }, // Mang Larry's Isawan — FuseBox Asturias
  'UST-FS-029': { lat: 14.6114, lng: 120.9863 }, // Somedae Cafe — FuseBox Asturias
  'UST-FS-030': { lat: 14.6122, lng: 120.9875 }, // Al Jograts — Dapitan Area
  'UST-FS-031': { lat: 14.6128, lng: 120.9883 }, // Chowpoint — Dapitan cor. Rosarito
  'UST-FS-032': { lat: 14.6120, lng: 120.9874 }, // Hadouken — Dapitan Area
  'UST-FS-033': { lat: 14.6119, lng: 120.9875 }, // Pelis' Chicken — Dapitan St.
  'UST-FS-034': { lat: 14.6112, lng: 120.9861 }, // Chiquitos — Asturias St.
  'UST-FS-035': { lat: 14.6076, lng: 120.9867 }, // Enrico's Carinderia — G. Tolentino off P. Noval
  'UST-FS-036': { lat: 14.6126, lng: 120.9878 }, // Garaje Grill — Dapitan Area
  'UST-FS-037': { lat: 14.6125, lng: 120.9875 }, // Pho Cafe — Dapitan Area
  'UST-FS-038': { lat: 14.6121, lng: 120.9878 }, // Unli Grill Queen — Dapitan St.
  'UST-FS-039': { lat: 14.6066, lng: 120.9893 }, // Pinoy Bento Cafe — España Blvd.
  'UST-FS-040': { lat: 14.6083, lng: 120.9867 }, // Komplex Cafe — 1045 P. Noval St.
  'UST-FS-041': { lat: 14.6123, lng: 120.9880 }, // Cotti Coffee — 1229 Navarra cor. Dapitan
  'UST-FS-042': { lat: 14.6124, lng: 120.9875 }, // Masdan Coffee — 1237 Antonio St.
  'UST-FS-043': { lat: 14.6122, lng: 120.9879 }, // Calle Cafe — Dapitan St.
  'UST-FS-044': { lat: 14.6133, lng: 120.9895 }, // Mad Brews — Dapitan cor. Lacson
  'UST-FS-045': { lat: 14.6115, lng: 120.9915 }, // Black Scoop Cafe — A.H. Lacson Ave.
  'UST-FS-046': { lat: 14.6134, lng: 120.9874 }, // Chingu Dachi Cafe+ — Piy Margal cor. Don Quijote
  'UST-FS-047': { lat: 14.6098, lng: 120.9857 }, // Botsicake — P. Noval / Dapitan Stalls
  'UST-FS-048': { lat: 14.6065, lng: 120.9892 }, // Daegu Korean Mart — España Blvd.
  'UST-FS-049': { lat: 14.6134, lng: 120.9894 }, // Jollibee (Dapitan) — Dapitan cor. Lacson
  'UST-FS-050': { lat: 14.6074, lng: 120.9906 }, // Acustica Bistro & Lounge — 1508 España Blvd.
  'UST-FS-051': { lat: 14.6060, lng: 120.9886 }, // McDonald's (España - P. Noval)
  'UST-FS-052': { lat: 14.6135, lng: 120.9896 }, // McDonald's (Dapitan - Lacson)
  'UST-FS-053': { lat: 14.6061, lng: 120.9887 }, // KFC (España - P. Noval)
  'UST-FS-054': { lat: 14.6064, lng: 120.9890 }, // Chowking (España - P. Noval)
  'UST-FS-055': { lat: 14.6065, lng: 120.9891 }, // Mang Inasal (España)
  'UST-FS-056': { lat: 14.6061, lng: 120.9885 }, // Tokyo Tokyo (The One Santo Tomas)
  'UST-FS-057': { lat: 14.6061, lng: 120.9886 }, // BonChon Chicken (The One Santo Tomas)
  'UST-FS-058': { lat: 14.6133, lng: 120.9896 }, // Starbucks (Dapitan - Lacson)
  'UST-FS-059': { lat: 14.6066, lng: 120.9894 }, // Starbucks (España - P. Noval)
  'UST-FS-060': { lat: 14.6122, lng: 120.9881 }, // Bo's Coffee (Dapitan) — Dapitan near Navarra
  'UST-FS-061': { lat: 14.6112, lng: 120.9917 }, // Seattle's Best Coffee (Lacson)
  'UST-FS-062': { lat: 14.6132, lng: 120.9898 }, // Army Navy Burger + Burrito (Lacson)
  'UST-FS-063': { lat: 14.6129, lng: 120.9901 }, // Yellow Cab Pizza Co. (Lacson)
  'UST-FS-064': { lat: 14.6079, lng: 120.9912 }, // Shakey's Pizza Parlor (España) — near M. Dela Fuente
  'UST-FS-065': { lat: 14.6059, lng: 120.9888 }, // Tapa King (España) — near P. Campa
  'UST-FS-066': { lat: 14.6110, lng: 120.9918 }, // Pancake House (Lacson)
  'UST-FS-067': { lat: 14.6130, lng: 120.9890 }, // Pares Retiro (Dapitan)
  'UST-FS-068': { lat: 14.6074, lng: 120.9873 }, // 24 Chicken (P. Noval) — near J. Barlin
  'UST-FS-069': { lat: 14.6094, lng: 120.9860 }, // Bacsilog (P. Noval) — near Dapitan
  'UST-FS-070': { lat: 14.6062, lng: 120.9885 }, // Turks Shawarma (The One)
  'UST-FS-071': { lat: 14.6111, lng: 120.9863 }, // Koomi (Asturias - Dapitan)
  'UST-FS-072': { lat: 14.6120, lng: 120.9877 }, // Macao Imperial Tea (Dapitan)
  'UST-FS-073': { lat: 14.6062, lng: 120.9886 }, // Gong Cha (The One Santo Tomas)
  'UST-FS-074': { lat: 14.6063, lng: 120.9886 }, // Dunkin' (España - P. Noval)
  'UST-FS-075': { lat: 14.6122, lng: 120.9880 }, // 7-Eleven (Dapitan - Navarra)
};
