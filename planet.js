// Planet chat themes: one WebGL shader draws the planet. No libraries or image files.
// The sphere is solved per pixel (smoother than any mesh), with PBR-style lighting, procedural
// surfaces, ray-marched clouds, flowing gas bands, atmospheric glow and soft bounce light.
export const planets = [
    ["Mercury", "#8d857d", "Closest to the Sun and heavily cratered. Days reach about 430°C and nights fall near -180°C. It has no moons."],
    ["Venus", "#b98a45", "The hottest planet, about 465°C. A thick carbon dioxide atmosphere traps heat, under clouds of sulphuric acid."],
    ["Earth", "#1f6f9f", "Water covers about 71% of it. Today's pressing issues: climate change, pollution, deforestation, loss of wildlife and space debris."],
    ["Mars", "#a4482a", "A cold desert with polar ice, huge dust storms and Olympus Mons, a giant volcano. Two small moons."],
    ["Jupiter", "#9b6b47", "The largest planet. Its Great Red Spot is a storm wider than Earth, and it is surrounded by intense radiation."],
    ["Saturn", "#a88a52", "Its rings are mostly ice and rock. Titan, its largest moon, has lakes of liquid methane."],
    ["Uranus", "#3f8f99", "An ice giant tipped on its side, with one of the coldest atmospheres of any planet."],
    ["Neptune", "#2f55b5", "A deep blue ice giant with winds above 2,000 km/h. Its moon Triton orbits backwards."]
];

