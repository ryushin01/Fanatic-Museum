/*
 * 블랙홀의 셰이더. 레퍼런스("Event Horizon")의 GLSL을 글자 그대로 옮겼습니다.
 * 다른 곳은 삼킨 조각의 꼭짓점 셰이더(VS_T) 세 줄뿐입니다: 화면이 길게 스크롤되므로 조각의 집을 문서 좌표로 적고
 * 지금 스크롤(uScroll)만큼 빼서 씁니다.
 */
export const VS = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

/** 블랙홀이 꺼져 있을 때: 페이지를 그대로 옮겨 그립니다. */
export const FS_BLIT = `#version 300 es
precision highp float;uniform sampler2D uPage;uniform vec2 uRes;out vec4 o;void main(){o=vec4(texture(uPage,vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes).rgb,1.);}`;

/** 빛의 길, 원반, 광자 고리(함께 쓰는 부분) */
const COMMON = `#version 300 es
precision highp float;
uniform sampler2D uTab;uniform float uT,uFl;uniform vec3 uPaper;
const float PI=3.14159265,BC=5.19615,BMU=40.,BMA=96.,D=50.,PHIM=9.62478,RIN=6.,ROUT=24.,THE=14.1421,EXT=30.;
const float cT=0.9744,sT=0.2250,ROLL=-0.24;
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p,float px){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float x0=mod(i.x,px),x1=mod(i.x+1.,px);
 return mix(mix(hash(vec2(x0,i.y)),hash(vec2(x1,i.y)),f.x),mix(hash(vec2(x0,i.y+1.)),hash(vec2(x1,i.y+1.)),f.x),f.y);}
float lane(float a,float lr,float o){return vn(vec2(a*9.+o,lr),9.)*.5+vn(vec2(a*23.+o,lr*2.2+7.),23.)*.3+vn(vec2(a*61.+o,lr*4.6+3.),61.)*.2;}
float streak(float th,float r,float t){float w=7.5*pow(r,-1.5)/(2.*PI);float a=th/(2.*PI)-t*.011;
 float P=9.,t1=mod(t,P),t2=mod(t+.5*P,P);float k1=1.-abs(2.*t1/P-1.);float lr=log(r)*11.;
 return lane(a-w*(t1-.5*P),lr,0.)*k1+lane(a-w*(t2-.5*P),lr+11.,4.)*(1.-k1);}
vec3 fire(float h){vec3 c=mix(vec3(.88,.20,.03),vec3(.98,.34,.04),smoothstep(0.,.35,h));c=mix(c,vec3(1.,.60,.16),smoothstep(.3,.8,h));c=mix(c,vec3(1.,.90,.66),smoothstep(.7,1.4,h));return mix(c,vec3(1.,.985,.95),smoothstep(1.3,2.6,h));}
vec4 disk(float u,float phi,vec2 e){
 float r=1./max(u,1e-4);
 float m=step(1e-4,u)*smoothstep(RIN*.985,RIN*1.04,r)*(1.-smoothstep(ROUT*.45,ROUT,r));
 if(m<=0.)return vec4(0.);
 vec3 P3=r*vec3(sin(phi)*e,cos(phi));
 float th=atan(P3.y*sT-P3.z*cT,P3.x);
 float bo=inversesqrt(max(r-2.,1.));
 float g=sqrt(1.-3./r)/(1.+bo*cT*P3.x/r);
 float prof=pow(RIN/r,1.9)*(1.-.55*sqrt(RIN/r))*4.4;
 float n=streak(th,r,uT);n=smoothstep(.18,.86,n);
 float I=m*prof*pow(g,2.5)*(.30+1.4*n*n)*(1.+1.5*uFl);
 float al=1.-exp(-5.5*I);
 return vec4(fire(I*1.25)*al,al);}
vec4 glow(float b,vec2 e2){
 if(b>=BMU)return vec4(0.);
 float cr=cos(ROLL),sr=sin(ROLL);vec2 e=vec2(e2.x,-e2.y);e=vec2(cr*e.x-sr*e.y,sr*e.x+cr*e.y);
 float ph=atan(sT,-e.y*cT);
 float ring=exp(-pow((b-BC-.14)/.11,2.))*(.6+.4*(-e.x))*(1.+uFl);
 vec4 acc=vec4(fire(1.1+ring)*ring,ring*.9);
 for(int k=2;k>=0;k--){float phi=ph+float(k)*PI;float u=textureLod(uTab,vec2(b/BMU,phi/PHIM),0.).r;vec4 dk=disk(u,phi,e);acc=acc*(1.-dk.a)+dk;}
 return acc;}
float night(float b){return 1.-smoothstep(.84*THE,1.07*THE,b);}
vec3 theme(vec3 c,float n){vec3 t=clamp(c/uPaper,0.,1.);vec3 bg=mix(uPaper,vec3(.012,.013,.02),n);vec3 ink=vec3(0.);return mix(ink,bg,t);}`;

