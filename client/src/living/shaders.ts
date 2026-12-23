import { Vector2 } from "three";

export const PLAIN_VERTEX = "varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }";

export const NOISE = `
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n(p); p=p*2.03+vec2(17.,9.); a*=.5; } return s; }`;

// A painted layer. `warp` bends parts of it in the wind. Past its edges the ground is mirrored.
export const layerFragment = (warp: string, colour: string, ground: boolean) => `
uniform sampler2D m; uniform float T,W,G; varying vec2 v; ${NOISE}
void main(){
  vec2 u=vec2((v.x-.5)*1.3+.5,(1.-v.y)*1.3); u.x=u.x<0.?-u.x:u.x>1.?2.-u.x:u.x; ${ground ? "u.y=u.y>1.?2.-u.y:u.y;" : "if(u.y>1.) discard;"}
  vec2 d=vec2(0.); ${warp}
  vec4 c=texture2D(m,vec2(u.x+d.x,1.-(u.y+d.y))); ${colour}
  if(c.a<.004) discard; gl_FragColor=c;
}`;

// sky: horizon, low, middle, top, shaded cloud, lit cloud. S tints the sun, or makes it a moon.
export const SKY = `uniform float T; uniform vec3 sky[6],S; varying vec2 v; ${NOISE}
void main(){
  vec2 p=vec2((v.x-.5)*260.,(v.y-.5)*120.); float y=clamp((p.y+4.)/48.,0.,1.);
  vec3 c=mix(sky[0],sky[1],smoothstep(0.,.16,y)); c=mix(c,sky[2],smoothstep(.12,.45,y)); c=mix(c,sky[3],smoothstep(.4,1.,y));
  vec2 s=vec2(-31.,9.); float d=length(p-s); c+=S*(vec3(1.,.62,.28)*exp(-d*.075)*.42+vec3(1.,.85,.6)*exp(-d*.3)*.55); c=mix(c,S*vec3(1.6,1.35,1.),smoothstep(3.4,2.7,d));
  vec2 q=vec2(p.x*.022+T*.006,p.y*.062); vec2 w=q+vec2(fb(q*1.7+T*.004),fb(q*1.7+9.))*.55; float k=fb(w*2.); float cover=smoothstep(.50,.78,k)*smoothstep(0.,.10,y)*(1.-smoothstep(.75,1.05,y)*.6);
  vec2 L=normalize(s-p)*vec2(.022,.062); float li=clamp((k-fb(w*2.+L*5.))*3.2+.45,0.,1.); vec3 cl=mix(sky[4],sky[5],li)+S*vec3(1.,.55,.25)*exp(-d*.07)*.3;
  gl_FragColor=vec4(mix(c,cl,cover*.85),1.);
}`;

export const HAZE = `uniform float T,a; uniform vec3 c; varying vec2 v; ${NOISE}
void main(){ float y=v.y*2.-1.; vec2 p=vec2(v.x*14.-T*.16,v.y*3.); float k=exp(-y*y*9.)*(.55+.75*(n(p)*.6+n(p*2.1+7.)*.35)); gl_FragColor=vec4(c,a*k); }`;

export const RAYS = `uniform float T; uniform vec3 S; varying vec2 v; ${NOISE}
void main(){ vec2 p=(v-vec2(.13,.86))*vec2(1.7,1.); float a=atan(p.y,p.x),d=length(p); float r=n(vec2(a*9.,T*.12))*.6+n(vec2(a*23.,T*.2+4.))*.4; float k=smoothstep(.38,.9,r)*exp(-d*1.5)*smoothstep(.02,.2,d); gl_FragColor=vec4(S*vec3(1.,.66,.34)*(k*.24+exp(-d*2.6)*.07),1.); }`;

// The lens: soft highlights, warm light and cool shadows, a darker edge, and the ripple when a machine leaves.
export const GRADE = {
  uniforms: { tDiffuse: { value: null }, F: { value: 0 }, A: { value: 0 }, S: { value: 0 }, C: { value: new Vector2(0.5, 0.5) } },
  vertexShader: "varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float F,A,S; uniform vec2 C; varying vec2 v;
  vec3 roll(vec3 c){ vec3 x=max(c-.72,0.); return min(c,vec3(.72))+.28*(1.-exp(-x/.28*.8)); }
  void main(){
    vec2 d=v-.5, e=v-C; float r=length(e*vec2(1.8,1.)); vec2 u=v-normalize(e+1e-5)*S*exp(-pow((r-A)*14.,2.))*.022; float ca=.0006+.003*S;
    vec3 c=roll(vec3(texture2D(tDiffuse,u+d*ca).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-d*ca).b));
    float l=dot(c,vec3(.21,.71,.08)); c=mix(vec3(l),c,1.10); c=mix(c*vec3(.93,.97,1.10),c*vec3(1.05,1.,.93),smoothstep(.02,.5,l));
    c*=1.-.8*pow(length(d*vec2(1.05,1.15)),2.6); c=clamp(c+vec3(1.,.86,.62)*F,0.,1.);
    gl_FragColor=vec4(mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)),1.);
  }`,
};
