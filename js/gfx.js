// The modern lighting on top of the pixel art, done on the graphics card. The game works without it: set Look.on to false or use a browser without WebGL 2.
// Passes: light the scene at 640 x 360 (so every pixel stays a pixel), pick out bright parts, light beams, glow, then film colour at screen size.
const LOOKS = { // sun: where the main light is on screen, beam and rim: its colours, wet: shine everywhere and in patches, disc: size of a light the picture itself does not show
  harbor: { sun: c => [375 - c * 0.12, 163], beam: [1, 0.55, 0.22], ray: 0.3, night: 0.54, rim: [1.5, 0.7, 0.28], fog: [0.95, 0.42, 0.26], mist: 0.1, wet: [0.18, 0.3], bump: 0.6, disc: 0, dust: ['#6c4030', '#a87050', '#e0b088', '#fff0d0'], sh: 0.85 },
  carnival: { sun: c => [455 - c * 0.2, 118], beam: [1, 0.42, 0.72], ray: 0.12, night: 0.44, rim: [1.4, 0.5, 0.9], fog: [0.55, 0.22, 0.6], mist: 0.08, wet: [0.06, 0.5], bump: 0.7, disc: 30, dust: ['#4c3c60', '#84709c', '#b8a4c8', '#ffe0f0'], sh: 0.8 },
  arena: { sun: c => [320 - (c - CAM_MAX / 2) * 0.24, 60], beam: [0.5, 0.68, 1], ray: 0.22, night: 0.55, rim: [0.6, 0.85, 1.5], fog: [0.2, 0.28, 0.7], mist: 0.07, wet: [0.13, 0.08], bump: 0.4, disc: 34, dust: ['#4c5c84', '#8ca0c8', '#c8d4ec', '#ffffff'], sh: 0.75 },
  station: { sun: c => [(Math.abs(430 - c * 0.92 - 320) < Math.abs(1010 - c * 0.92 - 320) ? 430 : 1010) - c * 0.92, 112], beam: [0.3, 0.85, 1], ray: 0.26, night: 0.6, rim: [0.3, 1.1, 1.4], fog: [0.14, 0.42, 0.5], mist: 0.17, wet: [0.14, 0.72], bump: 1, disc: 34, dust: ['#386878', '#68b0c0', '#b0e8f0', '#ffffff'], sh: 0.75, rain: 1 },
};
const Look = {
  on: true, gl: null, ok: false, // on: chosen by the player, ok: this browser can do it
  get live() { return this.on && this.ok; },
  init() {
    try {
      const cv = this.cv = document.createElement('canvas'), gl = this.gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) return;
      cv.addEventListener('webglcontextlost', () => { this.ok = false; }); this.half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
      this.aux = mkCanvas(SW, SH); this.ax = this.aux.getContext('2d'); this.bg = mkCanvas(SW, SH); this.bx = this.bg.getContext('2d');
      const src = [0, 1, 2].map(() => this.tex(SW, SH, 1)); [this.tS, this.tA, this.tB] = src;
      this.f = { base: this.fbo(SW, SH), ext: this.fbo(320, 180), ray: this.fbo(320, 180), a: this.fbo(160, 90), a2: this.fbo(160, 90), b: this.fbo(80, 45), b2: this.fbo(80, 45) };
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
const vec2 R=vec2(${SW}.,${SH}.);const float H=${HORIZON}.,F=${FLOOR}.;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=vn(p)*a;a*=.5;p=p*2.03+vec2(7.1,3.7);}return v/.9375;}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float lum(vec3 c){return dot(c,vec3(.25,.6,.15));}
`;
const SHADERS = {
  base: `
