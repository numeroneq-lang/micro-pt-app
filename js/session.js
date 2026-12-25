/*
 * Passplanen för 5 minuter: 3 övningar × 2 varv. Varje set = 8 s förberedelse + 42 s arbete
 * (7 repetitioner i 3–1–2-tempo). Ren logik så att den kan testas i Node.
 */
(function (root) {
  const PREP = 8, WORK = 42, ROUNDS = 2, EXERCISES = 3;
  const BLOCK = PREP + WORK;
  const TOTAL = BLOCK * ROUNDS * EXERCISES;

  function at(elapsed) {
    const t = Math.min(Math.max(elapsed, 0), TOTAL);
    const block = Math.min(Math.floor(t / BLOCK), ROUNDS * EXERCISES - 1);
    const into = t - block * BLOCK;
    const prep = into < PREP;
    return {
      done: t >= TOTAL,
      block,
      exercise: block % EXERCISES,
      round: Math.floor(block / EXERCISES),
      phase: prep ? 'prep' : 'work',
      left: prep ? PREP - into : BLOCK - into,
      intoWork: prep ? 0 : into - PREP,
      remaining: TOTAL - t
    };
  }

  const api = { PREP, WORK, ROUNDS, EXERCISES, BLOCK, TOTAL, at };
  if (typeof module !== 'undefined') module.exports = api;
  root.Session = api;
})(typeof window !== 'undefined' ? window : globalThis);
