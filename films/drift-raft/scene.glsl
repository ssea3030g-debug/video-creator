precision highp float;
uniform vec2 R; uniform float T;
const vec3 LAMP = vec3(1.05, .95, .35);      // 뗏목 위 등불 (뗏목 좌표)
const vec3 LH = vec3(-34., 7.4, -90.);       // 등대 불
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
float waves(vec2 p, int n){ float h=0., a=.16, f=.55; vec2 d=vec2(.8,.6);
  for(int i=0;i<9;i++){ if(i>=n) break; float ph=dot(p,d)*f+T*sqrt(f)*1.9;
    h+=a*(1.-abs(sin(ph*.5+vn(p*f*.3)*1.6)))*2.-a; d=mat2(.36,.93,-.93,.36)*d; a*=.62; f*=1.72; }
  return h; }
float bob(){ return -.095+.035*sin(T*1.3); }
vec3 toRaft(vec3 p){ p.y-=bob(); float a=.018*sin(T*1.1); p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;
  float b=.42; p.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*p.xz; return p; }
float box(vec3 p, vec3 b, float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float cap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))-r; }
float leaf(vec3 p, vec3 c, float a){ p-=c; p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz; p.x-=.09; p.y-=p.x*.45-p.x*p.x*1.8;
  vec3 r=vec3(.1,.012,.052); return (length(p/r)-1.)*.012; }
vec2 U(vec2 a, vec2 b){ return a.x<b.x?a:b; }
vec2 map(vec3 p){   // p: 뗏목 좌표. y=재질
  vec2 d=vec2(1e3,0);
  for(int i=0;i<9;i++){ float k=float(i)-4.; float j=h21(vec2(k,7.));
    vec3 q=p-vec3(k*.325, .02+.02*j, (j-.5)*.16);
    d=U(d,vec2(box(q,vec3(.15,.075,1.45-.07*h21(vec2(k,3.))),.055)+.004*vn(vec2(q.x*40.,q.z*3.+k)),1.)); }
  for(int i=0;i<2;i++){ float z=i==0?-.95:.95; d=U(d,vec2(box(p-vec3(0,.135,z),vec3(1.5,.04,.075),.03),1.));
    for(int k=0;k<5;k++){ float x=-1.3+.65*float(k); vec3 q=p-vec3(x,.11,z);
      d=U(d,vec2(length(vec2(length(q.yz*vec2(1.,.9))-.085, abs(q.x)-.022))-.016,4.)); } }
  vec3 c=p-vec3(-.55,.29,-.1);                  // 흙 상자와 감자 싹
  float box1=max(box(c,vec3(.42,.14,.34),.02), -box(c-vec3(0,.1,0),vec3(.37,.12,.29),.01));
  d=U(d,vec2(box1,1.));
  d=U(d,vec2(box(c-vec3(0,.02,0),vec3(.37,.06,.29),.01)+.035*(.5-fbm(p.xz*16.)),2.));
  vec3 s=vec3(-.55,.37,-.1);
  d=U(d,vec2(cap(p,s,s+vec3(.01,.16,0),.012),3.));
  for(int i=0;i<5;i++){ float a=float(i)*1.3; d=U(d,vec2(leaf(p,s+vec3(0,.08+.022*float(i),0),a),3.)); }
  d=U(d,vec2(cap(p,vec3(1.22,.05,.35),vec3(1.22,1.2,.35),.035),1.));   // 등불 기둥
  d=U(d,vec2(cap(p,vec3(1.22,1.18,.35),vec3(1.05,1.18,.35),.018),5.));
  vec3 l=p-LAMP;
  d=U(d,vec2(box(l,vec3(.065,.095,.065),.04),6.));
  d=U(d,vec2(box(l-vec3(0,.11,0),vec3(.09,.02,.09),.01),5.));
  d=U(d,vec2(box(l+vec3(0,.11,0),vec3(.08,.018,.08),.01),5.));
  return d;
}
vec2 march(vec3 ro, vec3 rd, float tmax){
  float b=dot(ro,rd), c=dot(ro,ro)-6.5, h=b*b-c; if(h<0.) return vec2(-1);
  h=sqrt(h); float t=max(0.,-b-h), e=min(tmax,-b+h);
  for(int i=0;i<110;i++){ if(t>e) break; vec2 d=map(ro+rd*t); if(d.x<.0015) return vec2(t,d.y); t+=d.x*.8; }
  return vec2(-1); }
