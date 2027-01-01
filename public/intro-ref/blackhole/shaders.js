/* All the GPU programs. The physics is the same as in kerr.js, where the coordinates are explained. */
'use strict';
const GLSL_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp usampler2D; precision highp sampler2D; precision highp samplerCube;
const float PI=3.14159265359, TAU=6.28318530718;
float sq(float x){ return x*x; }
float wrap(float x){ return x-TAU*floor(x/TAU+.5); }
`;
const GLSL_QUAD = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

/* Shared by the tracer and the painter: which photon does a pixel see? */
const GLSL_RAY = `
uniform float uA, uRh, uRi;                       // spin, outer and inner horizon
uniform vec3 uObs;                                // the observer's r, mu, ph
uniform vec4 uF0,uF1,uF2,uF3;                     // the observer's frame, covariant, on (T,r,theta,ph)
uniform vec3 uL0,uL1,uL2; uniform vec2 uCen; uniform float uPx;   // view axes in that frame, optical centre and the angle of one pixel
struct Ray{ float E,e,l,q,K,A,u,du,dmu; bool ing; };   // everything in units of E, a scale that is never zero; e is the photon's own energy in that unit. Close in it can be nothing, or less
Ray ray(vec2 P){
  vec2 s=(P-uCen)*uPx; vec3 n=normalize(uL0+s.x*uL1+s.y*uL2);
  vec4 p=uF0-n.x*uF1-n.y*uF2-n.z*uF3; Ray R;
  float r=uObs.x, m=uObs.y, s2=max(1.-m*m,1e-8), a=uA;
  R.E=max(abs(p.x),.15*length(vec3(p.y,p.z,p.w)/vec3(1.,uObs.x,uObs.x*sqrt(max(1.-uObs.y*uObs.y,1e-6))))); R.e=-p.x/R.E; float iE=1./R.E; R.l=p.w*iE; float pr=p.y*iE, pt=p.z*iE;
  R.q=pt*pt+m*m*(R.l*R.l/s2-a*a*R.e*R.e); float rd=(r*r-2.*r+a*a)*pr-2.*r*R.e+a*R.l;
  R.K=R.q+sq(R.l-R.e*a); R.A=R.q+R.l*R.l-a*a*R.e*R.e; R.u=1./r; R.du=rd/(r*r); R.dmu=sqrt(s2)*pt; R.ing=rd<0.; return R; }
float dPhi(float r){ float d=.5*(uRh-uRi); return uA/(2.*d)*log(abs((r-uRh)/(r-uRi))); }
float dT(float r){ return (uRh*log(abs(r-uRh))-uRi*log(abs(r-uRi)))/(.5*(uRh-uRi)); }
const float LR=4.55, LR0=-.35;                     // ln r is stored in units of the first, up from the second
`;

/* ── 1. the light map. For every pixel: the first three places its light touched the plane of the disk, and the point of
   the sky it came from. Nothing here depends on the gas, or on the camera's azimuth, so it is only redone when the view changes. */
const GLSL_JET = `
/* the jets: two hollow, slowly widening sheaths of outrushing plasma along the spin axis, shaped like the one seen in M87 (width ~ height^0.6).
   They do not change with azimuth, so their light can be gathered along the ray here, once. Returns brightness per unit length */
float jet(float r,float m,float du){ float z=r*abs(m), c=r*sqrt(max(1.-m*m,0.)), w=.34+.25*pow(z,.62), b=.95*z/(z+3.5), g=sqrt(1.-b*b)/(1.-b*clamp(du,-1.,1.));      // g: Doppler shift of gas moving out at b, for light leaving at cosine du
  return (.22*exp(-sq(c/(1.15*w)))+1.7*exp(-sq(c/(.36*w))))*smoothstep(3.,10.,z)*exp(-z/30.)/(w*w)*g*g*g*.62; }
