import * as THREE from 'three';
const canvas=document.getElementById('gl');
const hero=document.querySelector('.hero');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})}catch(e){canvas.remove()}
if(renderer){
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.setClearColor(0xf2f2f2,1);
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(30,1,.1,100);camera.position.set(0,0,14);

// studio environment: white room + black bars -> crisp black/white reflections on glass
const env=new THREE.Scene();
env.add(new THREE.Mesh(new THREE.SphereGeometry(20,32,16),new THREE.MeshBasicMaterial({color:0xf6f6f6,side:THREE.BackSide})));
const bar=(w,h,x,y,z,c)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:c,side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);env.add(m)};
bar(40,7,0,8,-10,0x000000);bar(7,40,-12,0,2,0x000000);bar(40,5,0,-8,6,0x050505);bar(5,30,12,2,-4,0x0a0a0a);bar(30,4,0,0,16,0x000000);bar(4,30,14,0,8,0x000000);
bar(14,6,4,9,8,0xffffff);bar(8,22,-9,-2,-12,0xffffff);bar(30,2,0,-2,-15,0x000000);bar(6,6,-6,6,10,0xffffff);
const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(env,.02).texture;

const glass=new THREE.MeshPhysicalMaterial({color:0xffffff,metalness:0,roughness:.05,transmission:1,thickness:1.4,ior:1.52,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:1.6,attenuationColor:new THREE.Color(0xcfcfcf),attenuationDistance:2.4});
const ringGlass=glass.clone();
const frost=glass.clone();frost.roughness=.32;frost.thickness=2;frost.attenuationColor=new THREE.Color(0xb5b5b5);
const dark=new THREE.MeshPhysicalMaterial({color:0x0a0a0a,metalness:.25,roughness:.2,clearcoat:1,clearcoatRoughness:.06,envMapIntensity:1.3});

// lathe profile ring/coin, optional knurled edge
function lathe(rOut,rIn,h,{seg=256,teeth=0,depth=0,coin=false}={}){
  const b=Math.min(.03,h*.25),V=THREE.Vector2,P=[];
  const dip=h*.28;
  if(coin)P.push(new V(0,-dip),new V(rIn,-dip),new V(rIn,-dip),new V(rIn,-h/2),new V(rIn,-h/2));
  else P.push(new V(rIn,-h/2),new V(rIn,-h/2));
  P.push(new V(rOut-b,-h/2),new V(rOut-b,-h/2),new V(rOut,-h/2+b),new V(rOut,-h/2+b),new V(rOut,h/2-b),new V(rOut,h/2-b),new V(rOut-b,h/2),new V(rOut-b,h/2));
  if(coin)P.push(new V(rIn,h/2),new V(rIn,h/2),new V(rIn,dip),new V(rIn,dip),new V(0,dip));
  else P.push(new V(rIn,h/2),new V(rIn,h/2),new V(rIn,-h/2));
  const g=new THREE.LatheGeometry(P,teeth?teeth*4:seg);
  if(teeth){const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);if(Math.hypot(x,z)>rOut-b*.6){const k=1+depth*Math.sign(Math.sin(Math.atan2(z,x)*teeth));p.setX(i,x*k);p.setZ(i,z*k)}}}
  g.computeVertexNormals();return g;
}

const root=new THREE.Group();scene.add(root);
const planet=new THREE.Group();root.add(planet);
const spinner=new THREE.Group();planet.add(spinner);           // drag / inertia rotates this
const sphere=new THREE.Mesh(new THREE.SphereGeometry(1.15,128,96),glass);spinner.add(sphere);
const core=new THREE.Mesh(new THREE.SphereGeometry(.62,96,64),frost);spinner.add(core);
const ringTilt=new THREE.Group();ringTilt.rotation.set(.26,0,-.42);planet.add(ringTilt);
const ringSpin=new THREE.Group();ringTilt.add(ringSpin);
ringSpin.add(new THREE.Mesh(lathe(2.25,1.66,.07,{seg:320}),ringGlass));
ringSpin.add(new THREE.Mesh(lathe(1.56,1.5,.04,{seg:320}),dark));
ringSpin.add(new THREE.Mesh(lathe(2.42,2.36,.03,{seg:320}),dark));
// moons
const moons=[];
[[2.9,.16,.55,0],[3.5,.1,-.38,2.1]].forEach(([r,size,speed,ph],i)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(size,48,32),i?glass:dark);ringTilt.add(m);moons.push({m,r,speed,ph})});

