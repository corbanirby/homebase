// ─── Day and night (decided Nov 30) ───────────────────────────────────────────
// Real time with Atlanta's real sun and moon. Out in Atlanta it's Atlanta's sky right now;
// at your homebase it's Atlanta's sky at the same time on your own clock (your 9pm looks like
// Atlanta's 9pm). How dark the night gets depends on the moon: its phase and whether it's up.
// The darkest night has a floor, so shapes still show faintly.
// Sun and moon positions: the usual low-precision formulas (as in the SunCalc library).
const ATL = { lat: 33.749, lng: -84.388 };
const rad = Math.PI / 180, DAY = 86400000, J1970 = 2440588, J2000 = 2451545, OBL = rad * 23.4397;
const toDays = ms => ms / DAY - 0.5 + J1970 - J2000;
const rightAsc = (l, b) => Math.atan2(Math.sin(l) * Math.cos(OBL) - Math.tan(b) * Math.sin(OBL), Math.cos(l));
const declin = (l, b) => Math.asin(Math.sin(b) * Math.cos(OBL) + Math.cos(b) * Math.sin(OBL) * Math.sin(l));
const altitude = (H, phi, dec) => Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
const sidereal = (d, lw) => rad * (280.16 + 360.9856235 * d) - lw;
function sunCoords(d) {
  const M = rad * (357.5291 + 0.98560028 * d);
  const L = M + rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + rad * 102.9372 + Math.PI;
  return { dec: declin(L, 0), ra: rightAsc(L, 0) };
}
function moonCoords(d) {
  const L = rad * (218.316 + 13.176396 * d), M = rad * (134.963 + 13.064993 * d), F = rad * (93.272 + 13.229350 * d);
  const l = L + rad * 6.289 * Math.sin(M), b = rad * 5.128 * Math.sin(F);
  return { ra: rightAsc(l, b), dec: declin(l, b), dist: 385001 - 20905 * Math.cos(M) };
}
const altOf = (c, d) => altitude(sidereal(d, rad * -ATL.lng) - c.ra, rad * ATL.lat, c.dec) / rad;
export function sunAltitude(ms) { const d = toDays(ms); return altOf(sunCoords(d), d); }
export function moonAltitude(ms) { const d = toDays(ms); return altOf(moonCoords(d), d); }
// How much of the moon is lit (0 new, 1 full)
export function moonLit(ms) {
  const d = toDays(ms), s = sunCoords(d), m = moonCoords(d), sd = 149598000;
  const phi = Math.acos(Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra));
  const inc = Math.atan2(sd * Math.sin(phi), m.dist - sd * Math.cos(phi));
  return (1 + Math.cos(inc)) / 2;
}
// Minutes ahead of UTC on a clock in that zone (or this device's, without one)
function offsetMin(ms, zone) {
  if (!zone) return -new Date(ms).getTimezoneOffset();
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
    return Math.round((Date.UTC(+p.year, p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - ms) / 60000);
  } catch { return -300; }
}
// Testing: ?sky=22:30 sets the clock, ?moon=0..1 the moon's light (see setSkyOverride)
let override = null;
export function setSkyOverride(o) { override = o; cache.at = 0; }
try {
  const q = new URLSearchParams(location.search);
  if (q.has("sky") || q.has("moon")) override = { time: q.get("sky"), moon: q.has("moon") ? +q.get("moon") : null };
} catch { /* no location */ }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// The sky right now, out in Atlanta ("out") or at home ("home": shifted to your clock)
const cache = { at: 0, out: null, home: null };
export function sky(where = "out", now = Date.now()) {
  if (now - cache.at > 20000 || !cache.out) {
    cache.at = now; cache.out = skyAt(now); cache.home = skyAt(now + (offsetMin(now) - offsetMin(now, "America/New_York")) * 60000);
  }
  return where === "home" ? cache.home : cache.out;
}
// How much daylight there is at home at a given moment (0 night … 1 full day)
export function homeDayAt(ms) { return skyAt(ms + (offsetMin(ms) - offsetMin(ms, "America/New_York")) * 60000).day; }
export function skyAt(ms) {
  if (override?.time) { // a set Atlanta clock time, today
    const [h, m] = override.time.split(":").map(Number), off = offsetMin(ms, "America/New_York");
    const local = new Date(ms + off * 60000); local.setUTCHours(h || 0, m || 0, 0, 0); ms = local.getTime() - off * 60000;
  }
  const sun = sunAltitude(ms), malt = moonAltitude(ms), lit = override?.moon ?? moonLit(ms);
  // Daylight: full above 6°, gone by 12° below the horizon (dusk and dawn in between)
  const day = clamp((sun + 12) / 18, 0, 1);
  const moonlight = override?.moon != null ? lit : lit * clamp((malt + 2) / 10, 0, 1);
  // How dark the night layer is: a full moon about 0.5, a half moon about 0.68, no moon 0.86 (the floor).
  // While a creature lights the way for you the whole night is a little lighter: 0.46 / 0.63 / 0.8 (Dec 6)
  const dark = (1 - day) * (0.86 - 0.36 * moonlight), darkLit = (1 - day) * (0.8 - 0.34 * moonlight);
  const phase = day >= 1 ? "day" : day <= 0 ? "night" : sun > -3 && dark < 0.5 ? (new Date(ms).getUTCHours() - 5 + 24) % 24 < 12 ? "dawn" : "dusk" : "night";
  return { dark, darkLit, day, sun, moonUp: malt > 0, moon: lit, moonlight, phase };
}
