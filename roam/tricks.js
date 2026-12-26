// Tricks. Real pendulums on a sticky arm, real falls in between, and the backflip comes out of the speed he has when he lets go.
// A trick is worked out in full before it starts, with the same sums that then move him, so he always comes down where he meant to.
const ZonkoTricks = (() => {
  const G = 1900, H = 1 / 240, MOST = 1120, TURN = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, rnd = (a, b) => a + Math.random() * (b - a);
  const fall = vy => G * (Math.abs(vy) < 200 ? .6 : 1);       // hangs a moment at the top

  // One small step of one part of a trick. True when that part is over. s.bad when it doesn't work out.
  function tick(s, a) {
    s.t += H;
    if (a.k === 'coil') return s.t >= a.T;
    if (a.k === 'cling') { s.vx = 0; s.vy = a.slide * Math.min(1, s.t * 6); s.y += s.vy * H; return s.t >= a.T; }       // stuck to the side, sliding down it
    if (a.k === 'skid') { const v = a.d * a.v * Math.max(0, 1 - s.t / a.T); s.vx = v; s.vy = 0; s.x += v * H; return s.t >= a.T; }
    if (a.k === 'roll') { const v = a.d * a.v * Math.max(0, 1 - s.t / a.T); s.vx = v; s.vy = 0; s.x += v * H; s.gone = (s.gone || 0) + Math.abs(v) * H; return s.t >= a.T; }      // along a ledge like a ball
    if (a.k === 'yo') {                      // up and down on one arm, like a yo-yo, and off at the quickest point on the way up
      const p = .5 + s.t / a.P, was = s.y; s.x = a.x; s.y = a.y + a.r0 + (a.r1 - a.r0) * (1 - Math.cos(TURN * p)) / 2; s.vy = (s.y - was) / H; s.vx = 0;
      if (p >= a.n + .75) { s.vx = a.out; return true; } return false;
    }
    if (a.k === 'zip') {                     // hand over hand is for others: one long arm across the page, and he shoots along it
      s.v = Math.min(a.v, s.v + a.acc * H); s.p += s.v * H; const u = Math.min(1, s.p / a.L), sag = a.sag * Math.sin(Math.PI * u), x = s.x0 + (a.x - s.x0) * u, y = s.y0 + (a.y - s.y0) * u + sag; s.vx = (x - s.x) / H; s.vy = (y - s.y) / H; s.x = x; s.y = y;
      if (u >= a.off) { s.vy = Math.min(s.vy, 0) - a.pop; return true; } return s.t > 2 ? s.bad = true : false;
    }
    if (a.k === 'bungee') {                  // down on a springy arm, and back up past where he came from
      const dx = s.x - a.x, dy = s.y - a.y, r = Math.hypot(dx, dy) || 1, pull = Math.max(0, r - a.rest) * a.stiff; s.vx += (-dx / r * pull - s.vx * .9) * H; s.vy += (G - dy / r * pull - s.vy * .5) * H; s.x += s.vx * H; s.y += s.vy * H;
      if (s.t > .1 && s.vy < -300) s.up = true; if (s.t > 2.6) s.bad = true; if (s.up && r <= a.rest) { if (++s.turned >= a.n) return true; s.up = false; } return false;
    }
    if (a.k === 'reel') {                    // hauled in on one arm, faster and faster
      const dx = a.x - s.x, dy = a.y - s.y; s.vx += (dx * 52 - s.vx * 7) * H; s.vy += (dy * 52 - s.vy * 7) * H; s.x += s.vx * H; s.y += s.vy * H;
      if (s.t > 1.4) s.bad = true; return Math.hypot(dx, dy) < 30;
    }
    if (a.k === 'rope') {                    // on an arm. He leans into it on the way through, so every swing is quicker than the last
      const push = a.wind || a.keep ? Math.sign(s.w) || a.d : a.d, was = s.w, old = a.keep && s.turned < a.keep;
      s.w += (-G * Math.sin(s.th) + push * (old ? 0 : a.pump) * Math.max(0, Math.cos(s.th))) / s.r * H;
      if (a.keep) { if (old) s.w *= 1 - .22 * H; if (was * s.w < 0) s.turned++; }       // lets it swing for a bit, then starts to push
      if (a.soft && s.t > .12) s.w = a.d * Math.max(a.d * s.w, a.min / s.r * Math.min(1, s.t * 4));       // round your cursor he keeps his speed, he's having too much fun
      s.w = clamp(s.w, -MOST / s.r, MOST / s.r); s.th += s.w * H;
      if (a.soft && s.t < .16) { s.r += s.vr * H; s.vr -= s.vr * 13 * H; s.w += a.d * a.soft / s.r * H / .16; }       // the arm gives a little, and his speed goes round instead of out
      let up = 0; if (a.reel && s.t < .4) { up = a.reel * Math.sin(s.t / .4 * Math.PI) * 1.571 / .4; const r = s.r - up * H; s.w *= (s.r / r) ** 1.2; s.r = r; }       // the first one lifts him off his feet
      const c = Math.cos(s.th), n = Math.sin(s.th);
      s.x = a.x + n * s.r; s.y = a.y + c * s.r; s.vx = c * s.r * s.w - n * up; s.vy = -n * s.r * s.w - c * up;
      if (!a.wind && !a.keep && s.t > .15 && a.d * s.w < .3 || s.t > (a.keep ? 5.5 : a.wind ? 3 : a.soft ? 2.3 : 1.7)) s.bad = true;
      if (a.keep) return !old && Math.abs(s.th) >= a.rel && s.th * s.w > 0;
      return (a.wind ? Math.abs(s.th) : a.d * s.th) >= a.rel + (a.loop ? TURN : 0);
    }
    if (a.k === 'toss' && s.t >= a.T) return true;
    const g = a.k === 'fly' ? fall(s.vy) : G;
    s.vy += g * H; s.x += s.vx * H; s.y += s.vy * H;
    if (a.k === 'glide') {                   // between two arms. The next one goes tight at the closest point, so there's no jerk
      if ((s.x - a.x) * s.vx + (s.y - a.y) * s.vy >= 0) { if (s.t < .15) s.bad = true; return true; }
      if (s.t > .9) s.bad = true; return false;
    }
    if (s.t > 2.5) s.bad = true;
    if (a.k === 'toss') return false;
    if (a.k === 'wall') { if (a.d > 0 ? s.x >= a.x : s.x <= a.x) { s.x = a.x; return true; } return false; }
    return s.vy > 0 && s.y >= a.y;
  }
  function begin(s, a) {
    s.t = 0; s.turned = 0;
    if (a.k === 'rope') { s.r = Math.hypot(s.x - a.x, s.y - a.y) || 1; s.th = Math.atan2(s.x - a.x, s.y - a.y); s.w = (s.vx * Math.cos(s.th) - s.vy * Math.sin(s.th)) / s.r + (a.kick || 0); s.vr = s.vx * Math.sin(s.th) + s.vy * Math.cos(s.th); }
    if (a.k === 'zip') { s.p = 0; s.v = a.v0; s.x0 = s.x; s.y0 = s.y; } if (a.k === 'roll') s.gone = 0; if (a.k === 'bungee') s.up = false;
    if (a.k !== 'coil') { s.vx = a.vx ?? s.vx; s.vy = a.vy ?? s.vy; }
  }
  // Runs one part to its end, inside the box or not at all.
  function run(s, a, box) {
    begin(s, a);
    for (let i = 0; i < 1500; i++) {
      const end = tick(s, a);
      if (s.bad || i % 6 === 0 && a.k !== 'coil' && a.k !== 'cling' && (s.x < box.l - (a.k === 'wall' ? 3 : 0) || s.x > box.r + (a.k === 'wall' ? 3 : 0) || s.y < box.t || s.y > box.b)) return false;
      if (end) { a.T = s.t; return true; }
    }
    return false;
  }
  // How long until he's back down to this height.
  function airtime(vy, dy) { let y = 0, t = 0; while (t < 2 && !(vy > 0 && y >= dy)) { vy += fall(vy) * H; y += vy * H; t += H; } return t; }
  const lift = h => { let lo = 100, hi = 1500; for (let i = 0; i < 16; i++) { let v = (lo + hi) / 2, vy = -v, y = 0; while (vy < 0) { vy += fall(vy) * H; y -= vy * H; } y > h ? hi = v : lo = v; } return lo; };     // how fast to leave the ground to get this high
  const turns = T => T < .42 ? 0 : T > 1.44 ? 3 : T > 1.02 ? 2 : 1;

  // From here, going this fast, which landing can he make? A little steering is allowed.
  function finish(s, lands, box) {
    let best = null;
    for (const l of lands) {
      const T = airtime(s.vy, l.y - s.y), k = (l.x - s.x) / (s.vx * T); if (T < .5 || T > 1.6 || !(k > .7 && k < 1.3)) continue;
      const apex = s.y - s.vy * s.vy / 2 / G - 12; if (apex < box.t || apex > l.y - 8) continue;       // a landing he can't get above would end with a jump cut
      const score = 2 - Math.abs(k - 1) * 3 + Math.min(1.15, T) * 3.5 + (l.w || 0); if (!best || score > best.score) best = { score, act: { k: 'fly', x: l.x, y: l.y, vx: s.vx * k, vy: s.vy, T, flips: turns(T), d: Math.sign(s.vx) || 1 }, land: l };
    }
    return best;
  }

  const MAKE = {
    // The big one: arm to arm across the page, maybe once right round the last one, let go on the way up, backflip.
    run(from, box, lands) {
      box = { ...box, b: Math.max(box.b, from.y + 18) };
      const thrown = from.vx !== undefined, s = { x: from.x, y: from.y, vx: from.vx || 0, vy: from.vy || 0, t: 0 }, acts = thrown ? [] : [{ k: 'coil', T: .24 }], d = thrown ? Math.sign(from.vx) || 1 : Math.random() < (box.r - from.x) / (box.r - box.l) ? 1 : -1;       // towards where there's more page, or where you threw him
      const n = (thrown ? 1 : 2) + Math.floor(Math.random() * 3), loop = Math.random() < .55, leap = thrown || Math.random() < .7; let far = 0;       // off his feet with a jump, or straight up onto the arm
      for (let i = 0; i < n; i++) {
        const last = i === n - 1; let A;
        if (i || leap) {                     // where he'll be in a moment, and an arm that goes tight right there, straight across his way
          const v = i || thrown ? {} : { vx: d * rnd(140, 420), vy: -lift(rnd(40, 200)) }, vx = v.vx ?? s.vx, up = v.vy ?? s.vy, t = Math.max(.17, -up / G) + rnd(-.02, .26), vy = up + G * t, V = Math.hypot(vx, vy), r = last && loop ? rnd(62, 112) : rnd(66, 215);
          A = { x: s.x + vx * t + d * vy / V * r, y: s.y + up * t + G * t * t / 2 - Math.abs(vx) / V * r };
          if (A.y < 20 || A.x < box.l - 6 || A.x > box.r + 6) return null;
          const g = { k: 'glide', ...A, ...v }; if (!run(s, g, box)) return null; acts.push(g);
        } else A = { x: s.x + d * rnd(80, 190), y: s.y - rnd(100, 210) };
        if (A.y < 20) return null;
        const rope = { k: 'rope', ...A, d, rel: last ? rnd(.8, 1.12) : rnd(.55, .95), pump: rnd(200, 1300), loop: last && loop, reel: i || leap ? 0 : Math.hypot(A.x - s.x, A.y - s.y) * rnd(.12, .32) };
        if (!run(s, rope, box)) return null; acts.push(rope); far = Math.abs(s.x - from.x);
      }
      const end = finish(s, lands, box); if (!end) return null;
      const T = acts.reduce((t, a) => t + a.T, 0) + end.act.T;
      return { acts: [...acts, end.act], land: end.land, score: end.score + n * 2 + (loop ? 2.6 : 0) + Math.min(3, far / 280) - Math.max(0, T - 4.6) * 3, T };
    },
    // One arm, straight up. Back and forth, further each time, all the way over, and off.
    giant(from, box, lands) {
      const s = { x: from.x, y: from.y, vx: 0, vy: 0, t: 0 }, d = Math.random() < .5 ? 1 : -1, A = { x: s.x + d * rnd(6, 26), y: s.y - rnd(62, 104) }; if (A.y < 60) return null;
      const acts = [{ k: 'coil', T: .24 }, { k: 'rope', ...A, d, wind: true, loop: true, rel: rnd(.75, 1.15), pump: rnd(1300, 2600), kick: d * 2 }]; if (!run(s, acts[1], box)) return null;
      const end = finish(s, lands, box); return end && { acts: [...acts, end.act], land: end.land, score: end.score - Math.abs(acts[1].T - 1.8), T: acts[1].T + end.act.T };
    },
    // The ledge as a trampoline: higher, higher, flip.
    bounce(from, box, lands) {
      const l = lands[Math.floor(Math.random() * lands.length)], h3 = rnd(120, 190), hop = (h, to, d) => { const vy = -lift(h), T = airtime(vy, to.y - from.y); return { k: 'fly', x: to.x, y: to.y, vy, vx: (to.x - from.x) / T, T, flips: 0, d }; };
      const d = l.x < from.x ? -1 : 1, last = hop(h3, l, d); if (Math.abs(last.vx) > 520 || from.y - h3 > l.y - 24 || from.y - h3 < box.t || last.T > 1.6) return null; last.flips = turns(last.T);
      return { acts: [{ k: 'coil', T: .16 }, hop(rnd(24, 34), from, d), { k: 'coil', T: .09, hit: .8 }, hop(rnd(60, 84), from, d), { k: 'coil', T: .11, hit: 1.1 }, last], land: l, score: Math.min(1.2, Math.abs(l.x - from.x) / 90), T: 2.4 };
    },
    // Two arms out wide, pulls himself down between them, and lets go.
    sling(from, box, lands) {
      const l = lands[Math.floor(Math.random() * lands.length)], h = rnd(170, 270), vy = -lift(h), T = airtime(vy, l.y - from.y), vx = (l.x - from.x) / T, d = vx < 0 ? -1 : 1; if (from.y - h < box.t || from.y - h > l.y - 24 || Math.abs(vx) > 620 || T > 1.7) return null;
      return { acts: [{ k: 'coil', T: .62, sling: true }, { k: 'fly', x: l.x, y: l.y, vx, vy, T, flips: turns(T), d }], land: l, score: Math.min(2, Math.abs(l.x - from.x) / 150) + T, T: T + .6 };
    },
  };
  // To a landing from a standing start: this high, then down onto it.
  const jump = (from, to, h, flips) => { const vy = -lift(h), T = airtime(vy, to.y - from.y), vx = (to.x - from.x) / T; return { k: 'fly', x: to.x, y: to.y, vx, vy, T, flips: flips ?? turns(T), rev: Math.random() < .4, d: vx < 0 ? -1 : 1 }; };
  const pick = l => l[Math.floor(Math.random() * l.length)], fine = (from, a, h, box, most = 640) => Math.abs(a.vx) < most && from.y - h > box.t && from.y - h < a.y - 22 && a.T < 1.7;
  // Down onto a landing with the speed he already has.
  function arrive(s, lands, box, lo = .5, hi = 1.5) {
    const l = [], top = s.vy < 0 ? s.y - s.vy * s.vy / 2 / G : s.y; for (const p of lands) { if (p.y < top + 8) continue; const T = airtime(s.vy, p.y - s.y), k = (p.x - s.x) / (s.vx * T); if (T > .1 && T < 1.5 && Math.abs(p.x - s.x) / T < 1200 && (k > lo && k < hi || Math.abs(p.x - s.x) < 34 && Math.abs(s.vx) < 160)) l.push({ p, act: { k: 'fly', x: p.x, y: p.y, vx: (p.x - s.x) / T, vy: s.vy, T, flips: T > .5 ? 1 : 0, d: s.vx < 0 ? -1 : 1 } }); }
    return l.length ? pick(l) : null;
  }
  Object.assign(MAKE, {
    // Catches hold of something and just keeps swinging, for the fun of it.
    keep(from, box, lands) {
      box = { ...box, b: Math.max(box.b, from.y + 18) };
      const thrown = from.vx !== undefined, d = thrown ? Math.sign(from.vx) || 1 : Math.random() < .5 ? 1 : -1, s = { x: from.x, y: from.y, vx: from.vx || 0, vy: from.vy || 0, t: 0 }, v = thrown ? {} : { vx: d * rnd(180, 460), vy: -lift(rnd(50, 170)) };
      const vx = v.vx ?? s.vx, up = v.vy ?? s.vy, t = Math.max(.17, -up / G) + rnd(-.02, .3), vy = up + G * t, V = Math.hypot(vx, vy), r = rnd(70, 190), A = { x: s.x + vx * t + d * vy / V * r, y: s.y + up * t + G * t * t / 2 - Math.abs(vx) / V * r }; if (A.y < 18) return null;
      const g = { k: 'glide', ...A, ...v }, rope = { k: 'rope', ...A, d, keep: 2 + Math.floor(Math.random() * 3), rel: rnd(.75, 1.1), pump: rnd(900, 2200) }; if (!run(s, g, box) || !run(s, rope, box)) return null;
      const end = finish(s, lands, box); return end && { acts: [...thrown ? [] : [{ k: 'coil', T: .2 }], g, rope, end.act], land: end.land, score: end.score + Math.min(3, rope.T), T: g.T + rope.T + end.act.T };
    },
    // Ledge to ledge to ledge, a flip on every jump.
    chain(from, box, lands) {
      const acts = [], n = 2 + Math.floor(Math.random() * 2), seen = new Set(); let at = from, far = 0;
      for (let i = 0; i < n; i++) {
        const l = pick(lands), h = rnd(54, 120), a = jump(at, l, h), gap = Math.hypot(l.x - at.x, l.y - at.y); if (seen.has(l) || gap < 60 || !fine(at, a, h, box, 560) || !a.flips) return null;
        seen.add(l); far += gap; acts.push({ k: 'coil', T: i ? .12 : .17, ...i ? { hit: 1 } : {} }, a); at = l;
      }
      return { acts, land: at, score: Math.min(4, far / 160), T: n };
    },
    // Into the edge of the page, sticks, slides, kicks off it.
    wall(from, box, lands) {
      if (from.x < box.l || from.x > box.r) return null;      // already past the edge, as when the window got narrower: he'd have to jump there
      const thrown = from.vx !== undefined, s = { x: from.x, y: from.y, vx: from.vx || 0, vy: from.vy || 0, t: 0 }, acts = []; let d = Math.sign(s.vx);
      const hit = { k: 'wall', y: 0 }; if (!thrown) { d = from.x - box.l < box.r - from.x ? -1 : 1; if (Math.min(from.x - box.l, box.r - from.x) > 600) return null; Object.assign(hit, { vx: d * rnd(420, 880), vy: -lift(rnd(50, 190)) }); acts.push({ k: 'coil', T: .2 }); }
      if (!d) return null; hit.d = d; hit.x = d > 0 ? box.r : box.l; if (!run(s, hit, box) || hit.T > 1.25) return null; const force = Math.abs(s.vx);
      const cling = { k: 'cling', d, T: rnd(.16, .55), slide: rnd(20, 110) }; if (!run(s, cling, box)) return null;
      const l = pick(lands), h = rnd(50, 190), a = jump(s, l, h); if (!fine(s, a, h, box, 760) || a.vx * d > -60 || !a.flips) return null;
      return { acts: [...acts, hit, cling, a], land: l, score: force / 500 + a.T * 1.5 + Math.min(1.5, Math.abs(l.x - s.x) / 250), T: hit.T + cling.T + a.T };
    },
    // Skips across the ledges like a flat stone on water.
    stone(from, box, lands) {
      const s = { x: from.x, y: from.y, vx: from.vx, vy: from.vy }, one = arrive(s, lands, box); if (!one) return null; const acts = [one.act], d = one.act.d; let at = one.p, far = 0; const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) { const l = pick(lands), h = rnd(36, 110) , a = jump(at, l, h); if (a.vx * d < 40 && i < n - 1 || !fine(at, a, h, box) || l === at) return null; a.rev = true; acts.push({ k: 'coil', T: .075, hit: 1.1 }, a); far += Math.abs(l.x - at.x); at = l; }
      return acts.some(a => a.flips) ? { acts, land: at, score: n + Math.min(2, far / 200), T: 1 + n * .6 } : null;
    },
    // Down flat on a ledge and along it, all the way to a stop.
    skid(from, box, lands) {
      const s = { x: from.x, y: from.y, vx: from.vx, vy: from.vy }, one = arrive(s, lands.filter(l => l.on), box, .4, 1.7); if (!one) return null; const v = clamp(Math.abs(one.act.vx), 260, 700), d = one.act.d;
      const l = pick(lands), D = (l.x - one.p.x) * d; if (l.on !== one.p.on || D < 60 || D > v * .75) return null;
      return { acts: [one.act, { k: 'skid', d, v, T: 2 * D / v, x: l.x, y: l.y }], land: l, score: D / 90, T: one.act.T + 1, end: Math.random() < .7 ? 'wobble' : 'stick' };
    },
    // Straight down, hard. Flat, and then very much not flat.
    slam(from, box, lands) {
      const s = { x: from.x, y: from.y, vx: from.vx, vy: from.vy }, one = arrive(s, lands, box, .2, 2.2); if (!one) return null;
      const l = pick(lands), h = rnd(140, 250), a = jump(one.p, l, h); if (!fine(one.p, a, h, box)) return null;
      return { acts: [one.act, { k: 'coil', T: .2, hit: 2.1 }, a], land: l, score: a.T * 2 + Math.random(), T: one.act.T + a.T, end: a.flips > 1 && Math.random() < .5 ? 'dizzy' : undefined };
    },
    // Again! An arm shoots back to where your mouse is and he comes after it.
    back(from, box, lands) {
      const near = lands.filter(l => l.mouse); if (!near.length) return null; const l = pick(near), s = { x: from.x, y: from.y, vx: from.vx, vy: from.vy, t: 0 }, out = { k: 'toss', T: rnd(.12, .42) }; if (!run(s, out, box) || Math.hypot(s.x - l.x, s.y - l.y) < 150) return null;
      const reel = { k: 'reel', x: l.x + rnd(-30, 30), y: l.y - rnd(60, 130) }; if (reel.y < box.t || !run(s, reel, box)) return null;
      const end = finish(s, [l], box) || (() => { const a = jump(s, l, 40); a.flips ||= 1; return a.T > .3 && Math.abs(a.vx) < 420 ? { act: a, land: l, score: 0 } : null; })(); if (!end) return null;
      return { acts: [out, reel, end.act], land: l, score: end.score + 1, T: 2 };
    },
  });
  Object.assign(MAKE, {
    // One arm goes all the way across, and he shoots along it and off the end.
    zip(from, box, lands) {
      const s = { x: from.x, y: from.y, vx: 0, vy: 0, t: 0 }, d = Math.random() < (box.r - from.x) / (box.r - box.l) ? 1 : -1, L = rnd(200, 460), rise = rnd(.16, .62), A = { x: s.x + d * L * Math.cos(rise), y: s.y - L * Math.sin(rise) }; if (A.y < 30 || A.x < box.l || A.x > box.r) return null;
      const z = { k: 'zip', ...A, L, d, v0: 60, v: rnd(460, 760), acc: rnd(1300, 2400), sag: rnd(8, 26), off: rnd(.8, .93), pop: rnd(220, 560) }; if (!run(s, z, box)) return null;
      const end = finish(s, lands, box); return end && { acts: [{ k: 'coil', T: .3 }, z, end.act], land: end.land, score: end.score + L / 110, T: z.T + end.act.T };
    },
    // Straight up on an arm and down again, up and down, and over.
    yoyo(from, box, lands) {
      const s = { x: from.x, y: from.y, vx: 0, vy: 0, t: 0 }, r1 = rnd(130, 240), y = { k: 'yo', x: s.x, y: s.y - r1, r0: rnd(30, 52), r1, P: rnd(.52, .7), n: 2 + Math.floor(Math.random() * 2), out: rnd(-330, 330) }; if (y.y < 26 || !run(s, y, box)) return null;
      const end = finish(s, lands, box); return end && { acts: [{ k: 'coil', T: .22 }, y, end.act], land: end.land, score: end.score + (r1 - y.r0) / 90, T: y.T + end.act.T };
    },
    // Way up, tucked in tight, and down on it like a cannonball. It takes him two goes to stop bouncing.
    cannon(from, box, lands) {
      const l = pick(lands), h = rnd(190, 330), a = jump(from, l, h); if (!fine(from, a, h, box, 520) || a.flips < 2) return null; const b = jump(l, l, rnd(46, 70), 0), c = jump(l, l, rnd(16, 26), 0);
      return { acts: [{ k: 'coil', T: .26 }, a, { k: 'coil', T: .15, hit: 2.2 }, b, { k: 'coil', T: .1, hit: 1 }, c], land: l, score: a.T * 2, T: 2.6, end: Math.random() < .5 ? 'stick' : 'wobble' };
    },
    // Along the top of the message box, over and over.
    roll(from, box, lands) {
      const thrown = from.vx !== undefined; let one = null, at = from, v = rnd(320, 620), d;
      if (thrown) { one = arrive({ x: from.x, y: from.y, vx: from.vx, vy: from.vy }, lands.filter(l => l.on === 'floor'), box, .4, 1.7); if (!one) return null; at = one.p; d = one.act.d; v = clamp(Math.abs(one.act.vx) * 1.1, 300, 760); } else if (box.on !== 'floor') return null;
      const l = pick(lands.filter(l => l.on === 'floor')); if (!l || Math.abs(l.y - at.y) > 2) return null; d ||= l.x < at.x ? -1 : 1; const D = (l.x - at.x) * d; if (D < 120 || D > v * .95) return null;
      return { acts: [...one ? [one.act] : [{ k: 'coil', T: .18 }], { k: 'roll', d, v, T: 2 * D / v, x: l.x, y: l.y }], land: l, score: D / 90, T: 2, end: D > 260 && Math.random() < .5 ? 'dizzy' : Math.random() < .6 ? 'stick' : 'wobble' };
    },
    // Thrown away? An arm goes back round your cursor, and he whips round it once or twice before he lets go.
    lasso(from, box, lands) {
      const m = box.mouse; if (!m) return null; const s = { x: from.x, y: from.y, vx: from.vx, vy: from.vy, t: 0 }, out = { k: 'toss', T: rnd(.03, .2) }; if (!run(s, out, box)) return null; const r = Math.hypot(s.x - m.x, s.y - m.y), V = Math.hypot(s.vx, s.vy); if (r < 50 || r > 170 || V < 300) return null;
      const d = Math.sign((s.y - m.y) * s.vx - (s.x - m.x) * s.vy) || 1, rope = { k: 'rope', x: m.x, y: m.y, d, soft: V * rnd(.5, .95), min: rnd(700, 960), loop: true, rel: rnd(.6, 1.3), pump: rnd(300, 1200) }; if (!run(s, rope, box) || rope.T < .5) return null;
      const end = finish(s, lands, box); return end && { acts: [out, rope, end.act], land: end.land, score: end.score + 2, T: rope.T + end.act.T };
    },
    // Thrown down: he hangs on by one arm, all the way down on it, and it brings him back up.
    bungee(from, box, lands) {
      const s = { x: from.x, y: from.y, vx: from.vx, vy: from.vy, t: 0 }, a = { k: 'bungee', x: s.x - s.vx * .03, y: s.y - rnd(30, 90), rest: rnd(40, 90), stiff: rnd(60, 190), n: 1 + Math.floor(Math.random() * 2) }; if (a.y < 20 || !run(s, a, box)) return null;
      const end = finish(s, lands, box); return end && { acts: [a, end.act], land: end.land, score: end.score + a.n, T: a.T + end.act.T };
    },
  });
  // Where he is a moment after you let go.
  function after(from, T) { const s = { x: from.x, y: from.y, vx: from.vx, vy: from.vy, t: 0 }, a = { k: 'toss', T }; begin(s, a); while (!tick(s, a)); return s; }
  // What he makes of a throw goes by the throw. Whatever he did last time is out, and the one before that is unlikely.
  function answers(v, box, from, past, lately) {
    const speed = Math.hypot(v.x, v.y), flat = Math.abs(v.x) / (speed || 1), up = -v.y / (speed || 1), side = (v.x > 0 ? box.r - from.x : from.x - box.l) / Math.max(1, Math.abs(v.x));
    const w = { run: 3 + up * 2 + speed / 600, keep: 4 + (speed < 700 ? 3 : 0), wall: side < .75 && flat > .35 ? 7 : 0, stone: flat > .5 ? 4.5 : 1, skid: flat > .6 && up < .5 ? 6 : 1, slam: up < -.45 ? 8 : 0, bungee: up < -.3 ? 9 : 0, roll: flat > .6 && up < .5 ? 5 : 1, lasso: box.mouse && speed > 420 ? 6 : 0, back: speed > 600 ? .8 + lately * .4 : 0 };
    return Object.entries(w).map(([k, n]) => [k, n * (k === past[0] ? 0 : k === past[1] ? .3 : 1)]).filter(q => q[1] > 0).map(([k, n]) => [k, Math.random() ** (1 / n)]).sort((a, b) => b[1] - a[1]).map(q => q[0]);
  }
  // Tries a lot of ways to do it, a few thousandths of a second at a time, and keeps the best.
  class Plan {
    constructor(kind, from, box, lands) { Object.assign(this, { kind, from, box, lands, n: 0, good: 0, best: null, done: !lands.length }); }
    work(ms = 2.5) {
      const until = Date.now() + ms, most = this.kind === 'run' ? this.from.vx !== undefined ? 2500 : 3600 : this.from.vx !== undefined ? 1600 : 900;
      while (!this.done && Date.now() < until) { const p = MAKE[this.kind](this.from, this.box, this.lands); if (p) { this.good++; if (!this.best || p.score > this.best.score) this.best = p; } if (++this.n >= most || this.good >= (this.kind === 'run' ? 30 : 26) || this.good > 5 && this.n > most * .6) this.done = true; }
    }
  }
  // Off one ledge and onto a lower one with a flip on the way.
  function vault(from, l) {
    const h = Math.max(44, Math.min(96, 40 + Math.abs(l.x - from.x) * .2)), vy = -lift(h), T = airtime(vy, l.y - from.y), vx = (l.x - from.x) / T;
    return l.y > from.y - h + 24 && Math.abs(vx) < 620 && from.y - h > 40 ? { acts: [{ k: 'coil', T: .15 }, { k: 'fly', x: l.x, y: l.y, vx, vy, T, flips: Math.max(1, turns(T)), d: vx < 0 ? -1 : 1 }], land: l, T } : null;
  }

  // Which picture of the flip. Slow to open, quick while he's a ball, slow to close, done before he's down.
  function frame(u, flips, rev) {
    if (rev) return 47 - frame(u, flips);      // forwards
    const v = clamp((u - .05) / .86, 0, 1), n = flips * 24, i = Math.min(n - 1, Math.floor((v - .1 * Math.sin(TURN * v)) * n));
    return i < 12 ? i : i >= n - 12 ? i - (n - 48) : 12 + (i - 12) % 24;
  }
  // Before every flight he looks where he really is. A swing can come out a little different from how it was worked out.
  function aim(s, a) {
    const up = s.y - a.y; let vy = a.vy ?? s.vy;
    if (up > 0 && -vy < lift(up + 12)) vy = -lift(up + 14);
    const T = airtime(vy, a.y - s.y); if (T > .03) Object.assign(a, { vy, T, vx: (a.x - s.x) / T });
  }
  // Doing it. Same shape as Haul and Swing in roam.js, so whatever moves him needs to know nothing about tricks.
  class Stunt {
    constructor(plan, end = 'land') { Object.assign(this, { acts: plan.acts, land: plan.land, end, i: 0, s: null, over: 0, tense: 0, show: true, pose: null, arms: [], lean0: 0, n: 1, total: 999 }); }
    get at() { return this.acts[this.i]?.k || 'done'; }
    shift(d) { if (this.s) this.s.y += d; for (const a of this.acts) if (a.y !== undefined) a.y += d; }
    let_go() { for (const a of this.arms) a.home = true; }
    throw(arms, c, x, y, T) { const a = arms.tug(c, x, y, T); this.arms.push(a); return a; }
    enter(arms, c) {                         // what his arms do at the start of each part
      const a = this.acts[this.i], next = this.acts[this.i + 1]; if (!a) return; if (a.k === 'fly') aim(this.s, a); begin(this.s, a);
      if (a.k === 'coil' && (next?.k === 'yo' || next?.k === 'zip')) this.throw(arms, c, next.x, next.y, a.T * .7);
      if (a.k === 'bungee' || a.k === 'rope' && a.soft) this.throw(arms, c, a.x, a.y, .07);
      if (a.k === 'zip') arms.spill(c, -a.d * 120, -20, 3);
      if (a.k === 'coil' && next?.k === 'rope') this.throw(arms, c, next.x, next.y, .19);
      if (a.k === 'glide') { this.throw(arms, c, a.x, a.y, Math.min(.17, a.T * .7)); if (a.vy) arms.spill(c, 0, 0, 2); }
      if (a.sling) for (const k of [-1, 1]) this.throw(arms, c, c.x + k * 62, c.y - 46, .16);
      if (a.k === 'cling') { for (const k of [-1, 1]) this.throw(arms, c, c.x + a.d * 13, c.y + k * 13, .05); arms.spill(c, -a.d * 60, 0, 4); }
      if (a.k === 'reel') this.throw(arms, c, a.x, a.y - 34, .14);
      if (a.hit > 1.5) arms.spill(c, 0, -120, 7); else if (a.hit) arms.spill(c, 0, -60, 2);
      if (a.k === 'fly') { this.let_go(); if (a.flips) arms.spill(c, a.vx * .35, a.vy * .3, a.flips ? 3 : 1); }
      this.from = this.lean;
    }
    step(dt, c, arms) {
      if (!this.s) { this.s = { x: c.x, y: c.y, vx: this.v?.x || 0, vy: this.v?.y || 0, t: 0 }; this.lean = this.lean0; this.enter(arms, c); }
      const s = this.s; this.over = Math.min(.05, this.over + dt);
      while (this.over >= H && !this.done) {
        this.over -= H; const a = this.acts[this.i];
        if (!tick(s, a)) continue;
        if (a.k === 'rope') { this.arms.at(-1).home = true; this.lean = -(a.wind || a.loop ? s.th - Math.sign(s.th) * TURN : s.th) * 57.3; }
        if (a.k === 'fly' && Math.hypot(s.x - a.x, s.y - a.y) > 14) { this.lost = true; break; }       // missed it. He falls from here
        if (a.k === 'fly') { s.x = a.x; s.y = a.y; this.hitAt = s.vy; s.vx = s.vy = 0; }
        if (a.k === 'yo' || a.k === 'zip' || a.k === 'bungee') { this.arms.at(-1).home = true; this.lean = clamp(s.vx * .03, -28, 28); }
        if (a.k === 'skid' || a.k === 'roll') { s.x = a.x; s.y = a.y; this.hitAt = 90; s.vx = 0; }
        if (a.k === 'reel') this.lean = clamp(s.vx * .03, -30, 30);
        if (++this.i >= this.acts.length) { if (!this.land) { this.lost = true; this.i--; break; } this.done = true; this.let_go(); } else this.enter(arms, { x: s.x, y: s.y });
      }
      const a = this.acts[this.i] || this.acts.at(-1), u = clamp(s.t / a.T, 0, 1), side = s.vx < -30 ? 'airl' : s.vx > 30 ? 'airr' : this.side || 'air'; this.side = side; this.pose = null; let face = side;
      if (a.k === 'coil') {                  // gathers himself
        this.tense = a.sling ? -1.5 * smooth(u * 1.5) + (u > .6 ? Math.sin(s.t * 95) * .16 : 0) : a.hit ? -a.hit * Math.sin(Math.PI * Math.min(1, u + .25)) : -1.25 * Math.sin(Math.PI * Math.min(1, .1 + u * .8));
        face = a.sling && u > .3 ? 'whee' : null; this.lean *= .8; for (const m of this.arms) if (!m.home) m.taut = a.sling ? smooth(u * 1.6) : u;
      } else this.tense = 0;
      if (a.k === 'cling') { this.tense = -1.7 * Math.min(1, .3 + u * 3) * (u > .75 ? 1.15 : 1); this.lean = 0; face = 'air'; for (const m of this.arms) if (!m.home) { m.gy = s.y + (m === this.arms.at(-1) ? 13 : -13); m.taut = 1; } }
      if (a.k === 'skid') { this.lean = -a.d * 20 * Math.sin(Math.PI * Math.min(1, .25 + u * .75)); this.tense = -.8 * (1 - u); face = 'air'; if ((this.dust = (this.dust || 0) + dt) > .06 && u < .7) { this.dust = 0; arms.spill({ x: c.x, y: c.y + 9 }, a.d * a.v * .3, -30, 1); } }
      if (a.k === 'toss' || a.k === 'wall') { this.lean = this.lean * .93 + clamp(s.vx * .02, -18, 18) * .07; face = Math.abs(s.vx) > 700 ? 'air' : side; }
      if (a.k === 'yo') { this.arms.at(-1).taut = 1; this.lean = Math.sin(s.t / a.P * TURN) * 5; face = s.vy < 0 ? 'whee' : 'air'; }
      if (a.k === 'zip') { this.arms.at(-1).taut = 1; this.lean = this.from + (a.d * 24 - this.from) * smooth(u * 3); face = u > .25 ? 'whee' : side; }
      if (a.k === 'bungee') { this.arms.at(-1).taut = 1; this.lean = this.lean * .9 + clamp((a.x - s.x) * .3, -20, 20) * .1; face = s.vy > 200 ? 'air' : 'whee'; }
      if (a.k === 'roll') { this.lean = 0; if (!this.done) this.pose = { name: a.d < 0 ? 'flipl' : 'flipr', frame: u < .08 ? 47 - Math.floor(u / .08 * 12) : u > .9 ? Math.max(0, 11 - Math.floor((u - .9) / .1 * 12)) : 35 - Math.floor(s.gone / 88 * 24) % 24 }; }
      if (a.k === 'reel') { this.arms.at(-1).taut = u > .1 ? 1 : 0; this.lean = this.from * (1 - smooth(u * 2)) + clamp(s.vx * .025, -26, 26) * smooth(u * 2); face = 'whee'; }
      if (a.k === 'rope') { this.arms.at(-1).taut = 1; this.lean = -s.th * 57.3; if (a.loop && Math.abs(s.th) > 1.2 || a.keep && s.turned > 0) face = 'whee'; }
      if (a.k === 'glide') { const to = Math.atan2(s.x - a.x, s.y - a.y); this.lean = this.from + (-to * 57.3 - this.from) * smooth(u); }
      if (a.k === 'fly') { this.lean = this.from * (1 - smooth(u * 1.15)); if (a.flips && u > .05 && u < .91 && !this.done) this.pose = { name: a.d < 0 ? 'flipl' : 'flipr', frame: frame(u, a.flips, a.rev) }; }
      if (a.k === 'cling' && !this.done) return { x: s.x, y: s.y, dx: 1, dy: 0, vx: 0, vy: 0, lean: 0, face };
      if (a.k === 'roll' && !this.done) return { x: s.x, y: s.y + 5 * Math.min(1, u * 9, (1 - u) * 9), dx: 0, dy: 1, vx: 0, vy: 0, lean: 0, face, ball: true };       // tucked in he's smaller, so he sits lower
      const still = a.k === 'coil' || a.k === 'skid' || a.k === 'roll' || this.done, v = Math.hypot(s.vx, s.vy) || 1;
      return { x: s.x, y: s.y, dx: still ? 0 : s.vx / v, dy: still ? 1 : s.vy / v, vx: still ? 0 : s.vx, vy: still ? 0 : s.vy, lean: this.lean, face, ball: !!this.pose };
    }
  }
  return { Plan, Stunt, vault, frame, turns, answers, after };
})();