float shadow(vec3 p, vec3 l){ vec3 v=l-p; float L=length(v); v/=L; float s=1., t=.03;
  for(int i=0;i<40;i++){ if(t>L-.16) break; float d=map(p+v*t).x; s=min(s,9.*d/t); t+=clamp(d,.02,.2); if(s<0.) break; }
  return clamp(s,0.,1.); }
vec3 sky(vec3 rd){
  float y=max(rd.y,0.);
  vec3 c=mix(vec3(.028,.07,.13), vec3(.004,.008,.028), pow(y,.42));
  vec2 sp=rd.xy/(-rd.z+.4)*170.; vec2 i=floor(sp); float s=h21(i);
  c+=vec3(.8,.85,1.)*step(.985,s)*smoothstep(.45,0.,length(fract(sp)-.5))*(.4+.6*sin(T*2.+s*90.))*(s-.985)*70.*smoothstep(0.,.08,y);
  vec3 g=normalize(vec3(.42,.27,-1.)); float a=length(rd-g), r=.21;   // 해를 가린 가스 행성
  if(a<r){ vec3 q=(rd-g)/r; float z=sqrt(max(0.,1.-dot(q,q)));
    c=vec3(.012,.012,.022)*(.7+.9*fbm(vec2(q.x*1.5+fbm(q.xy*3.)*.6, q.y*11.)))*(.5+z); }
  vec2 sd=normalize((rd-g).xy+1e-5); float side=pow(max(0.,dot(sd,normalize(vec2(-.75,.66)))),2.);
  float ring=exp(-abs(a-r)*190.)*(.25+2.2*side)+step(r,a)*exp(-(a-r)*17.)*(.08+.45*side);
  c+=vec3(1.,.62,.25)*ring;
  c+=vec3(.05,.09,.14)*fbm(rd.xz/(y+.09)*.8+vec2(T*.02,0))*smoothstep(.0,.05,y)*exp(-y*7.);
  return c; }
float island(vec3 ro, vec3 rd){   // 등대와 바위 실루엣: 거리 반환
  float t=(LH.z-ro.z)/rd.z; if(t<0.) return -1.; vec3 p=ro+rd*t; float x=p.x-LH.x, y=p.y;
  float rock=y-(3.4*exp(-x*x/30.)+1.6*exp(-(x-6.)*(x-6.)/10.)+(fbm(vec2(x*.7,3.))-.5)*1.6-.5);
  float tw=max(abs(x)-mix(.95,.55,clamp((y-2.)/5.,0.,1.)), max(2.-y,y-6.9));
  float top=min(max(abs(x)-.95,abs(y-7.)-.14), max(abs(x)-.55+max(0.,y-7.8)*1.2,abs(y-7.7)-.6));
  return min(min(rock,tw),top)<0.?t:-1.; }
float beamGlow(vec3 ro, vec3 rd, vec3 dir){   // 시선과 등대 빛줄기의 최근접
  vec3 w=ro-LH; float b=dot(rd,dir), d=dot(rd,w), e=dot(dir,w), den=1.-b*b+1e-4;
  float s=clamp((e-b*d)/den,0.,75.), t=max(0.,dot(LH+dir*s-ro,rd));
  float dist=length(ro+rd*t-LH-dir*s), wid=.35+s*.055;
  return exp(-dist*dist/(wid*wid))*exp(-s*.045); }
float plankton(vec2 p){
  float m=smoothstep(.46,.78,fbm(p*.33+vec2(T*.05,-T*.03)));
  vec2 q=p+vec2(fbm(p*.9+T*.12),fbm(p*.9-T*.1))*1.6;
  float f=pow(1.-abs(fbm(q*1.1)*2.-1.),9.);
  vec2 i=floor(p*16.); float sp=step(.965,h21(i))*smoothstep(.45,.05,length(fract(p*16.)-.5))*(.5+.5*sin(T*3.+h21(i+3.)*40.));
  return m*(f*.9+sp*3.+.05); }
