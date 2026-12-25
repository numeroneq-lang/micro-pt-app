/*
 * Väljer övningar ur databasen efter redskap, tid, område och mål. Ingen övning hittas på här:
 * allt kommer från db.js. Ren logik så att den kan testas i Node.
 */
(function (root) {
  const DB = typeof module !== 'undefined' ? require('./db.js') : root.DB;

  const EQUIPMENT = { dumbbells: 'Hantlar', bench: 'Bänk', chair: 'Stol' };
  const AREAS = { all: 'Hela kroppen', legs: 'Ben och säte', chest: 'Bröst', back: 'Rygg', shoulders: 'Axlar', arms: 'Armar', core: 'Bål' };
  const MINUTES = { 5: { count: 3, blocks: 6 }, 15: { count: 9, blocks: 18 }, 30: { count: 9, blocks: 36 } };
  const GOALS = {
    strength: { label: 'Styrka', prep: 8, tempo: [3, 1, 2], hint: 'Långsamt tempo, 7 repetitioner per set' },
    endurance: { label: 'Uthållighet', prep: 10, tempo: [2, 1, 2], hint: 'Jämnt tempo, 8 repetitioner per set' },
    circulation: { label: 'Cirkulation', prep: 10, tempo: [2, 0, 2], hint: 'Rörligt tempo utan paus, 10 repetitioner per set' }
  };
  const PROGRAMS = [
    { id: 'energy', name: 'Mer energi', text: 'Rörelse för hela kroppen som får upp cirkulationen.', area: 'all', goal: 'circulation' },
    { id: 'core', name: 'Starkare bål', text: 'Mage och rygg som håller emot, utan sit-ups.', area: 'core', goal: 'strength' },
    { id: 'posture', name: 'Bättre hållning', text: 'Övre rygg och skuldror, motvikt till att sitta.', area: 'back', goal: 'endurance' },
    { id: 'legs', name: 'Starka ben', text: 'Lår och säte för trappor och uppresningar.', area: 'legs', goal: 'strength' },
    { id: 'whole', name: 'Grundstyrka', text: 'Hela kroppen i lugnt tempo.', area: 'all', goal: 'strength' }
  ];
  const AREA_ORDER = ['legs', 'back', 'chest', 'core', 'shoulders', 'arms'];

  function shuffle(list, random) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  /* Turas om mellan områdena så att helkroppspass blir balanserade */
  function balance(list) {
    const left = [...list], out = [];
    while (left.length) {
      for (const area of AREA_ORDER) {
        const i = left.findIndex(e => e.areas[0] === area);
        if (i >= 0) out.push(...left.splice(i, 1));
      }
      if (left.length && !left.some(e => AREA_ORDER.includes(e.areas[0]))) out.push(...left.splice(0));
    }
    return out;
  }

  /*
   * Returnerar { ids, prep, count, blocks, tempo, filled } eller null om det inte finns minst två
   * övningar att köra. filled = området räckte inte, så passet är kompletterat med annat.
   * Utan random blir urvalet alltid detsamma.
   */
  function buildPlan(selection, rejectedIds = [], random = null) {
    const { area = 'all', minutes = 5, equipment = [], goal = 'strength' } = selection;
    const size = MINUTES[minutes] || MINUTES[5];
    const style = GOALS[goal] || GOALS.strength;
    const sore = rejectedIds.flatMap(id => (DB.byId(id) || { joints: [] }).joints);

    let pool = DB.EXERCISES.filter(e => DB.available(e, equipment) && !rejectedIds.includes(e.id));
    if (random) pool = shuffle(pool, random);
    // övningar som använder valda redskap först, leder som gjort ont sist
    const rank = e => (e.joints.some(j => sore.includes(j)) ? 2 : 0) + (e.needs.length ? 0 : 1);
    pool.sort((a, b) => rank(a) - rank(b));

    const cardio = pool.filter(e => e.cardio);
    const muscle = pool.filter(e => !e.cardio);
    const inArea = area === 'all' ? balance(muscle) : muscle.filter(e => e.areas.includes(area));
    const rest = balance(muscle.filter(e => !inArea.includes(e)));
    // området först i sin huvudsakliga mening, sedan övningar där det bara är med på ett hörn
    if (area !== 'all') inArea.sort((a, b) => (b.areas[0] === area) - (a.areas[0] === area));

    // Cirkulation: pulshöjande först. Längre pass börjar alltid med en uppvärmning.
    const opening = goal === 'circulation' ? cardio.slice(0, 2) : minutes === 5 ? [] : cardio.slice(0, 1);
    const main = [...opening, ...inArea];
    const need = Math.max(0, size.count - main.length);
    // Fyll bara ut när området annars ger för lite variation
    const minimum = Math.min(size.count, minutes === 5 ? 3 : 6);
    const fill = main.length < minimum ? rest.slice(0, Math.min(need, minimum - main.length)) : [];
    const picked = [...main, ...fill].slice(0, size.count);
    if (picked.length < 2) return null;

    return {
      ids: picked.map(e => e.id), prep: style.prep, count: picked.length, blocks: size.blocks,
      tempo: style.tempo, filled: area !== 'all' && fill.length > 0
    };
  }

  /* Dosen för en övning i ett visst pass, som text */
  function dose(ex, sets, work, tempo) {
    if (ex.hold) return { sets, reps: `${work} sek` };
    const reps = work / (ex.tempo || tempo).reduce((a, b) => a + b);
    if (ex.dumbbells !== 'right') return { sets, reps: ex.alternate ? `${reps} växelvis` : String(reps) };
    return sets % 2 ? { sets, reps: `${reps}, byt arm varje set` } : { sets: sets / 2, reps: `${reps} / arm` };
  }

  const api = { EQUIPMENT, AREAS, MINUTES, GOALS, PROGRAMS, buildPlan, dose };
  if (typeof module !== 'undefined') module.exports = api;
  root.Program = api;
})(typeof window !== 'undefined' ? window : globalThis);