const coinG=lathe(.95,.8,.2,{teeth:140,depth:.014,coin:true});
const ringG=lathe(.9,.62,.16,{teeth:140,depth:.014});
const items=[
  {m:new THREE.Mesh(coinG,glass),p:[1.05,.84,.2],s:.82,r:[1.2,.3,.4],sp:.25},
  {m:new THREE.Mesh(ringG,glass),p:[.2,-.78,.6],s:.95,r:[.9,-.4,.2],sp:-.2},
  {m:new THREE.Mesh(coinG,dark),p:[1.22,-.5,-.6],s:.62,r:[1.4,.8,-.3],sp:.3},
  {m:new THREE.Mesh(ringG,glass),p:[-.15,.88,-1],s:.55,r:[.6,.2,.9],sp:-.35}
];
items.forEach(it=>{it.m.rotation.set(...it.r);it.flip=0;it.flipV=0;it.pop=0;root.add(it.m)});

let W=1,H=1,halfW=1,halfH=1,mobile=false,baseScale=1;
function layout(){
  W=hero.clientWidth;H=hero.clientHeight;renderer.setSize(W,H,false);camera.aspect=W/H;camera.updateProjectionMatrix();
  halfH=Math.tan(THREE.MathUtils.degToRad(15))*camera.position.z;halfW=halfH*camera.aspect;mobile=W<860;
  baseScale=mobile?.5:Math.min(1.15,Math.max(.8,halfW/7));
  planet.position.set(mobile?halfW*.72:halfW*.47,mobile?halfH*.62:halfH*.12,0);planet.userData.y0=planet.position.y;
  items.forEach(it=>{it.base=new THREE.Vector3(it.p[0]*halfW,it.p[1]*halfH,it.p[2]);if(mobile)it.base.x=Math.abs(it.base.x)*.9;it.m.position.copy(it.base);it.size=it.s*(mobile?.6:baseScale);it.m.scale.setScalar(it.size)});
}
layout();addEventListener('resize',layout);

// ---------- interaction ----------
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(9,9);
const mouse={x:0,y:0,tx:0,ty:0};
let hoverPlanet=0,hoverTarget=0,hoverItem=null,dragging=false,lastX=0,lastY=0,velX=0,velY=0,pulse=0,ringBoost=0;
const pickables=[sphere,...ringSpin.children];
function toNdc(e){const r=canvas.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);return e.clientY>=r.top&&e.clientY<=r.bottom}
function pick(){ray.setFromCamera(ndc,camera);
  const hp=ray.intersectObjects(pickables,false).length>0;
  const hi=ray.intersectObjects(items.map(i=>i.m),false)[0];
  return {hp,hi:hi?items.find(i=>i.m===hi.object):null};}
