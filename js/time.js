// ============================================================
// time.js — in-game clock and seasons.
// 1 real second = 1 in-game minute, so a day lasts 24 minutes.
// Each season lasts 3 days; a full year is just under 5 hours of play.
// Species each have a favourite season and time of day.
// ============================================================
const DAY_MIN = 24 * 60, SEASON_DAYS = 3;
const TIMES = ["dawn", "day", "dusk", "night"];
function clockInfo(totalMin) {
  const day = Math.floor(totalMin / DAY_MIN), minOfDay = totalMin % DAY_MIN, hour = minOfDay / 60;
  const season = Math.floor(day / SEASON_DAYS) % 4;
  const tod = hour >= 5 && hour < 8 ? 0 : hour >= 8 && hour < 17 ? 1 : hour >= 17 && hour < 20.5 ? 2 : 3;
  const h = Math.floor(hour), m = Math.floor(minOfDay % 60), h12 = ((h + 11) % 12) + 1;
  return { day: day + 1, hour, season, seasonName: SEASON_NAMES[season], tod, todName: TIMES[tod],
    label: `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`, dayOfSeason: (day % SEASON_DAYS) + 1 };
}
// favourite season / time per species (fixed). Night-ish parts lean nocturnal.
function speciesPrefs(sp) {
  const season = Math.floor(hash2(sp.id, 11) * 4);
  let tod = Math.floor(hash2(sp.id, 29) * 4);
  if (sp.head === 2 || sp.head === 8 || sp.body === 3) tod = 3;      // catfish, ambush hunters and eels feed at night
  return { season, tod };
}
function prefMultiplier(sp, season, tod) {
  const p = speciesPrefs(sp);
  return (p.season === season ? 2.2 : 0.75) * (p.tod === tod ? 2.2 : 0.8);
}