vec3 shadeRaft(vec3 p, vec3 rd, float id){
  vec2 e=vec2(.002,0);
  vec3 n=normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x, map(p+e.yxy).x-map(p-e.yxy).x, map(p+e.yyx).x-map(p-e.yyx).x));
  float g=fbm(vec2(p.x*38., p.z*2.2)+fbm(p.xz*3.)*2.);
  vec3 al=mix(vec3(.11,.062,.033),vec3(.36,.23,.12),g)*(.7+.6*h21(vec2(floor(p.x/.325+.5),1.)));
  al*=.65+.35*smoothstep(.2,.55,fbm(p.xz*7.));
  float wet=smoothstep(.62,.45,fbm(p.xz*1.7+9.));
  if(id==2.) al=vec3(.055,.033,.022)*(.5+fbm(p.xz*30.));
  if(id==3.) al=vec3(.09,.27,.055)*(.8+.4*vn(p.xz*60.));
  if(id==4.) al=vec3(.3,.22,.11)*(.6+.5*sin((p.x+p.y+p.z)*260.));
  if(id==5.) al=vec3(.05,.045,.04);
  if(id==6.){ float fl=.92+.08*sin(T*11.)*sin(T*7.3); return vec3(3.4,1.7,.55)*fl*(.65+.35*pow(abs(n.z),2.)); }
  vec3 lv=LAMP-p; float L=length(lv); lv/=L;
  float sh=shadow(p+n*.004, LAMP), ao=clamp(map(p+n*.08).x/.08,0.,1.)*.7+.3;
  float fl=.93+.07*sin(T*11.)*sin(T*7.3);
  vec3 c=al*vec3(1.,.56,.22)*max(dot(n,lv),0.)*sh*3.6*fl/(.55+L*L);
  c+=al*vec3(.07,.11,.2)*(.5+.5*n.y)*ao;
  c+=al*vec3(.0,.55,.75)*(.5-.5*n.y)*.6*ao;                       // 바다빛 아래 반사광
  c+=al*vec3(1.,.6,.25)*max(dot(n,normalize(vec3(.45,.35,-1.))),0.)*.35*ao;
  vec3 hv=normalize(lv-rd);
  c+=vec3(1.,.6,.3)*pow(max(dot(n,hv),0.),mix(16.,120.,wet))*(.06+.5*wet)*sh/(.6+L*L)*(id==3.?.3:1.);
  c+=vec3(1.,.55,.2)*pow(1.-max(dot(n,-rd),0.),4.)*.05*ao;
  return c; }