const vertex = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const fragment = `
precision mediump float;
uniform vec2 res; uniform float time; uniform int kind;
uniform sampler2D earthMap, moonMap;
vec2 mapAt(vec3 q){return vec2(atan(q.x,q.z)/6.28318+0.5,0.5-asin(clamp(q.y,-1.0,1.0))/3.14159);}
const vec3 sun = vec3(-0.62, 0.42, 0.66);
float hash(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=0.5,s=0.0;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+1.7;a*=0.5;}return s;}
vec3 spin(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);}
// flowing bands: the pattern is carried along by its own swirls
float flow(vec3 q,float t){vec3 w=vec3(fbm(q*3.0+t),fbm(q*3.0+5.0-t),fbm(q*3.0+9.0));return fbm(q*4.0+2.2*w);}
float cloudAt(vec3 p){vec3 q=spin(p,time*0.065);return smoothstep(0.56,0.82,fbm(q*3.4+fbm(q*6.0+time*0.02)));}
vec3 surface(vec3 q,out float rough){
 rough=0.9; float n=fbm(q*3.0), lat=q.y;
 if(kind==0){float c=noise(q*11.0),d=noise(q*23.0);return vec3(0.42,0.39,0.36)*(0.55+0.7*n)-0.16*smoothstep(0.62,0.72,c)+0.14*smoothstep(0.72,0.8,c)-0.08*smoothstep(0.65,0.8,d);}
 if(kind==1){float f=flow(q*vec3(0.6,1.6,0.6),time*0.03);return mix(vec3(0.62,0.42,0.18),vec3(0.98,0.88,0.64),smoothstep(0.3,0.7,f));}
 if(kind==2){vec3 c=texture2D(earthMap,mapAt(q)).rgb;
  float water=smoothstep(0.0,0.06,c.b-c.r);rough=mix(0.9,0.2,water);
  return clamp((c-0.5)*1.18+0.53,0.0,1.0);}            // a little more contrast for the coastlines
 if(kind==3){vec3 c=mix(vec3(0.4,0.13,0.06),vec3(0.82,0.42,0.2),n);c*=1.0-0.35*smoothstep(0.55,0.68,fbm(q*2.0+4.0));
  return mix(c,vec3(0.92,0.9,0.88),smoothstep(0.86,0.9,abs(lat)+(n-0.5)*0.15));}
 if(kind==4){float f=flow(q,time*0.025);float b=sin((lat+(f-0.5)*0.22)*19.0);
  vec3 c=mix(vec3(0.56,0.34,0.22),vec3(0.93,0.84,0.68),0.5+0.5*b);c=mix(c,vec3(0.72,0.5,0.34),smoothstep(0.45,0.75,f));
  vec2 s=vec2(atan(q.x,q.z)-0.5,(lat+0.34)*2.4);float d=length(s);
  float swirl=noise(vec3(d*14.0-time*0.4,atan(s.y,s.x)*2.0,1.0));
  return mix(c,mix(vec3(0.75,0.25,0.12),vec3(0.9,0.55,0.36),swirl),smoothstep(0.42,0.28,d)*step(0.0,q.z));}
 if(kind==5){float f=flow(q,time*0.02);return mix(vec3(0.66,0.52,0.3),vec3(0.94,0.86,0.62),0.5+0.5*sin((lat+(f-0.5)*0.08)*16.0));}
 if(kind==6){return mix(vec3(0.45,0.76,0.8),vec3(0.7,0.9,0.92),0.5+0.5*sin(lat*6.0+n))*(0.94+0.1*n);}
 float f=flow(q*vec3(0.7,2.2,0.7),time*0.04);vec3 c=mix(vec3(0.07,0.17,0.55),vec3(0.24,0.45,0.85),f);
 c+=0.35*smoothstep(0.66,0.78,f);return c*(1.0-0.5*smoothstep(0.28,0.12,length(vec2(q.x-0.3,(q.y+0.25)*1.8)))*step(0.0,q.z));}
float ringDensity(float r){if(r<1.28||r>2.25)return 0.0;float d=0.35+0.65*noise(vec3(r*26.0,0.5,0.5));if(r>1.93&&r<2.0)d*=0.1;return d*smoothstep(1.28,1.4,r);}
// a lit ball for moons
vec4 moon(vec2 p,vec2 at,float size,vec3 tint,float textured){vec2 d=(p-at)/size;float r=length(d);if(r>1.0)return vec4(0.0);
 vec3 N=vec3(d,sqrt(1.0-r*r));vec3 base=textured>0.5?texture2D(moonMap,mapAt(spin(N,time*0.1))).rgb*1.25:tint*(0.6+0.8*noise(N*5.0));
 return vec4(base*(max(dot(N,sun),0.0)*1.1+0.05),smoothstep(1.0,0.85,r));}
float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return step(max(d.x,d.y),0.0);}
// body, two solar panels and a blinking light
vec4 satellite(vec2 p,vec2 at,float tilt,float blink){vec2 d=p-at;float c=cos(tilt),s=sin(tilt);d=vec2(c*d.x+s*d.y,c*d.y-s*d.x);
 float body=box(d,vec2(0.035,0.045)),arm=box(d,vec2(0.07,0.007)),panel=box(vec2(abs(d.x)-0.13,d.y),vec2(0.065,0.038));
 float lamp=smoothstep(0.022,0.0,length(d-vec2(0.0,0.07)))*step(0.6,fract(time*0.8+blink));
 vec3 col=body*vec3(0.92,0.86,0.66)+panel*vec3(0.2,0.42,0.85)*(0.8+0.4*step(0.5,fract(d.x*28.0)))+arm*(1.0-body)*vec3(0.6)+lamp*vec3(1.0,0.25,0.2);
 return vec4(col,max(max(body,panel),max(arm,lamp)));}
// rocks in a tilted band around the planet
vec4 belt(vec2 p,float inner,float front){vec2 e=vec2(0.94*p.x+0.34*p.y,0.94*p.y-0.34*p.x);if((e.y<0.0?1.0:0.0)!=front)return vec4(0.0);
 vec2 polar=vec2(atan(e.y/0.3,e.x),length(vec2(e.x,e.y/0.3)));if(polar.y<inner||polar.y>inner+0.75)return vec4(0.0);
 vec2 g=vec2((polar.x+time*0.025)*46.0,polar.y*13.0),id=floor(g);float h=hash(vec3(id,7.0));
 float dust=0.07*noise(vec3(g*0.23,1.0))*smoothstep(inner,inner+0.2,polar.y)*smoothstep(inner+0.75,inner+0.5,polar.y);
 vec2 o=vec2(hash(vec3(id,1.0)),hash(vec3(id,2.0)))*0.5+0.25;vec2 d=(fract(g)-o)*vec2(polar.y/46.0,0.3/13.0);
 float size=0.006+0.022*h*h*h,rock=step(0.55,h)*smoothstep(size,size*0.6,length(d));
 vec3 c=vec3(0.55,0.47,0.39)*(0.5+hash(vec3(id,4.0)))*(0.75-d.x/size*0.4);
 return vec4(mix(vec3(0.6,0.52,0.45),c,rock),max(rock,dust));}
vec3 over(vec3 col,vec4 layer){return mix(col,layer.rgb,clamp(layer.a,0.0,1.0));}
void main(){
 vec2 uv=(gl_FragCoord.xy-0.5*res)/min(res.x,res.y);
 float R=kind==5?0.145:0.23; vec2 p=(uv-vec2(0.07,0.03))/R; float r=length(p);
 vec3 col=vec3(0.008,0.012,0.028);
 vec2 cell=floor(gl_FragCoord.xy/3.0);float star=hash(vec3(cell,3.0));
 col+=step(0.994,star)*smoothstep(0.55,0.05,length(fract(gl_FragCoord.xy/3.0)-0.5))*(0.7+0.5*sin(time*2.0+star*90.0));
 float neb=fbm(vec3(uv*2.2,0.3));col+=mix(vec3(0.05,0.02,0.09),vec3(0.02,0.06,0.09),fbm(vec3(uv*1.4,2.0)))*smoothstep(0.42,0.8,neb);
 for(int i=0;i<2;i++){float k=float(i);vec2 g=(uv+vec2(time*(0.006+0.004*k),time*0.002))*(26.0+k*17.0),id=floor(g);   // drifting dust
  col+=vec3(0.5,0.46,0.4)*step(0.9,hash(vec3(id,k+5.0)))*smoothstep(0.16,0.0,length(fract(g)-vec2(0.5)))*0.5;}
 float pass=floor(time/9.0),age=fract(time/9.0)*9.0;                       // a shooting star now and then
 if(age<1.2){vec2 head=vec2(-0.5+age*0.8,0.75-hash(vec3(pass,1.0,1.0))*0.4-age*0.25),d=uv-head,dir=normalize(vec2(0.8,-0.25));
  float along=-dot(d,dir),side=abs(d.x*dir.y-d.y*dir.x);
  col+=vec3(0.8,0.9,1.0)*step(0.0,along)*smoothstep(0.22,0.0,along)*smoothstep(0.004,0.0,side)*(1.0-age/1.2);}
 vec3 air=kind==0?vec3(0.25):kind==1?vec3(1.0,0.75,0.4):kind==2?vec3(0.25,0.55,1.0):kind==3?vec3(1.0,0.45,0.25):kind==4?vec3(0.9,0.7,0.5):kind==5?vec3(0.9,0.8,0.55):kind==6?vec3(0.5,0.9,0.95):vec3(0.3,0.5,1.0);
 float lit=clamp(dot(vec3(p/max(r,0.001),0.0),sun)*0.8+0.55,0.0,1.0);
 float z=-10.0;
 if(r<1.0){
  z=sqrt(1.0-r*r); vec3 N=vec3(p,z);
  vec3 q=spin(vec3(N.x*0.96+N.y*0.28,N.y*0.96-N.x*0.28,N.z),time*0.05);
  float rough; vec3 albedo=pow(surface(q,rough),vec3(2.2));
  float ndl=max(dot(N,sun),0.0); vec3 V=vec3(0,0,1),H=normalize(sun+V);
  float a=rough*rough,ndh=max(dot(N,H),0.0),den=ndh*ndh*(a*a-1.0)+1.0;
  float D=a*a/(3.14159*den*den),F=0.04+0.96*pow(1.0-max(dot(H,V),0.0),5.0);
  vec3 c=albedo*ndl*2.6+vec3(min(D*F*0.25,4.0))*ndl;
  c+=albedo*(0.025+0.06*air*(1.0-z))+air*0.006;          // bounce and sky light
  if(kind==2){float night=smoothstep(0.08,-0.12,dot(N,sun));
   c+=vec3(1.0,0.6,0.2)*night*step(0.72,noise(q*38.0))*step(0.4,rough)*0.5;
   float seen=1.0;vec3 cc=vec3(0.0);                      // march the cloud layer front to back
   float z0=sqrt(max(1.07*1.07-r*r,0.0));
   for(int i=0;i<10;i++){vec3 s=vec3(p,mix(z0,z,(float(i)+0.5)/10.0));vec3 d=normalize(s);
    float dens=cloudAt(d)*0.17;if(dens<=0.0)continue;
    float shade=1.0-0.65*cloudAt(normalize(d+sun*0.07));
    cc+=seen*dens*vec3(0.95,0.97,1.0)*(max(dot(d,sun),0.0)*shade*2.0+0.02);seen*=1.0-dens;}
   c=c*seen+cc;}
  if(kind==5){float t=-(N.y*0.94+N.z*0.34)/(sun.y*0.94+sun.z*0.34);if(t>0.0)c*=1.0-0.7*ringDensity(length(N+sun*t));}
  c+=air*pow(1.0-z,2.5)*lit*0.9;                          // light scattered in the atmosphere
  col=pow(c/(1.0+c*0.35),vec3(0.4545));
 } else col+=air*exp(-(r-1.0)*11.0)*lit*0.75+air*exp(-(r-1.0)*2.5)*lit*0.1;
 if(kind==5){                                              // tilted ice rings, shadowed by the planet
  float t=-(p.y*0.94)/0.34; vec3 h=vec3(p,t); float d=ringDensity(length(h));
  if(d>0.0&&t>z){float b=dot(h,sun),shadow=(b*b-dot(h,h)+1.0>0.0&&b<0.0)?0.18:1.0;
   col=mix(col,vec3(0.87,0.79,0.62)*(0.55+0.5*d)*shadow,d*0.9);}}
 float planetHere=r<1.0?1.0:0.0;
 float inner=kind==5?2.6:2.05;
 vec4 back=belt(p,inner,0.0);if(planetHere<0.5)col=over(col,back);
 // moons and satellites: the half of the orbit behind the planet is hidden by it
 if(kind==2){float a=time*0.16;vec4 m=moon(p,vec2(cos(a)*1.75,sin(a)*0.75+0.15),0.27,vec3(0.7),1.0);
  if(sin(a)<0.0||planetHere<0.5)col=over(col,m);
  for(int i=0;i<3;i++){float k=float(i),b=time*(0.42-k*0.07)+k*2.1,t=k*1.05-0.9;
   vec2 o=vec2(cos(b)*(1.28+k*0.17),sin(b)*(0.38+k*0.12));o=vec2(cos(t)*o.x-sin(t)*o.y,sin(t)*o.x+cos(t)*o.y);
   if(sin(b)<0.0||planetHere<0.5)col=over(col,satellite(p,o,t+0.4,k*0.33));}}
 int count=kind==3?2:kind==4?4:kind==5?2:kind==6?3:kind==7?1:0;
 for(int i=0;i<4;i++){if(i>=count)break;float k=float(i),a=time*(0.2-k*0.03)+k*1.9,d=(kind==5?2.5:1.45)+k*0.22;
  vec4 m=moon(p,vec2(cos(a)*d,sin(a)*d*0.3+0.05*k),kind==3?0.08:0.11-k*0.012,vec3(0.75,0.68,0.55),0.0);
  if(sin(a)<0.0||planetHere<0.5)col=over(col,m);}
 col=over(col,belt(p,inner,1.0));
 gl_FragColor=vec4(col,1.0);
}`;

