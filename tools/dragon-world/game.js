  var LISTEN = [];
  function on(type, fn, opt) { window.addEventListener(type, fn, opt); LISTEN.push([type, fn, opt]); }
  /* ================= VENDAVAL · the dragon and the boat (standalone, offline) =================
     Two players on one screen (multi-touch):
     · Dragon: sleeps hanging upside down from the top right. Touch it → it flies after your finger, 1 s behind.
       Let go → it flies on with its momentum, slows down and hovers. Touch it again to fly on; 5 s alone → back to sleep.
     · Boat (from the logo, a ghost ship in fog): waits bottom left. Drag it; let go → it glides on, slows down and rocks.
       The dragon's passing pushes and rocks it; its flag waves in the wind of the boat and of the dragon. 15 s alone → drifts home.
     · Swipes anywhere else draw swirls of colour; every new touch takes the next colour. */
  var BOAT = __BOAT__;
  var PAL = [[1, .42, .04], [.1, .82, 1], [1, .14, .72], [.25, 1, .4], [1, .82, .12], [.6, .32, 1]], palI = 0;
  function scale() { return Math.max(0.75, Math.min(1.5, Math.min(innerWidth, innerHeight) / 420)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(u) { return u * u * (3 - 2 * u); }

  // ---------- sky: the full moon (night) or the sun (day) ----------
  // Upper left, size of the boat's hull, behind the fog. Touch: follows the finger, slowly. Two fingers: bigger / smaller
  // (never smaller than at the start). A quick swipe throws it off the screen: the other one rises from the opposite side
  // and night turns to day (or back). It is the light: the dragon and the boat are lit from its side and cast a shadow.
  var SKY = { x: -999, y: -999, r: 80, vis: 1, day: 0, dayT: 0, sun: 0, mode: 'rest', ptrs: [], vx: 0, vy: 0, light: 0 };
  function skyBase() { return BOAT.hw * 0.5 * scale() * 0.5 * 0.75; }
  function skyHome() { var r = skyBase(); return { x: innerWidth * 0.06 + r * 1.15 + 20, y: innerHeight * 0.05 + r * 1.15 + 20 }; }
  function onSky(x, y) { return SKY.mode !== 'rise' && SKY.mode !== 'fling' && Math.hypot(x - SKY.x, y - SKY.y) < SKY.r * 1.1; }
  function startRise(side) {                               // the other light rises from the side opposite to where this one left
    var r = skyBase(), W = innerWidth, H = innerHeight, h = skyHome();
    SKY.sun = 1 - SKY.sun; SKY.dayT = SKY.sun; SKY.r = r; SKY.mode = 'rise'; SKY.rt = 0;
    var from = side === 'right' ? { x: -r * 1.4, y: H * 0.55 } : side === 'left' ? { x: W + r * 1.4, y: H * 0.55 }
             : side === 'bottom' ? { x: h.x + W * 0.25, y: -r * 1.4 } : { x: h.x + W * 0.2, y: H + r * 1.4 };
    SKY.from = from; SKY.x = from.x; SKY.y = from.y;
  }
  function updateSky(dt, now) {
    var W = innerWidth, H = innerHeight, base = skyBase(), t = now / 1000;
    if (SKY.mode === 'hidden') { SKY.r = base; SKY.x = -base * 3; SKY.y = H * 0.4; SKY.vis = 0; SKY.light = 0; return; }
    if (SKY.x < -900) { var h0 = skyHome(); SKY.x = h0.x; SKY.y = h0.y; SKY.r = base; }
    var P = SKY.ptrs.map(function (id) { return ptrs[id]; }).filter(Boolean);
    if (P.length >= 2) {                                    // pinch: size follows the fingers' distance
      var d = Math.hypot(P[0].x - P[1].x, P[0].y - P[1].y);
      SKY.r = clamp(SKY.r0 * d / Math.max(20, SKY.d0), base, base * 3);
      var mx = (P[0].x + P[1].x) / 2 + SKY.gx, my = (P[0].y + P[1].y) / 2 + SKY.gy, f = Math.min(1, dt * 1.6);
      SKY.x += (mx - SKY.x) * f; SKY.y += (my - SKY.y) * f;
    } else if (P.length === 1) {                            // one finger: follows, slowly
      var f1 = Math.min(1, dt * 1.6);
      SKY.x += (P[0].x + SKY.gx - SKY.x) * f1; SKY.y += (P[0].y + SKY.gy - SKY.y) * f1;
    } else if (SKY.mode === 'fling') {
      SKY.x += SKY.vx * dt; SKY.y += SKY.vy * dt; var m = SKY.r + 30;
      if (SKY.x > W + m) startRise('right'); else if (SKY.x < -m) startRise('left');
      else if (SKY.y > H + m) startRise('bottom'); else if (SKY.y < -m) startRise('top');
    } else if (SKY.mode === 'rise') {
      SKY.rt = Math.min(1, SKY.rt + dt / 5);                // eases in and out: starts slowly, glides, settles softly
      var e = 0.5 - 0.5 * Math.cos(SKY.rt * Math.PI), h = skyHome(), arc = Math.sin(SKY.rt * Math.PI) * H * 0.1;
      if (!SKY.intro) SKY.day = SKY.sun ? e : 1 - e;
      SKY.x = SKY.from.x + (h.x - SKY.from.x) * e; SKY.y = SKY.from.y + (h.y - SKY.from.y) * e - arc;
      if (SKY.rt >= 1) { SKY.mode = 'rest'; SKY.intro = false; }
    }
    if (SKY.mode === 'rest' || SKY.mode === 'drag') {      // stays on the screen unless thrown
      SKY.x = clamp(SKY.x, SKY.r * 0.3, W - SKY.r * 0.3); SKY.y = clamp(SKY.y, SKY.r * 0.3, H - SKY.r * 0.3);
    }
    if (SKY.mode !== 'rise') SKY.day += (SKY.dayT - SKY.day) * Math.min(1, dt * 0.9);
    var fogged = SKY.mode === 'fling' || SKY.mode === 'rise' ? 0 : clamp(fogAt(SKY.x, SKY.y, t), 0, 1);
    SKY.vis = clamp(1 - fogged * 0.85, 0.2, 1);
    var ox = Math.max(0, -SKY.x, SKY.x - W), oy = Math.max(0, -SKY.y, SKY.y - H);
    SKY.light = SKY.vis * clamp(1 - Math.max(ox, oy) / (2 * SKY.r), 0, 1) * (SKY.sun ? 1 : 0.8);
    if (NOGL) document.body.style.background = SKY.day > 0.5 ? 'linear-gradient(#6cb8d6,#1a6e93)' : '';
  }
  // light on the figures: direction to the light, strength, colour
  function lightAt(x, y) {
    if (SKY.light < 0.02) return null;
    var dx = SKY.x - x, dy = SKY.y - y, d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d, k: SKY.light, col: SKY.sun ? [255, 232, 178] : [180, 205, 255] };
  }
  var BODY = [179, 48, 42];
  function rgb(a) { return 'rgb(' + a.map(function (v) { return Math.round(clamp(v, 0, 255)); }).join(',') + ')'; }
  function shadeGrad(c, cx, cy, lx, ly, R, L) {           // dark on the far side, light colour on the near side
    var g = c.createLinearGradient(cx - lx * R, cy - ly * R, cx + lx * R, cy + ly * R), k = L.k;
    var dark = BODY.map(function (v, i) { return v * (1 - 0.5 * k) + (i === 2 ? 14 * k * (1 - SKY.day) : 0); });
    var lit = BODY.map(function (v, i) { return v + (L.col[i] - v) * 0.5 * k; });
    g.addColorStop(0, rgb(dark)); g.addColorStop(0.5, rgb(BODY)); g.addColorStop(1, rgb(lit));
    return g;
  }
  function bodyFill(c, F) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    F.forEach(function (q) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); });
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, L = lightAt(cx, cy);
    return L ? shadeGrad(c, cx, cy, L.x, L.y, Math.max(30, Math.hypot(x1 - x0, y1 - y0) / 2), L) : '#b3302a';
  }

  // ---------- dragon ----------
  var dragon, D = { mode: 'sleep', vx: 0, vy: 0, hd: 1.57, sp: 0, ptr: null, hist: [], lastTouch: 0, morph: null, fold: 1 };
  function hangPose(t) {                                    // tail gripping the top edge, head down, swaying a little
    var s = dragon.size, L = dragon.seg() * 0.97, ax = innerWidth - 70 * scale(), pts = [];
    for (var i = 0; i < N; i++) {
      var k = N - 1 - i;
      pts.push({ x: ax + Math.sin(t * 0.9 - k * 0.12) * k * 0.3 * s * (1 + 2.5 * (D.stir || 0)), y: -6 + k * L });
    }
    return pts;
  }
  function onDragon(x, y) {
    if (!dragon || !dragon.F) return false;
    for (var i = 0; i < N; i += 2) { var q = dragon.F[i]; if (Math.hypot(q.x - x, q.y - y) < q.hw + 28 * scale()) return true; }
    return false;
  }
  var DELAY = 800;                                          // ms the dragon stays behind the finger
  function delayed(now) {                                   // where the finger was DELAY ms ago
    var h = D.hist, t = now - DELAY;
    while (h.length > 2 && h[1][0] <= t) h.shift();
    if (h[0][0] >= t || h.length === 1) return { x: h[0][1], y: h[0][2] };
    var a = h[0], b = h[1], u = clamp((t - a[0]) / Math.max(1, b[0] - a[0]), 0, 1);
    return { x: a[1] + (b[1] - a[1]) * u, y: a[2] + (b[2] - a[2]) * u };
  }
  // The head can't turn tighter than the body allows: at most the curve of a circle made by the whole body
  // (radius = body length / 2π), and each joint bends at most 360° / number of joints (Dragon.maxBend).
  function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
  function turnTo(want, dt) {
    var R = dragon.seg() * (N - 1) / (2 * Math.PI), mx = Math.max(D.sp, 140 * scale()) * dt / R;
    D.hd += clamp(wrap(want - D.hd), -mx, mx);
  }
  function steer(tx, ty, k, cap, dt) {                      // head chases a point, body follows
    var h = dragon.p[0], dx = tx - h.x, dy = ty - h.y, want = Math.min(cap * scale(), Math.hypot(dx, dy) * k);
    D.sp += (want - D.sp) * Math.min(1, dt * 9);
    if (dx || dy) turnTo(Math.atan2(dy, dx), dt);
    move(dt);
  }
  function move(dt) {
    var h = dragon.p[0], wob = Math.sin(dragon.t * 5) * Math.min(D.sp, 300) * 0.06, c = Math.cos(D.hd), sn = Math.sin(D.hd);
    D.vx = c * D.sp; D.vy = sn * D.sp;
    dragon.moveHead(h.x + (D.vx - sn * wob) * dt, h.y + (D.vy + c * wob) * dt);
  }
  function wakeDragon(id, x, y, now) {
    if (D.mode === 'sleep' || D.mode === 'morph') { dragon.nextBreath = 0.05; burst(dragon.p[0].x, dragon.p[0].y, 0); }
    if (D.mode === 'sleep' || D.mode === 'morph' || D.mode === 'sail') { D.hd = Math.atan2(dragon.p[0].y - dragon.p[1].y, dragon.p[0].x - dragon.p[1].x); D.sp = 0; }
    if (D.mode === 'sail') D.sailCool = now + 1500;
    D.mode = 'fly'; D.ptr = id; D.hist = [[now, x, y]]; D.morph = null; dragon.sleep = 0;
  }
  // the boat comes too close: a sleeping dragon wakes up; an awake one gets out of the way, turns and spits fire at it
  function boatNear(R) {
    if (!dragon.F) return false;
    for (var i = 0; i < N; i += 2) { var q = dragon.F[i]; if (Math.hypot(q.x - B.x, q.y - B.y) < R) return true; }
    return false;
  }
  function boatTouches() {
    if (!dragon.F) return false;
    var k = boatScale();
    for (var i = 0; i < N; i += 2) {
      var q = dragon.F[i], dx = (q.x - B.x) / (BOAT.hw * k * 0.62), dy = (q.y - B.y) / (BOAT.hh * k * 0.7);
      if (dx * dx + dy * dy < 1) return true;
    }
    return false;
  }
  // the same move three times within 25 s (e.g. dodge the boat, spit, drift back, dodge again): break the loop and fly off
  function looped(kind, now) {
    var rh = D.rh || (D.rh = {}), arr = (rh[kind] || []).filter(function (t) { return now - t < 25000; }); arr.push(now); rh[kind] = arr;
    if (arr.length >= 3) { rh[kind] = []; return true; }
    return false;
  }
  function startAway(now) {                                  // somewhere else: the far side, away from the boat
    var s = scale(), W = innerWidth, H = innerHeight;
    if (D.mode === 'sleep' || D.mode === 'morph') { D.hd = Math.atan2(dragon.p[0].y - dragon.p[1].y, dragon.p[0].x - dragon.p[1].x); D.sp = 0; D.morph = null; }
    D.mode = 'away'; D.at = 0; D.cool = now + rnd(12000, 20000);
    D.ax = B.x < W / 2 ? rnd(0.6, 0.88) * W : rnd(0.12, 0.4) * W; D.ay = rnd(0.12, 0.5) * H;
    if (Math.hypot(D.ax - dragon.p[0].x, D.ay - dragon.p[0].y) < 200 * s) D.ay = H - D.ay;
  }
  function startDodge(now) {
    if (looped('dodge', now)) { startAway(now); return; }
    var h = dragon.p[0], ax = h.x - B.x, ay = h.y - B.y, d = Math.hypot(ax, ay) || 1, s = scale(), M = 60 * s;
    if (D.mode === 'sleep' || D.mode === 'morph') {
      D.hd = Math.atan2(dragon.p[0].y - dragon.p[1].y, dragon.p[0].x - dragon.p[1].x); D.sp = 0; D.morph = null;
      burst(h.x, h.y, 0);
    }
    D.mode = 'dodge'; D.dt = 0; D.spat = false; D.cool = now + 2600;
    D.ex = clamp(h.x + ax / d * 230 * s, M, innerWidth - M); D.ey = clamp(h.y + ay / d * 230 * s, M, innerHeight - M);
  }
  function faceBoat() { var h = dragon.p[0]; return Math.abs(wrap(Math.atan2(B.y - h.y, B.x - h.x) - D.hd)); }
  // ---------- the dragon sails the boat ----------
  // Brought to the boat by a finger it climbs in at the stern; the flag grows into a sail and the dragon blows fire into it
  // every 1.3 s. Still holding: the boat goes towards the finger. Let go: it sails on, and after 6 s the dragon flies off.
  // Touch the dragon or throw the boat: it leaves.
  function inBoatArea(x, y) { var k = boatScale(), dx = (x - B.x) / (BOAT.hw * k * 0.62), dy = (y - B.y) / (BOAT.hh * k * 0.75); return dx * dx + dy * dy < 1; }
  function sailPose(t, jolt) {
    // built joint by joint like a real body: from the head backwards, every joint turns at most 0.2 rad (the body's limit is
    // 2π / 25 ≈ 0.25): head held up looking at the sail, neck down into the boat, along the keel, the tail hangs over the stern
    var s = dragon.size, k = boatScale(), L = dragon.seg(), hw = BOAT.hw * k, hh = BOAT.hh * k, f = B.face || 1;
    var plan = [[1, 0.15], [8, 1.35], [6, 0.0], [99, 1.15]], local = [{ x: 0, y: 0 }], hd = 0.15, seg = 0, left = plan[0][0];   // head held up, neck down into the hull
    for (var i = 1; i < N; i++) {
      while (left <= 0 && seg < plan.length - 1) { seg++; left = plan[seg][0]; }
      left--;
      var target = plan[seg][1] + (seg === 3 ? Math.sin(t * 2.5 - i * 0.5) * 0.12 : 0);   // the tail sways
      hd += clamp(target - hd, -0.2, 0.2);
      var q = local[i - 1]; local.push({ x: q.x + Math.cos(hd) * L, y: q.y + Math.sin(hd) * L });
    }
    var key = local[12], ox = 0.2 * hw - key.x, oy = 0.0 * hh - key.y, pts = [];   // middle of the body inside the hull
    for (var j = 0; j < N; j++) {
      var lx = local[j].x + ox, ly = local[j].y + oy;
      if (j < 3) lx += jolt * 5 * s * (1 - j / 3);             // the head jerks forward with each blast
      ly += j < 3 ? Math.sin(t * 3) * 1.5 * s : 0;
      var r = rot(lx * f, ly, B.rot); pts.push({ x: B.x + r.x, y: B.y + r.y });
    }
    return pts;
  }
  function startSail(now) {
    D.mode = 'sail'; D.st = 0; D.from = dragon.p.map(function (q) { return { x: q.x, y: q.y }; });
    D.blowT = 0.7; D.jolt = 0; D.sailLast = now; D.sx = -(B.face || 1); D.sy = 0; dragon.nextBreath = 1e9;
  }
  function leaveBoat(now, vx, vy) {
    D.mode = 'coast'; D.hd = (vx || vy) ? Math.atan2(vy, vx) : -Math.PI / 2; D.sp = Math.max(260 * scale(), Math.hypot(vx || 0, vy || 0));
    D.lastTouch = now; D.sailCool = now + 3000; dragon.nextBreath = 1.5;
  }
  function limitBend(mx) {                                   // walk from the head: each joint turns at most mx, segment lengths kept
    var p = dragon.p, L = dragon.seg(), prev = Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x);
    for (var i = 1; i < N; i++) {
      var a = Math.atan2(p[i].y - p[i - 1].y, p[i].x - p[i - 1].x);
      if (i > 1) { var d = Math.atan2(Math.sin(a - prev), Math.cos(a - prev)); a = prev + clamp(d, -mx, mx); }
      p[i].x = p[i - 1].x + Math.cos(a) * L; p[i].y = p[i - 1].y + Math.sin(a) * L; prev = a; }
  }
  function sailUpdate(dt, now) {
    var s = scale(); D.st += dt; D.vx = D.vy = 0; D.sp = 0;
    dragon.size += (s * 0.72 - dragon.size) * Math.min(1, dt * 3);   // a bit smaller in the boat
    var P = sailPose(dragon.t, D.jolt), u = ease(Math.min(1, D.st / 0.45));
    for (var i = 0; i < N; i++) { dragon.p[i].x = D.from[i].x + (P[i].x - D.from[i].x) * u; dragon.p[i].y = D.from[i].y + (P[i].y - D.from[i].y) * u; }
    limitBend(0.22);                                         // never a broken neck, also while morphing or turning round
    var pp = D.ptr != null ? ptrs[D.ptr] : null;
    if (pp) {                                                // steer: the boat goes towards the finger
      D.sailLast = now; var dx = pp.x - B.x, dy = pp.y - B.y, d = Math.hypot(dx, dy);
      if (d > 40 * s) { D.sx = dx / d; D.sy = dy / d; if (Math.abs(dx) > 30 * s) { var nf = dx < 0 ? 1 : -1;
        if (nf !== B.face) { B.face = nf; D.from = dragon.p.map(function (q) { return { x: q.x, y: q.y }; }); D.st = Math.min(D.st, 0); } } }
    }
    D.blowT -= dt; D.jolt = Math.max(0, D.jolt - dt * 3);
    if (D.blowT <= 0 && D.st > 0.45) {                       // a blast of fire into the sail
      D.blowT = Math.random() < 0.25 ? rnd(0.35, 0.6) : rnd(0.9, 2.2); dragon.breath = rnd(0.25, 0.7); D.jolt = 1;
      if (B.ptr == null) { B.vx += D.sx * 280 * s; B.vy += D.sy * 280 * s; }
      B.wind = -(B.face || 1) * 420;
    }
    dragon.draw(dt, 0.85);
    if (!pp && now - D.sailLast > 6000) leaveBoat(now);
  }
  function updateDragon(dt, now) {
    var s = scale(); dragon.size += (s * 0.9 * (D.zf || 1) - dragon.size) * Math.min(1, dt * 2);
    D.fold += ((D.mode === 'sleep' ? 1 : D.mode === 'morph' ? 0.6 + 0.4 * D.morph.u : 0) - D.fold) * Math.min(1, dt * 4);
    dragon.fold = D.fold;
    if (busyDragon()) { updateMaskDragon(dt, now); return; }
    var free = D.ptr == null && D.mode !== 'dodge' && D.mode !== 'sail' && D.mode !== 'away' && !B.hidden && !B.locked && now > (D.cool || 0);
    if (D.mode === 'sleep' && free && boatTouches()) startDodge(now);
    else if (D.mode !== 'sleep' && free && boatNear(150 * s)) startDodge(now);

    if (D.mode === 'sleep') {
      var P = hangPose(dragon.t);
      for (var i = 0; i < N; i++) { dragon.p[i].x = P[i].x; dragon.p[i].y = P[i].y; }
      D.stir = Math.max(0, (D.stir || 0) - dt);
      dragon.t += dt * (1 + 3 * D.stir); dragon.k = 1; dragon.sleep = D.stir > 0.3 ? 0 : 1; dragon.frame(dt); dragon.jaw += (0.04 - dragon.jaw) * dt * 4;
      if ((dragon.t % 3.2) < dt) {                           // snoring: a little puff of smoke from the nose
        var m = dragon.mouth();
        put(m.x, m.y + 6 * s, 7 * s, [0.35, 0.18, 0.08, 0.5], rnd(-40, 40), 140);
      }
      return;
    }
    if (D.mode === 'fly') {
      var p = ptrs[D.ptr];
      if (p) D.hist.push([now, p.x, p.y]);
      var tg = delayed(now);
      var cap = Math.min(4200, 1300 + (p ? p.v || 0 : 0) * 1.3);   // a fast finger makes a fast dragon
      steer(clamp(tg.x, 20, innerWidth - 20), clamp(tg.y, 20, innerHeight - 20), 4.5, cap, dt);
      if (!B.hidden && !B.locked && now > (D.sailCool || 0) && inBoatArea(dragon.p[0].x, dragon.p[0].y)) startSail(now);
    } else if (D.mode === 'sail') {                          // in the boat: blows fire into the big sail, the boat moves
      sailUpdate(dt, now); return;
    } else if (D.mode === 'coast' || D.mode === 'hover') {
      var h = dragon.p[0], M = 90 * s;
      if (D.mode === 'coast') {
        D.sp *= Math.exp(-1.1 * dt);
        if (h.x < M || h.y < M || h.x > innerWidth - M || h.y > innerHeight - M)   // near an edge: curve back inside
          turnTo(Math.atan2(innerHeight / 2 - h.y, innerWidth / 2 - h.x), dt);
        move(dt);
        if (D.sp < 70 * s) { D.mode = 'hover'; D.hc = { x: clamp(h.x, M, innerWidth - M), y: clamp(h.y, M, innerHeight - M) }; }
      } else {                                               // hovering: a slow figure of eight
        var tt = dragon.t;
        steer(D.hc.x + Math.sin(tt * 1.3) * 70 * s, D.hc.y + Math.sin(tt * 2.6) * 26 * s, 1.6, 150, dt);
      }
      if (now - D.lastTouch > 5000) D.mode = 'return';
    } else if (D.mode === 'return') {                        // back to the perch, then turn over and hang
      var ax = innerWidth - 70 * s, ay = 40 * s;
      steer(ax, ay, 2.4, 700, dt);
      if (Math.hypot(dragon.p[0].x - ax, dragon.p[0].y - ay) < 45 * s) {
        D.mode = 'morph'; D.morph = { u: 0, from: dragon.p.map(function (q) { return { x: q.x, y: q.y }; }) };
      }
    } else if (D.mode === 'away') {                          // breaking a loop: off to the far side, then drift
      D.at += dt; steer(D.ax, D.ay, 3, 900, dt);
      if (D.at > 4 || Math.hypot(dragon.p[0].x - D.ax, dragon.p[0].y - D.ay) < 50 * scale()) { D.mode = 'coast'; D.lastTouch = now; }
    } else if (D.mode === 'chase') {                         // curious: follows the fish for a moment
      D.ct += dt;
      if (D.school && schools.indexOf(D.school) >= 0) steer(D.school.x, D.school.y, 3, 520, dt); else D.ct = 9;
      if (D.ct > 1.4) { D.mode = 'coast'; D.lastTouch = now; }
    } else if (D.mode === 'dodge') {                         // out of the way, then turn and spit fire at the boat
      D.dt += dt;
      if (D.dt < 0.55) steer(D.ex, D.ey, 6, 1700, dt);
      else {
        steer(B.x, B.y, 1.2, 170, dt);
        if (!D.spat && faceBoat() < 0.5) { D.spat = true; dragon.breath = rnd(0.5, 1.3); }
        if (D.dt > 1.8) { D.mode = 'coast'; D.lastTouch = now; }
      }
    } else if (D.mode === 'morph') {
      D.morph.u = Math.min(1, D.morph.u + dt / 1.1);
      var P2 = hangPose(dragon.t), e = ease(D.morph.u);
      for (var j = 0; j < N; j++) {
        dragon.p[j].x = D.morph.from[j].x + (P2[j].x - D.morph.from[j].x) * e;
        dragon.p[j].y = D.morph.from[j].y + (P2[j].y - D.morph.from[j].y) * e;
      }
      D.vx = D.vy = 0;
      if (D.morph.u >= 1) { D.mode = 'sleep'; D.morph = null; }
    }
    dragon.sleep = 0;
    dragon.draw(dt, 0.75);
  }

  // ---------- boat ----------
  var hullImg = new Image(), flagImg = new Image(), boatReady = 0, ghost = document.createElement('canvas'), gc = ghost.getContext('2d');
  var hullT = document.createElement('canvas'), flagT = document.createElement('canvas');
  function tint(img, cnv, rgba) {                            // pale, misty version of the logo's black boat
    cnv.width = img.width; cnv.height = img.height; var x = cnv.getContext('2d');
    x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = rgba; x.fillRect(0, 0, img.width, img.height);
    boatReady++;
  }
  hullImg.onload = function () { tint(hullImg, hullT, 'rgba(182,208,216,.93)'); };
  flagImg.onload = function () { tint(flagImg, flagT, 'rgba(200,228,234,.3)'); };
  hullImg.src = BOAT.hull; flagImg.src = BOAT.flag;
  var B = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0, ptr: null, gx: 0, gy: 0, lastTouch: -1e9, wind: 40, fl: 1, fph: 0, face: 1, sail: 1, hidden: false };
  function boatScale() { return 0.5 * scale() * (B.zf || 1); }
  function boatHome() { var k = boatScale(); return { x: innerWidth * 0.08 + BOAT.hw * k * 0.5, y: innerHeight - BOAT.hh * k * 0.62 }; }
  function onBoat(x, y) {
    if (B.hidden) return false;
    var k = boatScale(), dx = (x - B.x) / (BOAT.hw * k * 0.55), dy = (y - B.y) / (BOAT.hh * k * 0.6);
    return dx * dx + dy * dy < 1;
  }
  function updateBoat(dt, now) {
    B.sail += ((D.mode === 'sail' ? 2.3 : 1) - B.sail) * Math.min(1, dt * 3);
    if (B.hidden) return;
    if (B.locked) { B.vx = B.vy = 0; B.rot += (0 - B.rot) * Math.min(1, dt * 3); return; }
    var k = boatScale(), s = scale(), home = boatHome();
    if (B.ptr != null && ptrs[B.ptr]) {                      // dragged
      var p = ptrs[B.ptr], tx = p.x + B.gx, ty = p.y + B.gy, f = Math.min(1, dt * 12);
      var nx = B.x + (tx - B.x) * f, ny = B.y + (ty - B.y) * f;
      B.vx += ((nx - B.x) / dt - B.vx) * Math.min(1, dt * 10); B.vy += ((ny - B.y) / dt - B.vy) * Math.min(1, dt * 10);
      B.x = nx; B.y = ny;
    } else {
      var fr = Math.exp(-0.55 * dt); B.vx *= fr; B.vy *= fr;
      if (B.enter) {                                         // sailing in from the left
        var hm = boatHome(); B.vx += (hm.x - B.x) * 2.2 * dt; B.vy += (hm.y - B.y) * 2.2 * dt; var fe = Math.exp(-2.2 * dt); B.vx *= fe; B.vy *= fe;
        if (Math.abs(hm.x - B.x) < 6) B.enter = false;
      } else if (D.mode === 'drum' || (D.act === 'drum' && D.mode === 'maskin')) {   // the drummer takes the stage: centre, lower part
        B.vx += (innerWidth / 2 - B.x) * 1.2 * dt; B.vy += (innerHeight * 0.66 - B.y) * 1.2 * dt;
        var fr3 = Math.exp(-1.5 * dt); B.vx *= fr3; B.vy *= fr3;
      } else if (now - B.lastTouch > 15000) {                // drifts home, slowly
        B.vx += (home.x - B.x) * 0.25 * dt; B.vy += (home.y - B.y) * 0.25 * dt;
        var fr2 = Math.exp(-0.8 * dt); B.vx *= fr2; B.vy *= fr2;
      }
      B.x += B.vx * dt; B.y += B.vy * dt;
    }
    var hw = BOAT.hw * k * 0.45, hh = BOAT.hh * k * 0.4;   // stays on screen
    if (B.enter && B.x < hw) hw = -1e9;
    // edges: up to 3 lively bounces after a throw, then soft ones; a bounce also rocks the boat
    var bounce = function (v) { var e = (B.bounces || 0) < 3 ? 0.85 : 0.3; if (Math.abs(v) > 80) { if (!B.bounces && B.thrown && Math.abs(v) > 350) dropMask(B.vx, B.vy); B.bounces = (B.bounces || 0) + 1; B.vr += clamp(v * 0.0012, -1.2, 1.2) * (Math.random() < 0.5 ? -1 : 1); } return v * e; };
    if (B.x < hw) { B.x = hw; B.vx = bounce(Math.abs(B.vx)); } if (B.x > innerWidth - hw) { B.x = innerWidth - hw; B.vx = -bounce(Math.abs(B.vx)); }
    if (B.y < hh) { B.y = hh; B.vy = bounce(Math.abs(B.vy)); } if (B.y > innerHeight - hh * 0.6) { B.y = innerHeight - hh * 0.6; B.vy = -bounce(Math.abs(B.vy)); }
    // waves from the dragon: its body pushes the boat away and rocks it; its speed is also wind for the flag
    var dsp = D.mode === 'sleep' ? 0 : Math.hypot(D.vx, D.vy), R = 190 * s, windX = 0;
    if (dragon && dragon.F && dsp > 20) {
      for (var i = 0; i < N; i += 3) {
        var q = dragon.F[i], dx = B.x - q.x, dy = B.y - q.y, d = Math.hypot(dx, dy) || 1;
        if (d < R) {
          var g = (1 - d / R) * (1 - d / R) * Math.min(dsp, 900) * 2.2;
          if (B.ptr == null && D.mode !== 'fly') { B.vx += dx / d * g * dt; B.vy += dy / d * g * dt; }   // a dragon flown by a finger doesn't push the boat away (so it can climb in)
          B.vr += (dx > 0 ? 1 : -1) * g * 0.006 * dt; windX += D.vx * (1 - d / R) * 0.35;
        }
      }
    }
    // fire breath hitting the boat pushes it along the flame and shakes it
    if (dragon && dragon.F && dragon.breath > 0) {
      var m = dragon.mouth(), hf = dragon.F[0], bx = B.x - m.x, by = B.y - m.y, bd = Math.hypot(bx, by) || 1;
      if (bd < 340 * s && (bx * hf.fx + by * hf.fy) / bd > 0.8) {
        var g2 = (1 - bd / (340 * s)) * 1600;
        if (B.ptr == null && D.mode !== 'fly') { B.vx += hf.fx * g2 * dt; B.vy += hf.fy * g2 * dt; }
        B.vr += (Math.random() - 0.5) * g2 * 0.01 * dt * 60 * dt; windX += hf.fx * g2 * 0.15;
      }
    }
    // rocking: leans with the motion, swells, plus the pushes above
    var rotT = clamp(B.vx * 0.0007, -0.35, 0.35) + Math.sin(now / 1000 * 1.25) * 0.05;
    B.vr += ((rotT - B.rot) * 14 - B.vr * 2.6) * dt; B.rot += B.vr * dt;
    // the flag: wind = breeze + relative wind of the boat + the dragon passing
    var wt = 35 + Math.sin(now / 2300) * 20 - B.vx * 0.9 + windX;
    B.wind += (wt - B.wind) * Math.min(1, dt * 3);
    B.fl += (clamp(B.wind / 60, -1, 1) - B.fl) * Math.min(1, dt * 4);
    if (Math.abs(B.fl) < 0.25) B.fl = B.fl < 0 ? -0.25 : 0.25;
    B.fph += dt * (4 + Math.min(Math.abs(B.wind), 400) / 35);
    // the boat's wake in the water
    var bs = Math.hypot(B.vx, B.vy);
    if (bs > 40 && Math.random() < dt * 30) {
      var bx = B.x - B.vx / bs * BOAT.hw * k * 0.35, by = B.y + BOAT.hh * k * 0.15;
      put(bx, by, 10 * s, [0.05, 0.08, 0.1, 0.9], -B.vx * 0.4 + rnd(-60, 60), -B.vy * 0.4 + rnd(-60, 60));
    }
  }
  // fog: a few slow wisps, thicker near the bottom; the boat fades and blurs where the fog is thick
  var fog = [];
  function fogInit() {
    fog = [];
    for (var j = 0; j < 2; j++) fog.push({ x: Math.random() * innerWidth, y: skyHome().y + rnd(-1, 1) * skyBase(), r: rnd(150, 230), vx: rnd(8, 16) * (j ? 1 : -1), a: rnd(0.1, 0.16), ph: Math.random() * 6 });
    for (var i = 0; i < 6; i++) fog.push({ x: Math.random() * innerWidth, y: innerHeight * rnd(0.45, 1.05), r: rnd(140, 280), vx: rnd(6, 18) * (i % 2 ? 1 : -1), a: rnd(0.07, 0.15), ph: Math.random() * 6 });
  }
  function fogAt(x, y, t) {
    var d = 0;
    fog.forEach(function (f) { var r = f.r * scale(), e = Math.max(0, 1 - Math.hypot(x - f.x, y - f.y) / r); d += e * f.a * (0.7 + 0.3 * Math.sin(t * 0.4 + f.ph)); });
    return d * 6;                                            // ~0..1
  }
  var canBlur = (function () { try { var x = document.createElement('canvas').getContext('2d'); x.filter = 'blur(2px)'; return x.filter === 'blur(2px)'; } catch (e) { return false; } })();
  function paintBoat(c, now) {
    if (TS && tsT(now) > TT.wave - 0.4 && !B.front) return;   // on the logo the boat is drawn in front of the wave (paintLogo)
    if (boatReady < 2 || B.hidden) return;
    var k = boatScale(), W = BOAT.hw, H = BOAT.hh, pad = 30 + (B.sail - 1) * 90, face = B.face || 1;
    ghost.width = W + pad * 2; ghost.height = H + pad * 2;
    gc.clearRect(0, 0, ghost.width, ghost.height);
    gc.drawImage(hullT, pad, pad);
    // flag in thin strips, each lifted by a travelling wave; mirrored around the mast when the wind turns
    var hx = pad + BOAT.fx, hy = pad + BOAT.fy, fw = BOAT.fw, fh = BOAT.fh, amp = 4 + Math.min(Math.abs(B.wind), 300) / 45;
    gc.save(); gc.translate(hx, hy); gc.scale(B.fl * face * B.sail, B.sail);   // with the dragon aboard the flag becomes a big sail
    for (var x = 0; x < fw; x += 2) {
      var u = x / fw, dy = Math.sin(B.fph - u * 5.5) * amp * u / B.sail;
      gc.drawImage(flagT, x, 0, 2, fh, x, dy, 2.6, fh);
    }
    gc.restore();
    var L = lightAt(B.x, B.y);
    if (L) {                                                 // light from the moon / sun side, shade on the other
      var cr = Math.cos(-B.rot), sr = Math.sin(-B.rot), lx = (L.x * cr - L.y * sr) * face, ly = L.x * sr + L.y * cr;
      var gx = pad + W / 2, gy = pad + H / 2, gr = W * 0.55, gg = gc.createLinearGradient(gx - lx * gr, gy - ly * gr, gx + lx * gr, gy + ly * gr);
      gg.addColorStop(0, 'rgba(8,18,34,' + (0.5 * L.k).toFixed(3) + ')'); gg.addColorStop(0.5, 'rgba(0,0,0,0)');
      gg.addColorStop(1, 'rgba(' + L.col.join(',') + ',' + (0.55 * L.k).toFixed(3) + ')');
      gc.globalCompositeOperation = 'source-atop'; gc.fillStyle = gg; gc.fillRect(0, 0, ghost.width, ghost.height); gc.globalCompositeOperation = 'source-over';
    }
    var t = now / 1000, dens = clamp(fogAt(B.x, B.y, t), 0, 1), bob = Math.sin(t * 1.6) * 4 * scale();
    var alpha = clamp(0.78 - dens * 0.55 + Math.sin(t * 0.7) * 0.06, 0.18, 0.85), blur = 0.4 + dens * 5;
    if (B.locked) { alpha = Math.max(alpha, 0.85); blur = Math.min(blur, 1.2); }     // on the logo: clearly white
    alpha *= (B.ga == null ? 1 : B.ga); if (alpha <= 0.01) return;
    c.save(); c.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (L && canBlur) {                                      // shadow on the water, away from the light
      var so = 16 * scale() * L.k;
      c.save(); c.translate(B.x - L.x * so, B.y + bob - L.y * so + 6); c.rotate(B.rot); c.scale(k * face, k * 0.9); c.translate(-W / 2 - pad, -H / 2 - pad);
      c.filter = 'blur(7px) brightness(0)'; c.globalAlpha = 0.35 * L.k * alpha; c.drawImage(ghost, 0, 0); c.restore();
    }
    c.translate(B.x, B.y + bob); c.rotate(B.rot); c.scale(k * face, k); c.translate(-W / 2 - pad, -H / 2 - pad);
    if (canBlur) { c.filter = 'blur(' + (6 + dens * 6).toFixed(1) + 'px)'; c.globalAlpha = 0.35 * alpha; c.drawImage(ghost, 0, 0); }   // halo
    else { c.globalAlpha = 0.18 * alpha; c.drawImage(ghost, -3, -2); c.drawImage(ghost, 3, 2); }
    if (canBlur) c.filter = 'blur(' + blur.toFixed(1) + 'px)';
    c.globalAlpha = alpha; c.drawImage(ghost, 0, 0);
    c.restore();
  }
  function paintFog(c, dt) {
    c.save(); c.setTransform(DPR, 0, 0, DPR, 0, 0);
    var s = scale(), t = performance.now() / 1000;
    fog.forEach(function (f) {
      f.x += f.vx * dt; var r = f.r * s;
      if (f.x > innerWidth + r) f.x = -r; if (f.x < -r) f.x = innerWidth + r;
      var a = f.a * (0.7 + 0.3 * Math.sin(t * 0.4 + f.ph)), g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
      var fc = Math.round(170 + 70 * SKY.day) + ',' + Math.round(200 + 45 * SKY.day) + ',' + Math.round(214 + 36 * SKY.day);
      g.addColorStop(0, 'rgba(' + fc + ',' + a.toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + fc + ',0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(f.x, f.y, r * 1.6, r, 0, 0, 6.3); c.fill();
    });
    c.restore();
  }

  // ---------- schools of yellow fish ----------
  // Now and then (random time, random direction) a school crosses the water. A dragon or boat moving towards it scares it:
  // it turns away fast and flees off the screen. Fish passing the boat bump and rock it; passing the dragon: a free dragon
  // chases them for a moment, a sleeping one stirs and opens an eye.
  // colours: [side, belly, back]
  var FISHCOL = [['#ffd21f', '#fff4a8', '#a87a00'], ['#ff8a1f', '#ffd9b0', '#9a400a'], ['#ff5d6c', '#ffc9cf', '#8f1b2b'],
                 ['#26d4f0', '#d0f8ff', '#0a6378'], ['#57e06a', '#dcffd8', '#1a6e27'], ['#a874ff', '#e9dcff', '#432483'],
                 ['#d6dee6', '#ffffff', '#55636f'], ['#3b8cff', '#d4e6ff', '#123a85']];
  var schools = [], nextSchool = performance.now() + rnd(4000, 9000);
  function spawnSchool(now, nn) {
    var s = scale(), W = innerWidth, H = innerHeight, side = Math.floor(Math.random() * 4), m = 60 * s, x, y;
    if (side === 0) { x = -m; y = rnd(0.1, 0.9) * H; } else if (side === 1) { x = W + m; y = rnd(0.1, 0.9) * H; }
    else if (side === 2) { x = rnd(0.1, 0.9) * W; y = -m; } else { x = rnd(0.1, 0.9) * W; y = H + m; }
    var tx = rnd(0.25, 0.75) * W, ty = rnd(0.25, 0.75) * H, a = Math.atan2(ty - y, tx - x);
    var n = nn || Math.round(4 + Math.pow(Math.random(), 1.6) * 36), size = rnd(0.6, 1.8), sp = rnd(55, 110) * s * (0.8 + size * 0.2);
    var sc = { x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, scared: false, t0: now, fish: [], ptr: null,
               col: FISHCOL[Math.floor(Math.random() * FISHCOL.length)], fat: rnd(2.4, 3.6) };
    var R = 40 * s * Math.sqrt(n / 14) * (0.7 + size * 0.3);
    for (var i = 0; i < n; i++) {
      var r = Math.sqrt(Math.random()), an = Math.random() * 6.28;
      sc.fish.push({ ox: Math.cos(an) * r * R * 1.2, oy: Math.sin(an) * r * R * 0.6, x: x, y: y, vx: sc.vx, vy: sc.vy, a: a,
                     sz: size * rnd(0.75, 1.3), ph: Math.random() * 6.28, wf: rnd(1.5, 3) });
    }
    schools.push(sc);
  }
  function scare(sc, ax, ay) {                               // flee: away from the threat, fast
    var d = Math.hypot(ax, ay) || 1, a = Math.atan2(ay / d, ax / d) + rnd(-0.4, 0.4), sp = 290 * scale();
    sc.scared = true; sc.tvx = Math.cos(a) * sp; sc.tvy = Math.sin(a) * sp;
  }
  function updateFish(dt, now) {
    var s = scale(), W = innerWidth, H = innerHeight;
    if (now > nextSchool) { if (schools.length < 2) spawnSchool(now); nextSchool = now + rnd(8000, 20000); }
    var threats = [{ x: B.x, y: B.y, vx: B.vx, vy: B.vy }];
    if (D.mode !== 'sleep' && dragon.F) threats.push({ x: dragon.p[0].x, y: dragon.p[0].y, vx: D.vx, vy: D.vy });
    var nTot = 0, gi = 0; schools.forEach(function (sc) { nTot += sc.fish.length; });
    schools = schools.filter(function (sc) {
      if (CHOREO) { sc.vx = (B.x - sc.x) * 0.8; sc.vy = (B.y - sc.y) * 0.8; sc.scared = false; sc.t0 = now; }
      if (sc.ptr == null && !CHOREO) threats.forEach(function (T) {      // a threat heading for the school scares it
        var rx = sc.x - T.x, ry = sc.y - T.y, d = Math.hypot(rx, ry) || 1, toward = (T.vx * rx + T.vy * ry) / d;
        if ((d < 240 * s && toward > 70 * s) || (d < 80 * s && Math.hypot(T.vx, T.vy) > 30)) scare(sc, rx, ry);
      });
      var held = sc.ptr != null && ptrs[sc.ptr];
      if (held) {                                            // follows the finger
        var hp = ptrs[sc.ptr], wx = (hp.x - sc.x) * 2.6, wy = (hp.y - sc.y) * 2.6, wm = Math.hypot(wx, wy), cap = 420 * s;
        if (wm > cap) { wx *= cap / wm; wy *= cap / wm; }
        var kh = Math.min(1, dt * 5); sc.vx += (wx - sc.vx) * kh; sc.vy += (wy - sc.vy) * kh; sc.scared = false; sc.t0 = now;
      } else if (sc.scared) { var k = Math.min(1, dt * 4); sc.vx += (sc.tvx - sc.vx) * k; sc.vy += (sc.tvy - sc.vy) * k; }
      else { var w = Math.sin(now / 3000 + sc.t0) * 0.12 * dt, c = Math.cos(w), sn = Math.sin(w), vx = sc.vx; sc.vx = vx * c - sc.vy * sn; sc.vy = vx * sn + sc.vy * c; }
      sc.x += sc.vx * dt; sc.y += sc.vy * dt;
      var ha = Math.atan2(sc.vy, sc.vx), ca = Math.cos(ha), sa = Math.sin(ha), spread = sc.scared ? 1.5 : 1, kf = sc.scared ? 7 : 3.2, inside = false;
      var hitBoat = 0, hitDragon = false, bk = boatScale();
      sc.fish.forEach(function (f) {
        var tx = sc.x + (f.ox * ca - f.oy * sa) * spread + Math.sin(now / 400 * f.wf + f.ph) * 5 * s;
        var ty = sc.y + (f.ox * sa + f.oy * ca) * spread + Math.cos(now / 470 * f.wf + f.ph) * 5 * s;
        if (CHOREO) {                                        // dancing to the drum (unless just disturbed)
          var fp = formation(nTot, gi++, CHOREO.t, B.x, B.y);
          if (f.away > 0) { f.away -= dt; tx = f.x + f.vx * 0.25; ty = f.y + f.vy * 0.25; kf = 1; } else { tx = fp.x; ty = fp.y; kf = 6; }
        }
        f.pulse = Math.max(0, (f.pulse || 0) - dt * 3);
        f.vx += ((tx - f.x) * kf + sc.vx - f.vx) * Math.min(1, dt * 5); f.vy += ((ty - f.y) * kf + sc.vy - f.vy) * Math.min(1, dt * 5);
        if (f.kx) { f.vx += f.kx; f.vy += f.ky; f.kx = f.ky = 0; }
        f.x += f.vx * dt; f.y += f.vy * dt;
        var fa = Math.atan2(f.vy, f.vx); f.a += wrap(fa - f.a) * Math.min(1, dt * 10);
        if (f.x > -40 && f.x < W + 40 && f.y > -40 && f.y < H + 40) inside = true;
        var bx = (f.x - B.x) / (BOAT.hw * bk * 0.55), by = (f.y - B.y) / (BOAT.hh * bk * 0.6);
        if (bx * bx + by * by < 1) hitBoat++;
        if (!hitDragon && dragon.F) for (var i = 0; i < N; i += 3) { var q = dragon.F[i]; if (Math.abs(q.x - f.x) < q.hw + 10 * s && Math.abs(q.y - f.y) < q.hw + 10 * s) { hitDragon = true; break; } }
      });
      if (hitBoat) {                                         // fish bumping under the boat
        B.vr += rnd(-1, 1) * Math.min(hitBoat, 8) * 1.6 * dt;
        if (B.ptr == null) { B.vx += sc.vx * 0.05 * hitBoat * dt; B.vy += sc.vy * 0.05 * hitBoat * dt; }
        B.wind += rnd(-1, 1) * hitBoat * 4;
      }
      if (hitDragon) {
        if (D.mode === 'sleep') D.stir = 1.4;                // sleeping: stirs, opens an eye
        else if (D.ptr == null && (D.mode === 'coast' || D.mode === 'hover') && now > (D.cool || 0)) { if (looped('chase', now)) startAway(now); else { D.mode = 'chase'; D.ct = 0; D.school = sc; } }
      }
      if (Math.random() < dt * 8) { var f0 = sc.fish[Math.floor(Math.random() * sc.fish.length)]; put(f0.x, f0.y, 6 * s, [0, 0, 0, 0.05], f0.vx * 0.8, f0.vy * 0.8); }
      return inside || now - sc.t0 < 3000;
    });
  }
  var scaleTile = (function () {                            // a small tile of overlapping scales
    var t = document.createElement('canvas'), x = t.getContext('2d'); t.width = 6; t.height = 4;
    x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 0.5;
    [[0, 0], [6, 0], [3, 2], [0, 4], [6, 4]].forEach(function (p) { x.beginPath(); x.arc(p[0], p[1], 2.2, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke(); });
    return t;
  })(), scalePat = null;
  function fishPath(c, fat, w) {                             // local units: nose at +8, tail at -12
    c.beginPath(); c.ellipse(0, 0, 7.5, fat, 0, 0, 6.3);
    c.moveTo(-6, 0); c.lineTo(-11.5, -3.2 + w * 2); c.quadraticCurveTo(-10, w, -11.5, 3.2 + w * 2); c.closePath();
  }
  function paintFish(c, now) {
    if (!schools.length) return;
    var s = scale(), L = lightAt(innerWidth / 2, innerHeight / 2);
    if (!scalePat) scalePat = c.createPattern(scaleTile, 'repeat');
    c.save();
    c.setTransform(DPR, 0, 0, DPR, 0, 0);                    // soft shadows first, away from the light
    c.fillStyle = 'rgba(0,10,25,' + (0.12 + 0.12 * SKY.day).toFixed(3) + ')'; c.beginPath();
    schools.forEach(function (sc) {
      sc.fish.forEach(function (f) {
        var z = f.sz * s * 1.1 * (sc.zf || 1), ox = L ? -L.x * 7 * z : 0, oy = (L ? -L.y * 7 * z : 0) + 4 * z;
        c.moveTo(f.x + ox + 7 * z, f.y + oy); c.ellipse(f.x + ox, f.y + oy, 7 * z, sc.fat * 0.8 * z, f.a, 0, 6.3);
      });
    });
    c.fill();
    schools.forEach(function (sc) {
      var col = sc.col, g = null;
      sc.fish.forEach(function (f) {
        var z = f.sz * s * 1.1 * (sc.zf || 1) * (1 + 0.35 * (f.pulse || 0)), ca = Math.cos(f.a), sa = Math.sin(f.a), flip = ca < 0 ? -1 : 1;   // belly always down
        var w = Math.sin(now / 90 * f.wf + f.ph) * 0.6;
        c.setTransform(DPR * z * ca, DPR * z * sa, -DPR * z * sa * flip, DPR * z * ca * flip, DPR * f.x, DPR * f.y);
        if (!g) { g = c.createLinearGradient(0, -sc.fat, 0, sc.fat); g.addColorStop(0, col[2]); g.addColorStop(0.45, col[0]); g.addColorStop(1, col[1]); }
        // dorsal and belly fins, darker
        c.fillStyle = col[2]; c.beginPath(); c.moveTo(2, -sc.fat * 0.8); c.quadraticCurveTo(-1, -sc.fat - 3, -4, -sc.fat * 0.6); c.fill();
        c.beginPath(); c.moveTo(0, sc.fat * 0.8); c.lineTo(-3, sc.fat + 1.6); c.lineTo(-3.5, sc.fat * 0.6); c.fill();
        fishPath(c, sc.fat, w); c.fillStyle = g; c.fill();
        c.globalAlpha = 0.45; c.fillStyle = scalePat; c.fill(); c.globalAlpha = 1;          // scales
        if (L) {                                             // light: a sheen on the side facing the moon / sun, shade on the other
          var lx = L.x * ca + L.y * sa, ly = (-L.x * sa + L.y * ca) * flip;
          var hl = c.createRadialGradient(lx * 3.5, ly * 1.8, 0, lx * 3.5, ly * 1.8, 6.5);
          hl.addColorStop(0, 'rgba(' + L.col.join(',') + ',' + (0.75 * L.k).toFixed(3) + ')'); hl.addColorStop(1, 'rgba(' + L.col.join(',') + ',0)');
          c.fillStyle = hl; c.fill();
          var sh = c.createRadialGradient(-lx * 4, -ly * 2.2, 0, -lx * 4, -ly * 2.2, 8);
          sh.addColorStop(0, 'rgba(0,8,20,' + (0.45 * L.k).toFixed(3) + ')'); sh.addColorStop(1, 'rgba(0,8,20,0)');
          c.fillStyle = sh; c.fill();
        }
        c.fillStyle = '#10161c'; c.beginPath(); c.arc(4.6, -0.7, 0.85, 0, 6.3); c.fill();     // eye with a glint
        c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(4.85, -0.95, 0.3, 0, 6.3); c.fill();
      });
    });
    c.restore();
  }
  function onFish(x, y) {
    for (var i = 0; i < schools.length; i++) {
      var sc = schools[i], R = 48 * scale() * (sc.zf || 1); if (sc.ptr != null) continue;   // big target: fish are small and quick
      if (Math.hypot(sc.x - x, sc.y - y) < 110 * scale() * (sc.zf || 1)) return sc;
      for (var j = 0; j < sc.fish.length; j++) { var f = sc.fish[j]; if (Math.abs(f.x - x) < R && Math.abs(f.y - y) < R) return sc; }
    }
    return null;
  }
  // a swirl nudges whatever it passes: dragon, boat, moon / sun, fish (dx, dy: the stroke's movement in px)
  function swirlPush(x, y, dx, dy) {
    var s = scale(), R = 120 * s;
    function fall(px, py) { var d = Math.hypot(px - x, py - y); return d < R ? 1 - d / R : 0; }
    var fb = fall(B.x, B.y);
    if (fb && B.ptr == null) { B.vx += dx * 3 * fb; B.vy += dy * 3 * fb; B.vr += (dx > 0 ? 1 : -1) * Math.min(Math.hypot(dx, dy), 30) * 0.02 * fb; B.wind += dx * 2 * fb; }
    if (dragon.F && D.ptr == null) {
      var fd = 0; for (var i = 0; i < N; i += 4) fd = Math.max(fd, fall(dragon.F[i].x, dragon.F[i].y));
      if (fd) {
        if (D.mode === 'sleep') D.stir = Math.max(D.stir || 0, 0.5 * fd);
        else if (D.mode === 'coast' || D.mode === 'hover') {
          D.hd += wrap(Math.atan2(dy, dx) - D.hd) * 0.04 * fd; D.sp += Math.hypot(dx, dy) * 1.5 * fd;
          if (D.hc) { D.hc.x += dx * 0.3 * fd; D.hc.y += dy * 0.3 * fd; }
        }
      }
    }
    if (D.mode === 'rope' && FR) { var fr2 = fall(FR.hx, FR.hy + 60 * s); if (fr2) ROPE.push += dx * 0.6 * fr2; }
    KIDS.forEach(function (k) {
      if (k.mode === 'leave' || k.ptr != null) return;
      var fk = fall(k.d.p[0].x, k.d.p[0].y); if (!fk) return;
      if (k.mode === 'hang') k.stir = Math.max(k.stir, 0.6 * fk); else if (fk > 0.3) kidLeave(k, dx, dy);
    });
    var fs = fall(SKY.x, SKY.y) || (Math.hypot(SKY.x - x, SKY.y - y) < SKY.r + R ? 0.5 : 0);
    if (fs && SKY.mode === 'rest' && !SKY.ptrs.length) { SKY.x += dx * 0.08 * fs; SKY.y += dy * 0.08 * fs; }
    schools.forEach(function (sc) {
      sc.fish.forEach(function (f) { var ff = fall(f.x, f.y); if (ff) { f.kx = (f.kx || 0) + dx * 6 * ff; f.ky = (f.ky || 0) + dy * 6 * ff; } });
      var fc = fall(sc.x, sc.y); if (fc && sc.ptr == null) { sc.vx += dx * 0.8 * fc; sc.vy += dy * 0.8 * fc; }
    });
  }

  // ---------- the masks: Capità Mussolgat, Rata Punk, Comandant Fregui Miau ----------
  // A thrown boat that hits an edge loses a mask (a different one each time): it spins out, floats and slows down.
  // Touch it: it follows the finger. If it touches the dragon, the dragon puts it on and does that character's act:
  //   Mussolgat → faces you and dances · Rata Punk → climbs into the boat and plays the marching drum while the fish dance
  //   Fregui Miau → rides the logo's unicycle on a rope from the mast to the moon (tilt the phone or tap left/right to help).
  // Then it shakes the mask off (or falls off the rope) and burns it with its fire.
  var MASKS = __MASKS__, UNI = __UNI__, lastMask = '';
  Object.keys(MASKS).forEach(function (k) { MASKS[k].im = new Image(); MASKS[k].im.src = MASKS[k].img; });
  UNI.im = new Image(); UNI.im.src = UNI.img;
  var M = null, LOOSE = [], ACTS = { maskin: 1, toboat: 1, dance: 1, drum: 1, rope: 1, shake: 1, burn: 1 };
  function busyDragon() { return !!ACTS[D.mode]; }
  function maskW(type) { return (type.indexOf('rata') === 0 ? 46 * MASKS[type].w / 150 : 78) * scale(); }
  var lastDrop = [];
  function dropMask(vx, vy) {                                // random: not every time, sometimes 2 or 3 at once, all different;
    if (busyDragon() || Math.random() > 0.65) return;        // a single mask is never the same as the last drop
    var r = Math.random(), n = r < 0.1 ? 3 : r < 0.3 ? 2 : 1;
    var used = LOOSE.map(function (m) { return m.type; }).concat(M ? [M.type] : []);
    var pool = ['mussol', 'rata', 'fregui'].filter(function (t) { return used.indexOf(t) < 0; });
    if (n === 1) { var fresh = pool.filter(function (t) { return lastDrop.indexOf(t) < 0; }); if (fresh.length) pool = fresh; }
    var picked = [];
    while (picked.length < n && pool.length) picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    if (!picked.length) return;
    lastDrop = picked;
    picked.forEach(function (type) {
      LOOSE.push({ type: type, x: B.x + rnd(-20, 20), y: B.y - BOAT.hh * boatScale() * 0.3, vx: vx * 0.6 + rnd(-160, 160), vy: vy * 0.6 - rnd(150, 320),
                   rot: 0, vr: rnd(6, 11) * (Math.random() < 0.5 ? -1 : 1), yaw: 0, vy2: rnd(5, 9), ptr: null, burn: 0 });
    });
  }
  function onMask(x, y) {
    for (var i = LOOSE.length - 1; i >= 0; i--) { var m = LOOSE[i]; if (m.ptr == null && Math.hypot(x - m.x, y - m.y) < maskW(m.type) * 0.65) return m; }
    return null;
  }
  function maskPhysics(m, dt, now) {
    var w = maskW(m.type);
    if (m.ptr != null && ptrs[m.ptr]) {                      // follows the finger
      var p = ptrs[m.ptr], f = Math.min(1, dt * 10), nx = m.x + (p.x - m.x) * f, ny = m.y + (p.y - m.y) * f;
      m.vx = (nx - m.x) / dt; m.vy = (ny - m.y) / dt; m.x = nx; m.y = ny;
      m.vr += (-m.rot * 6 - m.vr * 3) * dt;
    } else {                                                 // floats: drag on movement and spin, then a gentle bob
      var fr = Math.exp(-0.9 * dt); m.vx *= fr; m.vy *= fr; m.vr *= Math.exp(-0.7 * dt); m.vy2 *= Math.exp(-0.6 * dt);
      m.x += m.vx * dt; m.y += m.vy * dt;
      if (Math.abs(m.vr) < 0.6) m.vr += (Math.sin(now / 900) * 0.25 - m.rot) * dt;
      var e = w * 0.5;
      if (m.x < e) { m.x = e; m.vx = Math.abs(m.vx) * 0.5; } if (m.x > innerWidth - e) { m.x = innerWidth - e; m.vx = -Math.abs(m.vx) * 0.5; }
      if (m.y < e) { m.y = e; m.vy = Math.abs(m.vy) * 0.5; } if (m.y > innerHeight - e) { m.y = innerHeight - e; m.vy = -Math.abs(m.vy) * 0.5; }
    }
    m.rot += m.vr * dt;
    // the masks are flat: the spin dies out fast and they always settle facing you, never edge-on
    if (m.ptr != null) m.vy2 = 0; else m.vy2 *= Math.exp(-1.4 * dt);
    if (Math.abs(m.vy2) > 2.5) m.yaw += m.vy2 * dt;
    else { m.vy2 = 0; var face = Math.round(m.yaw / TAU2) * TAU2; m.yaw += (face - m.yaw) * Math.min(1, dt * 4); }
  }
  function updateMask(dt, now) {
    var s = scale();
    LOOSE.forEach(function (m) { maskPhysics(m, dt, now); });
    if (M && !M.worn) {
      maskPhysics(M, dt, now);
      if (M.burn) {                                          // burning: chars, shrinks, sparks
        var w = maskW(M.type);
        M.burn = Math.min(1, M.burn + dt / 1.7);
        if (Math.random() < dt * 22) put(M.x + rnd(-w, w) * 0.4 * (1 - M.burn), M.y + rnd(-w, w) * 0.3, 6 * s, fire(rnd(10, 50), 0.55), rnd(-80, 80), rnd(-260, -80));
        if (M.burn >= 1) {
          for (var i = 0; i < 8; i++) put(M.x, M.y, 5 * s, fire(rnd(20, 55), 0.5), rnd(-300, 300), rnd(-400, 50));
          M = null; D.mode = 'coast'; D.lastTouch = now; D.cool = now + 3000; D.act = null;
        }
      }
    }
    if (dragon.F && !busyDragon() && D.mode !== 'dodge' && D.mode !== 'sail' && !M) {        // a loose mask touches the dragon: it puts it on
      for (var k = 0; k < LOOSE.length; k++) {
        var m = LOOSE[k], wm = maskW(m.type);
        for (var j = 0; j < N; j += 2) {
          var q = dragon.F[j];
          if (Math.hypot(q.x - m.x, q.y - m.y) < q.hw + wm * 0.4) {
            if (m.ptr != null && ptrs[m.ptr]) ptrs[m.ptr].role = 'none';
            if (D.ptr != null && ptrs[D.ptr]) ptrs[D.ptr].role = 'none';
            D.ptr = null; LOOSE.splice(k, 1); M = m; M.ptr = null; maskOn(now); return;
          }
        }
      }
    }
  }
  function maskDraw(c, type, x, y, rot, sx, sy) {
    var mk = MASKS[type]; if (!mk.im.complete) return;
    var w = maskW(type), h = w * mk.h / mk.w;
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(sx, sy); c.drawImage(mk.im, -w / 2, -h / 2, w, h); c.restore();
  }
  function paintMask(c) {
    var list = LOOSE.slice(); if (M && !M.worn) list.push(M);
    list.forEach(function (m) {
      var sx = Math.cos(m.yaw), b = m.burn;
      c.save(); c.setTransform(DPR, 0, 0, DPR, 0, 0); c.globalAlpha = 1 - b * 0.6;
      if (b && canBlur) c.filter = 'sepia(1) brightness(' + (1 - b * 0.85).toFixed(2) + ') saturate(' + (1 + b * 2).toFixed(2) + ')';
      maskDraw(c, m.type, m.x, m.y, m.rot, (Math.abs(sx) < 0.15 ? 0.15 : Math.abs(sx)) * (1 - 0.7 * b), 1 - 0.7 * b);
      c.restore();
    });
  }

  // ---------- poses for the acts ----------
  var FR = null;                                             // frontal pose state: {x, y, t, hx, hy}
  function frontPose(t, shake, amp) {                        // head at the top, body hanging down and swaying (dancing)
    var s = dragon.size, L = dragon.seg() * 0.8, a = amp == null ? 1 : amp;
    var hx = FR.x + Math.sin(t * 3) * 22 * s * a + shake, hy = FR.y - Math.abs(Math.sin(t * 6)) * 12 * s * a, pts = [];
    for (var k = 0; k < N; k++) pts.push({ x: hx + Math.sin(t * 6 - k * 0.35) * k * 0.9 * s * a + shake * (1 - k / N), y: hy + 26 * s + k * L });
    return { hx: hx, hy: hy, pts: pts };
  }
  function rot(px, py, a) { var c = Math.cos(a), s = Math.sin(a); return { x: px * c - py * s, y: px * s + py * c }; }
  function boatPose(t, pulse) {                              // sitting in the boat: upper body above the side, tail out over the stern into the water
    var s = dragon.size, k = boatScale(), L = dragon.seg(), cx = B.x, cy = B.y, pts = [];
    var head = { x: Math.sin(t * 4) * 4 * s, y: -95 * s - pulse * 7 * s }, seat = { x: 0, y: -BOAT.hh * k * 0.05 };
    for (var i = 0; i < N; i++) {
      var p;
      if (i <= 9) { var u = i / 9; p = { x: head.x * (1 - u), y: head.y + (seat.y - head.y) * u }; }
      else if (i <= 16) p = { x: (i - 9) * L * 0.95, y: seat.y + (i - 9) * 1.5 * s };                    // inside the hull, to the stern
      else { var j = i - 16; p = { x: 7 * L * 0.95 + j * L * 0.55, y: seat.y + 10 * s + j * L * 0.8 + Math.sin(t * 3 - j * 0.6) * j * 1.2 * s }; }
      var r = rot(p.x, p.y, B.rot); pts.push({ x: cx + r.x, y: cy + r.y });
    }
    var rh = rot(head.x, head.y, B.rot);
    return { hx: cx + rh.x, hy: cy + rh.y, pts: pts };
  }
  function mastTop() {                                       // top of the boat's mast, in screen px
    var k = boatScale(), r = rot((BOAT.fx - BOAT.hw / 2 + 2) * k, (BOAT.fy - BOAT.hh / 2) * k, B.rot);
    return { x: B.x + r.x, y: B.y + r.y };
  }
  function ropeEnd() {                                       // the moon / sun; if that's too steep above the boat, a hook on the far side
    var s = scale(), A = mastTop(), W = innerWidth;
    if (SKY.x > 0 && SKY.x < W && SKY.y > 0 && SKY.y < innerHeight && SKY.mode !== 'fling') {
      var E = { x: SKY.x, y: SKY.y + SKY.r * 0.8 };
      if (Math.abs(E.y - A.y) < Math.abs(E.x - A.x) * 0.75) return E;
    }
    var fx = A.x < W / 2 ? W - 30 * s : 30 * s;
    return { x: fx, y: Math.max(90 * s, A.y - Math.abs(fx - A.x) * 0.45) };
  }
  var ROPE = null, TILT = null, tiltAsked = false;
  on('deviceorientation', function (e) { if (e.gamma != null) TILT = e.gamma; });
  function askTilt() {                                       // iPhone: tilting needs a yes, asked on a touch during the rope act
    if (tiltAsked || !window.DeviceOrientationEvent || !DeviceOrientationEvent.requestPermission) return;
    tiltAsked = true; DeviceOrientationEvent.requestPermission().catch(function () {});
  }
  var UPR = 0;                                               // the logo's unicycle leans: this turns it upright
  UNI.im.onload = function () { UPR = Math.atan2(0.27 * UNI.w - UNI.wx, -(0.12 * UNI.h - UNI.wy)); };
  function ropeEnds() { var s = scale(); return { A: { x: 26 * s, y: innerHeight - 26 * s }, E: { x: innerWidth - 26 * s, y: 26 * s } }; }
  function ropePose(t) {                                     // on the unicycle on the rope: wheel at the rope point, leaning th
    var s = dragon.size, RE = ropeEnds(), A = RE.A, E = RE.E, u = ROPE.u, th = ROPE.th;
    var sag = 22 * s * Math.sin(Math.PI * u);
    var P = { x: A.x + (E.x - A.x) * u, y: A.y + (E.y - A.y) * u + sag };
    var wr = 30 * s, kU = wr / UNI.wr, seatD = Math.hypot(0.27 * UNI.w - UNI.wx, 0.12 * UNI.h - UNI.wy) * kU;
    var Hb = { x: P.x + Math.sin(th) * wr, y: P.y - Math.cos(th) * wr };
    var S = { x: Hb.x + Math.sin(th) * seatD, y: Hb.y - Math.cos(th) * seatD };
    var head = { x: S.x + Math.sin(th) * 80 * s, y: S.y - Math.cos(th) * 80 * s }, L = dragon.seg(), pts = [];
    for (var i = 0; i < N; i++) {
      if (i <= 9) { var v = i / 9; pts.push({ x: head.x + (S.x - head.x) * v, y: head.y + (S.y - head.y) * v }); }
      else { var j = i - 9; pts.push({ x: S.x + Math.sin(t * 2 - j * 0.4) * j * 1.1 * s - th * j * 4 * s, y: S.y + j * L * 0.85 }); }
    }
    return { hx: head.x, hy: head.y, pts: pts, A: A, E: E, P: P, Hb: Hb, kU: kU };
  }

  // ---------- drum beats, rings, and the fish choreography ----------
  var RINGS = [], CHOREO = null;
  function beat(now, x, y, side) {
    var s = scale();
    RINGS.push({ x: x, y: y, t0: now });
    for (var i = 0; i < 12; i++) { var a = i / 12 * TAU2; put(x + Math.cos(a) * 20 * s, y + Math.sin(a) * 12 * s, 9 * s, [0, 0, 0, 0.35], Math.cos(a) * 700, Math.sin(a) * 420); }
    B.vr += (side > 0 ? 1 : -1) * 0.5; if (B.ptr == null) B.vy -= 30 * s;
    D.hit = D.hit || [0, 0]; D.hit[side > 0 ? 1 : 0] = 1; D.pulse = 1;
    schools.forEach(function (sc) { sc.fish.forEach(function (f) { f.pulse = 1; }); });
  }
  var TAU2 = Math.PI * 2;
  function formation(n, i, t, cx, cy) {                      // where fish i of n should be
    var s = scale(), W = innerWidth, u = i / n, a = u * TAU2, p;
    var form = CHOREO.forms[Math.floor(t / 2.5) % CHOREO.forms.length], bt = t * Math.PI * 2;   // bt: one turn per beat pair
    switch (form) {
      case 0: var ac = a + t * 1.3; p = { x: Math.cos(ac) * 150 * s, y: Math.sin(ac) * 110 * s - 40 * s }; break;   // circle
      case 1: var row = i % 2, col = Math.floor(i / 2) / Math.max(1, Math.ceil(n / 2) - 1);                          // two lines
              p = { x: (col - 0.5) * W * 0.8, y: (row ? 95 : -190) * s + Math.sin(bt + col * 6) * 14 * s }; break;
      case 2: p = { x: (u - 0.5) * W * 0.85, y: -150 * s + Math.sin(u * TAU2 * 1.5 - t * 3) * 70 * s }; break;        // wave
      case 3: var ar = a + t * 0.5, r = 175 * s * Math.abs(Math.cos(3 * ar)) + 30 * s; p = { x: Math.cos(ar) * r, y: Math.sin(ar) * r * 0.85 - 60 * s }; break;   // flower
      case 4: p = { x: 16 * Math.pow(Math.sin(a), 3) * 9 * s, y: -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 9 * s - 120 * s }; break;   // heart
      case 5: var sa = u * TAU2 * 2.5 + t * 1.5, sr = 25 * s + u * 175 * s; p = { x: Math.cos(sa) * sr, y: Math.sin(sa) * sr * 0.8 - 60 * s }; break;   // spiral
      case 6: var la = a + t * 1.2; p = { x: Math.sin(la) * 180 * s, y: Math.sin(la) * Math.cos(la) * 140 * s - 110 * s }; break;   // figure of eight
      case 7: var k5 = Math.floor(u * 10), f5 = u * 10 - k5, r0 = (k5 % 2 ? 70 : 180) * s, r1 = (k5 % 2 ? 180 : 70) * s,   // star
              a0 = k5 / 10 * TAU2 - Math.PI / 2 + t * 0.4, a1 = (k5 + 1) / 10 * TAU2 - Math.PI / 2 + t * 0.4;
              p = { x: Math.cos(a0) * r0 * (1 - f5) + Math.cos(a1) * r1 * f5, y: (Math.sin(a0) * r0 * (1 - f5) + Math.sin(a1) * r1 * f5) - 80 * s }; break;
      case 8: var inner = i % 2 === 0, ra = a * 2 + (inner ? t * 1.8 : -t * 1.2), rr = (inner ? 85 : 175) * s;          // two rings turning opposite ways
              p = { x: Math.cos(ra) * rr, y: Math.sin(ra) * rr * 0.75 - 50 * s }; break;
      default: p = { x: (u - 0.5) * W * 0.8, y: 40 * s - Math.abs(Math.sin(bt / 2 + u * Math.PI * 3)) * 170 * s };      // fountain: jumping arcs
    }
    return { x: clamp(cx + p.x, 14, W - 14), y: clamp(cy + p.y, 14, innerHeight - 14) };
  }
  function pickForms() { var all = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], out = []; while (out.length < 4) out.push(all.splice(Math.floor(Math.random() * all.length), 1)[0]); return out; }
  function disturbFish(x, y, dx, dy, now) {                  // a touch or swipe during the show: nearby fish scatter, then go back
    var s = scale(), hit = false;
    schools.forEach(function (sc) { sc.fish.forEach(function (f) {
      var d = Math.hypot(f.x - x, f.y - y);
      if (d < 70 * s) { hit = true; f.away = rnd(0.9, 1.6); var k = 1 - d / (70 * s);
        f.vx += ((f.x - x) / (d || 1) * 380 + dx * 8) * k; f.vy += ((f.y - y) / (d || 1) * 380 + dy * 8) * k; }
    }); });
    if (hit && D.mode === 'drum' && FR) D.look = { side: x < FR.hx ? 'L' : 'R', until: now + 1300 };   // the rat turns to look
    return hit;
  }
  function paintRings(c, now) {
    if (!RINGS.length) return;
    var s = scale();
    c.save(); c.setTransform(DPR, 0, 0, DPR, 0, 0);
    RINGS = RINGS.filter(function (r) {
      var u = Math.max(0, (now - r.t0) / 1400); if (u >= 1) return false;
      c.strokeStyle = 'rgba(150,225,255,' + (0.55 * (1 - u)).toFixed(3) + ')'; c.lineWidth = 3 * s * (1 - u) + 0.5;
      c.beginPath(); c.ellipse(r.x, r.y, 20 * s + u * 260 * s, (20 * s + u * 260 * s) * 0.55, 0, 0, TAU2); c.stroke();
      return true;
    });
    c.restore();
  }

  // ---------- the dragon's acts ----------
  function maskOn(now) {
    var s = scale(), h = dragon.p[0];
    dragon.sleep = 0; dragon.nextBreath = 1e9; M.worn = true; D.act = { mussol: 'dance', rata: 'drum', fregui: 'rope' }[M.type];
    if (D.mode === 'sleep' || D.mode === 'morph') { D.hd = Math.atan2(dragon.p[0].y - dragon.p[1].y, dragon.p[0].x - dragon.p[1].x); D.sp = 0; }
    if (D.act === 'drum') { D.mode = 'toboat'; D.mt = 0; return; }   // flies to the boat first, mask on
    FR = { x: clamp(h.x, 130 * s, innerWidth - 130 * s), y: clamp(h.y, 110 * s, innerHeight - dragon.seg() * 0.8 * N - 60 * s), t: 0, hx: h.x, hy: h.y, sh: 0 };
    D.mode = 'maskin'; D.mt = 0; D.from = dragon.p.map(function (q) { return { x: q.x, y: q.y }; });
    if (D.act === 'rope') {                                  // jumps on the rope where it's closest, rides towards the far end
      var RE = ropeEnds(), ax = RE.E.x - RE.A.x, ay = RE.E.y - RE.A.y, u0 = clamp(((h.x - RE.A.x) * ax + (h.y - RE.A.y) * ay) / (ax * ax + ay * ay), 0.08, 0.92);
      var to = u0 < 0.5 ? 0.97 : 0.03;
      ROPE = { u: u0, to: to, du: Math.abs(to - u0) / 8, th: 0, om: 0, t: 0, push: 0 };
    }
  }
  function setPts(P) { for (var i = 0; i < N; i++) { dragon.p[i].x = P[i].x; dragon.p[i].y = P[i].y; } }
  function throwOff(now, hx, hy, fell) {                     // the mask flies off; back to the side view, turn and burn it
    var a = fell ? rnd(-2.2, -0.9) : rnd(-2.6, -0.5), s = scale();
    M.worn = false; M.shaken = true; M.x = hx; M.y = hy; M.ptr = null;
    M.vx = Math.cos(a) * 520 * s; M.vy = Math.sin(a) * 520 * s; M.vr = rnd(8, 12) * (Math.random() < 0.5 ? -1 : 1); M.vy2 = 8;
    D.mode = 'burn'; D.hd = fell ? Math.PI / 2 : -Math.PI / 2; D.sp = fell ? 200 * s : 0; D.bt = 0; D.act = null; ROPE = null;
    if (CHOREO) {                                            // the fish swim off again
      schools.forEach(function (sc) { var an = Math.random() * TAU2, sp = 90 * s; sc.vx = Math.cos(an) * sp; sc.vy = Math.sin(an) * sp; sc.scared = false; sc.t0 = now; });
      CHOREO = null;
    }
  }
  function updateMaskDragon(dt, now) {
    var s = scale(); dragon.size += (s * 0.9 - dragon.size) * Math.min(1, dt * 3);
    D.fold += (0 - D.fold) * Math.min(1, dt * 4); dragon.fold = D.fold;
    D.pulse = Math.max(0, (D.pulse || 0) - dt * 4); if (D.hit) { D.hit[0] = Math.max(0, D.hit[0] - dt * 5); D.hit[1] = Math.max(0, D.hit[1] - dt * 5); }
    if (D.mode === 'toboat') {                               // side view, mask on its head, flying to the boat
      D.mt += dt; var tg = { x: B.x, y: B.y - 60 * s };
      steer(tg.x, tg.y, 3.5, 900, dt);
      dragon.draw(dt, 0.6); M.x = dragon.p[0].x; M.y = dragon.p[0].y;
      if (Math.hypot(dragon.p[0].x - tg.x, dragon.p[0].y - tg.y) < 45 * s || D.mt > 4) {
        D.mode = 'maskin'; D.mt = 0; D.from = dragon.p.map(function (q) { return { x: q.x, y: q.y }; });
        FR = { x: dragon.p[0].x, y: dragon.p[0].y, t: 0, hx: dragon.p[0].x, hy: dragon.p[0].y };
      }
      return;
    }
    if (D.mode === 'maskin') {                               // 0.5 s: the body gathers into the act's pose
      D.mt += dt; D.vx = D.vy = 0; D.sp = 0; var u = ease(Math.min(1, D.mt / 0.5));
      var T = D.act === 'drum' ? boatPose(0, 0) : frontPose(0, 0);
      for (var i = 0; i < N; i++) { dragon.p[i].x = D.from[i].x + (T.pts[i].x - D.from[i].x) * u; dragon.p[i].y = D.from[i].y + (T.pts[i].y - D.from[i].y) * u; }
      dragon.t += dt; dragon.k = 1; dragon.frame(dt); FR = FR || { x: T.hx, y: T.hy, t: 0 }; FR.hx = T.hx; FR.hy = T.hy; FR.sh = 0;
      if (D.mt >= 0.5) {
        D.mode = D.act; FR.t = 0; D.bt = 0; D.side = 1;
        if (D.act === 'drum') {                              // the fish come to dance
          var n = 0; schools.forEach(function (sc) { n += sc.fish.length; });
          if (n < 14) spawnSchool(now, 18); if (n < 28) spawnSchool(now, 16);
          CHOREO = { t: 0, forms: pickForms() };
        }
      }
      return;
    }
    FR.t += dt; dragon.t += dt;
    if (D.mode !== 'burn') { D.vx = D.vy = 0; D.sp = 0; }      // on stage it makes no waves of its own
    if (D.mode === 'dance') {
      var F2 = frontPose(FR.t, 0); setPts(F2.pts); FR.hx = F2.hx; FR.hy = F2.hy; FR.sh = 0;
      if (Math.random() < dt * 6) put(F2.hx + rnd(-60, 60), F2.hy + rnd(20, 160), 10, PAL[Math.floor(rnd(0, PAL.length))].map(function (v) { return v * 0.5; }).concat([0.2]), rnd(-200, 200), rnd(-200, 200));
      if (FR.t > 4) { D.mode = 'shake'; FR.t = 0; FR.x = F2.hx; FR.y = F2.hy; }
    } else if (D.mode === 'drum') {                          // in the boat, beating the drum: 120 beats a minute, 10 s
      D.bt += dt;
      if (D.bt >= 0.5) { D.bt -= 0.5; D.side = -D.side; beat(now, B.x, B.y, D.side); }
      var P3 = boatPose(FR.t, D.pulse); setPts(P3.pts); FR.hx = P3.hx; FR.hy = P3.hy; FR.sh = 0;
      if (CHOREO) CHOREO.t = FR.t;
      if (FR.t > 10) { D.mode = 'shake'; FR.t = 0; FR.x = P3.hx; FR.y = P3.hy - 30 * s; }
    } else if (D.mode === 'rope') {                          // on the unicycle along the rope
      var R = ROPE; R.t += dt;
      if (R.t > 0.9) {
        var tilt = TILT != null ? clamp(TILT / 25, -1.5, 1.5) : 0;
        var ctrl = -(7.5 * R.th + 2.2 * R.om) * (0.7 + 0.3 * Math.sin(R.t * 1.1));
        var acc = 7 * Math.sin(R.th) - 1.2 * R.om + ctrl + rnd(-1, 1) * 6 + Math.sin(R.t * 2.3) * 2.5 + tilt * 4 + R.push;
        R.push *= Math.exp(-dt * 6); R.om += acc * dt; R.th += R.om * dt;
        if (R.t < 5.9 && Math.abs(R.th) > 0.8) { R.th = Math.sign(R.th) * 0.8; R.om *= -0.3; }   // first 5 s: it always catches itself
        var sp = R.du * (1 - Math.min(0.8, Math.abs(R.th)));
        R.u = R.to > R.u ? Math.min(R.to, R.u + sp * dt) : Math.max(R.to, R.u - sp * dt);
      }
      var P4 = ropePose(FR.t);
      if (R.t < 0.9) {                                       // hops on: from where it was to the rope
        var e = ease(R.t / 0.9), F0 = frontPose(0, 0);
        P4.pts = P4.pts.map(function (q, k) { return { x: F0.pts[k].x + (q.x - F0.pts[k].x) * e, y: F0.pts[k].y + (q.y - F0.pts[k].y) * e }; });
        P4.hx = F0.hx + (P4.hx - F0.hx) * e; P4.hy = F0.hy + (P4.hy - F0.hy) * e;
      }
      setPts(P4.pts); FR.hx = P4.hx; FR.hy = P4.hy; FR.sh = 0; FR.rope = P4;
      if (R.t > 5.9 && Math.abs(R.th) > 1.15) {              // falls off (only after 5 s): splash, the mask flies
        RINGS.push({ x: P4.P.x, y: P4.P.y + 40 * s, t0: now });
        for (var k2 = 0; k2 < 14; k2++) { var a2 = k2 / 14 * TAU2; put(P4.P.x, P4.P.y + 40 * s, 10 * s, [0, 0, 0, 1.2], Math.cos(a2) * 900, Math.sin(a2) * 600); }
        throwOff(now, P4.hx, P4.hy, true);
      } else if (Math.abs(R.u - R.to) < 0.001) { D.mode = 'shake'; FR.t = 0; FR.x = clamp(P4.hx, 130 * s, innerWidth - 130 * s); FR.y = clamp(P4.hy, 110 * s, innerHeight - 260 * s); }
    } else if (D.mode === 'shake') {
      var sh = Math.sin(FR.t * 42) * 12 * s, F5 = frontPose(FR.t, sh, 0.4);
      setPts(F5.pts); FR.hx = F5.hx; FR.hy = F5.hy; FR.sh = sh;
      if (FR.t > 1) throwOff(now, F5.hx, F5.hy, false);
    } else if (D.mode === 'burn') {
      D.bt += dt;
      if (M) {
        steer(M.x, M.y, 1.2, 160, dt);
        var hh = dragon.p[0], dm = Math.hypot(M.x - hh.x, M.y - hh.y);
        if (Math.abs(wrap(Math.atan2(M.y - hh.y, M.x - hh.x) - D.hd)) < 0.55 || D.bt > 2.5) {
          if (!M.burn) dragon.breath = Math.max(dragon.breath, 0.25);   // keeps blowing until the mask catches fire
          if (!M.burn && dm < 420 * s) { M.burn = 0.01; dragon.breath = 0.5; }
        }
      } else { D.mode = 'coast'; D.lastTouch = now; }
      dragon.draw(dt, 0.9);
      return;
    }
    dragon.frame(dt);
  }

  // ---------- drawing the acts ----------
  function drawRope(c, A, P, E, s) {                         // twisted nautical rope: base, shadow, strands
    var pts = [], seg = function (P0, P1, n0) {
      var cx = (P0.x + P1.x) / 2, cy = (P0.y + P1.y) / 2 + 10 * s, n = Math.max(4, Math.ceil(Math.hypot(P1.x - P0.x, P1.y - P0.y) / 5));
      for (var i = n0; i <= n; i++) { var u = i / n; pts.push({ x: (1 - u) * (1 - u) * P0.x + 2 * u * (1 - u) * cx + u * u * P1.x, y: (1 - u) * (1 - u) * P0.y + 2 * u * (1 - u) * cy + u * u * P1.y }); }
    };
    seg(A, P, 0); seg(P, E, 1);
    var w = 7 * s;
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = 'rgba(0,10,20,.35)'; c.lineWidth = w; c.beginPath(); pts.forEach(function (p, i) { c[i ? 'lineTo' : 'moveTo'](p.x + 2, p.y + 3); }); c.stroke();
    c.strokeStyle = '#c9b086'; c.beginPath(); pts.forEach(function (p, i) { c[i ? 'lineTo' : 'moveTo'](p.x, p.y); }); c.stroke();
    for (var i = 1; i < pts.length; i++) {
      var p = pts[i], q = pts[i - 1], tx = p.x - q.x, ty = p.y - q.y, l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      var nx = -ty, ny = tx;
      c.strokeStyle = '#7d6644'; c.lineWidth = 1.3 * s; c.beginPath();
      c.moveTo(p.x + nx * w * 0.46 - tx * w * 0.35, p.y + ny * w * 0.46 - ty * w * 0.35); c.lineTo(p.x - nx * w * 0.46 + tx * w * 0.35, p.y - ny * w * 0.46 + ty * w * 0.35); c.stroke();
      c.strokeStyle = 'rgba(245,232,200,.8)'; c.lineWidth = 0.8 * s; c.beginPath();
      c.moveTo(p.x + nx * w * 0.3 - tx * w * 0.1, p.y + ny * w * 0.3 - ty * w * 0.1); c.lineTo(p.x - nx * w * 0.05 + tx * w * 0.2, p.y - ny * w * 0.05 + ty * w * 0.2); c.stroke();
    }
    c.fillStyle = '#7d6644'; [A, E].forEach(function (p) { c.beginPath(); c.arc(p.x, p.y, w * 0.8, 0, TAU2); c.fill(); });   // knots
  }
  function drawUnicycle(c, R4) {
    if (!UNI.im.complete) return;
    c.save(); c.translate(R4.Hb.x, R4.Hb.y); c.rotate(ROPE.th - UPR); c.scale(R4.kU, R4.kU);
    c.drawImage(UNI.im, -UNI.wx, -UNI.wy); c.restore();
  }
  function drawDrum(c, cx, cy, s) {                          // marching bass drum on a harness, heads left and right
    var Wd = 84 * s, Hd = 54 * s, ex = 10 * s, F = dragon.F, hit = D.hit || [0, 0];
    c.strokeStyle = '#2b2b2b'; c.lineWidth = 3 * s;            // harness straps from the shoulders
    [-1, 1].forEach(function (sd) { var q = F[2]; c.beginPath(); c.moveTo(q.x + sd * q.hw * 0.8, q.y); c.lineTo(cx + sd * Wd * 0.3, cy - Hd / 2); c.stroke(); });
    c.fillStyle = '#c9302c'; c.fillRect(cx - Wd / 2, cy - Hd / 2, Wd, Hd);                     // shell
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.2 * s; c.beginPath();            // tension cords
    for (var i = 0; i <= 8; i++) { var x = cx - Wd / 2 + 6 * s + i * (Wd - 12 * s) / 8; c.moveTo(x, cy - Hd / 2 + 4 * s); c.lineTo(x + (i % 2 ? -1 : 1) * 5 * s, cy + Hd / 2 - 4 * s); }
    c.stroke();
    c.fillStyle = '#21d4f0'; c.fillRect(cx - Wd / 2, cy - Hd / 2, Wd, 5 * s); c.fillRect(cx - Wd / 2, cy + Hd / 2 - 5 * s, Wd, 5 * s);   // hoops
    [-1, 1].forEach(function (sd) {                          // the two heads, white, edge-on
      c.fillStyle = '#f4f1ea'; c.beginPath(); c.ellipse(cx + sd * Wd / 2, cy, ex, Hd / 2, 0, 0, TAU2); c.fill();
      c.strokeStyle = '#21d4f0'; c.lineWidth = 3 * s; c.stroke();
      var h = hit[sd > 0 ? 1 : 0], mx = cx + sd * (Wd / 2 + ex + 4 * s + (1 - h) * 16 * s), my = cy - 4 * s - (1 - h) * 10 * s;
      var q = F[4], ax = q.x + sd * q.hw * 0.9, ay = q.y + 6 * s;                              // little arm to the mallet
      c.strokeStyle = '#b3302a'; c.lineWidth = 4 * s; c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(ax + sd * 18 * s, ay + 18 * s, mx - sd * 14 * s, my + 16 * s); c.stroke();
      c.strokeStyle = '#d9b27a'; c.lineWidth = 2.2 * s; c.beginPath(); c.moveTo(mx - sd * 14 * s, my + 16 * s); c.lineTo(mx, my); c.stroke();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(mx, my, 5 * s, 0, TAU2); c.fill();
    });
  }
  function paintFrontal(c) {                                  // the dragon facing you: mask on, wings spread
    var s = dragon.size, t = FR.t, F = dragon.F, hx = FR.hx, hy = FR.hy, i, j, act = D.mode === 'shake' ? 'shake' : D.act;
    c.save(); c.setTransform(DPR, 0, 0, DPR, 0, 0); c.lineJoin = c.lineCap = 'round';
    if (act === 'rope' && FR.rope) { drawRope(c, FR.rope.A, FR.rope.P, FR.rope.E, scale()); drawUnicycle(c, FR.rope); }
    var flapA = act === 'rope' ? 0.25 : act === 'drum' ? 0.25 : 0.45, flapF = act === 'rope' ? 3 : 8, spread = act === 'rope' ? 0.35 : act === 'drum' ? 1.25 : 0.95;
    [-1, 1].forEach(function (sd) {                          // wings, both sides (on the rope: spread wide for balance)
      var a = spread + flapA * Math.sin(t * flapF + (sd > 0 ? 0 : 0.4)) + (act === 'rope' ? -sd * ROPE.th * 0.6 : 0), R = { x: hx + sd * 8 * s, y: hy + 40 * s };
      var W = { x: R.x + sd * Math.cos(a) * 44 * s, y: R.y - Math.sin(a) * 44 * s }, T = [];
      for (j = 0; j < 4; j++) { var ph = a - 0.7 - j * 0.42, L = (66 - j * 9) * s * (act === 'drum' ? 0.7 : 1); T.push({ x: W.x + sd * Math.cos(ph) * L, y: W.y - Math.sin(ph) * L }); }
      c.beginPath(); c.moveTo(R.x, R.y); c.lineTo(W.x, W.y); c.lineTo(T[0].x, T[0].y);
      for (j = 1; j < 4; j++) { var mx = (T[j - 1].x + T[j].x) / 2, my = (T[j - 1].y + T[j].y) / 2; c.quadraticCurveTo(mx + (W.x - mx) * 0.32, my + (W.y - my) * 0.32, T[j].x, T[j].y); }
      var Z = F[act === 'drum' ? 6 : 9]; c.quadraticCurveTo((T[3].x + Z.x) / 2 + (W.x - Z.x) * 0.1, (T[3].y + Z.y) / 2, Z.x + sd * 4 * s, Z.y); c.closePath();
      c.fillStyle = 'rgba(190,52,36,.88)'; c.fill();
      c.strokeStyle = '#6e1813'; c.lineWidth = 2.4 * s; c.beginPath(); c.moveTo(R.x, R.y); c.lineTo(W.x, W.y);
      for (j = 0; j < 4; j++) { c.moveTo(W.x, W.y); c.lineTo(T[j].x, T[j].y); } c.stroke();
    });
    var Lp = [], Rp = [];                                      // body: a ribbon, belly towards you
    for (i = 0; i < N; i++) {
      var q = F[i], nx = q.nx, ny = q.ny;
      Lp.push({ x: q.x + nx * q.hw, y: q.y + ny * q.hw }); Rp.push({ x: q.x - nx * q.hw, y: q.y - ny * q.hw });
    }
    c.beginPath(); c.moveTo(Lp[0].x, Lp[0].y);
    for (i = 1; i < N - 1; i++) c.quadraticCurveTo(Lp[i].x, Lp[i].y, (Lp[i].x + Lp[i + 1].x) / 2, (Lp[i].y + Lp[i + 1].y) / 2);
    c.lineTo(F[N - 1].x, F[N - 1].y);
    for (i = N - 2; i > 0; i--) c.quadraticCurveTo(Rp[i].x, Rp[i].y, (Rp[i].x + Rp[i - 1].x) / 2, (Rp[i].y + Rp[i - 1].y) / 2);
    c.lineTo(Rp[0].x, Rp[0].y); c.closePath();
    c.shadowColor = 'rgba(255,110,30,.75)'; c.shadowBlur = 14 * s * DPR * (1 - 0.6 * SKY.day);
    c.fillStyle = bodyFill(c, F); c.fill(); c.shadowBlur = 0;
    c.strokeStyle = '#f2a676';                               // pale belly
    for (i = 1; i < N - 3; i++) { c.lineWidth = Math.max(1, F[i].hw * 0.9); c.beginPath(); c.moveTo(F[i].x, F[i].y); c.lineTo(F[i + 1].x, F[i + 1].y); c.stroke(); }
    if (act === 'dance') [6, 14].forEach(function (k, n) {    // little legs kicking to the beat
      [-1, 1].forEach(function (sd) {
        var q = F[k], kick = Math.max(0, Math.sin(t * 6 + (sd > 0 ? 0 : Math.PI) + n)) * 0.9;
        var x0 = q.x + sd * q.hw * 0.8, y0 = q.y, x1 = x0 + sd * 9 * s, y1 = y0 + 6 * s - kick * 6 * s, x2 = x1 + sd * (3 + kick * 6) * s, y2 = y1 + 8 * s - kick * 8 * s;
        c.strokeStyle = '#b3302a'; c.lineWidth = 4 * s; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      });
    });
    if (act === 'drum') drawDrum(c, F[5].x, F[5].y + 10 * s, s);
    c.fillStyle = '#efd3a8';                                 // horns behind the mask
    [-1, 1].forEach(function (sd) {
      c.beginPath(); c.moveTo(hx + sd * 14 * s, hy - 10 * s); c.quadraticCurveTo(hx + sd * 30 * s, hy - 38 * s, hx + sd * 44 * s, hy - 40 * s);
      c.quadraticCurveTo(hx + sd * 28 * s, hy - 26 * s, hx + sd * 22 * s, hy - 4 * s); c.fill();
    });
    if (M) {
      var tilt = act === 'rope' ? ROPE.th : Math.sin(t * 6) * (act === 'drum' ? 0.06 : 0.14) + (FR.sh || 0) * 0.02;
      var my2 = M.type === 'rata' ? hy + 22 * s : hy + 4 * s;   // the rat's snout points down
      var mt = M.type; if (mt === 'rata' && D.look && performance.now() < D.look.until) mt = D.look.side === 'L' ? 'rataL' : 'rataR';
      maskDraw(c, mt, hx + (mt !== M.type ? (mt === 'rataL' ? -6 : 6) * s : 0), my2, tilt, 1.05, 1.05);
    }
    c.restore();
  }
  function paintMaskOnHead(c) {                              // flying to the boat, side view: mask over the head
    if (!M || !dragon.F) return;
    c.save(); c.setTransform(DPR, 0, 0, DPR, 0, 0);
    var h = dragon.F[0]; maskDraw(c, M.type, h.x + h.fx * 10 * dragon.size, h.y + h.fy * 10 * dragon.size, 0, 0.9, 0.9); c.restore();
  }

  // ---------- little dragons: tap the water to lay an egg; it hatches and follows the Brívia ----------
  var EGGS = [], KIDS = [], TRAIL = [];
  function layEgg(x, y, now) { if (EGGS.length < 3) EGGS.push({ x: x, y: y, t0: now }); }
  // Little dragons: get lost now and then (fly off and are gone); a swirl or the boat hitting an awake one sends it away.
  // Hanging asleep they react like the Brívia: a swirl makes them stir, the boat makes them wake, dodge and spit a little fire,
  // a finger wakes one and it flies after the finger (5 s after letting go it goes back).
  function kidLeave(k, dx, dy) {
    var h = k.d.p[0], a = (dx || dy) ? Math.atan2(dy, dx) + rnd(-0.3, 0.3) : Math.random() * TAU2;
    k.mode = 'leave'; k.ptr = null; k.lx = h.x + Math.cos(a) * 3000; k.ly = h.y + Math.sin(a) * 3000;
  }
  function onKid(x, y) {
    for (var i = KIDS.length - 1; i >= 0; i--) {
      var k = KIDS[i]; if (k.mode === 'leave' || k.ptr != null || !k.d.F) continue;
      for (var j = 0; j < N; j += 3) { var q = k.d.F[j]; if (Math.hypot(q.x - x, q.y - y) < q.hw + 18 * scale()) return k; }
    }
    return null;
  }
  function grabKid(k, id) { k.ptr = id; k.mode = 'held'; k.stir = 0; }
  function updateKids(dt, now) {
    var s = scale();
    TRAIL.push([now, dragon.p[N - 1].x, dragon.p[N - 1].y]); while (TRAIL.length && now - TRAIL[0][0] > 4000) TRAIL.shift();
    EGGS = EGGS.filter(function (e) {
      if (now - e.t0 < 1400) return true;
      var alive = KIDS.filter(function (k) { return k.mode !== 'leave'; });
      if (alive.length >= 6) kidLeave(alive[0]);
      var d = new Dragon(e.x, e.y, -1.57, s * 0.3); d.maxBend = 2 * Math.PI / (N - 1); d.sleep = 0; d.fold = 0; d.nextBreath = 1e9;
      KIDS.push({ d: d, hd: -Math.PI / 2, sp: 60 * s, mode: 'follow', ph: Math.random() * 6, stir: 0, ptr: null, breath: 0 });
      for (var i = 0; i < 8; i++) { var a = i / 8 * TAU2; put(e.x, e.y, 6 * s, fire(rnd(20, 50), 0.4), Math.cos(a) * 300, Math.sin(a) * 300); }
      return false;
    });
    var live = KIDS.filter(function (k) { return k.mode !== 'leave'; }), bs = Math.hypot(B.vx, B.vy), bR = BOAT.hw * boatScale() * 0.5;
    KIDS = KIDS.filter(function (k) {
      var d = k.d, h = d.p[0], i = live.indexOf(k), tx, ty, cap = 950;
      d.size += (s * 0.3 - d.size) * dt; k.stir = Math.max(0, k.stir - dt);
      if (k.ptr != null && !ptrs[k.ptr]) { k.ptr = null; k.mode = 'free'; k.until = now + 5000; k.hx = h.x; k.hy = h.y; }
      var touchBoat = k.mode !== 'leave' && Math.hypot(h.x - B.x, h.y - B.y) < bR;
      if (touchBoat && k.mode === 'hang' && now > (k.cool || 0)) {          // asleep, the boat bumps it: wake, dodge, spit fire
        var ax = h.x - B.x, ay = h.y - B.y, al = Math.hypot(ax, ay) || 1;
        k.mode = 'dodge'; k.dt = 0; k.cool = now + 3000; k.ex = clamp(h.x + ax / al * 120 * s, 20, innerWidth - 20); k.ey = clamp(h.y + ay / al * 120 * s, 20, innerHeight - 20);
        k.hd = Math.PI / 2; k.sp = 0;
      } else if (touchBoat && bs > 60 && (k.mode === 'follow' || k.mode === 'free')) kidLeave(k, h.x - B.x, h.y - B.y);   // knocked away
      if (k.mode === 'follow' && Math.random() < dt / 90) kidLeave(k);           // gets lost now and then
      if (k.mode === 'leave') { tx = k.lx; ty = k.ly; cap = 650; }
      else if (k.ptr != null) { var p = ptrs[k.ptr]; tx = p.x; ty = p.y - 30 * s; cap = 1400; }
      else if (k.mode === 'dodge') {
        k.dt += dt;
        if (k.dt < 0.5) { tx = k.ex; ty = k.ey; cap = 1300; }
        else {
          tx = B.x; ty = B.y; cap = 120;
          if (k.dt > 0.7 && k.dt < 1.3 && d.F) {                             // a little flame at the boat
            var m = d.mouth(), f0 = d.F[0]; put(m.x, m.y, 4 * s, fire(rnd(20, 50), 0.5), f0.fx * 650 + rnd(-80, 80), f0.fy * 650 + rnd(-80, 80));
          }
          if (k.dt > 1.8) { k.mode = 'free'; k.until = now + 4000; k.hx = h.x; k.hy = h.y; }
        }
      }
      else if (k.mode === 'free' && now < k.until) { tx = k.hx + Math.sin(d.t * 1.3 + k.ph) * 40 * s; ty = k.hy + Math.sin(d.t * 2.6 + k.ph) * 16 * s; cap = 200; }
      else if (D.mode === 'sleep') {                                          // hang next to her
        var ax2 = innerWidth - 70 * s - (i + 1) * 24 * s;
        if (k.mode === 'hang' || Math.hypot(h.x - ax2, h.y - 30 * s) < 22 * s) {
          k.mode = 'hang'; var L = d.seg(), amp = 1 + 2.5 * k.stir;
          for (var j = 0; j < N; j++) { var q = N - 1 - j; d.p[j].x = ax2 + Math.sin(d.t * 1.1 + k.ph - q * 0.15) * q * 0.25 * s * amp; d.p[j].y = -4 + q * L; }
          d.t += dt * (1 + 3 * k.stir); d.k = 1; d.sleep = k.stir > 0.3 ? 0 : 1; d.fold = 1; d.frame(dt); return true;
        }
        k.mode = 'follow'; tx = ax2; ty = 30 * s;
      } else if (busyDragon() && FR && D.mode !== 'toboat' && D.mode !== 'burn') {   // circle around her act
        k.mode = 'follow'; var a2 = d.t * 1.6 + i * 1.05; tx = FR.hx + Math.cos(a2) * 120 * s; ty = FR.hy + 70 * s + Math.sin(a2) * 80 * s;
      } else {                                                                 // follow her tail, each a bit later
        k.mode = 'follow';
        var delay = 350 + i * 320, tgt = TRAIL[0];
        for (var mm = TRAIL.length - 1; mm >= 0; mm--) if (now - TRAIL[mm][0] >= delay) { tgt = TRAIL[mm]; break; }
        tx = tgt[1] + Math.sin(d.t * 2 + k.ph) * 14 * s; ty = tgt[2] + Math.cos(d.t * 2.3 + k.ph) * 14 * s;
      }
      if (!isFinite(tx) || !isFinite(ty)) { tx = dragon.p[N - 1].x; ty = dragon.p[N - 1].y; }
      if (!isFinite(h.x) || !isFinite(h.y)) d.p.forEach(function (q) { q.x = dragon.p[N - 1].x; q.y = dragon.p[N - 1].y; });
      if (!isFinite(k.sp)) k.sp = 0; if (!isFinite(k.hd)) k.hd = 0;
      d.sleep = 0; d.fold = 0;
      var dx = tx - h.x, dy = ty - h.y, want = Math.min(cap * s, Math.hypot(dx, dy) * 3.5), Rr = d.seg() * (N - 1) / TAU2;
      k.sp += (want - k.sp) * Math.min(1, dt * 6);
      var mx = Math.max(k.sp, 100 * s) * dt / Rr; k.hd += clamp(wrap(Math.atan2(dy, dx) - k.hd), -mx, mx);
      var wob = Math.sin(d.t * 6) * Math.min(k.sp, 200) * 0.06;
      d.moveHead(h.x + (Math.cos(k.hd) * k.sp - Math.sin(k.hd) * wob) * dt, h.y + (Math.sin(k.hd) * k.sp + Math.cos(k.hd) * wob) * dt);
      d.t += dt; d.k = 1; d.frame(dt);
      var far = 200;
      return !(k.mode === 'leave' && (h.x < -far || h.y < -far || h.x > innerWidth + far || h.y > innerHeight + far));
    });
  }
  function paintEggs(c, now) {
    if (!EGGS.length) return;
    var s = scale();
    c.save(); c.setTransform(DPR, 0, 0, DPR, 0, 0);
    EGGS.forEach(function (e) {
      var u = (now - e.t0) / 1400, wob = Math.sin(now / 40) * u * u * 0.35;
      c.save(); c.translate(e.x, e.y); c.rotate(wob); c.scale(Math.min(1, u * 6), Math.min(1, u * 6));
      var g = c.createRadialGradient(-4 * s, -6 * s, 1, 0, 0, 14 * s); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#d8c9a8');
      c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, 10 * s, 13 * s, 0, 0, TAU2); c.fill();
      c.fillStyle = 'rgba(179,48,42,.6)'; [[-3, -5], [4, 2], [-2, 6], [3, -8]].forEach(function (p) { c.beginPath(); c.arc(p[0] * s, p[1] * s, 1.6 * s, 0, TAU2); c.fill(); });
      if (u > 0.7) { c.strokeStyle = '#5b4a33'; c.lineWidth = 1.2 * s; c.beginPath(); c.moveTo(-9 * s, 0); c.lineTo(-4 * s, -3 * s); c.lineTo(0, 1 * s); c.lineTo(4 * s, -3 * s); c.lineTo(9 * s, 0); c.stroke(); }
      c.restore();
    });
    c.restore();
  }

  // ---------- the Imaginary Friend lives on the moon ----------
  // Tiny, walking back and forth on top of the moon (only at night); it grows when the moon is made bigger.
  // The plush toys on the costume wobble, the eyes look towards where you tap. Touch: a hop. Flick it: it flies off,
  // tumbling, and comes back to the moon about 20 s later. It doesn't push or block anything else.
  var FRIEND = __FRIEND__; FRIEND.im = new Image(); FRIEND.im.src = FRIEND.img;
  var FD = { state: 'moon', ang: 0, dir: 1, t: 0, hop: 0, look: 0, lookS: 0, lookUntil: 0, fade: 1, ptr: null };
  var EYES = { x: 150, y: 36, w: 43, h: 12 }, HEAD = 0.15;   // eye band and head height in the photo (293 × 440)
  function friendSize() { return SKY.r * 0.95; }             // height in px: follows the moon's size
  function friendFrame() {                                   // feet on the moon's rim, standing outwards
    var h = friendSize(), r = SKY.r * 0.88, a = FD.ang + (FD.base || 0);
    return { x: SKY.x + Math.sin(a) * r, y: SKY.y - Math.cos(a) * r, rot: a, h: h, w: h * FRIEND.w / FRIEND.h };
  }
  function friendHere() { return FD.state === 'moon' && !SKY.sun && SKY.mode !== 'rise' && FD.fade > 0.3; }
  function updateFriend(dt, now) {
    FD.t += dt; FD.hop = Math.max(0, FD.hop - dt * 1.6);
    if (now > FD.lookUntil) FD.look = 0;
    FD.lookS += (FD.look - FD.lookS) * Math.min(1, dt * 8);
    if (FD.state === 'moon') {
      var held = FD.ptr != null && ptrs[FD.ptr];
      if (held) {                                            // dragged: it walks round the moon after the finger
        var hp = ptrs[FD.ptr], want2 = Math.atan2(hp.x - SKY.x, -(hp.y - SKY.y)) - (FD.base || 0);
        FD.ang += wrap(want2 - FD.ang) * Math.min(1, dt * 8);
      } else if (FD.hop <= 0) {
        if (Math.abs(FD.ang) > 0.55) FD.dir = FD.ang > 0 ? -1 : 1;   // back to the top part, then to and fro
        FD.ang = wrap(FD.ang + FD.dir * 0.14 * dt);
        if (Math.abs(FD.ang) > 0.55 && Math.abs(FD.ang) < 0.6) FD.dir = FD.ang > 0 ? -1 : 1;
      }
      if (!B.hidden && FD.fade > 0.5) {                      // the boat comes by: it climbs in
        var f0 = friendFrame(), mx = f0.x + Math.sin(f0.rot) * f0.h * 0.4, my = f0.y - Math.cos(f0.rot) * f0.h * 0.4;
        if (inBoatArea(mx, my)) { FD.state = 'boat'; if (FD.ptr != null && ptrs[FD.ptr]) ptrs[FD.ptr].role = 'none'; FD.ptr = null; }
      }
      FD.fade = Math.min(1, FD.fade + dt * 0.8);
      // stands on top of the moon; if the top is off the screen (a big moon), it walks round to the side you can see
      var topY = SKY.y - SKY.r - friendSize(), want = 0;
      if (topY < 0) { var vx = innerWidth / 2 - SKY.x, vy = innerHeight / 2 - SKY.y; want = clamp(Math.atan2(vx, -vy), -1.65, 1.65) * clamp(-topY / friendSize(), 0, 1); }   // at most on the side, never upside down
      FD.base = (FD.base || 0) + wrap(want - (FD.base || 0)) * Math.min(1, dt * 1.2);
      if (FD.ptr != null && ptrs[FD.ptr] && (ptrs[FD.ptr].v || 0) > 700) {   // flicked off
        var p = ptrs[FD.ptr], f = friendFrame();
        FD.state = 'fly'; FD.x = f.x; FD.y = f.y; FD.h = f.h; FD.rot = f.rot;
        FD.vx = p.vx * 1.1; FD.vy = p.vy * 1.1; FD.vr = rnd(5, 9) * (p.vx > 0 ? 1 : -1); ptrs[FD.ptr].role = 'none'; FD.ptr = null; FD.flyT = 0;
      }
    } else if (FD.state === 'fly') {
      var fr = Math.exp(-0.3 * dt), sp2 = Math.hypot(FD.vx, FD.vy), minSp = 140 * scale();
      FD.vx *= fr; FD.vy *= fr; if (sp2 < minSp && sp2 > 0) { FD.vx *= minSp / sp2; FD.vy *= minSp / sp2; }   // keeps going until the moon or the edge
      FD.x += FD.vx * dt; FD.y += FD.vy * dt; FD.rot += FD.vr * dt; FD.flyT = (FD.flyT || 0) + dt;
      var m = FD.h * 1.2;
      if (FD.flyT > 0.35 && !SKY.sun && SKY.mode !== 'fling' && SKY.mode !== 'rise' && SKY.mode !== 'hidden' && Math.hypot(FD.x - SKY.x, FD.y - SKY.y) < SKY.r) {
        FD.state = 'moon'; FD.ang = wrap(Math.atan2(FD.x - SKY.x, -(FD.y - SKY.y)) - (FD.base || 0)); FD.fade = 1;   // lands on the moon
      } else if (FD.x < -m || FD.x > innerWidth + m || FD.y < -m || FD.y > innerHeight + m) { FD.state = 'gone'; FD.back = now + 20000; }
    } else if (FD.state === 'gone' && now > FD.back && !SKY.sun) { FD.state = 'moon'; FD.fade = 0; FD.ang = rnd(-0.4, 0.4); }
  }
  function boatSeat() {                                      // where the friend stands in the boat (towards the bow)
    var k = boatScale(), f = B.face || 1, r = rot(-0.2 * BOAT.hw * k * f, 0.16 * BOAT.hh * k, B.rot);   // feet inside the hull
    var h = BOAT.hh * k * 1.1; return { x: B.x + r.x, y: B.y + r.y, rot: B.rot, h: h, w: h * FRIEND.w / FRIEND.h };
  }
  function friendFallOut() {                                 // the boat is thrown: out it goes
    if (FD.state !== 'boat') return;
    var f = boatSeat(); FD.state = 'fly'; FD.x = f.x; FD.y = f.y - f.h * 0.5; FD.h = friendSize(); FD.rot = f.rot; FD.flyT = 0;
    FD.vx = B.vx * 0.85 + rnd(-80, 80); FD.vy = B.vy * 0.85 - 180; FD.vr = rnd(5, 9) * (B.vx > 0 ? 1 : -1);
  }
  function onFriend(x, y) {
    if (!friendHere()) return false;
    var f = friendFrame(), c = Math.cos(-f.rot), sn = Math.sin(-f.rot), dx = x - f.x, dy = y - f.y;
    var lx = dx * c - dy * sn, ly = dx * sn + dy * c, pad = 14 * scale();
    return Math.abs(lx) < f.w / 2 + pad && ly < pad && ly > -f.h - pad;
  }
  function touchFriend(id) { FD.hop = 1; FD.ptr = id; }
  function friendLook(x) {                                   // every tap: the eyes turn towards it for a moment
    if (!friendHere()) return;
    FD.look = x < friendFrame().x ? -1 : 1; FD.lookUntil = performance.now() + 2500;
  }
  function paintFriend(c, now) {
    if (!FRIEND.im.complete) return;
    var f, alpha;
    if (FD.state === 'moon') { if (SKY.sun || SKY.vis <= 0.05 || SKY.mode === 'hidden') return; f = friendFrame(); alpha = FD.fade * clamp(SKY.vis, 0.35, 1); }
    else if (FD.state === 'boat') { if (B.hidden) return; f = boatSeat(); alpha = 0.95; }
    else if (FD.state === 'fly') { f = { x: FD.x, y: FD.y, rot: FD.rot, h: FD.h, w: FD.h * FRIEND.w / FRIEND.h }; alpha = 1; }
    else return;
    var W = FRIEND.w, H = FRIEND.h, k = f.h / H, t = FD.t, hop = Math.sin(FD.hop * Math.PI) * 0.35 * f.h, bob = Math.abs(Math.sin(t * 3)) * 0.02 * f.h;
    c.save(); c.setTransform(DPR, 0, 0, DPR, 0, 0); c.globalAlpha = alpha;
    c.translate(f.x, f.y); c.rotate(f.rot + Math.sin(t * 3) * 0.04); c.translate(0, -hop - bob);
    c.scale(k * (FD.dir < 0 && FD.state === 'moon' ? -1 : 1), k); c.translate(-W / 2, -H);
    var S = 22, sh = H / S;                                  // in strips: the plush toys (upper body) wobble a little
    for (var j = 0; j < S; j++) {
      var y0 = j * sh, v = y0 / H, wob = 0;
      if (v > 0.13 && v < 0.62) wob = Math.sin(t * 3.2 + j * 1.3) * 1.6 + Math.sin(t * 5.1 + j * 2.1) * 0.8;
      if (v < HEAD) wob = FD.lookS * 2.5;                     // the head turns a little with the look
      c.drawImage(FRIEND.im, 0, y0, W, sh + 0.6, wob, y0, W, sh + 0.6);
    }
    var ex = FD.lookS * 3.5 * (FD.dir < 0 && FD.state === 'moon' ? -1 : 1);   // eyes: shift the eye band towards the tap
    if (Math.abs(ex) > 0.2) c.drawImage(FRIEND.im, EYES.x, EYES.y, EYES.w, EYES.h, EYES.x + ex + FD.lookS * 2.5, EYES.y, EYES.w, EYES.h);
    c.restore();
  }

  // ---------- bigger: a second finger on the dragon, the boat or a held school pinches it up to 2x (not while performing) ----------
  var PINCH = {};                                            // pointer id -> {what, other, d0, z0, sc}
  function startPinch(id, x, y) {
    var s = scale(), perf = busyDragon() || CHOREO;
    if (perf) return false;
    function begin(what, other, obj) { var q = ptrs[other]; if (!q) return false; PINCH[id] = { what: what, other: other, d0: Math.max(20, Math.hypot(x - q.x, y - q.y)), z0: obj.zoom || 1, obj: obj }; return true; }
    if (D.ptr != null && Math.hypot(x - dragon.p[0].x, y - dragon.p[0].y) < 160 * s * (D.zf || 1)) return begin('dragon', D.ptr, D);
    if (B.ptr != null && Math.hypot(x - B.x, y - B.y) < BOAT.hw * boatScale() * 0.9) return begin('boat', B.ptr, B);
    for (var i = 0; i < schools.length; i++) { var sc = schools[i]; if (sc.ptr != null && Math.hypot(x - sc.x, y - sc.y) < 140 * s * (sc.zf || 1)) return begin('fish', sc.ptr, sc); }
    return false;
  }
  function updateZoom(dt) {
    var perf = busyDragon() || !!CHOREO, k = Math.min(1, dt * 4);
    Object.keys(PINCH).forEach(function (id) {
      var P = PINCH[id], a = ptrs[id], b = ptrs[P.other];
      if (!a || !b || perf) { delete PINCH[id]; return; }
      P.obj.zoom = clamp(P.z0 * Math.hypot(a.x - b.x, a.y - b.y) / P.d0, 1, 2);
    });
    D.zf = (D.zf || 1) + ((perf ? 1 : D.zoom || 1) - (D.zf || 1)) * k;
    B.zf = (B.zf || 1) + ((perf ? 1 : B.zoom || 1) - (B.zf || 1)) * k;
    schools.forEach(function (sc) { sc.zf = (sc.zf || 1) + ((perf ? 1 : sc.zoom || 1) - (sc.zf || 1)) * k; });
  }

  // ---------- swirls ----------
  function burst(x, y, ci) {
    var col = PAL[ci % PAL.length], s = scale();
    var lum = busyDragon() ? 0.35 : 1.2;
    for (var i = 0; i < 6; i++) { var a = i * 1.047; put(x, y, 10 * s, [col[0] * lum, col[1] * lum, col[2] * lum, busyDragon() ? 0.15 : 0.4], Math.cos(a) * 500, Math.sin(a) * 500); }
  }

  // ---------- now and then a tsunami rolls in and turns into the VENDAVAL logo ----------
  // The boat drifts to the bottom left; a big wave comes in from the bottom left, pushes the boat along and stops where the
  // logo's V sits; it turns quickly into the V with the saxophone (the boat on the tip of the wave), "endaval" writes itself
  // out like a river, the unicycle drops from the sky. The finished logo stays 3 s, then sinks into the depths behind the fog.
  var LOGO = __LOGO__, LIM = {}, nextTsu = performance.now() + rnd(40000, 90000), TS = null;
  Object.keys(LOGO.p).forEach(function (k) { var im = LIM[k] = new Image(); im.src = LOGO.p[k].img; });
  // timeline (s): boat to the corner, wave in, V + sax, letters, unicycle, hold, sink
  var TT = { corner: 2.0, wave: 4.4, v: 6.0, letters: 8.5, uni: 9.5, bounce: 10.0, hold: 13.0, sunk: 15.4 };
  function logoBox() {                                       // where the finished logo sits: centred, at the bottom
    var room = innerWidth - 12 - 72;                         // everything stays left of the X (bottom right)
    var Lw = Math.min(room * 0.9, innerHeight * 0.5 / (LOGO.H / LOGO.W), 680), k = Lw / LOGO.W, Lh = LOGO.H * k;
    return { k: k, x: 12 + (room - Lw) / 2, y: innerHeight - Lh - 10 * scale(), w: Lw, h: Lh };
  }
  function startTsunami(now) {
    if (TS || busyDragon()) return;
    if (B.hidden) { B.hidden = false; B.enter = false; B.x = -BOAT.hw * boatScale(); B.y = boatHome().y; }
    B.zf = 1; B.face = 1;
    var L = logoBox(), bp = LOGO.p.boat, wp = LOGO.p.wave, bk = boatScale();
    TS = { t0: now, L: L, foam: [], b0: { x: B.x, y: B.y },
           corner: { x: Math.max(BOAT.hw * bk * 0.55, L.x * 0.5 + BOAT.hw * bk * 0.3), y: innerHeight - BOAT.hh * bk * 0.55 },
           bto: { x: L.x + (bp.x + bp.w / 2) * L.k, y: L.y + (bp.y + bp.h * 0.64) * L.k },
           stop: L.x + (wp.x + wp.w) * L.k, crest: L.y + wp.y * L.k };   // the wave stops where the V's tip will be
    if (D.mode === 'sail') leaveBoat(now);
    B.locked = true; B.ptr = null; B.ga = 1;
    for (var i = 0; i < 70; i++) TS.foam.push({ u: Math.random(), ph: rnd(0, 6.3), r: rnd(1.5, 4.5), sp: rnd(0.6, 1.4) });
  }
  function tsT(now) { return TS ? (now - TS.t0) / 1000 : 0; }
  function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
  function tsFront(t) {                                      // x of the wave front: in from the left, slows down, stops at the V
    var u = seg(t, TT.corner, TT.wave), e = 1 - Math.pow(1 - u, 2.4);
    return -0.2 * innerWidth + (TS.stop + 0.2 * innerWidth) * e;
  }
  function updateLogo(now) {
    if (!TS) {
      if (now > nextTsu && !INTRO && !busyDragon() && !B.hidden && D.mode !== 'sail') startTsunami(now);
      else if (now > nextTsu) nextTsu = now + 8000;
      return;
    }
    var t = tsT(now), L = TS.L, s = scale();
    if (t < TT.corner) {                                     // the boat is drawn to the bottom left corner
      var cu = ease(seg(t, 0, TT.corner));
      B.x = TS.b0.x + (TS.corner.x - TS.b0.x) * cu; B.y = TS.b0.y + (TS.corner.y - TS.b0.y) * cu;
    } else if (t < TT.v) {                                   // the wave picks it up and pushes it to the tip
      var wu = seg(t, TT.corner, TT.wave), we = 1 - Math.pow(1 - wu, 2.4), lift = Math.sin(Math.min(1, wu * 1.1) * Math.PI * 0.5);
      B.x = TS.corner.x + (TS.bto.x - TS.corner.x) * we; B.y = TS.corner.y + (TS.bto.y - TS.corner.y) * lift;
      B.rot = -0.25 * Math.sin(wu * Math.PI);
    } else B.y = TS.bto.y + Math.sin(t * 1.6) * 2 * s;      // rocking on the tip
    // the boat stays white (the pale boat of the world) and grows to the size of the logo's boat on the tip
    var zt = (LOGO.p.boat.w * L.k * 0.95) / (BOAT.hw * 0.5 * s);
    B.zf = 1 + (zt - 1) * ease(seg(t, TT.corner, TT.wave));
    B.ga = 1 - seg(t, TT.hold, TT.sunk - 0.3);
    if (t > TT.corner && t < TT.wave + 0.3) {                // the fluid feels the wave: water pushed right along the front
      var fx = tsFront(t);
      if (Math.random() < 0.6) put(fx - rnd(0, 120) * s, innerHeight - rnd(0.02, 0.22) * innerHeight, rnd(12, 22) * s, water(0.5), rnd(500, 1000), rnd(-200, 40));
      if (Math.random() < 0.25) put(fx, TS.crest + rnd(-20, 20) * s, 10 * s, [0.3, 0.6, 0.7, 0.28], rnd(200, 600), rnd(-500, -100));
    }
    if (t > TT.v && t < TT.letters) {                        // the river that writes the letters
      var lp = LOGO.p.letters, hx = L.x + (lp.x + lp.w * ease(seg(t, TT.v, TT.letters))) * L.k, hy = L.y + (lp.y + lp.h * (0.55 + 0.15 * Math.sin(t * 9))) * L.k;
      if (Math.random() < 0.7) put(hx, hy, rnd(6, 11) * s, [0.03, 0.45, 0.6, 0.35], rnd(150, 400), rnd(-120, 120));
    }
    if (t > TT.sunk) {                                       // gone into the deep: the real boat comes back later from the left
      TS = null; B.locked = false; B.ga = 1; B.hidden = true; B.rot = 0; B.zf = 1; nextTsu = now + rnd(60000, 140000);
      setTimeout(function () { if (ENDED) return; var k = boatScale(), h = boatHome(); B.hidden = false; B.x = -BOAT.hw * k; B.y = h.y; B.vx = B.vy = 0; B.enter = true; }, 2500);
    }
  }
  function piece(c, name, L, dx, dy, alpha, blur, sc, clipFn) {
    var p = LOGO.p[name], im = LIM[name]; if (!im.complete || alpha <= 0.01) return;
    sc = sc || 1;
    var w = p.w * L.k * sc, h = p.h * L.k * sc, cx = L.x + (p.x + p.w / 2) * L.k + dx, cy = L.y + (p.y + p.h / 2) * L.k + dy;
    c.save(); c.globalAlpha = clamp(alpha, 0, 1);
    if (clipFn) clipFn(c, cx - w / 2, cy - h / 2, w, h);
    if (blur > 0.3 && canBlur) c.filter = 'blur(' + blur.toFixed(1) + 'px)';
    c.drawImage(im, cx - w / 2, cy - h / 2, w, h); c.restore();
  }
  function paintTsunami(c, t) {                              // the rolling wave: deep body, lighter crest, curling lip, foam
    if (t < TT.corner) return;
    var W = innerWidth, H = innerHeight, s = scale(), fade = 1 - seg(t, TT.wave, TT.v);
    if (fade <= 0) return;
    var front = tsFront(t), grow = Math.sin(seg(t, TT.corner, TT.wave) * Math.PI * 0.5), amp = (H - TS.crest) * (0.35 + 0.65 * grow), base = H + 4, tt = t * 2;
    function top(x) {                                        // crest height: highest at the front, lower behind it
      var d = (front - x) / Math.max(200, W * 0.5); if (d < 0) return base;
      var rise = d < 0.12 ? Math.sin(d / 0.12 * Math.PI / 2) : 1 - 0.45 * Math.min(1, (d - 0.12) / 0.9);
      return base - amp * rise - Math.sin(x * 0.012 + tt) * 6 * s - Math.sin(x * 0.031 - tt * 1.7) * 3 * s;
    }
    c.save(); c.globalAlpha = 0.9 * fade;
    var g = c.createLinearGradient(0, base - amp * 1.1, 0, H);
    g.addColorStop(0, 'rgba(120,225,240,0.95)'); g.addColorStop(0.25, 'rgba(24,170,210,0.92)'); g.addColorStop(0.7, 'rgba(6,70,110,0.95)'); g.addColorStop(1, 'rgba(2,28,54,1)');
    c.fillStyle = g; c.beginPath(); c.moveTo(-10, base);
    for (var x = -10; x <= Math.min(W + 10, front); x += 8) c.lineTo(x, top(x));
    if (front > -10) {                                       // the lip curls forward and down at the front
      var cy = base - amp, lr = amp * 0.32;
      c.quadraticCurveTo(front + lr * 1.1, cy - lr * 0.2, front + lr * 1.15, cy + lr * 0.7);
      c.quadraticCurveTo(front + lr * 0.5, cy + lr * 0.5, front + lr * 0.25, cy + lr * 1.1);
      c.lineTo(front + lr * 0.4, base);
    }
    c.closePath(); c.fill();
    c.globalAlpha = 0.25 * fade; c.strokeStyle = 'rgba(200,250,255,0.8)'; c.lineWidth = 1.5 * s;   // light streaks
    for (var j = 0; j < 5; j++) { c.beginPath(); for (var x2 = -10; x2 < Math.min(W, front); x2 += 14) { var y2 = top(x2) + (18 + j * 22) * s + Math.sin(x2 * 0.02 + tt * (1 + j * 0.3)) * 5 * s; if (x2 === -10) c.moveTo(x2, y2); else c.lineTo(x2, y2); } c.stroke(); }
    c.globalAlpha = 0.85 * fade; c.fillStyle = 'rgba(240,252,255,0.9)';                      // foam and spray
    TS.foam.forEach(function (f) {
      var fx = front - f.u * W * 0.5; if (fx < -10 || fx > W + 10) return;
      c.beginPath(); c.arc(fx, top(fx) + Math.sin(f.ph + tt * f.sp) * 3 * s, f.r * s * (f.u < 0.1 ? 1.6 : 1), 0, 6.3); c.fill();
    });
    for (var k2 = 0; k2 < 18; k2++) {
      var a = (k2 * 1.7 + tt * 3) % 6.3, rr = (k2 * 13 + t * 90) % 60;
      c.globalAlpha = 0.5 * fade * (1 - rr / 60); c.beginPath(); c.arc(front + Math.cos(a) * rr * s + amp * 0.25, base - amp - Math.abs(Math.sin(a)) * rr * s, 2.2 * s, 0, 6.3); c.fill();
    }
    c.restore();
  }
  function paintLogo(c, now) {
    if (!TS) return;
    var t = tsT(now), L = TS.L, s = scale();
    c.save(); c.setTransform(DPR, 0, 0, DPR, 0, 0);
    paintTsunami(c, t);
    // the end: no sinking, the logo fades back behind the fog
    var out = ease(seg(t, TT.hold, TT.sunk - 0.3)), sy = 0, sa = 1 - out, sb = out * 9;
    // the V with the saxophone becomes visible from behind the fog, where it stands
    var vu = ease(seg(t, TT.wave - 0.2, TT.v));
    var sp = LOGO.p.sax, wp = LOGO.p.wave, vx0 = L.x + sp.x * L.k, vx1 = L.x + (wp.x + wp.w) * L.k, vy0 = L.y + Math.min(sp.y, wp.y) * L.k, vy1 = L.y + (sp.y + sp.h) * L.k;
    piece(c, 'sax', L, 0, sy, vu * sa, (1 - vu) * 10 + sb, 1);
    piece(c, 'wave', L, 0, sy, vu * sa, (1 - vu) * 10 + sb, 1);
    if (t > TT.wave - 0.4) { B.front = true; paintBoat(c, now); B.front = false; }
    logoFog(c, vx0, vy0, vx1, vy1, Math.max(0.75 * Math.sin(vu * Math.PI) * (t < TT.v ? 1 : 0), 0.85 * Math.sin(out * Math.PI)), t);
    // "endaval" writes itself out like a river: a wavy front runs from left to right
    var ru = ease(seg(t, TT.v, TT.letters));
    if (ru > 0) piece(c, 'letters', L, 0, sy, sa, sb, 1, ru >= 1 ? null : function (cc, x, y, w, h) {
      var hx = x + w * ru, amp2 = 10 * s; cc.beginPath(); cc.moveTo(x - 5, y - 5);
      for (var yy = y - 5; yy <= y + h + 5; yy += 6) cc.lineTo(hx + Math.sin(yy * 0.07 + t * 8) * amp2, yy);
      cc.lineTo(x - 5, y + h + 5); cc.closePath(); cc.clip();
    });
    // the unicycle drops from the sky, bounces once and then teeters back and forth on its axle, white fog behind it
    var fu = seg(t, TT.letters, TT.uni), drop = 0;
    if (t < TT.uni) drop = -(1 - fu * fu) * (L.y + L.h);    // falling: accelerates like gravity
    else if (t < TT.bounce) drop = -Math.sin(seg(t, TT.uni, TT.bounce) * Math.PI) * 14 * s;
    if (t > TT.letters) {
      var up = LOGO.p.uni, ax = L.x + UAX.x * L.k, ay = L.y + UAX.y * L.k + drop;
      var glow = c.createRadialGradient(ax, ay - up.h * L.k * 0.2, 0, ax, ay - up.h * L.k * 0.2, up.h * L.k * 0.95);
      glow.addColorStop(0, 'rgba(235,245,250,' + (0.55 * sa).toFixed(3) + ')'); glow.addColorStop(0.6, 'rgba(225,240,248,' + (0.25 * sa).toFixed(3) + ')'); glow.addColorStop(1, 'rgba(225,240,248,0)');
      c.fillStyle = glow; c.beginPath(); c.arc(ax, ay - up.h * L.k * 0.2, up.h * L.k * 0.95, 0, 6.3); c.fill();
      var tilt = t > TT.bounce ? Math.sin((t - TT.bounce) * 2.4) * 0.16 * Math.min(1, (t - TT.bounce) * 1.5) : 0;
      c.save(); c.translate(ax, ay); c.rotate(tilt); c.translate(-ax, -ay);
      piece(c, 'uni', L, 0, drop + sy, sa, sb, 1);
      c.restore();
    }
    c.restore();
  }
  var UAX = { x: 366, y: 251 };                              // the wheel's axle in the logo (800 px wide)
  function logoFog(c, x0, y0, x1, y1, a, t) {                 // white mist over an area: the V comes out of it, the logo goes back into it
    if (a <= 0.01) return;
    var fc = Math.round(200 + 50 * SKY.day) + ',' + Math.round(220 + 30 * SKY.day) + ',' + Math.round(230 + 25 * SKY.day);
    for (var i = 0; i < 9; i++) {
      var u = (i + 0.5) / 9, x = x0 + (x1 - x0) * u + Math.sin(t * 0.7 + i * 1.9) * 20, y = y0 + (y1 - y0) * (0.25 + 0.6 * ((i * 0.37) % 1)) + Math.cos(t * 0.5 + i) * 14;
      var r = Math.max(x1 - x0, y1 - y0) * 0.38, g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(' + fc + ',' + (a * 0.55).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + fc + ',0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill();
    }
  }

  // ---------- input: every pointer is the dragon's, the boat's, or draws a swirl ----------
  var ptrs = {};
  on('pointerdown', function (e) {
    if (!WEB && e.target.closest && e.target.closest('button')) return;
    if (e.target.closest && e.target.closest('.dw-close')) return;
    lastAct = performance.now(); if (FADING && !CLOSING) unfade();
    if (SKY.vis > 0.3 && Math.hypot(e.clientX - SKY.x, e.clientY - SKY.y) < SKY.r * 1.05) {   // double tap on the moon (or sun): the tsunami
      if (lastAct - (SKY.tap || 0) < 400) { SKY.tap = 0; startTsunami(lastAct); } else SKY.tap = lastAct;
    }
    var now = performance.now(), x = e.clientX, y = e.clientY, role = 'swirl';
    var busy = busyDragon(), s0 = scale();
    friendLook(x);
    if (startPinch(e.pointerId, x, y)) role = 'pinch';
    else {
    if (D.mode === 'rope') askTilt();
    var lm = onMask(x, y);
    if (CHOREO) disturbFish(x, y, 0, 0, now);
    if (lm) { role = 'mask'; lm.ptr = e.pointerId; }
    else if (D.mode === 'drum' && FR && Math.hypot(x - FR.hx, y - FR.hy - 60 * s0) < 70 * s0) { role = 'drum'; D.side = -D.side; beat(now, B.x, B.y, D.side); }
    else if (D.mode === 'rope' && FR && Math.abs(x - FR.hx) < 160 * s0 && Math.abs(y - FR.hy - 60 * s0) < 150 * s0) { role = 'nudge'; ROPE.om += (x < FR.hx ? -1 : 1) * 1.3; }
    else if (onKid(x, y)) { role = 'kid'; grabKid(onKid(x, y), e.pointerId); }
    else if (!busy && D.ptr == null && onDragon(x, y)) { role = 'dragon'; wakeDragon(e.pointerId, x, y, now); }
    else if (B.ptr == null && !B.locked && onBoat(x, y)) { role = 'boat'; B.ptr = e.pointerId; B.bounces = 0; B.thrown = false; B.gx = B.x - x; B.gy = B.y - y; B.lastTouch = now; }
    else if (!CHOREO && onFish(x, y)) { role = 'fish'; onFish(x, y).ptr = e.pointerId; }
    else if (onFriend(x, y) && FD.ptr == null) { role = 'friend'; touchFriend(e.pointerId); }
    else if (SKY.ptrs.length === 1 && ptrs[SKY.ptrs[0]] && Math.hypot(x - SKY.x, y - SKY.y) < SKY.r * 1.8) {   // second finger: pinch
      role = 'sky'; var q = ptrs[SKY.ptrs[0]]; SKY.ptrs.push(e.pointerId);
      SKY.d0 = Math.hypot(x - q.x, y - q.y); SKY.r0 = SKY.r; SKY.gx = SKY.x - (x + q.x) / 2; SKY.gy = SKY.y - (y + q.y) / 2;
    }
    else if (SKY.ptrs.length === 0 && onSky(x, y)) { role = 'sky'; SKY.ptrs = [e.pointerId]; SKY.mode = 'drag'; SKY.gx = SKY.x - x; SKY.gy = SKY.y - y; }
    }
    var p = ptrs[e.pointerId] = { x: x, y: y, t: now, role: role, ci: role === 'swirl' ? palI++ : 0, sx: x, sy: y, t0: now };
    if (role === 'swirl') burst(x, y, p.ci);
    try { e.target.setPointerCapture && e.target.setPointerCapture(e.pointerId); } catch (err) {}
  });
  on('pointermove', function (e) {
    var p = ptrs[e.pointerId]; if (!p) return;
    lastAct = performance.now();
    var now = performance.now(), dt = Math.max(8, now - p.t) / 1000, vx = (e.clientX - p.x) / dt, vy = (e.clientY - p.y) / dt;
    if (p.role === 'swirl') {
      var col = PAL[p.ci % PAL.length], s = scale(), d = Math.hypot(e.clientX - p.x, e.clientY - p.y), n = Math.max(1, Math.ceil(d / (8 * s)));
      for (var i = 1; i <= n; i++) {
        var u = i / n; if (i === n) { swirlPush(e.clientX, e.clientY, e.clientX - p.x, e.clientY - p.y); if (CHOREO) disturbFish(e.clientX, e.clientY, e.clientX - p.x, e.clientY - p.y, now); }
        var lum = busyDragon() ? 0.45 : 1.6;               // during an act: dimmer, so the act stays visible
        put(p.x + (e.clientX - p.x) * u, p.y + (e.clientY - p.y) * u, 9 * s, [col[0] * lum, col[1] * lum, col[2] * lum, busyDragon() ? 0.03 : 0.08], vx * 0.9, vy * 0.9);
      }
    }
    if (p.role === 'boat') B.lastTouch = now;
    var sm = Math.min(1, dt * 12);                          // smoothed finger velocity (px/s)
    p.vx = (p.vx || 0) + (vx - (p.vx || 0)) * sm; p.vy = (p.vy || 0) + (vy - (p.vy || 0)) * sm; p.v = Math.hypot(p.vx, p.vy);
    p.x = e.clientX; p.y = e.clientY; p.t = now;
    var et = e.timeStamp || now; (p.h = p.h || []).push({ x: p.x, y: p.y, t: et }); while (p.h.length > 2 && et - p.h[0].t > 130) p.h.shift();   // last ~0.1 s, for throws
  });
  function relVel(p, now) {                                  // release speed from the last ~0.1 s of movement (works for mouse and touch)
    var h = p.h || []; if (!h.length || now - h[h.length - 1].t > 250) return { vx: 0, vy: 0, v: 0 };
    var a = h[0], dt = Math.max(0.016, (h[h.length - 1].t - a.t) / 1000), vx = (p.x - a.x) / dt, vy = (p.y - a.y) / dt;
    return { vx: vx, vy: vy, v: Math.hypot(vx, vy) };
  }
  function up(e) {
    var p = ptrs[e.pointerId]; if (!p) return;
    var now = performance.now();
    if (p.role === 'dragon' && D.ptr === e.pointerId) { D.ptr = null; D.mode = 'coast'; D.lastTouch = now; }
    if (p.role === 'boat' && B.ptr === e.pointerId) {
      B.ptr = null; B.lastTouch = now; B.bounces = 0;
      B.thrown = (p.v || 0) > 500;
      if (now - p.t < 120 && (p.v || 0) > Math.hypot(B.vx, B.vy)) {   // a quick swipe throws the boat
        var k = Math.min(1, 4200 / (p.v * 1.15)) * 1.15; B.vx = p.vx * k; B.vy = p.vy * k;
      }
      if (B.thrown) { if (D.mode === 'sail') leaveBoat(now, B.vx * 0.6, B.vy * 0.6 - 200); friendFallOut(); }
    }
    if (p.role === 'mask') LOOSE.forEach(function (m) { if (m.ptr === e.pointerId) m.ptr = null; });
    if (p.role === 'friend' && FD.ptr === e.pointerId) FD.ptr = null;
    if (p.role === 'swirl' && now - p.t0 < 280 && Math.hypot(p.x - p.sx, p.y - p.sy) < 14) layEgg(p.x, p.y, now);   // a tap: an egg
    if (p.role === 'fish') schools.forEach(function (sc) { if (sc.ptr === e.pointerId) sc.ptr = null; });
    if (p.role === 'sky') {
      SKY.ptrs = SKY.ptrs.filter(function (id) { return id !== e.pointerId; });
      if (SKY.ptrs.length === 1 && ptrs[SKY.ptrs[0]]) { var q = ptrs[SKY.ptrs[0]]; SKY.gx = SKY.x - q.x; SKY.gy = SKY.y - q.y; }
      else if (!SKY.ptrs.length) {
        var rv = relVel(p, e.timeStamp || now), need = Math.max(550, 0.55 * Math.min(innerWidth, innerHeight));
        if (rv.v > need) {                                   // thrown: off it goes (threshold scales with the screen)
          var f = Math.max(1, 1500 / rv.v) * 1.2; SKY.vx = rv.vx * f; SKY.vy = rv.vy * f; SKY.mode = 'fling';
        } else SKY.mode = 'rest';
      }
    }
    delete ptrs[e.pointerId];
  }
  on('pointerup', up); on('pointercancel', up);
  on('contextmenu', function (e) { e.preventDefault(); });
  on('touchmove', function (e) { if (WEB) e.preventDefault(); }, { passive: false });
  var fsb = document.getElementById('fs'); if (fsb && !WEB) fsb.onclick = function () {
    var d = document, el = d.documentElement;
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else (el.requestFullscreen || el.webkitRequestFullscreen || function () {}).call(el);
  };

  // ---------- main loop ----------
  var raf = 0, last = 0, lastW = 0, lastAct = performance.now(), FADING = 0, LOWQ = false, ftAvg = 1 / 60, slowFor = 0, INTRO = null, ENDED = false, CLOSING = false;
  function introStep(now) {                                  // the web world arrives: fish now, the moon at 2 s, the boat at 4 s
    var age = (now - INTRO.t0) / 1000;
    if (!INTRO.fish) { INTRO.fish = 1; spawnSchool(now, 16); spawnSchool(now, 12); nextSchool = now + rnd(10000, 18000); }
    if (!INTRO.moon && age > 2) {
      INTRO.moon = 1; var r = skyBase(); SKY.mode = 'rise'; SKY.intro = true; SKY.rt = 0; SKY.r = r; SKY.sun = 0; SKY.dayT = 0;
      SKY.from = { x: -r * 1.4, y: innerHeight * 0.42 }; SKY.x = SKY.from.x; SKY.y = SKY.from.y;
    }
    if (!INTRO.boat && age > 4) {
      INTRO.boat = 1; var h = boatHome(); B.hidden = false; B.x = -BOAT.hw * boatScale(); B.y = h.y; B.vx = 0; B.vy = 0; B.enter = true;
    }
    if (age > 6) INTRO = null;
  }
  function fadeOut() { FADING = performance.now(); cv.style.opacity = fig.style.opacity = '0'; }
  function unfade() { FADING = 0; cv.style.opacity = fig.style.opacity = '1'; }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    var raw = Math.min((now - last) / 1000, 0.1); last = now;
    if (!raw) return;
    // slow browsers / phones: the world keeps its real speed (game logic in steps of at most 1/30 s), and after 2 s of
    // slow frames the fluid switches to a lighter resolution
    ftAvg += (raw - ftAvg) * 0.05;
    if (!LOWQ) { slowFor = ftAvg > 0.028 ? slowFor + raw : 0; if (slowFor > 2) { LOWQ = true; resize(true); wipe(); } }
    if (WEB) {                                               // the web world stays until the X (or Esc) closes it
      if (FADING && now - FADING > 1300) { stop(); return; }
    }
    if (INTRO) introStep(now);
    var nSub = Math.max(1, Math.ceil(raw * 30 - 0.01)), dt = raw / nSub;
    resize();
    if (innerWidth !== lastW) {                             // first frame or rotated: boat home, fog again
      if (!lastW && !B.hidden) { var h0 = boatHome(); B.x = h0.x; B.y = h0.y; }
      lastW = innerWidth; fogInit();
    }
    for (var sub = 0; sub < nSub; sub++) {
      var tn = now - (nSub - 1 - sub) * dt * 1000;
      updateSky(dt, tn);
      updateZoom(dt);
      DIS.fire += ((busyDragon() ? 1.8 : 0.8) - DIS.fire) * Math.min(1, dt * 2);   // the fluid clears faster during an act
      updateDragon(dt, tn);
      updateBoat(dt, tn);
      updateFish(dt, tn);
      updateMask(dt, tn);
      updateKids(dt, tn);
      updateFriend(dt, tn);
    }
    updateLogo(now);
    dt = raw;
    flush(); step(Math.min(raw, 1 / 20)); render(now);
    c2.setTransform(1, 0, 0, 1, 0, 0); c2.clearRect(0, 0, fig.width, fig.height);
    if (NOGL && SKY.vis > 0) {                               // no WebGL: a plain disc
      c2.save(); c2.setTransform(DPR, 0, 0, DPR, 0, 0); c2.globalAlpha = SKY.vis; c2.beginPath(); c2.arc(SKY.x, SKY.y, SKY.r, 0, 6.3); c2.clip();
      c2.drawImage(SKY.sun ? SKYIM.sun : SKYIM.moon, SKY.x - SKY.r, SKY.y - SKY.r, SKY.r * 2, SKY.r * 2); c2.restore();
    }
    // each figure is drawn on its own: if one ever fails, the others are still drawn (and the canvas state is reset)
    function safe(fn) { try { fn(); } catch (err) { try { c2.restore(); c2.setTransform(1, 0, 0, 1, 0, 0); c2.globalAlpha = 1; c2.filter = 'none'; c2.shadowBlur = 0; } catch (e2) {} if (window.console) console.warn(err); } }
    safe(function () { paintFriend(c2, now); });
    safe(function () { paintRings(c2, now); });
    safe(function () { paintFish(c2, now); });
    safe(function () { paintEggs(c2, now); });
    var inBoat = D.act === 'drum' && (D.mode === 'drum' || D.mode === 'maskin'), sailing = D.mode === 'sail';
    if (inBoat) safe(function () { paintFrontal(c2); });     // sitting in the boat: the hull goes in front
    if (sailing && dragon.F) safe(function () { dragon.paint(c2); });
    safe(function () { paintBoat(c2, now); });
    KIDS.forEach(function (k) { if (k.d.F) safe(function () { k.d.paint(c2); }); });
    safe(function () {
      if (D.mode === 'dance' || D.mode === 'shake' || D.mode === 'rope') paintFrontal(c2);
      else if (!inBoat && !sailing && dragon.F) { dragon.paint(c2); if (D.mode === 'toboat' || D.mode === 'maskin') paintMaskOnHead(c2); }
    });
    safe(function () { paintMask(c2); });
    safe(function () { paintLogo(c2, now); });
    safe(function () { paintFog(c2, dt); });
  }
  init();
  // moon and sun textures (from photos), drawn by the water shader inside the disc
  var SKYIMG = __SKY__, SKYTEX = {}, SKYIM = {};
  ['moon', 'sun'].forEach(function (key) {
    var im = SKYIM[key] = new Image();
    if (!NOGL) {
      var t = SKYTEX[key] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR); });
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE); });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(key === 'sun' ? [255, 150, 40, 255] : [220, 222, 210, 255]));
      im.onload = function () { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); };
    }
    im.src = SKYIMG[key];
  });
  DIS.fire = 0.8; DIS.water = 0.35; DIS.vel = 0.2; BG = BG_TO = 1;
  if (WEB) {
    var t0 = performance.now();
    dragon = new Dragon(OPTS.x, OPTS.y, OPTS.ang || 0, scale() * 0.9);
    if (OPTS.pts && OPTS.pts.length === N) OPTS.pts.forEach(function (q, i) { dragon.p[i].x = q.x; dragon.p[i].y = q.y; });
    dragon.sleep = 0; dragon.fold = 0; D.fold = 0; dragon.nextBreath = 0.6; dragon.maxBend = 2 * Math.PI / (N - 1);
    D.mode = 'fly'; D.ptr = OPTS.pointerId; D.hist = [[t0, OPTS.x, OPTS.y]]; D.hd = OPTS.ang || 0; D.sp = 200 * scale();
    ptrs[OPTS.pointerId] = { x: OPTS.x, y: OPTS.y, t: t0, role: 'dragon', ci: 0, sx: OPTS.x, sy: OPTS.y, t0: t0 };
    SKY.mode = 'hidden'; B.hidden = true; INTRO = { t0: t0 }; nextSchool = t0 + 1e9;
    FD.state = 'moon'; FD.fade = 0;
    // X button (top right) and Esc: back to the page
    var XL = { ca: 'Tanca el joc', es: 'Cerrar el juego', en: 'Close the game', de: 'Spiel schließen', fr: 'Fermer le jeu', it: 'Chiudi il gioco', ja: 'ゲームを閉じる' };
    var xlang = (document.documentElement.lang || 'en').slice(0, 2), xb = document.createElement('button');
    xb.type = 'button'; xb.className = 'dw-close'; xb.setAttribute('aria-label', XL[xlang] || XL.en); xb.title = XL[xlang] || XL.en;
    xb.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/></svg>';
    document.body.appendChild(xb);
    // full screen button (top left), where the browser allows it (not on iPhone)
    var de = document.documentElement, fsOn = de.requestFullscreen || de.webkitRequestFullscreen, fb = null;
    var FL = { ca: ['Pantalla completa', 'Surt de la pantalla completa'], es: ['Pantalla completa', 'Salir de pantalla completa'], en: ['Full screen', 'Exit full screen'], de: ['Vollbild', 'Vollbild beenden'], fr: ['Plein écran', 'Quitter le plein écran'], it: ['Schermo intero', 'Esci da schermo intero'], ja: ['全画面表示', '全画面表示を終了'] }[xlang] || ['Full screen', 'Exit full screen'];
    var fsEl = function () { return document.fullscreenElement || document.webkitFullscreenElement; };
    var fsExit = function () { var f = document.exitFullscreen || document.webkitExitFullscreen; if (fsEl() && f) try { f.call(document); } catch (er) {} };
    if (fsOn) {
      fb = document.createElement('button'); fb.type = 'button'; fb.className = 'dw-close dw-fs';
      var fsIcon = function () {                             // the corner icon; hidden while in full screen
        var o = !!fsEl(); fb.style.display = o ? 'none' : '';
        fb.setAttribute('aria-label', FL[0]); fb.title = FL[0];
        fb.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M3.5 8.5V3.5h5M15.5 3.5h5v5M3.5 15.5v5h5M20.5 15.5v5h-5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="miter" fill="none"/></svg>';
      };
      fsIcon(); document.body.appendChild(fb);
      fb.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (fsEl()) fsExit(); else try { var r = fsOn.call(de); if (r && r.catch) r.catch(function () {}); } catch (er) {} });
      document.addEventListener('fullscreenchange', fsIcon); document.addEventListener('webkitfullscreenchange', fsIcon);
    }
    var closeWorld = function () { if (CLOSING) return; CLOSING = true; fsExit(); fadeOut(); [xb, fb].forEach(function (b) { if (!b) return; b.style.opacity = '0'; setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 400); }); };
    xb.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); closeWorld(); });
    on('keydown', function (e) { if (e.key === 'Escape') closeWorld(); });
  } else {
    dragon = new Dragon(innerWidth - 70, 200, 1.57, scale() * 0.9);
    dragon.sleep = 1; dragon.fold = 1; dragon.nextBreath = 1e9; dragon.maxBend = 2 * Math.PI / (N - 1);
  }
  resize(true); wipe();
  last = performance.now(); raf = requestAnimationFrame(loop);

  function stop() {                                          // the web world ends: everything is removed
    if (ENDED) return; ENDED = true;
    document.querySelectorAll('.dw-close').forEach(function (xe) { xe.parentNode.removeChild(xe); });
    cancelAnimationFrame(raf);
    LISTEN.forEach(function (l) { window.removeEventListener(l[0], l[1], l[2]); });
    try { var lc = gl && gl.getExtension('WEBGL_lose_context'); if (lc) lc.loseContext(); } catch (e) {}
    if (cv.parentNode) cv.parentNode.removeChild(cv); if (fig.parentNode) fig.parentNode.removeChild(fig);
    if (OPTS.onEnd) OPTS.onEnd();
  }
  return { stop: stop };