uint jp(float x){ return uint(clamp((log(x+1e-4)+9.21)/13.8,0.,1.)*4095.); }
`;
const FS_TRACE = GLSL_HEAD + GLSL_RAY + GLSL_JET + `
uniform vec2 uScale,uJit; uniform float uDa,uJet; uniform int uMax; uniform float uCut;
layout(location=0) out uvec4 o0; layout(location=1) out uvec4 o1;
uint u16(float x){ return uint(clamp(x,0.,1.)*65535.+.5); }
uvec2 packHit(float r,float ph,float T,bool out_){ return uvec2((max(u16((log(max(r,.71))-LR0)/LR),1u)<<16)|(uint(fract(ph/TAU)*65536.)&65535u), (uint(clamp(T/256.,0.,1.)*32767.)<<1)|(out_?1u:0u)); }
void main(){
  Ray R=ray((gl_FragCoord.xy+uJit)*uScale); uvec2 H[3]; H[0]=H[1]=H[2]=uvec2(0u); o0=uvec4(0u); o1=uvec4(0u);
  bool alien=uObs.x<uRh&&2.*uRh*R.e<uA*R.l;                   // inside: light that never came through our horizon. Gas in here can send it, nothing behind can
  float a=uA,a2=a*a,e=R.e,b2=a2*e*e,l=R.l,q=R.q,A=R.A,K=R.K,uh=1./uRh, c2=2.*a2*q, u=R.u,du=R.du,m=uObs.y,dm=R.dmu;
  float h=min(uDa/sqrt(max(q+l*l,1e-6)),.4*uDa);
  bool ks=R.ing&&u>.25; float ph=ks?uObs.z:uObs.z-dPhi(1./u), T=ks?0.:dT(1./u), at=atan(l*m,dm); int n=0; uint sky=0u, flag=0u; vec2 J=vec2(0.), JZ=vec2(0.);
#define RATE(o,U,DU,M) { float r=1./max(U,.004),r2=r*r,X=e*(r2+a2)-a*l,D=r2-2.*r+a2,w=1.-(M)*(M),k=ks?K/(X+abs(DU)*r2):0.; \
    o=ks?vec2(a*k,X+2.*r*k):vec2(a*X,(r2+a2)*X)/D; o+=vec2(l*b2*(M)*(M)/max(q+b2*(M)*(M),1e-9)-e*a,a*(l-e*a*w)); }
  vec2 r0; RATE(r0,u,du,m)
  for(int i=0;i<uMax;i++){
    if(ks&&(u<.25||du>0.)){ ks=false; ph-=dPhi(1./u); T+=dT(1./u); RATE(r0,u,du,m) }
    // Nyström's fourth-order rule for y''=f(y), on both springs at once
    float k1=u*(-A+u*(3.*K-c2*u)), um=u+h*(.5*du+.125*h*k1), k2=um*(-A+um*(3.*K-c2*um)), ue=u+h*(du+.5*h*k2), k3=ue*(-A+ue*(3.*K-c2*ue));
    float un=u+h*(du+h/6.*(k1+2.*k2)), dun=du+h/6.*(k1+4.*k2+k3);
    float j1=-m*(A+2.*b2*m*m), mm=m+h*(.5*dm+.125*h*j1), j2=-mm*(A+2.*b2*mm*mm), me=m+h*(dm+.5*h*j2), j3=-me*(A+2.*b2*me*me);
    float mn=m+h*(dm+h/6.*(j1+2.*j2)), dmn=dm+h/6.*(j1+4.*j2+j3);
    vec2 rm,rn; RATE(rm,um,.5*(du+dun),mm) RATE(rn,un,dun,mn)
    if(uJet>0.){ float rj=1./max(um,.008); if(rj>1.5&&rj<120.){ float j=jet(rj,mm,.5*(du+dun))*h*rj*rj; vec2 k=n==0?vec2(1.,0.):vec2(0.,1.); J+=k*j; JZ+=k*j*rj*abs(mm); } }
    if(m*mn<0.){                                  // through the equator: find where on the step's cubic, then integrate that far
      float s=m/(m-mn), c=3.*(mn-m)-h*(2.*dm+dmn), d=h*(dm+dmn)-2.*(mn-m);
      for(int k=0;k<2;k++) s=clamp(s-(m+s*(h*dm+s*(c+s*d)))/(h*dm+s*(2.*c+3.*s*d)),0.,1.);
      float cu=3.*(un-u)-h*(2.*du+dun), eu=h*(du+dun)-2.*(un-u), uc=u+s*(h*du+s*(cu+s*eu)), rc=1./uc;
      if(uc>0.&&rc<uCut&&(rc>uRh*1.002||ks)){
        vec2 rs=h*s*(r0+s*(.5*(-3.*r0+4.*rm-rn)+s*(2./3.)*(r0-2.*rm+rn)));       // Simpson's parabola, integrated to s
        float at1=atan(0.,dmn), f=ph-rs.x-(at1-at), Tc=T+rs.y; if(!ks){ f+=dPhi(rc); Tc-=dT(rc); }
        if(n<3) H[n]=packHit(rc,f,Tc,(du+dun)>0.); n++; } }
    if(un<=0.){                                   // away to infinity, exactly there
      float s=u/(u-un), c=3.*(un-u)-h*(2.*du+dun), d=h*(du+dun)-2.*(un-u);
      for(int k=0;k<2;k++) s=clamp(s-(u+s*(h*du+s*(c+s*d)))/(h*du+s*(2.*c+3.*s*d)),0.,1.);
      float cm=3.*(mn-m)-h*(2.*dm+dmn), em=h*(dm+dmn)-2.*(mn-m), ms=clamp(m+s*(h*dm+s*(cm+s*em)),-1.,1.), ds=dm+s*(dmn-dm);
      vec2 rs=h*s*(r0+s*(.5*(-3.*r0+4.*rm-rn)+s*(2./3.)*(r0-2.*rm+rn)));
      float f=ph-rs.x-(atan(l*ms,ds)-at);
      if(e<0.) break; sky=(u16(.5+.5*ms)<<16)|(uint(fract(f/TAU)*65536.)&65535u); flag=ds>0.?(1u|(1u<<28)):1u; break; }
    float at1=atan(l*mn,dmn); ph-=h/6.*(r0.x+4.*rm.x+rn.x)+at1-at; T+=h/6.*(r0.y+4.*rm.y+rn.y); at=at1;
    u=un; du=dun; m=mn; dm=dmn; r0=rn;
    if(alien&&u<uh*1.002) break;
    if(u>uh&&du>0.) break;                        // through the horizon: no light comes from there
  }
  o0=uvec4(H[0],H[1]); o1=uvec4(H[2],sky,flag|(uint(min(n,7))<<1));
  if(uJet>0.){ JZ/=max(J,vec2(1e-9)); uvec2 z=uvec2(clamp(sqrt(JZ/120.),0.,1.)*1023.);                                   // brightness and mean height of the jet light, in front of the disk and behind it, in place of the third image's time
    o1=uvec4(H[2].x,(H[2].y&1u)|(jp(J.x)<<1)|(z.x<<13),sky,flag|(uint(min(n,7))<<1)|(jp(J.y)<<4)|(z.y<<16)); } }`;

/* ── 2. the gas. Eddies are stirred in at random and then carried round at the exact Kerr rate for their radius. Each row of
   this map is a ring that keeps its own turning frame, so the shear is exact and never blurs: trailing spirals are simply what is left of old eddies. */
const FS_NOISE = GLSL_HEAD + `
uniform float uN; out vec4 o;
uint pcg(uint v){ uint s=v*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
float g(ivec2 i,int per,uint sd,vec2 f){ i=((i%per)+per)%per; float t=float(pcg(uint(i.x)+pcg(uint(i.y)+pcg(sd)))&65535u)/65535.*TAU; return dot(vec2(cos(t),sin(t)),f); }
float pn(vec2 p,int per,uint sd){ vec2 b=floor(p),f=p-b,w=f*f*f*(f*(f*6.-15.)+10.); ivec2 i=ivec2(b);
  return mix(mix(g(i,per,sd,f),g(i+ivec2(1,0),per,sd,f-vec2(1,0)),w.x),mix(g(i+ivec2(0,1),per,sd,f-vec2(0,1)),g(i+ivec2(1,1),per,sd,f-vec2(1,1)),w.x),w.y); }
float fbm(vec2 p,uint sd){ float s=0.,A=1.; int per=6; for(int k=0;k<7;k++){ s+=A*pn(p*float(per)+float(k)*.37,per,sd+uint(k)*31u); A*=.74; per*=2; } return s*1.75; }
void main(){ vec2 p=gl_FragCoord.xy/uN; float c=fbm(p,1u), d=fbm(p,77u); o=vec4(.8*c+.6*fbm(p,901u),.95*c+.3*d,.8*c-.6*fbm(p,407u),d); }`;
const FS_STIR = GLSL_HEAD + `
uniform sampler2D uS,uN; uniform vec2 uSz,uLn; uniform sampler2D uTurn; uniform float uLife; uniform int uCount; uniform vec4 uKick[8]; uniform vec2 uAge[8]; out vec4 o;   // uKick: noise offset (xy), flips (zw). uAge: how long ago, how long for
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); vec4 t=texelFetch(uTurn,ivec2(i.y,0),0); vec4 s=texelFetch(uS,i,0);
  float lr=(uLn.x+(float(i.y)+.5)/uSz.y*uLn.y), ph=(float(i.x)+.5)/uSz.x*TAU+t.x, Om=t.y;
  for(int k=0;k<uCount;k++){ float w=min(Om*uAge[k].y/uLife,.6); float u=(ph-Om*uAge[k].x)/TAU, v=lr/TAU; vec2 dx=vec2(1./uSz.x,0.), dy=vec2(0.,uLn.y/uSz.y/TAU);       // eddies are born drawn out along the flow and trailing, as magnetic turbulence makes them
    vec2 p=vec2(u*4.*uKick[k].z,v*13.+u*3.)+uKick[k].xy, gx=vec2(4.*uKick[k].z,3.)*dx.x, gy=vec2(0.,13.)*dy.y;
    vec4 n=textureGrad(uN,p,gx,gy); if(uKick[k].w>0.) n=n.zyxw; n.w=textureGrad(uN,vec2(u*2.,v*5.+u)+uKick[k].yx,vec2(2.,1.)*dx.x,vec2(0.,5.)*dy.y).w; s=s*(1.-w)+n*sqrt(2.*w-w*w); }
  o=s; }`;
/* the same gas as it stands now, ring frames undone, ready to be filtered */
const FS_LAY = GLSL_HEAD + `
uniform sampler2D uS,uTurn; uniform vec2 uSz; out vec4 o;
void main(){ int y=int(gl_FragCoord.y); float x=gl_FragCoord.x-texelFetch(uTurn,ivec2(y,0),0).x/TAU*uSz.x-.5, f=floor(x); int W=int(uSz.x), i=int(f)%W; if(i<0) i+=W;
  vec4 s=mix(texelFetch(uS,ivec2(i,y),0),texelFetch(uS,ivec2((i+1)%W,y),0),x-f); o=clamp(.5+s*.17,0.,1.); }`;

/* the same gas on a map of another size: rows are matched by radius, and their turning is undone once */
const FS_KEEP = GLSL_HEAD + `
uniform sampler2D uS,uTurn; uniform vec2 uSz,uNew; out vec4 o;
void main(){ int y=int(gl_FragCoord.y/uNew.y*uSz.y); float x=gl_FragCoord.x/uNew.x*uSz.x-texelFetch(uTurn,ivec2(y,0),0).x/TAU*uSz.x-.5, f=floor(x); int W=int(uSz.x), i=int(f)%W; if(i<0) i+=W; o=mix(texelFetch(uS,ivec2(i,y),0),texelFetch(uS,ivec2((i+1)%W,y),0),x-f); }`;

/* ── 3. the torn star: test particles on Kerr geodesics, colliding where their streams meet */
const GLSL_MATTER = `
float energy(float r,float v,float L){ float a=uA,a2=a*a,D=r*r-2.*r+a2,A=r*r*r*r+a2*r*r+2.*a2*r;
  return (2.*a*r*L+sqrt(max(4.*a2*r*r*L*L+A*((r*r-2.*r)*L*L+r*r*D+r*r*r*r*v*v),0.)))/A; }
