// All GLSL (WebGL2 / GLSL ES 3.0 through three.js ShaderMaterial)
export const QUAD_VS = /* glsl */`
out vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`;

// ---------- particle formations: analytic targets from a per-particle random seed ----------
const FORMS = /* glsl */`
#define TAU 6.28318530718
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
vec3 sphereDir(vec2 u){ float z=u.x*2.-1., a=u.y*TAU, r=sqrt(max(0.,1.-z*z)); return vec3(r*cos(a), r*sin(a), z); }
vec3 form(int f, vec4 s, float t){
  float a=s.x, b=s.y, c=s.z, d=s.w, h=fract(a*13.37+d*7.77);
  if(f==0){ // sphere with shell emphasis + one tilted ring
    if(h<.16){ float an=a*TAU+t*.35; float r=2.0+b*.55; vec3 p=vec3(cos(an)*r, sin(an)*r, (c-.5)*.07); p.yz*=rot(1.15); p.xy*=rot(.35); return p; }
    vec3 p=sphereDir(vec2(a,b))*(1.15*mix(pow(c,.33),1.,step(.45,d)));
    p.xz*=rot(t*.32); return p; }
  if(f==1){ // spiral galaxy, differential rotation
    float r=pow(a,1.6)*3.2+.04; float arm=floor(b*3.)/3.*TAU;
    float an=arm+r*1.75+(c-.5)*(.9/(1.+r))+t*.45+sin(t*.8-r*2.)*.22;
    if(h>.14 && h<.3) an=b*TAU+t*(1.5/(.6+r));
    vec3 p=vec3(cos(an)*r, sin(an)*r, (d-.5)*.5*exp(-r*.8));
    if(h<.14) p=sphereDir(vec2(b,c))*pow(d,.6)*.55;
    p.yz*=rot(.35); return p; }
  if(f==2){ // saturn ring weapon
    if(h<.28){ vec3 p=sphereDir(vec2(a,b))*.85; p.xz*=rot(t*.5); return p; }
    float band=floor(b*3.); float r=1.9+band*.55+c*.28; float an=a*TAU+t*(3.2-band*.7);
    vec3 p=vec3(cos(an)*r, sin(an)*r, (d-.5)*.07); p.yz*=rot(.62-band*.06); p.xy*=rot(.28); return p; }
  if(f==3){ // comet: tail opposite to motion
    float l=pow(a,2.2); vec3 p=sphereDir(vec2(b,c))*mix(.55,.12,l)*(1.+l*2.6)*pow(d,.4);
    p.x-=l*6.5; p.y+=sin(l*9.-t*6.+d*TAU)*l*.55; return p; }
  if(f==4){ // concentric travelling waves
    float ring=floor(a*7.)+1.; float an=b*TAU+t*.25*(mod(ring,2.)*2.-1.);
    float r=ring*.46+sin(an*6.+t*3.-ring)*.14+(c-.5)*.07;
    return vec3(cos(an)*r, sin(an)*r, sin(t*4.-ring*1.3)*.55+(d-.5)*.12); }
  if(f==5){ // shield arc towards +x (rotated to threat direction by caller)
    if(h<.3){ return sphereDir(vec2(a,b))*.7; }
    float an=(a-.5)*2.2; float z=(b-.5)*1.7; float r=2.25+floor(c*3.)*.16+(d-.5)*.05+sin(an*14.+t*5.)*.035;
    return vec3(cos(an)*r*cos(z*.4), sin(an)*r*cos(z*.4), sin(z*.7)*1.3); }
  if(f==6){ // singularity vortex
    float r=.55+pow(a,2.5)*1.9; float an=b*TAU+t*(6./(r*r+.3))+r*3.;
    vec3 p=vec3(cos(an)*r, sin(an)*r, (c-.5)*.12/r); p.yz*=rot(.5); return p; }
  if(f==7){ // DNA double helix
    float u=a*2.-1.; float ph=u*7.+t*1.2+(b<.5?0.:3.14159);
    if(h<.22){ float q=floor(a*24.)/24.*2.-1.; float p2=q*7.+t*1.2; float k=c*2.-1.; return vec3(q*5., cos(p2)*1.25*k, sin(p2)*1.25*k); }
    return vec3(u*5., cos(ph)*1.25, sin(ph)*1.25)+sphereDir(vec2(c,d))*.09; }
  if(f==8){ // Mobius strip
    float u=a*TAU+t*.3, v=(b-.5)*1.2; float r=2.4+v*cos(u*.5);
    vec3 p=vec3(r*cos(u), r*sin(u), v*sin(u*.5)); p.yz*=rot(.8); return p; }
  if(f==9){ // rose curve
    float th=a*TAU; float r=cos(5.*th)*3.*mix(1.,sqrt(b),step(.6,d));
    vec3 p=vec3(r*cos(th), r*sin(th), sin(th*5.)*.45+(c-.5)*.1); p.xy*=rot(t*.2); return p; }
  if(f==10){ // heart
    float th=a*TAU; float k=mix(1., sqrt(b), step(.55,d)); float beat=1.+.07*pow(max(0.,sin(t*3.2)),8.);
    vec3 p=vec3(16.*pow(sin(th),3.), 13.*cos(th)-5.*cos(2.*th)-2.*cos(3.*th)-cos(4.*th), 0.)*.17*k*beat;
    p.z=(c-.5)*1.3*(1.-k*k*.7); p.xz*=rot(sin(t*.5)*.5); return p; }
  if(f==11){ // Saturn: banded planet and gapped rings
    if(h<.45){ vec3 p=sphereDir(vec2(a,b))*1.45; p.xz*=rot(t*.3); p.yz*=rot(.42); return p; }
    float r=2.0+b*1.5; if(r>2.75 && r<2.95) r+=.25; float an=a*TAU+t*(2.4/r);
    vec3 p=vec3(cos(an)*r, (c-.5)*.04, sin(an)*r); p.yz*=rot(.42); p.xy*=rot(.22); return p; }
  if(f==12){ // tornado
    float y=a; float r=.15+y*y*2.4+(b-.5)*.35; float an=c*TAU+t*(5.-y*3.);
    return vec3(cos(an)*r+sin(t+y*4.)*y*.6, y*7.-3.5, sin(an)*r); }
  if(f==13){ // colliding galaxies
    float side=d<.5?-1.:1.; float r=pow(a,1.4)*2.3+.04; float an=floor(b*2.)*3.14159+r*2.1+t*side*.7+sin(t-r*2.)*.2+(c-.5)*.6;
    vec3 p=vec3(cos(an)*r, sin(an)*r, (h-.5)*.15); p.yz*=rot(side*.7); p.xy+=vec2(side*(1.8+1.3*sin(t*.4)), side*.7*cos(t*.4)); return p; }
  if(f==14){ // torus
    float u=a*TAU+t*.3, v=b*TAU+t*1.1; vec3 p=vec3((2.4+.85*cos(v))*cos(u), (2.4+.85*cos(v))*sin(u), .85*sin(v));
    p.yz*=rot(.9); p.xz*=rot(t*.15); return p; }
  if(f==15){ // accretion disc with jets
    if(h<.08){ float l=fract(a+t*.45); return vec3((b-.5)*l*.7, (c<.5?-1.:1.)*(1.+l*4.5), (d-.5)*l*.7); }
    float r=1.05+pow(a,1.8)*2.9; float an=b*TAU+t*(5./pow(r,1.5));
    vec3 p=vec3(cos(an)*r, (c-.5)*.1*r*.4, sin(an)*r); p.yz*=rot(.3); p.xy*=rot(-.18); return p; }
  if(f==16){ // 3D wave sheet
    float x=(a-.5)*11., y=(b-.5)*7.; return vec3(x, y*.8, sin(x*1.1+t*2.)*.7+cos(y*1.4+t*1.4)*.6); }
  if(f==17){ // fireworks
    float grp=floor(d*6.); float ph=fract(t*.33+grp*.171); float cyc=floor(t*.33+grp*.171);
    vec3 cen=vec3(sin(grp*2.4+cyc*1.7)*4.2, cos(grp*4.1+cyc*2.3)*2.4, sin(cyc+grp)*1.5);
    return cen+sphereDir(vec2(a,b))*(1.-pow(1.-ph,3.))*(1.7+c*.25)-vec3(0.,ph*ph*1.4,0.); }
  return sphereDir(vec2(a,b))*1.2;
}`;

