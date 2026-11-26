/**
 * Dot-matrix geometry for the 64 districts of Bangladesh.
 *
 * Each district is approximated by one or two weighted centres (sized by district area). Every cell
 * of a hexagonal grid is assigned to the centre it is relatively closest to, and kept only if it
 * falls inside that centre's radius. The union of these discs traces the country's outline closely
 * enough for a stylised map. Two exclusion rules carve out Tripura and the Meghalaya border.
 *
 * Computed once per server process (~1,100 dots, a few milliseconds).
 */

type Centre = [lat: number, lng: number];
// id → [lat, lng, area km²]. Approximate geographic centroids, not district headquarters.
const DISTRICTS: Record<string, [number, number, number]> = {
  dhaka: [23.8, 90.33, 1464], faridpur: [23.55, 89.85, 2073], gazipur: [24.07, 90.43, 1800], gopalganj: [23.02, 89.88, 1490],
  kishoreganj: [24.38, 90.95, 2689], madaripur: [23.2, 90.15, 1145], manikganj: [23.85, 89.95, 1379], munshiganj: [23.5, 90.42, 955],
  narayanganj: [23.68, 90.55, 700], narsingdi: [23.98, 90.75, 1141], rajbari: [23.72, 89.55, 1119], shariatpur: [23.22, 90.4, 1182], tangail: [24.3, 89.95, 3414],
  bandarban: [21.85, 92.35, 4479], brahmanbaria: [23.95, 91.05, 1927], chandpur: [23.22, 90.75, 1704], chattogram: [22.4, 91.85, 5283],
  coxsbazar: [21.45, 92.05, 2492], cumilla: [23.4, 91.05, 3085], feni: [22.98, 91.42, 928], khagrachhari: [23.15, 91.95, 2700],
  lakshmipur: [22.85, 90.83, 1456], noakhali: [22.62, 91.1, 3601], rangamati: [22.85, 92.25, 6116],
  bogura: [24.85, 89.37, 2920], joypurhat: [25.08, 89.05, 965], naogaon: [24.88, 88.75, 3436], natore: [24.4, 89.05, 1896],
  chapainawabganj: [24.7, 88.22, 1702], pabna: [24.0, 89.35, 2372], rajshahi: [24.45, 88.55, 2407], sirajganj: [24.4, 89.6, 2498],
  bagerhat: [22.3, 89.78, 3959], chuadanga: [23.62, 88.85, 1177], jashore: [23.1, 89.15, 2606], jhenaidah: [23.5, 89.1, 1964],
  khulna: [22.35, 89.45, 4394], kushtia: [23.88, 89.05, 1621], magura: [23.45, 89.43, 1049], meherpur: [23.8, 88.68, 716],
  narail: [23.12, 89.55, 990], satkhira: [22.3, 89.12, 3858],
  barguna: [22.05, 90.08, 1831], barishal: [22.78, 90.3, 2785], bhola: [22.3, 90.75, 3403], jhalokati: [22.6, 90.18, 707],
  patuakhali: [22.15, 90.38, 3221], pirojpur: [22.48, 89.95, 1308],
  habiganj: [24.3, 91.45, 2637], moulvibazar: [24.35, 91.85, 2799], sunamganj: [24.98, 91.3, 3670], sylhet: [24.92, 91.95, 3490],
  dinajpur: [25.62, 88.72, 3438], gaibandha: [25.3, 89.55, 2179], kurigram: [25.7, 89.7, 2296], lalmonirhat: [26.05, 89.3, 1241],
  nilphamari: [25.95, 88.92, 1580], panchagarh: [26.3, 88.55, 1405], rangpur: [25.7, 89.25, 2368], thakurgaon: [25.97, 88.35, 1810],
  jamalpur: [25.05, 89.85, 2032], mymensingh: [24.7, 90.4, 4363], netrokona: [24.85, 90.85, 2810], sherpur: [25.1, 90.08, 1364],
};
// Long or coastal districts get two centres so the coast, the Sundarbans and the Teknaf peninsula fill in.
const MULTI: Record<string, Centre[]> = {
  coxsbazar: [[21.5, 92.0], [20.98, 92.22]],
  chattogram: [[22.78, 91.62], [22.25, 91.9]],
  khulna: [[22.72, 89.5], [22.05, 89.48]],
  satkhira: [[22.62, 89.08], [22.02, 89.18]],
  bagerhat: [[22.62, 89.8], [22.02, 89.78]],
  rangamati: [[23.15, 92.15], [22.55, 92.28]],
  bandarban: [[22.1, 92.3], [21.62, 92.4]],
  noakhali: [[22.8, 91.1], [22.4, 91.08]],
  bhola: [[22.55, 90.7], [22.05, 90.78]],
  patuakhali: [[22.35, 90.35], [21.95, 90.3]],
  sunamganj: [[25.05, 91.1], [24.92, 91.5]],
  mymensingh: [[24.85, 90.3], [24.5, 90.42]],
};
const TRIPURA: Centre[] = [[24.25, 91.62], [24.22, 92.4], [23.45, 92.4], [23.42, 92.05], [22.93, 91.72], [23.02, 91.5], [23.25, 91.32], [23.55, 91.22], [23.85, 91.26], [24.05, 91.42]];