void main(){
  vec2 uv=(gl_FragCoord.xy*2.-R)/R.y;
  float k=T/5.; k=k*k*(3.-2.*k);
  vec3 ro=vec3(.35-.5*k, 1.85-.22*k+.02*sin(T*1.7), 5.1-.8*k), ta=vec3(0.,.62,0.);
  vec3 f=normalize(ta-ro), r=normalize(cross(f,vec3(0,1,0))), u=cross(r,f);
  vec3 rd=normalize(f*2.05+r*uv.x+u*uv.y);
  vec3 col=sky(rd); float far=1e4;
  // 바다
  if(rd.y<-.002){
    float t=(.45-ro.y)/rd.y, pt=t, ph=1.; t=max(t,0.);
    for(int i=0;i<90;i++){ vec3 p=ro+rd*t; float h=p.y-waves(p.xz,5); if(h<.002*t){ break; } pt=t; ph=h; t+=max(h*.7,.008*t); if(t>160.) break; }
    for(int i=0;i<5;i++){ float m=.5*(t+pt); vec3 p=ro+rd*m; if(p.y-waves(p.xz,5)<0.) t=m; else pt=m; }
    far=t; vec3 p=ro+rd*t;
    float e=.012+.002*t; int oct=t<20.?9:6;
    float h0=waves(p.xz,oct);
    vec3 n=normalize(vec3(h0-waves(p.xz+vec2(e,0),oct), e, h0-waves(p.xz+vec2(0,e),oct)));
    n=normalize(mix(n,vec3(0,1,0),smoothstep(15.,110.,t)));
    vec3 rf=reflect(rd,n); rf.y=abs(rf.y);
    float fr=.02+.98*pow(1.-max(dot(n,-rd),0.),5.);
    vec3 refl=sky(rf); refl=min(refl,vec3(.22,.24,.28));
    vec3 ro2=toRaft(p+vec3(0,.02,0)), rd2=normalize(toRaft(p+rf)-toRaft(p));
    vec2 rh=march(ro2,rd2,6.); if(rh.x>0.) refl=shadeRaft(ro2+rd2*rh.x,rd2,rh.y)*.9;
    vec3 water=vec3(.002,.016,.028)+vec3(0.,.05,.075)*max(h0+.1,0.);
    col=mix(water,refl,fr);
    vec3 rp=toRaft(p);
    float edge=box(vec3(rp.x,0.,rp.z),vec3(1.48,.01,1.45),.1);
    float pk=plankton(p.xz)*exp(-t*.025);
    float halo=exp(-max(edge,0.)*4.5)*(.35+.9*fbm(p.xz*6.+vec2(T*.7,-T*.4))*fbm(p.xz*2.3-T*.3));
    col+=vec3(.0,.55,.8)*pk*.75 + vec3(.05,.75,.95)*halo*.55;
    // 등불과 등대의 물 위 반짝임
    vec3 lw=LAMP; float b=-.42; lw.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*lw.xz; lw.y+=bob();
    vec3 lv=lw-p; float L=length(lv); lv/=L;
    col+=vec3(1.,.55,.18)*pow(max(dot(rf,lv),0.),90.)*2.2/(1.+L*.25) + vec3(.09,.04,.012)/(1.+L*L*1.6);
    col+=vec3(1.,.82,.5)*pow(max(dot(rf,normalize(LH-p)),0.),260.)*1.6;
    col+=vec3(1.,.62,.25)*pow(max(dot(rf,normalize(vec3(.42,.27,-1.))),0.),30.)*.035;
    col=mix(col, vec3(.028,.07,.13), 1.-exp(-t*t*.00011));
  }
  float it=island(ro,rd);
  if(it>0. && it<far){ col=vec3(.006,.012,.022)+vec3(.02,.035,.06)*.3; far=it; }
  // 뗏목
  vec3 lro=toRaft(ro), lrd=normalize(toRaft(ro+rd)-toRaft(ro));
  vec2 hit=march(lro,lrd,far);
  if(hit.x>0.){ col=shadeRaft(lro+lrd*hit.x,lrd,hit.y); far=hit.x; }
  // 빛 번짐
  float s=max(0.,dot(lrd,LAMP-lro)); float dl=length(lro+lrd*min(s,far+.15)-LAMP);
  col+=vec3(1.,.5,.15)*(.012/(dl*dl+.03));
  float ang=-.9+T*.42; vec3 bd=normalize(vec3(sin(ang),-.015,cos(ang)));
  float toCam=pow(max(0.,dot(bd,normalize(ro-LH))),40.);
  vec3 v=normalize(LH-ro); float a=length(rd-v);
  if(far>80.){ col+=vec3(1.,.86,.55)*(exp(-a*a*40000.)*3.+exp(-a*46.)*(.35+1.4*toCam)); }
  col+=vec3(.75,.82,.9)*beamGlow(ro,rd,bd)*.16 + vec3(.75,.82,.9)*beamGlow(ro,rd,-bd)*.1;
  col=1.-exp(-col*1.35); col=pow(col,vec3(.4545));
  vec2 q=gl_FragCoord.xy/R; col*=.55+.45*pow(16.*q.x*q.y*(1.-q.x)*(1.-q.y),.18);
  col+=(h21(gl_FragCoord.xy+T*61.)-.5)*.022;
  gl_FragColor=vec4(col,1);
}
