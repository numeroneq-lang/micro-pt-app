/*
 * Anatomisk 3D-figur. Kroppen byggs en gång som en sammanhängande yta (avståndsfält ->
 * "surface nets") av muskelformer, får skelettvikter och muskelgrupp per punkt, och
 * animeras sedan som en SkinnedMesh efter ledpunkterna från poses.js.
 */
(function (root) {
  const BONES = ['hips', 'waist', 'chest', 'neck', 'head',
    'uarmL', 'farmL', 'handL', 'thighL', 'shinL', 'footL',
    'uarmR', 'farmR', 'handR', 'thighR', 'shinR', 'footR'];

  // Viloposens ledpunkter (lätt A-pose)
  const P = () => root.Poses;
  function bindPose() {
    const { torso, solve, DIM } = P();
    const t = torso([0, 0.94, 0], [0, 1, 0], [0, 1, 0], [0, 0, 1]);
    const a = Math.PI / 6, reach = DIM.upperArm + DIM.forearm - 0.001;
    const arm = s => {
      const sh = s > 0 ? t.shoulderL : t.shoulderR;
      const dir = [s * Math.sin(a), -Math.cos(a), 0];
      return { wrist: [sh[0] + dir[0] * reach, sh[1] + dir[1] * reach, 0], elbow: [0, 0, -1], hand: dir, thumb: [0, 0, 1] };
    };
    const leg = s => ({ ankle: [s * 0.11, 0.07, 0], knee: [0, 0, 1], foot: [0, 0, 1] });
    return solve({ torso: t, armL: arm(1), armR: arm(-1), legL: leg(1), legR: leg(-1) });
  }

  /* Ledpunkter -> benens ursprung och riktning (samma regler i viloläge och rörelse) */
  function boneFrames(THREE, p) {
    const V = a => new THREE.Vector3(a[0], a[1], a[2]);
    const frame = (origin, up, front) => {
      const y = V(up).normalize();
      const z = V(front).addScaledVector(y, -V(front).dot(y)).normalize();
      const x = new THREE.Vector3().crossVectors(y, z);
      const m = new THREE.Matrix4().makeBasis(x, y, z);
      m.setPosition(origin[0], origin[1], origin[2]);
      return m;
    };
    const d = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const t = p.torso;
    const mid = [t.front1[0] + t.front2[0], t.front1[1] + t.front2[1], t.front1[2] + t.front2[2]];
    const out = {
      hips: frame(t.hips, t.up1, t.front1),
      waist: frame(t.waist, t.upMid, mid),
      chest: frame(t.chestJ, t.up2, t.front2),
      neck: frame(t.neckBase, p.head.map((v, i) => v + t.up2[i]), t.front2),
      head: frame([0, 1, 2].map(i => t.neckBase[i] + (p.head[i] + t.up2[i]) * 0.04), p.head, p.headFront)
    };
    for (const S of ['L', 'R']) {
      const a = p['arm' + S], l = p['leg' + S];
      const back = a.pole.map(v => -v);
      out['uarm' + S] = frame(a.shoulder, d(a.shoulder, a.elbow), back);
      out['farm' + S] = frame(a.elbow, d(a.elbow, a.wrist), back);
      out['hand' + S] = frame(a.wrist, a.handDir.map(v => -v), a.thumb);
      out['thigh' + S] = frame(l.hip, d(l.hip, l.knee), l.pole);
      out['shin' + S] = frame(l.knee, d(l.knee, l.ankle), l.pole);
      out['foot' + S] = frame(l.ankle, l.footUp, l.footDir);
    }
    return out;
  }

  /* ---- Anatomin ---- */
  function anatomy(bind) {
    const prims = [];
    const lerp3 = (a, b, t) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t);
    const off = (a, o) => [a[0] + o[0], a[1] + o[1], a[2] + o[2]];
    // rund kon från a till b, tvärsnittet skalas med s = [sx, sy, sz]
    const add = (bone, group, a, b, r1, r2, s = [1, 1, 1], k = 0.012) =>
    {
      // volym: lemmarna fylls ut jämfört med grundmåtten
      const v = /^(uarm|farm)/.test(bone) ? 1.12 : /^(thigh|shin)/.test(bone) ? 1.13 : 1;
      prims.push({ bone, group, a, b, r1: r1 * v, r2: r2 * v, s, k });
    }

    // Bål: kärna
    add('hips', 'skin', [-0.05, 0.945, -0.005], [0.05, 0.945, -0.005], 0.105, 0.105, [1, 0.95, 0.88], 0.03);
    add('waist', 'skin', [0, 1.00, -0.004], [0, 1.17, -0.006], 0.121, 0.118, [1.08, 1, 0.76], 0.04);
    add('chest', 'skin', [0, 1.20, -0.01], [0, 1.37, -0.015], 0.13, 0.135, [1.12, 1, 0.74], 0.04);
    add('neck', 'skin', [0, 1.43, -0.012], [0, 1.55, 0.0], 0.052, 0.047, [1, 1, 1], 0.025);
    add('hips', 'skin', [0, 0.90, 0.015], [0, 0.95, 0.02], 0.06, 0.07, [1.3, 1, 0.9], 0.03);

    // Huvud med käke, näsa, ögonbryn och öron
    add('head', 'head', [0, 1.635, -0.008], [0, 1.66, -0.004], 0.088, 0.09, [0.9, 1.05, 1.04], 0.02);
    add('head', 'head', [0, 1.605, 0.022], [0, 1.555, 0.043], 0.06, 0.03, [1.05, 1, 0.95], 0.02);
    add('head', 'head', [0, 1.635, 0.082], [0, 1.603, 0.099], 0.009, 0.014, [1, 1, 1], 0.008);
    add('head', 'head', [-0.035, 1.652, 0.07], [0.035, 1.652, 0.07], 0.016, 0.016, [1, 0.75, 1], 0.01);
    add('head', 'head', [-0.022, 1.575, 0.07], [0.022, 1.575, 0.07], 0.009, 0.009, [1, 0.8, 1], 0.006);

    for (const [S, s] of [['L', 1], ['R', -1]]) {
      const g = name => name + ':' + S;
      const x = v => v * s;
      add('head', 'head', [x(0.078), 1.635, -0.005], [x(0.083), 1.61, -0.008], 0.017, 0.012, [0.55, 1, 0.9], 0.005);

      // Hals och kappmuskel
      add('neck', 'skin', [x(0.034), 1.545, -0.005], [x(0.012), 1.425, 0.042], 0.016, 0.012, [1, 1, 1], 0.008);
      add('chest', g('traps'), [x(0.022), 1.50, -0.045], [x(0.17), 1.42, -0.028], 0.042, 0.032, [1, 0.85, 0.9], 0.022);
      add('chest', g('traps'), [x(0.05), 1.39, -0.085], [x(0.018), 1.24, -0.082], 0.045, 0.02, [1, 1, 0.5], 0.01);
      // Bröst
      add('chest', g('chest'), [x(0.040), 1.335, 0.070], [x(0.135), 1.355, 0.052], 0.060, 0.043, [1, 0.95, 0.55], 0.012);
      add('chest', g('chest'), [x(0.035), 1.375, 0.062], [x(0.15), 1.40, 0.035], 0.038, 0.03, [1, 0.8, 0.65], 0.006);
      // Bred ryggmuskel
      add('chest', g('lats'), [x(0.135), 1.33, -0.045], [x(0.045), 1.09, -0.062], 0.062, 0.028, [0.9, 1, 0.68], 0.012);
      add('chest', g('lats'), [x(0.14), 1.34, -0.03], [x(0.10), 1.19, -0.035], 0.05, 0.035, [0.9, 1, 0.9], 0.012);
      // Ländrygg
      add('waist', g('lowerBack'), [x(0.036), 1.21, -0.072], [x(0.032), 0.99, -0.072], 0.033, 0.037, [1, 1, 0.75], 0.008);
      // Mage: tre par rutor + nedre del
      [[1.235, 0.030], [1.172, 0.029], [1.110, 0.029]].forEach(([y, r]) =>
        add('waist', g('abs'), [x(0.030), y, 0.076], [x(0.048), y, 0.072], r, r, [1, 0.95, 0.62], 0.004));
      add('waist', g('abs'), [x(0.032), 1.05, 0.072], [x(0.026), 0.955, 0.066], 0.031, 0.022, [1, 1, 0.66], 0.005);
      // Sneda magmuskler och sågmuskel
      add('waist', g('obliques'), [x(0.108), 1.22, 0.032], [x(0.090), 1.01, 0.045], 0.036, 0.033, [0.9, 1, 0.9], 0.008);
      for (let i = 0; i < 3; i++) add('chest', g('obliques'), [x(0.135), 1.285 - i * 0.037, 0.012], [x(0.085), 1.25 - i * 0.037, 0.062], 0.014, 0.01, [1, 1, 1], 0.006);
      // Nyckelben
      add('chest', 'skin', [x(0.018), 1.425, 0.058], [x(0.165), 1.44, 0.022], 0.012, 0.012, [1, 1, 1], 0.008);
      // Säte
      add('hips', g('glutes'), [x(0.058), 0.945, -0.064], [x(0.083), 0.865, -0.050], 0.072, 0.060, [1, 1, 0.9], 0.008);
      add('hips', g('glutes'), [x(0.105), 0.99, -0.028], [x(0.13), 0.90, -0.01], 0.042, 0.04, [0.85, 1, 1], 0.012);

      // Arm (längs vilolinjen)
      const A = bind['arm' + S];
      const u = (t, o = [0, 0, 0]) => off(lerp3(A.shoulder, A.elbow, t), o);
      const f = (t, o = [0, 0, 0]) => off(lerp3(A.elbow, A.wrist, t), o);
      const lat = [s * 0.866, 0.5, 0]; // utåt, vinkelrätt mot armen
      const ox = k => [lat[0] * k, lat[1] * k, 0];
      // Axel: tre huvuden
      add('uarm' + S, g('sideDelt'), u(0.07, ox(0.008)), u(0.44, ox(0.010)), 0.040, 0.019, [1, 1, 1], 0.016);
      add('uarm' + S, g('frontDelt'), u(-0.03, [0, 0.004, 0.035]), u(0.34, [lat[0] * 0.012, 0.006, 0.014]), 0.035, 0.016, [1, 1, 1], 0.012);
      add('uarm' + S, g('rearDelt'), u(-0.02, [0, 0.004, -0.038]), u(0.34, [lat[0] * 0.012, 0.006, -0.014]), 0.035, 0.016, [1, 1, 1], 0.012);
      add('uarm' + S, 'skin', u(0.05), u(1.0), 0.038, 0.030, [1, 1, 1], 0.014);
      add('uarm' + S, g('biceps'), u(0.22, [0, 0, 0.016]), u(0.86, [0, 0, 0.012]), 0.029, 0.020, [1, 1, 1], 0.006);
      add('uarm' + S, g('triceps'), u(0.14, [lat[0] * 0.008, 0.004, -0.018]), u(0.66, [0, 0, -0.022]), 0.033, 0.026, [1, 1, 1], 0.007);
      add('uarm' + S, g('triceps'), u(0.6, [0, 0, -0.016]), u(0.97, [0, 0, -0.012]), 0.018, 0.015, [1, 1, 1], 0.007);
      // Underarm
      add('farm' + S, g('forearm'), f(0.02, ox(0.012)), f(0.50, ox(0.006)), 0.032, 0.022, [1, 1, 1], 0.008);
      add('farm' + S, g('forearm'), f(0.04, ox(-0.012)), f(0.55, ox(-0.004)), 0.030, 0.020, [1, 1, 1], 0.008);
      add('farm' + S, g('forearm'), f(0.0), f(1.0), 0.031, 0.0205, [1, 1, 1], 0.012);
      // Hand med fingrar och tumme
      const dir = [s * 0.5, -0.866, 0], W = A.wrist;
      const h = (along, z, out = 0) => [W[0] + dir[0] * along + lat[0] * out, W[1] + dir[1] * along + lat[1] * out, z];
      add('hand' + S, 'skin', h(0.012, 0), h(0.062, 0), 0.023, 0.027, [0.8, 0.8, 1.35], 0.008);
      [-0.027, -0.009, 0.009, 0.027].forEach((z, i) =>
        add('hand' + S, 'skin', h(0.072, z), h(0.125 - Math.abs(i - 1.8) * 0.009, z * 1.08, -0.008), 0.0102, 0.0082, [1, 1, 1], 0.004));
      add('hand' + S, 'skin', h(0.022, 0.026), h(0.075, 0.054, -0.006), 0.014, 0.0095, [1, 1, 1], 0.006);

      // Lår
      const L = bind['leg' + S];
      const th = (t, o) => off(lerp3(L.hip, L.knee, t), [o[0] * s, o[1], o[2]]);
      add('thigh' + S, 'skin', th(0.02, [0, 0, 0]), th(1.0, [0, 0, 0]), 0.072, 0.047, [1, 1, 1], 0.022);
      add('thigh' + S, g('quads'), th(0.10, [0.012, 0, 0.040]), th(0.80, [0.006, 0, 0.026]), 0.047, 0.028, [1, 1, 1], 0.006);
      add('thigh' + S, g('quads'), th(0.18, [0.046, 0, 0.012]), th(0.86, [0.022, 0, 0.012]), 0.043, 0.024, [1, 1, 1], 0.006);
      add('thigh' + S, g('quads'), th(0.55, [-0.024, 0, 0.026]), th(0.90, [-0.022, 0, 0.018]), 0.033, 0.028, [1, 1, 1], 0.006);
      add('thigh' + S, g('adductors'), th(0.05, [-0.044, 0, 0.004]), th(0.62, [-0.028, 0, -0.004]), 0.048, 0.025, [1, 1, 1], 0.008);
      add('thigh' + S, g('hamstrings'), th(0.14, [0.024, 0, -0.042]), th(0.86, [0.026, 0, -0.022]), 0.042, 0.022, [1, 1, 1], 0.006);
      add('thigh' + S, g('hamstrings'), th(0.14, [-0.022, 0, -0.042]), th(0.86, [-0.024, 0, -0.022]), 0.042, 0.022, [1, 1, 1], 0.006);
      add('shin' + S, 'skin', th(0.985, [0, 0, 0.030]), th(1.02, [0, 0, 0.030]), 0.027, 0.025, [1, 1, 0.8], 0.012); // knäskål

      // Underben
      const sn = (t, o) => off(lerp3(L.knee, L.ankle, t), [o[0] * s, o[1], o[2]]);
      add('shin' + S, 'skin', sn(0.0, [0, 0, 0]), sn(1.0, [0, 0, 0]), 0.043, 0.030, [1, 1, 1], 0.022);
      add('shin' + S, g('calves'), sn(0.08, [0.020, 0, -0.026]), sn(0.46, [0.008, 0, -0.022]), 0.037, 0.019, [1, 1, 1], 0.006);
      add('shin' + S, g('calves'), sn(0.07, [-0.022, 0, -0.028]), sn(0.52, [-0.008, 0, -0.022]), 0.040, 0.019, [1, 1, 1], 0.006);
      add('shin' + S, g('calves'), sn(0.45, [0, 0, -0.020]), sn(0.93, [0, 0, -0.022]), 0.022, 0.012, [1, 1, 1], 0.01);
      add('shin' + S, g('shins'), sn(0.10, [0.020, 0, 0.018]), sn(0.70, [0.008, 0, 0.018]), 0.024, 0.013, [1, 1, 1], 0.008);
      // Fot: häl, mellanfot, tår
      const A0 = L.ankle;
      const ft = (dx, y, z) => [A0[0] + dx * s, y, z];
      add('foot' + S, 'skin', ft(0, 0.038, -0.030), ft(0, 0.052, 0.01), 0.036, 0.036, [1, 1, 1], 0.012);
      add('foot' + S, 'skin', ft(0, 0.045, 0.01), ft(0.004, 0.026, 0.135), 0.036, 0.030, [1.35, 0.85, 1], 0.012);
      [-0.028, -0.009, 0.009, 0.027].forEach((dx, i) =>
        add('foot' + S, 'skin', ft(dx, 0.018, 0.14), ft(dx * 1.1, 0.015, 0.185 - i * 0.008), 0.0125 + (i === 0 ? 0.004 : 0), 0.0105, [1, 1, 1], 0.004));
    }
    return prims;
  }

  /* ---- Avstånd till en muskelform ---- */
  function distance(q, x, y, z) {
    const { a, b, r1, r2, s } = q;
    const px = (x - a[0]) / s[0], py = (y - a[1]) / s[1], pz = (z - a[2]) / s[2];
    const bx = (b[0] - a[0]) / s[0], by = (b[1] - a[1]) / s[1], bz = (b[2] - a[2]) / s[2];
    const bb = bx * bx + by * by + bz * bz;
    let t = bb > 0 ? (px * bx + py * by + pz * bz) / bb : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
    return (Math.sqrt(dx * dx + dy * dy + dz * dz) - (r1 + (r2 - r1) * t)) * Math.min(s[0], s[1], s[2]);
  }

  /* ---- Surface nets över ett glest uppdaterat avståndsfält ---- */
  function meshSDF(prims, h) {
    const min = [-0.66, -0.01, -0.17], max = [0.66, 1.78, 0.22];
    const n = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / h) + 1);
    const [nx, ny, nz] = n;
    const F = new Float32Array(nx * ny * nz).fill(1);
    for (const q of prims) {
      const pad = Math.max(q.r1, q.r2) * Math.max(...q.s) + q.k + 2 * h;
      const lo = [0, 1, 2].map(i => Math.max(0, Math.floor((Math.min(q.a[i], q.b[i]) - pad - min[i]) / h)));
      const hi = [0, 1, 2].map(i => Math.min(n[i] - 1, Math.ceil((Math.max(q.a[i], q.b[i]) + pad - min[i]) / h)));
      for (let k = lo[2]; k <= hi[2]; k++) for (let j = lo[1]; j <= hi[1]; j++) for (let i = lo[0]; i <= hi[0]; i++) {
        const id = i + nx * (j + ny * k);
        const d = distance(q, min[0] + i * h, min[1] + j * h, min[2] + k * h);
        const c = F[id], m = Math.max(q.k - Math.abs(c - d), 0) / q.k; // mjuk sammansmältning
        F[id] = Math.min(c, d) - m * m * q.k * 0.25;
      }
    }
    const step = [1, nx, nx * ny];
    const vid = new Int32Array(nx * ny * nz).fill(-1);
    const pos = [], index = [];
    const corners = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const id = i + nx * (j + ny * k);
      let neg = 0;
      for (let c = 0; c < 8; c++) if (F[id + corners[c]] < 0) neg++;
      if (neg === 0 || neg === 8) continue;
      let sx = 0, sy = 0, sz = 0, count = 0;
      for (const [u, v] of edges) {
        const fu = F[id + corners[u]], fv = F[id + corners[v]];
        if ((fu < 0) === (fv < 0)) continue;
        const t = fu / (fu - fv);
        sx += (u & 1) + ((v & 1) - (u & 1)) * t;
        sy += ((u >> 1) & 1) + (((v >> 1) & 1) - ((u >> 1) & 1)) * t;
        sz += ((u >> 2) & 1) + (((v >> 2) & 1) - ((u >> 2) & 1)) * t;
        count++;
      }
      vid[id] = pos.length / 3;
      pos.push(min[0] + (i + sx / count) * h, min[1] + (j + sy / count) * h, min[2] + (k + sz / count) * h);
    }
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const id = i + nx * (j + ny * k);
      for (let axis = 0; axis < 3; axis++) {
        const inside = F[id] < 0;
        if (inside === (F[id + step[axis]] < 0)) continue;
        const u = step[(axis + 1) % 3], v = step[(axis + 2) % 3];
        const a = vid[id - u - v], b = vid[id - v], c = vid[id], d = vid[id - u];
        if (a < 0 || b < 0 || c < 0 || d < 0) continue;
        if (inside) index.push(a, b, c, a, c, d); else index.push(a, c, b, a, d, c);
      }
    }
    return { pos, index };
  }

  function smooth(pos, index, passes) {
    const n = pos.length / 3;
    for (let pass = 0; pass < passes; pass++) {
      const sum = new Float32Array(n * 3), cnt = new Float32Array(n);
      for (let t = 0; t < index.length; t += 3) for (let e = 0; e < 3; e++) {
        const a = index[t + e], b = index[t + (e + 1) % 3];
        for (let c = 0; c < 3; c++) { sum[a * 3 + c] += pos[b * 3 + c]; sum[b * 3 + c] += pos[a * 3 + c]; }
        cnt[a]++; cnt[b]++;
      }
      for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++)
        pos[i * 3 + c] += (sum[i * 3 + c] / cnt[i] - pos[i * 3 + c]) * 0.5;
    }
  }

  function createFigure(THREE, detail = 0.0062) {
    const bind = bindPose();
    const prims = anatomy(bind);
    const { pos, index } = meshSDF(prims, detail);
    smooth(pos, index, 2);
    const count = pos.length / 3;

    const groups = [...new Set(prims.map(p => p.group))];
    const groupA = new Uint8Array(count), groupB = new Uint8Array(count);
    const blend = new Float32Array(count), crease = new Float32Array(count);
    const skinIndex = new Uint16Array(count * 4), skinWeight = new Float32Array(count * 4);

    // Grov förfiltrering: bara former nära punkten räknas
    const boxes = prims.map(q => {
      const pad = Math.max(q.r1, q.r2) * Math.max(...q.s) + 0.05;
      return [0, 1, 2].map(i => [Math.min(q.a[i], q.b[i]) - pad, Math.max(q.a[i], q.b[i]) + pad]);
    });

    const dist = new Float32Array(prims.length);
    for (let v = 0; v < count; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      let dmin = 1;
      for (let i = 0; i < prims.length; i++) {
        const b = boxes[i];
        dist[i] = (x < b[0][0] || x > b[0][1] || y < b[1][0] || y > b[1][1] || z < b[2][0] || z > b[2][1])
          ? 1 : distance(prims[i], x, y, z);
        if (dist[i] < dmin) dmin = dist[i];
      }
      const bones = new Array(BONES.length).fill(0);
      const gd = new Array(groups.length).fill(1);
      for (let i = 0; i < prims.length; i++) {
        if (dist[i] >= 1) continue;
        const bi = BONES.indexOf(prims[i].bone);
        bones[bi] = Math.max(bones[bi], Math.exp(-(dist[i] - dmin) / 0.011));
        // kärnan ("skin") ger inte färg om en muskel ligger strax intill
        const g = groups.indexOf(prims[i].group);
        const bias = prims[i].group === 'skin' ? 0.007 : 0;
        gd[g] = Math.min(gd[g], dist[i] + bias);
      }
      let a = 0, b = 1;
      if (gd[b] < gd[a]) { a = 1; b = 0; }
      for (let g = 2; g < gd.length; g++) {
        if (gd[g] < gd[a]) { b = a; a = g; } else if (gd[g] < gd[b]) b = g;
      }
      const gap = gd[b] - gd[a];
      groupA[v] = a; groupB[v] = b;
      blend[v] = Math.max(0, 0.5 - gap / 0.007);
      crease[v] = (groups[a] === 'head' || groups[b] === 'head') ? 0 : Math.max(0, 1 - gap / 0.005);

      const top = bones.map((w, i) => [w, i]).sort((p, q) => q[0] - p[0]).slice(0, 4);
      const total = top.reduce((s, t) => s + t[0], 0) || 1;
      top.forEach(([w, i], n) => { skinIndex[v * 4 + n] = i; skinWeight[v * 4 + n] = w / total; });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
    const color = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    const glow = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    geo.setAttribute('color', color);
    geo.setAttribute('glow', glow);
    geo.setIndex(index);
    geo.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.04 });
    material.onBeforeCompile = sh => {
      sh.vertexShader = 'attribute vec3 glow;\nvarying vec3 vGlow;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
      sh.fragmentShader = 'varying vec3 vGlow;\n' +
        sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow;');
    };

    const mesh = new THREE.SkinnedMesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;

    const group = new THREE.Group();
    const bones = BONES.map(() => {
      const b = new THREE.Bone();
      b.matrixAutoUpdate = false;
      group.add(b);
      return b;
    });
    const rest = boneFrames(THREE, bind);
    const inverses = BONES.map(n => rest[n].clone().invert());
    BONES.forEach((n, i) => { bones[i].matrix.copy(rest[n]); });
    group.add(mesh);
    mesh.bind(new THREE.Skeleton(bones, inverses), new THREE.Matrix4());

    // Ögon
    const eyeMat = new THREE.MeshStandardMaterial({ color: '#4a5262', roughness: 0.3 });
    const headInv = rest.head.clone().invert();
    [-0.029, 0.029].forEach(x => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0072, 12, 10), eyeMat);
      eye.position.set(x, 1.63, 0.078).applyMatrix4(headInv);
      bones[BONES.indexOf('head')].add(eye);
    });

    const C = hex => new THREE.Color(hex);
    const BASE = C('#8d97a8'), HEAD = C('#aab3c2'), SKIN = C('#7f899a');
    const PRIMARY = C('#ff5a5f'), SECONDARY = C('#f2a20c');
    const tmpA = new THREE.Color(), tmpB = new THREE.Color();
    const matches = (list, name) => list.includes(name) || list.includes(name.split(':')[0]);

    function setMuscles(primary, secondary, pulse) {
      const style = groups.map(name => {
        if (name === 'head') return { c: HEAD, e: 0 };
        if (name === 'skin') return { c: SKIN, e: 0 };
        if (matches(primary, name)) return { c: PRIMARY, e: 0.12 + pulse * 0.38 };
        if (matches(secondary, name)) return { c: SECONDARY, e: 0.05 + pulse * 0.16 };
        return { c: BASE, e: 0 };
      });
      for (let v = 0; v < count; v++) {
        const a = style[groupA[v]], b = style[groupB[v]], t = blend[v];
        tmpA.copy(a.c).lerp(b.c, t);
        const e = a.e + (b.e - a.e) * t;
        tmpB.copy(tmpA).multiplyScalar(e);
        const shade = 1 - crease[v] * 0.22;
        color.array[v * 3] = tmpA.r * shade; color.array[v * 3 + 1] = tmpA.g * shade; color.array[v * 3 + 2] = tmpA.b * shade;
        glow.array[v * 3] = tmpB.r * shade; glow.array[v * 3 + 1] = tmpB.g * shade; glow.array[v * 3 + 2] = tmpB.b * shade;
      }
      color.needsUpdate = true;
      glow.needsUpdate = true;
    }

    function setPose(pose) {
      const f = boneFrames(THREE, pose);
      BONES.forEach((n, i) => {
        bones[i].matrix.copy(f[n]);
        bones[i].matrixWorldNeedsUpdate = true;
      });
    }

    setMuscles([], [], 0);
    return { object: group, mesh, setPose, setMuscles, groups, vertexCount: count };
  }

  root.Figure = { createFigure };
})(window);