vec2 rates(float r,float v,float E,float L){ float a=uA,r2=r*r,P=E*(r2+a*a)-a*L,w=L-a*E,k=v<0.?(r2+w*w)/(P-r2*v):(P+r2*v)/max(r2-2.*r+a*a,1e-4); return vec2(P+2.*r*k+a*w,a*k+w)/r2; }   // dT/dtau, dph/dtau
`;
const VS_MOVE = GLSL_HEAD + `uniform float uA;` + GLSL_MATTER + `
in vec4 aP; in vec2 aH; in vec3 aO;               // (r, ph, dr/dtau, L), (temperature, mass), place in the star
out vec4 vP; out vec2 vH; uniform int uFr;
vec2 kick(int k){ uint v=uint(gl_VertexID)*1664525u+uint(uFr*7+k)*1013904223u; v^=v>>16; v*=2246822519u; v^=v>>13; v*=3266489917u; v^=v>>16; float a=float(v&65535u)/65535.*TAU; return vec2(cos(a),sin(a))*sqrt(-log(max(float(v>>16)/65535.,1e-4))); }
uniform float uDt,uRh,uRG,uFree,uSwell,uStarR; uniform vec4 uC; uniform vec2 uKick; uniform sampler2D uGrid,uFlow; uniform vec2 uLn; uniform float uDisk,uTmin; uniform int uSub;
void main(){
  vec4 p=aP; vec2 H=aH;
  if(uFree>.5){                                   // the moment tides win: every part keeps the star's velocity, at its own place (the frozen-in approximation)
    float d=uC.x, x=d+aO.x, y=aO.y, r=length(vec2(x,y)), da=atan(y,x), c=cos(da), s=sin(da), vt=uC.w/d;
    vec2 w=vec2(uC.z,vt)+aO.xy*uSwell;             // unbound from itself, it also swells at about its own escape speed
    p=vec4(r,uC.y+da,w.x*c+w.y*s,r*(w.y*c-w.x*s)); H=vec2(13000.+15000.*sq(1.-min(length(aO.xy)/uStarR,1.)),exp(1.7*aO.z)); }          // its heart is hotter than its face, and it is not smooth inside
  if(H.y>0.){
    vec2 g=vec2(cos(p.y),sin(p.y))*p.x/uRG*.5+.5; vec4 G=textureLod(uGrid,g,2.);
    float dt=uDt/float(uSub);
    for(int i=0;i<uSub;i++){
      float E=energy(p.x,p.z,p.w); vec2 R=rates(p.x,p.z,E,p.w); float h=dt/R.x;
      // collisions: where streams cross faster than 0.02c, relax toward the mean flow as fast as clumps would meet, and keep the lost energy as heat
      float vt=p.w/p.x;
      if(G.r>1e-5){ vec2 m=G.gb/G.r-vec2(p.z,vt); float w=length(m), f=1.-exp(-min(G.r*90.,6.)*max(w-.02,0.)*h); vec2 hot=kick(i)*w*sqrt(f)*.35; p.z+=m.x*f+hot.x; vt+=m.y*f+hot.y; H.x+=w*w*f*2.6e6; }      // some of the energy comes back as pressure and throws gas aside
      float lr=(log(p.x)-uLn.x)/uLn.y; if(uDisk>0.&&lr<1.){ vec4 q=texelFetch(uFlow,ivec2(int(clamp(lr,0.,.999)*1024.),1),0); vec4 F=texelFetch(uFlow,ivec2(int(clamp(lr,0.,.999)*1024.),0),0);
        vec2 m=vec2(F.y,q.w)-vec2(p.z,vt); float w=length(m), f=1.-exp(-q.z*uDisk*w*h); p.z+=m.x*f; vt+=m.y*f; H.x+=w*w*f*2.0e6; }
      { float sq7=(1.-smoothstep(4.,9.,p.x))*.0009*sqrt(dt); vec2 k=kick(i+3)*sq7; p.z+=k.x; vt+=k.y; H.x+=sq7*sq7*2e8; }       // squeezed at closest approach, the stream heats and fans out
      p.w=vt*p.x*(1.-4e-5*dt);                   // and a slow leak of angular momentum, so that rings feed the hole
      E=energy(p.x,p.z,p.w);
#define ACC(r) (-1./((r)*(r))-(uA*uA*(E*E-1.)-p.w*p.w)/((r)*(r)*(r))-3.*sq(p.w-uA*E)/((r)*(r)*(r)*(r)))
      float r=p.x,k1=ACC(r),rm=r+h*(.5*p.z+.125*h*k1),k2=ACC(rm),re=r+h*(p.z+.5*h*k2),k3=ACC(re), rn=r+h*(p.z+h/6.*(k1+2.*k2)), vn=p.z+h/6.*(k1+4.*k2+k3);
      vec2 Rn=rates(max(rn,.5*uRh),vn,E,p.w); p.y+=.5*h*(R.y+Rn.y)*min(2.*R.x/(R.x+Rn.x),2.); p.x=max(rn,.2); p.z=vn;
      if(H.x>uTmin) H.x=max(uTmin,H.x-dt*.05*H.x*sq(H.x/16000.)*H.x/16000.-dt*.006*(H.x-uTmin));
      H.x=min(H.x,42000.);
      if(p.x<uRh*1.003||p.x>90.){ H.y=0.; break; } }
    p.y=p.y-TAU*floor(p.y/TAU); }
  vP=p; vH=H; gl_Position=vec4(0.); }`;
const FS_NIL = `#version 300 es
precision mediump float; out vec4 o; void main(){ o=vec4(0.); }`;
const VS_SPLAT = GLSL_HEAD + `
in vec4 aP; in vec2 aH; in vec3 aO; uniform float uRG,uWt,uSize,uOld; flat out vec4 vV;
void main(){ vec4 p=aP; vec2 H=aH; vec2 q;
  q=p.x*vec2(cos(p.y),sin(p.y));
  gl_Position=vec4(H.y>0.?q/uRG:vec2(9.),0.,1.); gl_PointSize=uSize; vV=vec4(1.,p.z,p.w/max(p.x,1.),H.x*1e-4)*uWt*H.y*(1.-uOld*smoothstep(13.,20.,p.x)); }`;
const FS_SPLAT = GLSL_HEAD + `flat in vec4 vV; out vec4 o; void main(){ vec2 d=gl_PointCoord*2.-1.; float w=1.-dot(d,d); if(w<=0.) discard; o=vV*w*w; }`;
/* light ink on the plane: the path a star is about to take. It is drawn on the plane, so it is lensed like everything else */
const VS_INK = GLSL_HEAD + `in vec4 aI; uniform float uRG,uSize; flat out float vA; void main(){ gl_Position=vec4(aI.xy/uRG,0.,1.); gl_PointSize=max(uSize*aI.w,2.); vA=aI.z; }`;
const FS_INK = GLSL_HEAD + `flat in float vA; out vec4 o; void main(){ vec2 d=gl_PointCoord*2.-1.; float w=1.-dot(d,d); if(w<=0.) discard; o=vec4(vA*smoothstep(0.,.5,w)); }`;

/* ── 4. painting: light the gas, the stream and the sky through the light map */
const FS_PAINT = GLSL_HEAD + GLSL_RAY + GLSL_MATTER + `
uniform usampler2D uG0,uG1; uniform vec2 uGs,uScale,uJit; uniform float uFull;
uniform sampler2D uGas,uFlow,uBB,uGrid,uInk,uStarA,uStarB; uniform samplerCube uSky;
uniform vec2 uLn; uniform float uLisco,uTpk,uDisk,uH,uT0,uSlow,uSide,uRG,uDebris,uInkA,uInkR,uSeed,uSkyK,uStarK,uPxA,uCube; uniform mat3 uM; uniform float uPh,uTorn,uGlow; uniform vec3 uWarm,uTw,uPick; uniform vec4 uLook; uniform float uThin; uniform vec2 uNs; uniform int uNz; uniform sampler2D uFoam; uniform float uJet,uFront,uTm,uDet,uFine,uBeam; uniform vec4 uSwirl;
out vec4 o;
vec3 bb(float T){ return textureLod(uBB,vec2(log(T/500.)/5.0106,.5),0.).rgb; }        // radiance of a black body at T, brightness included
struct Hit{ bool ok; float lr,ph,T,s; };
Hit un(uvec2 h){ return Hit(h.x>65535u, float(h.x>>16)/65535.*LR+LR0, float(h.x&65535u)/65536.*TAU+uPh, float(h.y>>1)/32767.*256., (h.y&1u)==1u?1.:-1.); }
Hit un3(uvec2 h){ return Hit(h.x>65535u, float(h.x>>16)/65535.*LR+LR0, float(h.x&65535u)/65536.*TAU+uPh, uJet>0.?uT0:float(h.y>>1)/32767.*256., (h.y&1u)==1u?1.:-1.); }
vec4 jets(uvec4 b){ return vec4(exp(float((b.y>>1)&4095u)/4095.*13.8-9.21)-1e-4,120.*sq(float((b.y>>13)&1023u)/1023.),exp(float((b.w>>4)&4095u)/4095.*13.8-9.21)-1e-4,120.*sq(float((b.w>>16)&1023u)/1023.)); }
/* knots and filaments run outward and wind round the axis. l, the ray's angular momentum about the axis, is how far to the side of the axis it passes */
vec3 plume(float j,float z,float side,float l){ float lz=log(z+3.), w=.34+.25*pow(z,.62), x=clamp(l/w,-2.,2.), a=textureLod(uFoam,vec2(side*.5+.13+x*.02,lz*.17-uTm*.0030),3.).b, b=textureLod(uFoam,vec2(side*.5+.61+x*.06+lz*.05,lz*.30-uTm*.0052),2.5).r;
  float k=exp(clamp(.8*a+.5*b,-1.4,1.3)); return j*k*uJet*(1.-smoothstep(uFront*.6-.5,uFront+1e-3,z))*mix(vec3(.80,.93,1.25),vec3(.26,.55,1.6),smoothstep(3.,20.,z)); }      // blue, as synchrotron light is
