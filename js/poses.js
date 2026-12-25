/*
 * Rörelser som ren geometri (ingen Three.js), så att de kan testas i Node.
 * Varje övning beskrivs av var höft, bröstkorg, händer och fötter ÄR. Armbågar och knän
 * räknas ut med tvåbens-IK, så att händer och fötter sitter fast i bänk och golv.
 *
 * Koordinater: y upp, +z är figurens framsida när den står, +x är figurens vänster.
 * c (0..1): 0 = utsträckt/bromsat läge, 1 = sammandraget/lyft läge.
 */
(function (root) {
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const norm = a => mul(a, 1 / (len(a) || 1));
  const mix = (a, b, t) => a + (b - a) * t;
  const vmix = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const ortho = (v, axis) => norm(sub(v, mul(axis, dot(v, axis))));

  // Kroppsmått i meter (ca 1,75 m lång)
  const DIM = {
    upperArm: 0.31, forearm: 0.27, thigh: 0.43, shin: 0.42,
    hipHalf: 0.095, shoulderHalf: 0.19,
    waist: 0.13, chest: 0.14, neck: 0.24, shoulderUp: 0.20,
    grip: 0.055, ankleHeight: 0.07
  };

  /* Bäckenets och bröstkorgens riktningar -> ryggradens och axlarnas ledpunkter */
  function torso(hips, up1, up2, front1, front2) {
    up1 = norm(up1); up2 = norm(up2);
    front1 = ortho(front1, up1); front2 = ortho(front2 || front1, up2);
    const side1 = norm(cross(up1, front1));
    const side2 = norm(cross(up2, front2));
    const upMid = norm(add(up1, up2));
    const waist = add(hips, mul(up1, DIM.waist));
    const chestJ = add(waist, mul(upMid, DIM.chest));
    const neckBase = add(chestJ, mul(up2, DIM.neck));
    const shoulder = s => add(add(chestJ, mul(up2, DIM.shoulderUp)), mul(side2, s * DIM.shoulderHalf));
    const hip = s => add(add(hips, mul(up1, -0.02)), mul(side1, s * DIM.hipHalf));
    return { hips, waist, chestJ, neckBase, up1, up2, upMid, front1, front2,
      shoulderL: shoulder(1), shoulderR: shoulder(-1), hipL: hip(1), hipR: hip(-1) };
  }

  function ik(a, target, l1, l2, pole) {
    const d = sub(target, a);
    const dist = Math.min(Math.max(len(d), Math.abs(l1 - l2) + 1e-4), l1 + l2 - 1e-4);
    const dir = norm(d);
    const cos = Math.min(1, Math.max(-1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)));
    const perp = ortho(pole, dir);
    const joint = add(a, add(mul(dir, l1 * cos), mul(perp, l1 * Math.sqrt(1 - cos * cos))));
    return { joint, end: add(a, mul(dir, dist)), pole: perp };
  }

  /* arm: {wrist, elbow(pol), hand(riktning), thumb} ; leg: {ankle, knee(pol), foot(riktning), up} */
  function solve(spec) {
    const t = spec.torso;
    const out = { torso: t, head: norm(spec.head || t.up2), headFront: ortho(spec.headFront || t.front2, norm(spec.head || t.up2)) };
    for (const [S, s] of [['L', 1], ['R', -1]]) {
      const arm = spec['arm' + S], leg = spec['leg' + S];
      const a = ik(t['shoulder' + S], arm.wrist, DIM.upperArm, DIM.forearm, arm.elbow);
      const handDir = norm(arm.hand);
      out['arm' + S] = {
        shoulder: t['shoulder' + S], elbow: a.joint, wrist: a.end, pole: a.pole,
        handDir, thumb: ortho(arm.thumb || [0, 0, 1], handDir),
        grip: add(a.end, mul(handDir, DIM.grip)), target: arm.wrist
      };
      const l = ik(t['hip' + S], leg.ankle, DIM.thigh, DIM.shin, leg.knee);
      const footUp = norm(leg.up || [0, 1, 0]);
      out['leg' + S] = {
        hip: t['hip' + S], knee: l.joint, ankle: l.end, pole: l.pole,
        footUp, footDir: ortho(leg.foot || [0, 0, 1], footUp), target: leg.ankle
      };
    }
    return out;
  }

  const Y = [0, 1, 0], Z = [0, 0, 1];
  const FLOOR_ANKLE = DIM.ankleHeight;
  const BENCH_TOP = 0.46;
  const both = fn => ({ L: fn(1), R: fn(-1) });
  const make = (t, arms, legs, extra) =>
    solve(Object.assign({ torso: t, armL: arms.L, armR: arms.R, legL: legs.L, legR: legs.R }, extra));

  const standingFeet = (z = 0) => both(s => ({ ankle: [s * 0.13, FLOOR_ANKLE, z], knee: [s * 0.15, 0, 1], foot: [s * 0.18, 0, 1] }));

  /* Knäböj: fötterna står still, höften går bakåt och ner */
  function squatTorso(c, bottomY, bottomZ) {
    const d = 1 - c;
    const hips = [0, mix(0.925, bottomY, d), mix(0, bottomZ, d)];
    const lean = mix(0.02, 0.55, d);
    return torso(hips, [0, Math.cos(lean), Math.sin(lean)], [0, Math.cos(lean * 0.85), Math.sin(lean * 0.85)], Z);
  }

  /* Rak kropp från fötter till axlar (armhävning/planka), vinkel a mot golvet */
  function straightBody(ankleZ, a) {
    const ankle = [0, 0.13, ankleZ];
    const up = [0, Math.sin(a), Math.cos(a)];
    const front = [0, -Math.cos(a), Math.sin(a)];
    const hips = add(ankle, mul(up, DIM.thigh + DIM.shin + 0.018));
    return torso(hips, up, up, front);
  }

  function inclinePose(a) {
    const t = straightBody(-0.82, a);
    const arms = both(s => ({
      wrist: [s * 0.25, BENCH_TOP + 0.035, 0.32],
      elbow: [s * 0.55, -0.2, -1], hand: [s * -0.05, 0, 1], thumb: [-s, 0, 0]
    }));
    const legs = both(s => ({ ankle: [s * 0.09, 0.13, -0.82], knee: t.front1, foot: [0, -0.75, 0.66], up: [0, 0.66, 0.75] }));
    return make(t, arms, legs, { head: [0, Math.sin(a + 0.12), Math.cos(a + 0.12)] });
  }

  const supine = [0, 0, -1]; // huvudet mot -z, bröstet uppåt

  const POSES = {
    'bench-press': c => {
      const t = torso([0, BENCH_TOP + 0.105, 0.12], supine, supine, Y);
      const sh = t.shoulderL;
      const arms = both(s => ({
        wrist: vmix([s * 0.34, sh[1] + 0.10, sh[2] + 0.15], [s * 0.17, sh[1] + 0.555, sh[2] + 0.02], c),
        elbow: [s * 1, -0.7, 0.75], hand: [0, 1, 0], thumb: [0, 0, -1]
      }));
      const legs = both(s => ({ ankle: [s * 0.33, FLOOR_ANKLE, 0.55], knee: [s * 0.35, 1, 0.2], foot: [s * 0.2, 0, 1] }));
      return make(t, arms, legs, { headFront: Y });
    },

    'one-arm-row': c => {
      // Vänster knä och hand på bänken (x = +0.20), höger fot i golvet
      const hips = [0.07, 0.89, -0.22];
      const up = [0, 0.17, 0.985];
      const t = torso(hips, up, up, [0, -1, 0]);
      const armL = { wrist: [0.23, BENCH_TOP + 0.035, t.shoulderL[2] + 0.02], elbow: [0.3, 0, -1], hand: [0, 0, 1], thumb: [-1, 0, 0] };
      const sh = t.shoulderR;
      const armR = {
        wrist: vmix([sh[0] - 0.02, sh[1] - 0.565, sh[2] + 0.04], [sh[0] - 0.07, sh[1] - 0.24, sh[2] - 0.19], c),
        elbow: [-0.25, 0.4, -1], hand: [0, -1, 0], thumb: [0, 0, 1]
      };
      const legL = { ankle: [0.17, BENCH_TOP + 0.07, t.hipL[2] - 0.19], knee: [0, -1, 0.35], foot: [0, -0.2, -1], up: [0, -1, 0.2] };
      const legR = { ankle: [-0.26, FLOOR_ANKLE, -0.26], knee: [-0.2, 0, 1], foot: [-0.1, 0, 1] };
      return solve({ torso: t, armL, armR, legL, legR, head: [0, 0.38, 0.92], headFront: [0, -1, 0.3] });
    },

    'goblet-squat': c => {
      const t = squatTorso(c, 0.55, -0.20);
      const chest = add(add(t.chestJ, mul(t.up2, 0.09)), mul(t.front2, 0.235));
      const arms = both(s => ({
        wrist: add(chest, [s * 0.07, -0.05, -0.01]),
        elbow: [s * 0.45, -1, 0], hand: [-s * 0.5, 0.85, 0.15], thumb: [0, 0, -1]
      }));
      return make(t, arms, standingFeet(), {});
    },

    'scaption': c => {
      const t = torso([0, 0.925, 0], Y, Y, Z);
      // Lyft i skulderbladsplanet: 30° framför rakt-ut-åt-sidan, upp till axelhöjd
      const lift = mix(0.11, 1.52, c), plane = Math.PI / 6;
      const arms = both(s => {
        const sh = s > 0 ? t.shoulderL : t.shoulderR;
        const out = [s * Math.cos(plane), 0, Math.sin(plane)];
        const dir = add(mul(out, Math.sin(lift)), [0, -Math.cos(lift), 0]);
        return { wrist: add(sh, mul(dir, 0.572)), elbow: [s * 0.2, -0.3, -1], hand: dir, thumb: [0, 1, 0.4] };
      });
      return make(t, arms, standingFeet(), {});
    },

    'chair-squat': c => {
      const t = squatTorso(c, BENCH_TOP + 0.125, -0.30);
      const arms = both(s => {
        const sh = s > 0 ? t.shoulderL : t.shoulderR;
        const wrist = add(sh, vmix([s * 0.02, -0.10, 0.54], [s * 0.05, -0.565, 0.04], c));
        return { wrist, elbow: [s * 0.4, -1, -0.4], hand: vmix([0, -0.05, 1], [0, -1, 0.05], c), thumb: [0, 1, 1] };
      });
      return make(t, arms, standingFeet(), {});
    },

    'glute-bridge': c => {
      // Skuldrorna ligger kvar på golvet, höften lyfts tills axel–höft–knä är en linje
      const contact = [0, 0.115, -0.42];
      const a = mix(0.02, 0.42, c);
      const up = [0, -Math.sin(a), -Math.cos(a)];
      const front = [0, Math.cos(a), -Math.sin(a)];
      const reach = DIM.waist + DIM.chest + DIM.shoulderUp - 0.03;
      const hips = sub(contact, mul(up, reach));
      const t = torso(hips, up, up, front);
      const arms = both(s => {
        const sh = s > 0 ? t.shoulderL : t.shoulderR;
        return { wrist: [s * 0.30, 0.045, sh[2] + 0.55], elbow: [s, 0.3, 0], hand: [0, 0, 1], thumb: [-s, 0, 0] };
      });
      const legs = both(s => ({ ankle: [s * 0.13, FLOOR_ANKLE, 0.46], knee: [s * 0.1, 1, 0], foot: [s * 0.1, 0, 1] }));
      return make(t, arms, legs, { head: [0, 0.05, -1], headFront: Y });
    },

    'bench-pushup': c => inclinePose(mix(0.55, 0.73, c)),

    'calf-raise': c => {
      // Tåleden står still i golvet, hälen och hela kroppen går upp
      const r = mix(0, 0.62, c);
      const rise = Math.sin(r) * 0.14 + (Math.cos(r) - 1) * 0.045;
      const fwd = 0.14 * (1 - Math.cos(r)) + 0.045 * Math.sin(r);
      const t = torso([0, 0.925 + rise, fwd], Y, Y, Z);
      const arms = both(s => ({ wrist: [s * 0.30, 0.88 + rise, fwd + 0.02], elbow: [s * 0.3, 0, -1], hand: [0, -1, 0], thumb: Z }));
      const legs = both(s => ({
        ankle: [s * 0.11, FLOOR_ANKLE + rise, fwd], knee: [0, 0, 1],
        foot: [0, -Math.sin(r), Math.cos(r)], up: [0, Math.cos(r), Math.sin(r)]
      }));
      return make(t, arms, legs, {});
    },

    'plank-bench': c => inclinePose(0.71 + Math.sin(c * Math.PI) * 0.006),

    // Växelvisa rörelser visar ena sidan; appen spegelvänder varannan repetition
    'march': c => {
      const t = torso([0, 0.925, 0], Y, Y, Z);
      const arms = both(s => {
        const sh = s > 0 ? t.shoulderL : t.shoulderR;
        const swing = s > 0 ? [s * 0.04, -0.555, -0.10] : [s * 0.02, -0.36, 0.36];
        return { wrist: add(sh, vmix([s * 0.04, -0.565, 0], swing, c)), elbow: [s * 0.3, -0.3, -1], hand: [0, -1, 0.2], thumb: Z };
      });
      const legs = standingFeet();
      legs.L = { ankle: vmix([0.13, FLOOR_ANKLE, 0], [0.11, 0.42, 0.14], c), knee: [0.1, 0, 1], foot: [0, -0.4 * c, 1] };
      return make(t, arms, legs, {});
    },

    'step-jack': c => {
      const t = torso([0.08 * c, mix(0.915, 0.89, c), 0], Y, Y, Z);
      const lift = mix(0.11, 1.52, c);
      const arms = both(s => {
        const sh = s > 0 ? t.shoulderL : t.shoulderR;
        const dir = norm([s * Math.sin(lift), -Math.cos(lift), 0.12]);
        return { wrist: add(sh, mul(dir, 0.572)), elbow: [0, -0.3, -1], hand: dir, thumb: [0, 1, 0.4] };
      });
      const legs = standingFeet();
      legs.L = { ankle: [mix(0.13, 0.38, c), FLOOR_ANKLE + Math.sin(c * Math.PI) * 0.06, 0], knee: [0.2, 0, 1], foot: [0.25, 0, 1] };
      return make(t, arms, legs, {});
    },

    'air-squat': c => {
      const t = squatTorso(c, 0.56, -0.24);
      const arms = both(s => {
        const sh = s > 0 ? t.shoulderL : t.shoulderR;
        const wrist = add(sh, vmix([s * 0.02, -0.04, 0.55], [s * 0.05, -0.565, 0.04], c));
        return { wrist, elbow: [s * 0.4, -1, -0.4], hand: vmix([0, -0.05, 1], [0, -1, 0.05], c), thumb: [0, 1, 1] };
      });
      return make(t, arms, standingFeet(), {});
    },

    'knee-pushup': c => {
      const a = mix(0.24, 0.62, c);
      const up = [0, Math.sin(a), Math.cos(a)], front = [0, -Math.cos(a), Math.sin(a)];
      const knee = [0, 0.065, -0.35];
      const t = torso(add(knee, mul(up, DIM.thigh + 0.02)), up, up, front);
      const arms = both(s => ({ wrist: [s * 0.27, 0.05, 0.46], elbow: [s * 0.7, 0.2, -1], hand: [0, 0, 1], thumb: [-s, 0, 0] }));
      const legs = both(s => ({ ankle: [s * 0.095, 0.21, -0.745], knee: [0, -1, 0], foot: [0, -0.5, -1], up: [0, 1, -0.5] }));
      return make(t, arms, legs, { head: [0, Math.sin(a + 0.15), Math.cos(a + 0.15)] });
    },

    'standing-w': c => {
      const t = torso([0, 0.925, 0], Y, Y, Z);
      const arms = both(s => {
        const sh = s > 0 ? t.shoulderL : t.shoulderR;
        return {
          wrist: add(sh, vmix([s * 0.03, -0.02, 0.55], [s * 0.29, 0.08, -0.04], c)),
          elbow: vmix([s * 0.3, -1, 0], [s * 0.5, -1, -0.6], c), hand: vmix([0, 0, 1], [0, 1, 0], c), thumb: [-s, 0.2, -0.2]
        };
      });
      return make(t, arms, standingFeet(), {});
    },

    'bird-dog': c => {
      const up = [0, 0.24, 0.97];
      const t = torso([0, 0.49, -0.2], up, up, [0, -1, 0]);
      const arms = both(s => {
        const sh = s > 0 ? t.shoulderL : t.shoulderR;
        const floor = [s * 0.19, 0.05, sh[2] + 0.02];
        const wrist = s > 0 ? floor : vmix(floor, add(sh, [-0.01, 0.03, 0.565]), c);
        return { wrist, elbow: [s * 0.3, 0, -1], hand: s > 0 ? [0, 0, 1] : vmix([0, 0, 1], [0, 0.05, 1], c), thumb: [-s, 0, 0] };
      });
      const legs = both(s => ({ ankle: [s * 0.095, 0.08, -0.62], knee: [0, -1, 0], foot: [0, -0.3, -1], up: [0, -1, 0.3] }));
      legs.L.ankle = vmix(legs.L.ankle, [0.095, 0.52, -1.03], c);
      return make(t, arms, legs, { head: [0, 0.3, 0.95], headFront: [0, -1, 0.3] });
    },

    'dead-bug': c => {
      const t = torso([0, 0.115, 0.05], supine, supine, Y);
      const arms = both(s => {
        const sh = s > 0 ? t.shoulderL : t.shoulderR;
        const ceiling = add(sh, [s * 0.01, 0.565, 0]);
        const wrist = s > 0 ? ceiling : vmix(ceiling, add(sh, [-0.02, 0.10, -0.555]), c);
        return { wrist, elbow: [s, 0, 0.2], hand: s > 0 ? Y : vmix(Y, [0, 0, -1], c), thumb: [-s, 0, 0] };
      });
      const legs = both(s => ({ ankle: [s * 0.11, 0.55, 0.49], knee: [0, 1, 0], foot: [0, 1, 0.2], up: [0, 0.2, -1] }));
      legs.L.ankle = vmix(legs.L.ankle, [0.11, 0.24, 0.88], c);
      return make(t, arms, legs, { head: [0, 0.05, -1], headFront: Y });
    },

    'curl': c => {
      const t = torso([0, 0.925, 0], Y, Y, Z);
      const a = mix(0.12, 2.2, c);
      const arms = both(s => {
        const sh = s > 0 ? t.shoulderL : t.shoulderR;
        const elbow = add(sh, [s * 0.04, -0.307, 0]);
        const dir = [s * 0.06, -Math.cos(a), Math.sin(a)];
        return { wrist: add(elbow, mul(norm(dir), DIM.forearm)), elbow: [s * 0.15, -0.2, -1], hand: dir, thumb: [s, 0, 0] };
      });
      return make(t, arms, standingFeet(), {});
    },

    'bent-row': c => {
      const lean = 0.95;
      const up = [0, Math.cos(lean), Math.sin(lean)];
      const t = torso([0, 0.86, -0.17], up, up, Z);
      const arms = both(s => {
        const sh = s > 0 ? t.shoulderL : t.shoulderR;
        return {
          wrist: add(sh, vmix([s * 0.03, -0.565, 0.02], [s * 0.08, -0.27, -0.20], c)),
          elbow: [s * 0.25, 0.4, -1], hand: [0, -1, 0], thumb: [0, 0, 1]
        };
      });
      return make(t, arms, standingFeet(), { head: [0, 0.75, 0.66] });
    },

    'floor-press': c => {
      const t = torso([0, 0.115, 0.08], supine, supine, Y);
      const sh = t.shoulderL;
      const arms = both(s => ({
        wrist: vmix([s * 0.36, 0.33, sh[2] + 0.17], [s * 0.17, sh[1] + 0.555, sh[2] + 0.02], c),
        elbow: [s * 1, -0.5, 0.75], hand: [0, 1, 0], thumb: [0, 0, -1]
      }));
      const legs = both(s => ({ ankle: [s * 0.17, FLOOR_ANKLE, 0.54], knee: [s * 0.1, 1, 0], foot: [s * 0.1, 0, 1] }));
      return make(t, arms, legs, { headFront: Y });
    }
  };

  /* Spegelvänd en pose: vänster och höger byter plats */
  function mirror(p) {
    const m = v => [-v[0], v[1], v[2]];
    const flip = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? m(v) : v]));
    const t = flip(p.torso);
    [t.shoulderL, t.shoulderR] = [t.shoulderR, t.shoulderL];
    [t.hipL, t.hipR] = [t.hipR, t.hipL];
    return { torso: t, head: m(p.head), headFront: m(p.headFront),
      armL: flip(p.armR), armR: flip(p.armL), legL: flip(p.legR), legR: flip(p.legL) };
  }

  const api = { DIM, BENCH_TOP, POSES, solve, torso, mirror };
  if (typeof module !== 'undefined') module.exports = api;
  root.Poses = api;
})(typeof window !== 'undefined' ? window : globalThis);