export const SIM_FS = /* glsl */`
precision highp float;
precision highp sampler2D;
layout(location=0) out vec4 oPos;
layout(location=1) out vec4 oVel;
uniform sampler2D uPos, uVel, uSeed, uText;
uniform float uDt, uTime, uRadius, uMix, uSpring, uDamp, uFollow, uNoise, uSwirl, uCollapse, uFree, uFreeFrac, uSpin, uShieldAng, uMoveAng, uInit;
uniform int uFormA, uFormB;
uniform vec3 uCenter, uCenterVel;
uniform vec4 uWells[10];
uniform float uWellSwirl[10];
uniform vec2 uPointer, uPointerVel;
uniform vec4 uShock[6];
${FORMS}
vec3 target(int f, vec4 s){
  if(f==18){ vec4 tx=texture(uText, gl_FragCoord.xy/vec2(textureSize(uText,0))); return tx.xyz+vec3(0.,0.,sin(uTime*2.+tx.x*1.5)*.12); }
  vec3 p=form(f,s,uTime*uSpin);
  if(f==3) p.xy*=rot(-uMoveAng);
  if(f==5) p.xy*=rot(-uShieldAng);
  return p;
}
void main(){
  ivec2 ij=ivec2(gl_FragCoord.xy);
  vec4 s=texelFetch(uSeed,ij,0);
  vec3 p=texelFetch(uPos,ij,0).xyz, v=texelFetch(uVel,ij,0).xyz;
  float delay=fract(s.x*7.31+s.y*3.17)*.35;
  float m=smoothstep(0.,1.,clamp((uMix-delay)/(1.-.35),0.,1.));
  vec3 local = m>=1. ? target(uFormB,s) : mix(target(uFormA,s), target(uFormB,s), m);
  // small swirl during a morph gives particles curved 3D paths
  float arc=sin(m*3.14159);
  local.xy*=rot(arc*(s.y-.5)*2.2); local.z+=arc*(s.z-.5)*1.6;
  vec3 tgt=uCenter+local*uRadius*(1.-uCollapse*.93);
  if(uInit>.5){ oPos=vec4(tgt,1.); oVel=vec4(0.); return; }
  float isFree=step(s.w, uFreeFrac);
  vec3 rel=p-uCenter; float r=length(rel)+1e-4;
  vec3 a=vec3(0.);
  if(isFree>.5){
    // free orbiting dust: softened gravity + tangential orbital velocity
    float R=uRadius*(2.+s.x*3.2);
    vec3 n=normalize(vec3((s.y-.5)*1.1,(s.z-.5)*1.1,1.));
    vec3 tang=normalize(cross(n,rel)+1e-4);
    float vo=sqrt(26.*uRadius/(r+.6))*(1.+uSwirl);
    a+=(tang*vo+uCenterVel*.35-v)*.9;
    a-=rel/r*((r-R)*2.4*(1.-uFree) + 18.*uRadius/(r*r+1.5));
    a+=rel/r*vo*vo/r*.6;
  } else {
    float k=uSpring*(.35+1.4*s.x*s.x)*(1.-uFree)*(1.+uCollapse*4.);
    a+=(tgt-p)*k;
    a-=(v-uCenterVel*uFollow*(.55+.6*s.y))*uDamp*(.6+.8*s.z)*(1.-uFree*.93);
    a+=cross(vec3(0.,0.,1.),rel)/(r*r+1.)*uSwirl*6.*uRadius;
  }
  // divergence-free ABC flow field
  vec3 q=p*.55+uTime*.23+s.xyz*.6;
  a+=vec3(sin(q.z)+cos(q.y), sin(q.x)+cos(q.z), sin(q.y)+cos(q.x))*uNoise*(1.+isFree);
  for(int i=0;i<10;i++){
    float g=uWells[i].w; if(g==0.) continue;
    vec3 d=uWells[i].xyz-p; float r2=dot(d,d)+1.2;
    float mass=.55+s.z*.9;
    a+=d*(g*mass/r2);
    a+=cross(vec3(0.,0.,1.),d)*(abs(g)*uWellSwirl[i]*mass/r2);
    if(g>0.) v*=1.-clamp(uDt*g*.012/r2,0.,.12);
  }
  // pointer wake: the cursor drags and parts the dust it passes through
  vec2 pd=p.xy-uPointer; float pf=exp(-dot(pd,pd)*.45);
  a.xy+=(uPointerVel*5.5 + pd*length(uPointerVel)*1.6)*pf;
  a.z+=(s.y-.5)*length(uPointerVel)*pf*7.;
  for(int i=0;i<6;i++){
    float st=uShock[i].w; if(st==0.) continue;
    vec3 d=p-vec3(uShock[i].xy,0.); float dl=length(d)+1e-4;
    float band=(dl-uShock[i].z)/1.1;
    a+=d/dl*st*exp(-band*band)*(.4+s.z);
  }
  v+=a*uDt;
  float sp=length(v); if(sp>70.) v*=70./sp;
  p+=v*uDt;
  if(!(dot(p,p)<4e6) || length(p-uCenter)>110.){ p=tgt; v=vec3(0.); }
  oPos=vec4(p,1.); oVel=vec4(v,1.);
}`;