const LAT0 = 26.75;
const LNG0 = 87.95;
const K = Math.cos((23.7 * Math.PI) / 180);
const SCALE = 100; // SVG units per degree of latitude
const STEP = 0.118; // grid spacing in degrees
const SPREAD = 1.3;

export const MAP_WIDTH = Math.round((92.8 - LNG0) * K * SCALE);
export const MAP_HEIGHT = Math.round((LAT0 - 20.55) * SCALE);
export const DOT_RADIUS = +(STEP * SCALE * 0.36).toFixed(2);
export const DOT_PITCH = +(STEP * SCALE).toFixed(2);

export const project = (lat: number, lng: number) => [((lng - LNG0) * K) * SCALE, (LAT0 - lat) * SCALE] as const;

function inPoly(lat: number, lng: number, poly: Centre[]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ai, bi] = poly[i];
    const [aj, bj] = poly[j];
    if (ai > lat !== aj > lat && lng < bi + ((lat - ai) * (bj - bi)) / (aj - ai)) c = !c;
  }
  return c;
}

export type DistrictShape = { id: string; d: string; lat: number; cx: number; cy: number };

let cached: DistrictShape[] | null = null;
export function districtShapes(): DistrictShape[] {
  if (cached) return cached;
  const centres: { id: string; x: number; y: number; r: number }[] = [];
  for (const [id, [lat, lng, area]] of Object.entries(DISTRICTS)) {
    const cs = MULTI[id] ?? [[lat, lng]];
    for (const [la, ln] of cs) {
      const [x, y] = [(ln - LNG0) * K, LAT0 - la];
      centres.push({ id, x, y, r: (Math.sqrt(area / cs.length / Math.PI) / 111) * SPREAD * (cs.length > 1 ? 1.12 : 1) });
    }
  }
  const W = (92.8 - LNG0) * K;
  const H = LAT0 - 20.55;
  const rows = Math.floor(H / (STEP * 0.866)) + 1;
  const cols = Math.floor(W / STEP) + 1;
  const dots: Record<string, string[]> = {};
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const x = c * STEP + (r % 2 ? STEP / 2 : 0);
      const y = r * STEP * 0.866;
      const lat = LAT0 - y;
      const lng = x / K + LNG0;
      if (inPoly(lat, lng, TRIPURA) || (lat > 25.21 && lng > 89.93)) continue;
      let best = "";
      let bv = 1;
      for (const ce of centres) {
        const v = Math.hypot(x - ce.x, y - ce.y) / ce.r;
        if (v < bv) {
          bv = v;
          best = ce.id;
        }
      }
      if (best) (dots[best] ??= []).push(`M${(x * SCALE).toFixed(1)} ${(y * SCALE).toFixed(1)}h0`);
    }
  cached = Object.entries(DISTRICTS).map(([id, [lat, lng]]) => {
    const [cx, cy] = project(lat, lng);
    return { id, lat, cx: +cx.toFixed(1), cy: +cy.toFixed(1), d: (dots[id] ?? []).join("") };
  });
  return cached;
}

/** Tetulia (northernmost) and Teknaf (southernmost) anchor the map's labels. */
export const EXTREMES = {
  tetulia: project(26.48, 88.36),
  teknaf: project(20.86, 92.3),
};
