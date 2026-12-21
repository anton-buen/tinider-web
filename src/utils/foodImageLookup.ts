// Case-insensitive lookup matching spot.id.toLowerCase() to the filename prefix before the first '_'
// Mirrors tinider-ref/lib/widgets/food_image_placeholder.dart

const FOODSPOT_FILENAMES = [
  'ust-fs-001_mang_tootz_food_house.jpg',
  'ust-fs-002_dimsum_treats_juaning.jpg',
  'ust-fs-003_angkong_dimsum_house.jpg',
  'ust-fs-004_lovelite.jpg',
  'ust-fs-005_santorini_korean_restaurant.jpg',
  'ust-fs-006_tiger_winx.jpg',
  'ust-fs-007_chew_york.jpg',
  'ust-fs-008_la_frontera_tex_mex.jpg',
  'ust-fs-009_dimsum_kitchen_dapitan.jpg',
  'ust-fs-010_las_tres_marias.jpg',
  'ust-fs-011_green_place_carinderia.jpg',
  'ust-fs-013_ilar_s_tapsilogan.jpg',
  'ust-fs-014_24_chicken_dapitan.jpg',
  'ust-fs-015_yeoubi_cafe.jpg',
  'ust-fs-016_cow_wow_sausage_haus.jpg',
  'ust-fs-017_lopez_canteen.jpg',
  'ust-fs-018_j_g_foodhouse.jpg',
  'ust-fs-019_ichill_theater_cafe.jpg',
  'ust-fs-020_the_one_santo_tomas_food_court.jpg',
  'ust-fs-021_funhan_mart_espana.jpg',
  'ust-fs-022_i_delos_reyes_night_street_food_market.jpg',
  'ust-fs-023_midnight_coffee.jpg',
  'ust-fs-024_james_che_bbq_house.jpg',
  'ust-fs-025_jollibee_espana_p_noval.jpg',
  'ust-fs-026_nomu_cafe_ust_dapitan.jpg',
  'ust-fs-027_manila_cafe.jpg',
  'ust-fs-028_mang_larry_s_isawan_fusebox.jpg',
  'ust-fs-029_somedae_cafe.jpg',
  'ust-fs-030_al_jograts.jpg',
  'ust-fs-031_chowpoint.jpg',
  'ust-fs-032_hadouken.jpg',
  'ust-fs-033_pelis_chicken.jpg',
  'ust-fs-034_chiquitos.jpg.jpg',
  'ust-fs-035_enrico_s_carinderia.jpg',
  'ust-fs-036_garaje_grill.jpg',
  'ust-fs-037_pho_cafe.jpg',
  'ust-fs-038_unli_grill_queen.jpg',
  'ust-fs-039_pinoy_bento_cafe.jpg',
  'ust-fs-040_komplex_cafe.jpg',
  'ust-fs-041_cotti_coffee_u_belt.jpg',
  'ust-fs-042_masdan_coffee.jpg',
  'ust-fs-043_calle_cafe_dapitan.jpg',
  'ust-fs-044_mad_brews.jpg',
  'ust-fs-045_black_scoop_cafe_lacson.jpg',
  'ust-fs-046_chingu_dachi_cafe.jpg',
  'ust-fs-047_botsicake_p_noval.jpg',
  'ust-fs-048_daegu_korean_mart.jpg',
  'ust-fs-049_jollibee_dapitan.jpg',
  'ust-fs-050_acustica_bistro_lounge.jpg',
  'ust-fs-051_mcdonald_s_espana_p_noval.jpg',
  'ust-fs-052_mcdonald_s_dapitan_lacson.jpg',
  'ust-fs-053_kfc_espana_p_noval.jpg',
  'ust-fs-054_chowking_espana_p_noval.jpg',
  'ust-fs-055_mang_inasal_espana.jpg',
  'ust-fs-056_tokyo_tokyo_the_one_santo_tomas.jpg',
  'ust-fs-057_bonchon_chicken_the_one_santo_tomas.jpg',
  'ust-fs-058_starbucks_dapitan_lacson.jpg',
  'ust-fs-059_starbucks_espana_p_noval.jpg',
  'ust-fs-060_bo_s_coffee_dapitan.jpg',
  'ust-fs-061_seattle_s_best_coffee_lacson.jpg',
  'ust-fs-062_army_navy_burger_burrito_lacson.jpg',
  'ust-fs-063_yellow_cab_pizza_co_lacson.jpg',
  'ust-fs-064_shakey_s_pizza_parlor_espana.jpg',
  'ust-fs-065_tapa_king_espana.jpg',
  'ust-fs-066_pancake_house_lacson.jpg',
  'ust-fs-067_pares_retiro_dapitan.jpg',
  'ust-fs-068_24_chicken_p_noval.jpg.jpg',
  'ust-fs-069_bacsilog_p_noval.jpg',
  'ust-fs-070_turks_shawarma_the_one.jpg',
  'ust-fs-071_koomi_asturias_dapitan.jpg',
  'ust-fs-072_macao_imperial_tea_dapitan.jpg',
  'ust-fs-073_gong_cha_the_one_santo_tomas.jpg',
  'ust-fs-074_dunkin_espana_p_noval.jpg',
  'ust-fs-075_7_eleven_dapitan_navarra.jpg',
] as const;

const IMAGE_LOOKUP_BY_PREFIX: Record<string, string> = Object.fromEntries(
  FOODSPOT_FILENAMES.map((filename) => {
    const prefix = filename.split('_')[0].toLowerCase();
    return [prefix, `/images/foodspots/${filename}`];
  })
);

export function resolveFoodSpotImageUrl(spotId: string, explicitImageUrl?: string | null): string | null {
  if (explicitImageUrl && explicitImageUrl.trim().length > 0) {
    return explicitImageUrl.trim();
  }
  return IMAGE_LOOKUP_BY_PREFIX[spotId.trim().toLowerCase()] ?? null;
}