const PCOLOR = /* glsl */`
uniform sampler2D uPos, uVel, uSeed;
uniform vec3 uColA, uColB, uColC, uCenter, uCenterVel;
uniform float uRadius, uIntensity, uFlash, uDark;
vec3 pcolor(vec4 s, vec3 p, vec3 v){
  vec3 c=mix(uColA,uColB,smoothstep(.2,.85,s.y));
  c=mix(c,uColC,step(.9,s.z));
  float near=exp(-length(p-uCenter)/(uRadius*.8));
  c=mix(c,vec3(.55,.75,.9),near*.22);
  c+=uColC*smoothstep(8.,32.,length(v-uCenterVel))*.7;
  c=mix(c, c*vec3(.55,.2,.95), uDark*(1.-near));
  return c*(uIntensity*(1.+uFlash*1.6));
}`;

export const POINT_VS = /* glsl */`
precision highp sampler2D;
in vec2 ref;
uniform float uSize, uPx;
out vec3 vCol;
${PCOLOR}
void main(){
  vec3 p=texture(uPos,ref).xyz, v=texture(uVel,ref).xyz; vec4 s=texture(uSeed,ref);
  vec4 mv=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  float big=step(.992,s.w*.5+s.x*.5);
  gl_PointSize=clamp(uSize*uPx*(.55+s.z*s.z*1.4+big*3.)/max(1.,-mv.z), 1., 40.);
  float tw=.82+.18*sin(s.x*90.+dot(p,vec3(1.7)));
  vCol=pcolor(s,p,v)*tw*(big>0.?1.5:1.);
}`;
export const POINT_FS = /* glsl */`
in vec3 vCol; out vec4 o;
void main(){ vec2 d=gl_PointCoord-.5; float r=dot(d,d)*4.; if(r>1.) discard; float g=exp(-r*3.5); o=vec4(vCol*g,0.); }`;

