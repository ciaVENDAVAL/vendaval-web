"""Builds the dragon's world from game.js + the fluid engine in src/fluid-dragon.js.
   python3 tools/dragon-world/build.py              -> src/dragon-world.js (the website version, loaded by fluid-dragon.js)
   python3 tools/dragon-world/build.py --offline F   -> also the standalone offline page F (everything in one .html)
   Pictures are embedded from the .json files here (boat and unicycle from the logo, masks from the Chimera Opera,
   moon photo (free), sun (NASA), Imaginary Friend cut-out from the website photo amigui-7)."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
os.chdir(HERE)
import json, re
src=open(os.path.join(ROOT,'src','fluid-dragon.js')).read()
a=src.index('  /* ---------- WebGL fluid ---------- */'); b=src.index("  var mode = 'idle'")
eng=src[a:b]
# drop the hook for other toys
s0=eng.index('  // other toys can stir the fluid'); s1=eng.index('  /* ---------- the dragon: a chain')
eng=eng[:s0]+eng[s1:]
def rep(x,y):
    global eng
    assert eng.count(x)==1,x; eng=eng.replace(x,y)
rep("    var F = this.F, s = this.size, t = this.t, side = this.side,","    var self = this, F = this.F, s = this.size, t = this.t, side = this.side,")
rep("flap = Math.sin(t * 5.5 + phase), sp = span * (0.78 + 0.22 * flap) * s;",
    "fo = self.fold || 0, flap = Math.sin(t * (5.5 - 4 * fo) + phase) * (1 - 0.75 * fo), sp = span * (1 - 0.62 * fo) * (0.78 + 0.22 * flap) * s;")
rep("    c.fillStyle = C.eye; c.shadowColor = C.eye; c.shadowBlur = 6 * s * DPR;",
    "    if (self.sleep) { c.strokeStyle = C.dark; c.lineWidth = 1.2; c.beginPath(); c.arc(13, -6.5, 2.6, 0.3, 2.8); c.stroke(); } else {\n    c.fillStyle = C.eye; c.shadowColor = C.eye; c.shadowBlur = 6 * s * DPR;")
rep("c.ellipse(13.4, -5, 0.6, 1.6, 0, 0, 6.3); c.fill();","c.ellipse(13.4, -5, 0.6, 1.6, 0, 0, 6.3); c.fill(); }")
rep("""      b.x = a.x + ex / d * L; b.y = a.y + ey / d * L;""", """      if (this.maxBend) {                                  // a joint can't fold tighter than maxBend
        var pa = i === 1 ? this.ang + Math.PI : Math.atan2(a.y - this.p[i - 2].y, a.x - this.p[i - 2].x);
        var ca = Math.atan2(ey, ex), df = Math.atan2(Math.sin(ca - pa), Math.cos(ca - pa));
        if (Math.abs(df) > this.maxBend) { ca = pa + (df > 0 ? 1 : -1) * this.maxBend; ex = Math.cos(ca); ey = Math.sin(ca); d = 1; }
      }
      b.x = a.x + ex / d * L; b.y = a.y + ey / d * L;""")
rep("uniform float uBg,uTime,uAspect;", "uniform float uBg,uTime,uAspect,uDay,uSun;uniform vec4 uMoon;uniform sampler2D uMoonT,uSunT;")
rep("vec3 deep=mix(vec3(.0,.035,.09),vec3(.0,.16,.26),vUv.y);", "vec3 deep=mix(mix(vec3(.0,.035,.09),vec3(.0,.16,.26),vUv.y),mix(vec3(.04,.3,.46),vec3(.4,.7,.84),vUv.y),uDay);")
rep("vec4 o=vec4(water,1.)*uBg;", "water+=vec3(.25,.35,.3)*c*uDay*.35;"
    "vec2 mp=(vUv-uMoon.xy)*vec2(uAspect,1.);float md=length(mp)/max(uMoon.z,.001);vec2 mq=mp/max(uMoon.z,.001);"
    "float disc=smoothstep(1.,.96,md);"
    "vec2 tc=clamp(vec2(.5+mq.x*.49,.5-mq.y*.49),0.,1.);vec3 moonC=min(texture2D(uMoonT,tc).rgb*1.1,1.);"
    "vec2 tw=tc+.011*uSun*(1.-smoothstep(.7,.95,md))*vec2(sin(tc.y*23.+uTime*.9)+sin((tc.x+tc.y)*31.-uTime*1.3),cos(tc.x*19.-uTime*.8)+sin((tc.x-tc.y)*27.+uTime*1.1));"
    "float boil=1.12+.14*sin(tc.x*57.+uTime*2.1)*sin(tc.y*61.-uTime*1.7)+.06*sin((tc.x-tc.y)*90.+uTime*3.);"
    "vec3 sunC=min(texture2D(uSunT,clamp(tw,0.,1.)).rgb*boil+vec3(.06,.04,0.),1.);vec3 bodyC=mix(moonC,sunC,uSun);"
    "float halo=exp(-max(md-1.,0.)*mix(2.6,1.1,uSun))*mix(.32,.8,uSun)*(1.-disc);"
    "water=mix(water,bodyC,disc*uMoon.w)+mix(vec3(.5,.66,.82),vec3(1.,.6,.25),uSun)*halo*uMoon.w;"
    "float pa=atan(mq.y,mq.x);float pf=max(0.,sin(pa*7.+uTime*.35)*sin(pa*3.-uTime*.23+1.)*sin(pa*13.+uTime*.6));pf*=pf;"
    "float prom=pf*smoothstep(1.06+.42*pf,.98,md)*smoothstep(.95,1.,md)*(.75+.25*sin(uTime*4.+pa*9.));"
    "water=mix(water,vec3(1.,.36,.06),clamp(prom*1.6,0.,.85)*uSun*uMoon.w);"
    "vec4 o=vec4(water,1.)*uBg;")
rep("gl.uniform1f(u.uAspect, cv.width / cv.height);", "gl.uniform1f(u.uAspect, cv.width / cv.height);\n    gl.uniform4f(u.uMoon, SKY.x / innerWidth, 1 - SKY.y / innerHeight, SKY.r / innerHeight, SKY.vis); gl.uniform1f(u.uDay, SKY.day); gl.uniform1f(u.uSun, SKY.sun);\n    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, SKYTEX.moon); gl.uniform1i(u.uMoonT, 2);\n    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, SKYTEX.sun); gl.uniform1i(u.uSunT, 3);")
rep("    c.shadowColor = C.glow; c.shadowBlur = 14 * s * DPR;\n    c.fillStyle = C.body; c.fill();", "    c.shadowColor = C.glow; c.shadowBlur = 14 * s * DPR * (1 - 0.6 * SKY.day);\n    c.fillStyle = bodyFill(c, F); c.fill();")
rep("    // skull and snout\n", "    // skull and snout, lit from the moon or the sun\n    var Ld = lightAt(h.x, h.y);\n    if (Ld) c.fillStyle = shadeGrad(c, 12, -2, Ld.x * h.fx + Ld.y * h.fy, -(Ld.x * h.nx + Ld.y * h.ny) * (sq < 0 ? -1 : 1), 24, Ld);\n")
rep("    var dpr = DPR = Math.min(window.devicePixelRatio || 1, 1.5);", "    var dpr = DPR = Math.min(window.devicePixelRatio || 1, LOWQ ? 1 : 1.5);")
rep("    var s = res(small ? 112 : 144), d = res(small ? 640 : 1024);", "    var s = res(LOWQ ? 96 : small ? 112 : 144), d = res(LOWQ ? 448 : small ? 640 : 1024);")
game=open('game.js').read().replace('__BOAT__',open('boat.json').read()).replace('__SKY__',open('sky.json').read()).replace('__MASKS__',open('masks.json').read()).replace('__UNI__',open('uni.json').read()).replace('__FRIEND__',open('friend.json').read()).replace('__LOGO__',open('logo.json').read())
game=game.replace("  last = performance.now(); raf = requestAnimationFrame(loop);","  if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }")
html='''<!DOCTYPE html>
<html lang="ca">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="theme-color" content="#000b18">
<title>VENDAVAL · el drac i la barca</title>
<style>
html,body{margin:0;height:100%;overflow:hidden;background:radial-gradient(ellipse at 50% 0,#0a5a78,#00203a 60%,#000b18);
  touch-action:none;overscroll-behavior:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
.fluid-dragon{position:fixed;inset:0;width:100%;height:100%;display:block}
#fs{position:fixed;left:10px;top:10px;z-index:3;width:38px;height:38px;border:0;border-radius:50%;background:rgba(255,255,255,.12);
  color:rgba(255,255,255,.7);font:20px/38px system-ui,sans-serif;padding:0;cursor:pointer}
</style>
</head>
<body>
<canvas class="fluid-dragon" id="cv" aria-hidden="true"></canvas>
<canvas class="fluid-dragon" id="fig" aria-hidden="true"></canvas>
<button id="fs" aria-label="Pantalla completa" title="Pantalla completa">&#x26F6;</button>
<script>
/* VENDAVAL · el drac i la barca — www.VENDAVAL.cat. Works offline: everything is in this one file. */
(function () {
  'use strict';
  function world(OPTS) {
    var WEB = false, cv = document.getElementById('cv'), fig = document.getElementById('fig'), c2 = fig.getContext('2d'), DPR = 1;
'''+eng+game+'''  }
  world({});
})();
</script>
</body>
</html>
'''
off = sys.argv[sys.argv.index('--offline') + 1] if '--offline' in sys.argv else None
if off: open(off, 'w').write(html)
# the web version: window.DragonWorld.start(...) is called by fluid-dragon.js when a long press goes on after the dragon hatched
web = """/* VENDAVAL · the world of the fire dragon (long press on the page, keep holding after the dragon hatches).
   Built by tools/dragon-world/build.py from tools/dragon-world/game.js and the fluid engine in src/fluid-dragon.js: don't edit by hand. */