vec4 flow(float lr,int row){ float x=clamp((lr-uLn.x)/uLn.y,0.,1.)*1023., f=floor(x); return mix(texelFetch(uFlow,ivec2(int(f),row),0),texelFetch(uFlow,ivec2(min(int(f)+1,1023),row),0),x-f); }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }

uniform vec4 uSt[4]; uniform vec3 uSv[4];           // whole stars: x, y, radius, on; radial velocity and L/r
void star(int i,float r,float ph,float u,float du,float w1,float dmu,float pr,float pxM,float lim,Ray R,bool front,inout vec3 col,inout vec3 tr){
  vec4 S=uSt[i]; if(S.w<=0.) return; vec2 e=vec2(cos(ph),sin(ph)); vec3 p=vec3(r*e-S.xy,0.), v=vec3((-e*du*r+vec2(e.y,-e.x)*w1)*r,dmu*r); float L0=.6*r/length(v), s=clamp(-dot(p,v)/dot(v,v),-L0,L0); if((s<0.)!=front) return; vec3 q=p+v*s; float d=length(q), c=1.-smoothstep(S.z-pxM*.7,S.z+pxM*.7,d); c*=min(1.,sq(S.z*1.6/pxM))*S.w; if(c<=0.) return;
  float L=uSv[i].y*r, E=energy(r,uSv[i].x,L); vec2 g=rates(r,uSv[i].x,E,L); float gg=1./max(R.E*(R.e*g.x-R.l*g.y-pr*uSv[i].x),.11), m=sqrt(max(1.-sq(d/S.z),0.)); col+=tr*c*bb(clamp(uSv[i].z*gg*(.84+.16*m),500.,70000.))*(1.6+1.4*m); tr*=1.-c; }