addEventListener('pointermove',e=>{
  mouse.tx=e.clientX/innerWidth*2-1;mouse.ty=e.clientY/innerHeight*2-1;
  if(!toNdc(e)){hoverTarget=0;return}
  if(dragging){const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;velX=dx*.008;velY=dy*.008;spinner.rotation.y+=velX;spinner.rotation.x+=velY;ringSpin.rotation.y+=velX*.6;return}
  const {hp,hi}=pick();hoverTarget=hp?1:0;
  if(hi&&hi!==hoverItem){hi.flipV+=7;hi.pop=1}
  hoverItem=hi;
  canvas.style.cursor=hp?'grab':(hi?'pointer':'');
},{passive:true});
canvas.addEventListener('pointerdown',e=>{toNdc(e);const {hp,hi}=pick();
  if(hp){dragging=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';pulse=1}
  else if(hi){hi.flipV+=14;hi.pop=1.6}});
const endDrag=()=>{if(!dragging)return;dragging=false;ringBoost+=Math.min(6,Math.abs(velX)*40);canvas.style.cursor=hoverTarget?'grab':''};
canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
canvas.addEventListener('dblclick',()=>{ringBoost+=8;pulse=1.5});

let visible=true;new IntersectionObserver(([e])=>visible=e.isIntersecting).observe(hero);
const clock=new THREE.Clock();let t=0,scrollS=0;
const damp=(a,b,l,dt)=>a+(b-a)*(1-Math.exp(-l*dt));
function frame(){
  requestAnimationFrame(frame);
  const dt=Math.min(clock.getDelta(),.05);if(!visible)return;
  if(!reduce)t+=dt;
  mouse.x=damp(mouse.x,mouse.tx,4,dt);mouse.y=damp(mouse.y,mouse.ty,4,dt);
  scrollS=damp(scrollS,Math.min(1,scrollY/Math.max(1,H)),6,dt);
  hoverPlanet=damp(hoverPlanet,hoverTarget,6,dt);
  pulse=damp(pulse,0,3,dt);ringBoost=damp(ringBoost,0,1.4,dt);

  root.rotation.y=mouse.x*.16;root.rotation.x=mouse.y*.08;
  root.position.y=scrollS*halfH*.9;

  // planet: smooth constant spin + inertia from drag, faster & bigger on hover
  if(!dragging){velX=damp(velX,0,2.2,dt);velY=damp(velY,0,2.2,dt);spinner.rotation.y+=velX+dt*(.18+hoverPlanet*.5);spinner.rotation.x=damp(spinner.rotation.x+velY,0,1.2,dt)}
  core.rotation.y-=dt*(.35+hoverPlanet*.8);
  ringSpin.rotation.y+=dt*(.12+hoverPlanet*.45+ringBoost);
  const tx=.26+mouse.y*.22*hoverPlanet+Math.sin(t*.5)*.03, tz=-.42-mouse.x*.3*hoverPlanet+scrollS*.4;
  ringTilt.rotation.x=damp(ringTilt.rotation.x,tx,3,dt);ringTilt.rotation.z=damp(ringTilt.rotation.z,tz,3,dt);
  const sc=baseScale*(1+hoverPlanet*.07+pulse*.05);planet.scale.setScalar(damp(planet.scale.x,sc,8,dt));
  planet.position.y=planet.userData.y0+Math.sin(t*.8)*.06;
  ringGlass.envMapIntensity=1.6+hoverPlanet*1.2;glass.envMapIntensity=1.6+hoverPlanet*.6;
  moons.forEach((o,i)=>{const a=t*o.speed*(1+hoverPlanet*1.5)+o.ph;o.m.position.set(Math.cos(a)*o.r,Math.sin(a*2)*.05,Math.sin(a)*o.r)});

  // floating coins: smooth drift, flip + pop on hover/click
  items.forEach((it,i)=>{
    it.flipV=damp(it.flipV,0,2.5,dt);it.flip+=it.flipV*dt;it.pop=damp(it.pop,0,3,dt);
    it.m.rotation.x=it.r[0]+t*it.sp*.5+scrollS*(i%2?1.2:-1.2)+it.flip;
    it.m.rotation.y=it.r[1]+t*it.sp*.8;
    it.m.position.x=damp(it.m.position.x,it.base.x-mouse.x*.25*(i+1)*.3,5,dt);
    it.m.position.y=it.base.y+Math.sin(t*.7+i*1.7)*.12;
    it.m.position.z=it.base.z+it.pop*.8;
    it.m.scale.setScalar(it.size*(1+it.pop*.12));
  });
  renderer.render(scene,camera);
}
frame();
}