uniform sampler2D tS,tA,tB;uniform float lit,T,cam,dark,mist,bump,rain;uniform vec2 sun,wet;uniform vec3 rim,fog,beam;uniform vec4 L[8];uniform vec3 Lc[8];uniform vec4 box[2];uniform vec2 vel[2];uniform float cv,night;
vec3 S(vec2 p){return lin(texelFetch(tS,ivec2(clamp(p,vec2(0),R-1.)),0).rgb);}
vec4 A(vec2 p){return p.x<0.||p.y<0.||p.x>=R.x||p.y>=R.y?vec4(0):texelFetch(tA,ivec2(p),0);}
void main(){
  vec2 p=floor(gl_FragCoord.xy);vec3 c=S(p);if(lit<.5){O=vec4(c,0);return;}
  vec4 a=A(p);float m=step(.5,a.a);
  if(m<.5&&abs(cv)>2.5){vec3 s=c;float n=1.;for(int i=1;i<6;i++){vec2 q=p+vec2(cv*float(i)/6.,0);if(A(q).a<.5){s+=S(q);n++;}}c=s/n;} // the street smears when the camera is fast
  for(int k=0;k<2;k++)if(m<.5&&dot(vel[k],vel[k])>30.){vec3 s=vec3(0);float n=0.;for(int i=1;i<=12;i++){vec2 q=p+vel[k]*(float(i)/12.);vec4 b=A(q);if(b.a>.5&&q.x>box[k].x&&q.x<box[k].z&&q.y>box[k].y&&q.y<box[k].w){float w=1.1-float(i)/12.;s+=S(q)*w;n+=w;}}if(n>0.)c=mix(c,s/n,min(.72,n*.2));}
  if(m<.5&&p.y<H)c*=mix(night,1.15,max(exp(-length((p-sun)*vec2(.8,1.))/110.)*.8,smoothstep(.3,.75,lum(c)))); // the background steps back, except near the light
  else if(m<.5)c*=mix(night,1.,exp(-abs(p.x-sun.x)/170.)*.8)*(1.-min(.75,a.a*1.9));
  float up=0.,shine=0.;vec2 fl=vec2(0);
  if(p.y>=H&&m<.5){ // the floor: shiny patches, a reflection of the background and of the fighters
    float k=p.y<F?.6+.4*(p.y-H)/(F-H):1.+.3*(p.y-F)/42.;fl=vec2(cam+R.x*.5+(p.x-R.x*.5)/k,262./k);
    float pat=smoothstep(.47,.6,fb(fl*vec2(.011,.03)+3.)),near=(p.y-H)/(R.y-H),n1=vn(fl*vec2(.16,.5)+T*rain*.6)-.5,n2=vn(fl*vec2(.05,.9)-T*rain*.3)-.5;
    shine=wet.x+wet.y*pat;up=1.;
    if(rain>0.){vec2 cell=floor(fl/vec2(26,13)),g=fract(fl/vec2(26,13))-.5;float s=floor(T*1.6+h2(cell)*9.),t=fract(T*1.6+h2(cell)*9.),d=length(g-vec2(h2(cell+s)-.5,h2(cell-s)-.5)*.5);n1+=sin((d-t*.5)*50.)*exp(-abs(d-t*.5)*22.)*(1.-t)*2.;}
    vec2 o=vec2((n1*7.+n2*5.)*bump*(.5+near),0);float ry=2.*H-p.y*1.-1.;vec3 r=vec3(0);float w=0.;
    for(int i=-2;i<=2;i++){float f=float(i);vec2 q=vec2(p.x+o.x+f*.7*(1.-pat),ry-abs(p.y-H)*.55+f*(1.+near*9.*(1.-pat*.7))+n2*bump*6.);float g=1.-abs(f)*.25;r+=lin(texelFetch(tB,ivec2(clamp(q,vec2(0),vec2(R.x-1.,H-2.))),0).rgb)*g;w+=g;}
    r/=w;float amt=shine*mix(1.,.62,near);
    vec2 q=vec2(p.x+o.x*.7,2.*F+2.-p.y);if(p.y>F&&A(q).a>.5){r=S(q);amt=shine*.95*(1.-(p.y-F)/60.);}
    else amt*=1.-min(.8,a.a*2.1);c=c*(1.-amt*.55)+r*amt*1.25;c*=1.+n1*.22*bump*shine;
  }
  vec3 al=c+.012,add=vec3(0);vec3 n=vec3(0,0,1);float gl=0.,skin=0.;
  if(m>.5){n.xy=a.rg*2.-1.004;n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));skin=step(.5,a.b);gl=(a.b-skin*.502)*2.;
    vec2 d=sun-p;float l=length(d);d/=l;float e=1.-n.z,to=dot(n.xy,d);float near=mix(.75,1.25,exp(-l/170.));
    float side=dot(n,normalize(vec3(-sign(d.x)*.35,-.75,.6)));c*=mix(.5,1.12,smoothstep(-.25,.85,side)); // rounder bodies: the far side falls into shade
    add+=rim*(1.-dark*.7)*near*pow(e,1.7)*max(0.,to+.15)*(.1+al*1.3)*1.6; // the light behind catches the edges
    add+=skin*al*vec3(1.,.24,.1)*rim.r*pow(e,1.2)*max(0.,to*.6+.2)*.9; // and glows through skin
    float hz=pow(max(0.,dot(normalize(vec3(d.x*.6,-.55,.8)),n)),26.);add+=(beam*.5+.5)*hz*gl*.85; // polished things shine
    add+=fog*al*max(0.,n.y)*.55; // light coming back up from the floor
    c*=mix(1.,.8,smoothstep(F-46.,F,p.y)*(1.-dark)); // darker near the ground
  }
  for(int i=0;i<8;i++)if(L[i].w>0.){vec3 d=vec3(L[i].xy-p,46);float r=L[i].z;
    if(up>.5){vec2 q=vec2(p.x-L[i].x,(p.y-F)*2.6);float hh=max(12.,F-L[i].y),t=length(vec3(q,hh));add+=Lc[i]*L[i].w*(al*1.6)*hh/t*exp(-t*t/(r*r*2.2));add+=Lc[i]*L[i].w*shine*exp(-q.x*q.x/(r*r*.05))*exp(-abs(p.y-F-4.)/60.)*.34*exp(-hh/(r*1.6));}
    else{float t=length(d),k=exp(-t*t/(r*r*1.5));add+=m>.5?Lc[i]*L[i].w*k*(al*1.5*max(0.,dot(n,d/t)*.85+.15)+gl*.8*pow(max(0.,dot(normalize(d/t+vec3(0,0,1)),n)),20.)):Lc[i]*L[i].w*k*al*.4;}}
  c+=add*(m>.5?.62:.5); // hits and specials light the scene without washing it out
  float y=smoothstep(196.,300.,p.y),den=fb(vec2((p.x+cam*.95)*.012+T*.07,p.y*.034-T*.03))*fb(vec2((p.x+cam)*.02-T*.05,p.y*.05+4.)); // low mist, thicker in places
  float mi=y*den*1.1*mist*(1.-dark*.85)*(m>.5?.45:1.);vec3 ml=fog*(.55+.9*exp(-abs(p.x-sun.x)/170.));for(int i=0;i<8;i++)if(L[i].w>0.)ml+=Lc[i]*L[i].w*exp(-dot(L[i].xy-p,L[i].xy-p)/(L[i].z*L[i].z*2.))*.4;
  c=c*(1.-mi*.6)+ml*mi;O=vec4(min(c,vec3(12)),m);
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
vec3 B(vec2 p){return texelFetch(tX,ivec2(clamp(p,vec2(0),R-1.)),0).rgb;}
float aces(float x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
  vec2 s=gl_FragCoord.xy/out2;s.y=1.-s.y;vec2 p=view.xy+s*view.zw,v=p/R,e=s-.5;float r2=dot(e,e);
  vec2 ca=e*r2*(lit>.5?2.2:1.);vec3 c=vec3(B(p+ca).r,B(p).g,B(p-ca).b); // a tiny colour shift at the edges of the lens
  if(imp.z>0.){vec2 d=(imp.xy-p);float k=imp.z*smoothstep(50.,260.,length(d));if(k>.004){vec3 q=c;for(int i=1;i<10;i++)q+=B(p+d*k*float(i)/10.);c=q/10.;}} // big hits pull the picture toward them
  if(lit>.5){float a=0.;for(int i=0;i<4;i++)a+=texture(tR,v+(vec2(i&1,i>>1)-.5)*vec2(2.4/320.,2.4/180.)).r;float fm=texelFetch(tX,ivec2(clamp(p,vec2(0),R-1.)),0).a;c+=beam*a*.13*ray*mix(1.,.4,fm);}
  c+=(texture(tG,v).rgb+texture(tH,v).rgb)*(lit>.5?.1:.14);
  c*=mix(1.,lit>.5?.62:.8,smoothstep(.16,.62,r2));
  if(lit>.5){c*=.8;float k=lum(c);c*=k/(k+.012)*1.04;} // a little darker, with deep shadows
  float l=lum(c);c=mix(c,c*vec3(.82,.95,1.28)+vec3(0.,.0012,.005),(1.-smoothstep(0.,.22,l))*.7);c*=mix(vec3(1),vec3(1.06,1.,.92),smoothstep(.25,.9,l)); // cold shadows, warm lights
  vec3 f=c*.92;f=mix(1.-exp(-c*1.25),vec3(aces(f.r),aces(f.g),aces(f.b)),.85);{float m=max(c.r,max(c.g,c.b))+1e-5,t=mix(1.-exp(-m*1.25),aces(m*.92),.85);vec3 k=c/m*t;k=mix(k,vec3(t),smoothstep(1.2,5.,m)*.6);f=mix(f,k,.72);} // keeps the hue: orange stays orange
  if(lit<.5)f=mix(f,min(c,vec3(1)),.6);f=mix(vec3(lum(f)),f,1.06);
  f=pow(clamp(f,0.,1.),vec3(1./2.2));f+=(h2(gl_FragCoord.xy*.731+fract(T*7.13)*91.)-.5)*.022;O=vec4(f,1);
}`,
};