/* one passage of the ray through the disk: a short arc of the same geodesic, from its Taylor series at the equator */
void pass(Hit h,Ray R,float side,vec4 fp,float dith,int nz,bool ink,inout vec3 col,inout vec3 tr){
  float r=exp(h.lr), u=1./r, a=uA; if(r<uRh*1.002&&uObs.x>uRh) return;
  float U=max(R.e*R.e+u*u*(-R.A+u*(2.*R.K-a*a*R.q*u)),0.), sR=sqrt(U)*r*r, X=R.e*(r*r+a*a)-a*R.l, D=r*r-2.*r+a*a;
  float du=h.s*sqrt(U), ddu=u*(-R.A+u*(3.*R.K-2.*a*a*R.q*u)), dmu=side*sqrt(max(R.q,1e-6));                    // backward in time
  float w1=(h.s>0.?a*(X+sR)/D:a*R.K/(X+sR))-R.e*a+R.l;                                                                           // d ph/ds along the ray, forward
  float pr=h.s>0.?(sR+2.*r*R.e-a*R.l)/D:R.K/(X+sR)-R.e;
  vec2 e0=min(dot(fp.xy,fp.xy),dot(fp.zw,fp.zw))==dot(fp.xy,fp.xy)?fp.xy:fp.zw; float pxM=clamp(length(e0)*r,.004,.4), lm=min(.55/(sqrt(R.q+R.l*R.l)+1.),.3*u/max(abs(du),1e-3));
  for(int i=0;i<4;i++) star(i,r,h.ph,u,du,w1,dmu,pr,pxM,lm,R,true,col,tr);
  // the torn star: what lies in front of the middle of the disk is painted before the gas, the rest after it
  bool any=uDebris>0.&&r<uRG*1.38; float camD=length(vec3(r*vec2(cos(h.ph-uPh),sin(h.ph-uPh)),0.)-uObs.x*vec3(sqrt(1.-uObs.y*uObs.y),0.,uObs.y)), nearC=smoothstep(2.,8.,camD)*(1.-smoothstep(13.,19.,r)*(1.-smoothstep(14.,30.,camD)));                                    /* nothing passes through the lens */ vec2 e1=vec2(cos(h.ph),sin(h.ph)), e2=vec2(-e1.y,e1.x); float hd=.13, sd=min(2.1*hd*u/abs(dmu),lm*.9), dd=sd/4.; float lt=max(log2(max(length((-e1*du*r-e2*w1)*r)*dd,.02)/(2.*uRG)*float(textureSize(uGrid,0).x))-1.1,0.); lt=max(lt,log2(max(pxM,1e-4)/(2.*uRG)*float(textureSize(uGrid,0).x)));
  #define TORN(i0) if(any) for(int i=i0;i<i0+4;i++){ float s=-sd+dd*(float(i)+dith), rr=1./max(u+s*(du+.5*s*ddu),.02), pp=h.ph-w1*s; vec2 x=rr*vec2(cos(pp),sin(pp)); float z=dmu*s*rr/hd; \
      vec4 M=textureLod(uGrid,x/(2.*uRG)+.5,lt); \
      if(M.r>1e-5){ float v=M.g/M.r, L=M.b/M.r*rr, T=M.a/M.r*1e4, Em=energy(rr,v,L); vec2 k=rates(rr,v,Em,L); float dn=M.r/(M.r+.09), dw=M.r/(M.r+.9); T*=.8+.35*dn; float X1=R.e*k.x-R.l*k.y-pr*v; if(X1<=0.) continue; float g=1./max(R.E*X1,.11); \
        float tau=nearC*M.r/(1.+.4*M.r)*uTorn*exp(-.5*z*z)*r*r*dd/hd*.4*X1, al=1.-exp(-tau); col+=tr*al*bb(clamp(g*T,500.,70000.))*uTw*(1.25+2.2*dw); tr*=1.-al*.8; } }
  TORN(0)
  if(ink&&uSwirl.x>.003&&r<9.5){ float av=0.; for(int k=0;k<2;k++){ float tau=uSwirl[1+k], w=k==0?uSwirl.w:1.-uSwirl.w, A=sq(r*r+a*a)-a*a*D, r2=r*1.02, A2=sq(r2*r2+a*a)-a*a*(r2*r2-2.*r2+a*a), om=2.*a*r/A, dl=(2.*a*r2/A2-om)*50.;
      float q=5.*(h.ph-om*tau)+3.14159*float(k), dq=5.*(abs(fp.x)+abs(fp.z)+abs(dl*tau)*(abs(fp.y)+abs(fp.w))); av+=w*mix(.3125,pow(.5+.5*cos(q),3.),exp(-dq*dq*.16)); }
    col+=tr*uSwirl.x*av*smoothstep(uRh,uRh*1.5,r)*(1.-smoothstep(3.2,9.5,r))*vec3(.34,.62,1.25); }
  if(ink&&uInkA>0.&&r<uInkR*.99){ vec2 i1=vec2(cos(h.ph),sin(h.ph)), i2=vec2(-i1.y,i1.x); float ik=r/(2.*uInkR); col+=1.25*uInkA*textureGrad(uInk,i1*ik+.5,(i1*fp.y+i2*fp.x)*ik,(i1*fp.w+i2*fp.z)*ik).r*vec3(.55,.8,1.3); }
  // the gas
  vec4 F=flow(h.lr,0), Q=flow(h.lr,1); float lim=min(.55/(sqrt(R.q+R.l*R.l)+1.),.3*u/max(abs(du),1e-3));
  if(uDisk>0.&&h.lr<uLn.x+uLn.y&&Q.z>0.){
    float H=uH*r, sm=min(2.3*H*u/abs(dmu),lim), ds=2.*sm/float(nz);
    float X0=max(R.e*F.x-R.l*F.z-pr*F.y,1e-3), g=1./max(R.E*X0,.11); if(uBeam<1.){ float gg=1./max(R.E*max(R.e,.05)*F.x,.11); g=gg*pow(g/gg,uBeam); } float path=r*r*ds*X0*.5;                  // length of ray in the gas's own frame
    float sh=Q.x+Q.y*(h.T-uT0)*uSlow; vec2 K=vec2(1./TAU,1./uLn.y), ts=vec2(textureSize(uGas,0)), gx=fp.xy*K*ts*.8, gy=fp.zw*K*ts*.8, gs=vec2(-w1,h.lr>uLisco?-du/u:0.)*ds*.45*K*ts;      /* what one sample covers: the pixel's two sides and the step along the ray, as one ellipse */
    float ma=gx.x*gx.x+gy.x*gy.x+gs.x*gs.x, mb=gx.x*gx.y+gy.x*gy.y+gs.x*gs.y, mc=gx.y*gx.y+gy.y*gy.y+gs.y*gs.y, mt=.5*(ma+mc), md=sqrt(max(.25*sq(ma-mc)+mb*mb,0.)); vec2 ax=abs(mb)>1e-6?normalize(vec2(mt+md-mc,mb)):ma>mc?vec2(1.,0.):vec2(0.,1.), gA=ax*sqrt(mt+md)/ts, gB=vec2(-ax.y,ax.x)*sqrt(max(mt-md,0.))/ts; 
    float lrs=max(h.lr,uLisco), za=flow(-log(max(u-sm*du,.02)),1).z, zb=flow(-log(max(u+sm*du,.02)),1).z;
    vec3 irr=vec3(0.); if(any){ vec2 x=r*e1/(2.*uRG)+.5; vec4 A=vec4(0.); for(int k=0;k<6;k++){ float f=float(k)*2.4+1.; A+=textureLod(uGrid,x+vec2(cos(f),sin(f))*(.006+.0045*float(k)),4.5+.3*float(k)); }
      if(A.r>1e-6) irr=bb(clamp(A.a/A.r*1e4*.85*g,2000.,40000.))*uTw*A.r*uGlow; }      // the disk lit by the torn star above it
    for(int i=0;i<nz;i++){
      float s=-sm+ds*(float(i)+.5), z=dmu*s*r/H, uu=u+s*(du+.5*s*ddu), lr=-log(max(uu,.02)); 
      float az=abs(z), prof=exp(-.5*z*z); if(prof<.05) continue;
      vec2 uv=vec2((h.ph-w1*s+sh)/TAU,(max(lr,lrs)-uLn.x)/uLn.y);
      vec4 t=(textureGrad(uGas,uv,gA,gB)-.5)/.17;
      float n=z>0.?mix(t.g,t.r,min(z,1.4)/1.4):mix(t.g,t.b,min(-z,1.4)/1.4);
      if(uDet>0.) for(int k=0;k<(uFine>.01?4:2);k++){      /* close up, finer eddies than the map holds: each lives 40 M, shearing with its ring, and hands over to the next */
        bool fi=k>1; float q=uTm/(fi?22.:40.)+.5*float(k)+(fi?.25:0.), c=floor(q), a0=(q-c)*(fi?22.:40.), tw=Q.y*a0/TAU; vec2 o2=vec2(fract(c*.618+.37*float(k)),fract(c*.414+.71*float(k))), S2=fi?vec2(47.,190.):vec2(13.,72.); float sh2=1.5*tw*uLn.y; n+=(fi?uFine:uDet)*sqrt(1.-abs(2.*(q-c)-1.))*textureGrad(uFoam,vec2(uv.x-tw,uv.y)*S2+o2,vec2(gA.x+sh2*gA.y,gA.y)*S2,vec2(gB.x+sh2*gB.y,gB.y)*S2).r; }
      float rho=mix(za,zb,(s+sm)/(2.*sm))*prof*(exp(uLook.z*n+uLook.w*t.a-.5*(uLook.z*uLook.z+uLook.w*uLook.w))+uThin);
      float tau=rho*path/H, al=1.-exp(-tau), Tg=F.w*uTpk*(1.09-.15*az)*exp(uLook.x*clamp(n,-2.8,2.8)+uLook.y*clamp(t.a,-2.6,2.6));
      col+=tr*al*(bb(clamp(g*Tg,500.,70000.))*uWarm+uPick.y*exp(-sq((lr-uPick.x)/uPick.z))*vec3(.30,.225,.15)+irr*(.55+.35*clamp(n,-1.,2.))); tr*=exp(-tau*vec3(.93,1.,1.10)); } }
  TORN(4)
  for(int i=0;i<4;i++) star(i,r,h.ph,u,du,w1,dmu,pr,pxM,lm,R,false,col,tr);
}