let canvas = null, gl = null, uniforms = null, frame = 0, kind = -1, scale = 0, start = performance.now(), last = 0;

function setUp() {
    canvas = document.createElement("canvas");
    canvas.className = "planet-canvas";
    canvas.setAttribute("aria-hidden", "true");
    gl = canvas.getContext("webgl", { antialias: false, powerPreference: "low-power" });
    if (!gl) throw new Error("This device cannot draw 3D planets.");
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    uniforms = Object.fromEntries(["res", "time", "kind"].map(n => [n, gl.getUniformLocation(program, n)]));
    [["earthMap", "earth-hd.jpg"], ["moonMap", "moon.jpg"]].forEach(([name, file], unit) => {
        const texture = gl.createTexture();
        const upload = source => {
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
            else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([30, 60, 100]));
            for (const [p, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, value);
        };
        upload(null);
        gl.uniform1i(gl.getUniformLocation(program, name), unit);
        const image = new Image();
        image.onload = () => { upload(image); draw(performance.now()); };
        image.src = new URL(`./textures/${file}`, import.meta.url).href;
    });
    scale = matchMedia("(pointer: coarse)").matches ? 0.7 : 0.85;
}

function draw(now) {
    const host = canvas.parentNode;
    if (!host) return;
    const w = Math.max(1, Math.round(host.clientWidth * scale)), h = Math.max(1, Math.round(host.clientHeight * scale));
    // keep the size while the keyboard opens and closes, so the planet does not jump
    if (canvas.width !== w || h > canvas.height) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.res, canvas.width, canvas.height);
    gl.uniform1f(uniforms.time, (now - start) / 1000);
    gl.uniform1i(uniforms.kind, kind);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
}

let slow = 0;
function loop(now) {
    frame = requestAnimationFrame(loop);
    if (now - last < 50) return; // 20 frames a second is enough for a slow planet
    if (last && now - last > 110 && scale > 0.35 && ++slow > 10) { scale -= 0.1; slow = 0; canvas.width = 0; } // struggling: draw smaller
    last = now;
    draw(now);
}

export function showPlanet(name, host) {
    cancelAnimationFrame(frame);
    kind = planets.findIndex(p => p[0] === name);
    if (kind < 0) { canvas?.remove(); return; }
    if (!canvas) setUp();
    host.prepend(canvas);
    last = 0;
    draw(performance.now());
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) frame = requestAnimationFrame(loop);
}
