import{m as E}from"./chunk-JUXHK5NY.js";var b="attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }",P=`precision mediump float;
varying vec2 v;
uniform sampler2D uA, uB;
uniform float uP, uI, uTilt;
uniform vec4 uMapA, uMapB;   // per-texture cover mapping: scale.xy, offset.xy
vec2 cover(vec2 uv, vec4 m) { return uv * m.xy + m.zw; }
void main() {
  float env = sin(3.14159265 * uP);                      // 0 at start and end: always resolves crisp
  float band = uP * 1.5 - 0.25 + (v.y - 0.5) * uTilt;    // an angled sweep, left to right
  float d = v.x - band;
  float w = exp(-d * d * 22.0) * env * uI;               // lens strength around the band
  float bend = d * w * 0.16;                             // refraction: pixels slide toward/away from the band
  float reveal = smoothstep(-0.04, 0.04, band - v.x);    // behind the band the new image shows
  vec3 c;
  for (int i = 0; i < 3; i++) {
    float k = float(i) - 1.0;                            // -1, 0, +1 : red, green, blue
    vec2 uv = vec2(v.x + bend * (1.0 + k * 0.55), v.y + k * w * 0.006);
    vec3 a = texture2D(uA, cover(uv, uMapA)).rgb, b = texture2D(uB, cover(uv, uMapB)).rgb;
    vec3 m = mix(a, b, reveal);
    c[i] = i == 0 ? m.r : i == 1 ? m.g : m.b;
  }
  c += w * 0.22 * vec3(0.55, 0.45, 1.0) * (1.0 - abs(d) * 3.0);   // faint spectral edge
  gl_FragColor = vec4(c, 1.0);
}`,e=null,i=null,o=null,u=null,x=null,_=null,T=!1;function D(){if(e||T)return!!e;try{if(i=document.createElement("canvas"),i.className="prism-canvas",i.setAttribute("aria-hidden","true"),e=i.getContext("webgl",{alpha:!1,antialias:!1,premultipliedAlpha:!1,preserveDrawingBuffer:!1}),!e)throw new Error("no webgl");let t=(r,d)=>{let n=e.createShader(r);if(e.shaderSource(n,d),e.compileShader(n),!e.getShaderParameter(n,e.COMPILE_STATUS))throw new Error(e.getShaderInfoLog(n));return n};if(o=e.createProgram(),e.attachShader(o,t(e.VERTEX_SHADER,b)),e.attachShader(o,t(e.FRAGMENT_SHADER,P)),e.linkProgram(o),!e.getProgramParameter(o,e.LINK_STATUS))throw new Error(e.getProgramInfoLog(o));e.useProgram(o);let s=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,s),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),e.STATIC_DRAW);let l=e.getAttribLocation(o,"p");e.enableVertexAttribArray(l),e.vertexAttribPointer(l,2,e.FLOAT,!1,0,0),u={},["uA","uB","uP","uI","uTilt","uMapA","uMapB"].forEach(r=>u[r]=e.getUniformLocation(o,r));let c=()=>{let r=e.createTexture();return e.bindTexture(e.TEXTURE_2D,r),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),r};return x=c(),_=c(),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),i.addEventListener("webglcontextlost",r=>{r.preventDefault(),e=null,T=!0}),!0}catch(t){return console.info("Prism Warp unavailable, using the mask transition instead ("+t.message+")"),T=!0,e=null,!1}}function A(t,s,l,c,r){let d=t.naturalWidth||t.videoWidth||t.width,n=t.naturalHeight||t.videoHeight||t.height,f=d/n,v=s/l,m=1,a=1;return v>f?a=f/v:m=v/f,[m,a,(1-m)*c,(1-a)*(1-r)]}var U=()=>!E.reduced&&!T&&(e||D());function S({host:t,from:s,to:l,dur:c=1.1,intensity:r=1,px:d=0,py:n=0,tilt:f=.25,ease:v="power2.inOut"}){if(!U()||!t)return Promise.resolve(!1);let{gsap:m}=window,a=t.getBoundingClientRect();if(a.width<2||a.height<2)return Promise.resolve(!1);let p=E.lowPower,g=Math.min(window.devicePixelRatio||1,p?1:1.5);i.width=Math.round(a.width*g),i.height=Math.round(a.height*g),i.style.cssText="position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:4";try{e.viewport(0,0,i.width,i.height),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,x),e.texImage2D(e.TEXTURE_2D,0,e.RGB,e.RGB,e.UNSIGNED_BYTE,s),e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,_),e.texImage2D(e.TEXTURE_2D,0,e.RGB,e.RGB,e.UNSIGNED_BYTE,l)}catch(h){return console.info("Prism Warp texture upload failed ("+h.message+")"),Promise.resolve(!1)}e.uniform1i(u.uA,0),e.uniform1i(u.uB,1),e.uniform4fv(u.uMapA,A(s,a.width,a.height,d,n)),e.uniform4fv(u.uMapB,A(l,a.width,a.height,d,n)),e.uniform1f(u.uI,r*(p?.7:1)),e.uniform1f(u.uTilt,f);let w=h=>{e.uniform1f(u.uP,h),e.drawArrays(e.TRIANGLE_STRIP,0,4)};return w(0),t.appendChild(i),new Promise(h=>{let R={p:0};m.to(R,{p:1,duration:c,ease:v,onUpdate:()=>w(R.p),onComplete:()=>{i.remove(),h(!0)}})})}export{S as a};
//# sourceMappingURL=chunk-5V3CTX6P.js.map