/* real stars, looked up by where the light came from. m: how much lensing enlarges this patch of sky */
vec3 starTier(sampler2D S,float N,vec3 d,vec3 dx,vec3 dy,vec3 abc,float idet,float m,float g){
  vec3 ad=abs(d); vec2 uv; float f; if(ad.x>=ad.y&&ad.x>=ad.z){ uv=d.yz/ad.x; f=d.x>0.?0.:1.; } else if(ad.y>=ad.z){ uv=d.xz/ad.y; f=d.y>0.?2.:3.; } else { uv=d.xy/ad.z; f=d.z>0.?4.:5.; }
  vec2 c=(uv*.5+.5)*N-.5, b=floor(c); vec3 s=vec3(0.);
  for(int j=0;j<4;j++){ vec2 q=b+vec2(j&1,j>>1); if(q.x<0.||q.y<0.||q.x>=N||q.y>=N) continue; vec4 t=texelFetch(S,ivec2(q)+ivec2(int(f)*int(N),0),0); if(t.z<=0.) continue;
    vec2 p=(q+t.xy)/N*2.-1.; vec3 e=f<2.?vec3(1.-2.*f,p):f<4.?vec3(p.x,5.-2.*f,p.y):vec3(p,9.-2.*f); e=normalize(e)-d;
    vec2 k=vec2(dot(dx,e),dot(dy,e)), w=vec2(abc.z*k.x-abc.y*k.y,abc.x*k.y-abc.y*k.x)*idet; float d2=dot(w,w)*uPxA; if(d2>90.) continue;
    float fl=t.z*m, halo=max(fl-2.,0.); vec3 cT=bb(t.w*g); cT=mix(vec3(dot(cT,vec3(.2126,.7152,.0722))),cT,.6); s+=cT/max(dot(bb(t.w),vec3(.2126,.7152,.0722)),1e-6)*(fl*exp(-d2*1.1)+min(halo,60.)*.012*exp(-sqrt(d2)*.75)); }
  return s; }
/* the far star, in full 3D. Beyond the hole a ray is all but straight: its direction out there, l and q fix the line it runs along */
uniform vec4 uFar; uniform vec2 uFarT; uniform float uFarG,uFarO;      /* its clock against ours, and its angular speed about the hole's axis: with the light's l, its own Doppler shift */
vec4 farStar(vec3 d,Ray R,float up){ float s=sqrt(max(1.-d.z*d.z,1e-6)); vec2 e=d.xy/s; vec3 th=vec3(e*d.z,-s), ph=vec3(-e.y,e.x,0.);
  float pt=up*sqrt(max(R.q+d.z*d.z*(uA*uA*R.e*R.e-R.l*R.l/(s*s)),0.)), x=dot(uFar.xyz,d); vec3 b=(pt*th+R.l/s*ph)/max(R.e,.01); return vec4(uFar.xyz-d*x-b,x>8.?1.:0.); }