export const TRAIL_VS = /* glsl */`
precision highp sampler2D;
in vec2 ref; in float end;
uniform float uTrail;
out vec3 vCol;
${PCOLOR}
void main(){
  vec3 p=texture(uPos,ref).xyz, v=texture(uVel,ref).xyz; vec4 s=texture(uSeed,ref);
  vec3 rv=v-uCenterVel*.4; float sp=length(rv);
  vec3 q=p-rv*min(uTrail, 2.6/max(sp,.001))*end;
  gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
  vCol=pcolor(s,p,v)*(1.-end)*.42*smoothstep(.5,6.,sp);
}`;
export const TRAIL_FS = /* glsl */`in vec3 vCol; out vec4 o; void main(){ o=vec4(vCol,0.); }`;

// ---------- instanced "bodies": every entity, telegraph and ring in one draw call ----------
export const BODY_VS = /* glsl */`
in vec4 iPos;   // xyz, radius
in vec4 iCol;   // rgb, alpha
in vec4 iMisc;  // type, seed, rotation, aspect
out vec2 vP; out vec2 vQ; out vec4 vCol; flat out int vType; out float vSeed; out float vAsp;
void main(){
  vType=int(iMisc.x+.5); vSeed=iMisc.y; vCol=iCol; vAsp=iMisc.w;
  float pad = (vType==9||vType==11||vType==12||vType>=14) ? 1.15 : (vType==6?3.2:(vType==3?1.25:2.4));
  vec2 q=position.xy*pad; vec2 sc=vec2(max(1.,iMisc.w),1.);
  if(vType==11) pad=1.;
  q*= (vType==11? vec2(1./1.0,1.) : vec2(1.));
  vP=q; vQ=position.xy;
  vec2 w=q*iPos.w*sc; float c=cos(iMisc.z), s=sin(iMisc.z); w=mat2(c,s,-s,c)*w;
  gl_Position=projectionMatrix*viewMatrix*vec4(iPos.xyz+vec3(w,0.),1.);
}`;
export const BODY_FS = /* glsl */`
precision highp float;
uniform float uTime;
in vec2 vP; in vec2 vQ; in vec4 vCol; flat in int vType; in float vSeed; in float vAsp;
out vec4 o;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+1.),f.x), f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
void main(){
  float r=length(vP), an=atan(vP.y,vP.x), t=uTime;
  vec3 c=vCol.rgb, e=vec3(0.); float occ=0.;
  vec3 N=vec3(vP, sqrt(max(0.,1.-r*r))); vec3 L=normalize(vec3(-.55,.6,.6));
  if(vType==0){ e=c*(exp(-r*r*14.)*1.6+exp(-r*3.2)*.3); }
  else if(vType==1){ float star=exp(-abs(vP.x*vP.y)*38.)*exp(-r*2.2); e=c*(exp(-r*r*12.)*1.8+star*.7+exp(-r*3.)*.3); }
  else if(vType==2){ float d=abs(vP.x)*1.6+abs(vP.y); e=c*(smoothstep(.95,.7,d)*(.5+.5*step(vP.x,0.))+exp(-r*2.8)*.45); }
  else if(vType==3){ float rr=r*(1.+(fbm(vec2(an*2.2+vSeed*9.,vSeed))-.5)*.45);
    float in_=smoothstep(1.,.93,rr); float tx=fbm(vP*3.5+vSeed*31.);
    float dif=max(0.,dot(normalize(vec3(vP+(tx-.5)*.8,N.z)),L));
    e=(vec3(.09,.075,.07)+vec3(.5,.36,.28)*dif*(.4+tx))*in_ + c*pow(rr,6.)*in_*.7 + c*exp(-max(0.,rr-1.)*9.)*(1.-in_)*.3; occ=in_; }
  else if(vType==4||vType==7){ // stars / suns
    float in_=smoothstep(1.,.92,r); float tx=fbm(N.xy/(N.z+.6)*4.+vec2(t*.35,vSeed*7.));
    e=c*in_*(.55+tx*1.1)+vec3(1.,.9,.75)*pow(N.z,5.)*in_*.45;
    float cor=fbm(vec2(an*5.+vSeed*3., r*3.-t*1.6));
    e+=c*exp(-max(0.,r-.92)*(vType==7?2.6:3.6))*(1.-in_)*(.25+cor*.75); occ=in_*.9;
    if(vType==4) e+=c*smoothstep(.06,0.,abs(r-1.45-.1*sin(an*3.+t*8.)))*.7; }
  else if(vType==5){ // antimatter
    float ring=smoothstep(.16,0.,abs(r-.78-.12*sin(an*3.-t*9.))); e=c*ring*1.4+vec3(.1,1.,.9)*exp(-r*r*18.)*1.2+c*exp(-r*2.5)*.25; occ=smoothstep(.75,.55,r)*.7; }
  else if(vType==6){ // black hole: shadow, photon ring, tilted accretion disc (lensed arc above)
    float hole=smoothstep(1.02,.94,r);
    vec2 d=vec2(vP.x, vP.y/.3); float rd=length(d); float ad=atan(d.y,d.x);
    float tex=fbm(vec2(ad*3.+t*2.4+rd*2.5, rd*6.))*1.5;
    float disc=smoothstep(1.05,1.35,rd)*smoothstep(2.9,1.6,rd)*tex;
    float front=step(vP.y,0.);
    float arc=smoothstep(.45,0.,abs(r-1.28))*smoothstep(-.2,.6,vP.y)*(.5+fbm(vec2(an*4.-t*2.,r*8.)));
    float photon=smoothstep(.07,0.,abs(r-1.04));
    vec3 hot=mix(c,vec3(1.,.93,.82),smoothstep(2.2,1.1,rd));
    e=hot*disc*(front+(1.-front)*(1.-hole))*1.25 + c*arc*.75 + mix(c,vec3(1.),.6)*photon*1.2 + c*exp(-max(0.,r-1.)*2.4)*(1.-hole)*.18;
    occ=hole*(1.-disc*front); }
  else if(vType==8){ // gravity trap
    float sp=sin(an*3.+r*11.-t*4.); e=c*(smoothstep(.55,1.,sp)*smoothstep(1.,.2,r)*.55+smoothstep(.04,0.,abs(r-1.))*(.6+.4*sin(an*16.+t*3.))); }
  else if(vType==9){ // warning circle, vSeed = progress
    float edge=smoothstep(.03,0.,abs(r-1.))*(.6+.4*step(0.,sin(an*24.-t*5.)));
    float fill=step(r,vSeed)*.14*(.4+r); float front=smoothstep(.04,0.,abs(r-vSeed));
    e=c*(edge+fill+front*.7); }
  else if(vType==10){ // player core, vSeed = evolution stage
    int st=int(vSeed+.5); float in_=smoothstep(1.,.9,r);
    vec2 uvs=N.xy/(N.z+.7)*3.+vec2(t*.12,0.); float tx=fbm(uvs+fbm(uvs*1.7-t*.07));
    float rim=pow(1.-N.z,2.2);
    float dif=.25+.75*max(0.,dot(N,L));
    vec3 atm=c*exp(-max(0.,r-.95)*4.2)*(1.-in_)*.5;
    if(st==0){ e=c*(exp(-r*r*7.)*1.5+exp(-r*3.)*.35); }
    else if(st==1){ e=c*fbm(vP*3.+vec2(t*.4,-t*.3)+fbm(vP*5.))*exp(-r*r*2.2)*2.+vec3(1.)*exp(-r*r*20.); }
    else if(st==2){ e=mix(vec3(.08,.05,.07),c*1.1,smoothstep(.45,.75,tx))*in_*dif*1.3+c*rim*in_+atm; occ=in_; }
    else if(st==3){ float bands=.6+.4*sin(vP.y*14.+tx*5.); e=c*in_*dif*bands+c*rim*in_*1.2+atm; occ=in_;
       vec2 q=vec2(vP.x,(vP.y-vP.x*.2)/.28); float rq=length(q); float rg=smoothstep(1.3,1.45,rq)*smoothstep(2.2,1.9,rq)*(.6+.4*sin(rq*30.)); if(vP.y<0.||r>1.) e+=c*rg*.8; }
    else if(st==4){ e=c*in_*(.5+tx)+vec3(1.,.95,.8)*pow(N.z,4.)*in_*.6+c*exp(-max(0.,r-.9)*2.6)*(1.-in_)*(.3+fbm(vec2(an*5.,r*3.-t*1.5))*.8); occ=in_*.85; }
    else if(st==5){ float beam=exp(-abs(sin(an-t*2.6))*r*22.)*smoothstep(2.4,.6,r); e=vec3(.75,.93,1.)*in_*(.6+.5*step(.5,fract(tx*5.)))+c*beam*1.4+atm*2.; occ=in_*.8; }
    else if(st==6||st==8){ float hole=smoothstep(.86,.78,r); float sw=fbm(vec2(an*3.+r*7.-t*3., r*5.));
       float ringg=smoothstep(.34,0.,abs(r-1.08))*(.4+sw*1.2); vec3 cc= st==8? (.55+.45*cos(vec3(0.,2.1,4.2)+an*2.+t)) : c;
       e=cc*ringg*1.15+vec3(1.,.95,.9)*smoothstep(.05,0.,abs(r-.86))+cc*exp(-max(0.,r-1.)*3.)*(1.-hole)*.2; occ=hole; }
    else { float sp=sin(an*2.-log(r+.05)*7.+t*1.6); e=c*(exp(-r*r*9.)*1.8+smoothstep(.1,1.,sp)*exp(-r*1.9)*(.3+fbm(vP*9.+t*.2))*.9); }
  }
  else if(vType==11){ // telegraph / energy beam, vSeed: 0..1 warning, >1 live
    float y=abs(vP.y); float ends=smoothstep(1.,.9,abs(vP.x));
    if(vSeed<1.){ e=c*(smoothstep(.09,0.,abs(y-.9))*.8+.1*vSeed+smoothstep(.12,0.,y)*.3*step(0.,sin(vP.x*vAsp*6.-t*10.)))*ends; }
    else { float fl=fbm(vec2(vP.x*vAsp*2.-t*9., vP.y*3.)); e=(c*exp(-y*y*4.)*(.6+fl)+vec3(1.)*exp(-y*y*40.))*ends; } }
  else if(vType==12){ // thin ring (shockwave / ripple / shield)
    float w=.015+vSeed*.12; e=c*(exp(-pow((r-1.)/w,2.))+exp(-pow((r-1.)/(w*5.),2.))*.18); }
  else if(vType==14){ // "this is you": dark moat + bright integrity arc + three chevrons; vSeed = hp fraction
    float a01=fract(.25-an/6.28318);
    float ring=smoothstep(.055,.02,abs(r-.96)); float on=step(a01,vSeed);
    e=mix(vec3(1.,.25,.3), c, smoothstep(.2,.5,vSeed))*ring*(.12+on*1.25);
    float tri=step(.82,cos((an-t*1.4)*3.))*smoothstep(.03,0.,abs(r-1.09)-.04); e+=vec3(1.)*tri;
    occ=max(ring*.8, exp(-pow((r-.83)/.085,2.))*.72); }
  else if(vType==15){ // threat bracket: four red corners so enemies read through any particle cloud
    float corner=step(.55,abs(sin(an*2.))); float ring=smoothstep(.07,.02,abs(r-1.)); e=c*ring*corner*1.3; occ=smoothstep(.16,.02,abs(r-1.))*corner*.6; }
  else { // 13 soft nebula cloud
    float f=fbm(vP*2.2+vSeed*11.+t*.05); e=c*smoothstep(1.,0.,r)*f*f*.9; }
  if(vType!=9 && vType!=11 && vType!=12 && vType<14) e*=smoothstep(1.,.62,length(vQ));
  else if(vType!=11 && vType<14) e*=smoothstep(1.,.87,length(vQ));
  o=vec4(e*vCol.a, occ*vCol.a);
}`;