(function () {
  'use strict';
  var running = null;
  var css = document.createElement('style');
  css.textContent = '.dw-layer{position:fixed;inset:0;width:100%;height:100%;z-index:9999;display:block;touch-action:none;opacity:0;transition:opacity .35s ease}' +
    '.dw-layer.dw-fig{z-index:10000;pointer-events:none}.dw-layer.fading{transition:opacity 1.2s ease}' +
    '.dw-fig.nogl{background:radial-gradient(ellipse at 50% 0,#0a5a78,#00203a 60%,#000b18)}html.fluid-game .squid,html.fluid-game .toys{display:none!important}' +
    '.dw-close{position:fixed;bottom:calc(14px + env(safe-area-inset-bottom,0px));right:calc(14px + env(safe-area-inset-right,0px));opacity:.5;z-index:10001;width:40px;height:40px;border-radius:50%;border:2px solid #fff;background:rgba(8,47,64,.85);color:#fff;display:grid;place-items:center;cursor:pointer;padding:0;transition:opacity .3s}' +
    '.dw-fs{bottom:auto;right:auto;top:calc(12px + env(safe-area-inset-top,0px));left:calc(12px + env(safe-area-inset-left,0px));background:none!important;border:0!important}' +
    '.dw-close:hover,.dw-close:focus-visible{opacity:.85}.dw-close:focus-visible{outline:3px solid #f4b740;outline-offset:3px}';
  document.head.appendChild(css);
  function world(OPTS) {
    var WEB = true, cv = document.createElement('canvas'), fig = document.createElement('canvas'), DPR = 1;
    cv.className = 'dw-layer'; fig.className = 'dw-layer dw-fig'; cv.setAttribute('aria-hidden', 'true'); fig.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv); document.body.appendChild(fig);
    var c2 = fig.getContext('2d');
    requestAnimationFrame(function () { cv.style.opacity = fig.style.opacity = '1'; setTimeout(function () { cv.classList.add('fading'); fig.classList.add('fading'); }, 400); });
""" + eng + game + """  }
  window.DragonWorld = {
    start: function (o) {
      if (running) return;
      document.documentElement.classList.add('fluid-game');
      var end = o.onEnd;
      o.web = true;
      o.onEnd = function () { running = null; document.documentElement.classList.remove('fluid-game'); try { document.dispatchEvent(new CustomEvent('fluiddragon:end')); } catch (e) {} if (end) end(); };
      running = world(o);
    },
    get active() { return !!running; }
  };
})();
"""
open(os.path.join(ROOT, 'src', 'dragon-world.js'), 'w').write(web)
print(len(html), len(web))
