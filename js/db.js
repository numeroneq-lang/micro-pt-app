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

  // tempo och dos styrs av passets mål; övningar med eget tempo (cardio) anger det själva
  const base = { pauseAt: 'stretched', needs: [] };
  const DB_ = [['dumbbells']], DB_BENCH = [['dumbbells'], ['bench']], BENCH = [['bench']], SEAT = [['chair', 'bench']];
  const EXERCISES = [
    { id: 'db-bench-press', gentler: 'bw-bench-pushup', name: 'Neutral hantelpress på bänk', needs: DB_BENCH, areas: ['chest', 'arms'], anim: 'bench-press', bench: 'flat', dumbbells: 'both',
      joints: ['axel'], jointTag: 'Axel',
      primary: ['chest', 'triceps'], secondary: ['frontDelt', 'forearm', 'abs'],
      cues: ['Håll handflatorna mot varandra och armbågarna i ca 45° vinkel.', 'Dra ner skulderbladen mjukt mot bänken innan du sänker.', 'Bromsa kontrollerat ner mot bröstkorgen.'],
      note: 'Neutralt grepp avlastar axelleden medan bröst och triceps jobbar.' },
    { id: 'db-one-arm-row', name: 'Enarms hantelrodd mot bänk', needs: DB_BENCH, areas: ['back', 'arms'], anim: 'one-arm-row', bench: 'row', dumbbells: 'right',
      pauseAt: 'contracted', joints: ['rygg'], jointTag: 'Rygg',
      primary: ['lats:R', 'traps', 'rearDelt:R'], secondary: ['biceps:R', 'forearm:R', 'abs', 'lowerBack'],
      cues: ['Vänster knä och hand på bänken, höger fot stadigt i golvet. Plan rygg.', 'Dra höger armbåge bakåt mot höften, inte upp mot örat.', 'Håll emot i toppen och sänk sedan kontrollerat.'],
      note: 'Stärker rygg och skulderblad med bänken som avlastning. Byt sida efter varje set (figuren visar höger arm).' },
    { id: 'db-goblet-squat', name: 'Goblet-knäböj med hantel', needs: DB_, areas: ['legs'], anim: 'goblet-squat', dumbbells: 'goblet',
      joints: ['knä', 'höft'], jointTag: 'Knä/Höft',
      primary: ['quads', 'glutes'], secondary: ['adductors', 'abs', 'lowerBack', 'calves'],
      cues: ['Håll hanteln med båda händerna nära bröstet.', 'Sätt dig bakåt med stolt bröstkorg och knäna i linje med tårna.', 'Pressa upp genom hela foten och stanna med 2–3 reps i tanken.'],
      note: 'Tränar lår, säte och bålstabilitet i lugnt tempo.' },
    { id: 'db-scaption', name: 'Scaption / Hantellyft snett framåt', needs: DB_, areas: ['shoulders'], anim: 'scaption', dumbbells: 'both',
      pauseAt: 'contracted', joints: ['axel'], jointTag: 'Axel',
      primary: ['sideDelt', 'frontDelt'], secondary: ['traps', 'abs'],
      cues: ['Lyft hantlarna ca 30° snett framåt, tummarna uppåt, till axelhöjd.', 'Håll axlarna sänkta bort från öronen genom hela lyftet.', 'Bromsa lugnt tillbaka till sidorna.'],
      note: 'Axelvänlig bana som minskar risken för inklämning.' },
    { id: 'bw-chair-squat', name: 'Stol-knäböj i slow-motion', needs: SEAT, areas: ['legs'], anim: 'chair-squat', bench: 'seat',
      joints: ['knä', 'höft'], jointTag: 'Knä/Höft',
      primary: ['quads', 'glutes'], secondary: ['adductors', 'abs', 'lowerBack', 'calves'],
      cues: ['Sätt dig mjukt och tyst ner mot bänken/stolen.', 'Vänd i bottenläget utan att slappna av helt.', 'Res dig kontrollerat utan att ta fart med överkroppen.'],
      note: 'Vardagsstyrka, balans och benmassa efter 50.' },
    { id: 'bw-glute-bridge', name: 'Höftlyft (Glute Bridge)', areas: ['legs', 'back'], anim: 'glute-bridge',
      pauseAt: 'contracted', joints: ['höft', 'rygg'], jointTag: 'Höft/Ländrygg',
      primary: ['glutes', 'hamstrings'], secondary: ['abs', 'lowerBack', 'quads'],
      cues: ['Ligg på rygg med böjda knän och fötterna stadigt i golvet.', 'Spänn sätet för att lyfta höften till en rak linje.', 'Håll emot i toppen och sänk sedan kontrollerat.'],
      note: 'Aktiverar säte och baksida lår utan att belasta knäna nämnvärt.' },
    { id: 'bw-bench-pushup', name: 'Armhävning mot bänk', needs: BENCH, areas: ['chest', 'arms', 'core'], anim: 'bench-pushup', bench: 'incline',
      joints: ['axel', 'handled'], jointTag: 'Bröst/Axel',
      primary: ['chest', 'triceps'], secondary: ['frontDelt', 'abs', 'obliques'],
      cues: ['Händerna strax utanför axelbredd på bänken, rak linje från huvud till hälar.', 'Låt armbågarna gå snett bakåt i ca 45° vinkel.', 'Sänk bröstet lugnt och pressa stadigt upp.'],
      note: 'Lutningen minskar belastningen på axlar och handleder jämfört med golvet.' },
    { id: 'bw-calf-raise', name: 'Vadpress i lugnt tempo', areas: ['legs'], anim: 'calf-raise',
      pauseAt: 'contracted', joints: ['fotled'], jointTag: 'Vad/Fotled',
      primary: ['calves'], secondary: ['shins', 'abs'],
      cues: ['Gå lugnt upp på framfoten och håll balansen med lätt bålspänning.', 'Stanna till högst upp.', 'Sänk hälarna långsamt för skonsam senträning.'],
      note: 'Stärker vader och hälsenor.' },
    { id: 'bw-plank-bench', name: 'Planka mot bänk', needs: BENCH, areas: ['core'], anim: 'plank-bench', bench: 'incline', 
      hold: true, joints: ['axel', 'handled', 'rygg'], jointTag: 'Bål/Rygg',
      primary: ['abs', 'obliques'], secondary: ['frontDelt', 'glutes', 'quads'],
      cues: ['Händerna stadigt på bänken med rak linje genom hela kroppen.', 'Dra in naveln lätt och andas lugnt genom näsan.', 'Avbryt direkt om ländryggen börjar svanka.'],
      note: 'Bygger bålstabilitet i lutad, avlastad position.' },

    { id: 'bw-march', name: 'Marsch på stället', areas: ['legs', 'core'], anim: 'march', cardio: true, alternate: true,
      tempo: [1, 0, 1], pauseAt: 'contracted', joints: ['höft', 'knä'], jointTag: 'Uppvärmning',
      primary: ['quads', 'calves'], secondary: ['glutes', 'abs'],
      cues: ['Stå rak och lyft knäna omväxlande, så högt det känns bra.', 'Låt armarna pendla lugnt i motsatt takt.', 'Håll ett tempo där du fortfarande kan prata.'],
      note: 'Får upp värme och cirkulation utan hopp.' },
    { id: 'bw-step-jack', name: 'Sidosteg med armlyft', areas: ['shoulders', 'legs'], anim: 'step-jack', cardio: true, alternate: true,
      tempo: [1, 0, 1], pauseAt: 'contracted', joints: ['axel', 'knä'], jointTag: 'Uppvärmning',
      primary: ['sideDelt', 'glutes'], secondary: ['quads', 'calves', 'abs'],
      cues: ['Kliv ut åt sidan med ett ben och lyft armarna till axelhöjd.', 'Kliv tillbaka och sänk armarna, byt sedan ben.', 'Mjuka knän, inga hopp.'],
      note: 'Skonsam variant av sprattelgubben.' },
    { id: 'bw-air-squat', name: 'Knäböj utan redskap', areas: ['legs'], anim: 'air-squat',
      joints: ['knä', 'höft'], jointTag: 'Knä/Höft',
      primary: ['quads', 'glutes'], secondary: ['adductors', 'abs', 'lowerBack', 'calves'],
      cues: ['Fötterna axelbrett, sträck armarna framåt som motvikt.', 'Sätt dig bakåt med knäna i linje med tårna.', 'Gå bara så djupt att ryggen förblir rak.'],
      note: 'Grundrörelsen för lår och säte.' },
    { id: 'bw-knee-pushup', name: 'Armhävning på knä', areas: ['chest', 'arms', 'core'], anim: 'knee-pushup',
      joints: ['axel', 'handled', 'knä'], jointTag: 'Bröst/Axel',
      primary: ['chest', 'triceps'], secondary: ['frontDelt', 'abs'],
      cues: ['Knäna i golvet, rak linje från knä till huvud.', 'Armbågarna snett bakåt i ca 45° vinkel.', 'Sänk så långt du orkar behålla formen.'],
      note: 'Bröst och triceps utan redskap. Lägg något mjukt under knäna.' },
    { id: 'bw-wall-w', name: 'Stående W-drag', areas: ['back', 'shoulders'], anim: 'standing-w',
      pauseAt: 'contracted', joints: ['axel'], jointTag: 'Hållning',
      primary: ['traps', 'rearDelt'], secondary: ['lats', 'abs'],
      cues: ['Börja med armarna framåt i axelhöjd.', 'Dra armbågarna bakåt och ner till ett W och kläm ihop skulderbladen.', 'Håll hakan lätt indragen och revbenen nere.'],
      note: 'Aktiverar övre ryggen och öppnar bröstet.' },
    { id: 'bw-bird-dog', name: 'Fågelhunden (Bird Dog)', areas: ['core', 'back'], anim: 'bird-dog', alternate: true,
      pauseAt: 'contracted', joints: ['rygg', 'handled', 'knä'], jointTag: 'Bål/Rygg',
      primary: ['lowerBack', 'glutes'], secondary: ['abs', 'obliques', 'rearDelt'],
      cues: ['Stå på alla fyra med händerna under axlarna och knäna under höften.', 'Sträck ut ena armen och motsatt ben utan att höften vrider sig.', 'Byt sida varje repetition.'],
      note: 'Tränar ryggens stabilitet med liten belastning.' },
    { id: 'bw-dead-bug', name: 'Döda skalbaggen (Dead Bug)', areas: ['core'], anim: 'dead-bug', alternate: true,
      pauseAt: 'contracted', joints: ['rygg'], jointTag: 'Bål',
      primary: ['abs', 'obliques'], secondary: ['quads', 'frontDelt'],
      cues: ['Ligg på rygg med armarna mot taket och knäna över höften.', 'Sträck ut ena armen och motsatt ben, ländryggen kvar mot golvet.', 'Gå bara så långt att ryggen inte lyfter.'],
      note: 'Bålträning utan sit-ups.' },
    { id: 'db-curl', name: 'Bicepscurl med hantlar', needs: DB_, areas: ['arms'], anim: 'curl', dumbbells: 'both',
      pauseAt: 'contracted', joints: ['armbåge'], jointTag: 'Armbåge',
      primary: ['biceps'], secondary: ['forearm', 'abs'],
      cues: ['Håll armbågarna stilla intill sidorna.', 'Lyft utan att gunga med överkroppen.', 'Bromsa hela vägen ner.'],
      note: 'Armstyrka för att bära och lyfta.' },
    { id: 'db-bent-row', name: 'Framåtlutad hantelrodd', needs: DB_, areas: ['back', 'arms'], anim: 'bent-row', dumbbells: 'both',
      pauseAt: 'contracted', joints: ['rygg'], jointTag: 'Rygg',
      primary: ['lats', 'traps'], secondary: ['rearDelt', 'biceps', 'lowerBack', 'hamstrings'],
      cues: ['Fäll fram från höften med mjuka knän och rak rygg.', 'Dra armbågarna bakåt mot höften.', 'Res dig om ländryggen börjar kännas.'],
      note: 'Rygg och hållning när du inte har bänk.' },
    { id: 'db-floor-press', name: 'Hantelpress på golv', needs: DB_, areas: ['chest', 'arms'], anim: 'floor-press', dumbbells: 'both',
      joints: ['axel'], jointTag: 'Axel',
      primary: ['chest', 'triceps'], secondary: ['frontDelt', 'forearm'],
      cues: ['Ligg på rygg med böjda knän, handflatorna mot varandra.', 'Sänk tills överarmarna nuddar golvet.', 'Pressa upp utan att låsa armbågarna.'],
      note: 'Golvet stoppar rörelsen innan axeln belastas i ytterläge.' }
  ].map(e => Object.assign({}, base, e));

  const byId = id => EXERCISES.find(e => e.id === id);

  /* Varje behov måste uppfyllas av minst ett av de valda redskapen */
  const available = (ex, equipment) => ex.needs.every(any => any.some(x => equipment.includes(x)));

  /*
   * Välj ersättare: aldrig en övning som redan är i passet eller som valts bort, och bara med
   * redskap som finns. Den får inte belasta någon led som gjorde ont. Enda undantaget är den
   * uttalat skonsammare varianten av samma rörelse (gentler).
   */
  function findAlternative(currentId, workoutIds, rejectedIds = [], equipment = []) {
    const cur = byId(currentId);
    const score = e => (cur.gentler === e.id ? 8 : 0) + (e.primary.some(m => cur.primary.includes(m)) ? 4 : 0) +
      (e.areas[0] === cur.areas[0] ? 2 : 0) + (e.cardio ? 0 : 1);
    const alt = EXERCISES
      .filter(e => !workoutIds.includes(e.id) && !rejectedIds.includes(e.id) && available(e, equipment))
      .filter(e => cur.gentler === e.id || !e.joints.some(j => cur.joints.includes(j)))
      .sort((a, b) => score(b) - score(a))[0];
    return alt ? { exercise: alt, sameMuscle: alt.primary.some(m => cur.primary.includes(m)) } : null;
  }

  const api = { EXERCISES, MUSCLE_LABELS, byId, available, findAlternative };
  if (typeof module !== 'undefined') module.exports = api;
  root.DB = api;
})(typeof window !== 'undefined' ? window : globalThis);
