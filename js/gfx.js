// The lighting on top of the comic art, done on the graphics card. The game works without it: set Look.on to false or use a browser without WebGL 2.
// Passes: light the scene at 1280 x 720, pick out bright parts, light beams, glow, then film colour at screen size.
const LOOKS = { // sun: where the main light is on screen, beam and rim: its colours, wet: how much the floor shines, disc: size of a light the picture itself does not show, dust: what flies up, sh: how dark shadows are
  harbor: { sun: c => [395 - c * 0.05, 160], beam: [1, 0.55, 0.22], ray: 0.2, night: 0.78, rim: [1.5, 0.75, 0.3], fog: [0.95, 0.42, 0.26], mist: 0.05, wet: 0.14, disc: 0, dust: ['#6c4030', '#a87050', '#e0b088', '#fff0d0'], sh: 0.85 },
  carnival: { sun: c => [500 - c * 0.05, 56], beam: [1, 0.42, 0.72], ray: 0.1, night: 0.74, rim: [1.4, 0.5, 0.9], fog: [0.55, 0.22, 0.6], mist: 0.05, wet: 0.14, disc: 30, dust: ['#4c3c60', '#84709c', '#b8a4c8', '#ffe0f0'], sh: 0.8 },
  arena: { sun: c => [320 - (c - CAM_MAX / 2) * 0.24, 60], beam: [0.5, 0.68, 1], ray: 0.16, night: 0.76, rim: [0.6, 0.85, 1.5], fog: [0.2, 0.28, 0.7], mist: 0.04, wet: 0.08, disc: 34, dust: ['#4c5c84', '#8ca0c8', '#c8d4ec', '#ffffff'], sh: 0.75 },
  station: { sun: c => [(Math.abs(430 - c * 0.92 - 320) < Math.abs(1010 - c * 0.92 - 320) ? 430 : 1010) - c * 0.92, 112], beam: [0.3, 0.85, 1], ray: 0.2, night: 0.8, rim: [0.3, 1.1, 1.4], fog: [0.14, 0.42, 0.5], mist: 0.09, wet: 0.32, disc: 34, dust: ['#386878', '#68b0c0', '#b0e8f0', '#ffffff'], sh: 0.75, rain: 1 },
  street: { sun: c => [(c > 260 ? 1040 : 520) - c * 0.9, 108], beam: [1, 0.72, 0.34], ray: 0.12, night: 0.78, rim: [1.5, 1, 0.5], fog: [0.9, 0.5, 0.26], mist: 0.05, wet: 0.05, disc: 26, dust: ['#6c4840', '#a87c60', '#e0b48c', '#fff0d0'], sh: 0.85 },
  rooftop: { sun: c => [420 - c * 0.05, 84], beam: [0.75, 0.7, 1], ray: 0.12, night: 0.82, rim: [0.9, 0.8, 1.6], fog: [0.36, 0.26, 0.66], mist: 0.08, wet: 0.2, disc: 0, dust: ['#3c3060', '#6c5c98', '#a898d0', '#f0e8ff'], sh: 0.8 },
  metro: { sun: c => [390 - (c - CAM_MAX / 2) * 0.72, 46], beam: [0.8, 1, 0.6], ray: 0.1, night: 0.8, rim: [0.9, 1.3, 0.7], fog: [0.36, 0.5, 0.3], mist: 0.05, wet: 0.22, disc: 30, dust: ['#4c5c4c', '#849484', '#bcc8b0', '#f4ffe0'], sh: 0.75 },
  throne: { sun: c => [320 - c * 0.05 + 60, 210], beam: [1, 0.45, 0.2], ray: 0.16, night: 0.8, rim: [1.6, 0.7, 0.3], fog: [0.8, 0.2, 0.2], mist: 0.08, wet: 0.2, disc: 0, dust: ['#4c2838', '#8c4c4c', '#d08060', '#ffe0a0'], sh: 0.85 },
};
const Look = {
  on: true, gl: null, ok: false, // on: chosen by the player, ok: this browser can do it
  get live() { return this.on && this.ok; },
  init() {
    try {
      const cv = this.cv = document.createElement('canvas'), gl = this.gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) return;
      cv.addEventListener('webglcontextlost', () => { this.ok = false; }); this.half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
      this.aux = mkCanvas(SW * HD, SH * HD); this.ax = this.aux.getContext('2d'); this.ax.scale(HD, HD); this.bg = mkCanvas(SW, SH); this.bx = this.bg.getContext('2d');
      const src = [[SW * HD, SH * HD], [SW * HD, SH * HD], [SW, SH]].map(([a, b]) => this.tex(a, b, 1)); [this.tS, this.tA, this.tB] = src;
      this.f = { base: this.fbo(SW * HD, SH * HD), ext: this.fbo(320, 180), ray: this.fbo(320, 180), a: this.fbo(160, 90), a2: this.fbo(160, 90), b: this.fbo(80, 45), b2: this.fbo(80, 45) };
      this.p = {}; for (const k in SHADERS) this.p[k] = this.prog(SHADERS[k]); gl.bindVertexArray(gl.createVertexArray()); this.ok = true;
    } catch (e) { this.ok = false; console.warn('Pixel Fury: using classic graphics.', e.message); }
  },
  // On a slow computer: first draw fewer screen pixels, then go back to classic for this visit. Called with the time between frames.
  watch(ms) { if (!this.live || document.hidden || ms > 250) return; this.sum = (this.sum || 0) + ms; if (++this.cnt < 120) return; const a = this.sum / this.cnt; this.cnt = this.sum = 0; if (a > 24 && !this.small) this.small = 1; else if (a > 40) this.ok = false; }, cnt: 0, small: 0,
  tex(w, h, src) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); const f = src ? gl.NEAREST : gl.LINEAR; for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); src || !this.half ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); return t; },
  fbo(w, h) { const gl = this.gl, t = this.tex(w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('no render target'); return { f, t, w, h }; },
  prog(fs) {
    const gl = this.gl, p = gl.createProgram(), add = (type, s) => { const h = gl.createShader(type); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); };
    add(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}'); add(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;precision highp int;out vec4 O;\n' + GLSL + fs); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = [gl.getUniformLocation(p, a.name), a.type]; } return { p, u };
  },
  run(name, out, tex, uni) {
    const gl = this.gl, { p, u } = this.p[name]; gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null); gl.viewport(0, 0, out ? out.w : this.cv.width, out ? out.h : this.cv.height); let n = 0;
    for (const k in tex) if (u[k]) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, tex[k].t || tex[k]); gl.uniform1i(u[k][0], n++); }
    for (const k in uni) if (u[k]) { const [l, t] = u[k], v = uni[k]; t === gl.FLOAT ? gl.uniform1fv(l, [].concat(v)) : t === gl.FLOAT_VEC2 ? gl.uniform2fv(l, v) : t === gl.FLOAT_VEC3 ? gl.uniform3fv(l, v) : t === gl.FLOAT_VEC4 ? gl.uniform4fv(l, v) : gl.uniform1i(l, v); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  },
  // Draws the finished picture. s describes the scene, or is null for menus, which only get the glow and the film colour.
  draw(world, s, view, w, h) {
    const gl = this.gl, F = this.f; if (this.small) { w = 1280; h = 720; } if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); const up = (t, c) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); };
    up(this.tS, world); if (s) { up(this.tA, this.aux); up(this.tB, this.bg); } const lit = s ? 1 : 0, U = { imp: [0, 0, 0], sun: [0, 0], beam: [0, 0, 0], ray: 0, disc: 0, dark: 0, ...(s || {}), out2: [w, h], lit, T: REDUCED ? 0 : performance.now() / 1000 % 1000, view };
    this.run('base', F.base, { tS: this.tS, tA: this.tA, tB: this.tB }, U); this.run('ext', F.ext, { tX: F.base, tA: this.tA }, U); if (s) this.run('ray', F.ray, { tX: F.ext }, U);
    this.run('blur', F.a2, { tX: F.ext }, { d: [1 / 160, 0] }); this.run('blur', F.a, { tX: F.a2 }, { d: [0, 1 / 90] }); this.run('blur', F.b2, { tX: F.a }, { d: [1 / 80, 0] }); this.run('blur', F.b, { tX: F.b2 }, { d: [0, 1 / 45] });
    this.run('film', null, { tX: F.base, tR: F.ray, tG: F.a, tH: F.b }, U); return this.cv;
  },
};
const GLSL = `
const vec2 R=vec2(${SW}.,${SH}.);const float D=${HD}.;const float H=${HORIZON}.,F=${FLOOR}.;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=vn(p)*a;a*=.5;p=p*2.03+vec2(7.1,3.7);}return v/.9375;}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float lum(vec3 c){return dot(c,vec3(.25,.6,.15));}
`;
const SHADERS = {
  base: `
uniform sampler2D tS,tA,tB;uniform float lit,T,cam,dark,mist,rain,wet;uniform vec2 sun;uniform vec3 rim,fog,beam;uniform vec4 L[8];uniform vec3 Lc[8];uniform vec4 box[2];uniform vec2 vel[2];uniform float cv,night;
vec3 S(vec2 p){return lin(texelFetch(tS,ivec2(clamp(p,vec2(0),R-.5)*D),0).rgb);}
vec4 A(vec2 p){return p.x<0.||p.y<0.||p.x>=R.x||p.y>=R.y?vec4(0):texelFetch(tA,ivec2(p*D),0);}
float band(float v){return (floor(v*4.)+smoothstep(.3,.7,fract(v*4.)))/4.;} // light in clear steps, like the drawing
void main(){
  vec2 p=floor(gl_FragCoord.xy)/D;vec3 c=S(p);if(lit<.5){O=vec4(c,0);return;}
  vec4 a=A(p);float m=step(.5,a.a),ink=1.-smoothstep(.004,.03,max(c.r,max(c.g,c.b)));
  if(m<.5&&abs(cv)>2.5){vec3 s=c;float n=1.;for(int i=1;i<6;i++){vec2 q=p+vec2(cv*float(i)/6.,0);if(A(q).a<.5){s+=S(q);n++;}}c=s/n;} // the street smears when the camera is fast
  for(int k=0;k<2;k++)if(m<.5&&dot(vel[k],vel[k])>30.){vec3 s=vec3(0);float n=0.;for(int i=1;i<=10;i++){vec2 q=p+vel[k]*(float(i)/10.);vec4 b=A(q);if(b.a>.5&&q.x>box[k].x&&q.x<box[k].z&&q.y>box[k].y&&q.y<box[k].w){float w=1.1-float(i)/10.;s+=S(q)*w;n+=w;}}if(n>0.)c=mix(c,s/n,min(.6,n*.18));}
  if(m<.5)c*=mix(night,1.08,exp(-length((p-sun)*vec2(.6,1.))/120.)*.8)*(p.y>H?1.-min(.72,a.a*1.9):1.); // the background steps back a little, except near the light
  float up=0.,shine=0.;
  if(p.y>=H&&m<.5){ // the floor mirrors the lights and the fighters
    float k=p.y<F?.6+.4*(p.y-H)/(F-H):1.+.3*(p.y-F)/42.,near=(p.y-H)/(R.y-H);vec2 fl=vec2(cam+R.x*.5+(p.x-R.x*.5)/k,262./k);float n1=vn(fl*vec2(.05,.4)+T*rain*.6)-.5;up=1.;shine=wet*(.7+.6*vn(fl*vec2(.014,.05)));
    vec3 r=lin(texture(tB,clamp(vec2(p.x+n1*5.,2.*H-p.y-abs(p.y-H)*.55),vec2(1),vec2(R.x-1.,H-2.))/R).rgb);float amt=shine*mix(1.,.5,near);vec2 q=vec2(p.x+n1*3.,2.*F+2.-p.y);if(p.y>F&&A(q).a>.5){r=S(q);amt=shine*1.1;}else amt*=1.-min(.8,a.a*2.1);c=c*(1.-amt*.5)+r*amt;
  }
  vec3 al=c+.01,add=vec3(0);vec3 n=vec3(0,0,1);float gl=0.,skin=0.;
  if(m>.5){n.xy=a.rg*2.-1.004;n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));skin=step(.5,a.b);gl=(a.b-skin*.502)*2.;
    vec2 d=sun-p;float l=length(d);d/=l;float e=1.-n.z,to=dot(n.xy,d);
    c*=mix(.9,1.06,smoothstep(-.3,.6,to));add+=rim*(1.-dark*.7)*mix(.6,1.1,exp(-l/170.))*smoothstep(.34,.4,pow(e,1.1)*max(0.,to+.1))*(.05+al*.9)*1.1*(1.-ink); // the light behind catches the edges as one clean shape
    c*=mix(1.,.84,smoothstep(F-46.,F,p.y)*(1.-dark));
  }
  for(int i=0;i<8;i++)if(L[i].w>0.){vec3 d=vec3(L[i].xy-p,46);float r=L[i].z;
    if(up>.5){vec2 q=vec2(p.x-L[i].x,(p.y-F)*2.6);float hh=max(12.,F-L[i].y),t=length(vec3(q,hh));add+=Lc[i]*L[i].w*(al*1.5)*band(min(1.,hh/t*exp(-t*t/(r*r*2.2))));add+=Lc[i]*L[i].w*shine*exp(-q.x*q.x/(r*r*.05))*exp(-abs(p.y-F-4.)/60.)*.3*exp(-hh/(r*1.6));}
    else{float t=length(d),k=exp(-t*t/(r*r*1.5));add+=(m>.5?Lc[i]*L[i].w*al*1.7*band(clamp(k*(dot(n,d/t)*.8+.2),0.,1.)):Lc[i]*L[i].w*band(k)*al*.5)*(1.-ink*.8);}}
  c+=add*(m>.5?.6:.5); // hits and specials light the scene without washing it out
  float y=smoothstep(200.,300.,p.y),den=fb(vec2((p.x+cam*.95)*.012+T*.07,p.y*.034-T*.03)),mi=y*den*mist*(1.-dark*.85)*(m>.5?.4:1.);c=c*(1.-mi*.5)+fog*mi*.7;O=vec4(min(c,vec3(12)),m);
}`,
  ext: `
uniform sampler2D tX,tA;uniform float lit,disc,dark;uniform vec2 sun;
void main(){vec2 v=gl_FragCoord.xy/vec2(320,180);vec3 c=texture(tX,v).rgb;float l=max(c.r,max(c.g,c.b)),m=lit>.5?texture(tA,v).a:0.;vec2 p=v*R;
  float s=lit*(1.-m)*(1.-dark)*(smoothstep(.35,.95,lum(c))*exp(-length(p-sun)/110.)+(disc>0.?smoothstep(disc,disc*.2,length((p-sun)*vec2(1,1.3)))*.8:0.));O=vec4(c*smoothstep(.62,1.15,l),s);}`,
  ray: `
uniform sampler2D tX;uniform vec2 sun;
void main(){vec2 v=gl_FragCoord.xy/vec2(320,180),s=sun/R,d=(s-v)/30.;float n=fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584)))),a=0.,w=1.;v+=d*n;for(int i=0;i<30;i++){a+=texture(tX,v).a*w;w*=.985;v+=d;}O=vec4(a/30.);}`,
  blur: `
uniform sampler2D tX;uniform vec2 d;
void main(){vec2 v=gl_FragCoord.xy*(d.x>0.?vec2(d.x,d.x*16./9.):vec2(d.y*9./16.,d.y));vec3 c=texture(tX,v).rgb*.2;c+=(texture(tX,v+d*1.4).rgb+texture(tX,v-d*1.4).rgb)*.2;c+=(texture(tX,v+d*3.3).rgb+texture(tX,v-d*3.3).rgb)*.13;c+=(texture(tX,v+d*5.2).rgb+texture(tX,v-d*5.2).rgb)*.07;O=vec4(c,1);}`,
  film: `
uniform sampler2D tX,tR,tG,tH;uniform float lit,T,ray;uniform vec4 view;uniform vec2 out2;uniform vec3 beam,imp;
vec3 B(vec2 p){return texture(tX,clamp(p,vec2(.5),R-.5)/R).rgb;}
void main(){
  vec2 s=gl_FragCoord.xy/out2;s.y=1.-s.y;vec2 p=view.xy+s*view.zw,v=p/R,e=s-.5;float r2=dot(e,e);
  vec3 c=B(p);
  if(imp.z>0.){vec2 d=(imp.xy-p);float k=imp.z*smoothstep(50.,260.,length(d));if(k>.004){vec3 q=c;for(int i=1;i<10;i++)q+=B(p+d*k*float(i)/10.);c=q/10.;}} // big hits pull the picture toward them
  if(lit>.5){float a=0.;for(int i=0;i<4;i++)a+=texture(tR,v+(vec2(i&1,i>>1)-.5)*vec2(2.4/320.,2.4/180.)).r;float fm=texture(tX,v).a;c+=beam*a*.13*ray*mix(1.,.4,fm);}
  c+=(texture(tG,v).rgb+texture(tH,v).rgb)*(lit>.5?.1:.1);
  c*=mix(1.,lit>.5?.66:.85,smoothstep(.16,.62,r2));
  float l=lum(c);c=mix(c,c*vec3(.86,.9,1.2),(1.-smoothstep(0.,.2,l))*.5); // cold shadows
  float mx=max(c.r,max(c.g,c.b))+1e-5,t=mx<.72?mx:.72+.28*(1.-exp(-(mx-.72)/.28));vec3 f=mix(c/mx*t,vec3(t),smoothstep(1.4,5.,mx)*.6); // very bright light fades to white without losing its colour
  f=pow(clamp(f,0.,1.),vec3(1./2.2));
  if(lit>.5){vec2 q=mat2(.9063,.4226,-.4226,.9063)*p;float dt=length(fract(q/2.6)-.5),sh=(1.-smoothstep(.02,.34,lum(f)))*smoothstep(.02,.1,lum(f));f*=1.-.13*sh*(1.-smoothstep(.22,.42,dt));} // printed dots in the dark parts
  f+=(h2(gl_FragCoord.xy*.731+fract(T*7.13)*91.)-.5)*.01;O=vec4(f,1);
}`,
};