void main(){
  vec2 P=gl_FragCoord.xy; ivec2 lim=ivec2(uGs)-1; uvec4 A,B; Hit h[3]; bool sky; vec3 cov=vec3(1.); float scv=1.; vec4 JT=vec4(0.); vec3 dir=vec3(0.);
  // the light map may be coarser than the screen: blend its four nearest rays where they tell the same story, or take the nearest
  if(uFull>.5){ ivec2 i=ivec2(P); A=texelFetch(uG0,i,0); B=texelFetch(uG1,i,0); P+=uJit; h[0]=un(A.xy); h[1]=un(A.zw); h[2]=un3(B.xy); sky=(B.w&1u)==1u; if(uJet>0.) JT=jets(B);
    float m=float(B.z>>16)/65535.*2.-1., f=float(B.z&65535u)/65536.*TAU, s=sqrt(max(1.-m*m,0.)); dir=vec3(s*cos(f),s*sin(f),m); }
  else { vec2 g=P/uScale-uJit-.5, b=floor(g), f=g-b; ivec2 nr=clamp(ivec2(g+.5),ivec2(0),lim); A=texelFetch(uG0,nr,0); B=texelFetch(uG1,nr,0); h[0]=un(A.xy); h[1]=un(A.zw); h[2]=un3(B.xy);
    vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y); vec3 lr=vec3(0.),ph=vec3(0.),T=vec3(0.),W=vec3(0.); float sw=0.,tw=0.; 
    for(int k=0;k<4;k++){ ivec2 i=clamp(ivec2(b)+ivec2(k&1,k>>1),ivec2(0),lim); uvec4 a=texelFetch(uG0,i,0), c=texelFetch(uG1,i,0);
      if(uJet>0.) JT+=w[k]*jets(c); Hit q0=un(a.xy),q1=un(a.zw),q2=un3(c.xy); float e;
#define MIX(j,q) if(q.ok&&h[j].ok){ e=wrap(q.ph-h[j].ph); if(abs(q.lr-h[j].lr)<.22&&abs(e)<.6){ lr[j]+=w[k]*q.lr; ph[j]+=w[k]*e; T[j]+=w[k]*q.T; W[j]+=w[k]; } }
      MIX(0,q0) MIX(1,q1) MIX(2,q2)
      if((c.w&1u)==1u){ float m=float(c.z>>16)/65535.*2.-1., ff=float(c.z&65535u)/65536.*TAU, s=sqrt(max(1.-m*m,0.)); dir+=w[k]*vec3(s*cos(ff),s*sin(ff),m); sw+=w[k]; } }
    for(int j=0;j<3;j++) if(W[j]>0.){ h[j].lr=lr[j]/W[j]; h[j].ph+=ph[j]/W[j]; h[j].T=T[j]/W[j]; }
    cov=uSlow>.5?smoothstep(.0,1.,W):vec3(smoothstep(0.,1.,W.x),smoothstep(vec2(.45),vec2(1.),W.yz));     /* close in, thin images only where the light map is sure of them */
    scv=smoothstep(0.,1.,sw); sky=sw>0.; if(sky) dir=normalize(dir); }
  Ray R=ray(P); vec3 col=vec3(0.),tr=vec3(1.); float dith=.2+.6*fract(52.9829189*fract(dot(gl_FragCoord.xy+uSeed*5.588,vec2(.06711056,.00583715))));
  if(uJet>0.) col+=plume(JT.x,JT.y,0.,R.l);
  for(int j=0;j<3;j++){
    vec2 cs=vec2(cos(h[j].ph),sin(h[j].ph)), cx=dFdx(cs), cy=dFdy(cs); vec4 fp=vec4(cs.x*cx.y-cs.y*cx.x,dFdx(h[j].lr),cs.x*cy.y-cs.y*cy.x,dFdy(h[j].lr));      // a pixel's footprint: (dph, dlnr) along x, then y
    float thin=1.; if(j>0){ float f=max(length(vec2(fp.y,fp.w)),0.), k=h[j].ok?1.:0.; if(abs(dFdx(k))+abs(dFdy(k))>0.) f=max(f,.6); thin=1./(1.+sq(f/.28)); }      // an image of the disk narrower than a pixel cannot be drawn, only speckled: let it go faint
    fp=clamp(fp,-.12,.12); { float k=h[j].ok?1.:0.; if(abs(dFdx(k))+abs(dFdy(k))>0.) fp=vec4(.12,0.,0.,.06); }
    if(h[j].ok&&max(tr.r,max(tr.g,tr.b))>.004){ vec3 c1=col,t1=tr; pass(h[j],R,uSide*(j==1?1.:-1.),fp,dith,j==0?uNz:max(uNz-1,2),j<2,c1,t1); if(!any(isnan(c1+t1))){ col=mix(col,c1,cov[j]*thin); tr=mix(tr,t1,cov[j]*thin); } } }
  vec4 fs=farStar(dir,R,(B.w>>28&1u)==1u?1.:-1.); vec3 fa=dFdx(fs.xyz), fb=dFdy(fs.xyz), fg=(dot(fa,fa)>dot(fb,fb)?fa+fb*sign(dot(fa,fb)):fb+fa*sign(dot(fa,fb)))*1.5;      /* how far the ray's miss moves across a pixel. Its light is drawn out into an arc, so this is all one way */
  vec3 dx=dFdx(dir), dy=dFdy(dir);
  if(uJet>0.) col+=tr*plume(JT.z,JT.w,1.,R.l);
  if(sky&&R.e>0.&&tr.g>.002){
    float gs=1./(R.E*R.e); dx=uM*dx; dy=uM*dy; vec3 d=uM*dir; float a=dot(dx,dx), b=dot(dx,dy), c=dot(dy,dy), det=max(a*c-b*b,1e-22), ar=sqrt(det), pxs=uPx*uPx;
    float mg=min(pxs/ar,40.); float lod=clamp(.5*log2(max(max(a,c),1e-14))+log2(uCube*.5),0.,8.);
    vec3 sh=gs==1.?vec3(1.):bb(clamp(5200.*gs,500.,70000.))/bb(5200.);
    float bend=(1.-smoothstep(.05,.35,sqrt(max(a,c))))*smoothstep(.015,.07,ar/(a+c));
    vec3 s=pow(textureLod(uSky,d,lod).rgb,vec3(2.2)); s=mix(vec3(dot(s,vec3(.2126,.7152,.0722))),s,.62)*vec3(.88,.98,1.2)*uSkyK*sh;
    if(ar<2e-3) s+=(starTier(uStarA,uNs.x,d,dx,dy,vec3(a,b,c),1./det,mg,gs)+starTier(uStarB,uNs.y,d,dx,dy,vec3(a,b,c),1./det,mg,gs))*uStarK*bend;
    if(uFar.w>0.&&fs.w>.5){ float gl=max(length(fg),1e-4), al=dot(fs.xyz,fg)/gl, off=length(fs.xyz-fg*al/gl), h=sqrt(max(sq(uFar.w)-off*off,0.)), c=max(min(al+gl*.5,h)-max(al-gl*.5,-h),0.)/gl, m=sqrt(max(1.-sq(min(length(fs.xyz),uFar.w)/uFar.w),0.));      /* the share of the pixel the star covers */
      s+=c*min(1.6,1.+.6*gl/uFar.w)*bb(uFarT.x*(.84+.16*m)*gs*uFarG/max(1.-uFarO*R.l/max(R.e,.01),.2))*(1.6+1.4*m)*uFarT.y; }
    col+=tr*scv*min(s,vec3(400.)); }
  o=vec4(any(isnan(col))||any(isinf(col))?vec3(0.):min(col,vec3(9e3)),1.-tr.g); }`;

/* ── 5. settling: a still view gathers a few jittered light maps into clean edges */
const FS_TAA = GLSL_HEAD + `uniform sampler2D uT,uP; uniform float uK,uFx; uniform ivec2 uUse; out vec4 o;      // uUse: how much of the buffer is in use
vec3 f(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))); } vec3 g(vec3 c){ return c/max(1.-max(c.r,max(c.g,c.b)),1e-4); }
void main(){ ivec2 i=ivec2(gl_FragCoord.xy), m=uUse-1; vec3 c=f(texelFetch(uT,i,0).rgb);
  if(uFx>.5){      /* a moving view has one ray a pixel: soften the stairs along strong edges only (after T. Lottes, FXAA) */
#define Y(x,y) dot(f(texelFetch(uT,clamp(i+ivec2(x,y),ivec2(0),m),0).rgb),vec3(.3,.6,.1))
    float a=Y(-1,1),b=Y(1,1),d=Y(-1,-1),e=Y(1,-1),k=dot(c,vec3(.3,.6,.1)),lo=min(k,min(min(a,b),min(d,e))),hi=max(k,max(max(a,b),max(d,e)));
    float md=.5*(hi+lo), n=step(md,a)+step(md,b)+step(md,d)+step(md,e)+step(md,k);      /* one bright corner is a star, not an edge */
#define G(x,y) texelFetch(uT,clamp(i+ivec2(x,y),ivec2(0),m),0).a
    if(hi-lo>max(.06,hi*.16)&&n>1.5&&n<4.5&&max(max(G(-1,1),G(1,1)),max(G(-1,-1),G(1,-1)))>.5){ vec2 v=vec2(-((a+b)-(d+e)),(a+d)-(b+e)); if(length(v)>.5*(hi-lo)){ v=clamp(v/(min(abs(v.x),abs(v.y))+max((a+b+d+e)*.03,.008)),-6.,6.)/vec2(textureSize(uT,0)); vec2 U=(vec2(uUse)-.5)/vec2(textureSize(uT,0)), u=gl_FragCoord.xy/vec2(textureSize(uT,0));
      vec3 A=.5*(f(textureLod(uT,min(u-v/6.,U),0.).rgb)+f(textureLod(uT,min(u+v/6.,U),0.).rgb)), B=.5*A+.25*(f(textureLod(uT,min(u-v*.5,U),0.).rgb)+f(textureLod(uT,min(u+v*.5,U),0.).rgb)); float y=dot(B,vec3(.3,.6,.1)); c=y<lo||y>hi?A:B; } } }
  if(uK>=1.){ o=vec4(g(c),1.); return; }
  vec3 a=c,b=c,s=vec3(0.),q=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 t=f(texelFetch(uT,clamp(i+ivec2(x,y),ivec2(0),m),0).rgb); a=min(a,t); b=max(b,t); s+=t; q+=t*t; }
  s/=9.; q=sqrt(max(q/9.-s*s,0.)); vec3 p=clamp(f(texelFetch(uP,i,0).rgb),max(a,s-1.5*q),min(b,s+1.5*q)); o=vec4(g(mix(p,c,uK)),1.); }`;
const FS_DOWN = GLSL_HEAD + `uniform sampler2D uT; uniform float uFirst; uniform ivec2 uUse; out vec4 o; vec2 t;
vec3 S(vec2 u){ vec3 c=textureLod(uT,min(u,(vec2(uUse)-.5)*t),0.).rgb; return uFirst>.5?c/(1.+.12*max(c.r,max(c.g,c.b))):c; }
void main(){ t=1./vec2(textureSize(uT,0)); vec2 u=gl_FragCoord.xy*2.*t;
  vec3 c=S(u)*.125+(S(u+t*vec2(-2,-2))+S(u+t*vec2(2,-2))+S(u+t*vec2(-2,2))+S(u+t*vec2(2,2)))*.03125+(S(u+t*vec2(0,2))+S(u-t*vec2(0,2))+S(u+t*vec2(2,0))+S(u-t*vec2(2,0)))*.0625+(S(u+t)+S(u-t)+S(u+t*vec2(1,-1))+S(u+t*vec2(-1,1)))*.125; o=vec4(c,1.); }`;
const FS_UP = GLSL_HEAD + `uniform sampler2D uT,uB; uniform float uW; uniform ivec2 uUse,uUseB; out vec4 o;
void main(){ vec2 t=1./vec2(textureSize(uT,0)), u=gl_FragCoord.xy/vec2(uUseB)*vec2(uUse)*t, U=(vec2(uUse)-.5)*t;
#define S(x,y) textureLod(uT,min(u+t*vec2(x,y),U),0.).rgb
  vec3 c=S(0,0)*4.+(S(1,0)+S(-1,0)+S(0,1)+S(0,-1))*2.+S(1,1)+S(-1,1)+S(1,-1)+S(-1,-1); o=vec4(mix(texelFetch(uB,ivec2(gl_FragCoord.xy),0).rgb,c*.0625,uW),1.); }`;
const VS_FINAL = GLSL_HEAD + `uniform sampler2D uAvg; uniform float uEv,uAuto; uniform vec2 uUa; flat out float vE;
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); float s=0.,w=0.;
  for(int j=0;j<5;j++) for(int i=0;i<7;i++){ vec2 u=(vec2(i,j)+.5)/vec2(7,5); float k=1.-.7*length(u-.5); s+=k*dot(textureLod(uAvg,u*uUa,0.).rgb,vec3(.2126,.7152,.0722)); w+=k; }
  vE=uEv*pow(.16/max(s/w,.002),uAuto); }`;
const FS_FINAL = GLSL_HEAD + `uniform sampler2D uT,uB; uniform vec2 uSz,uUt,uUb; uniform float uBloom,uSeed,uFade,uSat,uLat,uGam; uniform vec3 uFadeC; flat in float vE; out vec4 o;
// each colour saturates on its own, as film does: faint embers stay red, bright gas goes gold, then white
vec3 film(vec3 x){ x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14); return pow(clamp(x,0.,1.),vec3(1./2.2)); }   // curve fit of the ACES film look by K. Narkowicz
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 u=gl_FragCoord.xy/uSz, t=1./vec2(textureSize(uT,0)), v0=u*uUt, V=uUt-.5*t;
#define P(x,y) textureLod(uT,min(v0+t*vec2(x,y),V),0.).rgb
  vec3 c=P(0,0), a=P(1,0), b=P(-1,0), d=P(0,1), e=P(0,-1);
  vec3 lo=min(c,min(min(a,b),min(d,e))), hi=max(c,max(max(a,b),max(d,e))); c=clamp(c+(c-.25*(a+b+d+e))*.55,lo,hi);      // a little sharpening that never rings
  c=mix(c,textureLod(uB,min(u*uUb,uUb-.5/vec2(textureSize(uB,0))),0.).rgb,uBloom)*vec3(1.16,.875,.84);   // film balanced for a hotter light than the disk's
  vec2 v=u-.5; c*=vE*(1.-.55*dot(v,v)); { float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,uSat),0.)*pow(max(l,2e-3)/.3,uLat); c/=1.+.3*l; } /* a film with long latitude: the receding half of the disk is dim, not lost */ c=film(c); c=pow(c,vec3(uGam));
  c=mix(c,uFadeC,uFade); c+=(hash(gl_FragCoord.xy+uSeed)+hash(gl_FragCoord.yx-uSeed)-1.)*(1.4/255.+.010*(1.-c)*sqrt(c)); o=vec4(c,1.); }`;
