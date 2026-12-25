/*
 * Passplanen. Varje block är 50 s (förberedelse + arbete), så 5, 15 och 30 minuter blir
 * 6, 18 och 36 block. Övningarna körs i cirkel. Ren logik så att den kan testas i Node.
 */
(function (root) {
  const BLOCK = 50;

  function create({ prep = 8, count = 3, blocks = 6 } = {}) {
    const work = BLOCK - prep;
    const total = BLOCK * blocks;

    function at(elapsed) {
      const t = Math.min(Math.max(elapsed, 0), total);
      const block = Math.min(Math.floor(t / BLOCK), blocks - 1);
      const into = t - block * BLOCK;
      const inPrep = into < prep;
      return {
        done: t >= total,
        block,
        exercise: block % count,
        round: Math.floor(block / count),
        phase: inPrep ? 'prep' : 'work',
        left: inPrep ? prep - into : BLOCK - into,
        intoWork: inPrep ? 0 : into - prep,
        remaining: total - t
      };
    }

    /* Antal set som övning nummer i får i passet */
    const sets = i => Math.floor(blocks / count) + (i < blocks % count ? 1 : 0);

    return { PREP: prep, WORK: work, BLOCK, TOTAL: total, BLOCKS: blocks, COUNT: count, ROUNDS: Math.ceil(blocks / count), at, sets };
  }

  const api = { BLOCK, create };
  if (typeof module !== 'undefined') module.exports = api;
  root.Session = api;
})(typeof window !== 'undefined' ? window : globalThis);
