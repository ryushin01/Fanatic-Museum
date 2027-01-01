/*
 * 블랙홀을 그리는 GLSL. 레퍼런스("Event Horizon")의 셰이더를 옮겼습니다.
 * 레퍼런스는 페이지 그림 p를 받아 한 번에 그리지만, 그 식은 p에 대해 채널별 1차식(p × 기울기 + 절편)이라
 * 여기서는 기울기(곱하기 층)와 절편(더하기 층)만 그리고, p는 브라우저가 그린 실제 화면을 씁니다.
 */

export const VERTEX = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

/** 빛의 길 표 읽기, 원반, 광자 고리(레퍼런스의 COMMON 그대로) */
const COMMON = `#version 300 es
precision highp float;
uniform sampler2D uTab;uniform float uT,uFl;uniform vec3 uPaper;
const float PI=3.14159265,BC=5.19615,BMU=40.,D=50.,PHIM=9.62478,RIN=6.,ROUT=24.,THE=14.1421,EXT=30.;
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
`;

/** 블랙홀이 내는 빛을 작게 그립니다. 이 그림의 밉 사슬이 번짐이 됩니다(레퍼런스의 FS_EM). */
export const EMISSION = `${COMMON}out vec4 o;
void main(){vec2 d=(gl_FragCoord.xy/256.-.5)*2.*EXT;d.y=-d.y;float b=length(d);vec4 g=glow(b,d/max(b,1e-4));o=vec4(g.rgb*.5,1.);}`;

/**
 * 한 층을 그립니다. uPass 0은 곱하기 층(화면에 곱할 기울기), 1은 더하기 층(더할 절편)입니다.
 * 레퍼런스의 차례(바탕색으로 덮기 → 그림자 → 따뜻한 빛 → 번짐 → 원반)를 p에 대한 1차식으로 묶은 것입니다.
 */
export const LAYER = `${COMMON}uniform sampler2D uEm;uniform vec2 uRes;uniform float uS;uniform int uPass;out vec4 o;
void main(){
 vec2 f=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);vec2 d=f-uRes*.5;float bp=length(d);float b=bp/uS;vec2 e2=d/max(bp,1e-4);
 float w=smoothstep(.88*THE,1.0*THE,b);
 float px=.8/uS;
 float sh=smoothstep(BC-px,BC+px,b);
 vec2 eu=d/uS/(2.*EXT)+.5;
 vec3 bl=vec3(0.);if(b<EXT){bl=textureLod(uEm,eu,1.5).rgb*.5+textureLod(uEm,eu,3.).rgb*.75+textureLod(uEm,eu,4.5).rgb*.9+textureLod(uEm,eu,6.).rgb*.7;bl*=smoothstep(EXT,EXT*.7,b)*1.15*smoothstep(BC*.96,BC*1.5,b);}
 vec3 warm=vec3(1.)-clamp(bl*.8,0.,1.)*vec3(.0,.16,.40);
 vec4 gw=glow(b,e2);
 vec3 k=sh*warm*(1.-.25*bl)*(1.-gw.a);
 o=uPass==0?vec4(w*k,1.):vec4(uPaper*(1.-w)*k+.25*bl*(1.-gw.a)+gw.rgb,1.);}`;
