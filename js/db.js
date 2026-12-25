/*
 * VERIFIERAD ÖVNINGSDATABAS. primary/secondary är muskelgrupper på 3D-figuren.
 * Ändelsen :L / :R betyder bara vänster/höger sida.
 * pauseAt: var pausen ligger ('stretched' = nedbromsat läge, 'contracted' = lyft läge).
 * joints: leder som belastas. Utbytesknappen går aldrig till en övning som belastar den led som gjorde ont.
 */
(function (root) {
  const MUSCLE_LABELS = {
    chest: 'Bröst', frontDelt: 'Främre axel', sideDelt: 'Sidoaxel', rearDelt: 'Bakre axel',
    biceps: 'Biceps', triceps: 'Triceps', forearm: 'Underarm', abs: 'Raka magmuskeln',
    obliques: 'Sneda magmuskler', traps: 'Kappmuskeln (övre rygg)', lats: 'Breda ryggmuskeln',
    lowerBack: 'Ländrygg', glutes: 'Säte', quads: 'Framsida lår', hamstrings: 'Baksida lår',
    adductors: 'Insida lår', calves: 'Vader', shins: 'Framsida underben'
  };

  const T = [3, 1, 2];
  // Dosen är den som det guidade passet faktiskt ger (se session.js)
  const base = { sets: 2, reps: '7', tempo: T, pauseAt: 'stretched' };
  const EXERCISES = [
    { id: 'db-bench-press', name: 'Neutral hantelpress på bänk', mode: 'gym', anim: 'bench-press', bench: 'flat', dumbbells: 'both',
      joints: ['axel'], jointTag: 'Axel',
      primary: ['chest', 'triceps'], secondary: ['frontDelt', 'forearm', 'abs'],
      cues: ['Håll handflatorna mot varandra och armbågarna i ca 45° vinkel.', 'Dra ner skulderbladen mjukt mot bänken innan du sänker.', 'Bromsa kontrollerat i 3 sekunder ner mot bröstkorgen.'],
      note: 'Neutralt grepp avlastar axelleden medan bröst och triceps jobbar.' },
    { id: 'db-one-arm-row', name: 'Enarms hantelrodd mot bänk', mode: 'gym', anim: 'one-arm-row', bench: 'row', dumbbells: 'right',
      sets: 1, reps: '7 / arm', pauseAt: 'contracted', joints: ['rygg'], jointTag: 'Rygg',
      primary: ['lats:R', 'traps', 'rearDelt:R'], secondary: ['biceps:R', 'forearm:R', 'abs', 'lowerBack'],
      cues: ['Vänster knä och hand på bänken, höger fot stadigt i golvet. Plan rygg.', 'Dra höger armbåge bakåt mot höften, inte upp mot örat.', 'Pausa 1 sekund i toppen och sänk sedan långsamt.'],
      note: 'Stärker rygg och skulderblad med bänken som avlastning. Byt sida efter varje set (figuren visar höger arm).' },
    { id: 'db-goblet-squat', name: 'Goblet-knäböj med hantel', mode: 'gym', anim: 'goblet-squat', dumbbells: 'goblet',
      joints: ['knä', 'höft'], jointTag: 'Knä/Höft',
      primary: ['quads', 'glutes'], secondary: ['adductors', 'abs', 'lowerBack', 'calves'],
      cues: ['Håll hanteln med båda händerna nära bröstet.', 'Sätt dig bakåt med stolt bröstkorg och knäna i linje med tårna.', 'Pressa upp genom hela foten och stanna med 2–3 reps i tanken.'],
      note: 'Tränar lår, säte och bålstabilitet i lugnt tempo.' },
    { id: 'db-scaption', name: 'Scaption / Hantellyft snett framåt', mode: 'gym', anim: 'scaption', dumbbells: 'both',
      pauseAt: 'contracted', joints: ['axel'], jointTag: 'Axel',
      primary: ['sideDelt', 'frontDelt'], secondary: ['traps', 'abs'],
      cues: ['Lyft hantlarna ca 30° snett framåt, tummarna uppåt, till axelhöjd.', 'Håll axlarna sänkta bort från öronen genom hela lyftet.', 'Bromsa lugnt i 3 sekunder tillbaka till sidorna.'],
      note: 'Axelvänlig bana som minskar risken för inklämning.' },
    { id: 'bw-chair-squat', name: 'Stol-knäböj i slow-motion', mode: 'bodyweight', anim: 'chair-squat', bench: 'seat',
      joints: ['knä', 'höft'], jointTag: 'Knä/Höft',
      primary: ['quads', 'glutes'], secondary: ['adductors', 'abs', 'lowerBack', 'calves'],
      cues: ['Sätt dig mjukt och tyst ner mot bänken/stolen i 3 sekunder.', 'Pausa 1 sekund i bottenläget utan att slappna av helt.', 'Res dig kontrollerat utan att ta fart med överkroppen.'],
      note: 'Vardagsstyrka, balans och benmassa efter 50.' },
    { id: 'bw-glute-bridge', name: 'Höftlyft (Glute Bridge)', mode: 'bodyweight', anim: 'glute-bridge',
      pauseAt: 'contracted', joints: ['höft', 'rygg'], jointTag: 'Höft/Ländrygg',
      primary: ['glutes', 'hamstrings'], secondary: ['abs', 'lowerBack', 'quads'],
      cues: ['Ligg på rygg med böjda knän och fötterna stadigt i golvet.', 'Spänn sätet för att lyfta höften till en rak linje.', 'Pausa 1 sekund i toppen och sänk sedan långsamt.'],
      note: 'Aktiverar säte och baksida lår utan att belasta knäna nämnvärt.' },
    { id: 'bw-bench-pushup', name: 'Armhävning mot bänk', mode: 'bodyweight', anim: 'bench-pushup', bench: 'incline',
      joints: ['axel', 'handled'], jointTag: 'Bröst/Axel',
      primary: ['chest', 'triceps'], secondary: ['frontDelt', 'abs', 'obliques'],
      cues: ['Händerna strax utanför axelbredd på bänken, rak linje från huvud till hälar.', 'Låt armbågarna gå snett bakåt i ca 45° vinkel.', 'Sänk bröstet lugnt i 3 sekunder och pressa stadigt upp.'],
      note: 'Lutningen minskar belastningen på axlar och handleder jämfört med golvet.' },
    { id: 'bw-calf-raise', name: 'Vadpress i lugnt tempo', mode: 'bodyweight', anim: 'calf-raise',
      pauseAt: 'contracted', joints: ['fotled'], jointTag: 'Vad/Fotled',
      primary: ['calves'], secondary: ['shins', 'abs'],
      cues: ['Gå lugnt upp på framfoten och håll balansen med lätt bålspänning.', 'Pausa 1 sekund högst upp.', 'Sänk hälarna i 3 sekunder för skonsam senträning.'],
      note: 'Stärker vader och hälsenor.' },
    { id: 'bw-plank-bench', name: 'Planka mot bänk', mode: 'bodyweight', anim: 'plank-bench', bench: 'incline', reps: '42 sek',
      hold: 42, joints: ['axel', 'handled', 'rygg'], jointTag: 'Bål/Rygg',
      primary: ['abs', 'obliques'], secondary: ['frontDelt', 'glutes', 'quads'],
      cues: ['Händerna stadigt på bänken med rak linje genom hela kroppen.', 'Dra in naveln lätt och andas lugnt genom näsan.', 'Avbryt direkt om ländryggen börjar svanka.'],
      note: 'Bygger bålstabilitet i lutad, avlastad position.' }
  ].map(e => Object.assign({}, base, e));

  const ALTERNATIVES = {
    'db-bench-press': ['bw-bench-pushup', 'bw-glute-bridge', 'bw-calf-raise'],
    'db-one-arm-row': ['bw-glute-bridge', 'bw-calf-raise', 'bw-chair-squat'],
    'db-goblet-squat': ['bw-chair-squat', 'bw-glute-bridge', 'bw-calf-raise'],
    'db-scaption': ['bw-calf-raise', 'bw-glute-bridge', 'bw-chair-squat'],
    'bw-chair-squat': ['bw-glute-bridge', 'bw-calf-raise', 'bw-bench-pushup'],
    'bw-glute-bridge': ['bw-calf-raise', 'bw-bench-pushup'],
    'bw-bench-pushup': ['bw-glute-bridge', 'bw-calf-raise', 'bw-chair-squat'],
    'bw-calf-raise': ['bw-glute-bridge', 'bw-chair-squat', 'bw-bench-pushup'],
    'bw-plank-bench': ['bw-glute-bridge', 'bw-calf-raise', 'bw-chair-squat']
  };

  const byId = id => EXERCISES.find(e => e.id === id);

  /*
   * Välj ersättare: aldrig en övning som redan är i passet eller som gjort ont tidigare i passet.
   * Ett byte på bänk -> armhävning är tillåtet för att den är en skonsammare variant av samma rörelse;
   * i övrigt får ersättaren inte belasta någon av samma leder.
   */
  function findAlternative(currentId, workoutIds, rejectedIds = []) {
    const cur = byId(currentId);
    const id = (ALTERNATIVES[currentId] || []).find(a => {
      if (workoutIds.includes(a) || rejectedIds.includes(a)) return false;
      const alt = byId(a);
      const gentlerSame = currentId === 'db-bench-press' && a === 'bw-bench-pushup';
      return gentlerSame || !alt.joints.some(j => cur.joints.includes(j));
    });
    if (!id) return null;
    const alt = byId(id);
    return { exercise: alt, sameMuscle: alt.primary.some(m => cur.primary.includes(m)) };
  }

  /*
   * Sätt ihop ett pass med samma antal övningar som önskat, utan de bortvalda. En bortvald ersätts
   * enligt utbytesreglerna. Räcker de inte fylls det på med övningar som inte belastar någon led
   * som gjort ont. null = det går inte att sätta ihop ett helt pass.
   */
  function buildWorkout(preferredIds, rejectedIds = []) {
    const ids = preferredIds.map(id => rejectedIds.includes(id) ? null : id);
    const taken = () => ids.filter(Boolean);
    preferredIds.forEach((id, i) => {
      if (ids[i]) return;
      const found = findAlternative(id, taken(), rejectedIds);
      if (found) ids[i] = found.exercise.id;
    });
    const sore = rejectedIds.flatMap(id => byId(id).joints);
    ids.forEach((id, i) => {
      if (id) return;
      const mode = byId(preferredIds[i]).mode;
      const spare = EXERCISES
        .filter(e => !taken().includes(e.id) && !rejectedIds.includes(e.id) && !e.joints.some(j => sore.includes(j)))
        .sort((a, b) => (b.mode === mode) - (a.mode === mode))[0];
      if (spare) ids[i] = spare.id;
    });
    return ids.every(Boolean) ? ids : null;
  }

  const api = { EXERCISES, MUSCLE_LABELS, ALTERNATIVES, byId, findAlternative, buildWorkout };
  if (typeof module !== 'undefined') module.exports = api;
  root.DB = api;
})(typeof window !== 'undefined' ? window : globalThis);
