// More scenes told by scrolling, for the side works. The tools come from scenes.js, which must be loaded after this file.
//   endless  Follow Receipt: every question of the unfollow screens, on one receipt that never stops
//   weigh    Follow Receipt: one follow and one unfollow on a pair of scales
//   walk     The Paradox of Change: into the room, past the nets, up to the cocoon
//   shapes   The Paradox of Change: the eight drawn shapes turn into each other, and into the real one
//   shatter  Floating Between Realities: closer to the screen, until the dream breaks
//   rise     Floating Between Realities: the drawings stand up from the paper
//   burger   Mini Mac: the burger comes apart in the air and becomes the poster
//   app      Mini Mac: the burger, the app that sells it, and the launch ads
//   cards    Tarot Card: the deck opens, one card turns, and its picture gains depth
//   eye      Be The Creator: the eye follows, then closes
//   chain    one thing turns into the next work's thing
window.SideScenes = function (SCENES, k) {
  "use strict";
  var gl = k.gl, step = k.step, mix = k.mix, mix3 = k.mix3, hex = k.hex, rnd = k.rnd, spin = k.spin, qmul = k.qmul, turn = k.turn, add = k.add, clamp = k.clamp, VIEW = k.VIEW, FULL = k.FULL;
  var img = k.here + "../img/";
  function blend() { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
  function clear(c) { gl.clearColor(c[0], c[1], c[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); }
  function covers(w, h) { var s = k.size(), c = Math.max(s.w / w, s.h / h); return [s.w / (w * c), s.h / (h * c)]; }   // the share of a picture that fills the screen
  function paintedOn(w, h, draw) {   // a drawn picture as a texture
    var c = document.createElement("canvas"), t = gl.createTexture(); c.width = w; c.height = h;
    function send() {
      draw(c.getContext("2d"), w, h); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
      var x = gl.getExtension("EXT_texture_filter_anisotropic"); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (s) { gl.texParameteri(gl.TEXTURE_2D, s[0], s[1]); });
    }
    send(); if (document.fonts && document.fonts.load) document.fonts.load("700 30px Montserrat").then(send, function () {}); return t;
  }

  // ───────── What the dream is made of: rubber, glass and corrugated hose, lit by the dream's own sky, seen through a lens ─────────
  function dreamworks() {
    var SKY = "vec3 skyAt(float m){vec3 c=mix(vec3(.13,.05,.44),vec3(.45,.17,.72),smoothstep(-.1,.45,m));c=mix(c,vec3(.98,.45,.50),smoothstep(.35,.85,m));return mix(c,vec3(1.,.70,.42),smoothstep(.72,1.15,m));}" +
      "vec3 env(vec3 d){vec3 c=skyAt(.5-.5*d.y);float a=dot(d,normalize(vec3(-.50,.72,.48))),b=dot(d,normalize(vec3(.86,.18,.47)));return c+vec3(1.,.95,.98)*smoothstep(.90,.945,a)*1.5+vec3(1.,.62,.70)*smoothstep(.93,.99,b)*.55;}" +
      "vec3 mist(vec3 c,vec3 P,float y){float z=length(P);return mix(c,skyAt(.5-.5*P.y/max(-P.z,.05)*y),(1.-exp(-max(z-2.6,0.)*.20))*.94);}" +
      "vec3 lit(vec3 col,vec3 n,vec3 v,float gloss,float ao){float d=dot(n,normalize(vec3(-.45,.72,.52))),w=clamp(d*.6+.4,0.,1.);float f=.035+.965*pow(1.-clamp(dot(n,v),0.,1.),5.);" +
      "vec3 c=col*(skyAt(.5-.42*n.y)*.62+vec3(1.,.93,.95)*w*w*.86)*ao;c+=col*col*pow(1.-clamp(dot(n,v),0.,1.),2.)*.45;return c+env(reflect(-v,n))*f*gloss*ao+vec3(1.)*pow(max(dot(reflect(-v,n),normalize(vec3(-.45,.72,.52))),0.),60.)*.55*gloss*ao;}";
    var OLD = "vec3 plain(vec3 hi,vec3 lo,vec3 n,vec3 v,vec3 sun,float rim){float d=dot(n,normalize(sun))*.5+.5;vec3 c=mix(lo,hi,smoothstep(.08,.95,d));float e=1.-max(dot(n,v),0.);return c+rim*e*e*e*hi;}";
    // kind 0: a smooth ball, 1: a glass bubble, 2: a hoop with tape wound around it
    var thing = k.prog("in vec3 pos,nor;in vec2 uv;out vec3 N,P,O;out vec2 U;uniform float big,soft;" + VIEW + "void main(){O=pos;P=rt(pos*big*(1.+.045*soft*(sin(pos.y*3.1+soft)+sin(pos.x*2.6+soft*1.7)+.6*sin(pos.z*4.+soft*.8))/max(soft,1.)))+move;N=rt(nor);U=uv;gl_Position=look(P);}",
      "in vec3 N,P,O;in vec2 U;uniform vec4 lens;uniform vec3 hi,lo,sun;uniform float rim,alpha,real,kind,seed,haze;out vec4 o;" + SKY + OLD +
      "void main(){vec3 n=normalize(N),v=normalize(-P);if(dot(n,v)<0.)n=-n;vec3 c=plain(hi,lo,n,v,sun,rim);float a=alpha;if(real>0.){vec3 r;" +
      "if(kind>1.5){float s=fract(U.x*22.+U.y*1.);float w=fwidth(U.x*22.+U.y)*1.2;float t=smoothstep(.5-w,.5,s)*(1.-smoothstep(1.-w,1.,s));float edge=1.-.35*smoothstep(.10,.0,min(abs(s-.5),min(s,1.-s)))*step(w,.12);vec3 q=mix(mix(lo,hi,.55),mix(hi,vec3(1.),.55),t);r=lit(q,n,v,1.1,edge);}" +
      "else{vec3 q=O*2.1+seed;q+=.55*sin(q.yzx*1.7+seed);q+=.35*sin(q.zxy*2.9);vec3 col=mix(lo,hi,clamp(.45+.50*O.y+.10*sin(q.x+q.z),0.,1.));" +
      "float sh=dot(n,normalize(vec3(-.45,.72,.52)))*.5+.5,e=pow(1.-clamp(dot(n,v),0.,1.),4.);r=mix(col*vec3(.86,.60,.62),col*1.10+.03,smoothstep(.0,.85,sh))+env(reflect(-v,n))*(.04+.30*e)+vec3(1.)*pow(max(dot(reflect(-v,n),normalize(vec3(-.45,.72,.52))),0.),60.)*.6;" +
      "if(kind>.5){float f=1.-clamp(dot(n,v),0.,1.);vec3 film=.55+.45*cos(6.2832*(f*1.7+.12*sin(q.x+q.y)+vec3(0.,.33,.67)));vec3 b=env(reflect(-v,n));r=mix(b*.9,film,.45)+pow(max(dot(reflect(-v,n),normalize(vec3(-.45,.72,.52))),0.),90.);a=alpha*mix(1.,clamp(.10+.95*f*f*f+.8*smoothstep(1.0,1.6,b.r+b.g*.3),0.,1.),real);}}" +
      "c=mix(c,mix(r,mist(r,P,lens.y),kind<.5?haze*.45:haze),real);}o=vec4(c,a);}");
    // A strand of light in the dream, the real hose once awake. Its middle line is a small texture; the fourth number of each point is how much it glows.
    var LINEV = "uniform highp sampler2D curve;uniform float n,big,ribs,rib,real,t,wind,turn_;vec3 at(int i){return texelFetch(curve,ivec2(clamp(i,0,int(n)),0),0).xyz;}float wave(float v){float s=abs(sin(3.14159*v*ribs));return pow(s,.7);}";
    var hose = k.prog("in vec3 pos;out vec3 A,B,P;out vec2 U;out float G;" + VIEW + LINEV + "void main(){float f=min(pos.y,.99999)*n;int i=int(floor(f));float t_=f-float(i);G=mix(texelFetch(curve,ivec2(i,0),0).w,texelFetch(curve,ivec2(min(i+1,int(n)),0),0).w,t_);vec3 a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);" +
      "vec3 m=.5*(2.*b+(c-a)*t_+(2.*a-5.*b+4.*c-d)*t_*t_+(3.*b-a-3.*c+d)*t_*t_*t_),w=.5*((c-a)+2.*(2.*a-5.*b+4.*c-d)*t_+3.*(3.*b-a-3.*c+d)*t_*t_);if(dot(w,w)<1e-12)w=c-b;w=normalize(w+1e-7);" +
      "vec3 x=mix(texelFetch(curve,ivec2(i,1),0).xyz,texelFetch(curve,ivec2(min(i+1,int(n)),1),0).xyz,t_);x=normalize(x-w*dot(w,x));vec3 y=cross(w,x);float an=pos.x*6.2832,e=min(pos.y,1.-pos.y)*ribs;" +
      "A=x*cos(an)+y*sin(an);B=w;U=pos.xy;float thin=smoothstep(0.,.10,min(pos.y,1.-pos.y));if(wind>0.){float o=pos.y*44.+turn_+t*.25;m+=(x*cos(o)+y*sin(o))*wind*thin*(1.+.5*sin(pos.y*17.+t*.3+turn_)+G*.8);}P=m+A*big*(1.-.13*rib*(1.-wave(pos.y))+.14*rib*smoothstep(1.6,.4,e))*mix(1.,step(.0003,pos.y)*step(pos.y,.9997),wind>0.?0.:real);gl_Position=look(P);}",
      "in vec3 A,B,P;in vec2 U;in float G;uniform vec4 lens;uniform vec3 hi,lo,ring,sun;uniform float ribs,rib,rings,rim,alpha,glow,real,t,hue;out vec4 o;" + SKY + OLD +
      "void main(){vec3 v=normalize(-P),ax=normalize(B),n=normalize(A);if(real>.5&&(U.y<.00066||U.y>.99934))n=U.y<.5?-ax:ax;float ph=U.y*ribs,w=fwidth(ph),far=clamp(1.6-w*2.6,0.,1.);float cs=cos(3.14159*ph)*sign(sin(3.14159*ph)),sn=abs(sin(3.14159*ph));vec3 nn=normalize(n-ax*cs*1.15*rib*far);if(dot(n,v)<0.){n=-n;nn=-nn;}" +
      "vec3 c=plain(hi,lo,n,v,sun,rim);if(rings>0.){float r=U.y*rings,q=fwidth(r);float s=1.-smoothstep(.12,.12+max(q,.06),abs(fract(r)-.5));s=mix(s,.2,clamp(q*1.4-.4,0.,1.));c=mix(c*(1.-.25*glow),ring*(.45+.65*(dot(n,normalize(sun))*.5+.5)),s);}" +
      "float al=alpha;if(real>0.){float f=1.-clamp(dot(n,v),0.,1.),a1=.5+.5*sin(U.y*15.+t*.30+hue),a2=.5+.5*sin(U.y*23.-t*.22+U.x*6.2832+hue*2.);vec3 q=mix(mix(vec3(1.,.55,.80),vec3(.66,.56,1.),a1),mix(vec3(.50,.88,1.),vec3(1.,.80,.62),a1),a2*.7);" +
      // milky inside, a soap film on the skin, dust of light in it, and the light that a hand leaves
      "vec3 film=.55+.45*cos(6.2832*(f*1.3+U.y*5.-t*.06+vec3(0.,.33,.67)));float sh=dot(n,normalize(vec3(-.45,.72,.52)))*.5+.5;vec3 r=mix(q*q*vec3(.50,.40,.78),q*1.06,smoothstep(.05,.85,sh));r=mix(r,film,.50*smoothstep(.45,1.,f));r+=env(reflect(-v,n))*(.05+.40*f*f*f)+vec3(1.)*pow(max(dot(reflect(-v,n),normalize(vec3(-.45,.72,.52))),0.),70.)*.7;" +
      "vec2 g=vec2(U.y*230.-t*.35,U.x*9.),k=floor(g);float h=fract(sin(dot(k,vec2(12.98,78.23)))*43758.5);r+=step(.93,h)*(1.-smoothstep(.05,.30,length(fract(g)-.5)))*(.5+.5*sin(t*2.+h*900.))*.9;" +
      "r+=(vec3(1.,.90,.72)*.75+q*.5)*G;c=mix(c,mist(r,P,lens.y),real);al*=mix(1.,clamp(.93+.07*f+G*.4,0.,1.),real);}o=vec4(c,al);}");
    var skin = k.sheet(18, 1500, function (u, v) { return [u, v, 0]; });
    function line(n) {   // a middle line of n + 1 points and, below it, the direction that keeps the hose from twisting
      var t = gl.createTexture(), D = new Float32Array((n + 1) * 8); gl.bindTexture(gl.TEXTURE_2D, t); [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (s) { gl.texParameteri(gl.TEXTURE_2D, s[0], s[1]); });
      return { n: n, map: t, shape: function (at) {
        for (var i = 0; i <= n; i++) { D[i * 4 + 3] = 0; D.set(at(i / n), i * 4); }
        var x = [0, 0, 1]; for (i = 0; i <= n; i++) { var a = Math.max(0, i - 1) * 4, b = Math.min(n, i + 1) * 4, d = [D[b] - D[a], D[b + 1] - D[a + 1], D[b + 2] - D[a + 2]], l = Math.hypot(d[0], d[1], d[2]) || 1; d = [d[0] / l, d[1] / l, d[2] / l]; var c = x[0] * d[0] + x[1] * d[1] + x[2] * d[2]; x = [x[0] - d[0] * c, x[1] - d[1] * c, x[2] - d[2] * c]; l = Math.hypot(x[0], x[1], x[2]) || 1; x = [x[0] / l, x[1] / l, x[2] / l]; D.set(x, (n + 1 + i) * 4); }
        gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n + 1, 2, 0, gl.RGBA, gl.FLOAT, D);
      } };
    }
    // clouds: one soft puff, drawn once
    var puff = paintedOn(512, 320, function (g, w, h) { g.clearRect(0, 0, w, h); for (var i = 0; i < 150; i++) { var a = rnd(i + 1) * 6.28, f = Math.sqrt(rnd(i + 401)), x = w / 2 + Math.cos(a) * f * w * .33, y = h * .56 + Math.sin(a) * f * h * .20 - (1 - f) * h * .10, r = h * (.07 + .17 * rnd(i + 801) * (1.15 - f)), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, "rgba(255,255,255,.20)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); } });
    var cloudP = k.prog("in vec3 pos;in vec2 uv;out vec2 U;out vec3 P;uniform vec2 size;" + VIEW + "void main(){U=uv;P=rt(vec3(pos.xy*size,0.))+move;gl_Position=look(P);}",
      "in vec2 U;in vec3 P;uniform vec4 lens;uniform sampler2D map;uniform float alpha;out vec4 o;" + SKY + "void main(){float a=texture(map,U).a,up=texture(map,U-vec2(.03,.07)).a;vec3 c=mix(vec3(1.,.80,.86),vec3(.62,.36,.80),smoothstep(-.25,.45,up-a+U.y*.55-.2));c=mist(c,P,lens.y);o=vec4(c,smoothstep(0.,.8,a)*alpha);}"), quad = k.sheet(1, 1, function (u, v) { return [u - .5, .5 - v, 0]; });
    // dust in the air
    var MOTES = 420, ids = [], place = new Float32Array(MOTES * 3); for (var i = 0; i < MOTES; i++) { ids.push(i); place.set([rnd(i + 1500), rnd(i + 2500), rnd(i + 3500)], i * 3); }
    var dust = k.mesh(ids).set(place), dustP = k.prog("in vec3 pos;out float A;uniform float t,H;" + VIEW + "void main(){vec3 b=vec3(8.,5.,8.);vec3 p=(fract(pos+vec3(.006,.010,.004)*t*(.5+pos.zxy))-.5)*b+.12*sin(t*.4+pos*40.);p=rt(p)+move;gl_Position=look(p);float z=max(-p.z,.05),blur=.004/z;float s=(.0045+.004*pos.x)/z*1.6;float d=s+blur*.8;gl_PointSize=min(d*H,90.);A=clamp(s*s/(d*d)*2.4+.05,0.,.9)*smoothstep(.3,.9,z)*(1.-smoothstep(4.,8.,z));}",
      "in float A;uniform float alpha;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*2.;float a=(1.-smoothstep(.80,1.,d))*(.65+.35*smoothstep(.4,.95,d));o=vec4(vec3(1.,.86,.82),a*A*alpha);}");
    // the lens: everything is drawn aside first; what is bright glows, and only what brushes past the eye, or is lost in the distance, turns a little soft
    var L = null, lensA = k.prog(FULL, "in vec2 S;uniform sampler2D col;uniform highp sampler2D dep;uniform float amount;out vec4 o;void main(){vec2 u=vec2(S.x,1.-S.y);float z=.04/max(1.002-(texture(dep,u).r*2.-1.),.0021);o=vec4(texture(col,u).rgb,.5+.5*(.16*smoothstep(7.,12.,z)-.55*(1.-smoothstep(.45,1.25,z)))*amount);}"),
      lensB = k.prog(FULL, "in vec2 S;uniform sampler2D col;uniform vec2 px;uniform float R;out vec4 o;void main(){vec2 u=vec2(S.x,1.-S.y);vec4 m=texture(col,u);float c=m.a*2.-1.;vec3 sum=m.rgb;float W=1.,near=max(-c,0.);for(int i=1;i<44;i++){float f=sqrt(float(i)/44.),a=float(i)*2.39996;vec4 s=texture(col,u+vec2(cos(a),sin(a))*f*R*px);float q=s.a*2.-1.;float reach=q>c?min(abs(q),abs(c)*1.6):abs(q);float w=smoothstep(f-.12,f+.06,reach);w*=1.+1.6*smoothstep(1.7,2.7,s.r+s.g+s.b);sum+=s.rgb*w;W+=w;near=max(near,q<0.?w*-q:0.);}o=vec4(sum/W,near);}"),
      lensC = k.prog(FULL, "in vec2 S;uniform sampler2D col,soft,own;uniform float amount,t;out vec4 o;void main(){vec2 u=vec2(S.x,1.-S.y);u+=amount*.0042*vec2(sin(u.y*9.+t*.9)+.5*sin(u.y*17.-t*.6),cos(u.x*8.-t*.7)+.5*sin(u.x*15.+t*.5))*smoothstep(0.,.08,min(min(u.x,1.-u.x),min(u.y,1.-u.y)));vec2 e=(u-.5);vec2 ca=e*dot(e,e)*.010*amount;vec3 c=vec3(texture(col,u+ca).r,texture(col,u).g,texture(col,u-ca).b);vec4 b=textureLod(soft,u,1.1);float k=abs(texture(own,u).a*2.-1.);c=mix(c,b.rgb,smoothstep(.05,.30,max(k,b.a*.9)));" +
        "vec3 g=textureLod(soft,u,2.).rgb*.35+textureLod(soft,u,4.).rgb*.35+textureLod(soft,u,5.5).rgb*.30;vec3 l=max(g-.42,0.)*.55;c=mix(c,1.-(1.-c)*(1.-l),amount);c*=1.-.42*amount*smoothstep(.25,.85,length(e*vec2(1.,.9)));o=vec4(c,1);}");
    function tex(w, h, a, b, c, mip) { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, a, w, h, 0, b, c, null); var f = b === gl.RGBA ? gl.LINEAR : gl.NEAREST; [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (s) { gl.texParameteri(gl.TEXTURE_2D, s[0], s[1]); }); return t; }
    function into(t, d) { var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); return f; }
    function room_(W, H) {
      var s = Math.min(1, 2600 / Math.max(W, H)), w = Math.round(W * s), h = Math.round(H * s); if (L && L.w === w && L.h === h) return;
      if (L) { L.t.forEach(function (t) { gl.deleteTexture(t); }); L.f.forEach(function (f) { gl.deleteFramebuffer(f); }); L.b.forEach(function (b) { gl.deleteRenderbuffer(b); }); }
      var w2 = w >> 1, h2 = h >> 1, col = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), dep = tex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT), own = tex(w2, h2, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), soft = tex(w2, h2, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true), ms = gl.createFramebuffer(), rc = gl.createRenderbuffer(), rd = gl.createRenderbuffer(), n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms); [[rc, gl.RGBA8, gl.COLOR_ATTACHMENT0], [rd, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].forEach(function (b) { gl.bindRenderbuffer(gl.RENDERBUFFER, b[0]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, b[1], w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, b[2], gl.RENDERBUFFER, b[0]); });
      L = { w: w, h: h, w2: w2, h2: h2, col: col, dep: dep, own: own, soft: soft, ms: ms, flat: into(col, dep), fo: into(own), fs: into(soft) }; L.t = [col, dep, own, soft]; L.b = [rc, rd]; L.f = [ms, L.flat, L.fo, L.fs];
    }
    return {
      thing: thing, line: line,
      hose: function (l, v) { v.curve = l.map; v.n = l.n; v.t = performance.now() / 1000 % 6283; v.wind = v.wind || 0; v.turn_ = v.turn_ || 0; v.hue = v.hue || 0; hose(v); skin.draw(); },
      cloud: function (v) { v.map = puff; cloudP(v); quad.draw(); },
      dust: function (v) { dustP(v); dust.draw(gl.POINTS); },
      begin: function () { var s = k.size(); room_(s.W, s.H); gl.bindFramebuffer(gl.FRAMEBUFFER, L.ms); gl.viewport(0, 0, L.w, L.h); gl.depthMask(true); },
      end: function (amount) {
        var s = k.size(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, L.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, L.flat); gl.blitFramebuffer(0, 0, L.w, L.h, 0, 0, L.w, L.h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
        gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, L.w2, L.h2);
        gl.bindFramebuffer(gl.FRAMEBUFFER, L.fo); lensA({ col: L.col, dep: L.dep, amount: amount }); k.full.draw();
        gl.bindFramebuffer(gl.FRAMEBUFFER, L.fs); lensB({ col: L.own, px: [1 / L.w2, 1 / L.h2], R: Math.min(L.w2, L.h2) * .022 }); k.full.draw(); gl.bindTexture(gl.TEXTURE_2D, L.soft); gl.generateMipmap(gl.TEXTURE_2D);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, s.W, s.H); lensC({ col: L.col, soft: L.soft, own: L.own, amount: amount, t: performance.now() / 1000 % 6283 }); k.full.draw(); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
      }
    };
  }

  // ───────── Follow Receipt: the receipt that never stops ─────────
  function questions() {   // the unfollow receipt, with every question of the screens
    var ASK = [["Are you sure you want to unfollow?", "Unfollow"], ["Why are you ending this relationship?", "It’s personal."], ["How did you feel during this relationship?", "Joy"], ["What will you remember about this relationship?", "Good memories"], ["Are you hungry right now?", "No"], ["Did you drink water?", "Yes"], ["Do you still want to unfollow?", "Yes"], ["Are you sure?", "Yes"], ["So, you will never see me again?", "Yes"], ["Are you no longer curious about me?", "Yes"], ["Unfollow? Really?", "Yes"], ["Liar.", "I mean it"], ["How can you think so easily?", "Continue"], ["Do you really want a refund?", "Yes"]];
    return paintedOn(512, 4096, function (g, w, h) {
      g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.fillStyle = "#111"; g.textBaseline = "top"; var font = "Montserrat, Arial, sans-serif", y = 70;
      function rule() { g.save(); g.setLineDash([9, 7]); g.lineWidth = 2; g.strokeStyle = "#111"; g.beginPath(); g.moveTo(36, y); g.lineTo(w - 36, y); g.stroke(); g.restore(); y += 34; }
      function say(t, px, right) { g.font = "700 " + px + "px " + font; var line = ""; t.split(" ").forEach(function (word) { var next = line ? line + " " + word : word; if (g.measureText(next).width > w - 84) { put(line); line = word; } else line = next; }); put(line); function put(l) { g.fillText(l, right ? w - 42 - g.measureText(l).width : 42, y); y += px * 1.28; } }
      g.font = "900 50px " + font; g.fillText("UNFOLLOW", (w - g.measureText("UNFOLLOW").width) / 2, y); y += 84; rule();
      say("FOLLOWER: YOU", 24); say("ORDER #0123", 24); y += 24; rule();
      var room = (h - y - 560 - ASK.length * 0) / ASK.length;
      ASK.forEach(function (a) { var from = y; say(a[0], 32); y += 14; say("→ " + a[1], 26, true); y = from + room - 34; rule(); });
      y += 16; g.font = "900 44px " + font; g.fillText("REFUND RECEIPT", (w - g.measureText("REFUND RECEIPT").width) / 2, y); y += 78; say("You are no longer following : ME :(", 26); y += 26;
      for (var x = 60, i = 0; x < w - 64; i++) { var b = 2 + Math.floor(rnd(i + 1) * 4) * 2; if (i % 2 === 0) g.fillRect(x, y, b, 90); x += b; }
      y += 104; g.font = "700 26px monospace"; g.fillText("CANCEL_0123", (w - g.measureText("CANCEL_0123").width) / 2, y); y += 60; say("This receipt symbolizes the end of our connection.", 22);
    });
  }
  SCENES.endless = function () {
    var cam = k.camera(1500, 800, 500, 1600, 1000, .5), wall = hex("#e3e3e0"), LONG = 8;
    var tape = questions();
    var strip = k.sheet(1, 760, null, true), box = k.sheet(1, 1, function (u, v) { return [u - .5, .5 - v, 0]; });
    var paper = k.prog("in vec3 pos,nor;in vec2 uv;out vec2 U;out vec3 N,P;" + VIEW + "void main(){U=uv;P=rt(pos)+move;N=rt(nor);gl_Position=look(P);}",
      "in vec2 U;in vec3 N,P;uniform sampler2D map;uniform float dark,out_,start;out vec4 o;void main(){float v=out_*(1.-U.y)-start;v=fract(v+4.);vec3 n=normalize(N);bool front=dot(n,normalize(-P))>0.;if(!front)n=-n;float d=max(dot(n,normalize(vec3(-.3,.6,.75))),0.);" +
      "vec3 c=(gl_FrontFacing?vec3(.93):texture(map,vec2(U.x,v)).rgb);o=vec4(c*(.74+.28*d),1);}");
    var plate = k.prog("in vec3 pos;in vec2 uv;out vec2 U;" + VIEW + "uniform vec2 big;void main(){U=uv;gl_Position=look(rt(pos*vec3(big,1.))+move);}",
      "in vec2 U;uniform float a;out vec4 o;void main(){vec2 p=(U-.5)*vec2(5.,1.);float d=length(max(abs(p)-vec2(2.15,.1),0.))-.16;float m=1.-smoothstep(-.01,.03,d),s=1.-smoothstep(0.,.03,max(abs(p.x)-1.75,abs(p.y-.07)-.035));" +
      "float sh=(1.-smoothstep(-.02,.25,length(max(abs(p-vec2(0.,.07))-vec2(2.1,.08),0.))-.12))*.28;o=vec4(mix(vec3(.2),mix(vec3(.985)-.06*U.y,vec3(.1),s),m),max(m,sh)*a);}");
    k.play(function (p, t, cam) {
      var s = k.size(), end = step(.84, 1, p), unit = s.tall ? .74 * s.w : Math.min(.30 * s.w, .52 * s.h), z = cam.s * 1500 / unit, high = s.h / unit, H1 = high * .72, R = .26, floor = -.25;
      var out = mix(.75, LONG, clamp(p / .86) * .5 + step(0, .86, p) * .5), more = 12 * step(.30, .82, p), own = out, D = H1 - floor, far = -2 * R;
      out += more;
      strip.shape(function (u, v) {
        var q = v < .0001 ? .0001 : v, d = (1 - q) * out, x = u - .5, y, zz, w = Math.sin(d * 1.4 + t * .8) * .02;   // d: how far this bit is from the slot
        d = q * out;
        if (d < H1) { y = d; zz = w * .4 * d; }
        else if (d < H1 + Math.PI * R) { var a = (d - H1) / R; y = H1 + Math.sin(a) * R; zz = -R + Math.cos(a) * R; }
        else if (d < H1 + Math.PI * R + D) { y = H1 - (d - H1 - Math.PI * R); zz = far; }
        else {   // folds up on the floor, back and forth
          var e = d - H1 - Math.PI * R - D, L = 1.5, n = Math.floor(e / L), f = e / L - n, dir = n % 2 ? 1 - f : f; y = floor + n * .02 + Math.sin(f * Math.PI) * .34; zz = far - dir * L * .55 - n * .30; x += Math.sin(n * 1.7) * .12 * 1 + (n % 2 ? .05 : -.05) * f;
        }
        return [x, y, zz];
      });
      clear(wall); blend();
      var Q = qmul(spin([1, 0, 0], end * .50), spin([0, 1, 0], end * -.66)), T = cam.at(mix(0, s.tall ? -.62 : -.36, end), mix(-.78, -.52, end), z * mix(1, s.tall ? 2.9 : 1.55, end));
      var v = { lens: cam.L, rot: Q, move: T, map: tape, out_: out / LONG, start: more / LONG, dark: 0 }; paper(v); strip.draw();
      gl.disable(gl.DEPTH_TEST); plate({ lens: cam.L, rot: Q, move: add(T, turn(Q, [0, -.04, .02])), big: [1.5, .3], a: 1 }); box.draw();
    }, cam, 9, 10, .5, .5);
  };

  // ───────── Follow Receipt: how much does a follow weigh? ─────────
  // One follow receipt lies on the left. On the right the unfollow receipt keeps coming, and the scales tip. The hand can press a pan.
  SCENES.weigh = function () {
    var wall = hex("#e3e3e0"), tape = questions(), slip_ = k.picture(img + "follow-receipt.webp"), metal = k.solid(), ARM = 1.5, TOP = 2.25, HANG = 1.12, PAN = .74;
    function lathe(list, n) { return k.sheet(n || 48, list.length - 1, function (u, v) { var a = u * 6.2832, o = list[Math.round(v * (list.length - 1))]; return [Math.cos(a) * o[0], o[1], Math.sin(a) * o[0]]; }); }
    function curve(f, n) { var l = []; for (var i = 0; i <= n; i++) l.push(f(i / n)); return l; }
    function rod(a, b, R) { var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]), x = Math.abs(d[1]) / l > .9 ? [1, 0, 0] : [0, 1, 0]; d = d.map(function (c) { return c / l; }); var c = x[0] * d[0] + x[1] * d[1] + x[2] * d[2]; x = [x[0] - c * d[0], x[1] - c * d[1], x[2] - c * d[2]]; l = Math.hypot(x[0], x[1], x[2]); x = x.map(function (c) { return c / l; }); var y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]];
      return k.sheet(10, 1, function (u, v) { var t = u * 6.2832, p = mix3(a, b, v), r = typeof R === "function" ? R(v) : R; return add(p, [0, 1, 2].map(function (i) { return (x[i] * Math.cos(t) + y[i] * Math.sin(t)) * r; })); }); }
    var foot = lathe([[0, .11], [.10, .11], [.52, .10], [.60, .075], [.62, .04], [.60, 0], [.0, 0]].reduce(function (l, p) { l.push(p, p); return l; }, [])), stem = lathe(curve(function (v) { return [.034 + .05 * Math.pow(1 - v, 6) + .012 * Math.exp(-Math.pow((v - .55) * 14, 2)), .10 + v * (TOP - .10)]; }, 40), 24);
    var knob = lathe(curve(function (v) { var a = v * Math.PI; return [.085 * Math.sin(a), -.085 * Math.cos(a)]; }, 16), 24), beam = k.sheet(16, 60, function (u, v) { var a = u * 6.2832, x = (v * 2 - 1), r = .020 + .032 * (1 - x * x); return [x * ARM, Math.sin(a) * r * 1.35 + .05 * (1 - x * x), Math.cos(a) * r]; });
    var dish = lathe(curve(function (v) { var o = v < .5 ? v * 2 : 2 - v * 2, y = -HANG + .10 * Math.pow(o, 3.2); return [PAN * o, v < .5 ? y : y - .022]; }, 48), 64), wires = [0, 1, 2, 3].map(function (i) { var a = (i + .5) * Math.PI / 2; return rod([0, 0, 0], [Math.cos(a) * PAN * .985, -HANG + .095, Math.sin(a) * PAN * .985], .0065); });
    var strip = k.sheet(1, 1100, null, true), slip = k.sheet(24, 30, function (u, v) { var a = (u - .5) * 1.5; return [Math.sin(a) * .34, (1 - v) * .92, (Math.cos(a) - 1) * .34 + .10 * v - .05]; }), flat = k.sheet(1, 1, function (u, v) { return [u - .5, 0, v - .5]; });
    var paper = k.prog("in vec3 pos,nor;in vec2 uv;out vec2 U;out vec3 N,P;" + VIEW + "void main(){U=uv;P=rt(pos)+move;N=rt(nor);gl_Position=look(P);}",
      "in vec2 U;in vec3 N,P;uniform sampler2D map;uniform vec3 sun;uniform float side;uniform vec2 run;out vec4 o;void main(){vec3 n=normalize(N),v=normalize(-P);bool f=dot(n,v)*side>0.;if(dot(n,v)<0.)n=-n;float d=max(dot(n,normalize(sun)),0.);float w=U.y<.82?run.x*U.y/.82:run.x+run.y*(U.y-.82)/.18;vec3 c=f?texture(map,vec2(U.x,run.y>0.?1.-fract(w):U.y)).rgb:vec3(.95);o=vec4(c*(.72+.30*d),1);}");
    var shade = k.prog("in vec3 pos;in vec2 uv;out vec2 U;uniform vec2 big;" + VIEW + "void main(){U=uv;gl_Position=look(rt(pos*vec3(big.x,1.,big.y))+move);}", "in vec2 U;uniform float a;out vec4 o;void main(){float d=length(U-.5)*2.;o=vec4(.10,.10,.09,a*pow(1.-smoothstep(0.,1.,d),1.5));}");
    var tip = 0, speed = 0, last = 0, layer = 0, hand = [9, 9, 0], now = [0, 0], stage = k.el.firstElementChild;
    stage.addEventListener("pointermove", function (e) { var r = stage.getBoundingClientRect(); hand = [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2, 1]; }, { passive: true });
    stage.addEventListener("pointerdown", function (e) { var r = stage.getBoundingClientRect(); hand = [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2, 2.4]; setTimeout(function () { hand[2] = e.pointerType === "mouse" ? 1 : 0; }, 260); }, { passive: true });
    stage.addEventListener("pointerleave", function () { hand[2] = 0; });
    k.play(function (p, t) {
      var s = k.size(), dt = Math.min(.04, Math.max(.001, t - last)), f = 3.4, M = s.tall ? s.w * 1.5 : s.h; last = t;
      var lens = [f * M / s.w, f * M / s.h, s.tall ? 0 : -.24, s.tall ? -.20 : 0], far = Math.max(4.75 / 2 / (s.tall ? .97 : .66) * lens[0], 3.0 / 2 / .80 * lens[1]);
      now[0] += ((hand[2] ? hand[0] : 0) - now[0]) * .05; now[1] += ((hand[2] ? hand[1] : 0) - now[1]) * .05;
      var Q = qmul(spin([1, 0, 0], .17 - now[1] * .05), spin([0, 1, 0], mix(-.34, .20, step(0, 1, p)) + now[0] * .12)), mid = [0, 1.30, 0], sun = turn(Q, [-.45, .75, .60]);
      function V(w) { return add(turn(Q, add(w, [-mid[0], -mid[1], -mid[2]])), [0, 0, -far]); }
      function seen(w) { var q = V(w); return [(lens[0] * q[0]) / -q[2] - lens[2], (lens[1] * q[1]) / -q[2] - lens[3]]; }
      var fall = step(.03, .13, p), L = .66, H = .030, rows = 27 * step(.26, .90, p), whole = Math.floor(rows), w = rows / 27;
      if (whole !== layer) { speed += (whole > layer ? .10 : -.05); layer = whole; }   // every fold that lands is felt
      var ends = [-1, 1].map(function (d) { return [d * ARM * Math.cos(tip), TOP - d * ARM * Math.sin(tip), 0]; }), goal = -.13 * step(.10, .14, p) + (.13 + .30) * (1 - Math.exp(-3.4 * w)) / (1 - Math.exp(-3.4));
      ends.forEach(function (e, i) { var q = seen([e[0], e[1] - HANG, 0]); if (hand[2]) goal += (i ? 1 : -1) * .13 * hand[2] * Math.max(0, 1 - Math.hypot((q[0] - hand[0]) * s.w / s.h, q[1] - hand[1]) / .5); });
      speed += (34 * (clamp((goal + 1) / 2) * 2 - 1 - tip) - 3.2 * speed) * dt; tip = Math.max(-.42, Math.min(.42, tip + speed * dt));
      gl.disable(gl.BLEND); clear(wall);
      function solid(m, at, r, dark) { metal({ lens: lens, rot: r ? qmul(Q, r) : Q, move: V(at), big: 1, hi: dark ? [.22, .22, .22] : [1, 1, 1], lo: dark ? [.05, .05, .05] : [.60, .60, .59], ring: [0, 0, 0], sun: sun, rings: 0, rim: .06, alpha: 1, glow: 0 }); m.draw(); }
      blend(); gl.disable(gl.DEPTH_TEST);
      [[[.10, 0, -.05], [2.3, 1.9], .42]].concat(ends.map(function (e) { return [[e[0] + .15, 0, -.1], [2.5, 1.9], .13 + .16 * clamp(1.3 - (e[1] - HANG))]; })).forEach(function (o) { shade({ lens: lens, rot: Q, move: V(o[0]), big: o[1], a: o[2] }); flat.draw(); });
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
      solid(foot, [0, 0, 0]); solid(stem, [0, 0, 0]); solid(knob, [0, TOP + .07, 0], null, 1); solid(beam, [0, TOP, 0], spin([0, 0, 1], -tip));
      ends.forEach(function (e, i) {
        var sway = spin([0, 0, 1], -speed * .10 + Math.sin(t * .9 + i * 2) * .006), base = [e[0] + -speed * .10 * HANG, e[1] - HANG, 0];
        solid(knob, e, null, 1); solid(dish, e, sway); wires.forEach(function (m) { solid(m, e, sway, 1); });
        if (!i) {   // the follow: it comes down like a leaf
          if (fall > 0) { var up = (1 - fall) * 3.2, r = qmul(spin([0, 0, 1], Math.sin(up * 3) * .45 * Math.min(1, up)), spin([1, 0, 0], -up * .5)); paper({ lens: lens, rot: qmul(Q, qmul(sway, r)), move: V([base[0] + Math.sin(up * 2.4) * .35, base[1] + .01 + up, .22]), map: slip_, sun: sun, run: [0, 0], side: 1 }); slip.draw(); }
        } else if (rows > .01) {   // the unfollow: folds upon folds, still coming from above
          var pile = rows * L, high = 4.2, W = .70, turn_ = function (d) { var n = Math.floor(d / L), g = d / L - n; return [n, g, (n % 2 ? 1 - g : g) - .5]; }, end = turn_(pile), top = rows * H, z0 = end[2] * L * .92;
          strip.shape(function (u, v) {
            var d = v < .82 ? pile * v / .82 : pile + high * (v - .82) / .18, x = (u - .5) * W, y, z;
            if (d <= pile) { var q = turn_(d), side = Math.abs(q[2]) * 2, late = clamp((pile - d) / (L * 3)); y = q[0] * H + q[1] * H + (1 - side * side) * .035 * (1 - late); z = q[2] * L * .92; x += Math.sin(q[0] * 2.4) * .022; }
            else { var h = d - pile; y = top + h; z = mix(.34, z0, Math.exp(-h * 3.2)) + Math.sin(h * 2.2 - t * 1.2) * .035 * Math.min(1, h); x += Math.sin(h * 1.1 + t * .7) * .03 * Math.min(1, h); }
            return [x, y + .012, z];
          });
          paper({ lens: lens, rot: qmul(Q, sway), move: V(base), map: tape, sun: sun, run: [pile / (8 * W), high / (8 * W)], side: -1 }); strip.draw();
        }
      });
    }, null, 9, 10, .5, .5);
  };

  // ───────── The Paradox of Change: walk in ─────────
  SCENES.walk = function () {
    // picture, size, the cocoon's place in it and its height
    var SHOT = [["paradox-wide", 1800, 1200, .605, .53, .40], ["paradox-through", 1800, 1200, .485, .50, .56], ["paradox-close", 1007, 1076, .49, .49, .79]];
    var maps = SHOT.map(function (s) { return k.picture(img + s[0] + ".webp"); });
    var P = k.prog(FULL, "in vec2 S;uniform sampler2D a,b;uniform vec4 fa,fb;uniform vec2 ea,eb,sway;uniform vec2 pa,pb;uniform float za,zb,m,net;out vec4 o;" +
      // the blue nets are near, the room is far: near things grow faster as you walk
      "float close(sampler2D t,vec2 u){vec3 c=textureLod(t,u,5.5).rgb;return smoothstep(.30,.95,c.g*1.4+c.b*.35);}" +
      "vec3 view(sampler2D t,vec4 f,vec2 e,vec2 at,float z){vec2 u=e+(S-at)*f.xy;vec2 q=e+(u-e)/z;for(int i=0;i<4;i++){float d=close(t,q);q=e+(u-e)/(z*(1.+d*(z-1.)*.40))+sway*(.25+d)*.02;}return texture(t,q).rgb;}" +
      "float mesh(vec2 p,float w){vec2 g=vec2(p.x+p.y,p.x-p.y);vec2 f=fwidth(g);vec2 l=1.-smoothstep(vec2(w),vec2(w)+f*1.3,abs(fract(g)-.5)*2.*.5);return max(l.x,l.y);}" +
      "void main(){vec3 A=view(a,fa,ea,pa,za),B=view(b,fb,eb,pb,zb);vec3 c=mix(A,B,m);" +
      // a net you walk through while one place turns into the next
      "if(net>0.&&net<1.){float g=exp(net*3.2);vec2 p=(S-.5)*vec2(1.6,1.)/g;p.y+=.12*sin(p.x*7.+net*2.)+.05*sin(p.x*17.);float hang=smoothstep(.30,.16,abs(p.y+.02+.5*p.x*p.x));float l=mesh(p*vec2(44.,56.),.022)*hang*sin(3.1416*net);c=mix(c,vec3(.55,.52,1.),l*.6);}" +
      "o=vec4(c,1);}");
    function fit(i) { var s = SHOT[i], c = covers(s[1], s[2]), e = [s[3], s[4]]; return [c[0], c[1], clampTo(s[3], c[0]), clampTo(s[4], c[1])]; }
    function clampTo(c, share) { return Math.max(share / 2, Math.min(1 - share / 2, c)); }
    k.play(function (p, t) {
      var n = SHOT.length - 1, x = clamp((p - .02) / .90) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, m = step(.45, .85, f), A = SHOT[i], B = SHOT[i + 1], fa = fit(i), fb = fit(i + 1);
      // walk until the cocoon is as large, and stands where it does, in the next place
      var spot = function (s, f) { return [(s[3] - f[2]) / f[0] + .5, (s[4] - f[3]) / f[1] + .5]; }, sa = spot(A, fa), sb = spot(B, fb), same = Math.max(1.2, (B[5] / fb[1]) / (A[5] / fa[1])), za = Math.exp(Math.log(same) * Math.pow(Math.min(1, f / .85), 1.4)), go = step(0, .85, f), at = [mix(sa[0], sb[0], go), mix(sa[1], sb[1], go)];
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      P({ a: maps[i], b: maps[i + 1], fa: fa, fb: fb, ea: A.slice(3, 5), eb: B.slice(3, 5), pa: at, pb: sb, za: za, zb: 1 + .10 * step(.92, 1, p), m: m, net: f, sway: [Math.sin(t * .5), Math.cos(t * .37) * .6] }); k.full.draw();
    }, null, 9, 10, .5, .5);
  };

  // ───────── The Paradox of Change: eight shapes ─────────
  SCENES.shapes = function () {
    var cam = k.camera(1000, 503, 538, 1007, 1076, .5), wall = hex("#4326b8");
    // ten points of each drawing: tip, right side down, bottom, left side up, and two inside
    var D = [[136,28,180,150,231,210,230,388,140,365,36,308,116,180,111,124,132,108,188,273], [452,28,472,170,521,268,501,388,430,345,358,304,405,200,395,118,434,104,515,268], [732,28,815,198,837,265,830,388,735,350,656,302,669,200,667,105,715,140,830,266], [1034,28,1052,104,1140,237,1133,388,1040,352,965,306,978,200,979,104,1050,135,998,314], [116,414,165,535,194,551,197,745,140,773,62,720,41,645,104,457,175,558,182,645], [419,414,432,493,508,659,503,770,420,765,335,716,335,596,400,490,428,560,505,710], [721,414,732,490,840,652,827,767,720,765,619,724,610,580,675,491,723,478,769,714], [1019,414,1070,500,1136,574,1141,765,1060,765,918,700,967,620,961,496,1012,484,1113,673]].map(function (d) {
      var x0 = 0, y0 = d[1], lo = 9e9, hi = -9e9, i; for (i = 0; i < 20; i += 2) { lo = Math.min(lo, d[i]); hi = Math.max(hi, d[i]); } x0 = (lo + hi) / 2;
      var out = []; for (i = 0; i < 20; i += 2) out.push([(d[i] - x0) / 360, (d[i + 1] - y0) / 360]); return out;
    });
    var REAL = [496, 230, 560, 365, 668, 632, 660, 838, 520, 780, 374, 692, 388, 520, 389, 350, 467, 412, 655, 640], real = []; for (var i = 0; i < 20; i += 2) real.push([REAL[i], REAL[i + 1]]);
    var EDGE = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [7, 8], [8, 0], [8, 5], [8, 9], [9, 5], [9, 2]];
    var FACE = [[0, 1, 8], [0, 8, 7], [1, 2, 8], [8, 2, 9], [8, 9, 5], [7, 8, 5], [7, 5, 6], [9, 2, 3], [9, 3, 4], [9, 4, 5]], TONE = [.93, .84, 1, .97, 1.03, .88, .82, .92, .86, .9], N = 14;
    var lineF = [], j; for (j = 0; j < EDGE.length; j++) for (i = 0; i < N; i++) { var a = (j * (N + 1) + i) * 2; lineF.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    var lines = k.mesh(lineF, true), LP = new Float32Array(EDGE.length * (N + 1) * 6), LU = new Float32Array(EDGE.length * (N + 1) * 4), LN = new Float32Array(LP.length);
    var faces = k.mesh(Array.from({ length: FACE.length * 3 }, function (x, i) { return i; }), true), FP = new Float32Array(FACE.length * 9), FU = new Float32Array(FACE.length * 6), FN = new Float32Array(FACE.length * 9);
    var ink = k.prog("in vec3 pos;in vec2 uv;out vec2 U;uniform vec2 r;void main(){U=uv;gl_Position=vec4(pos.x/r.x*2.-1.,1.-pos.y/r.y*2.,0,1);}", "in vec2 U;uniform vec3 col;uniform float a,draw,flat_;out vec4 o;void main(){if(flat_<.5&&U.x>draw)discard;o=vec4(col*(flat_>.5?U.x:1.),a);}");
    k.play(function (p, t, cam) {
      var s = k.size(), n = D.length, x = clamp((p - .06) / .62) * (n - 1), i = Math.min(n - 2, Math.floor(x)), f = step(.18, .82, x - i), land = step(.70, .84, p), fill = step(.62, .82, p);
      var big = Math.min(s.h * .74, s.w * (s.tall ? 1.02 : .6)), cx = s.w * .5, top = (s.h - big) / 2, fitX = -cam.fit[2] / cam.fit[0] * s.w, fitY = -cam.fit[3] / cam.fit[1] * s.h, sc = s.w / (cam.fit[0] * 1007);
      var pts = D[i].map(function (q, j) {
        var a = [cx + mix(q[0], D[i + 1][j][0], f) * big, top + mix(q[1], D[i + 1][j][1], f) * big], pull = 1 - land; a[0] += Math.sin(t * .8 + j * 1.9) * 3.5 * pull; a[1] += Math.cos(t * .7 + j * 2.3) * 3 * pull;
        return [mix(a[0], fitX + real[j][0] * sc, land), mix(a[1], fitY + real[j][1] * sc, land)];
      });
      var mid = [0, 0]; pts.forEach(function (q) { mid[0] += q[0] / 10; mid[1] += q[1] / 10; });
      var wide = (s.tall ? 1.5 : 1.9) * mix(1, .5, fill), sag = .13 * mix(1, .35, land);
      EDGE.forEach(function (e, j) {   // every line hangs a little inward, like pulled cloth
        var A = pts[e[0]], B = pts[e[1]], mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, len = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = mid[0] - mx, dy = mid[1] - my, dl = Math.hypot(dx, dy) || 1, c = [mx + dx / dl * len * sag * (j < 8 ? 1 : .5), my + dy / dl * len * sag * (j < 8 ? 1 : .5)];
        for (var q = 0; q <= N; q++) { var u = q / N, v = 1 - u, X = v * v * A[0] + 2 * u * v * c[0] + u * u * B[0], Y = v * v * A[1] + 2 * u * v * c[1] + u * u * B[1], tx = v * (c[0] - A[0]) + u * (B[0] - c[0]), ty = v * (c[1] - A[1]) + u * (B[1] - c[1]), l = Math.hypot(tx, ty) || 1, o = (j * (N + 1) + q);
          LP.set([X - ty / l * wide, Y + tx / l * wide, 0, X + ty / l * wide, Y - tx / l * wide, 0], o * 6); LU.set([u, 0, u, 1], o * 4); }
      });
      lines.set(LP, LN, LU);
      FACE.forEach(function (F, j) { F.forEach(function (q, h) { FP.set([pts[q][0], pts[q][1], 0], j * 9 + h * 3); FU.set([mix(TONE[j], 1, land), 0], j * 6 + h * 2); }); }); faces.set(FP, FN, FU);
      clear(mix3(wall, hex("#3d1186"), land)); gl.disable(gl.DEPTH_TEST); blend();
      ink({ r: [s.w, s.h], col: hex("#ff4a1f"), a: fill * .97 + .03, draw: 1, flat_: 1 }); faces.draw();
      ink({ r: [s.w, s.h], col: mix3(hex("#ff7a55"), hex("#d5300f"), fill), a: 1 - land * .8, draw: step(0, .08, p + .035), flat_: 0 }); lines.draw();
    }, cam, .82, .93, .52, .47);
  };

  // ───────── Floating Between Realities: the dream breaks ─────────
  SCENES.shatter = function () {
    var room = k.picture(img + "floating-hero.webp"), dream = [2, 3, 4, 5, 6].map(function (n) { return k.picture(img + "floating-step-" + n + ".webp"); }), far = k.el.querySelector("[data-far]");
    var P = k.prog(FULL, "in vec2 S;uniform sampler2D room,a,b;uniform vec4 box,scr;uniform float m,near_,glitch,crack,fall,t,asp;uniform vec3 wall;out vec4 o;" +
      "float h(float n){return fract(sin(n*91.7)*4375.5);}vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5);}" +
      // what the iPad shows, with its signal coming apart
      "vec3 show(vec2 u){float g=glitch;float row=floor(u.y*26.),beat=floor(t*7.);float k=step(1.-g*.55,h(row+beat*3.1));u.x+=(h(row*2.3+beat)-.5)*.28*g*k;vec2 bl=floor(u*vec2(14.,8.));if(h(bl.x*7.+bl.y*31.+beat)<g*.16)u=(bl+.5+(u*vec2(14.,8.)-bl-.5)*.25)/vec2(14.,8.);" +
      "float s=.018*g;vec3 c;c.r=mix(texture(a,u+vec2(s,0)).r,texture(b,u+vec2(s,0)).r,m);c.g=mix(texture(a,u).g,texture(b,u).g,m);c.b=mix(texture(a,u-vec2(s,0)).b,texture(b,u-vec2(s,0)).b,m);return c*(1.-.10*g*step(.5,fract(u.y*150.)))*1.12;}" +
      "vec3 world(vec2 v){vec2 u=box.xy+(v-.5)*box.zw;vec2 i=(u-scr.xy)/scr.zw+.5;float r=min(min(i.x,1.-i.x),min(i.y,1.-i.y));vec3 c=texture(room,u).rgb;if(r>-.06){float e=fwidth(r)+.004;c=mix(c,vec3(.03,.02,.05),smoothstep(-.06,-.06+e,r)*near_);vec2 q=(i-.5)*vec2(1.,1.)+.5;c=mix(c,show(clamp(q,0.,1.)),smoothstep(0.,e,r)*near_);}return c;}" +
      "void main(){if(crack<=0.){o=vec4(world(S),1);return;}" +
      // shards: small near the hit, large at the edges
      "vec2 c=(S-.5)*vec2(asp,1.);float l=length(c);vec2 best=vec2(9.);vec2 id=vec2(0);float d1=9.,d2=9.;vec3 col=wall;float cover=0.;" +
      "for(int pass=0;pass<1;pass++){vec2 g=c*3.4;vec2 n=floor(g);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 q=n+vec2(x,y);vec2 w=q+.15+.7*h2(q);float d=distance(g,w);if(d<d1){d2=d1;d1=d;id=q;best=w;}else if(d<d2)d2=d;}}" +
      "float r=length(best/3.4),e=h(id.x*3.7+id.y*17.1+2.);float go=clamp(fall*1.9-r*.45-e*.35,0.,1.);float line=(1.-smoothstep(.0,.035,d2-d1))*step(l,crack*1.7)*crack;" +
      // a shard that has let go turns, shrinks and drops; behind it is the page
      "vec2 mid=best/3.4;vec2 v=c-mid;float grow=1.+go*go*2.4;float an=go*(e-.5)*2.4;v=mat2(cos(an),-sin(an),sin(an),cos(an))*v*grow;float inside=step(go,.001);" +
      "vec2 at=(mid+v+vec2((e-.5)*.02*crack))/vec2(asp,1.)+.5;vec3 pic=world(clamp(at+ (h2(id)-.5)*.03*crack,0.,1.));pic*=1.+(e-.5)*.30*crack;float edge=d2-d1;float keep=1.-smoothstep(edge-.02,edge+.02,go*1.25);" +
      "col=mix(wall,pic,keep);col=mix(col,vec3(.93,.86,1.),line*keep*.8);o=vec4(col,1);}");
    k.play(function (p, t) {
      var s = k.size(), W = 1800, H = 1173, c = covers(W, H), x = s.tall ? .42 : .5, start = [c[0] / 2 + (1 - c[0]) * x, .5], goal = [761 / W, 447 / H], sw = 66 / W, sh = 44 / H, asp = s.w / s.h;
      var go = Math.pow(step(.02, .62, p), 1), fillX = Math.min(sw / c[0], sh / c[1]) * .985, zoom = Math.exp(Math.log(fillX) * go), at = step(0, .8, go);
      var end = [goal[0], goal[1]], here = [mix(start[0], end[0], (1 - zoom) / (1 - fillX)), mix(start[1], end[1], (1 - zoom) / (1 - fillX))];
      var n = clamp((p - .10) / .62) * (dream.length - 1), i = Math.min(dream.length - 2, Math.floor(n));
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      P({ room: room, a: dream[i], b: dream[i + 1], m: step(.3, .7, n - i), box: [here[0], here[1], c[0] * zoom, c[1] * zoom], scr: [goal[0], goal[1], sw, sh], near_: step(.06, .3, p), glitch: step(.34, .72, p), crack: step(.68, .75, p), fall: step(.74, .98, p), t: t, asp: asp, wall: hex("#ff9a2e") }); k.full.draw();
      if (far) { far.textContent = Math.round(100 * (1 - go)) + " cm"; far.style.opacity = 1 - step(.70, .76, p); }
    }, null, 9, 10, .5, .5);
  };

  // ───────── Floating Between Realities: the drawings stand up ─────────
  SCENES.rise = function () {
    var F = 1100, art = k.picture(img + "floating-drawings.webp"), R = 1301 / 1318, card = k.sheet(1, 1, function (u, v) { return [u - .5, (.5 - v), 0]; });
    // the balls of the twelve drawings: x, y, radius (of 1186 x 1171), color
    var BALL = "155 41 21 0,140 158 48 1,242 265 37 1,60 262 22 2,197 284 22 2,379 41 21 0,526 64 21 0,465 139 26 1,393 284 36 1,491 341 21 3,860 38 15 0,763 86 23 1,629 150 19 0,744 248 61 1,715 342 23 0,1097 106 23 3,1018 278 50 3,104 438 16 0,226 467 20 0,241 542 45 1,106 604 23 0,63 731 20 1,419 416 19 0,516 533 33 0,362 625 45 1,467 737 19 0,814 479 18 0,799 581 51 1,651 650 18 0,850 726 18 0,938 428 21 0,1083 527 69 1,992 641 21 0,1130 692 20 0,143 815 19 0,258 869 19 0,85 899 28 1,244 1038 38 1,143 1057 19 0,379 857 24 0,553 914 24 0,446 953 52 1,349 1130 24 0,700 1018 16 0,860 1025 24 1,680 1132 18 0,984 858 16 0,1120 900 37 0,939 975 29 1,1050 1042 55 1,962 1123 20 0".split(",").map(function (b) { return b.split(" ").map(Number); });
    // on paper they keep the drawing's colors; in the dream they turn orange and yellow, like the real ones
    var WARM = [["#ffd23f", "#ff8a12"], ["#ffb43a", "#f4600c"], ["#ffee7d", "#ffb41e"], ["#ffa04a", "#ee4f12"]].map(function (c) { return c.map(hex); });
    function mixed(a, b) { var m = step(0, .3, deep); return [mix3(a[0], b[0], m), mix3(a[1], b[1], m)]; }
    var INK = [["#ffc08a", "#f26210"], ["#ffb3c4", "#f02d55"], ["#9a9a9a", "#111111"], ["#e6a5dc", "#a02a90"]].map(function (c) { return c.map(hex); }), ink = k.solid(), dream = dreamworks(), real = 0, orb = k.sheet(48, 30, function (u, v) { var a = u * 6.2832, b = v * Math.PI; return [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)]; });
    // the drawing is parted by color: paper and fine lines stay, green lifts, then blue, then the balls
    var P = k.prog("in vec3 pos;in vec2 uv;out vec2 U;" + VIEW + "uniform vec2 big;uniform float lift;void main(){U=uv;gl_Position=look(rt(vec3(pos.xy*big,lift))+move);}",
      "in vec2 U;uniform sampler2D map;uniform float part,night,a,lift,h;out vec4 o;void main(){vec3 c=texture(map,U).rgb;vec3 e=textureLod(map,U,h*5.2).rgb;float hi=max(c.r,max(c.g,c.b)),lo=min(c.r,min(c.g,c.b)),s=hi-lo;" +
      "float green=smoothstep(.12,.3,min(c.g-c.r,c.g-c.b)+.12)*smoothstep(.1,.3,s);float blue=smoothstep(.02,.16,c.b-c.r)*smoothstep(-.02,.05,c.b-c.g)*smoothstep(.12,.3,s)*(1.-green);float warm=smoothstep(.02,.14,c.r-c.g)*smoothstep(-.12,.04,c.r-c.b)*smoothstep(.08,.24,s);" +
      "vec3 neon=c;float al;if(part<.5){vec3 g=mix(c,vec3(.985),clamp(green+blue+warm+smoothstep(.0,.10,s),0.,1.));vec3 n=mix(vec3(.10,.02,.30),vec3(.42,.32,1.),smoothstep(.95,.55,hi)*(1.-smoothstep(.0,.1,s)));neon=mix(g,n,night);al=a;}" +
      "else if(part<1.5){al=green;neon=mix(c,vec3(.16,1.,.72),night);}else if(part<2.5){al=blue;neon=mix(c,c*vec3(.35,.28,.95)+vec3(.02,.0,.10),night);}else{al=warm;float w=smoothstep(.15,.9,lo);neon=mix(c,mix(vec3(1.,.42,.06),vec3(1.,.66,.25),w),night);}" +
      "if(h>0.){float q=part<2.5?smoothstep(.02,.2,e.b-e.r)*smoothstep(-.02,.06,e.b-e.g):smoothstep(.02,.2,e.r-e.g);al*=smoothstep(.30+.5*h,.42+.5*h,q);neon*=1.-.22*(1.-h)*night;}if(part>.5){if(al<.03)discard;al*=a;}o=vec4(neon,al);}");
    var shade = k.prog("in vec3 pos;in vec2 uv;out vec2 U;" + VIEW + "uniform vec2 big;void main(){U=uv;gl_Position=look(rt(vec3(pos.xy*big,.004))+move);}", "in vec2 U;uniform sampler2D map;uniform float a;out vec4 o;void main(){vec3 c=textureLod(map,U,3.).rgb;float s=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));o=vec4(.05,.02,.12,a*smoothstep(.12,.5,s));}");
    // Five balls, seventeen hoops and one tube of the drawings are the ones that become real. x, y, radius in the drawing.
    var REAL = [[393, 284, 36], [1083, 527, 69], [362, 625, 45], [446, 953, 52], [1050, 1042, 55]], taken = REAL.map(function (r) { return r.join(" "); });
    var RINGS = "931 807 21,994 845 29,1032 918 23,947 1003 29,1032 1107 31,1121 1024 21,1145 964 20,1117 832 32,1088 848 32,1064 865 32,1046 890 32,140 812 40,145 855 42,143 900 42,146 945 42,150 990 42,152 1034 42".split(",").map(function (b) { return b.split(" ").map(Number); });
    var LINE = [[945, 910], [1000, 899], [1050, 905], [1070, 945], [1040, 990], [985, 1015], [950, 1055], [960, 1105], [1010, 1130], [1075, 1118], [1112, 1075], [1108, 1030]];
    var Q, T, up, w = 1, D, deep, turnY, turnX, now_ = 0, last = 0, hand = { on: 0, x: 0, y: 0, tx: 0, ty: 0, to: 0, burst: 0 }, LOOSE = [], cam_;
    function on(x, y, h) { return add(T, turn(Q, [x / 1186 - .5, (.5 - y / 1171) * R, h])); }
    // The dream: a deep space around the visitor. Everything turns slowly in it, the pointer turns it further, and what the hand comes near drifts off.
    var stage = k.el.firstElementChild, PIVOT = -3.6;
    function where(e) { var r = stage.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2]; }
    stage.addEventListener("pointermove", function (e) { var a = where(e); hand.tx = a[0]; hand.ty = a[1]; hand.to = 1; }, { passive: true });
    stage.addEventListener("pointerleave", function () { hand.to = 0; });
    stage.addEventListener("pointerdown", function (e) { var a = where(e); hand.x = hand.tx = a[0]; hand.y = hand.ty = a[1]; hand.hit = 1; if (e.pointerType !== "mouse") { hand.to = 1; setTimeout(function () { hand.to = 0; }, 900); } }, { passive: true });
    var travel = 0;   // scrolling also moves the visitor forward, into the dream
    function spun(p) { return add(turn(qmul(spin([1, 0, 0], turnX), spin([0, 1, 0], turnY)), [p[0], p[1], p[2] - PIVOT]), [0, 0, PIVOT + travel]); }
    function made(v) { v.real = v.whole ? 1 : real; v.kind = v.kind || 0; v.seed = v.seed || 0; v.haze = v.haze === undefined ? 1 : v.haze; v.soft = v.kind === 2 || real < .02 ? 0 : 1 + last * 1.3 + v.seed * 3; dream.thing(v); }
    // where thing n floats: a place in the space, and a small orbit of its own. t may be a moment ago, for the trails.
    function float_(n, t) {
      var a = rnd(n + 11) * 6.28, far = 1.5 + (n < 60 && n % 3 === 0 ? 7 : 3.4) * Math.sqrt(rnd(n + 57)), high = (rnd(n + 91) - .5) * (2.4 + far * .35), v = .10 + .10 * rnd(n + 23), m = t * v + rnd(n + 7) * 6.28;
      return [Math.cos(a + t * .035) * far + Math.sin(m) * .28, high + Math.sin(m * 1.7 + 1) * .26, PIVOT + Math.sin(a + t * .035) * far * .72 + Math.cos(m * .8) * .28];
    }
    // the drift that a hand leaves behind, one for each thing
    function push(n, p, cam, dt) {
      var o = LOOSE[n] || (LOOSE[n] = [0, 0, 0, 0, 0, 0]), z = -(p[2] + o[2]); if (z > .2) {
        var x = (cam.L[0] * (p[0] + o[0]) - cam.L[2] * z) / z, y = (cam.L[1] * (p[1] + o[1]) - cam.L[3] * z) / z, ax = (x - hand.x) / cam.L[0], ay = (y - hand.y) / cam.L[1], d = Math.hypot(ax, ay) + .001; var f = Math.max(0, 1 - d / .30) * hand.on * 5 + (hand.burst === 1 ? Math.max(0, 1 - d / .62) * 90 : 0);
        o[3] += ax / d * f * z * .5 * dt; o[4] += ay / d * f * z * .5 * dt; o[5] -= f * .35 * dt;
      }
      for (var i = 0; i < 3; i++) { o[i + 3] += -o[i] * 1.1 * dt; o[i + 3] *= Math.exp(-1.1 * dt); o[i] += o[i + 3] * dt; }
      return add(p, [o[0] * deep, o[1] * deep, o[2] * deep]);
    }
    var sky = k.prog(FULL, "in vec2 S;uniform vec2 r,look;uniform float t,a;out vec4 o;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}" +
      "void main(){vec2 q=(S-.5)*vec2(r.x/r.y,1.)+look;float n=ns(q*1.5+vec2(t*.04,1.))*.62+ns(q*3.1-vec2(t*.05,3.))*.38;float m=S.y+.55*(n-.5);vec3 c=mix(vec3(.13,.05,.44),vec3(.45,.17,.72),smoothstep(-.1,.45,m));c=mix(c,vec3(.98,.45,.50),smoothstep(.35,.85,m));c=mix(c,vec3(1.,.70,.42),smoothstep(.72,1.15,m));o=vec4(c+(h(S*r)-.5)*.012,smoothstep(0.,.5,a*1.6-n*1.1));}");
    var FOG = hex("#8a3fb0"), haze = function (c, z) { return mix3(c, FOG, clamp((-z - 3) / 5.5) * .72 * deep); };
    // A strand is a string: where the hand comes near it bends towards it, unlike everything else, and the light of the touch runs along it.
    function strand(points) {
      var N = 48, l = dream.line(points), P = [], d = [], w = [], e = [], i; for (i = 0; i <= N; i++) { P.push([0, 0, 9]); d.push([0, 0]); w.push([0, 0]); e.push(0); }
      function near(list, i) { return list[Math.max(0, Math.min(N, i))]; }
      l.step = function (dt) {
        var L = cam_.L, a = [], g = []; for (i = 0; i <= N; i++) {
          var p = P[i], z = -p[2], f = 0, x = 0, y = 0; if (z > .3) { x = hand.x / L[0] * z - (p[0] - L[2] / L[0] * z); y = hand.y / L[1] * z - (p[1] - L[3] / L[1] * z); f = Math.max(0, 1 - Math.hypot(x, y) / z / .26); f *= f * hand.on; }
          var A = near(d, i - 1), B = near(d, i + 1), pluck = hand.burst * Math.max(0, 1 - Math.hypot(x, y) / Math.max(z, .3) / .4) * 3.2;
          a.push([0, 1].map(function (j) { return 150 * (A[j] + B[j] - 2 * d[i][j]) - 2.6 * d[i][j] + [x, y][j] * f * 34; })); w[i][1] += pluck; g.push(9 * (near(e, i - 1) + near(e, i + 1) - 2 * e[i]) + f * 3.4 + pluck * 12);
        }
        var fade = Math.exp(-1.5 * dt), dim = Math.exp(-.8 * dt); for (i = 0; i <= N; i++) { for (var j = 0; j < 2; j++) { w[i][j] = (w[i][j] + a[i][j] * dt) * fade; d[i][j] += w[i][j] * dt; } e[i] = Math.min(1.3, (e[i] + g[i] * dt) * dim); }
      };
      l.bend = function (at) { l.shape(function (v) {
        var p = at(v), k_ = v * N, i = Math.min(N - 1, Math.floor(k_)), f = k_ - i, q = [(1 - f) * (1 - f) * (1 - f) / 6, (3 * f * f * f - 6 * f * f + 4) / 6, (-3 * f * f * f + 3 * f * f + 3 * f + 1) / 6, f * f * f / 6], x = 0, y = 0, g = 0;
        for (var j = 0; j < 4; j++) { var o = near(d, i - 1 + j); x += o[0] * q[j]; y += o[1] * q[j]; g += near(e, i - 1 + j) * q[j]; }
        p = [p[0] + x * real, p[1] + y * real, p[2], g * real]; if (f < N / points) P[i] = p; return p;
      }); };
      return l;
    }
    function silk(l, v) {   // the strand and two fine threads that wind around it
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); dream.hose(l, v); var big = v.big, a = v.alpha; if (real > 0) [0, 3.1].forEach(function (o, i) { v.big = .0045; v.wind = big * (i ? 1.9 : 2.6); v.turn_ = o; v.alpha = a * real; v.hue += 2; dream.hose(l, v); }); gl.disable(gl.CULL_FACE); v.big = big; v.wind = 0; v.alpha = a;
    }
    // Soap bubbles rise now and then. A touch bursts them; a click blows a few new ones.
    var SOAP = []; for (var b_ = 0; b_ < 15; b_++) SOAP.push({ y: -1.2 + 2.5 * rnd(b_ + 900), n: b_, pop: 0 });
    function born(b, y) { b.n += 17; b.x = rnd(b.n + 911) * 2.2 - 1.1; b.y = y; b.pop = 0; b.age = 0; }
    SOAP.forEach(function (b) { born(b, b.y); });
    function soap(t, dt, air, L) {
      var list = []; if (hand.burst) SOAP.slice(0, 5).forEach(function (b, i) { if (b.pop || i < 4) { born(b, hand.y + (rnd(b.n + 31) - .5) * .12); b.x = hand.x + (rnd(b.n + 37) - .5) * .16; } });
      SOAP.forEach(function (b) {
        var z = 1.7 + 3.2 * rnd(b.n + 921), r = (.045 + .15 * Math.pow(rnd(b.n + 931), 2)) * (.6 + z * .18), grow = step(0, .8, b.age += dt); b.y += dt * (.045 + .05 * rnd(b.n + 941)) * 2.2 / z * 1.6; if (b.y > 1.35) born(b, -1.3);
        var X = b.x + Math.sin(t * .5 + b.n) * .05 + (turnY + .5) * -.10 / z, Y = b.y, p = [(X + L[2]) / L[0] * z, (Y + L[3]) / L[1] * z, -z];
        if (!b.pop && b.age > .9 && hand.on > .4 && Math.hypot((X - hand.x) / L[0] * z, (Y - hand.y) / L[1] * z) < r * 1.15) b.pop = .001;
        if (b.pop) { b.pop += dt * 3.2; if (b.pop >= 1) { born(b, -1.3); return; } for (var j = 0; j < 9; j++) { var a = j * .698 + b.n, o = r * (1 + b.pop * 1.5); list.push([p[2], add(p, [Math.cos(a) * o, Math.sin(a) * o - b.pop * b.pop * .12, 0]), r * .07 * (1 - b.pop), 1, b.n]); } }
        list.push([p[2], p, r * grow * (1 + b.pop * .25), Math.max(0, 1 - b.pop * 3), b.n]);
      });
      list.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (b) { if (b[3] <= 0) return; made({ lens: L, rot: spin([.3, 1, .2], t * .3 + b[4]), move: b[1], big: b[2], hi: hex("#ffffff"), lo: hex("#d8c8ff"), sun: [-.25, .75, .6], rim: .1, alpha: air * b[3], seed: b[4] % 7, kind: 1, haze: .3, whole: 1 }); orb.draw(); });
    }
    var worms = [strand(120), strand(120)], own = strand(220), hoop = k.sheet(96, 12, function (v, u) { var a = v * 6.2832, b = u * 6.2832, r = 1 + .034 * Math.cos(b); return [r * Math.cos(a), r * Math.sin(a), .034 * Math.sin(b)]; });
    function worm(n, v, t) {   // a tube that swims through the whole space
      var a = v * 5.2 + t * (.09 + n * .03) + n * 2.3, far = 2.1 + .9 * Math.sin(v * 7 + n + t * .13);
      return spun([Math.cos(a) * far * 1.15, Math.sin(v * 8.5 + n * 1.9 + t * .22) * 1.0 + (n - 1) * .8, PIVOT - .5 + Math.sin(a) * far * .62]);
    }
    function ringAt(i, t) { var p = spun(float_(i + 200, t)), a = rnd(i + 31) * 6.28 + t * (.25 + .3 * rnd(i + 44)); return { p: p, q: qmul(spin([Math.cos(a), Math.sin(a * .7), .3], a), Q) }; }
    SCENES.floating({
      paint: made, tubeLine: { shape: own.bend },
      hose: function (v) { v.real = real; v.ribs = 236; v.rib = 0; if (real > 0) { v.hue = 1.4; silk(own, v); } else dream.hose(own, v); },
      begin: function (p, q) { var a = step(.17, .36, p) * (1 - step(.12, .42, q)); this.lens = a; if (a > 0) dream.begin(); },
      end: function () { if (this.lens > 0) dream.end(this.lens); },
      at: .64,   // from here on the parts leave the dream for the room
      set: function (p, q, t, cam) {
        cam_ = cam; var s = k.size(), dt = Math.min(.05, Math.max(.001, t - last)); last = t; now_ = dt;
        up = step(.05, .20, p); deep = step(.17, .36, p); var tilt = step(.03, .20, p), z0 = cam.s * F / (Math.min(s.w * (s.tall ? .90 : .52), s.h * .84)), fly = step(.02, .24, p);
        travel = mix(-1.5, .35, step(.17, .72, p)) * deep;
        hand.x += (hand.tx - hand.x) * .12; hand.y += (hand.ty - hand.y) * .12; hand.on += (hand.to - hand.on) * .08; hand.burst = 0; if (hand.hit) { hand.burst = 1; hand.hit = 0; }
        turnY = -.5 + p * 2.6 + hand.x * hand.on * .34; turnX = Math.sin(t * .11) * .06 - hand.y * hand.on * .20;
        // the paper falls away under the visitor and dissolves
        Q = qmul(spin([1, 0, 0], mix(-.92 * tilt, -1.35, deep)), spin([0, 0, 1], -.38 * tilt - deep * .5)); T = add(cam.at(s.tall ? 0 : .30 * (1 - tilt), mix(s.tall ? -.30 : 0, -.06, tilt), mix(z0 * (s.tall ? 1 : 1.1), z0 * (s.tall ? .60 : .56), fly)), [0, -1.5 * deep, -.7 * deep]);
      },
      draw: function (p, q, t, cam, night) {
        var s = k.size(), gone = step(.04, .40, q), air = deep * (1 - step(.12, .42, q)), here_ = 1 - step(.25, .8, deep), i; real = air; blend();
        if (air > 0) { gl.disable(gl.DEPTH_TEST); sky({ r: [s.W, s.H], look: [turnY * .5, turnX], t: t, a: air }); k.full.draw(); gl.enable(gl.DEPTH_TEST); }
        if (air > 0) { var mz = -10.5 + travel * .5, up_ = mix(-.55, .52, step(.18, .60, p)), mx = (s.tall ? -.30 : -.52) + turnY * -.05; blend(); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); made({ lens: cam.L, rot: spin([.2, 1, .1], t * .04 + turnY * .4), move: [mx * -mz / cam.L[0], up_ * -mz / cam.L[1], mz], big: s.tall ? 1.5 : 2.1, hi: hex("#ffe27a"), lo: hex("#ff9a2e"), sun: [-.25, .75, .6], rim: .1, alpha: air, seed: 4, haze: .52, whole: 1 }); orb.draw(); gl.disable(gl.CULL_FACE); }
        if (here_ > 0) {
          var v = { lens: cam.L, rot: Q, move: T, big: [w, w * R], map: art, night: 0 }, H = .17 * up, B = Math.sin(t * .9) * .006 * up, layer = function (n, lift, h) { v.h = h || 0; v.part = n; v.lift = lift; v.a = here_; P(v); card.draw(); };
          gl.depthMask(false); layer(0, 0); v.a = .30 * up * here_; shade(v); card.draw();
          for (i = 0; i < 6; i++) layer(1, H * .30 + i * .0022 * up + B); for (i = 0; i < 16; i++) layer(2, H * .62 + Math.sin(i / 15 * 1.57) * .020 * up - B, i / 15); if (up < .3) layer(3, 0); gl.depthMask(true);
        }
        var glass = []; if (up > 0) BALL.forEach(function (b, i) {
          if (taken.indexOf(b[0] + " " + b[1] + " " + b[2]) >= 0) return; var d = mixed(INK[b[3]], WARM[i % 4]), small = 1 - gone; if (small <= 0) return;
          var a = on(b[0], b[1], .17 * up * (.95 + .9 * rnd(i + 3))), go = step(rnd(i + 63) * .4, .6 + rnd(i + 63) * .4, deep), m = push(i, mix3(a, spun(float_(i, t)), go), cam, now_); if (m[2] > -.35) return;
var o_ = { lens: cam.L, rot: spin([rnd(i) - .5, 1, rnd(i + 8) - .5], t * (.10 + .15 * rnd(i + 2)) * deep + i), move: m, big: b[2] / 1186 * mix(1, 6.6, go) * small, hi: d[0], lo: d[1], sun: [-.25, .75, .6], rim: .10, alpha: step(0, .3, up), seed: i * 1.7, kind: b[3] === 2 || i % 7 === 3 ? 1 : 0 };
          if (o_.kind && real > 0) glass.push(o_); else { o_.kind = 0; made(o_); orb.draw(); }
        });
        var self = this; [own].concat(worms).forEach(function (l) { l.step(now_); });
        // time shows too: every hoop drags the moments it has just been through
        if (air > 0) { gl.depthMask(false); RINGS.forEach(function (b, i) { for (var g = 1; g < 5; g++) { var o = LOOSE[100 + i] || [0, 0, 0], a = ringAt(i, t - g * .55); ink({ lens: cam.L, big: self.size(i), rot: a.q, move: add(a.p, [o[0] * deep, o[1] * deep, o[2] * deep]), hi: hex("#e4ff9a"), lo: hex("#7fd63a"), ring: [0, 0, 0], sun: [0, 1, .4], rings: 0, rim: 0, alpha: air * deep * .22 / g, glow: 0 }); hoop.draw(); } }); gl.depthMask(true); }
        this.glass = glass;
      },
      // what can be seen through comes last, from far to near
      after: function (p, q, t, cam) {
        var air = this.lens; if (air <= 0) return; var soft = [], i; blend();
        worms.forEach(function (m, n) { m.bend(function (v) { return worm(n * 2, v, t); }); silk(m, { lens: cam.L, big: .050 * deep, rot: [0, 0, 0, 1], move: [0, 0, 0], hi: hex("#d9a2ff"), lo: hex("#7a35b8"), ring: hex("#fff0fb"), sun: [-.25, .75, .6], rings: 0, rim: .1, alpha: air, glow: 0, real: 1, ribs: 300, rib: 0, hue: n * 2.6 }); });
        gl.depthMask(false);
        for (i = 0; i < 44; i++) { var a = rnd(i + 611) * 6.28, far = 2.2 + 7.5 * Math.sqrt(rnd(i + 633)), up_ = i % 6 === 0, c = spun([Math.cos(a) * far + Math.sin(t * .05 + i) * .4, up_ ? 1.2 + rnd(i + 5) : -1.75 - .5 * rnd(i + 655), PIVOT + Math.sin(a) * far]); if (c[2] < -.9) soft.push([c[2], c, i]); }
        soft.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (s) { var g = 2.2 + 2.0 * rnd(s[2] + 677); dream.cloud({ lens: cam.L, rot: [0, 0, 0, 1], move: s[1], size: [g * (rnd(s[2]) < .5 ? -1 : 1), g * .62], alpha: air * .85 * step(.9, 2.6, -s[0]) }); });
        this.glass.sort(function (a, b) { return a.move[2] - b.move[2]; }).forEach(function (g) { g.whole = 1; g.alpha *= air; made(g); orb.draw(); });
        soap(t, now_, air, cam.L);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE); var s_ = k.size(); dream.dust({ lens: cam.L, rot: qmul(spin([1, 0, 0], turnX), spin([0, 1, 0], turnY)), move: [0, 0, PIVOT + travel], t: t, H: s_.H * Math.min(1, 2600 / Math.max(s_.W, s_.H)), alpha: air }); blend(); gl.depthMask(true);
      },
      size: function (i) { return mix(RINGS[i][2] / 1186, .22 + .22 * rnd(i + 5), deep); },
      wide: function () { return mix(.0185, .056, deep); },
      seen: function () { return step(0, .3, up); },
      ball: function (i) { var b = REAL[i], n = 80 + i, go = step(.05, .9, deep); return { p: push(n, mix3(on(b[0], b[1], .17 * up * (1.1 + .12 * i)), spun(float_(n, last)), go), cam_, now_), r: b[2] / 1186 * mix(1, 5.8, go) }; },
      hoop: function (i) { var b = RINGS[i], a = ringAt(i, last), go = step(0, .9, deep); return { p: push(100 + i, mix3(on(b[0], b[1], .17 * up * (.30 + .02 * i)), a.p, go), cam_, now_), r: this.size(i), q: k.qmix(Q, a.q, go) }; },
      tube: function (v) { var a = v * (LINE.length - 1), i = Math.min(LINE.length - 2, Math.floor(a)), f = a - i, A = LINE[Math.max(0, i - 1)], b = LINE[i], c = LINE[i + 1], d = LINE[Math.min(LINE.length - 1, i + 2)];
        var m = [0, 1].map(function (j) { return .5 * (2 * b[j] + (c[j] - A[j]) * f + (2 * A[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - A[j] - 3 * c[j] + d[j]) * f * f * f); }); return mix3(on(m[0], m[1], .17 * up * .68), worm(1, v, last), step(0, .95, deep)); }
    });
  };

  // The burger, drawn from distances. `bare` leaves out the ground, so that it can stand in front of anything.
  function burger() {
    return k.prog("in vec3 pos;void main(){gl_Position=vec4(pos.xy,0,1);}", "uniform vec2 r,at,a;uniform float s,open,floor_,bare;uniform vec3 wall;out vec4 frag;mat3 M;" +
      "float sm(float x,float y,float k){float h=clamp(.5+.5*(y-x)/k,0.,1.);return mix(y,x,h)-k*h*(1.-h);}" +
      "float disc(vec3 p,float R,float h,float k){vec2 d=vec2(length(p.xz)-R+k,abs(p.y)-h+k);return min(max(d.x,d.y),0.)+length(max(d,0.))-k;}" +
      "float ell(vec3 p,vec3 e){float k=length(p/e),q=length(p/(e*e));return k*(k-1.)/max(q,.001);}" +
      "vec3 up(vec3 p,float y,float turn){p.y-=y*open;float c=cos(turn*open),q=sin(turn*open);p.xz=mat2(c,-q,q,c)*p.xz;return p;}" +
      "float top(vec3 p){p=up(p,1.45,.9);float d=ell(p-vec3(0.,.17,0.),vec3(1.,.92,1.));return -sm(-d,p.y-.19,.09);}" +
      "float patty(vec3 p){p=up(p,.0,1.2);return disc(p-vec3(0.,-.03,0.),1.0,.15,.14)+.012*sin(p.x*23.)*sin(p.z*19.+p.y*9.);}" +
      "float low(vec3 p){p=up(p,-1.25,-.6);return disc(p-vec3(0.,-.47,0.),.96,.25,.22);}" +
      "float cheese(vec3 p){p=up(p,.78,-1.1);vec3 q=vec3((p.x+p.z)*.7071,p.y-.165,(p.x-p.z)*.7071);float l=max(length(p.xz)-.97,0.);q.y+=(l*l+l*.62)*(1.-.75*open);vec2 d=abs(q.xz)-.9;float e=length(max(d+.06,0.))+min(max(d.x,d.y)+.06,0.)-.06;vec2 w=vec2(e,abs(q.y)-.03);return(min(max(w.x,w.y),0.)+length(max(w,0.))-.012)*.72;}" +
      // guacamole: a soft uneven spoonful that runs over the edge of the bun
      "float leaf(vec3 p){p=up(p,-.62,.7);float t=atan(p.z,p.x),l=length(p.xz),w=.5+.5*sin(t*5.+.6+.9*sin(t*2.));float R=.93+.17*w+.03*sin(t*11.+2.),y=p.y+.19+max(l-.86,0.)*(.35+.75*w);y+=.022*sin(p.x*13.+1.)*sin(p.z*11.)+.012*sin(p.x*27.)*sin(p.z*31.+2.);vec2 d=vec2(l-R+.075,abs(y)-.012);return(min(max(d.x,d.y),0.)+length(max(d,0.))-.075)*.6;}" +
      "float seeds(vec3 p){p=up(p,1.45,.9);float d=9.;if(p.y<.5)return 9.;for(int i=0;i<11;i++){float f=float(i),t=f*2.4,k=.16+.056*f;vec3 c=vec3(cos(t)*k,0.,sin(t)*k);c.y=.17+.92*sqrt(max(0.,1.-k*k));vec3 q=p-c;float g=f*1.7,cs=cos(g),sn=sin(g);q.xz=mat2(cs,-sn,sn,cs)*q.xz;d=min(d,ell(q,vec3(.055,.022,.028)));}return d*.8;}" +
      "float map(vec3 p){return min(min(min(top(p),patty(p)),min(low(p),cheese(p))),min(leaf(p),seeds(p)));}" +
      "vec3 skin(vec3 p){float t=top(p),k=patty(p),l=low(p),c=cheese(p),e=leaf(p),o=seeds(p),m=min(min(min(t,k),min(l,c)),min(e,o));if(m==o)return vec3(1.,.8,.5);if(m==c)return vec3(.97,.72,.1);if(m==e){vec3 g=up(p,-.62,.7);float s=sin(g.x*19.+sin(g.z*23.))*sin(g.z*17.+2.)*sin(g.y*15.+g.x*7.);vec3 c_=mix(vec3(.36,.60,.13),vec3(.62,.80,.27),smoothstep(-.5,.5,s));return s>.82?vec3(.72,.16,.08):s<-.86?vec3(.16,.36,.08):c_;}if(m==k)return vec3(.36,.12,.07);" +
      "if(m==t&&up(p,1.45,.9).y<.23)return vec3(1.,.86,.62);if(m==l&&up(p,-1.25,-.6).y>-.26)return vec3(1.,.86,.62);return vec3(.93,.42,.11);}" +
      "void main(){vec2 q=(gl_FragCoord.xy*2.-r)/min(r.x,r.y)-at;float ca=cos(a.x),sa=sin(a.x),cb=cos(a.y),sb=sin(a.y);M=mat3(ca,0.,-sa,0.,1.,0.,sa,0.,ca)*mat3(1.,0.,0.,0.,cb,sb,0.,-sb,cb);" +
      "vec3 o=M*vec3(0.,0.,8.),d=M*normalize(vec3(q/s,-5.8));vec3 col=wall;float seen=0.;if(floor_>0.&&d.y<0.){vec3 w=o+d*((-.72-o.y)/d.y);col*=1.-.5*floor_*exp(-pow(max(length(w.xz+vec2(.12,.1))-.55,0.)*2.6,2.));}" +
      // a tall round box around the layers keeps the march short
      "float A=dot(d.xz,d.xz),B=dot(o.xz,d.xz),C=dot(o.xz,o.xz)-1.7,D=B*B-A*C;if(D>0.){float t=(-B-sqrt(D))/A,e=(-B+sqrt(D))/A;vec3 p;bool hit=false;for(int i=0;i<96;i++){p=o+d*t;float h=map(p)*.85;if(h<.0015){hit=true;break;}t+=h;if(t>e)break;}" +
      "if(hit){seen=1.;vec2 v=vec2(.004,0.);vec3 n=normalize(vec3(map(p+v.xyy)-map(p-v.xyy),map(p+v.yxy)-map(p-v.yxy),map(p+v.yyx)-map(p-v.yyx)));vec3 L=normalize(M*vec3(-.35,.75,.75)),H=normalize(L-d);float ao=clamp(map(p+n*.09)/.09,0.,1.)*.55+clamp(map(p+n*.28)/.28,0.,1.)*.45,df=max(dot(n,L),0.),sh=1.,g=.04;" +
      "for(int i=0;i<12;i++){float h=map(p+n*.01+L*g);sh=min(sh,7.*h/g);g+=clamp(h,.03,.22);if(h<.001)break;}sh=clamp(sh,0.,1.);vec3 k=skin(p-n*.004);col=k*(vec3(.47,.43,.41)+.13*n.y+.72*df*mix(.45,1.,sh))*mix(.6,1.08,ao)+pow(max(dot(n,H),0.),38.)*.2*sh;col+=k*pow(1.+dot(d,n),3.)*.16;}}frag=vec4(col,bare>.5?seen:1.);}");
  }

  // ───────── Mini Mac ─────────
  SCENES.burger = function () {
    k.sharp(1.25);
    var P = burger();
    // Portions at ten U.S. fast food chains, 1986 to 2016, as in the research for the work: 162 to 201 grams
    var count = k.el.querySelector("[data-grams]"), year = k.el.querySelector("[data-year]"), pins = [].slice.call(k.el.querySelectorAll("[data-pin]"));
    k.play(function (p, t) {
      var s = k.size(), min = Math.min(s.w, s.h), grow = step(.08, .22, p), open = step(.27, .38, p) * (1 - step(.50, .58, p)), five = step(.60, .70, p), one = step(.775, .84, p), land = step(.80, .92, p);
      if (count) { count.textContent = Math.round(mix(162, 201, grow)) + " g"; year.textContent = Math.round(mix(1986, 2016, grow)); }
      // the poster stands in the middle of the stage; its burger is a little below
      var ph = Math.min(s.h * .86, s.w * .86 * 1558 / 1126), pw = ph * 1126 / 1558, aim = [(.497 - .5) * pw * 2 / min, -(.735 - .5) * ph * 2 / min], wall = mix3(hex("#d52b25"), hex("#f6b40e"), land);
      var side = s.tall ? [0, .34] : [.34, 0], keep = 1 - step(.56, .64, p), whole = (s.tall ? .60 : .66) * mix(1, 201 / 162, grow), split = s.tall ? .47 : .46;
      var size = mix(mix(mix(whole, split, step(.25, .37, p)), .92, step(.50, .58, p)), s.tall ? .21 : .23, five), spin_ = mix(.35, 6.28, step(0, .92, p)) + Math.sin(t * .4) * .08 * (1 - land);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.clearColor(wall[0], wall[1], wall[2], 1); gl.clear(gl.COLOR_BUFFER_BIT);
      // five small ones come out of the big one; each is drawn only in its own part of the screen
      var spots = s.tall ? [[0, .56], [-.64, .56], [.64, .56], [-.33, -.04], [.33, -.04]] : [0, -1, 1, -2, 2].map(function (n) { return [n * Math.min(.72, s.w / min * .40), .10]; }), many = five > 0 && one < 1;
      gl.enable(gl.SCISSOR_TEST);
      (many ? [4, 3, 2, 1, 0] : [0]).forEach(function (i) {
        var gone = i ? one : 0, q = [spots[i][0] * five * (1 + gone * 2.4), spots[i][1] * five + (i ? 0 : 0)]; q = [q[0] + side[0] * keep, q[1] + side[1] * keep]; if (!i) q = [mix(q[0], aim[0], land), mix(q[1], aim[1], land)];
        var z = i ? size : mix(size, pw * .54 / min / .95 * 1.12, land), half = Math.min(1.6, 1.35 * z + 2.4 * z * open) * min / 2 * (s.W / s.w), x = (s.w / 2 + q[0] * min / 2) * (s.W / s.w), y = (s.h / 2 + q[1] * min / 2) * (s.W / s.w), wide = 1.36 * z * min / 2 * (s.W / s.w);
        if (x + wide < 0 || x - wide > s.W) return;
        gl.scissor(Math.max(0, x - wide), Math.max(0, y - half), 2 * wide, 2 * half);
        P({ r: [s.W, s.H], at: q, a: [spin_ + i * .9 * five * (1 - gone), mix(-.20, -.06, land) - open * .06], s: z, open: open, floor_: (1 - open) * (1 - land) * (many ? .8 : 1), wall: wall, bare: 0 }); k.full.draw();
      });
      gl.disable(gl.SCISSOR_TEST);
      pins.forEach(function (e, i) {   // cheese, patty, guacamole
        var y = [.70, .0, -.80][i] * open, left = i === 1, o = step(.36, .39, p) * (1 - step(.49, .51, p)), k_ = size * min / 2, x = s.w / 2 + side[0] * min / 2 + (left ? -1 : 1) * k_ * .95; e.style.opacity = o;
        e.style.transform = "translate(" + x + "px," + (s.h / 2 - side[1] * min / 2 - y * k_) + "px)"; e.style.setProperty("--len", (s.tall ? 16 : 56) + "px");
      });
      k.photo.style.width = pw + "px"; k.photo.style.height = ph + "px"; k.photo.style.left = (s.w - pw) / 2 + "px"; k.photo.style.top = (s.h - ph) / 2 + "px";
      k.photo.style.opacity = step(.91, .975, p);
    }, null, 9, 10, .5, .5);
  };

  // ───────── Mini Mac: what if it were really for sale? ─────────
  // For people with no time: a pop-up truck, the app that finds it and reserves a pickup, and the posters on the way there.
  // Everything here was redrawn with AI in 2026, after the campaign and the app of 2023 (sources: side-scenes/mini-mac-app).
  function outline(w, h, R, e) {   // a rectangle with soft, continuous corners: points and the directions that point outward
    var L = [], M = 14; e = e || 2.5; for (var c = 0; c < 4; c++) for (var j = 0; j <= M; j++) { var a = (c + j / M) * Math.PI / 2, x = Math.cos(a), y = Math.sin(a), sx = c === 0 || c === 3 ? 1 : -1, sy = c < 2 ? 1 : -1, X = Math.pow(Math.abs(x), 2 / e), Y = Math.pow(Math.abs(y), 2 / e), nx = Math.pow(Math.abs(x), 2 - 2 / e), ny = Math.pow(Math.abs(y), 2 - 2 / e), l = Math.hypot(nx, ny); L.push([sx * (w / 2 - R + X * R), sy * (h / 2 - R + Y * R), sx * nx / l, sy * ny / l]); }
    L.push(L[0]); return L;
  }
  function rounded(pts) {   // the same for any shape: corners as x, y, radius, counterclockwise
    var L = []; pts.forEach(function (b, i) {
      var a = pts[(i + pts.length - 1) % pts.length], c = pts[(i + 1) % pts.length], u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(u[0], u[1]), lv = Math.hypot(v[0], v[1]); u = [u[0] / lu, u[1] / lu]; v = [v[0] / lv, v[1] / lv];
      var half = Math.acos(u[0] * v[0] + u[1] * v[1]) / 2, far = b[2] / Math.sin(half), m = [u[0] + v[0], u[1] + v[1]], lm = Math.hypot(m[0], m[1]), o = [b[0] + m[0] / lm * far, b[1] + m[1] / lm * far], from = Math.atan2(u[0], -u[1]), to = Math.atan2(-v[0], v[1]);
      while (to < from) to += 2 * Math.PI; for (var j = 0; j <= 8; j++) { var t = mix(from, to, j / 8), n = [Math.cos(t), Math.sin(t)]; L.push([o[0] + n[0] * b[2], o[1] + n[1] * b[2], n[0], n[1]]); }
    });
    L.push(L[0]); return L;
  }
  function same(p) { return p; }
  function shellOf(L, t, r, put) { var n = L.length - 1; return k.sheet(n, 20, function (u, v) { var o = L[Math.round(u * n)], b = v > .5, a = Math.min(1, (b ? 1 - v : v) / .4) * Math.PI / 2, side = Math.abs(v - .5) < .1, z = side ? (t / 2 - r) * (1 - (v - .4) / .1) : (b ? -1 : 1) * (t / 2 - r + r * Math.cos(a)), q = side ? 0 : r * (1 - Math.sin(a)); return (put || same)([o[0] - o[2] * q, o[1] - o[3] * q, z]); }); }
  function capOf(L, q, z, put, mid) { var n = L.length - 1, c = mid || [0, 0]; return k.sheet(n, 1, function (u, v) { var o = L[Math.round(u * n)]; return (put || same)([mix(c[0], o[0] - o[2] * q, v), mix(c[1], o[1] - o[3] * q, v), z]); }); }
  function shell(w, h, t, R, r, put) { return shellOf(outline(w, h, R), t, r, put); }
  function cap(w, h, R, q, z, put) { return capOf(outline(w, h, R), q, z, put); }

  // The street: a truck that is a burger shop, posters, and a quiet city of plain blocks. Units: about a meter and a half.
  function street(shot) {
    var P = k.prog("in vec3 pos,nor;in vec2 uv;out vec3 N,P,O;out vec2 U;uniform vec3 size,face;" + VIEW + "void main(){O=pos*size;P=rt(O)+move;N=rt(dot(face,face)>0.?face:nor);U=uv;gl_Position=look(P);}",
      "in vec3 N,P,O;in vec2 U;uniform sampler2D map,inside;uniform vec3 tone,wall,sun,sky,eye,seed;uniform float kind,shine,alpha,out_,fogs;uniform vec2 half_;out vec4 o;float rb(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}" +
      "void main(){vec3 n=normalize(N),v=normalize(-P);if(kind>2.5&&kind<3.5){float d=rb((U-.5)*half_*2.,half_-.16,.12);o=vec4(.17,.07,.02,alpha*(1.-smoothstep(-.16,.15,d)));return;}" +
      "if(dot(n,v)<0.)n=-n;float fog=smoothstep(1.5,12.,-P.z+abs(P.x)*.35-fogs);vec3 c=tone;float dark=1.;" +
      // the painted side: the shop window looks into the truck, and the hatch throws a shade under it
      "if(kind>.5&&kind<1.5){vec2 u=vec2(O.x/half_.x*.5+.5,.5-O.y/half_.y*.5);c=texture(map,u).rgb*1.16;vec2 w=(u-vec2(.4745,.268))/vec2(.4567,.407);if(all(greaterThan(w,vec2(0.)))&&all(lessThan(w,vec2(1.)))){vec3 d=O-eye;vec2 s=d.xy/max(-d.z,.05)*.34/(half_*2.*vec2(.4567,.407));w=.5+(w-.5+vec2(s.x,-s.y))*.80;vec3 i=texture(inside,w).rgb*mix(.10,1.12,out_);o=vec4(i,1);return;}" +
      "float h=(u.y-.20)/.42;if(u.x>.45&&u.x<.955&&h>0.)dark=1.-.30*out_*(1.-smoothstep(.35,1.,h));}" +
      "if(kind>1.5&&kind<2.5){c=texture(map,U).rgb;o=vec4(mix(c*1.02,wall,fog),1);return;}" +
      "if(kind>5.5)c=mix(tone,vec3(1.,.97,.9),step(.5,fract(O.x*4.4+.02)));" +
      "float d=dot(n,normalize(sun))*.5+.5,h=dot(n,sky)*.5+.5;vec3 l=c*(.34+.30*h+.52*d*d)*dark;float e=1.-max(dot(n,v),0.);vec3 r=reflect(-v,n);l+=shine*(smoothstep(.80,.97,dot(r,normalize(sun)))*.55+e*e*e*.30+smoothstep(.25,.75,dot(r,sky))*.10);" +
      // the blocks of the city: the wall's own color, with windows that are hardly there
      "if(kind>3.5&&kind<4.5){vec2 g=vec2(O.x+O.z,O.y)*vec2(2.6,2.2)+seed.xy;vec2 a=abs(fract(g)-.5);float w=step(a.x,.27)*step(a.y,.30)*(1.-step(.5,abs(n.y)*0.+abs(dot(n,sky))));l=mix(l,l*.90,w);l=mix(l,wall,.45);}" +
      "o=vec4(mix(l,wall,fog),alpha);}");
    var cube = (function () { var p = [], n = [], u = [], f = []; [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(function (d, i) { var a = d[0] ? [0, 1, 0] : [1, 0, 0], b = d[2] ? [0, 1, 0] : [0, 0, 1]; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { for (var j = 0; j < 3; j++) { p.push((d[j] + a[j] * s[0] + b[j] * s[1]) / 2); n.push(d[j]); } u.push(s[0] / 2 + .5, .5 - s[1] / 2); }); f.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); }); return k.mesh(f).set(new Float32Array(p), new Float32Array(n), new Float32Array(u)); })();
    var slab = k.sheet(1, 1, function (u, v) { return [u - .5, .5 - v, 0]; });
    var LONG = 2.5, HIGH = 1.37, DEEP = 1.16, box = shell(LONG, HIGH, DEEP, .13, .07), side = cap(LONG, HIGH, .13, .07, DEEP / 2);
    var CAB = rounded([[-.05, -.56, .06], [1.0, -.56, .10], [1.0, -.10, .20], [.58, .50, .18], [-.05, .50, .06]]), cab = shellOf(CAB, 1.08, .09), cabSide = capOf(CAB, .09, .54, null, [.4, -.1]);
    var PANE = rounded([[.12, .02, .05], [.77, .02, .05], [.53, .39, .06], [.12, .39, .05]]), pane = capOf(PANE, 0, .546, null, [.3, .18]);
    var round = function (R, t) { var L = outline(2 * R, 2 * R, R, 2); return [shellOf(L, t, .03), capOf(L, .03, t / 2)]; }, tyre = round(.265, .20), hub = round(.135, .06), lamp = round(.075, .05), arch = capOf(outline(.66, .66, .33, 2), 0, 0);
    var frame = shell(1.02, 1.64, .13, .06, .02), RED = hex("#d52b25"), INK = hex("#221009"), WHITE = hex("#fff7e6"), GOLD = hex("#ffc22e");
    var CITY = [[-13, 3.0, 2.0], [-10.6, 4.4, 1.9], [-8.3, 2.7, 2.1], [-6.0, 5.0, 1.9], [-3.7, 3.4, 2.0], [-1.5, 4.7, 1.7], [.7, 2.9, 2.0], [2.9, 4.2, 1.8], [5.2, 3.3, 2.1], [7.6, 5.2, 1.9]];
    var lens, Q, Qc, to, far, wall, sun, sky, fogs;
    function V(w) { return add(turn(Q, [w[0] - to[0], w[1] - to[1], w[2] - to[2]]), [0, 0, -far]); }
    function put(m, at, v, r) { v.lens = lens; v.rot = r ? qmul(Q, r) : Q; v.move = V(at); v.size = v.size || [1, 1, 1]; v.face = v.face || [0, 0, 0]; v.kind = v.kind || 0; v.tone = v.tone || WHITE; v.alpha = v.alpha === undefined ? 1 : v.alpha; v.shine = v.shine === undefined ? .5 : v.shine; v.wall = wall; v.sun = sun; v.sky = sky; v.fogs = fogs; v.map = v.map || shot.side; v.inside = shot.inside; v.half_ = v.half_ || [1, 1]; P(v); m.draw(); }
    return {
      at: V,
      // look at a point, from an angle, a way off
      look: function (l, w, target, q, d, fog) { lens = l; wall = w; to = target; Q = q; Qc = [-q[0], -q[1], -q[2], q[3]]; far = d; fogs = fog; sun = turn(q, [-.42, .80, .62]); sky = turn(q, [0, 1, 0]); },
      ground: function (show, shades) {
        var flat = spin([1, 0, 0], -Math.PI / 2);
        put(slab, [0, 0, 0], { size: [60, 60, 1], face: [0, 0, 1], tone: mix3(wall, [1, 1, 1], .10), shine: 0 }, flat);
        gl.disable(gl.DEPTH_TEST); blend();
        if (show > 0) { put(slab, [0, .001, 2.05], { size: [60, 1.7, 1], face: [0, 0, 1], tone: mix3(wall, INK, .16), shine: 0, alpha: show }, flat); for (var i = -14; i < 9; i++) put(slab, [i * 1.2, .002, 2.05], { size: [.55, .05, 1], face: [0, 0, 1], tone: WHITE, shine: 0, alpha: show * .8 }, flat); }
        shades.forEach(function (s) { put(slab, [s[0], .003, s[1]], { kind: 3, size: [s[2] + .5, s[3] + .5, 1], half_: [s[2] / 2 + .25, s[3] / 2 + .25], alpha: s[4] }, flat); });
        gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
        if (show > 0) CITY.forEach(function (c, i) { var h = c[1] * show; put(cube, [c[0], h / 2, -4.6 - (i % 3) * .7], { kind: 4, size: [c[2], h, 1.8], tone: wall, shine: 0, seed: [i * .37, h / 2 * 2.2, 0] }); });
      },
      truck: function (x, open, roll, t) {
        var y = Math.sin(t * 9) * .004 * (1 - open), b = [x - .30, 1.03 + y, 0], c = [x + .98, .90 + y, 0], eye = add(add(turn(Qc, [0, 0, far]), to), [-b[0], -b[1], -b[2]]);
        put(box, b, { tone: hex("#35b7a4") }); put(side, b, { kind: 1, face: [0, 0, 1], map: shot.side, half_: [LONG / 2, HIGH / 2], eye: eye, out_: open, shine: .25 });
        put(cab, c, { tone: RED }); put(cabSide, c, { tone: RED, face: [0, 0, 1] }); put(pane, c, { tone: hex("#35241c"), face: [0, 0, 1], shine: 1.2 });
        put(cube, add(c, [.783, .194, 0]), { tone: hex("#35241c"), size: [.03, .42, .84], shine: 1.2 }, spin([0, 0, 1], Math.atan2(.42, .60)));   // windscreen
        put(cube, [x + .35, .33, 0], { tone: INK, size: [3.05, .10, 1.0], shine: 0 }); put(cube, add(c, [.99, -.50, 0]), { tone: WHITE, size: [.09, .12, 1.10] });
        [-.36, .36].forEach(function (z) { var r = spin([0, 1, 0], Math.PI / 2); put(lamp[0], add(c, [.97, -.27, z]), { tone: GOLD }, r); put(lamp[1], add(c, [.97, -.27, z]), { tone: hex("#fff1c2"), face: [0, 0, 1] }, r); });
        [-1.02, 1.36].forEach(function (w) {
          put(arch, [x + w, .30, w < 0 ? .5805 : .5415], { tone: INK, face: [0, 0, 1], shine: 0 });
          [.50, -.50].forEach(function (z) { var r = spin([0, 0, 1], -roll); put(tyre[0], [x + w, .265, z], { tone: INK, shine: .3 }, r); put(tyre[1], [x + w, .265, z], { tone: INK, face: [0, 0, 1], shine: .2 }, r); put(hub[0], [x + w, .265, z + .09], { tone: WHITE }, r); put(hub[1], [x + w, .265, z + .09], { tone: WHITE, face: [0, 0, 1] }, r); put(cube, [x + w, .265, z + .125], { tone: RED, size: [.17, .035, .012] }, r); });
        });
        // the hatch goes up and becomes the awning; a counter comes out below the window
        var hinge = [b[0] - LONG / 2 + LONG * .7028, b[1] + HIGH / 2 - HIGH * .245, DEEP / 2 + .012], a = -1.9 * open, r = spin([1, 0, 0], a), h = .56;
        put(cube, add(hinge, turn(r, [0, -h / 2, .02])), { kind: 6, tone: RED, size: [1.26, h, .03], shine: .2 }, r);
        put(cube, [hinge[0], .955 + y, DEEP / 2 + .13 * open], { tone: WHITE, size: [1.28, .04, .30 * open + .01] });
      },
      counter: function (x, i) { return V([x - .30 - LONG / 2 + LONG * .7028 + i, .975, DEEP / 2 + .17]); },
      poster: function (x, z, a, map, up) {
        var r = qmul(spin([0, 1, 0], a), spin([1, 0, 0], (1 - up) * -1.5)), at = [x, .0, z]; function on(p) { return add(at, turn(r, p)); }
        put(cube, on([0, .06, 0]), { tone: INK, size: [.74, .12, .30], shine: .2 }, r); put(frame, on([0, .98, 0]), { tone: INK, shine: .8 }, r); put(slab, on([0, .98, .068]), { kind: 2, map: map, size: [.92, .92 * 1500 / 900, 1], face: [0, 0, 1] }, r);
      }
    };
  }

  SCENES.app = function () {
    var WIDE = .719, HIGH = 1.5, THICK = .0875, EDGE = .020, ROUND = .125, HW = WIDE / 2 - .034, HH = HIGH / 2 - .034, PX = 2 * HW / 900;
    var shot = {}; ["order-1", "order-3", "order-5", "track", "ticket", "side", "inside", "ad-1", "ad-2", "ad-3"].forEach(function (n) { shot[n] = k.picture(img + "mac-" + n + ".webp"); });
    var town = street(shot), body = shell(WIDE, HIGH, THICK, ROUND, EDGE), glass = cap(WIDE, HIGH, ROUND, EDGE, THICK / 2);
    var keys = [[1, .150, .200], [1, -.235, .150], [-1, .390, .070], [-1, .265, .125], [-1, .110, .125]].map(function (b) { var put = function (p) { return [b[0] * (WIDE / 2 + p[2] + .001), p[1] + b[1], p[0]]; }; return [shell(.036, b[2], .012, .018, .004, put), cap(.036, b[2], .018, .004, .006, put), b[0]]; });
    var STUDIO = "uniform vec3 wall;uniform float sweep;float box(vec3 d,vec3 L,vec3 R,vec2 e,float s){float c=dot(d,L);if(c<=.02)return 0.;R=normalize(R-L*dot(R,L));vec3 U=cross(L,R);vec2 q=abs(vec2(dot(d,R),dot(d,U))/c)-e;return 1.-smoothstep(-s,s,max(q.x,q.y));}" +
      "vec3 env(vec3 d,float s){vec3 c=wall*(.62+.40*d.y)+.12;float k=cos(sweep),q=sin(sweep);vec3 e=vec3(k*d.x+q*d.z,d.y,-q*d.x+k*d.z);c+=vec3(1.,.97,.94)*box(e,normalize(vec3(-1.,.22,.50)),vec3(0,0,1),vec2(.15,1.5),s)*2.6;c+=vec3(1.,.93,.90)*box(e,normalize(vec3(1.,.05,.55)),vec3(0,0,1),vec2(.07,1.8),s)*2.;return c+vec3(.95,.97,1.)*box(d,normalize(vec3(.1,1.,.35)),vec3(1,0,0),vec2(1.3,.20),s)*1.9;}";
    // kind 0: the frame, 1: the glass and the screen
    var P = k.prog("in vec3 pos,nor;out vec3 N,P,O;uniform vec3 face;" + VIEW + "void main(){O=pos;P=rt(O)+move;N=rt(dot(face,face)>0.?face:nor);gl_Position=look(P);}",
      "in vec3 N,P,O;uniform sampler2D app,next;uniform vec3 tone;uniform float kind,slide;uniform vec2 half_;out vec4 o;" + STUDIO +
      "float rb(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}" +
      "void main(){vec3 n=normalize(N),v=normalize(-P);if(dot(n,v)<0.)n=-n;float e=clamp(dot(n,v),0.,1.);" +
      "if(kind<.5){vec3 l=env(reflect(-v,n),.12);o=vec4(l*mix(tone,vec3(1.),pow(1.-e,4.)*.35)+tone*env(n,1.1)*.55+max(l-.9,0.)*.12,1);return;}" +
      "float d=rb(O.xy,half_,.095),w=max(fwidth(d),.0008);vec2 u=vec2((O.x+half_.x)/(2.*half_.x),(half_.y-O.y)/(2.*half_.y));" +
      // the next screen slides over the one before it
      "vec2 a=vec2(u.x+slide*.28,u.y),b=vec2(u.x-1.+slide,u.y);vec3 A=texture(app,a).rgb*(1.-.35*slide),B=texture(next,b).rgb,s=b.x>=0.&&slide>0.?B:A;float isl=rb(O.xy-vec2(0.,half_.y-.045),vec2(.076,.0205),.0205);float hold=rb(O.xy+vec2(0.,half_.y-.017),vec2(.115,.0035),.0035);s=mix(s,s*.12,1.-smoothstep(-w,w,hold));s=mix(s,vec3(.004),1.-smoothstep(-w,w,isl));s=mix(vec3(.004),s,1.-smoothstep(-w,w,d));" +
      "o=vec4(s+env(reflect(-v,n),.03)*(.03+.9*pow(1.-e,5.)),1);}");
    var slab = k.sheet(1, 1, function (u, v) { return [u - .5, .5 - v, 0]; });
    var ground = k.prog(FULL, "in vec2 S;uniform vec3 wall;uniform vec2 r,at,size;uniform float a,dark;out vec4 o;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}void main(){float w=r.x/r.y;vec2 q=(S-.5)*vec2(w,1.),c=at*vec2(w,-1.)*.5;vec3 k=wall*(1.05-.17*smoothstep(.15,1.1,length(q+vec2(.1,.1))));" +
      "vec2 s=q-c-vec2(.03,.075);float e=cos(a),f=sin(a);s=vec2(e*s.x-f*s.y,f*s.x+e*s.y);vec2 b=abs(s)-size*.5+.09;float l=length(max(b,0.))+min(max(b.x,b.y),0.)-.09;k*=1.-dark*(1.-smoothstep(-.12,.15,l));o=vec4(k+(h(S*r)-.5)*.010,1);}");
    // The burger is drawn once a moment, aside, and then set down as often as it is needed.
    var B = burger(), SIZE = 700, pot = gl.createTexture(), pan = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, pot); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SIZE, SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (s) { gl.texParameteri(gl.TEXTURE_2D, s[0], s[1]); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, pan); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pot, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    var bun = k.prog("in vec3 pos;in vec2 uv;out vec2 U;uniform vec2 size;uniform float lean;" + VIEW + "void main(){U=uv;vec2 p=pos.xy*size;float c=cos(lean),s=sin(lean);gl_Position=look(vec3(c*p.x-s*p.y,s*p.x+c*p.y,0.)+move);}",
      "in vec2 U;uniform sampler2D map;uniform float flip,shade;out vec4 o;void main(){if(shade>0.){float d=length(U-.5)*2.;o=vec4(.16,.03,.0,shade*(1.-smoothstep(.1,1.,d)));return;}vec4 c=texture(map,vec2(flip>.5?1.-U.x:U.x,1.-U.y));o=vec4(c.rgb,smoothstep(.25,.75,c.a));}");
    var GOLD = hex("#ffc22e"), TEAL = hex("#35b7a4"), CREAM = hex("#f6dfb4"), hand = [0, 0], now = [0, 0], REST = .335;   // REST: how far below its middle a burger stands
    function pop(a, b, p) { var x = clamp((p - a) / (b - a)); return x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(2, -9 * x) * Math.cos(x * 9.5); }   // grows a little past its size, then settles
    // where the five stand over the order screen, in its pixels: x, y, width
    var FIVE = [[450, 660, 520], [110, 480, 400], [790, 500, 400], [150, 930, 400], [750, 950, 400]];
    k.el.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") hand = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; }, { passive: true });
    k.play(function (p, t) {
      now[0] += (hand[0] - now[0]) * .06; now[1] += (hand[1] - now[1]) * .06;
      var s = k.size(), M = s.tall ? Math.min(s.w * 1.62, s.h) : s.h, f = 3.4, lens = [f * M / s.w, f * M / s.h, 0, 0], come = step(.36, .44, p), leave = step(.75, .82, p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, pan); gl.viewport(0, 0, SIZE, SIZE); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      B({ r: [SIZE, SIZE], at: [0, -.02], a: [.5 + p * 9 + Math.sin(t * .5) * .12 + now[0] * .5, -.16 + now[1] * .12], s: .93, open: 0, floor_: 0, bare: 1, wall: [.62, .30, .10] }); k.full.draw();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, s.W, s.H); gl.bindTexture(gl.TEXTURE_2D, pot); gl.generateMipmap(gl.TEXTURE_2D);
      var L = lens;
      function set(at, wide, o) {   // o: squash, lean, mirrored, how strong its shade is and how far below
        o = o || {}; var q = o.squash || 0, v = { lens: L, rot: [0, 0, 0, 1], move: add(at, [0, -wide * (.40 + (o.low || 0)), -.004]), size: [wide * .84 * (1 + (o.low || 0)), wide * .20], lean: 0, map: pot, flip: 0, shade: o.shade || 0 };
        if (wide <= .001) return; if (v.shade > 0) { bun(v); slab.draw(); } v.shade = 0; v.move = at; v.size = [wide * (1 + q), wide * (1 - q)]; v.lean = o.lean || 0; v.flip = o.flip ? 1 : 0; bun(v); slab.draw();
      }

      // ── the street: the burger alone, the truck, and later the posters ──
      if (come < 1 || leave > 0) {
        var end = p > .6, walk = step(.89, .955, p), drive = step(.07, .20, p), off = clamp((p - .335) / .08), x = end ? 0 : (drive - 1) * 9 + off * off * 11, open = end ? 1 : step(.20, .255, p) * (1 - step(.315, .34, p));
        L = [lens[0], lens[1], s.tall ? 0 : -.27, s.tall ? -.16 : .06];
        var fit = Math.max(4.0 / 2 / (s.tall ? .97 : .66) * lens[0], 3.25 / 2 / (s.tall ? .66 : .86) * lens[1]), start = end ? fit * mix(s.tall ? .86 : 1.16, 1, walk) : fit * mix(1.10, 1, step(.16, .33, p));
        var aim = [end ? mix(s.tall ? mix(-7.9, -5.6, step(.83, .905, p)) : -6.75, .12, walk) : .12, 1.22, 0], yaw = (end ? mix(.10, -.30, walk) : mix(-.55, -.24, step(.10, .34, p))) + now[0] * .10, tilt = .09 + now[1] * .05;
        var wall = mix3(GOLD, CREAM, end ? 1 : step(.07, .16, p)), q = qmul(spin([1, 0, 0], tilt), spin([0, 1, 0], yaw)); aim[1] += end ? (1 - leave) * 5 : 0;
        town.look(L, wall, aim, q, start, start); gl.disable(gl.BLEND); clear(wall);
        var POST = [[-8.35, .12], [-6.75, 0], [-5.15, -.12]], up = POST.map(function (o, i) { return end ? pop(.79 + i * .018, .87 + i * .018, p) : 0; });
        town.ground(end ? 1 : step(.10, .20, p), [[x + .33, .06, 3.3, 1.25, .46]].concat(POST.filter(function (o, i) { return up[i] > .3; }).map(function (o) { return [o[0] + .06, .05, 1.0, .42, .34]; })));
        town.truck(x, open, x / .265, t); POST.forEach(function (o, i) { if (up[i]) town.poster(o[0], 0, o[1], shot["ad-" + (i + 1)], up[i]); });
        // the burger falls in alone, then sits on the roof as the shop's sign
        var one = pop(0, .06, p), large = start / L[1] * 2 * (s.tall ? .36 : .62), sign = 1.24, sit = end ? 1 : step(.13, .20, p), hop = Math.sin(Math.PI * sit) * .5;
        var free = [0, (s.tall ? .04 : .0) * start + (1 - one) * start / L[1] * 1.6 + Math.sin(t * 1.3) * .03, -start * .99], roof = town.at([x - .30, 1.70 + sign * REST, 0]);
        var here = end ? roof : mix3(free, roof, sit); if (!end) here[1] += hop; blend(); gl.depthMask(false);
        set(here, mix(large, sign, sit), { shade: end || sit > .9 ? .30 : 0, low: -.02 });
        [-.44, -.15, .15, .44].forEach(function (c, i) { var g = end ? 1 : pop(.235 + i * .008, .275 + i * .008, p) * (1 - step(.305, .32, p)); if (g > 0) { var a = town.counter(x, c); a[1] += .23 * REST * g; set(a, .23 * g, { flip: i % 2, shade: .3 }); } });
        gl.depthMask(true); gl.disable(gl.BLEND); L = lens;
      }

      // ── the app: find the truck, reserve, pick up ──
      if (come > 0 && leave < 1) {
        var share = s.tall ? .70 : .86, z = .75 * lens[1] / share, X = s.tall ? 0 : .22, Y = (s.tall ? .20 : 0) - (1 - come) * 2.4 - leave * 2.5 + Math.sin(t * .8) * .006, order = step(.52, .57, p), done = step(.665, .715, p);
        var rot = qmul(spin([0, 0, 1], mix(.10, .015, come)), qmul(spin([1, 0, 0], mix(-.5, .05, come) + now[1] * .10), spin([0, 1, 0], mix(.5, -.28, come) + .22 * step(.46, .70, p) + now[0] * .20 + Math.sin(t * .6) * .02))), move = [X * z / lens[0], Y * z / lens[1], -z];
        gl.disable(gl.DEPTH_TEST);
        if (come >= 1 && leave <= 0) { ground({ wall: TEAL, r: [s.W, s.H], at: [X, Y], size: [share * .47, share * .96], a: -.015, dark: .26 }); k.full.draw(); }
        else { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, s.W, Math.round(s.H * (come < 1 ? come : 1 - leave))); ground({ wall: TEAL, r: [s.W, s.H], at: [X, Y], size: [share * .47, share * .96], a: -.015, dark: .26 }); k.full.draw(); gl.disable(gl.SCISSOR_TEST); }   // the color of the app comes up like a blind
        var many = p < .59 ? 1 : p < .62 ? 3 : 5;
        function put(m, v) { v.lens = lens; v.rot = rot; v.move = move; v.face = v.face || [0, 0, 0]; v.wall = TEAL; v.sweep = now[0] * .3 + p * 1.2; v.tone = [.075, .065, .06]; v.half_ = [HW, HH]; v.slide = v.slide || 0; v.app = v.app || shot.track; v.next = v.next || shot.track; P(v); m.draw(); }
        gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
        put(body, { kind: 0 }); keys.forEach(function (b) { put(b[0], { kind: 0 }); put(b[1], { kind: 0, face: [b[2], 0, 0] }); });
        put(glass, { kind: 1, face: [0, 0, 1], app: done > 0 ? shot["order-5"] : shot.track, next: done > 0 ? shot.ticket : shot["order-" + many], slide: done > 0 ? done : order });
        gl.disable(gl.DEPTH_TEST); blend();
        function over(x, y, up) { return add(turn(rot, [(x - 450) * PX, HH - y * PX, THICK / 2 + up]), move); }   // a spot above the app, in the app's own pixels
        // one waits over the truck on the map, five are reserved, and the five go onto the pickup ticket
        FIVE.forEach(function (b, i) {
          var g = i === 0 ? pop(.42, .47, p) : pop([0, .59, .595, .62, .625][i], [0, .635, .64, .665, .67][i], p); if (!g) return;
          var there = over(b[0], b[1], (i ? .16 + .10 * rnd(i + 3) : .26) + Math.sin(t * 1.4 + i * 1.7) * .012), w = b[2] * PX * 1.12, go = step(.525, .575, p), m = i ? mix3(over(450, 640, .05), there, g) : mix3(over(535, 322, .07 + Math.abs(Math.sin(t * 2)) * .012), there, go); w = i ? w * g : mix(230 * PX * g, w, go);
          var e = step(.665 + i * .006, .705 + i * .006, p); m = mix3(m, over(214 + i * 118, 1000, .03), e); m[1] += Math.sin(Math.PI * e) * .08; w = mix(w, 150 * PX, e);
          set(m, w, { flip: i % 2, lean: i ? Math.sin(t + i) * .05 * (1 - e) : 0, shade: .34, low: .06 * (1 - e) });
        });
        gl.disable(gl.BLEND);
      }
    }, null, 9, 10, .5, .5);
  };

  // ───────── Tarot Card ─────────
  SCENES.cards = function () {
    var cam = k.camera(1300, 800, 500, 1600, 1000, .5), deck = k.here + "../tarot/", back = k.picture(deck + "back.webp"), R = 1043 / 800, card = k.sheet(16, 1, function (u, v) { return [u - .5, .5 - v, 0]; });
    var LAYERS = ["0sky", "1moon", "2cloud", "3disc", "4birds", "4far", "7hero", "7near", "8title"].map(function (n, i) { return [k.picture(deck + "star2-" + n + ".webp"), [0, .04, .08, .13, .19, .12, .28, .24, .36][i]]; }), face = k.picture(deck + "star2.webp");
    var P = k.prog("in vec3 pos;in vec2 uv;out vec2 U;out vec3 N;" + VIEW + "uniform float ratio,bow,lift,grow;void main(){U=uv;vec3 p=vec3(pos.x,pos.y*ratio,0.)*grow;p.z=lift-bow*pos.x*pos.x;N=rt(normalize(vec3(2.*bow*pos.x,0.,1.)));gl_Position=look(rt(p)+move);}",
      "in vec2 U;in vec3 N;uniform sampler2D map;uniform float ratio,flip,shade,a,soft;out vec4 o;void main(){vec2 u=U;if(flip>.5)u.x=1.-u.x;vec2 q=(U-.5)*vec2(1.,ratio);float d=length(max(abs(q)-vec2(.5-.05,ratio*.5-.05),0.))-.05;float w=max(fwidth(d),.002);float m=1.-smoothstep(-w,w*.5,d);" +
      "if(shade>0.){float s=1.-smoothstep(-.09,.03,d);o=vec4(.18,.02,.10,s*shade);return;}vec4 c=texture(map,u);float l=.80+.24*abs(normalize(N).z)+.05*N.x;o=vec4(c.rgb*l,c.a*a*mix(m,1.,soft));}");
    k.play(function (p, t, cam) {
      var s = k.size(), n = s.tall ? 11 : 15, mid = (n - 1) / 2, fan = step(.03, .34, p), rise = step(.34, .54, p), flip = step(.46, .64, p), deep = step(.64, .86, p), leave = step(.42, .66, p);
      var unit = s.tall ? s.w * .40 : Math.min(s.h * .36, s.w * .2), z = cam.s * 1300 / unit;
      clear(mix3(hex("#f07fa8"), hex("#f7c6b4"), deep)); gl.disable(gl.DEPTH_TEST); blend();
      var pivot = s.tall ? 3.0 : 3.1, spread = s.tall ? .125 : .135, base = cam.at(0, s.tall ? -.06 : -.04, z), order = [], i; for (i = 0; i < n; i++) if (i !== mid) order.push(i); order.push(mid);
      function put(v, shade) { v.lens = cam.L; v.ratio = R; v.shade = 0; if (shade) { var m = v.move; v.move = add(m, [.03, -.05, -.01]); v.shade = shade; P(v); card.draw(); v.move = m; v.shade = 0; } P(v); card.draw(); }
      for (i = 0; i < n; i++) order[i] = i;   // each lies over the one before it
      order.forEach(function (i) {
        if (i === mid && rise > 0) return;
        var a = (i - mid) * -spread * fan, c = [Math.sin(-a) * pivot, (Math.cos(a) - 1) * pivot - leave * 4.2, 0], q = spin([0, 0, 1], a + (1 - fan) * Math.sin(i * 7) * .015);
        put({ rot: q, move: add(base, add(c, [(1 - fan) * i * .004, (1 - fan) * i * .006 + Math.sin(t * .8 + i * .5) * .015 * fan, 0])), map: back, flip: 0, bow: .05, lift: 0, grow: 1, a: 1, soft: 0 }, .16);
      });
      if (rise > 0) {
        var ang = Math.PI * (1 - flip) , q = qmul(spin([0, 1, 0], ang + (1 - Math.cos(t * .6)) * 0 + Math.sin(t * .55) * .16 * deep + (p - .9) * -.5 * deep), spin([1, 0, 0], Math.sin(t * .45) * .05 * deep)), front = Math.cos(ang) > 0, g = mix(1, s.tall ? 1.9 : 1.72, rise), m = add(base, [0, .35 * Math.sin(Math.PI * rise) + mix(0, s.tall ? .1 : .08, rise), .0]);
        if (!front) put({ rot: qmul(q, spin([0, 1, 0], Math.PI)), move: m, map: back, flip: 0, bow: 0, lift: 0, grow: g, a: 1, soft: 0 }, .22);
        else { put({ rot: q, move: m, map: face, flip: 0, bow: 0, lift: 0, grow: g, a: 1, soft: 0 }, .22);
          if (deep > 0) LAYERS.forEach(function (L, i) { put({ rot: q, move: m, map: L[0], flip: 0, bow: 0, lift: L[1] * deep * g * .9, grow: g, a: step(0, .12, deep), soft: i ? 1 : 0 }); }); }
      }
    }, cam, 9, 10, .5, .5);
  };

  // ───────── Be The Creator: the eye ─────────
  SCENES.eye = function () {
    var at = [0, 0], was = 0, want = null, seen = 0, wall = hex("#7c2450");
    addEventListener("pointermove", function (e) { if (e.pointerType !== "mouse") return; var r = k.el.firstElementChild.getBoundingClientRect(); want = [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2]; seen = performance.now(); }, { passive: true });
    var P = k.prog(FULL, "in vec2 S;uniform vec2 r,gaze,mark;uniform float R,lid,t,wide,show;uniform vec3 wall;out vec4 o;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}" +
      "float ns(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,n),b=mod(i.x+1.,n);return mix(mix(h(vec2(a,i.y)),h(vec2(b,i.y)),f.x),mix(h(vec2(a,i.y+1.)),h(vec2(b,i.y+1.)),f.x),f.y);}" +
      "void main(){vec2 q=(S-.5)*vec2(r.x/r.y,-1.)*2.;vec2 e=(q-gaze*R*.16)/R;" +
      // the ball turns: the iris slides over a sphere
      "float z=sqrt(max(0.,1.-dot(e,e)));vec3 n=vec3(e,z);float gx=gaze.x*1.0,gy=-gaze.y*.85;float c=cos(gx),s=sin(gx);n=vec3(c*n.x-s*n.z,n.y,s*n.x+c*n.z);c=cos(gy);s=sin(gy);n=vec3(n.x,c*n.y+s*n.z,-s*n.y+c*n.z);" +
      "float l=acos(clamp(n.z,-1.,1.)),a=atan(n.y,n.x)/6.2832;float pu=mix(.20,.34,wide),ir=1.18;float k=(l-pu)/(ir-pu);" +
      "float sw=a*1.+k*.16+.02*sin(t*.3);float f=ns(vec2(sw*64.+64.,k*2.2-t*.10),64.)*.6+ns(vec2(sw*150.+150.,k*3.-t*.14),150.)*.55;f=pow(smoothstep(.30,.95,f),1.3);" +
      "vec3 warm=mix(vec3(.86,.34,.22),vec3(1.,.74,.52),f),cool=mix(vec3(.16,.10,.42),vec3(.60,.50,1.),f);vec3 iris=mix(warm,cool,smoothstep(.42,.86,k+.22*sin(a*6.2832+1.)))*(.16+1.15*f);iris*=smoothstep(0.,.10,k)*(1.-smoothstep(.80,1.05,k+.12*ns(vec2(a*20.+20.,2.),20.)));" +
      "vec3 col=vec3(.008,.004,.014);if(dot(e,e)<1.&&n.z>0.){col+=iris;float g=smoothstep(.055,.0,length(n.xy))*.9;col+=vec3(.8,.08,.10)*g;}col+=vec3(.95,.9,1.)*smoothstep(.11,.0,length(e-vec2(-.30,.34)))*.35*step(dot(e,e),1.);col+=vec3(.10,.03,.10)*exp(-3.*max(length(e)-1.,0.))*.8;" +
      // the little camera mark that the eye watches
      "vec2 m=abs(q-mark*vec2(r.x/r.y,1.))*r.y*.5;float b=max(m.x,m.y),un=r.y/800.;float sq=step(b,13.*un)*step(10.5*un,b);float dash=step(.35,fract((m.x+m.y)/(9.*un)));col=mix(col,vec3(1.,.18,.2),sq*dash*show);" +
      // two lids in the page's color
      "float x=q.x/(R*1.5);float curve=sqrt(max(0.,1.-x*x*.55));float up=mix(-.06,1.55,lid)*curve*R,dn=mix(-.06,1.35,lid)*curve*R;float w=.006;float y=q.y+.02*R;float cut=max(smoothstep(up-w,up+w,y),smoothstep(dn-w,dn+w,-y));vec3 skin=wall*(1.-.16*smoothstep(.30*R,0.,min(abs(y-up),abs(y+dn)))*(1.-lid));" +
      "cut=lid>.995?0.:cut;float open=smoothstep(.985,.80,lid);col=mix(col,skin,cut);float crease=(1.-smoothstep(.0,.012,abs(y+.0*x)))*(1.-smoothstep(.015,.08,lid))*(1.-smoothstep(.75,1.15,abs(x)));col=mix(col,vec3(.10,.02,.07),crease);o=vec4(col,1);}");
    k.play(function (p, t) {
      var s = k.size(), live = want && performance.now() - seen < 2500, w = p * 9 + t * .15, path = [Math.sin(w) * .74, Math.sin(w * 1.63 + .6) * .56], goal = live ? want : path, ease = 1 - Math.exp(-Math.min(.2, t - was) * 6); was = t; at = [at[0] + (goal[0] - at[0]) * ease, at[1] + (goal[1] - at[1]) * ease];
      var blink = Math.max(bump(p, .33), bump(p, .60)), shut = step(.82, .96, p), wake = step(.02, .16, p), lid = Math.min(wake, 1 - shut) * (1 - blink * .96);
      function bump(p, c) { return Math.max(0, 1 - Math.abs(p - c) / .022); }
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      P({ r: [s.W, s.H], gaze: [at[0] * (s.tall ? .8 : 1), at[1]], mark: goal, R: (s.tall ? s.w / s.h * .90 : .74) * mix(.92, 1.12, step(.1, .8, p)), lid: lid, t: t, wide: step(.55, .8, p) + .12 * Math.sin(t * .8), show: step(.14, .2, p) * (1 - step(.78, .84, p)), wall: wall }); k.full.draw();
    }, null, 9, 10, .5, .5);
  };

  // ───────── From one work to the next ─────────
  SCENES.chain = function () {
    k.sharp(1.75);
    var cam = k.camera(1300, 800, 500, 1600, 1000, .5), slip = k.picture(img + "follow-receipt.webp"), body = k.sheet(72, 96, null, true), names = k.el.querySelectorAll("[data-name]");
    var WALL = ["#e3e3e0", "#4326b8", "#ff9a2e", "#1c1540", "#7c2450", "#e3e3e0"].map(hex);
    // the next work's color spreads from the thing itself, round and uneven like poured batter
    var ground = k.prog(FULL, "in vec2 S;uniform vec2 r,mid;uniform vec3 a,b;uniform float m,t;out vec4 o;void main(){vec2 q=(S-mid)*vec2(r.x/r.y,1.);float an=atan(q.y,q.x),l=length(q);float R=m*(max(r.x/r.y,1.)*.5+.75);R*=1.+.05*sin(an*3.+1.+t*.3)+.035*sin(an*5.+2.4-t*.2)+.02*sin(an*8.);float w=1.5/r.y;float in_=1.-smoothstep(R-w,R+w,l);float rim=smoothstep(R-.05,R,l)*in_;o=vec4(mix(a,b*(1.-.07*rim*(1.-m)),step(.0001,m)*in_),1);}");
    var P = k.prog("in vec3 pos,nor;in vec2 uv;out vec2 U;out vec3 N,V;" + VIEW + "void main(){U=uv;V=rt(pos)+move;N=rt(nor);gl_Position=look(V);}",
      "in vec2 U;in vec3 N,V;uniform sampler2D map;uniform vec4 w;uniform vec2 w2;uniform float t;out vec4 o;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}" +
      "void main(){vec3 v=normalize(-V),n=normalize(N);if(dot(n,v)<0.)n=-n;vec3 fl=normalize(cross(dFdx(V),dFdy(V)));if(dot(fl,v)<0.)fl=-fl;n=normalize(mix(n,fl,w.w));vec3 L=normalize(vec3(-.4,.65,.65));float d=dot(n,L)*.5+.5;" +
      "vec3 paper=texture(map,U).rgb*(.72+.32*d);vec3 cloth=mix(vec3(.74,.12,.04),vec3(1.,.36,.13),smoothstep(.1,.95,d));vec3 ball=mix(vec3(.62,.20,.10),vec3(1.,.56,.10),smoothstep(.1,.9,d))+vec3(.12,.02,.10)*ns(U*vec2(9.,6.));" +
      "vec3 r=reflect(-v,n);float a=ns(r.xy*2.2+vec2(t*.10,2.)),b=ns(r.yx*2.+7.);vec3 c=mix(vec3(.16,.09,.98),vec3(.99,.08,.72),smoothstep(.22,.78,a));c=mix(c,vec3(.50,.95,.30),smoothstep(.55,.9,b));vec3 mirror=c*(.25+.9*d*d)+pow(max(dot(r,L),0.),14.)*.9;" +
      "vec2 q=(U-.5)*2.;float m=log(max(max(abs(q.x),abs(q.y)),.003))*3.4-t*.25;float fw=fwidth(m);float s=smoothstep(-fw,fw,abs(fract(m)-.5)-.25);vec3 tile=mix(vec3(.02),vec3(.98),mix(s,.5,smoothstep(.6,1.6,fw)))*(.78+.26*d);" +
      "o=vec4(paper*w.x+cloth*w.y+ball*w.z+mirror*w.w+tile*w2.x,1);}");
    var LAST = [[.446, .012, .004], [.29, -.003, .039], [.133, -.031, .089], [-.018, -.049, .182], [-.193, .002, .233], [-.325, .0, .232], [-.482, .0, .217]];
    function outline(v) { var q = v * 6, i = Math.min(5, Math.floor(q)), f = q - i; return LAST[i].map(function (x, j) { return mix(x, LAST[i + 1][j], f); }); }
    var THING = [
      function (u, v, t) { var x = u - .5, y = .5 - v, b = Math.max(0, v - .35); return [x * .98, y * 1.76 + b * b * .1, .10 * Math.sin(v * 3 + t) * v + b * b * .7]; },
      function (u, v, t) { var o = outline(v), th = u * 6.2832 + Math.PI, f = 1 + .06 * Math.sin(th * 5 + v * 5) * v + .04 * Math.sin(th * 9 - v * 7 + t) * v; return [(o[1] - Math.cos(th - Math.PI / 2 - Math.PI / 2) * -o[2] * f) * 1.9, o[0] * 1.9, Math.sin(th - Math.PI) * -o[2] * 1.2 * f]; },
      function (u, v) { var a = u * 6.2832 - Math.PI, b = v * Math.PI; return [Math.sin(a) * Math.sin(b) * .74, Math.cos(b) * .74, Math.cos(a) * Math.sin(b) * .74]; },
      function (u, v, t) { var nx = 8, ny = 6, X = u * nx, Y = v * ny, fold = .86 + .05 * Math.sin(t * .7), i = Math.floor(X), f = X - i, zig = Math.abs(((Y + 1) % 2) - 1), wave = i % 2 ? 1 - f : f; return [(u - .5) * 2.1 * fold + (zig - .5) * .10, (.5 - v) * 1.5 + (wave - .5) * .16, (wave - .5) * .30 + (zig - .5) * .20]; },
      function (u, v) { return [(u - .5) * 1.5, (.5 - v) * 1.5, 0]; }];
    THING.push(THING[0]);
    k.play(function (p, t, cam) {
      var s = k.size(), n = THING.length - 1, x = clamp((p - .03) / .92) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, m = step(.34, .92, f), unit = s.tall ? s.w * .50 : Math.min(s.h * .38, s.w * .3), z = cam.s * 1300 / unit, y = s.tall ? .12 : .14;
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); ground({ r: [s.W, s.H], mid: [.5, .5 - y / 2], a: WALL[i], b: WALL[i + 1], m: step(.42, .98, f), t: t }); k.full.draw(); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
      var A = THING[i], B = THING[i + 1], sw = Math.sin(Math.PI * m);
      body.shape(function (u, v) {
        var a = A(u, v, t), b = B(u, v, t), e = step(0, 1, clamp(m * 1.45 - .45 * v)), q = mix3(a, b, e), tw = Math.sin(Math.PI * e) * (.9 * (v - .5)), c = Math.cos(tw), d = Math.sin(tw), g = 1 - .22 * Math.sin(Math.PI * e);
        return [(q[0] * c - q[2] * d) * g, q[1] * (1 + .10 * Math.sin(Math.PI * e)), (q[0] * d + q[2] * c) * g];
      });
      var w = [0, 0, 0, 0, 0, 0], W2 = step(.25, .75, m); w[i % 5] += 1 - W2; w[(i + 1) % 5] += W2;
      P({ lens: cam.L, rot: qmul(spin([1, 0, 0], .10 + .05 * Math.sin(t * .5)), spin([0, 1, 0], (i >= 1 && i < 4 || i === 0 && m > .5 ? 1 : 1) * (.30 * Math.sin(t * .4) + sw * .5 - .15))), move: cam.at(0, y, z), map: slip, w: [w[0], w[1], w[2], w[3]], w2: [w[4], 0], t: t }); body.draw();
      var at = f > .66 ? i + 1 : i; names.forEach(function (e, j) { e.style.opacity = j === at ? 1 : 0; e.style.transform = "translateY(" + (j === at ? 0 : j < at ? -40 : 40) + "%)"; e.style.color = at === 1 || at === 3 || at === 4 ? "#fff" : "#141414"; });
    }, cam, 9, 10, .5, .5);
  };
};