// ---------- background ----------
export const NEB_GEN_FS = /* glsl */`
in vec2 vUv; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
float n(vec2 p,float per){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  vec2 a=mod(i,per), b=mod(i+1.,per); return mix(mix(h(a),h(vec2(b.x,a.y)),f.x), mix(h(vec2(a.x,b.y)),h(b),f.x), f.y); }
float fbm(vec2 uv,float per){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n(uv*per,per); per*=2.; a*=.5; } return s; }
void main(){
  vec2 w=vec2(fbm(vUv+.17,4.), fbm(vUv+.53,4.));
  float a=fbm(vUv+w*.35,3.), b=fbm(vUv+w*.5+.31,5.), dust=fbm(vUv+w*.2+.71,8.);
  o=vec4(smoothstep(.45,.85,a), smoothstep(.48,.9,b), smoothstep(.4,.7,dust), 1.);
}`;
export const BG_FS = /* glsl */`
in vec2 vUv; out vec4 o;
uniform sampler2D uNeb; uniform vec2 uCam; uniform float uTime, uAspect; uniform vec3 uTint1, uTint2;
void main(){
  vec2 uv=(vUv-.5)*vec2(uAspect,1.);
  vec3 a=texture(uNeb, uv*.42+uCam*.0016+vec2(uTime*.0013,0.)).rgb;
  vec3 b=texture(uNeb, uv*.7+uCam*.0042+vec2(.37,uTime*-.0017)).rgb;
  vec3 col=vec3(.0012,.0025,.0075);
  col+=uTint1*a.r*a.r*.085+uTint2*b.g*b.g*.06;
  col*=1.-b.b*.6;
  o=vec4(col,1.);
}`;
export const STAR_VS = /* glsl */`
in vec4 star; // x,y in [0,1), depth, seed
uniform vec2 uCam; uniform float uTime, uPx, uAspect, uZoom;
out vec3 vC;
void main(){
  float depth=star.z; float par=mix(.0007,.014,depth*depth);
  vec2 p=fract(star.xy-uCam*par/vec2(uAspect,1.))*2.-1.;
  p*=1.+depth*uZoom*.12;
  gl_Position=vec4(p,0.,1.);
  gl_PointSize=(.8+depth*depth*2.2+step(.992,star.w)*3.)*uPx;
  float tw=.7+.3*sin(uTime*(1.+star.w*3.)+star.w*60.);
  vec3 c=star.w<.6?vec3(.6,.78,1.):(star.w<.85?vec3(1.,.95,.9):vec3(1.,.76,.5));
  vC=c*tw*(.12+depth*.5+step(.992,star.w)*.9);
}`;
export const STAR_FS = /* glsl */`in vec3 vC; out vec4 o; void main(){ vec2 d=gl_PointCoord-.5; o=vec4(vC*smoothstep(.5,0.,length(d))*1.4,0.); }`;