/** 굽은 페이지 + 그림자 + 번짐 + 원반 */
export const FS_LENS = `${COMMON}
uniform sampler2D uPage,uAl,uEm;uniform vec2 uRes,uHole;uniform float uS;out vec4 o;
void main(){
 vec2 f=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);vec2 d=f-uHole;float bp=length(d);float b=bp/uS;vec2 e2=d/max(bp,1e-4);
 float t=pow(clamp((b-BC)/(BMA-BC),0.,1.),1./3.);
 float ax=t*1024.-.5;float ai=clamp(floor(ax),0.,1022.);float af=clamp(ax-ai,0.,1.);
 float a=mix(texelFetch(uAl,ivec2(int(ai),0),0).r,texelFetch(uAl,ivec2(int(ai)+1,0),0).r,af)*(1.-smoothstep(1.5*THE,3.0*THE,b));
 float ac=min(a,1.3);
 float beta=b/cos(ac)-D*tan(ac);
 vec2 uv=(uHole+e2*beta*uS)/uRes;
 vec3 col=texture(uPage,uv,1.6*exp(-pow((b-THE)/(.3*THE),2.))).rgb;
 vec2 ob=smoothstep(vec2(-1.5)/uRes,vec2(0.),uv)*(1.-smoothstep(vec2(1.),vec2(1.)+vec2(1.5)/uRes,uv));
 float n=0.;
 col=mix(uPaper,col,ob.x*ob.y*smoothstep(.88*THE,1.0*THE,b));
 float px=.8/uS;
 col*=smoothstep(BC-px,BC+px,b);
 vec2 eu=d/uS/(2.*EXT)+.5;
 vec3 bl=vec3(0.);if(b<EXT){bl=textureLod(uEm,eu,1.5).rgb*.5+textureLod(uEm,eu,3.).rgb*.75+textureLod(uEm,eu,4.5).rgb*.9+textureLod(uEm,eu,6.).rgb*.7;bl*=smoothstep(EXT,EXT*.7,b)*1.15*smoothstep(BC*.96,BC*1.5,b);}
 col*=vec3(1.)-clamp(bl*.8,0.,1.)*vec3(.0,.16,.40);
 col+=bl*(1.-col)*(.25+.75*n);
 vec4 gw=glow(b,e2);
 col=col*(1.-gw.a)+gw.rgb;
 o=vec4(col,1.);}`;

/** 블랙홀이 내는 빛만 작게(256칸). 밉맵이 번짐이 됩니다. */
export const FS_EMISSION = `${COMMON}
out vec4 o;
void main(){vec2 d=(gl_FragCoord.xy/256.-.5)*2.*EXT;d.y=-d.y;float b=length(d);vec4 g=glow(b,d/max(b,1e-4));o=vec4(g.rgb*.5,1.);}`;

/** 삼킨 조각: 글자마다 떠낸 그림을 촘촘한 그물에 붙여 소용돌이로 떨어뜨립니다. */
export const VS_STRAND = `#version 300 es
precision highp float;
in vec4 a0;in vec2 a1;
uniform vec2 uRes,uHole,uTex;uniform float uS,uT,uRet,uDpr,uScroll;out vec2 vUV;out float vHeat,vA,vS,vTau;
const float THE=14.1421;
void main(){
 vec2 home=a0.xy-vec2(0.,uScroll);float thE=THE*uS;
 float tau=clamp((uT-a0.z)/a0.w,0.,1.);
 if(uRet>=0.)tau=min(tau,1.-clamp((uT-uRet-a1.x*.5)/(a0.w*.9),0.,1.));
 vec2 q=home-uHole;float beta=max(length(q),1e-3);vec2 dir=q/beta;
 float b0=.5*(beta+sqrt(beta*beta+4.*thE*thE));
 float r0=mix(beta,b0,1.-smoothstep(1.5*thE,3.0*thE,b0));
 float rEnd=uS*5.6;r0=max(r0,rEnd*1.02);
 float r=mix(r0,rEnd,pow(tau,2.3));
 float dth=min(1.0*(pow(r0/r,1.5)-1.),mix(9.,2.6,smoothstep(2.*thE,6.*thE,r0)));
 float ang=atan(dir.y,dir.x)-dth;
 vec2 P=(uHole+vec2(cos(ang),sin(ang))*r)*uDpr;
 gl_Position=vec4(P.x/uRes.x*2.-1.,1.-P.y/uRes.y*2.,0.,1.);
 vUV=a0.xy*uDpr/uTex;vS=a1.y;vTau=tau;
 vHeat=smoothstep(thE*2.1,thE*.7,r)*smoothstep(0.,.1,tau);
 vA=(1.-smoothstep(.9,1.,tau))*smoothstep(rEnd*1.0,rEnd*1.35,r);}`;

export const FS_STRAND = `#version 300 es
precision highp float;
uniform sampler2D uSnap;uniform vec3 uPaper;uniform vec2 uRes,uHoleD,uTex;uniform float uSD,uDpr;in vec2 vUV;in float vHeat,vA,vS,vTau;out vec4 o;
const float THE=14.1421,BC=5.19615;
float hash(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
void main(){vec3 c=texture(uSnap,vUV).rgb;float ink=smoothstep(.04,.26,distance(c,uPaper));
 vec2 f=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);float b=length(f-uHoleD)/uSD;float n=1.-smoothstep(.84*THE,1.07*THE,b);
 vec2 sp=vUV*uTex;mat2 M=mat2(dFdx(sp),dFdy(sp));float J=abs(determinant(M));float fr=dot(M[0],M[0])+dot(M[1],M[1]);
 float smin=sqrt(max(.5*(fr-sqrt(max(fr*fr-4.*J*J,0.))),1e-8));
 float dens=mix(pow(clamp(smin*1.5-.08,0.,1.),.9),1.,1.-smoothstep(.02,.34,vTau));
 float strand=mix(dens,1.,.1)*(1.-smoothstep(.7,1.4,fwidth(vS)));
 float heat=max(vHeat*smoothstep(.2,.65,vTau),(1.-dens)*.9);
 vec3 hot=mix(vec3(.62,.07,.0),vec3(1.,.50,.10),smoothstep(.2,.7,heat));hot=mix(hot,vec3(1.,.93,.78),smoothstep(.75,1.,heat));
 vec3 col=mix(c,hot,smoothstep(0.,.45,heat));
 float a=ink*vA*strand*smoothstep(BC*1.02,BC*1.3,b);o=vec4(col*a,a);}`;
