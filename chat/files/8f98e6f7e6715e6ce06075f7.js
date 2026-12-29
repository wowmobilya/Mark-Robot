(function(h){"use strict";const m=h.WFCameraLooks.HEAD,d="const vec3 L=vec3(.299,.587,.114);\n";const f=m+"uniform sampler2D uSrc;uniform vec2 uStep;void main(){vec4 c=texture(uSrc,v)*.227027;c+=(texture(uSrc,v+uStep*1.384615)+texture(uSrc,v-uStep*1.384615))*.316216;c+=(texture(uSrc,v+uStep*3.230769)+texture(uSrc,v-uStep*3.230769))*.07027;o=c;}";const g="uniform sampler2D uSrc,uMask,uWide;uniform mat3 uTex;uniform vec2 uCell;uniform float uFlip,uReach;\nvec2 place(){vec2 q=vec2(v.x,mix(v.y,1.-v.y,uFlip));return (uTex*vec3(q,1.)).xy;}\n";const S=`vec2 near(vec2 t,vec3 c,float k){vec2 s=vec2(0.);float w=0.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 u=t+vec2(float(i),float(j))*uCell;vec3 d=texture(uSrc,u).rgb-c;float z=exp(-dot(d,d)*k-float(i*i+j*j)*.16);s+=texture(uMask,u).rg*z;w+=z;}return s/w;}
`;const b=m+d+g+S+`uniform vec3 uGround;uniform float uOn,uShade;
void main(){vec2 t=place();vec3 c=texture(uSrc,t).rgb;vec2 wide=texture(uWide,t).rg;float a=0.;vec3 f=c;
  if(wide.r>.004){vec2 m=near(t,c,60.);a=smoothstep(.24,.66,m.r);
    if(a<.995){vec2 e=uCell*2.2,g=vec2(texture(uWide,t+vec2(e.x,0.)).r-texture(uWide,t-vec2(e.x,0.)).r,texture(uWide,t+vec2(0.,e.y)).r-texture(uWide,t-vec2(0.,e.y)).r);float l=length(g);if(l>.004){vec3 in1=texture(uSrc,t+g/l*uCell*3.4).rgb;f=mix(in1,c,smoothstep(.35,1.,a));}}}
  if(any(lessThan(t,vec2(0.)))||any(greaterThan(t,vec2(1.))))a=0.;
  vec2 q=vec2(v.x,1.-v.y);vec3 back=uGround*(1.-uShade*(.35*smoothstep(.2,1.05,length((q-vec2(.5,.42))*vec2(1.,.95)))+.5*texture(uWide,t+vec2(-.012,-.02)).r));
  o=vec4(mix(c,mix(back,f,a),uOn),1.);}`;const T=m+d+g+S+`uniform float uTurn;
void main(){
  vec2 t=place();vec3 c=texture(uSrc,t).rgb;vec2 m=texture(uMask,t).rg,wide=texture(uWide,t).rg;
  if(any(lessThan(t,vec2(0.)))||any(greaterThan(t,vec2(1.)))||wide.r<.002){o=vec4(c,0.);return;}
  if(wide.r>.992&&m.r>.97){o=vec4(c,1.);return;}
  vec2 p=near(t,c,110.);float hair=smoothstep(.1,.42,max(wide.g*1.5,m.g)),soft=smoothstep(.2,.6,p.r);
  // sure hair or cloth on one side, sure wall on the other, in twelve directions
  vec3 F[12],B[12];int nf=0,nb=0;vec2 one=vec2(uReach,uReach*float(textureSize(uSrc,0).x)/float(textureSize(uSrc,0).y));
  for(int i=0;i<12;i++){float g=float(i)*.5236+uTurn;vec2 d=vec2(cos(g),sin(g))*one;bool hasF=false,hasB=false;
    for(int r=1;r<=6;r++){vec2 u=t+d*float(r)/6.;if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))))break;float k=texture(uMask,u).r,z=texture(uWide,u).r;
      if(!hasF&&k>.93&&z>.8){F[nf++]=textureLod(uSrc,u,1.).rgb;hasF=true;}if(!hasB&&k<.03&&z<.12){B[nb++]=textureLod(uSrc,u,1.5).rgb;hasB=true;}}}
  float a=soft;vec3 f=c;
  if(nf>0&&nb>0){
    float w=0.,sa=0.,gap=0.;vec3 sf=vec3(0.),sb=vec3(0.);
    for(int i=0;i<nf;i++)for(int j=0;j<nb;j++){vec3 d=F[i]-B[j];float n=dot(d,d);if(n<.0009)continue;float x=clamp(dot(c-B[j],d)/n,0.,1.);vec3 e=c-mix(B[j],F[i],x);
      float z=exp(-dot(e,e)*420.-(x-soft)*(x-soft)*mix(2.6,.5,hair))*sqrt(n);w+=z;sa+=x*z;sf+=F[i]*z;sb+=B[j]*z;gap+=sqrt(n)*z;}
    if(w>1e-4){float x=sa/w;sf/=w;sb/=w;gap/=w;float sure=smoothstep(.07,.24,gap);
      x=smoothstep(.06,.94,x); // the grain of the wall is not a hair
      a=mix(soft,x,sure*hair);
      vec3 own=clamp((c-(1.-a)*sb)/max(a,.2),0.,1.);f=mix(sf,own,smoothstep(.25,.85,a)*mix(1.,.65,1.-sure));f=mix(c,f,smoothstep(1.,.93,a));}
  }
  a=max(a,smoothstep(.62,.93,p.r));                      // what the helper knows is never cut
  a*=smoothstep(.015,.13,wide.r);
  o=vec4(f,a);}`;const p=m+d+`uniform sampler2D uSrc,uCut,uSoft;uniform mat3 uTex;uniform vec3 uGround;uniform float uKind,uShade;
void main(){vec2 q=vec2(v.x,1.-v.y);vec4 k=texture(uCut,vec2(v.x,v.y));vec2 t=(uTex*vec3(q,1.)).xy;
  vec3 back;
  if(uKind<.5){back=uGround*(1.-uShade*(.35*smoothstep(.2,1.05,length((q-vec2(.5,.42))*vec2(1.,.95)))+.55*texture(uSoft,v+vec2(-.012,.02)).a));}
  else{vec3 b=texture(uSrc,clamp(t,0.,1.)).rgb;if(uKind>1.5){o=vec4(b,1.);return;}vec4 s=texture(uSoft,v);b=mix(textureLod(uSrc,clamp(t,0.,1.),5.).rgb,vec3(.97),.62);back=b;k.rgb=texture(uSrc,clamp(t,0.,1.)).rgb;k.a=smoothstep(0.,.5,max(k.a,s.a*1.3));}
  o=vec4(mix(back,k.rgb,k.a),1.);}`;function A(t){const e=t.gl,s={white:[1,1,1],cream:[.976,.945,.894],grey:[.878,.886,.894]};let v=null,n=null,w=[0,0];const E=(u,r)=>e.uniformMatrix3fv(u.at("uTex"),true,r);function B(u,r,a,o=false){v||=t.texture();e.bindTexture(e.TEXTURE_2D,v);e.pixelStorei(e.UNPACK_ALIGNMENT,4);e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,u);if(!o){e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR);e.generateMipmap(e.TEXTURE_2D)}w=[r,a]}function k({data:u,w:r,h:a},o=1){n||={tex:t.texture()};e.bindTexture(e.TEXTURE_2D,n.tex);e.pixelStorei(e.UNPACK_ALIGNMENT,1);e.texImage2D(e.TEXTURE_2D,0,e.RG8,r,a,0,e.RG,e.UNSIGNED_BYTE,u);Object.assign(n,{w:r,h:a});const c=t.target("wideA",r/2,a/2),i=t.target("wideB",r/2,a/2);let x=n.tex;for(const l of[1,1.8,2.6]){t.pass(f,x,i,{uStep:[l*o/c.w,0]});t.pass(f,i.tex,c,{uStep:[0,l*o/c.h]});x=c.tex}n.wide=c.tex}const R=(u,r,a)=>{E(u,r);e.uniform1f(u.at("uFlip"),a);e.uniform2f(u.at("uCell"),1/n.w,1/n.h);e.uniform1f(u.at("uReach"),.042)};function F(u,r,a){const o=t.program(b);if(!n){const c={data:new Uint8Array([255,0]),w:1,h:1};k(c);a=0}t.use(o,[["uSrc",v],["uMask",n.tex],["uWide",n.wide]]);R(o,u,1);e.uniform3fv(o.at("uGround"),s[r]||s.white);e.uniform1f(o.at("uOn"),a);e.uniform1f(o.at("uShade"),.05);t.run(null)}function z(u,r,a){const o=t.target("cut",r,a),c=t.program(T);t.use(c,[["uSrc",v],["uMask",n.tex],["uWide",n.wide]]);R(c,u,1);e.uniform1f(c.at("uTurn"),.2);t.run(o);const i=t.target("softA",r/6,a/6),x=t.target("softB",r/6,a/6);let l=o.tex;for(const y of[1,2.2,3.4]){t.pass(f,l,x,{uStep:[y/i.w,0]});t.pass(f,x.tex,i,{uStep:[0,y/i.h]});l=i.tex}}function D(u,r,a,o){const c=t.program(p),i=t.target("cut",a,o);t.use(c,[["uSrc",v],["uCut",i.tex],["uSoft",t.target("softA",a/6,o/6).tex]]);E(c,u);e.uniform3fv(c.at("uGround"),s[r]||s.white);e.uniform1f(c.at("uKind"),r==="plain"?2:r==="room"?1:0);e.uniform1f(c.at("uShade"),.05);t.run(null)}function G(u,r){const a=t.target("cut",u,r),o=new Uint8Array(u*r*4);e.bindFramebuffer(e.FRAMEBUFFER,a.fb);e.readPixels(0,0,u,r,e.RGBA,e.UNSIGNED_BYTE,o);return o}return{setPhoto:B,setMask:k,live:F,cut:z,lay:D,alpha:G,GROUND:s,programs:[b,T,p,f],get ready(){return!!n},get size(){return w}}}h.WFCameraCut=Object.freeze({cutter:A})})(typeof self==="undefined"?globalThis:self);