// ---------- sparks (CPU pooled debris) ----------
export const SPARK_VS = /* glsl */`
in vec3 col; in float size; uniform float uPx; out vec3 vC;
void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(size*uPx*30./max(1.,-mv.z),0.,30.); vC=col; }`;

// ---------- post ----------
export const DOWN_FS = /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tex; uniform vec2 texel; uniform float uThresh;
void main(){
  vec3 c=texture(tex,vUv).rgb*4.;
  c+=texture(tex,vUv+texel).rgb+texture(tex,vUv-texel).rgb+texture(tex,vUv+vec2(texel.x,-texel.y)).rgb+texture(tex,vUv-vec2(texel.x,-texel.y)).rgb;
  c/=8.;
  if(uThresh>0.){ float l=max(c.r,max(c.g,c.b)); c*=max(0.,l-uThresh)/max(l,1e-4); c=min(c,vec3(6.)); }
  o=vec4(c,1.);
}`;
export const UP_FS = /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tex; uniform vec2 texel;
void main(){
  vec3 c=vec3(0.);
  c+=texture(tex,vUv+vec2(-texel.x*2.,0.)).rgb+texture(tex,vUv+vec2(texel.x*2.,0.)).rgb+texture(tex,vUv+vec2(0.,texel.y*2.)).rgb+texture(tex,vUv-vec2(0.,texel.y*2.)).rgb;
  c+=(texture(tex,vUv+texel).rgb+texture(tex,vUv-texel).rgb+texture(tex,vUv+vec2(texel.x,-texel.y)).rgb+texture(tex,vUv-vec2(texel.x,-texel.y)).rgb)*2.;
  o=vec4(c/12.,1.);
}`;
export const FINAL_FS = /* glsl */`
in vec2 vUv; out vec4 o;
uniform sampler2D tScene, tBloom; uniform float uBloom, uTime, uHurt, uWarp, uFlash, uAspect, uFade, uDistort;
uniform vec4 uLens[4]; // xy screen uv, radius, strength
void main(){
  vec2 uv=vUv;
  for(int i=0;i<4;i++){ if(uLens[i].w==0.) continue;
    vec2 d=(uv-uLens[i].xy)*vec2(uAspect,1.); float r=length(d)+1e-4; float R=uLens[i].z;
    float k=uLens[i].w*R*R/(r*r+R*R*.35)*smoothstep(R*5.,R*1.2,r);
    uv-=d/r*k*r*.55/vec2(uAspect,1.); }
  vec2 c=uv-.5;
  uv+=c*sin(length(c)*40.-uTime*14.)*.004*uDistort;
  float ab=uWarp*.018+uDistort*.002;
  vec3 col=vec3(texture(tScene,uv-c*ab).r, texture(tScene,uv).g, texture(tScene,uv+c*ab).b);
  if(uWarp>.01){ vec3 s=col; for(int i=1;i<6;i++) s+=texture(tScene,uv-c*uWarp*.022*float(i)).rgb; col=mix(col,s/6.,min(1.,uWarp)); }
  col+=texture(tBloom,uv).rgb*uBloom;
  col+=vec3(.45,.6,.85)*uFlash*.18;
  col=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14); // ACES fit
  col=pow(clamp(col,0.,1.),vec3(1./2.2));
  float v=length(c*vec2(uAspect*.75,1.));
  col*=1.-smoothstep(.35,1.15,v)*.55;
  col=mix(col,vec3(.75,.06,.13),smoothstep(.35,.9,v)*uHurt*.6);
  col+=(fract(sin(dot(vUv+fract(uTime),vec2(12.9898,78.233)))*43758.5453)-.5)/255.*2.;
  o=vec4(col*uFade,1.);
}`;
