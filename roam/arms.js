// His arms, and the ways they get him places. Taken from the Chrome Zonko, without the drawing.
const ZonkoArms = (() => {
  // ---- arms ----
  class Arms {
    constructor() { this.tugs = []; this.drops = []; this.tail = []; }
    get idle() { return !this.tugs.length && !this.drops.length && !this.tail.length; }
    // One arm with a job: it flies to a point, sticks there and holds until it's let go.
    tug(c, x, y, time) { const a = { x: c.x, y: c.y, fx: c.x, fy: c.y, gx: x, gy: y, t: 0, time, sway: 0, taut: 0, hit: 0, tug: true, home: false }; this.tugs.push(a); return a; }
    // A few drops come off him. They fly, and then they want to go home.
    spill(c, vx, vy, n) { for (let i = 0; i < n && this.drops.length < 14; i++) { const a = Math.random() * 6.283, v = 50 + Math.random() * 120; this.drops.push({ x: c.x, y: c.y, vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v - 60, r: 1.1 + Math.random() * 1.5, t: 0, back: .2 + Math.random() * .16 }); } }
    // Goo stretches out behind him when he's really moving.
    follow(c, v, dt) { for (const p of this.tail) p.t += dt; this.tail = this.tail.filter(p => p.t < .1); if (v > 420) this.tail.push({ x: c.x, y: c.y, t: 0 }); else if (this.tail.length && v < 60) this.tail = []; }
    work(dt, c) {
      for (const d of this.drops) {
        d.t += dt;
        if (d.t < d.back) { d.vy += 1500 * dt; d.x += d.vx * dt; d.y += d.vy * dt; continue; }
        const k = Math.min(1, dt * (7 + (d.t - d.back) * 60)); d.x += (c.x - d.x) * k; d.y += (c.y - d.y) * k; d.gone = Math.hypot(c.x - d.x, c.y - d.y) < 7 || d.t > .9;
      }
      if (this.drops.length) this.drops = this.drops.filter(d => !d.gone);
      for (const a of this.tugs) {
        a.sway += dt * 60; a.hit = Math.max(0, a.hit - dt * 5);
        if (a.home) { a.taut = 0; const k = Math.min(1, dt * 15); a.x += (c.x - a.x) * k; a.y += (c.y - a.y) * k; a.gone = Math.hypot(a.x - c.x, a.y - c.y) < 9; continue; }
        if (a.t < 1) {
          a.t = Math.min(1, a.t + dt / a.time);
          const k = 1 - (1 - a.t) ** 2.4, lift = Math.sin(a.t * Math.PI) * Math.min(26, Math.hypot(a.gx - a.fx, a.gy - a.fy) * .13);
          a.x = a.fx + (a.gx - a.fx) * k; a.y = a.fy + (a.gy - a.fy) * k - lift;
          if (a.t === 1) a.hit = 1;
        } else if (!a.free) { a.x = a.gx; a.y = a.gy; }
      }
      this.tugs = this.tugs.filter(a => !a.gone);
    }
  }
  // ---- hauling ----
  // How he gets anywhere. An arm flies out and sticks, he leans back against it, it goes tight and in he comes. One arm for a short
  // move. For a long one the next arm is already in the air while the last still pulls, hand over hand.
  // path: where his middle goes. strong: 0 to 1. fast: how much of a hurry. foot: how far below his middle to grab, when he's going to stand there.
  class Haul {
    constructor(path, { strong = 1, fast = 1, foot = 0, slip = false } = {}) { Object.assign(this, { path, strong, fast, foot, slip, at: 'throw', t: 0, s: 0, v: 0, k: 0, arms: [], tense: 0 }); }
    begin(c) {
      const p = this.pts = [{ x: c.x, y: c.y }]; for (const q of this.path) if (Math.hypot(q.x - p.at(-1).x, q.y - p.at(-1).y) > 1) p.push(q);
      this.d = [0]; for (let i = 1; i < p.length; i++) this.d.push(this.d[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y));
      this.total = this.d.at(-1); this.n = this.total <= 185 ? 1 : Math.max(2, Math.ceil(this.total / 200)); this.r = c.r;
    }
    spot(s) {
      const { pts: p, d } = this; let i = 1; while (i < d.length - 1 && d[i] < s) i++;
      if (p.length < 2) return { ...p[0], dx: 0, dy: 1 };
      const L = d[i] - d[i - 1] || 1, k = Math.max(0, Math.min(1, (s - d[i - 1]) / L)), dx = (p[i].x - p[i - 1].x) / L, dy = (p[i].y - p[i - 1].y) / L;
      return { x: p[i - 1].x + dx * L * k, y: p[i - 1].y + dy * L * k, dx, dy };
    }
    reach(arms, c, k) {                      // send arm k to where it should hold
      const q = this.spot(this.total * (k + 1) / this.n), last = k === this.n - 1, side = k % 2 ? 15 : -15;
      const x = last ? this.foot ? q.x : q.x + q.dx * (this.r + 11) : q.x - q.dy * side, y = last ? this.foot ? q.y + this.foot : q.y + q.dy * (this.r + 11) : q.y + q.dx * side;
      const far = Math.hypot(x - c.x, y - c.y);
      return this.arms[k] = arms.tug(c, x, y, (.12 + far / 2300) / (.6 + .4 * this.strong) / Math.min(1.5, this.fast));
    }
    shift(d) { for (const p of this.pts || this.path) p.y += d; }
    let_go() { for (const a of this.arms) if (a) a.home = true; }
    step(dt, c, arms) {
      if (!this.pts) this.begin(c);
      this.t += dt; const now = this.spot(this.s), a = this.arms[this.k];
      if (this.total < 2) { this.done = true; return { ...now, vx: 0, vy: 0 }; }
      if (this.at === 'throw') {
        if (!a) this.reach(arms, c, 0);
        else if (a.t === 1) { this.at = this.slip ? 'slip' : 'tense'; this.t = 0; }
      } else if (this.at === 'slip') {       // it didn't hold. He looks at it, and has another go
        this.tense = this.t < .1 ? this.t * 8 : 0;
        if (this.t < .16) a.gy += 60 * dt * (this.t > .08 ? 3 : 0); else if (!a.home) a.home = true;
        if (this.t > .5) { this.slip = false; this.at = 'throw'; this.t = 0; this.arms = []; }
      } else if (this.at === 'tense') {
        const T = (.1 + Math.min(.08, this.total / 5000) + (1 - this.strong) * .14) / this.fast;
        this.tense = Math.min(1, this.t / T); a.taut = this.tense;
        if (this.t >= T) { this.at = 'pull'; this.t = 0; }
      } else {
        const leg = this.total / this.n, u = this.s / leg - this.k, last = this.k === this.n - 1, V = (500 + Math.min(260, this.total * .55)) * (.68 + .32 * this.strong) * this.fast;
        let want = V * (.5 + .68 * Math.sin(Math.PI * Math.min(1, u * .95 + .06)));
        if (last) want = Math.min(want, Math.sqrt(7600 * Math.max(0, this.total - this.s)) + 24);
        this.v += (want - this.v) * Math.min(1, dt * 13); this.s = Math.min(this.total, this.s + this.v * dt); this.tense = 0;
        if (a) a.taut = 1;
        if (!last && u > .42 && !this.arms[this.k + 1]) this.reach(arms, c, this.k + 1);
        if (!last && u >= .985) { if (a) a.home = true; this.k++; }
        if (this.total - this.s < 1.2) { this.hitAt = this.v; this.s = this.total; this.done = true; this.let_go(); }
      }
      const q = this.spot(this.s), v = this.at === 'pull' ? this.v : 0;
      return { ...q, vx: q.dx * v, vy: q.dy * v };
    }
  }
  // ---- swinging ----
  // Across the middle of the page: an arm sticks high up ahead and he swings under it. A long way is one swing after another, the next
  // arm already flying while he comes up the far side.
  class Swing {
    constructor(to, { strong = 1, foot = 0, top = 60, floor = 1e9 } = {}) { Object.assign(this, { to, strong, foot, top, floor, at: 'throw', t: 0, k: 0, s: 0, arms: [], tense: 0, quick: true }); }
    begin(c) {
      const dx = this.to.x - c.x, dy = this.to.y - c.y; this.total = Math.hypot(dx, dy); this.n = this.total <= 185 ? 1 : Math.max(2, Math.round(Math.abs(dx) / 250)); this.pts = [];
      for (let i = 0; i <= this.n; i++) this.pts.push({ x: c.x + dx * i / this.n, y: c.y + dy * i / this.n - (i && (i < this.n || this.foot) ? 12 : 0) });
      this.hold = Array.from({ length: this.n }, (_, i) => { const a = this.pts[i], b = this.pts[i + 1], w = Math.abs(b.x - a.x); return { x: (a.x + b.x) / 2 + (b.x - a.x) * .06, y: Math.max(this.top, Math.min(a.y, b.y) - Math.max(70, Math.min(210, w * .55))) }; });
    }
    shift(d) { this.floor += d; for (const p of [...this.pts || [], ...this.hold || [], this.to]) p.y += d; }
    reach(arms, c, k) { const h = this.hold[k], far = Math.hypot(h.x - c.x, h.y - c.y); return this.arms[k] = arms.tug(c, h.x, h.y, (.12 + far / 2300) / (.6 + .4 * this.strong)); }
    let_go() { for (const a of this.arms) if (a) a.home = true; }
    step(dt, c, arms) {
      if (!this.pts) this.begin(c);
      this.t += dt; const k = Math.min(this.k, this.n - 1), h = this.hold[k], p = this.pts[k], q = this.pts[k + 1], a = this.arms[k], still = { x: c.x, y: c.y, dx: h.x - c.x, dy: h.y - c.y, vx: 0, vy: 0, lean: 0 };
      const L = Math.hypot(still.dx, still.dy) || 1; still.dx /= L; still.dy /= L;
      if (this.at === 'throw') { if (!a) this.reach(arms, c, k); else if (a.t === 1) { this.at = 'tense'; this.t = 0; } return still; }
      if (this.at === 'tense') { this.tense = Math.min(1, this.t / .13); a.taut = this.tense; if (this.t > .13) { this.at = 'swing'; this.tense = 0; } return still; }
      if (this.at === 'drop') { const u = Math.min(1, this.t / .09); if (u === 1) { this.done = true; this.hitAt = 420; } return { x: this.to.x, y: q.y + (this.to.y - q.y) * u * u, dx: 0, dy: 1, vx: 0, vy: 130, lean: 0 }; }
      const t0 = Math.atan2(p.x - h.x, p.y - h.y), t1 = Math.atan2(q.x - h.x, q.y - h.y), r0 = Math.hypot(p.x - h.x, p.y - h.y), r1 = Math.hypot(q.x - h.x, q.y - h.y);
      const pos = s => { const t = t0 + (t1 - t0) * s, r = r0 + (r1 - r0) * s - Math.sin(s * Math.PI) * Math.min(26, r0 * .12); return { x: h.x + Math.sin(t) * r, y: Math.min(this.floor, h.y + Math.cos(t) * r), t }; };
      const b = pos(this.s), fall = Math.max(0, b.y - Math.min(p.y, q.y)), v = Math.min(980, Math.sqrt((k ? 330 : 190) ** 2 + 2 * 2300 * fall)) * (.75 + .25 * this.strong);       // fastest at the bottom
      const span = Math.max(30, Math.abs(t1 - t0) * (r0 + r1) / 2); this.s = Math.min(1, this.s + v * dt / span);
      const e = pos(this.s), dx = e.x - b.x, dy = e.y - b.y, d = Math.hypot(dx, dy) || 1; if (a) a.taut = 1;
      if (this.s > .62 && k + 1 < this.n && !this.arms[k + 1]) this.reach(arms, c, k + 1);
      if (this.s === 1) { if (a) a.home = true; this.k++; this.s = 0; if (this.k >= this.n) { if (this.foot) { this.at = 'drop'; this.t = 0; } else { this.done = true; this.hitAt = v; } } }
      return { x: e.x, y: e.y, dx: dx / d, dy: dy / d, vx: dx / d * v, vy: dy / d * v, lean: -e.t * 50 };
    }
  }
  return { Arms, Haul, Swing };
})();
