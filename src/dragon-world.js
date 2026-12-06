/* VENDAVAL · the world of the fire dragon (long press on the page, keep holding after the dragon hatches).
   Built by tools/dragon-world/build.py from tools/dragon-world/game.js and the fluid engine in src/fluid-dragon.js: don't edit by hand. */
(function () {
  'use strict';
  var running = null;
  var css = document.createElement('style');
  css.textContent = '.dw-layer{position:fixed;inset:0;width:100%;height:100%;z-index:9999;display:block;touch-action:none;opacity:0;transition:opacity .35s ease}' +
    '.dw-layer.dw-fig{z-index:10000;pointer-events:none}.dw-layer.fading{transition:opacity 1.2s ease}' +
    '.dw-fig.nogl{background:radial-gradient(ellipse at 50% 0,#0a5a78,#00203a 60%,#000b18)}html.fluid-game .squid,html.fluid-game .toys{display:none!important}' +
    '.dw-close{position:fixed;top:calc(12px + env(safe-area-inset-top,0px));right:calc(12px + env(safe-area-inset-right,0px));z-index:10001;width:52px;height:52px;border-radius:50%;border:2px solid #fff;background:rgba(8,47,64,.85);color:#fff;display:grid;place-items:center;cursor:pointer;padding:0;transition:opacity .3s}' +
    '.dw-close:hover,.dw-close:focus-visible{background:#b33d1c}.dw-close:focus-visible{outline:3px solid #f4b740;outline-offset:3px}';
  document.head.appendChild(css);
  function world(OPTS) {
    var WEB = true, cv = document.createElement('canvas'), fig = document.createElement('canvas'), DPR = 1;
    cv.className = 'dw-layer'; fig.className = 'dw-layer dw-fig'; cv.setAttribute('aria-hidden', 'true'); fig.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv); document.body.appendChild(fig);
    var c2 = fig.getContext('2d');
    requestAnimationFrame(function () { cv.style.opacity = fig.style.opacity = '1'; setTimeout(function () { cv.classList.add('fading'); fig.classList.add('fading'); }, 400); });
  /* ---------- WebGL fluid ---------- */
  var NOGL = false, gl, ext, P = {}, vel, dye, divg, curlT, pres, ready = false, failed = false, MULTI = 0;
  var VS = 'precision highp float;attribute vec2 aPosition;varying vec2 vUv,vL,vR,vT,vB;uniform vec2 texelSize;' +
    'void main(){vUv=aPosition*.5+.5;vL=vUv-vec2(texelSize.x,0.);vR=vUv+vec2(texelSize.x,0.);vT=vUv+vec2(0.,texelSize.y);vB=vUv-vec2(0.,texelSize.y);gl_Position=vec4(aPosition,0.,1.);}';
  // highp where the phone has it: Mali/PowerVR GPUs really compute mediump with 10 bits (blocky, smeared or stuck fluid)
  var H = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\nprecision highp sampler2D;\n#else\nprecision mediump float;\nprecision mediump sampler2D;\n#endif\nvarying highp vec2 vUv,vL,vR,vT,vB;';
  var HH = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nprecision mediump sampler2D;varying highp vec2 vUv,vL,vR,vT,vB;';
  var FS = {
    clear: H + 'uniform sampler2D uTexture;uniform float value;void main(){gl_FragColor=value*texture2D(uTexture,vUv);}',
    // dye: rgb = fire (shown as pure glowing hue), a = water (shown as light blue-green swirls). They never mix into grey.
    display: HH + 'uniform sampler2D uTexture,uVelocity;uniform float uBg,uTime,uAspect,uDay,uSun;uniform vec4 uMoon;uniform sampler2D uMoonT,uSunT;' +
      'float caustic(vec2 uv,float t){vec2 p=uv*6.28318-250.;vec2 i=p;float c=1.;' +
      'for(int n=0;n<4;n++){float tt=t*(1.-(3.5/float(n+1)));i=p+vec2(cos(tt-i.x)+sin(tt+i.y),sin(tt-i.y)+cos(tt+i.x));' +
      'c+=1./length(vec2(p.x/(sin(i.x+tt)/.005),p.y/(cos(i.y+tt)/.005)));}c/=4.;c=1.17-pow(c,1.4);return pow(abs(c),8.);}' +
      'void main(){vec4 d=max(texture2D(uTexture,vUv),0.);vec2 v=texture2D(uVelocity,vUv).xy;float w=d.a;' +
      'vec2 q=vec2(vUv.x*uAspect,vUv.y)/max(uAspect,1.)*.95+v*.00035;float c=clamp(caustic(clamp(q,0.,1.),uTime*.35+23.),0.,1.);' +
      'vec3 deep=mix(mix(vec3(.0,.035,.09),vec3(.0,.16,.26),vUv.y),mix(vec3(.04,.3,.46),vec3(.4,.7,.84),vUv.y),uDay);vec3 water=deep+vec3(.2,.55,.6)*c*.55;' +
      'float ws=smoothstep(0.,1.2,w);water=mix(water,vec3(.08,.5,.62)+vec3(.55,.85,.9)*smoothstep(.9,2.6,w)*.5,ws*.65);' +
      'water+=vec3(.25,.35,.3)*c*uDay*.35;vec2 mp=(vUv-uMoon.xy)*vec2(uAspect,1.);float md=length(mp)/max(uMoon.z,.001);vec2 mq=mp/max(uMoon.z,.001);float disc=smoothstep(1.,.96,md);vec2 tc=clamp(vec2(.5+mq.x*.49,.5-mq.y*.49),0.,1.);vec3 moonC=min(texture2D(uMoonT,tc).rgb*1.1,1.);vec2 tw=tc+.011*uSun*(1.-smoothstep(.7,.95,md))*vec2(sin(tc.y*23.+uTime*.9)+sin((tc.x+tc.y)*31.-uTime*1.3),cos(tc.x*19.-uTime*.8)+sin((tc.x-tc.y)*27.+uTime*1.1));float boil=1.12+.14*sin(tc.x*57.+uTime*2.1)*sin(tc.y*61.-uTime*1.7)+.06*sin((tc.x-tc.y)*90.+uTime*3.);vec3 sunC=min(texture2D(uSunT,clamp(tw,0.,1.)).rgb*boil+vec3(.06,.04,0.),1.);vec3 bodyC=mix(moonC,sunC,uSun);float halo=exp(-max(md-1.,0.)*mix(2.6,1.1,uSun))*mix(.32,.8,uSun)*(1.-disc);water=mix(water,bodyC,disc*uMoon.w)+mix(vec3(.5,.66,.82),vec3(1.,.6,.25),uSun)*halo*uMoon.w;float pa=atan(mq.y,mq.x);float pf=max(0.,sin(pa*7.+uTime*.35)*sin(pa*3.-uTime*.23+1.)*sin(pa*13.+uTime*.6));pf*=pf;float prom=pf*smoothstep(1.06+.42*pf,.98,md)*smoothstep(.95,1.,md)*(.75+.25*sin(uTime*4.+pa*9.));water=mix(water,vec3(1.,.36,.06),clamp(prom*1.6,0.,.85)*uSun*uMoon.w);vec4 o=vec4(water,1.)*uBg;float wa=ws*.5*(1.-uBg);o=vec4(vec3(.1,.58,.72)*wa,wa)+(1.-wa)*o;' +
      'vec3 f=d.rgb;float m=max(f.r,max(f.g,f.b));vec3 hue=f/max(m,.0001);hue=mix(hue,vec3(1.,.96,.82),smoothstep(1.1,3.,m));' +
      'float fa=smoothstep(0.,.75,m);o=vec4(hue*fa,fa)+(1.-fa)*o;o.rgb+=hue*smoothstep(.3,2.,m)*.12*uBg;gl_FragColor=o;}',
    splat: H + 'uniform sampler2D uTarget;uniform float aspectRatio,radius;uniform vec4 color;uniform vec2 point;' +
      'void main(){vec2 p=vUv-point;p.x*=aspectRatio;gl_FragColor=texture2D(uTarget,vUv)+exp(-dot(p,p)/radius)*color;}',
    // up to 24 splats in one pass (the dragon's body): uP = x, y, radius; uC = colour or velocity
    multi: H + 'uniform sampler2D uTarget;uniform float aspectRatio;uniform int uN;uniform vec4 uP[24];uniform vec4 uC[24];' +
      'void main(){vec4 a=texture2D(uTarget,vUv);for(int i=0;i<24;i++){if(i>=uN)break;vec2 p=vUv-uP[i].xy;p.x*=aspectRatio;a+=exp(-dot(p,p)/uP[i].z)*uC[i];}gl_FragColor=a;}',
    advection: H + 'uniform sampler2D uVelocity,uSource;uniform highp vec2 texelSize;uniform float dt;uniform vec4 dissipation;' +
      'void main(){vec2 c=vUv-dt*texture2D(uVelocity,vUv).xy*texelSize;gl_FragColor=texture2D(uSource,c)/(1.+dissipation*dt);}',
    divergence: H + 'uniform sampler2D uVelocity;void main(){float L=texture2D(uVelocity,vL).x,R=texture2D(uVelocity,vR).x,T=texture2D(uVelocity,vT).y,B=texture2D(uVelocity,vB).y;' +
      'vec2 C=texture2D(uVelocity,vUv).xy;if(vL.x<0.)L=-C.x;if(vR.x>1.)R=-C.x;if(vT.y>1.)T=-C.y;if(vB.y<0.)B=-C.y;gl_FragColor=vec4(.5*(R-L+T-B),0.,0.,1.);}',
    curl: H + 'uniform sampler2D uVelocity;void main(){float L=texture2D(uVelocity,vL).y,R=texture2D(uVelocity,vR).y,T=texture2D(uVelocity,vT).x,B=texture2D(uVelocity,vB).x;' +
      'gl_FragColor=vec4(.5*(R-L-T+B),0.,0.,1.);}',
    vorticity: H + 'uniform sampler2D uVelocity,uCurl;uniform float curl,dt;void main(){float L=texture2D(uCurl,vL).x,R=texture2D(uCurl,vR).x,T=texture2D(uCurl,vT).x,B=texture2D(uCurl,vB).x,C=texture2D(uCurl,vUv).x;' +
      'vec2 f=.5*vec2(abs(T)-abs(B),abs(R)-abs(L));f/=length(f)+.0001;f*=curl*C;f.y*=-1.;vec2 v=texture2D(uVelocity,vUv).xy+f*dt;gl_FragColor=vec4(clamp(v,-1000.,1000.),0.,1.);}',
    pressure: H + 'uniform sampler2D uPressure,uDivergence;void main(){float L=texture2D(uPressure,vL).x,R=texture2D(uPressure,vR).x,T=texture2D(uPressure,vT).x,B=texture2D(uPressure,vB).x;' +
      'gl_FragColor=vec4((L+R+B+T-texture2D(uDivergence,vUv).x)*.25,0.,0.,1.);}',
    gradient: H + 'uniform sampler2D uPressure,uVelocity;void main(){float L=texture2D(uPressure,vL).x,R=texture2D(uPressure,vR).x,T=texture2D(uPressure,vT).x,B=texture2D(uPressure,vB).x;' +
      'vec2 v=texture2D(uVelocity,vUv).xy-vec2(R-L,T-B);gl_FragColor=vec4(v,0.,1.);}'
  };

  function init() {
    if (ready || failed) return ready;
    try {
      var opts = { alpha: true, depth: false, stencil: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false };
      gl = cv.getContext('webgl2', opts);
      var gl2 = !!gl;
      if (!gl) gl = cv.getContext('webgl', opts) || cv.getContext('experimental-webgl', opts);
      if (!gl) throw 'no webgl';
      var half, linear;
      if (gl2) { gl.getExtension('EXT_color_buffer_float'); linear = true; half = gl.HALF_FLOAT; }
      else { var hf = gl.getExtension('OES_texture_half_float'); if (!hf) throw 'no half float'; half = hf.HALF_FLOAT_OES; linear = !!gl.getExtension('OES_texture_half_float_linear'); }
      var fmt = function (i, f) {
        if (!gl2) return testFmt(gl.RGBA, gl.RGBA, half) ? { i: gl.RGBA, f: gl.RGBA } : null;
        if (testFmt(i, f, half)) return { i: i, f: f };
        if (i === gl.R16F) return fmt(gl.RG16F, gl.RG);
        if (i === gl.RG16F) return fmt(gl.RGBA16F, gl.RGBA);
        return null;
      };
      ext = { half: half, filter: linear ? gl.LINEAR : gl.NEAREST,
        rgba: fmt(gl2 ? gl.RGBA16F : gl.RGBA, gl.RGBA), rg: fmt(gl2 ? gl.RG16F : gl.RGBA, gl2 ? gl.RG : gl.RGBA), r: fmt(gl2 ? gl.R16F : gl.RGBA, gl2 ? gl.RED : gl.RGBA) };
      if (!ext.rgba || !ext.rg || !ext.r) throw 'no render format';
      var vs = compile(gl.VERTEX_SHADER, VS);
      for (var k in FS) {
        if (k === 'multi' && gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) < 64) continue;
        try { P[k] = program(vs, FS[k]); } catch (e) { if (k !== 'multi') throw e; }
      }
      MULTI = P.multi ? 24 : 0;
      var vb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW);
      var ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(0);
      resize(true);
      ready = true;
    } catch (e) {
      // no WebGL (or blocked, e.g. Chrome after a graphics crash): the dragon still appears, without the fluid;
      // the water is a plain gradient behind it
      failed = true; NOGL = true; ready = true; fig.classList.add('nogl');
      if (window.console) console.info('fluid dragon without fluid:', e);
      resize(true);
    }
    return ready;
  }
  function testFmt(i, f, t) {
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, i, 4, 4, 0, f, t, null);
    var fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.deleteFramebuffer(fb); gl.deleteTexture(tex);
    return ok;
  }
  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(s);
    return s;
  }
  function program(vs, fs) {
    var p = gl.createProgram();
    gl.attachShader(p, vs); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'aPosition');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw gl.getProgramInfoLog(p);
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var name = gl.getActiveUniform(p, i).name; u[name.replace('[0]', '')] = gl.getUniformLocation(p, name); }
    return { p: p, u: u };
  }
  function use(pr) { gl.useProgram(pr.p); return pr.u; }
  function fbo(w, h, f, filter) {
    gl.activeTexture(gl.TEXTURE0);
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, f.i, w, h, 0, f.f, ext.half, null);
    var fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { fb: fb, w: w, h: h, attach: function (id) { gl.activeTexture(gl.TEXTURE0 + id); gl.bindTexture(gl.TEXTURE_2D, tex); return id; } };
  }
  function dbl(w, h, f, filter) {
    var a = fbo(w, h, f, filter), b = fbo(w, h, f, filter);
    return { w: w, h: h, tx: 1 / w, ty: 1 / h, read: a, write: b, swap: function () { var t = this.read; this.read = this.write; this.write = t; } };
  }
  function res(r) {
    var w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, a = w / h; if (a < 1) a = 1 / a;
    var lo = Math.round(r), hi = Math.round(r * a);
    return w > h ? { w: hi, h: lo } : { w: lo, h: hi };
  }
  function resize(force) {
    var dpr = DPR = Math.min(window.devicePixelRatio || 1, LOWQ ? 1 : 1.5);
    var w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    if (!force && cv.width === w && cv.height === h) return;
    cv.width = fig.width = w; cv.height = fig.height = h;
    if (NOGL) { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } return; }
    var small = Math.min(innerWidth, innerHeight) < 600;
    var s = res(LOWQ ? 96 : small ? 112 : 144), d = res(LOWQ ? 448 : small ? 640 : 1024);
    vel = dbl(s.w, s.h, ext.rg, ext.filter);
    dye = dbl(d.w, d.h, ext.rgba, ext.filter);
    divg = fbo(s.w, s.h, ext.r, gl.NEAREST);
    curlT = fbo(s.w, s.h, ext.r, gl.NEAREST);
    pres = dbl(s.w, s.h, ext.r, gl.NEAREST);
  }
  function blit(t) {
    if (t) { gl.viewport(0, 0, t.w, t.h); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); }
    else { gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
  }

  var DIS = { fire: 2, water: 0.5, vel: 0.25 }, BG = 0, BG_TO = 0, T0 = performance.now();
  function step(dt) {
    if (NOGL) return;
    gl.disable(gl.BLEND);
    var u = use(P.curl); gl.uniform2f(u.texelSize, vel.tx, vel.ty); gl.uniform1i(u.uVelocity, vel.read.attach(0)); blit(curlT);
    u = use(P.vorticity); gl.uniform2f(u.texelSize, vel.tx, vel.ty); gl.uniform1i(u.uVelocity, vel.read.attach(0)); gl.uniform1i(u.uCurl, curlT.attach(1));
    gl.uniform1f(u.curl, 22); gl.uniform1f(u.dt, dt); blit(vel.write); vel.swap();
    u = use(P.divergence); gl.uniform2f(u.texelSize, vel.tx, vel.ty); gl.uniform1i(u.uVelocity, vel.read.attach(0)); blit(divg);
    u = use(P.clear); gl.uniform1i(u.uTexture, pres.read.attach(0)); gl.uniform1f(u.value, 0.8); blit(pres.write); pres.swap();
    u = use(P.pressure); gl.uniform2f(u.texelSize, vel.tx, vel.ty); gl.uniform1i(u.uDivergence, divg.attach(0));
    for (var i = 0; i < 20; i++) { gl.uniform1i(u.uPressure, pres.read.attach(1)); blit(pres.write); pres.swap(); }
    u = use(P.gradient); gl.uniform2f(u.texelSize, vel.tx, vel.ty); gl.uniform1i(u.uPressure, pres.read.attach(0)); gl.uniform1i(u.uVelocity, vel.read.attach(1)); blit(vel.write); vel.swap();
    u = use(P.advection); gl.uniform2f(u.texelSize, vel.tx, vel.ty);
    var vid = vel.read.attach(0); gl.uniform1i(u.uVelocity, vid); gl.uniform1i(u.uSource, vid);
    gl.uniform1f(u.dt, dt); gl.uniform4f(u.dissipation, DIS.vel, DIS.vel, DIS.vel, DIS.vel); blit(vel.write); vel.swap();
    gl.uniform1i(u.uVelocity, vel.read.attach(0)); gl.uniform1i(u.uSource, dye.read.attach(1));
    gl.uniform4f(u.dissipation, DIS.fire, DIS.fire, DIS.fire, DIS.water); blit(dye.write); dye.swap();
  }
  function render(now) {
    if (NOGL) return;
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    var u = use(P.display);
    gl.uniform1i(u.uTexture, dye.read.attach(0)); gl.uniform1i(u.uVelocity, vel.read.attach(1));
    gl.uniform1f(u.uBg, BG); gl.uniform1f(u.uTime, (now - T0) / 1000); gl.uniform1f(u.uAspect, cv.width / cv.height);
    gl.uniform4f(u.uMoon, SKY.x / innerWidth, 1 - SKY.y / innerHeight, SKY.r / innerHeight, SKY.vis); gl.uniform1f(u.uDay, SKY.day); gl.uniform1f(u.uSun, SKY.sun);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, SKYTEX.moon); gl.uniform1i(u.uMoonT, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, SKYTEX.sun); gl.uniform1i(u.uSunT, 3);
    blit(null);
  }

  /* splats are queued in screen pixels, then drawn: x, y, radius px, colour [r,g,b,water], velocity px/s */
  var Q = [];
  function put(x, y, r, col, vx, vy) { Q.push([x, y, r, col, vx || 0, vy || 0]); }
  function flush() {
    if (NOGL) { Q = []; return; }
    if (!Q.length) return;
    var asp = cv.width / cv.height, ih = innerHeight;
    var pts = Q.map(function (s) { return [s[0] / innerWidth, 1 - s[1] / ih, (s[2] / ih) * (s[2] / ih), s[3], s[4] / innerWidth * vel.w, -s[5] / ih * vel.h]; });
    Q = [];
    if (MULTI) {
      for (var i = 0; i < pts.length; i += MULTI) {
        var g = pts.slice(i, i + MULTI), PP = [], CV = [], CD = [];
        g.forEach(function (s) { PP.push(s[0], s[1], s[2], 0); CV.push(s[4], s[5], 0, 0); CD.push(s[3][0], s[3][1], s[3][2], s[3][3]); });
        var u = use(P.multi);
        gl.uniform1f(u.aspectRatio, asp); gl.uniform1i(u.uN, g.length); gl.uniform4fv(u.uP, PP);
        gl.uniform4fv(u.uC, CV); gl.uniform1i(u.uTarget, vel.read.attach(0)); blit(vel.write); vel.swap();
        gl.uniform4fv(u.uC, CD); gl.uniform1i(u.uTarget, dye.read.attach(0)); blit(dye.write); dye.swap();
      }
    } else {
      pts.forEach(function (s) {
        var u = use(P.splat);
        gl.uniform1f(u.aspectRatio, asp); gl.uniform2f(u.point, s[0], s[1]); gl.uniform1f(u.radius, s[2]);
        gl.uniform4f(u.color, s[4], s[5], 0, 0); gl.uniform1i(u.uTarget, vel.read.attach(0)); blit(vel.write); vel.swap();
        gl.uniform4f(u.color, s[3][0], s[3][1], s[3][2], s[3][3]); gl.uniform1i(u.uTarget, dye.read.attach(0)); blit(dye.write); dye.swap();
      });
    }
  }
  function wipe() {
    if (NOGL) return;
    var u = use(P.clear); gl.uniform1f(u.value, 0);
    [vel, dye, pres].forEach(function (d) { gl.uniform1i(u.uTexture, d.read.attach(0)); blit(d.write); d.swap(); });
  }
  function fire(h, k) {                                        // hue 0 (red) … 55 (yellow) → [r,g,b,0] * k
    h = Math.max(0, Math.min(60, h)) / 60;
    return [k, k * (0.12 + 0.88 * h), k * 0.06 * h, 0];
  }
  function water(k) { return [0, 0, 0, k]; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  /* ---------- the dragon: a chain of points pulled by its head ---------- */
  var N = 26;
  function Dragon(x, y, ang, size) {
    this.p = []; this.size = size; this.ang = ang; this.t = 0; this.breath = 0; this.nextBreath = 1.2; this.live = true;
    this.side = 1; this.sideT = 1; this.jaw = 0.1; this.k = 0; this.center = null; this.F = null;
    for (var i = 0; i < N; i++) this.p.push({ x: x - Math.cos(ang) * i * 3, y: y - Math.sin(ang) * i * 3 });
  }
  Dragon.prototype.seg = function () { return 9 * this.size; };
  Dragon.prototype.moveHead = function (x, y) {
    var h = this.p[0], dx = x - h.x, dy = y - h.y;
    if (dx || dy) this.ang = Math.atan2(dy, dx);
    h.x = x; h.y = y;
    var L = this.seg();
    for (var i = 1; i < N; i++) {
      var a = this.p[i - 1], b = this.p[i], ex = b.x - a.x, ey = b.y - a.y, d = Math.hypot(ex, ey) || 1;
      if (this.maxBend) {                                  // a joint can't fold tighter than maxBend
        var pa = i === 1 ? this.ang + Math.PI : Math.atan2(a.y - this.p[i - 2].y, a.x - this.p[i - 2].x);
        var ca = Math.atan2(ey, ex), df = Math.atan2(Math.sin(ca - pa), Math.cos(ca - pa));
        if (Math.abs(df) > this.maxBend) { ca = pa + (df > 0 ? 1 : -1) * this.maxBend; ex = Math.cos(ca); ey = Math.sin(ca); d = 1; }
      }
      b.x = a.x + ex / d * L; b.y = a.y + ey / d * L;
    }
  };
  /* The dragon is drawn twice each frame:
     draw()  feeds the fluid: fire breath from the mouth, embers from the tail, swirls of fire/water in its wake,
             and a push on the water from the body (no dye from the body, so the fluid never hides its shape);
     paint() draws the figure itself, sharp, on the 2D canvas above the fluid: red snake body with a pale belly,
             spines along the back, two ragged bat wings, four small legs, horned head with an opening jaw, whip tail.
     Side view: "side" says which way the back faces; when it must change, the dragon rolls over smoothly. */
  var C = { body: '#b3302a', dark: '#6e1813', belly: '#f2a676', wing: 'rgba(190,52,36,.86)', wingFar: 'rgba(112,26,20,.9)',
            horn: '#efd3a8', eye: '#ffd84d', glow: 'rgba(255,110,30,.75)' };
  Dragon.prototype.frame = function (dt) {                // per-point frames + which side is the back
    var p = this.p, s = this.size, t = this.t, F = [], i;
    for (i = 0; i < N; i++) {
      var a = p[Math.max(i - 1, 0)], b = p[Math.min(i + 1, N - 1)];
      var fx = a.x - b.x, fy = a.y - b.y, fl = Math.hypot(fx, fy) || 1; fx /= fl; fy /= fl;   // forward (towards the head)
      var u = i / (N - 1);
      var w = u < 0.2 ? 0.55 + 0.45 * u / 0.2 : Math.max(0.05, 1 - 0.95 * Math.pow((u - 0.2) / 0.8, 0.8));
      var nx = -fy, ny = fx, ripple = Math.sin(t * 6 - i * 0.5) * 3 * s * (0.3 + u);
      F.push({ x: p[i].x + nx * ripple, y: p[i].y + ny * ripple, fx: fx, fy: fy, nx: nx, ny: ny, w: w, hw: 11.5 * s * w });
    }
    // the back faces up (or away from the finger while it coils around it), with some hysteresis
    var q = F[4], rx = 0, ry = -1;
    if (this.center) { rx = q.x - this.center.x; ry = q.y - this.center.y; var rl = Math.hypot(rx, ry) || 1; rx /= rl; ry /= rl; }
    var d = q.nx * rx + q.ny * ry;
    if (Math.abs(d) > 0.3) this.sideT = d > 0 ? 1 : -1;
    this.side += (this.sideT - this.side) * Math.min(1, dt * 5);
    this.F = F;
    return F;
  };
  Dragon.prototype.mouth = function () {                   // snout tip, in screen px
    var F = this.F, h = F[0], s = this.size, sg = this.side >= 0 ? 1 : -1;
    return { x: h.x + h.fx * 34 * s - h.nx * sg * 3 * s, y: h.y + h.fy * 34 * s - h.ny * sg * 3 * s };
  };
  Dragon.prototype.draw = function (dt, k) {               // k: overall strength (0..1)
    var s = this.size, f = dt * 60, i;
    this.t += dt; this.k = k;
    if (!this.live || k <= 0) return;
    var F = this.frame(dt), t = this.t;
    for (i = 2; i < N; i += 3) {                             // the body pushes the water (velocity only)
      var q = F[i], wave = Math.sin(t * 7 - i * 0.45) * 40 * q.w;
      put(q.x, q.y, (4 + 8 * q.w) * s, [0, 0, 0, 0], -q.fx * 25 + q.nx * wave, -q.fy * 25 + q.ny * wave);
    }
    var e1 = F[N - 1], e2 = F[N - 4];                         // embers from the tail
    put(e1.x, e1.y, 4 * s, fire(rnd(0, 30), k * 0.18 * f), -e1.fx * 60, -e1.fy * 60);
    put(e2.x, e2.y, 3 * s, fire(rnd(10, 40), k * 0.08 * f), 0, 0);
    // fire breath now and then
    this.nextBreath -= dt;
    if (this.nextBreath <= 0) { this.breath = 0.6; this.nextBreath = rnd(1.6, 3.2); }
    this.jaw += ((this.breath > 0 ? 0.5 : 0.08 + 0.05 * Math.sin(t * 3)) - this.jaw) * Math.min(1, dt * 12);
    if (this.breath > 0) {
      this.breath -= dt;
      var m = this.mouth(), h = F[0];
      for (var j = 0; j < 3; j++) put(m.x + h.fx * j * 9 * s, m.y + h.fy * j * 9 * s, (4 + j * 2.5) * s,
        fire(55 - j * 10, k * 0.5 * f), h.fx * 1100 + rnd(-150, 150), h.fy * 1100 + rnd(-150, 150));
    }
    // the wake: random swirls of fire and water beside the body
    if (Math.random() < 0.3 * f) {
      var w = F[Math.floor(rnd(3, N))], sd = Math.random() < 0.5 ? -1 : 1, off = rnd(18, 40) * s, spin = rnd(250, 550) * sd;
      put(w.x + w.nx * sd * off, w.y + w.ny * sd * off, rnd(9, 18) * s,
        Math.random() < 0.5 ? fire(rnd(0, 45), k * rnd(0.3, 0.7)) : water(k * rnd(1, 2.2)), w.fx * spin, w.fy * spin);
    }
  };

  Dragon.prototype.paint = function (c) {
    var self = this, F = this.F, s = this.size, t = this.t, side = this.side, sg = side >= 0 ? 1 : -1, i, j;
    c.save();
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.globalAlpha = Math.max(0, Math.min(1, this.k));
    c.lineJoin = c.lineCap = 'round';
    function back(q, d) { return { x: q.x + q.nx * d, y: q.y + q.ny * d }; }          // d > 0: towards the back (when side > 0)

    // ---- wings: arm bone to the wrist, four finger bones, ragged membrane between them, joined to the back
    function wing(phase, span, far) {
      var A = F[4], Z = F[10], fo = self.fold || 0, flap = Math.sin(t * (5.5 - 4 * fo) + phase) * (1 - 0.75 * fo), sp = span * (1 - 0.62 * fo) * (0.78 + 0.22 * flap) * s;
      var ux = A.nx * side, uy = A.ny * side;                    // "up" from the back; shrinks while rolling over
      function dir(a) { return { x: A.fx * Math.cos(a) + ux * Math.sin(a), y: A.fy * Math.cos(a) + uy * Math.sin(a) }; }
      var R = back(A, sg * A.hw * 0.7), Ra = back(Z, sg * Z.hw * 0.8);
      var a0 = 1.75 + 0.55 * flap + (far ? 0.25 : 0), dw = dir(a0);
      var W = { x: R.x + dw.x * 34 * sp, y: R.y + dw.y * 34 * sp }, T = [];
      for (j = 0; j < 4; j++) {
        var dj = dir(a0 + 0.55 + j * 0.42), L = (60 - j * 8) * sp;
        T.push({ x: W.x + dj.x * L, y: W.y + dj.y * L });
      }
      function scallop(P, Q) {                                     // concave edge between two finger tips, a bit torn
        var mx = (P.x + Q.x) / 2, my = (P.y + Q.y) / 2, kk = 0.32 + 0.06 * Math.sin(t * 9 + P.x * 0.05);
        c.quadraticCurveTo(mx + (W.x - mx) * kk, my + (W.y - my) * kk, Q.x, Q.y);
      }
      c.beginPath(); c.moveTo(R.x, R.y); c.lineTo(W.x, W.y); c.lineTo(T[0].x, T[0].y);
      for (j = 1; j < 4; j++) scallop(T[j - 1], T[j]);
      scallop(T[3], Ra); c.closePath();
      c.fillStyle = far ? C.wingFar : C.wing; c.fill();
      c.strokeStyle = C.dark; c.lineWidth = 2.4 * s;
      c.beginPath(); c.moveTo(R.x, R.y); c.lineTo(W.x, W.y);
      for (j = 0; j < 4; j++) { c.moveTo(W.x, W.y); c.lineTo(T[j].x, T[j].y); }
      c.stroke();
      c.lineWidth = 1.4 * s; c.beginPath();                        // claw at the wrist
      c.moveTo(W.x, W.y); c.lineTo(W.x + dw.x * 6 * s - A.fx * 2 * s, W.y + dw.y * 6 * s - A.fy * 2 * s); c.stroke();
    }
    // ---- legs: thigh, shin, three claws, paddling a little
    function leg(i0, ph, far) {
      var q = F[i0], bx = -q.nx * sg, by = -q.ny * sg;           // towards the belly
      var a = 0.5 + 0.35 * Math.sin(t * 4 + ph), H = back(q, -sg * q.hw * 0.5);
      var kx = H.x + (bx * Math.cos(a) - q.fx * Math.sin(a)) * 9 * s, ky = H.y + (by * Math.cos(a) - q.fy * Math.sin(a)) * 9 * s;
      var fx2 = kx + (bx * 0.5 + q.fx * 0.85) * 8 * s, fy2 = ky + (by * 0.5 + q.fy * 0.85) * 8 * s;
      c.strokeStyle = far ? C.dark : C.body; c.lineWidth = 4 * s;
      c.beginPath(); c.moveTo(H.x, H.y); c.lineTo(kx, ky); c.lineTo(fx2, fy2); c.stroke();
      c.strokeStyle = C.horn; c.lineWidth = 1.2 * s; c.beginPath();
      for (var m = -1; m <= 1; m++) { c.moveTo(fx2, fy2); c.lineTo(fx2 + (q.fx * 3 + bx * (2 + m * 1.5)) * s, fy2 + (q.fy * 3 + by * (2 + m * 1.5)) * s); }
      c.stroke();
    }

    wing(0.35, 1.35, true);                                      // far side first
    leg(5, 1.5, true); leg(13, 0.5, true);

    // ---- body: a ribbon through the points, glowing at the edges
    c.beginPath();
    var Lp = [], Rp = [];
    for (i = 0; i < N; i++) { Lp.push(back(F[i], F[i].hw)); Rp.push(back(F[i], -F[i].hw)); }
    var tip = F[N - 1];
    c.moveTo(Lp[0].x, Lp[0].y);
    for (i = 1; i < N - 1; i++) c.quadraticCurveTo(Lp[i].x, Lp[i].y, (Lp[i].x + Lp[i + 1].x) / 2, (Lp[i].y + Lp[i + 1].y) / 2);
    c.lineTo(tip.x - tip.fx * 4 * s, tip.y - tip.fy * 4 * s);
    for (i = N - 2; i > 0; i--) c.quadraticCurveTo(Rp[i].x, Rp[i].y, (Rp[i].x + Rp[i - 1].x) / 2, (Rp[i].y + Rp[i - 1].y) / 2);
    c.lineTo(Rp[0].x, Rp[0].y); c.closePath();
    c.shadowColor = C.glow; c.shadowBlur = 14 * s * DPR * (1 - 0.6 * SKY.day);
    c.fillStyle = bodyFill(c, F); c.fill();
    c.shadowBlur = 0;
    // pale belly with ribs
    c.strokeStyle = C.belly;
    for (i = 1; i < N - 3; i++) {
      var A1 = back(F[i], -sg * F[i].hw * 0.5), B1 = back(F[i + 1], -sg * F[i + 1].hw * 0.5);
      c.lineWidth = Math.max(1, F[i].hw * 0.75); c.beginPath(); c.moveTo(A1.x, A1.y); c.lineTo(B1.x, B1.y); c.stroke();
    }
    c.strokeStyle = 'rgba(160,60,40,.6)'; c.lineWidth = 0.8 * s; c.beginPath();
    for (i = 2; i < N - 4; i++) {
      var r1 = back(F[i], -sg * F[i].hw * 0.15), r2 = back(F[i], -sg * F[i].hw * 0.85);
      c.moveTo(r1.x, r1.y); c.lineTo(r2.x, r2.y);
    }
    c.stroke();
    // spines along the back, raked towards the tail
    c.fillStyle = C.dark; c.beginPath();
    for (i = 2; i < N - 1; i++) {
      var q = F[i], len = (3 + 7 * q.w) * s * (i % 2 ? 0.6 : 1), bs = back(q, sg * q.hw * 0.9), bw = (2 + 2 * q.w) * s;
      c.moveTo(bs.x + q.fx * bw, bs.y + q.fy * bw);
      c.lineTo(bs.x + q.nx * side * len - q.fx * len * 0.7, bs.y + q.ny * side * len - q.fy * len * 0.7);
      c.lineTo(bs.x - q.fx * bw, bs.y - q.fy * bw);
    }
    c.fill();
    // tail fin: a small flame-shaped spade
    var T2 = F[N - 3], ex = tip.x - tip.fx * 10 * s, ey = tip.y - tip.fy * 10 * s;
    c.fillStyle = C.body; c.beginPath(); c.moveTo(T2.x, T2.y);
    c.quadraticCurveTo(T2.x + T2.nx * 9 * s, T2.y + T2.ny * 9 * s, ex, ey);
    c.quadraticCurveTo(T2.x - T2.nx * 9 * s, T2.y - T2.ny * 9 * s, T2.x, T2.y); c.fill();

    leg(5, 0, false); leg(13, 2.5, false);                       // near side
    wing(0, 1.5, false);

    // ---- head, in its own frame: x forward, y towards the belly (squashed while rolling over)
    var h = F[0], sq = sg * Math.max(Math.abs(side), 0.35), hs = s * 1.05;
    c.setTransform(DPR * h.fx * hs, DPR * h.fy * hs, -DPR * h.nx * sq * hs, -DPR * h.ny * sq * hs, DPR * h.x, DPR * h.y);
    var jaw = this.jaw, cj = Math.cos(jaw), sj = Math.sin(jaw);
    function J(x, y) { x -= 2; y -= 3; return [2 + x * cj - y * sj, 3 + x * sj + y * cj]; }   // lower jaw turns around (2,3)
    // horns (behind the head)
    c.fillStyle = C.horn; c.beginPath();
    c.moveTo(4, -8); c.quadraticCurveTo(-8, -20, -26, -19); c.quadraticCurveTo(-10, -14, -1, -5); c.fill();
    c.beginPath(); c.moveTo(0, -6); c.quadraticCurveTo(-10, -11, -20, -8); c.quadraticCurveTo(-9, -7, -2, -3); c.fill();
    // mouth inside + lower jaw + teeth
    var j1 = J(31, 4), j2 = J(28, 8), j3 = J(8, 9), j0 = J(4, 3);
    c.fillStyle = '#2a0805'; c.beginPath(); c.moveTo(3, 2); c.lineTo(32, 2); c.lineTo(j1[0], j1[1]); c.lineTo(j0[0], j0[1]); c.fill();
    c.fillStyle = '#fff3dc'; c.beginPath();
    for (j = 0; j < 5; j++) { var tx = 12 + j * 4; c.moveTo(tx, 1.5); c.lineTo(tx + 1, 5); c.lineTo(tx + 2, 1.5);
      var ta = J(tx + 1, 4), tb = J(tx + 2, 0.5), tc = J(tx + 3, 4); c.moveTo(ta[0], ta[1]); c.lineTo(tb[0], tb[1]); c.lineTo(tc[0], tc[1]); }
    c.fill();
    c.fillStyle = C.body; c.beginPath();
    c.moveTo(j0[0], j0[1]); c.lineTo(j1[0], j1[1]); c.quadraticCurveTo(J(32, 7)[0], J(32, 7)[1], j2[0], j2[1]);
    c.lineTo(j3[0], j3[1]); var jb = J(-2, 9); c.quadraticCurveTo(jb[0], jb[1], -5, 6); c.fill();
    // skull and snout, lit from the moon or the sun
    var Ld = lightAt(h.x, h.y);
    if (Ld) c.fillStyle = shadeGrad(c, 12, -2, Ld.x * h.fx + Ld.y * h.fy, -(Ld.x * h.nx + Ld.y * h.ny) * (sq < 0 ? -1 : 1), 24, Ld);
    c.shadowColor = C.glow; c.shadowBlur = 10 * s * DPR;
    c.beginPath(); c.moveTo(-8, 7); c.quadraticCurveTo(-10, -6, 0, -9); c.quadraticCurveTo(8, -12, 15, -8);
    c.lineTo(31, -4); c.quadraticCurveTo(36, -2, 34, 2); c.lineTo(3, 2); c.quadraticCurveTo(-2, 6, -8, 7); c.fill();
    c.shadowBlur = 0;
    // brow ridge spikes, nostril, eye
    c.fillStyle = C.dark; c.beginPath();
    c.moveTo(-6, -6); c.lineTo(-14, -9); c.lineTo(-4, -2); c.moveTo(-8, 2); c.lineTo(-16, 1); c.lineTo(-7, 5); c.fill();
    c.beginPath(); c.arc(31, -1.5, 0.9, 0, 6.3); c.fill();
    if (self.sleep) { c.strokeStyle = C.dark; c.lineWidth = 1.2; c.beginPath(); c.arc(13, -6.5, 2.6, 0.3, 2.8); c.stroke(); } else {
    c.fillStyle = C.eye; c.shadowColor = C.eye; c.shadowBlur = 6 * s * DPR;
    c.beginPath(); c.ellipse(13, -5, 2.6, 1.8, -0.2, 0, 6.3); c.fill(); c.shadowBlur = 0;
    c.fillStyle = '#1a0503'; c.beginPath(); c.ellipse(13.4, -5, 0.6, 1.6, 0, 0, 6.3); c.fill(); }
    // whiskers, drifting
    c.strokeStyle = 'rgba(255,170,80,.85)'; c.lineWidth = 0.9;
    var wv = Math.sin(t * 4) * 3;
    c.beginPath(); c.moveTo(30, 0); c.quadraticCurveTo(22, 12 + wv, 6, 18 + wv);
    c.moveTo(26, -3); c.quadraticCurveTo(14, -16 - wv, -2, -14 - wv); c.stroke();
    c.restore();
  };

  /* ---------- the toy ---------- */
  var LISTEN = [];
  function on(type, fn, opt) { window.addEventListener(type, fn, opt); LISTEN.push([type, fn, opt]); }
  /* ================= VENDAVAL · the dragon and the boat (standalone, offline) =================
     Two players on one screen (multi-touch):
     · Dragon: sleeps hanging upside down from the top right. Touch it → it flies after your finger, 1 s behind.
       Let go → it flies on with its momentum, slows down and hovers. Touch it again to fly on; 5 s alone → back to sleep.
     · Boat (from the logo, a ghost ship in fog): waits bottom left. Drag it; let go → it glides on, slows down and rocks.
       The dragon's passing pushes and rocks it; its flag waves in the wind of the boat and of the dragon. 15 s alone → drifts home.
     · Swipes anywhere else draw swirls of colour; every new touch takes the next colour. */
  var BOAT = {"hull": "data:image/webp;base64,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", "hw": 380, "hh": 272, "flag": "data:image/webp;base64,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", "fx": 174.5, "fy": 5.7, "fw": 134, "fh": 98};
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
  function startDodge(now) {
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
      D.blowT = 1.3; dragon.breath = 0.45; D.jolt = 1;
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
    var free = D.ptr == null && D.mode !== 'dodge' && D.mode !== 'sail' && !B.hidden && now > (D.cool || 0);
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
      if (!B.hidden && now > (D.sailCool || 0) && inBoatArea(dragon.p[0].x, dragon.p[0].y)) startSail(now);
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
    } else if (D.mode === 'chase') {                         // curious: follows the fish for a moment
      D.ct += dt;
      if (D.school && schools.indexOf(D.school) >= 0) steer(D.school.x, D.school.y, 3, 520, dt); else D.ct = 9;
      if (D.ct > 1.4) { D.mode = 'coast'; D.lastTouch = now; }
    } else if (D.mode === 'dodge') {                         // out of the way, then turn and spit fire at the boat
      D.dt += dt;
      if (D.dt < 0.55) steer(D.ex, D.ey, 6, 1700, dt);
      else {
        steer(B.x, B.y, 1.2, 170, dt);
        if (!D.spat && faceBoat() < 0.5) { D.spat = true; dragon.breath = 0.9; }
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
        else if (D.ptr == null && (D.mode === 'coast' || D.mode === 'hover')) { D.mode = 'chase'; D.ct = 0; D.school = sc; }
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
      var sc = schools[i], R = 24 * scale() * (sc.zf || 1); if (sc.ptr != null) continue;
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
  var MASKS = {"mussol": {"img": "data:image/webp;base64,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", "w": 240, "h": 161}, "fregui": {"img": "data:image/webp;base64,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", "w": 240, "h": 194}, "rata": {"img": "data:image/webp;base64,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", "w": 150, "h": 264}, "rataR": {"img": "data:image/webp;base64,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", "w": 196, "h": 264}, "rataL": {"img": "data:image/webp;base64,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", "w": 196, "h": 264}}, UNI = {"img": "data:image/webp;base64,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", "w": 150, "h": 162, "wx": 88.0, "wy": 104.9, "wr": 60.9}, lastMask = '';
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
  var FRIEND = {"img": "data:image/webp;base64,UklGRqaJAABXRUJQVlA4WAoAAAAQAAAAJAEAtwEAQUxQSCFAAAANHAVpGzCtf987DiJCbds2jFySjHmDJhMuI94TBNIycfyjr23bljeSbOu+3/cDsWSGwISqrMbBc/74ucmMNbowM4ONssX66H3uDcu2ZEtybkbEBNCRJMmRJJlnNTiMMeKPu/8/C1+DCiMGSHdGEUVGxARgG3aAhN8SuUCPkUAn/XZAEQKoh5CeES0Eg34TICjnHCoBEAUIIKNms5sMBvNgMP0WQN9u1etRMRlOCsnhrvM73x/Fyfzr2TAr8RAKepHRJd2TXr2ehsnN9XBahAAH5xqnf2hPQzo9u5rMStN9Il7mjHdedePK4lqN5eDqZlKFQBd1j30+yxsHcT4fz4pKzjsLMgkEQApapBdSc7+VT0ZZsr+z10vDfDyZlrkp9rdFUSV7hy1lRYganWbKKptM53lelEUVABIwCi9j1+7NLwdFHu90O3v7+zUWeVUUNr04KyO42u5+M/FR0qzXHRHyWZHPsyyflYF0zqrpLEgvH8q1kvmoSpj7yPlmp9dp1KMExehDf+YZ1brtzl4tYT6Z5Ixr7VZMBzNUVpVyRd4/uw2wFw/IWs0ZafPMaIrrjVY9ib3ms6wg4b2vNeveBAAuqjUajVqapkmkkE2zkJez20kF6KUDMqq3XaiKcQBhdN6TpCRQMlHOw0xYzChJa2kaR7D5nEhrk8GsEl64orJ5stfyrGaVkTTifgIiIVF4LOFdnNa887VE4/6s0gsHCKOx77RiwiqRoKAFxL2E+CDDXYFxLYnqtWZzfn5d2IvHxtdVbz8xAQIIgAt036O54K6LfJo2u8nochD00tHsatTZbcZO5mR4ygTgXNLejW6vMrx4yunFp/nB2726M0JPCRAMPmn3iv5cLxzBwvAvX6pm7+S0DeLpCqAZSB+1bFa9dACpmp1/PrP3/7wn8ukQMEiOzjEYXz4Aqmp2Ux3v0PCECQmkYM5bcHjxCqBniDu59IRC7pLYeygYzOSoF45AOOfrbYzN6akI2U0F30giDygiiBcvxajVPmx+zionPhFq1r85v4477XYjrnVr0ssHQOOff/CXYwHQEwGsmg/606JiUj84rpujXjxU/ce3ZV6UAS7i06DSXprYxdnFsEwPDmMj8eKV00XewXge4l43fhpic7/RiMf9m9spmrUAvIRY/PJL4cvo5LDZSvkkwLheb/aa5dXXW0alUryAqaL/6bJI3/xuN898rCcB0NfaO+35lz41cQ3qxSOqmsyL9PXv05t+38d4KgDjnd7sJuQzpnjxUnCWl+n7P+Dbp/O8VxefBiAx2U9m83lOxxcPCOfTxt5Rev3503xnP8YTtpC2fZbnFr985KOkeXDSGZ1//jrofl/D06VCFeoNVFNLnL10yPrhYaMafP7lTze979+7JyQyWKNZ5VMkcKYXT6cx/fLhcjRrvn5zVD0hkIzqUTkrU2UCoZeMaPno4mow80fN3V6jEp8MAefimoq4i+HcKuFFq+n5+SyKo5pns1fJng5AMqrX0D7pZpdn49KkF0yYD4fwpPNuf+9CoJ4O6JJGGrf39puYfP14W7xgZJABBNR6V88gPGUXp7FHGjf2j7qzD3+/Le3FAgggBPDocCLzekp0aawAIKrvf1//+PeR9HIBIICI3zfmwtOmc85kgBAffI9f+hVevHz9ehCeGhxNIECY7R1f34SXjgvN/9ZPTdTTImhYrFq7mAbqRUNLfn86qQxPnsJigqly4WVLO/r3lxagpwctgugRxBcNrf79zjw4YcnBh4HQfaGK8LKlvfndtxDwnOXCNMTUS4Zh95/cJBBaluR51PVljy8ayv3HV/3SIDzn0d+GO3AvGeD4x7yoIDxjm/zt7CiG8HKl1f8hKUsIz9jysw+u6V80cEff9xWE5ysx+zzrxA4vWFrzXTwNHno+FDWwWkQQIqCXCNzR6W1ZOeFZ+xKRQEEUXqK05pvmbYCgZxXiGAoSnFwA9PJQ57QoAp43VfWaFkIRLE5UlgZ7aQCH+9fh2VlyfBgXWZ6HtFf1RwEIwV4SRHTQmgU8d1c/Pm0jq/IyrRfDcaUyzyrTywFs7lhVeOp5MWofdOPUFUG5RR7FZDKbVi8HmtutD82c8MxdVK/7WuQjm6PR9tPJLJvn1YsBSHpuZE547oSjZ5x6mK/XSHJ6M5HphSBf61Zz4fmBIL3zLliSBu7st0afBrmoFwHleztZKa4BEI7Os6pcEruk1a5l3/oBL0SXHNdvghHrkHDOs6wQ11yp2n7z+jqHXgJE1NvPbwKodQCSnsHoAAQ2GjbNBL0Iaofp7ShQWI9hgChEUc2FPOAFSCR7R9OLuQnrMgZ5GbHRKLNc2x+R7L5KLueVieuCIK+quNXKZ2W5/SHeede9mlVBWMsudSHQqm2P0dH7Tn9aVhAN5LopZ3PXaTiYbXVUfPzdbn9cBElGBy3gupD8ph+ddh1N253b/9f258ksABAchIXimki5YhxaddFJWxzt4J/aF5OJiYBzEtZt0o7Oywjew7Y3qv2HN2fTKaBAksJicW0Mf9C97mcuIqBtjUp+//6qyAAJAkWBEkCIawLEb/Y+nxsj2LZG8fVPVVmBwl3Deu696l8F0Wlbg5r/2M6CeQECBQgQuGYUd/OZGZyTtjLKH78ZhkCIhAAIAghCAtcFzTfKXACJLc1aP7qy8jAAcAZAxPoVYxeCREfTFkbzR2+uFAQQgCgIBAitF8DVqoKiAxC2L6DzPsrMC8QdQARAYc0SloaKTvQ02bZFRG9ff7NAPJCgINwltCRfZC5YVSXeCc4xGLavg++ZG/WQp2gM0yv42FVmzgOmrav1Y29gwT2EArhAFLUUIZK55BTtxHlRBQME01ZFxt+/vqmCEx5KQAsICMuOTO9qvS6rvJgXoTJhm6b86x9DHoSnHmR2ivXeTo0RxrfzLNuu4HZ+ak6r4KSnFSA6F8SkGYWoW7d8OpuW1DbVeH96YxWF5xicC3B2cx1qreO9KB+XwvZM/+r7URW8nkdDlh/7KNnptZoxtmhq/4faOADCRpQP/VmUT+fW2G1xe6Lw3ZtvRaCwKVlWsJDnLo2wTUf7tUEJYWOKNDAoiNsVSjhhgxImAOB2hXmWpg7cGKkvqgVbdhhc47gH44ZgPc7z7Uuw/rdy57ARYWMk5dzuaJsC7fYmlMlB120EGuqdMDAIW/dsbtNR/bi9EQCkR3ZRbV9CyK28Kff3vHEjxK/bV5fBSdsVoGyu3LUaDpuQ4NHb7G9Tb9i6ysEoPe5U4iYAWH9d/zwM2L7CdJyeNiRsSO0f5eczaNsCQsV6hM3ROG2c3QjaruSgQOcgbgj4/d74ptCWBUJAJGzQ9qk7GxDaqggYUpYitRmo9G378rLarkgHRq3xbZ3ChpTvnObnc8NWFddbjSP316+R3xhAcpLeDAK0NRFu581+qzX4y2XAxqRF3Z3iKjdsy4RL3/+uV97MJnMTNwWAdD8ZTILu0bYDxL3XjQIAJWGDur1mPsoFo6MZtO2w/qrZrwLosFnZ7aqaBwFeVVVsPb77qiwDAG0UCq1eM5VJYGH5MAvQFkOrnzavzABh06aHb3p1hjJUZVWMLsclttr2K5sGYgO73VfdpoeqklBxezGstMVw52BmBm2iJE0jF8fOojhKOTgbmrYVyvV6GQwb2ZEgI/ooSlo1N7icm7YUgM26mddGAg0QvINLms2mG9zMTdsK6CVsSCEPA7GQdGmrueOvbiZBW0oolXrjJhAMfNi9hHON3YNudnU1DqYtRM4mZSfC5ndJo3Owq4uvwwraPgAMZnupuAEMBJdGuLh7eqjr80Fu2kZuz4/2JK4/IICWBcC59u7rzuBzfx60hYx/ib5vmbgJni2gcXDSys7Pptg6jdnHL/vftamNEJ9BSYi6pzvzL/1q64Bw+/8P33zXg7jmAsgTKZMqi5r73bw/sa0DzL78Mt378TDSmptQZVYIUWu3kU/L7cOUn30oTn7fNK4xDXkai/EM9L7eaYTctg4oFJMRjtpY70byJCifzkXvWp242EJACy41rHdKpFZDqMqmlffyzRq1hUDxfmsirrUnSajMcgk+TSJso9w/yoM5rTOR0IrkIIQ8L1wt8m4bYf19aybDWieE1VdlAisDIg9uHxTfnwzMnNbaU2SRKUogA+mxhTL9h3ohCOtbIAitSrO5cz5yBOm2EXd0MjZh45fTHME1EsJ5bh+0+nfODBvfsiyIznnvIm4j6vwwROBaIwCtLJT0cJZVLia2UPmDw1xea22xAK5ASlrNKJtMcuewhdIaR0Rw2IhOK4BLW7tNu77KjFuJWie32Ig2RS1eSVRvdRu3l9OwpewcjjYC8/PZ/j7EZZH0vtHCcBywjcrttys5rT9Ut2f1d6mwfCf4ZlpMy22E1tgTbAOIKM6L4xaWLgJgXNc0bCNAb+cWIjagL/Miqnst667o0qrAdnrSnWMTit7Nc5864woAeQVSWweVvo6DnNYf5Fv5jCCxXCMBCKU8sXVS2j+cwoj1T7mdeDI1YpmCHAQQ5ci1wK0D4OtmLlKbgO3W/DZ38RIk0YES7fa2kUDbh9I3zoQNWW8V/WktXQJkBCn56cfqwGMb7R1PJGojMK7pst/ucCkGB6K8/txpuO2D5t/WC4nYiHJ1frvs7EVLQFWRovW/Yi/CFqLohwpGbMoGLs5qBw09ThZCmc2m18XrhFsIUDueYnOyjuvLcn9H4OMsH13fjLFfd9g+KbRak81BpBpe3e6fEI+3Mrs6n/qdlNhK3G5UAdRmAGMbDS6T1109ilaNr6auWXNbiZDsCeaFTRnlU9xc7X0P8TGhGg7SZuSI7ZOgGq0MIjamn87a4e/R773wWBWDeTsitxG5VruJS2xOEdNZ232YvelCj5CbD5E4bKNsvHnVDlcjUJsC0KhIeXvbOKb4METjcc1vI1T89r85ygc31QYhylGIWFxXp9EjSI5mPYetdPfHnQBAIjalXDYkna7Gr1PhoaLX2JrbCBUdvblW6eiwSaeTFOTt6KCOR9IK1WnbB5QcNAp5SZtDxGCegppnaeMRIgJjbSOIUitFYbPeVp5CWSTxI4A4lkKwLQQK3gmbVVdGinmepo+qJc7ZrNhCQoHEi5ulPI9AsRqhE+shhKJGo9G8vgzbhpjd2F4Nm1TkeFgD5NQfHnaMDwDkdjqH7778caItAwhX44MuNwloN7mnIAy+7R45PYjYOW21+esvgrYMDM8bx/FGQbhwcAIw+Vg7aRofAvROLfuu+GOJLVOcftTrnnFzyJVnMQCI86/VSQcPV6tXhNPWt4G2DLC8uN099saNARTfmhAAVuOs2X4EosRCfT+7FrVdCLOv7rhJ4+aYXqZYrILJYxa+an7MiG2zusz2O9ic1CAHBUB0Zm4pP7z96zdR2wVtpEayOeTyqwQ0gEIUC48nbf+n6P8ZuS0DCjWvTTL5ugsKd+u9+RIA6Iff/+kjts6kUUrcGLw560IAIHZ2czk9Ss66b4tfc2fbheu4DMKmZHU59gsoV09gxGNFyHWTUYbtUr6LStwUimZXgDPcJQWIj4Hg88u0jm3T9yAjtSE4G7QALTDBEY+mVPz6yykZtgoqPspgTtgUt8M2FoqWWRpRj1EU/vb/RSm2zvb+CBQ2JHU+i+/ToOg0jI/B6G+/+pTUVkGLTqNCbnPMLgXaHVD9m709Ax8kjv7rH5s1YttU5/shjNiMghv164AWCJNfu29cAHmfXP7XP7U8tg8eH19hk15NE9zP4u9Xb94lgB4y+3TjYtmWQTXeMAP1CAFcW18rT2iBqPP/J/vDaS3y9wEhI4htk7Z/OpE5PJwmhzXN8oKksFjI//rHwe7rt4fpA1xUSlsHone9KYTHWnB+TaEaEQ8ANPnl13HU+eHHaBGRtGaZqO2C2ntVBXOPClXs1pKgMovxYDHcfLuevvpDQ7wDpb3qVtguqehte6Ag8hFFSNeSyXFSJtRDIFgxz12jTSMAhnQvuZ5yqyDQfRsKAwGBD1DBhNoeAcTAHPFwkcLUWhSIuwfvv37dLiC/ezSTgcLDZc5jLYsYEI+BySNT7T51/+nmb4K2BwL+oFYJXhKh+xi8F5TNEeBsTFCPgFyEElggF9I3tbMbUtsCCbd7OpIRj5aPDXR7CNgkwuNl7VZmEkAR0s7R6BzbIgUmu++SIYQlpF6432wGRJSz+HFU1erlEkQsjI/ChW0LiHxj583OlyAHPcqlkviabAlQTGuAHgFItQgiBAoA932/4HZA1zo4PE6/FhKW6J2E+90MEcB01qTh0TaOuwKx0Jl2k9EcW6FrHJ/s1cqpmbBEEQ8tko2AwYdRaBKPD0P2CCfdAdiszee2DbD37m23uikkLOXhEjbTFJdDX1+GTUMjFSmBgFBvhqFRm46K/uGfrV8BErExJTEqb+PkcSLGWb1JUFioxqFdFI6SNhrQ+12vkhkctTlgoM9va/HjAGTf/DsKiyn/3cHV5xkAAtpYNO60JsEcIKxeBm6DBLrZsBnTHiXibzc/7RgXATj+l/T8bJSHgI1Ol4XE4X7d4UPEB0SHbCNNvhrP2xGWKHz7U/Mfu8ZFVP2Hf384+fz1ZjKraJtKwOi2dkTjPauthM2ky8ehtRRg9l/Pvvt9zbgAQOvtu/0kFNOzX6+hDQXa8IInbaxQfIAMN0L0nE98wy9DtMs/Rf+w/xBD4/j9actlv/75yjaVmJ3d7rxOjIsoEHqIAe4BCW4CAa/5JEqXArE6uz0+wMNd3GztvNv99f+cUJsJ0OXX+H1HuJcQHkirQuR5z4bSwcazmndLAZhdpftO9xEm0aftP3R+/ntJbSZhdjnf34t0z2MtR+LucaTMJoiO85t8h8tCuM122gYuAggKqrr/mPy/k00F2XSCvZpxOVUZe5EPYCPlODkLbSzdRtftIzxaTsd7n8YbCyjnvuYBCHyEnOVxHCpGfEHQF+kH4LrfSKDliBj264eRHgOar+UBm9tFcY6F4sOAIq/bbdVp+FeIbGb4Ojn0XBKA7Co6iPBo+dH1EbSx2OoVlTmAgviIclqbfsXbHivAcDOI4Tc0HLFsVrfVbqpHAZ8uG9jc6VH3WsFJNEQSH1TkftRPTxt4d7CdGD4NexGxwqyIGni0G310ZNhQ1Mm7eS7IFX88P37XrCyNeV+VIavaLSrv2URO/+IjtwrRzHk9TOTP5z0Qm5mq/XQwCMFL3/67b2//+cc8a3eoe/Jp6Zo73my4KQxn3/Y8VmqA6B4GTv/NPLWZKPf6ZBxMFg3/LySj5r/PJ506sVij4ZzHr4AQttT86I/1eEWzUdyOwYeY0x+vW9hUQPN3bhrkTJ9+3kk/f5z7vdd7AgHIZ/1hWf/d0QQLUwngu2p0kCt/PT9wXIHI0Uf82AjgA+TG/1fsaNjIVPrm8KoKgL/+UIvj2Z//p/YfftozYuHkutT+79sFKI81tHTnf28kTiuAWP48+N0u8UCLwt8vvcOGJg//scwDJH74sk8fBt/iV11IXDAYptHeG5l5QWLeJdBCDJ/PeyRWKl5/SH7XDLwjSIjH/9MhnDYTrftTbyITOP5UpK6izB1gsYj+bLf+ujM3PNwaASQQG4A3n+GJFbvw4fZ3bS1wIF35v49iF7Cho+/enVtwIr5c7zsngP7QAAoAw03Vq/0Q676gUI4BVEJoIBc+XLdBrUgYnh3t4K6CrMz+7XMPTpuJPPq+yg0Ay7/PawQo1dqFCABUNnLN+BgA9CICUkliJbQUNf5ID2FVzPrxvhfA8vZi2P+QHTkIG5lo/mNnFIITMLnwEQGI3dhsATCfRPWkU5rDg2tEkIEtwOqsv+O4MkCD0E0EIPzyf48Rx+CmUvzjm5tggFx1ke+6O3A9h0AKAm9nrXozhokACSAkIgkSGyD/GBISq5bTcNZrGEB/9v8WNe9o2MxOu/9swcwJnH90NQKAfDdgMcMXSxr7BnNYQBACEYJEGurmW9NRKwMwPdvvibA0GhaOJDYzQ/On3dzMGVx5drUfLYBrV/eg/EKXns7wcENAB9KTs8tJ2+FJZh92D+/4TlWYGTYVTv7hGpUX5Ea/aNcv8u1igcjBVQv1H29B3amBBBMEkHRQGJ41PJ+CWH5t7gMUmvGgIjY0Q+uHdjAvwBXnN92aFwAq7mQABTB8yxLU3xZVRIFKeD1glB6Yfhsd44no1ncpADu9s7m3zUTo6N0VKg9Blx+Tg9gBgJB2ZqAAuezXGuFmg3jHAcjQvCCCJDifcPlLrQY9BVCzvOsFh97rLwNs7tcHuZwAFp8v9xsRFrcaUxF3R5/3nOb///Ddu/ROeDsooWf++bxHPFHm00bdALVORle2qVQ7jCBK5OVF0k38Hcr3XDAnyOtqUPMY///5D6delNciQQzB6QRefku90xNBdZ3sQs6SnfhmRm0iSge7A5iHEP7Wf1eLeAeqHeQwAGB+AUQo+t39QsDKkiJAECHRzEZlfx81SDxNufB39wMBYH/vqk9sZOqklYkAOPq1aifEXap9fIu74uysC0DJWwYBVUt4GZC+l59qnniy+rn8MRHEne9uPofNBJ4kQZRc+DLqpNEiYP9gABEARpd7gPze8chEXD2+ZQwgmkwll/86b5J6KsLVbK8tOTV+V36eUJtItSNpQf5n7yOHuwzxYa2SFyD2RzUI9TdOAeD/68fxFQFJUJhKtP6vTU/hiYqcTmttgOaPO1fXpDYQW52ZBFDXn3cI8g7Q2i9gBBSFy8q5gPbbIQRWVz7KfQEqlUFPl/08aZB4uiwH2HOCUH81O6OwcSm/p8oA+PnPSpyBFED19vvQHTfqt+CDO9jN5aDscvoIGa4wQsAXcSpcf2iTekLAt/K1F2nR6+qbsIn9kZkBcrd/2ncO9x9056AA4Pa2Cyo9cghOmP/7wSc6QMywxlACM1k0/zDrgni6Ar7OvotEwB3iquLmoeLjUgJo364bTrzHHcZBBEScT1IAabeEEe728tW5ApXw3sjExNWHdkx7QgAvB68bAqVeMso2EFTfKSDADT816LCQsM7uHMLCi8xRcFbGBPOzj35cNRiIb0Qmlpv/MumReMry+bfmPgVYvZOPRW0a+WZtBlHu28c9cBGow84YchLdfBiBhrI/Oeqo+Jj99t16H6laAhgqBJxCAAHw48ediHpSoC7mr1Mj4PatL2xaKu74qQjarzcRDVwAnialCAAczVqgMfv8pfdD9OuHnT++qUpWRxKZW8E5gfOfJ01HPPXb61cNEcBudG3UhgHqu6Eywl986cEZFis5NhPuapjXISKc/zXbDefxP/z+4boeXTOCQHAaKcA7hm8XHc+nZhh9e9XG3XZ8a8SmZftwikDoT4OIhnvZ7BYy3sF1SAAB87OPZ/Pe4Q9fc3exWAAN80pSYKLpL6HmqCcGTL7tHEAEGn5q2LBUfNi7geAnf/N0WkSx15wIdxkuEVGAbPbtG9NO/cO6smggMrlCZTHOv/W8w1MXw1l84AQg8fnmse5bK0VnH4YJwEWA34+CQAEoL7wnAMFm07iG5FDXERMB5zIhVJh/sqbD03Ma5Z26AYijDeROTq4QnJv9KQEN9yo+CTACACe3decMgCRQ8QHcB2QUyNRmQab8+nrfOT05APNJuyYSKTNsWGLnLUuR1v+1R2ExodbxBHfldFV4LywmkBxdZaQCoInTmKzIQjW+rdWd8PSp/KbTBICI5YYh+ebgOgT66V8Nzu6B/H5nAlAAi68pPO4VXLJ7WbMoDWXZKJuN/Kl/FkLRb7XvyGnT+OYbnwUR5386xGIRUOt1MBF355+7zu4Dmbb+v41RJOJcpKrxdDDrtYnnKJTX9Z4IWIg3TeOkdxsC3PjnzNMW3OXB+wuYE0SMr3uRibpDWNxK65IBQYE4ETw1mRRxiufJ6qrWA8Qgv1kYH36XFSa4s5+PQN1Dq592chEAaDdZKzE8MOqB+5JivDa1c6mbTwP9MwFuXRcABG4Ucve7ztCCQ/XhJqWwWFT31Vyi7uTXUZKK4h0Btd6cLKvIQOJMjBKfzwLdM6FmeSs1gNAmobW+P7oMgfLnn3t4AKj9g1sYAYjzm2bkKCwkUNsZM0at5RjMThfXy3lOPg8BxbjeMmxcf/w2rwIA/XVYx4PdfiPDveObvcTwQN9sjKCqGIMxGxB3o9upeyYAymncxKalOt81xkEEbj9EjnpI1IoqEYBoV9PDWiCoRXErGVdutyzLAplNUaMxGfjnQoVp1BBBZ6I2BaK3p4MQaLRfhnU+hGCNwQBCfniZdGp4aNR0+Y377XAKoWGcFHM+F9Cmvg7AMwgbkmDvp6iSIGZ/dSQeKnpUAgXH/sVuLQa4iIrrqO7rymEJ4HwoioS01cwt8OXGgKJ3R3ML3qj+2Q6hh8BmRTchABt8xH5KEfcnqenOeoyAzF/e0j2nCVoEHAM2Z/NdZQbBZ5+qiMKDw5f+0Z6TwvQvN+8bqZEQ76lnKg9LpGyg2U2NziYiRtZxIp1pQ1DR4fF1ICU3+VsHxIOlL3+c1VOG8SD6rpF4ACAW1+uTQJYDuBazy9lw2KboOyy7iUDCNgTU+MFVBog6O2/j0YO//DoFZFGvlngQD3SN+ihf+eCUlZoPsOG8BTaalM0UoNPGwOH7Pu746UdH2sPEanzZL8R67L0j7xPh03g2uR0+PJUGp2PZR0I1yss4pZxX2Ay09F0jNyeCV1/34fQwAKEoAwB6AAIXAYjSKh/VFx/dS1rOLuvOPafCXAL4JISwGbT7fqBAgOHbsIFHCgAcAUAGEHqAWq3pYJrPPqTAzCaG/rSD5yMihJhQHDM3bQAaXh1PIcLc5Jye9rCFhrsEiIcy7O3ens3P5yMdBTe9wQ6ExuYoKK4xLzdD/Y2TRQJ422/BLWOxCIE08A6FTvPmnF9+UKYBaPNh1MCzjlwwAu14nm0C4OT4FkYIuJg08DQJAa4Z3wyTrwaCmQ4q8qhGPafYBwPQrY1n2IjvdwsRAMJFGdGeAgFAUYPDafvjG0TJZBQsIHpGFFKf3+n0+lNQ647m3kYK3kAWNyDxBAkSsrRejK17LoNhfgYjSXUB0GAmAZ3d/hhrn1J7ZyYsHEybxJOgj1QgaoWrZG9FkMwHC97hWTf9HAKau7eT9QdwJ64MhBi+VHVQKxAIJwBME+Sla9pNr1XmxXAugZDopGdDsc1cpGqd+cw2QZcyCrDJl8RTWC0BwEVRPQkzzwEOSwTNbKDgXRCgLgBblhGwqKV5tQGwQwGA5t9Gh1wdCfg0idr1QT27bfqqBlSGzB+nzMvnhBilCLERz8q1R7mDIBDIv541G8RKCRF0vl6H9o5k3/JaFgRrHCaT6JC0/WhG9FVgJFCo1Wc5teaE5LAQAPZ/zk49tRKRAJE2G8H39neHo9IpALrwMOEyKCORduPZtBJ2wYx1AETSnczXHYXmzsxAhMvLtEGsmoCIuNtMQtWelyUBtA5DHiyPEUAgarXTcjBdsYWokokAIO5NZ1j70YFXIHh7gd3oSZisrL9q3RZRqAAIcOFhj6dA3zg61Pn5/0XXkl4kFO/NR+uO1ng/gSj7/G038asiAEghDyedrAIkAmKGDwuKy3A0Ke4edsLg6u+1TYFIjrSoV45ArTWw9/YaIie/Zg1HrJ4GWGArKiQIpKAW5PFiKXASXL1hs7lD21hMknItm4hY5wzpm/ZcTrq4bEdOT+CunIOEhQIynoKWs9BrMIy6H9I2iCQhNtwsrDdg//0UwaH6VKQkVk6IAKOorGgEuCB5RjBwSSLLq2m7dRxtKtGDAGppnmG9+zfHUwAYf0sd8RRJwsXNMjMIhLBAnhgIyy8G1kwP9BQxDQ3vBCBtZjNQ68uFxmkicy77NDsg9QRIwjX2GjeV4V4dT6ItT1nBNE56AJjkrRQAlBxlV8Ra7+1OYOToz7UahafgGEV7J2Vp0j3FwlOeqkyIfB9m86QBEeDb8hu1xojTTg4wXJzveGLlFOgT1zpIxzDcax4iYIIPEpeGUDnnpU0Y+zYEiAfoB64vovnOmXmMviByTwAOLk7jdm8a5HRPyAExg3XlmIesUgVipo9uwr4PpLjn+tX6ovy7g7kEXXzbh9MTQOTjdrtZZjBicdBhCKnb9cZHp9lQKCGNr4sTJxDajW8LrG/W/wUycn42beJpRj4+PHSDIKdFCtFSmvrnz8vhy0/jQwQur5J3bQQMykMEUmqk8/VFxa9PxkZwcgVHewrORUlnpwwm3BsUO4nl5U28d1CvtJwVkqVFbANhnO96AZBrVhmo9QR1fyoUCBuP6nBPwcGlrRiF4b6qSiKJ5fk3vv+uk0m4Sz2M0NLgzJz6ANNZq04IQI1zrG2//+5WFMKgbOEp0jnf6mJihntVWt1J4frX8MMPO6UJdyX3sFWSThUbsRrEbWcEkLhsXVHJYSMEL4RxkT4JF0WuszuujFrEsmp4M9z+rXrz41EOw8IyczX/NORqlqOTBqEXCQAafqJ1Ze2TEYLI4pYR9AR8o9bqVJkkLGRRNJrBMPlwe/qHI5m4oJpXrpbwIYQeIXAR0OTkGclpPNtNA0G04qGtKeDg+AYUNBrVHJ8A4929PYzNiMXFPOnQVH45O3r/pjWHOd2ZV7UqpAl03wrFJuehD4DR+DDG3VY8qpzWU3rcLERR17MenwBd4/iNHwaj7shlA79fN+P55/YPJ3uFyQkAiqqWzCZJk+I94tLgUyuskTAZ7aUigW5yE7CmD4+GMidUF1YDsWpa8/suZ8Eg3HXZQIedYJx9yV+fniaZhLs2K2uNyTRtO9xrDsummeDZCJiPujURUKdxW6wlKv6+MxFAm/ejiFoZ4lc/lZPKICwsbvOT42AKZ7OT193OTMY7mmcWRRm7kXgPqGUB2SyKn1cxbtQBQM3WdApq7VDYfWeVUQjDScOtzoXjf9a0DBAAiHY9OfmukIXhVfff/xAPClEAWA3V8eOi1zThXuJRhBapmkaRs49YDNM2BaDWrgZGrGG+3ptZ5aDpdWiSWDEV/e7NqKogAJC369HB74nA7Kr+Lz/E8wzCXStm3EmHZS3G07SMnjRyGlrXC5Dfja7LdaTkOwajMdxepqRWRPHk9bQMNBEAq2F/95/qssjGo/f/khSViXcYJmDaGBl8/QHUKgIcYhsA03m7bqSwX7/MqXVDoXc8NYEqhjc7cKtL/qk1swBQkLP+t91/3zOBluuwFSQJd62YeV9zfTYT/4DlC84q5yWd54NuUwDQ6fTnWL+KXqdFAGHVeNqhsFrC77+flEYBgKsurnb/9UASgLjhZ5VIABDKUVmvx7r1e4m0OgBmzqF31m93RBDN/ZvxGkLzxxkCGJBNFa/Ms/HG55U5QFBx3W//+9dBAOVbvWJskO4wG0waOzWUud+J8BRo5ghip7zf7AKgmgfzK1s3FI9e3YiUbD6qcUVk0ujt9mUSAIb+efc/nZQSALC5X5QSFlY31/5ox4es9J1I4OoQgo+MtK5ukh5EWHJUPx9T6wXq/GQheJmFad6CWw3c3g+96a053EE1jH84LhDcHUQpJSwMV1dh57Dhiwy+4QRqVYRN0hTqJJYD3/UCgN29/g3W7ulPNwi0qqrm6kJYqWu+fY/ryrDQmJzszM0iLRDksDAMvhY7e+3YV1Pn4kh4iuU0qeFZizZWM1nQPBpdrxla7bskmFfIVORJHatldHASDwpJC+QPdzIJwr3UAht9nu0ctFJG1RTmEgdxdUVRS02dQM0sjQFQ9eNJX9Ra0eGrPoJTVSjPW+mqkv3GrKqM4h2wFUN4tHH2qd857qR0kQKqiWvhfnFpKuMacjQvQhzdsfiovC2xXvm+l4uwqqrmrpWshkg7zIMgAoDgYODjmH85i453G1HwcSiFfjh2umfpcqZ6WubWrCySRADM73CSrxPCOq9lgkKVTat6O14JFTXbVWUQ7gp0lPBohW9f7Gi/kXhFyDK5vk7jlQHyrTibP7cwjesQRaWtfLpOAPeuN5E5VZNyWrV6EbQCMH3VvAwCCC3AEkX7+mt5stP0zkVSVQLT0IvARdSSKNZ6YVCgN6tJ1BQBKOqVo/XS/B1MgM1nlodG22GlrnEcphWxUCK4BNjtL8P9dtMTzklWRt6MHqtn3MymYCvRpr6Bu+RuNVgr8avDvgTLxqUUNROskmCNw6IBQoAM9NSj5Oe/XHe7NecIsgIKn6Q299TK4MKUHs019XUApNizkah1QfX+IVQBLIajAo1W3a9EzlVXt60jL+IOHbFEDb7abt07ijFKOZlPi1niVyZiPktIm41dCwvZsYnw/LmAlrx7PTSDJv0542Y94koATb7e9t40naAy+MhTj5LLr4edekIn+dhVRiPzm+IwNa4IDJOyRvSmTX19gVzXDWwNLKb2f8wQvKr+yNXSNHJYrcL8cuR3ejFUhKSWwLDE6UXoJXSAfMQQyuA4uEzfJFoZNGT03IAMtQXAjh/lfF4kBIKC0tcHE1CYXpXtNIkdV0Ozaj6dlbFnVcanXZj0OBvc1GuxnAAfWWlFbn5WdtoeqxY1E531EnImAkGhVc8mel5CnMT1KCtKHZ7MgjkUl1m7RR85rNxU5aObwcTS3veHNOHx+c1sN3YEROfL0pejJFGzNcMTtMyD6F4ywl2p3qrG9qx8Uk+iWi222dwd1acItOFFclgPzoOrEQgY5l8uJ6rvn+45LSMblN0IFECnYD7P2nGrW0xArS44PH+zyEgAcvv+qqKeDV1zp1e3qojalqWNaxNZXI06e450xKpFSdkIvlJzxwuPl/KZ6pFAwSlHLcxdPTmoXUzwFCNW9uxYGRgBgnvV/JDjuRKstTp77TCfW1xvpVcFBJbDolMP9MSTpAUX03xqBj4KGs16NQKQaJlvVfMkdnFUFU+BDeXh2UVlwcgBNDvtXI0gPQ8wbrqk23ZFVVTNnhUmAsXMNV3lSWh1dM6bMW42pjBqCYPwuj7PJUjB4kbI5DXIWm23MiJqYVbCbqGAoxcRuqf8MiaeJRW3kkK1mJ5VcJVBAlDMoxQWkVg5BUdFdMnh/gBLlFNonjYuriEEyUV1jLIo9C/T9+2VAVHbT+foHlcFGAF0lnx3+u3zHPYskl5bIS4y85QgMwcQzgUz0WHFFAF5K2pNH+3VzJy5x1Bu57TLT19LwoKPvQ/jnG56ba9bT8DVojK3RhTgkzKLaSJInf673ocPo6LUk2Oy22MZRZNgAmCOEADUWsWkUMRVwQFkXVncqPXSKYIA9wjAH76Kh2ejACgwdn4+9lAYT2q7sXFVNnENh7aEAVDMEEsCQNW//73/cj6Z5vbUfGePY6sXwQABFO4SaS/cTHxCcUV0cb1Rw9zYPZyaXBAfp/ZO/inUHSS5SH40jQFkl6M3PWG1YvGF3ej5gE6yJDW5INyl3NEfkuvhcJQ/taSj4dzvShIebEmLt9MoobCQWgpJF3UPu+lkwHo6lUwm5x/n1f/aSyiCiSvcaO4o2PmX16cCVzVm7TmQEARGLY7jw93b0mwRoPj4ROP5zRR6UnQcjNKdbiU8ls1kMI2cwyoJ1+gc7LT89HpW83kIjkXF2Dk9Arr9JXQ9AURWxaFvoMjRl8arWFhxlqc1PIso8mkjSQ7rM/SKPoT7qPhop8xupgFPS6Op6x15PM7V6+NRRNxPLcOlB2/2ktlwXikKEhSKyseefATzz1+PYwKkL9XqnzcAgNXtcHfPVqMwm7UScDqKLm029o98o0VlwyDiwZ2DNBuN86eFMFNvJ5pCfIziRj5zeCj1GBLR0dtmPsyFuwJQZoqReDxcrv/R1z1BeSUd/dd+CgjU6LxzAhEQlyTNZ2k9IqYXzBhh93dJv+z5DBAe7npHbtjP9LTgO71oMgP1GDivSnzIEtl8feIG/awMIASSVhRwjCM+SMTX/l7kBdDFndqX/yciBcDmF/Vj4q64nFDk1kj4DCCFssjjV3vjeYOlwT2Mivd6s5uZPSnfOdjn8LoS8UgR5mj3EHqcc43T9/7r7byECSAgoKrgiEeA2XnZcKRA36lf//GiRwgQy0u/H92RQPBxqgbjxk6C5wCoyvJJ9V3HEEzQw0Alu/XRQPZ0qNr739f7t7mExxIqfCQspPB4snbyTl+u80oihHvFWEWAc+AiObscdGIvgIpa9rdf2t4Z7oTrfKcNQAJAgBAfINj0vN9638QztaCzT6fvaiZhme1X+VlGPR3u/65RABKWqMrFBlBwhrsEdA/hk3Yr3FyGNIGE+6XYh/k0bjrYImL2RXvegTR43XzNWsRdAdOr5BWFgLsOAMX7gPzrLeunDT4TiMNP1etDCnocLXmXXNyK9kRotdPTaTASjxeVu5gACOHxdKw38rNJXEud8EDlrubKfj90WzUP0FEorq67LS8CQBhcVT2P+8Pn+duWAeYEggLxQIbRt9CN2zX3XAAbfmm/SiUsQTzYG1+U1BOBeiclKmoZQDVh05FaJN7hPaBzrqhQiyuTHlDNfCPJP30e+8P9pnfOEdX0KhzUHQVA+e0wabh7BH7tHx5EJngIBlK8Tyyvq7pzafJ85GZnOmwLfBzA6Dg6zw1PlO5o7wYgtJRs5uueWDa9Q5zELg8S7tdsErXq5fnVdBbqrUaaeFfMRsXuTuoAQCgmRS1xhBZhNIr3YwPlIIAidA9UDIq05uOYz4dFf97bxVIpHHcGtxX0NNA4rGXywjJp4zJNHEEtoB4BukY3LnKTcK9YDvNWz01H4vhmbD5yHkXmOseN2IEQoDJ4T4LCXVlhdSc6iQAF4V4J+aCsNyPP5wNpPGjuOS0DYLtTjnI9DbK3NzdxSdkIzciBAkQBAB8iyu91iplJuJ+aT5KDxmw4qyXFZDSazioLSnZetVNHCIQgicQD6cwg7wBIEKAFAhCmw1rHO+FZl9du32OpcqrX56XZUyDcSXsgI5Ypzga+5RyFZfvWrg1Lw4Ot8DtJNc9TlCxn01meFao16+00IgERD+UdgeaDkQ6UyQSAcAQAy4fzTs07PGuGK+675YC+2xiNjXoCcM1XyIUl2+C6W/MiKN0jPoSNg3g4q6CHMMvinVo5n8EryAwyUxo5eN6BHrSQKOUAQiSgYIBzTiBlGl6kDe/wrEWNyna6HKp2uB9ur2dYPeVf7d+EZTE7G57UCFEiQAiA7iPQOcpnlYSH2uACvaPW5GLQ7lSCj7wDRTg8UI8ArCqdzMcRQMiCc3QQoDI7Hx57p+cFqBhr3xmXAOd33+5lH76VWhnY/j0KE7UM89dnjU4KQiIB4bEO9b15kPDg2c+fat03x/lN5RIsJCCsUsB8nOXq9mI6gE40AJCQf+03GsTzL655EAtLdWlvLw2XF6YVOTS/37sJhmWfXRzXPAGBIh5N65zYXMIDBXz9NXS8P9q5rUFcIKzawvBsEOLmwWEqOEdnMgkKxfW5juI1wKJfHiVYMumbu+E8p1ZCRW9/ujGDliJXnE3r3lEAhMeT0Xdvr2V8CFT+ddJpZJ/SV2UbwhNV1f80SJKq/mYvdiQpmQnlbHRd7dWJdTgse9GSSOXWbhUzw0pdtfNDvZCwVJG3/RqJpdO9+S4Loh5UXV80aq74et06bDwdhEl/GrnpxL0+SQgCgCEf92+jXs9jLVJYtlzEKWo+hJVQje+O+ha8lgLoctrEKg5/7zMFh/sFTD6pFTOM/jr+qYYnXOalWX59GR8cdmJHAMhHN7OieZByLbjUz5YFxK1wW6VYKelff5cFc8JyaedlTC2Lav608y3I6QHA7NPFcewYwseLXgQ9GUHBQjW5vKiO3+04ALJhP3dxo+2xDunrWhoVtVu3t96tBNHOj0kOw9LDBRyx9PjgzWwU8FDz1Yc/xS1HwSZZ4vCUJSFUo8t+8vYkDoRNL/Imk2bi1oJPa9XSADT2q36hVRDx6+ObYF5Lm93UuDSqtsfBzB6k4sOfkxQLTeKTAiBYNRuWvT0vSNN+kdYaqV8LvnmAq/kKuNOaDsIqEB+8zkoTlixn/bxJaElArTnJItM9qoCvf8xTt0ASnroAWDBzqYOgLM9DoxE5rQPX3K8ucjgtSUgO/FUhLY3o/aE9MqOWBFSXioglU75WK/Oge8KsivI/jZvkgmcqmDwFAlZK5iMPrgNVqFBzxiVROuwObgzLpurvTm5kFJbN7CIltSQgajfD1AQAQpgMfat/2fVOz0u04B0BuKqgc45Yh2F6E3pdTyyb1jnRp4xaEtzB+6oMXlj+5KoFYsli66g2CFrAqn+VpcmoVSOef5AHEKXVzDy5HpT1J92DCCv0b3qfbrBkqv66N1TA0uWq/riLZRM8eFOEgIU2+PU28bk/ivC8KcVJmIGkq6fVvKJhPWg24GEicVm0g9PBeUEtB4dv8sqclgZOv7iItiSo9mYvwwK5yd8uo06Y79bcMxNdo1UNCkcwPWwMBrm0FqAwCp0UK1R8HF/MsFQqfdubyrgC3HzrwWlZ6JwEqyIRcrNfvzT361bUIz4zwPW65aSAqPRN4+ImI6F1AMvzuO5WAHT2boZLobh/mgVhhSzPhy0IS6Za7SmMAqAvf0q6NS954pnTor3ONBgkRge1wdSCCVoHKDPXcFpF83BwS+hxYO19c2zmtDS50VkccWmCV5ADJDf+ONuJYxDrMD5MKhkAMDrdmeSTUeWgdWBVSP0KqPrB7DYQj6bFr16PzbBCcXjd5fLAbFZr0CDHT+c79ShgLTLdDTLegfZ/2vXFzdlFjnUokydWmfRsnGOJyf4PbmaglkcMp10Qy5v2uVcjoMmHedc7rMl6o4AoAFRy+sNOrIu/XxRrIXiKy2Pw3dpotgS3/4+dGzMKSxc4yhtYIecfz45O6i6MP0+PEq+1EKEWF7ifsKpxfKq/36wDBEestrYzG/AxZP2Hd/0QnLDSSRlTy1P5+c9j78iyel3zxHqUj30lLpKbffgWdr5752cV9fxKemdcHhHvZQNQD4M7fl8Eo7BKKqscsXQpjD799WyuuLaXOGJdsgHZPUA4+zbM3Jv3tQrPXURpCbFKJd1yJDyc9G97cwVitVaA1NKAELLRLJiwVl3bINzPUE1GuevG0HMDVYbErQS+afPwMMK1DqwypxVVwYFYLQHJCVojnYCHJh03nFSlI9ZhXjT8iuqcVXyY/E5zbMJqiKKKsGIJIAzrNGpWD0r348uhg8NazGbteDWu46Y5HkowavmpjFjxPKSruius17hWPETRfndwUwnrUJjPWukqGNx+Op4Y9QDGaTPPhJVPy9ZTWLc+rh4C+LrPc2gdAMW0kYrLA9Dcn18J9/s4jVMNM3E1Am7L5qaJouhBlNjFJGA9lpNanVoBzb9xn0vew9rejrOr68JDKwHL85BsmBTqcQ5QCyifxl3dzLUOxGISt7Di17UvGaE7jPa+P3bjiy+5sGINz+uO2ijgWslExP1MOr10cJWvhzB1Ta9VUHvN2zEWs/X6KNF8Mgorkqs+j1skNqtJF6U9QAH17h7OJ6bnB2pSNRKskFKjW91WBEDEe3vFTUUGWxE4+SX2hDZKTHq5hQewnAfs788nBq2DadZOjcsD5Pf9dUGA5nt72eWMntBqzJXnF4eksGHj2rSIdY+I+WDk9ndoWINCNmk0sOLd9LrE3bgR3w586kCs2A3+7mMKm9ZzjhgP5OxilDdOYqzHfNxoiKtpNoc5ABHVaM60UXNajZB//XYEYsMKQ+li6h5qeBF8VHNrohw0mlgpkTRndyAbX41rO+2Gw0qF6suHekzbNGClEi8sFjUapnUQa7K6rvVWg+ASFndQzcd52koTp5Wg+vLX0ITT5inLWiw8tMh94taEWN76nltNUdaSsACGek15gVXKysu/TroOhs1rqkvifS7OKkesCxtV7bpxBZzk9RSLfWO/Nb4pxeUJxfmf5l2HDRzh4yA8MK7NS2JdUuNps42V5jM2F5C13f0wyIOwdCmMfr3ucSMBk0jBaxER1coca3R2VT+SuIJijC4FAFHnMOlnVcDSpZBdXPZiFzYT4gjC/fJNK8q1IZSf3KsESxfJMqQMABV3d/JxadAKqsGVtb3DhrYID6T5VjKZc12A1Zf50S6MS6LQaYdsUlG0uJHMZ4EAwOUgVPMyrTtsaBndAwA0GvlEawO6uW6dOCxf7ZO98sONAEqZJTGWL0lxrzsY2aYC+LCoW86qdSFifut3Ey0Pfv9N8umihFAOB+h1PEGCSzAJrvnq5OrTXJvJAmKID2DLzUtoPQAwyglcHuJOvRjmFPKLz/3Wu70ILoqXIASBUfc4vby0zaQ563igoNDwGdZnrRUyrJQujstcQBidfcv2T1MybXg+ymBlEKL26+Kq0gYSm6oRQ/eYXByH0tYExb3uqDCnVdCnZUZAVsz6WSPxLulGeKxQZrOZr0XxbloE2OYhYRbqqXFRKKr2MQY5oLUAJa+Sq8IcVulq6TzDXdp8mEdJlNb8oywMzieWdl3RPUqDqM0DytInTgtY9sd73zWn44B12XpbjgusVK6WlHPdMWI08XFScyQfJKj/8Qa1uJ6W8UHHE5tYZZakxELx9ku187pZ2rpw3d3JVJRWABkj2B1aMc+cqzcIAeA9xjD6+bLWa0hxVDYSYgMbm89qLYB3kFQf/x5O3jRga4EWtX2WmbBKhllVi7C4zEvUWlEhAdQCCjb5y0W3XfPKSu9TYjMrG6Q9h4XyUf/DvLafEmsy3sG8ELQKKcy9uydUJWopCjgQCyXY7MuXRuI9VZTOu03FYhS3uchcXFwVPvFro3U0rYKElVhWpvfIikCnysUxca+F4uJz0owoAISwscPYtRwgAISzmWJHrI39m8wTqy1m1lwkWFVWyrO4lXq3SKG6vSh2Iw8Km1yWg6LTghEAzIwg1mfkJ0VM71ahSiFaBCgU2Wyeqd5u1jwJWVncXs/3Ewdi04fhJY478Z0wPkcdWiPFuIwilyZclkCVuY8fYFU2mWWzKm01ap5EVY5H81bDYQu0+a/f0k4tdrBsMD8m18n0mzoeaSPWkgzk7LbtuUi0UM2z+WQ0RxR776SiVLftuQUY8s9/+TapGEcW+C7GWp19KrtJSNsplmuis8Fox90Dg0Ioi/l4PJ0XIQT4uLnbjoht0MLo+mpUVAEu9eA6EbLr3OVhdzcBlwLJz/qoO9wrGBRCKLPJZFaWgb6RRiS2Q5MFs6qqSNLWCRCmo8HU7x7WQbcUhuJqtB/xPggCZFaVQSS2TSNA3BXWbH7WZ4K9XU+6ZWB+cRbvuIcAgnCvIwBB2wNELBTWbZiOnK7tdB+OgADwAeL868fwJsFyBQjbpxatYYWqOv+882PdAXASwPuYnX+cHDS5pJe2ySZ/zr47jSFaMYlbjgQgQVc/F/s1h98Gher2L9G/NMBqfvGh9/sW4YAgN/5wtZ86/FZowK/fXr/W1fntpGj+8D6mg6wsz750I8ffDCDMPg5Ow69f897RXD/1UgAa3X4NKYnfEIXzP0+mrteKo/5F/fgwNYTRh1mL1G8L059/VidynvnPn/Z+twNUN2epJ35jDIOzxJMGXvxb9e5NDRgN6+43B1QVSACors7K98eI3TCQ+q2BgAGAaBfX+yfON+dT4jdH4X7lw6TrfMOm+C2TYa66d70wCb9liEUZx66dTOegfrMArWSMere4wW+YjOOyEJJju6h+y2j0qlkA3yUfCif9NkGLeifTyqQ3b29/meE3y/joaBZEdf7D0f/7qTDtElT9FRAouFf/8fTT/3WGnbK+NwEAKnr3n9tX//bLuk9EcXEHBFr/+o+f/vt/gzuElbG7A5hrvcGnf9gli1kjWeSs8omte0U9XSS6KidxjwiZr4l3AGZFiuyQrKZsU4swLWrskIQLo9BKjIBIXRc+7hCkplmtjrsCPgthd3SQQzZJmwGEHOcfU+ruAInILuL9mgAq/2WekP3RAAvjT+XJQSyx+Ppvr0H3B0jBss+/VIc7Kef9q0ZKY5+0avi3j0UcsyqaDRJ7pTT9+uE6R60T47dMIp/lpfAbp0DirnQfAFZQOCBeSQAAEOgAnQEqJQG4AT5VJo9Fo6IhFGw1DDgFRLG3fhUMbjsjm4tD/zaa73rPKQsz+d/vP7T9pfcz2j5a3mX7n/yP8p+Y3zU/4frc/qn+19hH9j+mJ5kP3E9Tb/s+sz9qf+z/mf9V8hv8t/vH//7IX/F+pf+63p0fu/8Of9j/6f7j+1Tqlvln+eehbwZ/JeDP5B81/hP7f/lP+d/gvayxp+lfxn/p9Dv5N94P2H9+8+f+Z/k/G/44f7/qF/lv9P/4Xp2/Tdnja70CPen7z/3f8X44P/V6HfpP99/83+M+AH+Z/2L/b/c98x/7L/p+Nr9+/2f/K+677Af53/d//D/h/yW+m//C/93+1/L33DfVP/x/1vwF/zz+4/9P/E/6X/5/HT///dH+83//91P9g/+4YhDYhr4zfgiRHm5xmCjYPUpmXuZV3i9KVYIzg2U0i7eoZogGWTUKZOeNb4t5NCQoChqKnkwD+aEBVX0JLPB3/pOneNf9PkSdO2PNprv6wAQ2IbENh73vVt5SSeSoca5nNQpMvCNuF03F7Tn4ofRxOFBJDXF/f8VwylFr+IZMMmGTDJcQxmbnsjqczMyPG72XFLAFkM26qx1jsaLXK1ii7uAhzGB0vY6OfsaauABbPaiv+LfFvizgvqwkrhP7zMkmQKl3ZNe3NhcAJCVYSbUVMMRB7psOsHlkq8EYmKrZnbt+FS9wZJpQrUW+LfFvhRkUj9HY6nwGyuWUazFxNFAhU1HNFiOUDKRdJ36uoToMG+mhMWgHkwLjm2HbaUokjxrfFvhTnW6B3/l7RqUgdsVOdDyKD5caEfFJVYHMQJy/O809oe79ddUO3J7frgHZYpVRShc1gsQcmggGNmLwWWdlzJzxrfB69G2zS+GonaoEwI8Rj9RfV2wWgmCFOpCMJE0ZAzeCTHCudpcLrWsN53E1ImYoQgXOcKUhaprIRXKXyGTqDExl/BYeI74ifTcdZAytMnMgMy/w0Y64xX2+7ed8kMz2lufm39RaXC+ZpXQDu9V1Pt37c03m6xq9M8bcxu90pGFyMPjcnzqHOCToH5+SJlz9pHQpzejYhsPlLoy1QslnwLBFAMcEmKfcn+I7CdTe2JelDJUL48e9livr3rAPt2WdtwVCHJQwsNaNctdlDZmNzorVwZqmCyeFSljQdIrTJzwMmAJ5vt5GZYO+1Ckt/HRF8Vzw0iOr359trCN4MBZzGWcqg92w4vTtK3BXmMEMDSvru6URQzHFBYUi/6vGAiIbENe8mZujSraqd/Pe7pTTjF51JKjsbOoSYERgjopgScMcM9+dqPpvtwVw8r8APngu15hqj/Huol539xKHT8s8Ryoi7NnhAb2P8oZz4qp4wQyfcz/iyCLR44qEMeBeaLxTXR4e21ee6ps/IWCZs5tt6OGUd5LMcW/cxxyQC0lKNVHRhddkay51M8yc8aycyrGCHqoNOQBXDWNPeeLAJtoNo6nJnpRpWVVdviCzDth4tlOlD6xKkV72X6HsUOwjA5Q1jgsBJ+hXmaqc7RpIbem1pk2/jPoSPWjPJfwAB1SaVfWUggbHIfWTA6MleLT5B3Fn33mFV/H63z/JKmm6shUcb0lhNNl8tHI1VDIZyIXtaZNLdRyw4WSfyBHMpfYQv9UEY3qfswKs4HITask6J7oweZVWRyViCovcTU3KVmX1yQZ/3QYBrm6aLf4P2qTFjeeEBjclgIgy/uOz+jhNpjO9G6pfv4ACacSpZq8ZczUul3oGfn2NzBNVwjxI6OomiDPQd4rnC90WgZV8P56JH0mbQ0Ng4TtGMbn/v9ctZyGwHtnJABDu7pI2rj0hersqRo+QkHHCnc58q+PDyjX9vlsciYAT6B6kDf7eV/zWT7Cs8yL+Y1xw5wdU/AsSLjninRUmqqIaxNWUaIg01Y0f4UXGOtxxdPK7lwyK2gP6Gkdqv+5mjqs91ZxzAk4lq/90/PZRsY7G4HqPz+5nZxfXIfKi14CYL5NA5WmfSFNKC54A6m9yqb1voZkAnu7LnoxoRthELSxtcsnWj/LsigEfLXCmHo36ESGhotYb1PGJU40M4C40h2Q2KomeyHyczS4jFDI93zBkuHrXMd674F36L5D75VNTQWH/byQTFfzN21qfYQ94IwXCK0GWw2Xz2PW+WZ6rEDS2hk40/tVJ2uk2sirni6n0TppWMn+qZBy4xUcc0NCo2qNa2BJNUdvFPYTANMQCCHzrzZhJr0FhKxOlg0doFJssDzCJsfKCaXlU+BrPPdSuo5g1CCuSFn1oZ1Fieau+XpFhfc56MysDsDPUpY/PdEyOucQ2DNi4ZzoWrOW7irPOKaxBUFpT/UpXXIjPoGUc4C5BYRTfINi01aXR7/troyrUwZ51XVitkJJYMpeIzNkjIqYlPhNshmbnRgZ9D3cyBlYjPvMH7TapuM7jpCNsS/J14OJTfRU7gB3bJAytMnPGt8XFM7IkN0U05zfgIZMMmGTCkM6/P1TB9uAA/v+Uln8x1potJaYkz5/eZhuH0c5Y94bufxwhfGxQ6sepI56FrkOAeBzJffXdBx144WDuJvGFxqTG9OwJUH4tJmPeYvJYE30+CCzplxCt7M4OADt1zK1kXPKszoAT2pRriN7jiyAmyOlO5J+ocwjuMhv5l1HaycsMPmj0RJn9IH2ImuKmlnjK07WfKwdX5rLWY+qA8m60UtvrM2PFZd/12n13LijV05nzgt3p+Ajeq54K0tjz0UV5Ec0VY62Iazq9+/MttTGuO6QPvXrcF45B5dlWIH77r77pG/wnGO4l4RgR3Pn/z6z7c2SrJi6WPcdjaNGVJDxP9X9hIT1+pEvUyphqvy5SFQMVcVffAvqYaJCcQFc/0fF0ARBL2LpLh4uvnT6ZDGOW0wFjta9A35VmK+1nV/FWGI0KwdBBzOChnE7WGe5w+tL5+etCgoSV99CIHewbRPYyCwuH9ZU1J+745COU5q4oDz2RCiM2V0RcewHYgzphTWWJUP3/WF+IfHUYAM9Ct7ZStfOugYYWc1zepDfsovNVfUXF6FVOpsodiyBZXedHekKXAWirnzZ0IElPW9eozwyY/iC3HBkWEw3LUupPwBns+2JSZdwdvg7fl/8YhERwUIDJ4J+dJyF304ykVapIHu3CNfSOPBdtYbg9s0W+dkWteAioFKrLUAQDhFt9MHH2m20n+d8XM/Nw0Tkk4U7I6mO9LlX//VVra3zvsUskDiIUpZoLDQY8paEbRZgGddwUGqIQglKotC+xqzoWZTUMVeRCDX09V/B+DVUkfFZ5O9FyLbEgy/foEcSNUHig0wRwCkp2ezBLHSlDQ2thx5RjAaT7xYUTlL5AoiaXyCN8CMiy7x1dKfCixLauCD4KUzqI7LedRbkDRut+K9AsK77tNNlKmC67onvunqzC1owjerKtgiCa9iDA2fnyXfXLLX2WHsYBLWtQGOH+QbH4vUlp9s1icbRxGIyj8Z5CnMgpAJ62xPtTmuAMVS6+fE+ANAAF3cFVYbJrQnpg72bOMeEyFYRIareCB1L0O9JOI6MhrqAbOeMObjGw6F6Qo/k3ryj3G3Z7N2HxgTQcUxOB0fQIJJnNzW5z1vM57hcPqEYz/wQePp8MMYvgLNr26OJm/tk8Ii5r1paWsXS2YoO9CgO6QnMHKeLaaD58ZIY7S9G3dmWlCZLS9xhV4BtJHjlPtAWvcUZY9PQLTTtmTUAOFlwwe29aUlvuG2keiTLryYiKbYLzo+02Dmm/knmDbmqtmJwDwXpmxvObtb6nfi/WjdIz/xuoCKVmln6f66WsK7jT1qZ0rTDsJOkD1isY2Xp31XLv5SipehQEUmOKkmOBqNUnTZiPXTG8Au6gD2pRqom9pswbOmSC96hA9t1UnbfNw60OCS3Q40x1F/TUJakMU/OB0Q0jJWFRfx11hz+eJ8em5+5M71rtYUbczBiykzNrL+zTY2lBndZtWSwV+BeNOydYYgsYpQtkKu9jU5U19DBDGbH5Tvo4WXpRnEoKy3dQVV8fGEX2g9u48JxnacxRuqU/DIqourn3OH3bEQlenmV6TMOyPleo+T4cfJZR1ztwXkhITrm2eXztCblxTRfXFlSUDOh4YDeX+FrBIetuS0y8tDm90AUH0poBFSZplRPh8NxBDXPsd+bji0GFlvexCB4clFBvQ7RQGeNHGYO8shItAJOtqiEEqJg+3amgrrZ+zIz8Dti5b90OMwwaEbbOTwE9yKhA1b7nkmLeNeeegj6b3F8IDh6m28Kb5u+P175R4Np4+TxbhvnG93pyrv37dUzlyjgQphIBNaR+pXYiQlDwIRA1y1jqJzEtEbArmqrg5zRw3oIStF09m74u9QUuKzUuRGD2KnLvY39OLyOg+kHz5Z1aJN+tpj7s4q4LtHKeptywbAY/KFC+AgLkKB13fRv8F9SUogDJEoAXuYUSm3V+g5nHDAKhrOzz2G7CaanJ8m6vi6SNBBh9QAfpP82hjsVToBY/B3GsjnH4Dy4d7cZNHbpgZ5ZbzrpP+Cch2Z1jv++V2sybBcX5vSeWnvKTNH4VRpjPsbWk5THE1QnosBJD52hkGbUGwhmhsvJ5yL2xP8ieQ9qT+fHAMzDuLDC5RNt2jDbDin+HVbb4YMVQhLTaZozI6hKRyByDwttkSvufRLL+znLQ30Qrs717gQg/Qyh5gp9mvGpIlBN9VmB557eFxj68tsvjChh6GPIsUDs6BwSmJzr2O2raEpC8V62lxIO7YbMnAMDD6mPIE/re1szq/WarY7p7mNdaQelWtPT51Z7O3LEYhqI5ZzuJMlW/IycgommNB7Vf+h+REwWynjZPgFQXLgT22hqYzDfzRbgTKDd8dNiAh0vzXVhtLL5+Riw3fpR/dW7zsB7/yycD2k/cUobWj426u76jWbAAfG9LkgPMUBLniWvugvqVC/yl46R5ga6qAvoJsbyslZVOhl2RIpAbXhyyFvNND+Bzdac8fAaH65ANdi9Fo+5oRDgFkPQFVgjTZx8MLaw0mAiqHPs7RgJ9YOXaME6oYcU0gKlsIJyRSGPN5dJW9kPoLq+bKqQwMHO0etyVXpfY3rhMCfNQZY2SBopG90M9fDSqaZCHPLgapVQUtoMDTPGh9tLjbXVDWvTgU0iJWx6xMTT7L+SOrrqluEqnBwnP80TBH/Qk8A4aODP+8HKyrAsDrPatVuVuIuRH8LYzVSOUt3l++yM9qk/ELV++aOBBmfbpdogzExymS1sJE4USncfgBtxP35KDCIHRF9PZbwDvX26YZdVACh0Dxx44IdKjknnNN/MkujssXDCa1z/lU2zgLKuw+VKGloSy62Vfg8aqCuef3GkT0yZA5lpgDRH+lkSep/rsQHCEjisrIKRt+/G3xl61UqUl55znG+MbP0y+3rGBCOFLjoVxJfKh6Hb6NHCubl6hN7fHHIMBBvWj0Nfii51BX44jbJikf7ErX1hm6EqRWdn1BQ70KWIq1mmAhqPP+9+Ox1MZuFFU88af32z1MdlMZ2tkjacMAau8mCuLtN5eBobx5dYsZtaI02Y5Tatq6KI21D8ULzfI6d8dKl3zKWSji5BlkHaoml3J6ZBPSfysS8hx2F5Tybp6lm+1Gz0jrW8q1rf3w74jXu8UHes9VnGe56MQd6bjUPwARV2MKaZU6p0xFjpzXmrACwhSq2t/kELRYZN3w9RL09zM60kNZ2F4CXNBkr4NN9j9xX1hRONJlWWDS6HhGJpY/US6/seN0jCf4+xzZ6UnGd+sZocAfrNYg/wKe2YsOJKsJgKccGZcnkT5AY4X2LB7MqpZnDZMmcrCXG8AjxbrFEfCocBlTUfcCPY7lloLHnOhYUsKMOkBjCKrlMpYW5yQx0hD2ZiAOchwopjT6Z58CqGr+aUVI1nL0EIBWzRg1h+tbeXKHTtNUEcApnlbAAv7NXsn7bz/XTbBiSuBXJlZ1nh79C+UUQJ0MRqDnuhPJZbLEtjguMBnjfBJWugr4LtOOZtIx5iToXjYV6amHCCLVBPepXrTwOhiPDSzpJ3Kd1NrHXgAJ+EPGXT44a4DTDQUTz8tuemnF1nGy6k6q6QWatE4Qu/MDYfdoq5Ie/NDeUHnjkPhagQpPK/i8PSrrXsfNGzGWVUl2GNT+p3sDKlFzsPYvA/1gMzzs5SUO2nGm98AttNgc1mPvLuc7eb+/mq9yunADExNbGGNnVdTtA/nglFDIDzneXKH4/EES/PPnT+ADPCjIFwD6mF/HdjTw1vg6/01ZrUdktG77hKoEdQA4scrIUtYAmKTKn7t2+E5FbE2a2c1IqlLOk2yBFJ4M1E2xD3t4e9TRQICh7ZEoHmTfSnZee0HKhZXsis2Qy0fXoaLOgWR8mSNXBH1rhJHXl5GGAgp7HMJD+z5DPj/h5CXsd/yYCfeEyu6LMxgxYhs2u10uiQ33ut0kpE37tgQ5++kkV7/7J+ZTGwc9qvMtBGRFVtNaiuKXZ1OI0H/844paCeQopwlAb+tlCQjYzc6c1i6j4mBXQ8Xmh2U0ZMFfTwLCPwVle3jDWo1uVeQR+3+NnD2m73d1ZD6R1XSNEGgzPs5p71KSJm6pZYAD22HoSEhSeHm/g7MA3TdNbyAAPemhwllbZ2KdvO31T+BQ0wr+22p+NgPCyNbgn36uI5swV7gNYNfJxzs2VPqUiWXbZ5YSvQ1qTXvEJWit4VxUNxv/6mzHJEXHQ5Rf96c0nc5UYWq0lEIDyKNkn2hheVGDWMjzRa4LfmJCJhRsWcHOWjpbml1WW1dyOBaW3hHRwAY22CCcmK1RjyrkgoROeHIzImnZwUMDZo+krbADARb0fDAheSN1sIZz5bIJa1XzbJ/0fpLg0e3tk+1T7Mc/WLMrh937qqNkhwpq2+hBnY0Ko8McBPYjcZOyw9b2iQ2tlPYMoMuNU1gVLklQfFP4VC36GHg63nKKDEKLdyCJP8QAVWc3E+O2/LBPhtkULe+dvbxKHPvbFRgHXm7EVlhvt1r0wuy292t5XdMfBypQdanbp2SV9WvCf2m9OyzWpjFpo7uRqNcGdxLnRJvM7TqC4JT1eNNWKcLjnR3DrJyPtie+A/SHUPxoDKzc852wK05b+5ZRjz7HXhvq0QLLou1uv0lwUv0weV2MFe72X2/Lo+eTHlO98KB8p7+FonDlO+V4Rys1xGrrUiibjBsxjh8tWp1k7w1SHujzr/QMbCJPLSv//k0rDM9hx85yJhX0I9ZXArx7veYnevCc/QnflN9vHVMYMuXlY3ewJt3kgnF39xlu63VMll/MG8CqLwJdsBnp6e8Ecx7Lx39N51xXVaCGFarUqgmB0AhCw3TC5DlNoyZ3ebRxS0p5v+J0avqcA5NXAc9pEUuZvkomUWspLIYpFYcGkPUvr3hlR1KsAbhiY8d0X3yCEVUsY7mix5+SjEtzykad1Vr3szwW4gEkMThpwGLbIcAvoGeNFRQaq7bvIghQYVesZJeiv/03f/yKt19Jgc+Sy9Ql/oNcCJGfQn/KaxeC8BUPt5wP38ux2qOJliyFC/UkpreOtoAOAGZlTU2Lqw9MPkgAv7Y9C1vfchg4W4AtKEE8OeUQuL7OS52vYONAs/vfjKD5g6ZGa5Wy6b+GDL4e7ax9V+vV/Jpe7TT9Uj/aFQnV9cW1iPGKY00CJEGVZ0S17fSMj/GdVg8hqOEa5SkDvEWExKyQHTIv8FP5+/bnf4qZccve3oDWN0AfILrce2P5LKnp43ky8tUWls6d4tb163HCEclYcCo26X+I/iOgJTHDsCIHChV5jIdGUoq15WonNR1roowDgAehhIPdjuVx7HYLkjf1W3gdf3F1UtvxzENIV7qB7qgodslJ1Rq2Qjg0V9IG8+o57tQD7kzgUNrpL98IZqunoGdfYCGawvtxV0ezpQlaQUVMTQu67YwqfH27ghTAgUsac+i4NEEn0ZuUrptjgpOHeDLRt4oOsaPR5FqB9N7EOzys3cRKXLnWFsuV8HL88pxIdkOLXV6iohoc3qDse9HUB6mjc/PZl8YZeJin+riKhgmlGVug+snA6R2fip4Q4sBM/0JfZYhd91/TVUEj0pallWxL5oxzHnx/M+++1Y7wVlR3ddTY2HHSsBvz5VicM9nmrCwa5NbgYMNsxtlruKqOoP1ljyOJ3MsxnU4g7/kgszW1ePgRRO50RusIN/fl/+ChjxceUdB1xubQg9pHErCZ7UXInP7WigWyu3LG/ULtwR00tDjb8ZkN6wmc3JrZGucMxogVWmg5CIlnJbR6JF39OkV8Mm07QHI65zMhu8XTmw9HE9be39RKTApoyh+rBEzGk63dQh8btyVuEQYGW2ZsqyZ28cou7aoymqAyFYGpUFtBPjJAKWWzU6izy2i8uK/9bKPLOGCerSHbpFY/oJp6csbQI/jEfuEGBsCgOkBewG1QblKWvoK7hvb4WIXjdItIdGyFYwCzAyuXSvni2O/puxsUqaq9g34vORfr+Py7OUYBvFNmfnGeukxyV36gEKrlCHqJf037ffCK8Vezlhxymvn8dYOC1540eANii/Lcu0vvO1b7KVAsfdOz97K0cSwdwjWzvFscNi3C8HEG185Qup3Gys3taV/GM8nGjRxXwxl3NS2xQ1mCbGODPMfmLKZMxcRuGjvSSZV9wR9FETS34SDUaIh0om79NuKcWeSs/bZFhueAmFKuqdPPkiGB8UD8V0R7lGYz0KRFly2ZNmf4DauYVm6fdDiisLaLkrTsRT6kaboB6WoP6gy9NZOPz8J0n9qJW6PmOsQl3vMOuKV+NNa1Pi2MrCsfcFXMhDeeCw03mfpzSUFllvi68nOgzWVH1fSUYRKFXCJdxFY4ws7zPp9UkICowIYLCIK33kBi/BjGyGbmg9Aj8iMr4W6e5J8KXSyOSuFnULCMlXTIJfbcbMwr/97SddklQ1M3I3TpaLNxxXfOvVO+8BfJz8u9sCFOgiHkyMXgtegnOiRyB+e5NM9NbEEKkneBKGr+SMXa3IGgF2FMm3TKZC+VPTU1RXnLeSiJK5zK7S1omMfg93JPM3VHC4xXeEoDAqA0xWTSMLMO+89iEnXFOrWE5Zsv7Xe3opPcLohT1NkeAzyb6gtXJSw6WRBxTFo1nMasvoaFXqDF1M9BBi8hBvhuIXsV7EvGREhA5OjPb9+C9nFUowXBED9eON7Fsng1z6MTRhaTP1hayFvjuJHg5d6A8xW66xsFeoNMxCRW0fUQXUH1E80QNQ2Y1zS3FgTVlHqcFSRlUJ98+RJcliQNqnEOy7p9vEdS5sysQcpqNjWXTT29RZj9nz8IqctonVVCzaKsxl5LDnS6C6Ag98U9nFcH0FW1Gy4oB9YVLIuj2yI8Eb7NFL5NTlKerwG5b7uIJ6mGEa7S4lvJAc2eEUBb+hyMAELkhOHeIcOjB9aYVyvYaQLJdoP63PkRbIqPcaIIdxXMe/iz/1H2VGFLAM5/tO1NalhqRlWApA2pWyZvRsqt5IiMuuuvVC3StTEbdLmYdxYdzoUv67UnCcFlKJp7WwdQ5f8SBpoYyWtcyHJuDooZ1vf0g7PXo80KNh/4g0sV/HLmq5VFw3b5Q/HKImBug2VfQE5Z4yj0qyaPkrVuOAv5smYgN9pdGHT9xxm7pvA15G+kOKXGZdbsQXLmu96aEdnWILFrJxIrChSRh0lbM22pmO/1iJjTgPpNgTOAAHu5R8lJhK2HEXA2mw/WncKEY11A1FZ7dXf8TRFp++Wfn8RycZrdDfhmO5iVz/zZlaXJxgRoA46g5xKIjmhryFLl5Z8Vtj7rFQD8GocsqItXKDPzf0L2GFU0VISqR0ApYw6TBBOHXzjDa8puEdzrEpN42sjiI4hhzpFpRcWjql+nDy14nduxZoCaOqJ9oibYG1l9w5FdvnMAZwG8TjqDOPGvOAEAlGq0UdL5r+JU16osV+YWmtvhG/dAWojsJnntKBdbl0pEIXbeqaH27h53HdSj6b49ccaBn5Cyi5gZP3vKHontMCaKqliIx66NafwoRh4Rnkjmzhw6G9c5f5+AsB+u5N9D044yJ+uFODiyvmb8qPHkcPYA3kwGo1kbT1B1DOvwfPeZ5sbkS4gKWN0j1IIIwnsSW2nQKRR+hbkZUAA4qbD90SS4efWq8iPrUEqbuIq+qX0GH7z0o1C49jV4EplcA0qwGf481l3eREGNbHBVyU1D22V+YjRe7c4wASJMuFa5JQPcPKFaCEMSd9sXNEXwJD7xjKs604tXgPDXnnSuADmPe6RY4rpegEUGsOltQY1dfi/FLOieX97zdxvlDX2IiaqzMJwJYLyGAF0xqN8Xfkx5wEl8bXXSr6jq1QKuERbE98CN3t5WjdzXHeRdpG/qSoDgF3gg3VakdvkbQIKUYUS1EF0uwj+2ly2Qd8ofF6FyM23GoNI/xEf7YUhciHFJoBLd6jpNmEV9KErUljZLwR7FA7lXigRktewPFN9nGOmhEdmXc7jDiRc/HUoL1gmBLpj3Luny4pJilvfsUvsEAZb9nHbwMpTiyz9z6sgVYuDbSVa/iPqsSogmalLo5w2d0JZ7hSe0/RGoy3gxogIYN6dNwZlO3zbWJxUFPxmD67pZdBq4rA1CJ8sAK1FOS9qpDA+lYBu+rvN0c7sZDQPEfeekrTK15XpTUY4PR1Ma/HutI7KFwTk8JYXxui2AXPI08xxP533ObTt41vmVj/gSsJ32ft8sL5fdic5frg0ooxBOAn12tUE1jgT0h27JSKamuDvUUMRkUkjl/dap+hQWchyjOujgN63VWNPc9TmM4UMqprqZ+p9q8gwFLNyLb9DJlu2c/+dcQEoBO2anoATd9hceRRRTiTJSYGJU1SZfe25myut5eBxVDZujOCWjGpRg6QiYZHT99x6IQD61delPE7H82FjHPZh0TwQ5KprTF+tz/dLAqYZ9Xj58KuSxfAlG9ft43CB9s1gg5m7cLlB7zVmmeG8lQx3RvzAN/nd88TRoUsR+mt/qauMVKniQeF+ZhgjkT3LM2y6JAbxWQn8MNOFP/gRqBPQEDQ82lOzv8BW27Gql7vKrTit8am5UZU5XVS6AjiUXWaj0MbOo43Ajsc7ofIbuSCyFVujQJNDFzvTeiwhDaBFUBQKm75yDSNgyMMmyYvSI3Q8pY9tX1I/6l3e5ITbs5LUjaLyGymDlJLsYipHEXsvPq/0f2gE7e/7yGrn/p6zEMM1H8KCV/eyedob36hDAEaI+skEdrGtpMfZRDAfjtjgIvECPFNu0aQCuUKd44SEENCX33a+EcmJuRXZMectT5vtKDoxlmSf1dyGOB+RfyYhW/RoQlJWIwuX5HzjbdZWuyRRsuroPGpY8e9AzDlL/GEG8iYzfqJ7afy0tvI8ki2RSwurUAr4IsM9cNk3KczrwoaL2cagZI2qATmy9zVljCRqU4jWgUWg28KvV6l+7n3uH1Ruv+WHL2/T5y8MvbLAjK5SnS2icg6AFY/Dwjs3CsRJtP2NXY+5GTb66UpenvoZGA6gWu9iWGxstNMiMquvOFbZcxAQbwzjiVjO321naq+pUU96ZVIOqBljYdHmizJAFrAGz4HdgFNzUccLqMFxneS4o5LoVsD4npzeP8XE5lOwQCRySMwdR97A27Q/z/xFOsJnewT1OJmDPsPox7iAuprP+02bfjf/xl47R+ULr+Le9r+utc6uNr0B23v2hAyLv9gF9RBNyv1muuiLPxdjE7eTO0ZJieXnazHiAEwK4Oykcr3s7JnkZwzlAYJmu3yxiVbdpFTgeZCcQy1vTBMB6b9UahAmGKo6VnO5+entFon8bEuMlvmYxuAsT4Zu8JPBgB18h/6sECzdz5zn9+58uE38EOZjNwS7C4cpkJ7vgLnF51Sq3TP4MPcKmVlJ9Aw3LBmOrNLUZYGLHooSnnoKslOKSR5COWGdJ1xzgw/o3aRxBfwDzOwV09Z7eFiruESmgYYH9/bzZy0uNw6M3Ics5UG7HcO5XKB8oCjzD2PilSMwteGnh8N6Yw0Dk7E3naFWVcse4h4T6XiwpEk3eospEqFFEWuiX7IjhDaYCXZViRMC2BqcW28lC3aI3y/QaSPMFb8MTQ2/DbkthhVUFRM25EoWE9bAe4HPqZ7pcsAv8tassKmCCWNNMEByxKZc0WTqBV5Zp7zo+LU1NCkL1rCJw2vp44eKUwsPqG/NZiAHtpmeOvTg6Cr9x0FUD8jDdr3EDtIbtj2AxLibW3HCEuG3yA5aR99QbAHloSW2ftmzYf3ucmQYEE8kUfIOBtLkIZQCEdgqIrUsJtYp9PuXox7CQq6nOgViJbi7mZuoKez2+if+CT1J/+uCEkj2OLe2n97xjYNILKxlqT7hP3X/kFmZxCZ3BcaqZZw7qh7lxjCAH47WEVOacGWHLhsw1l5lfsiVMR39eFws5q3dOfTSuTPAgLUYCCWNC8T6W0uzCOYAN5Rn3ErybKm6Eo3JKgEvGAjbyCLWvXhtZZvHCcSNNduGYpm3uuyQ0AQ242RvWLbjbXyZ6QYANV/y6Qhkc6AXLbDGMGm/ra8q7eERatUKIKMs/yqzg6gbouX4Gfvu1CX31xxbCj75Ej1ngYob40yqM4bXlMON/mt5uMmjFgEs53Y49YFGPRyZyl10yXCkDNV6mmzJQpyvuBPwZSJQnxQsUqdqTKdRkI1axpiRwdcB44zT9AC3A079y7VLdcPkVC0XPGM+fWvLcbRZyPl/cDVz4a15Vx+CkAGX+jko3IBoQEy77I19+gBOu1NprzYNsyKdM5/AJfFdwnZpdAIfxb2ZuKnKOl0QXf8FNGrTV4jxo+B4KLCvCMRGdeRroeT4HVnhxz8SKMY1SvYTYnxB5wbqCqTbNMBdBBCNhQzG4e2vSYgtKHiSDcBiSKGs+nspe9xPWDVpt5ThyF/+7PaECmWnhXXhVU7PKDW9zmmlszPq+XixR7Qw+VfILOYJFsjwa2/xA4iegAV/GwDUoGtqHkpcxcg017ng2HctG2gboL9gOIMsYw4iBOfIwAYXs97gDoAu7M86R81iR5J7atOqSq8umimkWKzZvMQM/dDL9meWZAKv+yrxnzL/l/V4y+u7bxJxNDPjkNXxXoVbc4FQU1b3o0iUUpSDNWqpGoEHFqlImuz264+fcOFC6wToAHta/G2cCqOqCnf0wgDDw0MrpsMO8DeaEFVjzhrtA8pYAE9b98b0ivrw5H5Nu+ZUQTq6RFTJhsGx8Hi3gtezN563inkf2EY3i7waC8iaENoTG+0P/vq8c3Jgv37a0vM3X7uucp90eFa833Kq9IaTtZ+jcTTb7gbz360ybdgMOD5fzhMFIX9emZOc0nCtJxRa2bm6zr5u7AMQpKTO0Lu+xlQazl/QeZBOm5q40LQ6lesCEMg4NrWSgurSEXr05Xx4RHbMDojKbyF8oyAAH6yZxs7ryEOK2Br3zztuZAFh7AsC561nHgmiBVh45tqOuxpWgWCYYW9sc/EqyvWnBC7SZ17wpmMTF/lSGxv3dfntXp9Rrc8ZMljB5bmINcUCqwGLy1Z31FKoZ5j7WBOt6XsMY7QMNrMVWozSSu0zlh9u/eHUPzIZL3kk63QZE7AJeCwChG2x2PtuWF9DWpHi3kztpmAe7zZPDwbFnFc25nkQ1XlZO8W216h+ZCqzR0PCIy7cSIhaKsa0NjSlK/co5LLD0iueVIem++IMk6FUkQoBCpUbySngBWfUQyKOn4vmgqPNjAKzOfB7obYoUQpxz35p5TybUhhv1l1afvF99jhW3nvuOQoioVGEc1n6c67Uq6GvKxsqOmGmLi7PIVzyKCSjNfpRDFAytYNMz6Bm2LW8zrw+G+rSQ2+yGADMLLSPkKmYmW3RHgggKIO/GQbSSuy4hlITIsPgkm783eePqbxPQQTo6XtRZpmhX0lM3lx9pLYRCCTcohwjDO/+stZ5NnwY1gKZsAhqaJMALhYoC7Kwc//dcYkeLCjyo0ZBxTjN+87vFTW7bRi87q2KEZJlw1p9uGw2NRC6EFlEWCwapgYg79Z5zEI15R29qZR7R7CH5UhlBBiZiU2NjfFk087GGR2kLse9x3eMTUFLihPc7OUmWNK+SFQieKHpoe7I9n6wSfRWtIgU/MS7LEB/C+I094a+tTaVGhFV+giPS4K2g600F1zYVKSKHjCDD2T/3sfweWjt/yDClz6RPgMqkYUsx3toJh4Uz/mDs6v6kkeRgy8XeBKd+rOOCx47qCl32fckOu91yKIEPfEb6vpONNkbVpkwZApI3CIN3len4qp77bgGl9TvH3heJebov2zchH0eq/CY3WQZE1fcYGHL6sNU4bBszrqPwQhPFohAI41HLryL6Ydjmttz99SxEZgjBtRdUm0j78rSgWiVu9H6ibYuo06AkNpc0h8BzhP3PGeXlBYzEbX28iw7Bq4YTsSYs+cG8k/oBMx3082n0QPlspe2KJvFW7DaOm79EWSNHpuQLvWWOAYAmCIyZQ5G9sqIyr3lO5dUi+ARgmKXN6II0s6Jd20Bj/a6MTZteC3oNieHbYJb28sMIYgorzBGFOBcyrO9R7Dm7n0REaRE8QIZCex7fStKj9hupNaLaWQNW/uQQTIvDwyAagNBSg1TB3wI/rX/aqOpRNb8WFR1/cBOZlSiQYMh68gVTH/03IAUZyUxpoSOc8IFugRfb2aCsAdGc/BEw1TDShzQaZIa2Q7k0f//QzLJUoEN887dUNCk1eRFNsmksrk87L5BBOlHBBjT30v4S/Y36wTLjL5N4dlqefK8qCOpAS69PwTXxBcpCIT4Jt2WKInIaXMXtMtkRWHayAtC1wDPdPun8wJK1wT5zFGhc/EMo2PtbWO1i1cdGT07jE6tLIUh45hxa4w2EKmQFuc1pdGu5fwy9u4P4tjv8uxA5NAdNgCnkgY0aQBl8/nbAJs8eV49acScidd5u6/wMhHerDElXZKgU9bvtkdYx5ic8gBMyrR7qfFz/bUlXROHo4NF1nMQtuB7DgVf49x6/FZ3QkgCUNircBmK8LvvuKAkW40RjxGGlo0Vywtbg38JEY6laGFJ9E1Kp2BvUBw5cgjipt7uRfqfgp4rX0Wg/e1091MKRwO4QjpIWbvLLMP8UoXNnNYQB041+ImDQV7yoTvb2lkR2Zb6jU2LeWl7or1/rF5FfufI67hKiViOpgXrmBnEv/LtBPrvzAYEiseBkWX1HMSr3oxxPwiDxrQ7tYDGTFKHnduEOsjN59e4chY3Ifu2Sp7BbZ1kSud1d9xfB3SUPrucV2OOJTEmK4w6/0PRYfe8BQtG6QZLMyNwrdWLh3vGORZFDRSg16nM+YPaQi0SZ8yAX/0OFy7lNEsWrh4NAu+gpzb8Pq53eDTXJHVy5SV3CujiX7UGX+g7JNOLLZeY8BbwR/xi4f5Clr/Wff0+OV53fGyirrS9NelTuVibHHJMARFnOarZhFbAA9+y3jEoF/vxJeVN+Of/4Yh3nl3+yfft07ig15S4jtxemRqLTHO2Gmod6Li+SWsb/yfWGc+Ms2kWwSgDV5fzBAPCpQuRn0m8racN6XGt2yQwDazUfoNiMFKouFucceU90qJr4RslBOWZR+inDstsCyDHuAMlh+IHd1KgJOZxbuagZKHgTKe5wExxLfpePGeVgpDSBvt8lpg2fqVW6+4uhEIT2ak/nbmMgAF7Gt4yuJlMD7C2q6YvydrRFN+pC9Cx9COQ0W5ljJzCKUvD9F5riR2DOAQaep1mubwfCPjbEgJhMIkouumWsxqmrsEhNTUkqxfUT8NCHp7EAXV/t/WbNNRlZDJO+wEEAebCU/NYJTLaDrCKW9+V4mtjP89cErXosLA9zIrZfEMpx1w8NdZ0QinWCm2NbyMfy3l5WpkQCGiUTXTANrcAhPHVI2OnZUG4C/pN85AOuchqiLabyk5uxxTeuVi8J3h+L7VXtJWIVz8Ztac1aJjVA2F3CAVCQvKs07DfRUGDga+Dw4sPh/KuNAVqtgdESndQ9z+zwhG+GC5IFshgp+xBR+Ahcmchro3Tonzs4flWV6cORNkRz/wCKNjc38a3sThdL+Dgp4u+IwIdqVSInuimyTBQp0QVyxVtO1cmWNuVMbhu90GBmt1cLpS1rj57N+1XBm6AkVYi3o0rVyhy942R5CR3UzHd6Nqfi/viwraBmThrPe1XG7qWo8u7Em7ykNeocCBdzn1HBkCh/RNoTH4GrFjGQnU2fKpyHf3fH7VdzZYQjUfpjR8UQhYmzXOznDa1rajqEdg0CNEPl3Su6PvSjUb5V1eaZLE0Kj1rgmGclUJY9agkg78tLFM0kocd26wTvLq22JC5VFaacKP+wSqT31I1vpHVifeGYJ4W3D89AJQFDhNX1od7BbbSShdv7usN4MY5fsIOd4IiVDU3Ad9vzaDI8gfmkiPyoQedowevsbnckH6jvtK33ykKkW5/JF0BoBrLGWH80Hay34CiBSTRmkYVl9lipA1UcnSPS7OjTglT6THGpprzOhUecVv64AEzDUeLH6uKoFVSaRxfz+tVHP5QbNBOQiJIww6GfhYqEO40lkoYIgzCQm9OYlWDdCTCsaXq+15L9lpXx7fVUdYhLexs/MF2C+3B0dcIxoNqL3wEyNfctjSxcdKkBvDFL3jqgwtBSlATOEf3IGzFx8CXruOV4HQqnnCRKMSb66z60wIr3rj9rotVCAF1mZGTf5zGV48HG5lVcd+HkwPgSeItqBn3L9sMKh++ipRZi6ni+Ij3o3KG7rHre9DF596mD/VpgSKJNX+ZKNYi1gjLZZ6DwLoAdcNuOtfEq5FUuKtvQo+sXvFb1zV7bI7GR+ozzJj75z4/lvNw/dMKuv+BdPaNM6Z6tXPv/0Y792geDm+/WNszdCAMsTncgiqYa5Tag2I0/YoAPWtBdd2PXt7xFNPbkexSzrnx9VRBt49T56JLsuch2gfXVFJRSZ8hFAX6lK7/padt4mZCzFfKjWg+FKcA6/t5xEQlDNYSiSX0moMBbhHj+F61nXd7Nd9PVHCbB8We24hhqHfk4jorErApmaluUvlBDqY8v/rFQq9gDwXEpuM593JwQJr00/9C0EkSAL+teVH9Ks/nAO5aOnT7VdGvNrYI5aH1fwGhuiIN5Y7oye34Efnwi82zDeWpXLst4CX+NroCead0hlxZ8OK8voVfbbNpkAb33KO3+HO3MibOvM1+qilx/hXAu/0UAJbkfwhAcrWr/DQgN/FJ5vzp7OvP0Jp6H5+x/XR9maHcfSSUUFJJNWdFbUXhQZM60z05NzMFWPTbiyLBsM0GV8iOQAM5Fwa5O7wi1oACdQg5AxAZlj6IAGX2tGOuVG+HFQPjDaVz1xUzkoTcOWXOTVILNry4IjZ9hv3ABTRIKLrMbvOIiG/4dGYDwrZ+eaEVMW55LhOg3kVXiNuSApzpsBfsgA0/Ja+uP40ay8YCf+/9aTGt9GJBv5QJY7tFlP6IK83335snZRFCsvpFO5QCcyepTo/f/uhhEDxux2Cim5B2YA+BSNybaQ+i9x72a4QHfl4wgfndYirrmL2NqfvD0Pym+ou/JozUmWW2S+gg1W/l6ce8Nkhu6VC0VF8YYDkW6kY9pILcl8eEAtQVXVj7bobbMGvwLIT1d13iJrI5lVsZIMHapfPPvKC3Nx7cp7W3t/ebzewES1ErFRQidUEIJNhHZTst68AAyuADiLmP+9FhXAAovs72f654Jrd95MxJbFfuiierY6kWYjQuTUibaWs+teJya4/PEWtqbwdTU7aGGs+J37IvsPB1eRuFEyDTOkpgorm7BAGgl7lB11Lzhecnq4gBxQrfH4jLa2xAuGr8IUc0s9E6jcg9sS2xDXKTJnT5vW59ZNLUywx4oMAf+QaoHDLlMulIbzdx/iU6Dq+/uwX5viTZ+r6PJ0K4r7Noqan0CT8ASTzc3F8YfzX0SqPUStsCMzlbC+QrcLpD+MOGzyEeeaaAl+Z6XZyWVgqoPQB/zduB2AVRBlWYSKCkpKNMpeCfVCyFOWQm/6nC8nuP18+c85GkV/BEPdrDM3lb5R/akaP6gPesoAfJB7jAh5gmMU+d/N0putkNG3KKRcHPQLr2e+m5qhhcmKYGyRDO+XnPvWGZ7HRpprl47sHxwvD2x6HRYjzVSZUSAcLoOYUVmWlpMfF5olCQ7WrIPfWIo1o95WLz7QVk/K1TeCozj2MWG8QLMNjv0jwn8g3bW8k/voCxxhx22LEG8nAtAoQHS+ax0eEpJgjsL+x3jO0jqPoCwFzmaAoTUCMoWWg7d5G9uj4eTBxGMX85DQkwvDDYTIkxmFneUBEzvS8xX0+LPcVIJA5ofBy2U3exEIWqSpsduz09zsVcFtZB/SEsBH8YQjr/Zvw8QR18uL4xCJivXNUwbzw4sHtDBWiCsIgmWnrXQh2joyQ0YpyzTv++QYwU+O6xFdSskTR5053PqejGSLzb0OAKqtO7Ccv7Bunx1/YgkRd82cqSgdXVJrSa1LwmZHXAWMptyrhu/OpC12NqkzfCEnbsXOEp76JYIPhwu6t0fursdu+bOh6ifnVf+Y9Mpx9fWTsDKpDA/JAAruTDogOEyTOoABa/uAeyr/lLQ8B0/TfTtSZduncAxmyKBCGBmBrYJdZTEbAe7m5iaZuo/OkA1YDSbc5jyrB7vrrgwO5GXG+pqC7w/4m1GPH3hs+cZ4/luXV0MRtCsHw+epXhe9D1wTXhuXyM35ERym8muwoJop2CQbPAhpjdsg88Y/NrIkFl54tkntRTNrrimjzPRgRRIbPuxC2lsYVJc3/pO6MnNbcRhMUp2im6qhVol2lmI6vExOcK467WFBMNj4awm76btH5Z8KuhFAI0+lpuo25L4W608ZeE5oktootEFPJb9Nm4zFEauUaLGrDNv58bfUBO8TV9e9rQ9C61MND9n7Ug8akV7K2/+uqK8gLpHxAmcygbKc+IaSUdaLklYVc9YRF8LG+57xH2lgMCfPyKisxIou3Pk5yMjhYn38/8SOFxBKIZIIzUsXf9HNPGYUmOPsNMoLYGiieXkqf/NgHkqZxNkSE0FYTER0Og2qXg4AWdw1LYzaQD1gQcbTgXDA1zi/Mvf64a2qIGOYgKrOY+aFdDaa03kpGJ23xH/c9pssYUZZ1Y/lfLNPSgv9OfX5FDYuAAw+P0wU/lBa8Mic7jNli1osB7dkA6f2IwCMHD1YNzuG1qyBM1mXJQ0iUuP8oXwK8sPJPHz9t/VmFr+TlE9uSJM+tve3vi6X+DpXYuD+/LtmWoT3uHoZq+GBare0irPBAoLRQ2W35baXG8e81RG4IjebTmIQhw1zOJWQPU/H11loyW4+eSBnZfNb0Lu96buQKkolzzW5hoZrS3+8CrWWAQYxIwym5ywdFCZF2ZvCsPrsmjT2TYQX8Ysk0kWL30zSOy0Qlrv1w5BvICTBNeZoFv0r3wj4ITPQ2zvBkKbX4cWJUK6hPkKlqL/KpdP5pMHNwOb2zBXvWhJ3jxt139GOj4QhheAVVy4WeifuGAUGTF8w7vLqm7A1ohTye4l7im930shnrFe/5VQpC8/CevGQWwPBSSOWqFs8Cu34fubUeVAUaMKd62VEECTi0N+pWa944cU8mdh4cxoO6xfcsc0ONljDgAsbbO5b+Ht4BbNCIMyrxQkyr1aNodg/dh03MhQNe3CW/KoslTfa1dqRhj3QxfQt/moSkftwqeOE6khnEN75lNaRcX0Lh/txZuINIajvm8glcHAWc+rgB0NUczXtywFVKMXzpuY5v7+djUPsM2ACR5LkzvKNM9Kp+1S2YVr2PFK4v0r8NMqbEsC2mQacdqPmWdqrfa8UNiKbKAEXOE8e1/MOg3C+GsjrkgMtuHXAuYEy/ZxN7xIPfbN+Nr+sei0kQiNnP8UFR6blKcgltJqZuiUUH70qkpbPtYtuJztNa3Lkv1w+iiB8Jbub3wIG1pVxKLRZADW+Cv86bm9BLhr7zCPv+T3oRGXYVMKCSd5fMPOLSlJESzjxANlOsqSsSHrywN7y/CZzBsgz+RjeSkuAijFx6q+xjkxLe73Q6uqkoDshp6x8fb+K1gmOuZ1ynuw+SdSw2RxyMKx7JWFXDVuYOVx0JEFPhbzpo6gIHUPooCvX9VFwGEwLNYuyexUsgpTT58vHhrEL+ltDLuwn22NIsmnzZrakdcG2F3vmi/Hv07XkUPmfJ2eMJG/mlp70bulfAv5wNY+buQAv48FoMCeMuwsckjvmTLtIFFYYPT1mb8INIvA24l8OYSbxwaxfGFEBgv7tqsStmnYYdZQCWACsuNzhU/x/jF9ER1vBmSu+hHMZbKrlwlUj6KNIKSnpSv7s30hF8Au9zPa0Kuq3GD+4eFM4Ag35k7MEsECmmd96g6X4BwVRprWrAWC/7vdJpwCbGR3IGsb64JDmNVRVddelDngfyLyuqTPcB/AKBoPM85Ci00BrWfzV20z+o3L1NffoluXo2w9lhXtYKNbd3vPSQzaEMUi/pUtuLSooZ1nG/hDjbhdqgqyzHSdhK0VSnDZ0Skc/0HLEeAvcAmn6cjAWN7ctW2WmFAhreBtZWjn70BdJR0vmtcN+Yo562o2okMafa7GyeEWGERy1IIDPcV/4+mLGx1UGjh7l2E5kZdSG6E/r13jGvZX4DgpTBYvsKuWGmsfX8WHMGFRD7OcHPio9JWp2Q0lA6FWvnftZp7riaNR+nP4RG+9xkf5Of1Txmv/rIzgbf/xX8zM3/ErjR8lCnDJZPpc65b22VGF6QJaVhf3pb5C+g/EULw21tXtu1XK1eZPijeXP1OchXuJq1sHVomMkIw2lRCg46LXkAomek8jhmAbYiv+ZLj/l8NuTTN3SHIryJXKnSFdIAoMmq3xqPO9N166JcoUavPG2CJJXRmqkdmpvQTarPzl5jn4g8kCXLCR+Tq2hhxxenuQrDP3c3Y2SEyLBgG4S1ZW8W6PY17sVLGMWf6eqAf4vg+i5sLLHJOMuyyJMHgEAdy8iY0r4Ks6rSbvSFwZh/krrTPBJkznwBS78VqLPqb/D2+TQpkqpnBvFZk6ZFwP8jnWIYZf+klknj6iX1pZRHlV5Vyh06mQpeiQl9BVDWM6rdrcWbb3Yr4TxCi7vvs3SD8o/GXYaqviyKWZcJPl+IqoEpGByer6ynas47qcOr4vzPXTUlhYlh9TjNXKOmZdbooFxxwlq1ybrM1DvCP5gPD/h1Ek7HYitrAX6cLCQ4tDRjYBdHtcGNp0TzfeVGQGwgsTlg/4ef3+Gsjdcbu6yTrWkryuHn9tqnyahKl8+wmL1XRLxttyu+QdiccMkgd+GVBHBJ3bPy4v7r/Kfc1nv8oUQ9S9CmtEBaD/w+APLJXHEUp84VLPlvUfvPRPI6frX/Ex7HjLZB0K0sAEEsvAU6knztQuw2ESKuj10JJ6dvhBscMKIVhlgEjzPo02Hua0+ymVhcCUo5gRTVLlW8yGlSRRvmy/lQYuBsEg807sGbQ1XrNbhgUiQRJYMYOzQhowHuFtiLKpdkpvrYHjpxcsVF8RRJtBBN0GHj5isVugFvTdvkeXU304RFG5drCsEi/tl9FZ+v4XzfA0PZYlhlvaD7ELl06xPr6Lob2C7W5Fa8W2b75zZJF1kMo+m8Gawbb9kx4OT6FyspJn1Me4SvJoGqVuuR78G1pADhXeoVpuVzTYo+sqmrII7hCXWXQWoIh0YzcLYe2acAikPzNpCKP+miM7nELWkmaL6+PUyLj5RdoL7XKwAhLPJVCBUvCL4cSEGwxKV/g8YaciVLCf5JP5wJVxZEBpqrjWgx0/yrB7NEjzUpo9pHtvXpEIWWKLvDDqGNBR/B2Wmb5fGTTYRCNF4ZVf4bhI2C327bFroe7PhOG9eZZnofeoGrLXEmk+0abjOTsJP+FGHGfHoEnkPh4JE4hZF0EyrVd6uPmeUTIMj23/pARML4iLnvIe0cyKyUPj60Kl+j482Oy4JNODApNRIK4qLxvJF978/z5JTqB/LtFAYV2hGKRtwwNW70cxHYaqVI2/8Hy4MO4ehEYSjFh1ofFjy5O9Pc1ofUK4+HhS720HHLhyAqOBXxuwQ+A3yK/4wuzzDuNxr0ClOgk0I3lzpEfe4x2JvXSkPdHuOaebe1qZd2UaE0scBKiPUjA60TL1tm0G3pJuPJ1pJ3y+vGRgD+XmHCfcofy4YfQ8t9bjg/m/t2sqLr+AI0w4NMUiCteBZigh657HsjQAMyNIbYfUHPM90OkSA/PicsYv6BhLYS+KgHfj62r6Am1nbb0+UHjvAHWRtil4c11XFmmgMfjuNEt8IZKxzXjw27NYZqIeAtC6d721yHPuItwzRQQXq6xHtmGTXaHrrCkIGB/fSfK8j6bBQgVmgKRN84KR0IsYSBOg6jMTC+ZXGtvrl5/2RcLFBZKaYyzjUeU0w6dCvClu0cWdDxI1F7rAEUZ6BJmTEhrYcRdqn6tO5JBvylEU1jCVLZ54l+nyShBu/Oc1IUArnqDLpvFmkJvuSlfxRCiZihzo30B3oIWQoTdBUSJu7Y71mQCcKDAJq4tkW3OCMc0oXHoRN0t+URT9ykoyuEsagTmyPN3a/Y5+GpYtEwYalDe3Akxs3sCbYI5Azwqf+68P5dOUjTXIpK9Q9wNKnRl99rvGBYhdNODH3V0MCj11gFyfNu3f4tZAEFjHszf0zYzRtyW9Zo9wcTxiuXgwRA+9+Gfq213P1S2tH4imE4iIF9GboFbnUEe02V+FAZN7KuM3jFgZBhUInvoDySnvpCvfZAyFY5F2J3S25ZtovqonRVgO3uoI8rNCJeFbPyZsgAHvocp5altdj6mJkQE7KCbbXJ03sXTFjTQp1bWdGjjK/NpKFEJAwDQVqy14l3Go4PsndUNeOMoPD71sMiqYMb3bo09f7/zBRl7hLnbUTfea/nMpi7tXS5IkkgoqvgoZua4VZ1DxJEk84MmA9/Nnzeqkk6Zd84IpVCvIjxM9THfglR+ypWC7+kN4oEEvW6kSZA2paFxa1z4mfwuRJZxzhy8YtlBTg26zWWEcjvot5BpvImZ/li8X5Fh6IGPRou9hBt45eu2omjoVAMIRFBUGqVrMakRWUYos2TxqYOOlwd2/ZX0hKhMw0zM0pYsiBqnlBWMjWphi7wfYi8dktiqiCG6oMB6lYp0KpTgOxb6c99oUTFTCRoZjj1a9pVqIUEym8JV3heyxmkOE3zqKXcZASwmYc/zgbDOoOtmwYHgdxR6qXSeEsqYiCFFcxxpvIDSHrBkqLaTTM7JBKD68qyp7zgDFdsJT91p9NEikJ8IYoYu1c3AZYI/E7GNqwucsf/Dw5JzAE9zdSuruNnfLpO2LtGm8EhL5NybvN6vRQy7LsflVtJx9sGCmUdbZ9jZKCJmSECxc4UaSu/m4Y5QrSEP8ZPw+CZ7R8/ZHrIh8sZdj+pycfSpj7OY2gaX+8j3WJoLh0hnYNVYEn5b1VsKo4T7jNuzyxFYl7AYF2Lfl9u07ahQgu37kaPVR0hoFE1lWAeBDnwtsAAjfD34x+4PJrfV0Di52+WPT5FxnMbrVRKIgLZuhpEgKLhWPwHu68nk+KxdEXzbSG55iKzsmrQoWwrEybpHnqnbJjPEtdpoAlWmvIohJ8RzCYt2SbDoUPxynpRTFB8f2AO6Lwl4xM1DrwCfp8aLkjn/+DlAwNiGmPIRZGoiBAv5cKELxB3CTj1QijJB4a2aITfXVTdWRxGozDK5P/Vq/o2XFnqDQZuaHvQieWFl50A7NBSDvoQkah4kaAjYDN7altgpVxs81v/Gs27etqq1zxwbQ6rgCFktn4ftb30CMETcuKzh2DYELJAq1SQ/13Wmae8EF6GENHVuJX2yz8ib+eB5f6hQ5sWIW23S+AH/kF4xlVHibdet5Qp6kwKes3YK74IzyfKLNCHQcchqAnCog+IMID+M8brWSGwhsYl/53/kWACBiwO4Vi3ucEAsQAl7VT/kl+by8MY0F8aDRtVQK57Maii4SbJZvfe6kZQeKJ467pcgCcazeGeE6rC8dujModGVzHp5zw0wv3IOsdbRkvXY+RXBLIPMmMD5GxW7SKyUkWdImKHOnt0BkK+mRi21snhT274nNiq75hEZEwhlW6+o83ZfRQRoZ/gu3OZiEEzVti2onoN3jxdEKQD6v25BLzhrxcjGmbfiaUCbtyF4ZVDNizP0oodMCbLUr3fqKUY3/IBRvscQ5FD7dsNgIPzfHsJU9OKWBCgYy4KkNMnnDEXNIaQckyq72YFF/qfMO0lvfSWIBUPdazn8y6FDyFcOEj9UFf3Dfx7IJOWN+gkwlxZOmZsyFwtZOy4NObx6ViaPTiMAiSL28eDwlYdLKEN/ZVKIVhBfVGWZEn0j5aGkAziKWG/Hej3pEODPGfIBslDYvaAmCJEi/zbl1p6cnTQtjbnkSR42Rsbkg/LDrCoRURLcEePSQbijv7BV/2l6fY8BZsIWBZ+bjOf9RGFWT2r3Y4djcQ/47KzXaBxW3YbYAk8fzMLPzV/d1gPloozrAdGfnfWJoJvoT1CbEaGm1j2HCOtk5G5x+UKicEcRNQGOofh5u+w/mHsvwH986veLypCXzlkBMFWg6r/3JoclVvGhJKwY/lWpv/hvD9hA38L6Wazt8kCOnhrQD063cqz6mTCXCrGNbm0N7z+Rz5tpSrdUyNKot7kobJpBOMAcCLWT+ix+/OEMYSmFjOd/FynYadzNSYexGNL5N4oYAwjgQhDWIHJoCYC34xq1TxMWmFVUyYF8ssdSyduDt9xDJHbI6f1Ck+oCpbVNtKAteZ+CP5yYFf0IXlaZEkQR26P9hC7wwGkjgyJtIB0aHxAkoJyGNycqeATNhN2UJ8TKUOX54uqoFxLh8SDroyDW7b1U0XRMpUtJ/ZYT9NBpMO6mbYPaadoLVKf5H9Qb2Qs8BxCA+Gqji25tWQ3MheTNPagEuGVdZgboQE5YD5GSsAEqztbQk343qjebR8IFBFbU/MHYRqE2n4zQiRojWqSJ0zNvZpWN0usWv4Z+unppacIE6dj8CpRW8hwgoPFXXnc/RWMGmIeOUG3d/zkm3zUJpLJtN3mADonDcD9usX1DXi81L7UDyOGqTjTf8DAvkWj23YlKMYFWwKjeMooP/aKrCa4LcwAAAAA=", "w": 293, "h": 440}; FRIEND.im = new Image(); FRIEND.im.src = FRIEND.img;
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

  // ---------- input: every pointer is the dragon's, the boat's, or draws a swirl ----------
  var ptrs = {};
  on('pointerdown', function (e) {
    if (!WEB && e.target.closest && e.target.closest('button')) return;
    if (e.target.closest && e.target.closest('.dw-close')) return;
    lastAct = performance.now(); if (FADING && !CLOSING) unfade();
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
    else if (B.ptr == null && onBoat(x, y)) { role = 'boat'; B.ptr = e.pointerId; B.bounces = 0; B.thrown = false; B.gx = B.x - x; B.gy = B.y - y; B.lastTouch = now; }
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
  });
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
        if (now - p.t < 120 && (p.v || 0) > 1100) {          // thrown: off it goes
          var f = Math.max(1, 1500 / p.v) * 1.2; SKY.vx = p.vx * f; SKY.vy = p.vy * f; SKY.mode = 'fling';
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
    safe(function () { paintFog(c2, dt); });
  }
  init();
  // moon and sun textures (from photos), drawn by the water shader inside the disc
  var SKYIMG = {"moon": "data:image/webp;base64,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", "sun": "data:image/webp;base64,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"}, SKYTEX = {}, SKYIM = {};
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
    xb.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/></svg>';
    document.body.appendChild(xb);
    var closeWorld = function () { if (CLOSING) return; CLOSING = true; fadeOut(); xb.style.opacity = '0'; setTimeout(function () { if (xb.parentNode) xb.parentNode.removeChild(xb); }, 400); };
    xb.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); closeWorld(); });
    on('keydown', function (e) { if (e.key === 'Escape') closeWorld(); });
  } else {
    dragon = new Dragon(innerWidth - 70, 200, 1.57, scale() * 0.9);
    dragon.sleep = 1; dragon.fold = 1; dragon.nextBreath = 1e9; dragon.maxBend = 2 * Math.PI / (N - 1);
  }
  resize(true); wipe();
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }

  function stop() {                                          // the web world ends: everything is removed
    if (ENDED) return; ENDED = true;
    var xe = document.querySelector('.dw-close'); if (xe && xe.parentNode) xe.parentNode.removeChild(xe);
    cancelAnimationFrame(raf);
    LISTEN.forEach(function (l) { window.removeEventListener(l[0], l[1], l[2]); });
    try { var lc = gl && gl.getExtension('WEBGL_lose_context'); if (lc) lc.loseContext(); } catch (e) {}
    if (cv.parentNode) cv.parentNode.removeChild(cv); if (fig.parentNode) fig.parentNode.removeChild(fig);
    if (OPTS.onEnd) OPTS.onEnd();
  }
  return { stop: stop };
  }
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
