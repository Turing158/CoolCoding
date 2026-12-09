import { THREE, TAU, vec, rand, mats, basic, mesh, box, group } from './kit.js';
import { OrbitControls } from '../libs/OrbitControls.js';
import { createHarbor } from './harbor.js';
import { createBoats, updateBoats } from './boats.js';
import { createLife, updateLife, weatherAt } from './life.js';
import { createPlaybackConsole } from './console.js';

const params=new URLSearchParams(location.search);
const testing=params.get('test')==='1';
const still=params.get('still')==='1';
const lowPower=testing||navigator.hardwareConcurrency<=4;
const canvas=document.querySelector('#harbor');
const renderer=new THREE.WebGLRenderer({canvas,antialias:!testing,alpha:false,powerPreference:'low-power',preserveDrawingBuffer:true});
renderer.setPixelRatio(testing?1:Math.min(devicePixelRatio,1.7));
renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.12;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();
scene.background=new THREE.Color('#dcece7');
scene.fog=new THREE.Fog('#dcece7',52,110);
const camera=new THREE.PerspectiveCamera(36,innerWidth/innerHeight,.1,160);
const controls=new OrbitControls(camera,canvas);
controls.enableDamping=true;controls.dampingFactor=.085;
controls.minDistance=3;controls.maxDistance=68;
controls.minPolarAngle=.12;controls.maxPolarAngle=Math.PI/2+.08;
controls.target.set(0,1.1,0);controls.enablePan=true;
controls.mouseButtons={LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.PAN};
function defaultCamera(){
  const fit=Math.max(1,1.18/(innerWidth/innerHeight));
  controls.maxDistance=68*fit;
  camera.position.set(30,25,33).multiplyScalar(fit);
  controls.target.set(0,1.1,0);camera.lookAt(controls.target);controls.update();
}
defaultCamera();
scene.add(new THREE.HemisphereLight('#f7f7e0','#7da8a3',1.75));
const sun=new THREE.DirectionalLight('#fff0cb',2.5);sun.position.set(-10,24,12);sun.castShadow=true;
sun.shadow.mapSize.setScalar(testing?512:1536);
Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:65});
sun.shadow.bias=-.0005;sun.shadow.normalBias=.035;
scene.add(sun);
const fill=new THREE.DirectionalLight('#c6e8e9',.9);fill.position.set(14,8,-12);scene.add(fill);
const ground=mesh(scene,new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:'#dce8dc',roughness:1}),0,-2.25,0);
ground.rotation.x=-Math.PI/2;ground.castShadow=false;ground.receiveShadow=true;

const harbor=createHarbor(scene);
const boats=createBoats(scene);
const life=createLife(scene,lowPower);
const water=createWater();
const reflections=createReflections();

function createWater(){
  const uniforms={time:{value:0},sun:{value:1},wind:{value:0}};
  const material=new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`
      uniform float time; varying vec3 world;
      void main(){
        vec3 p=position;
        float edge=smoothstep(0.0,0.6,min(min(p.x+4.0,12.0-p.x),min(p.z+6.0,12.0-p.z)));
        p.y+=edge*(sin(p.x*1.8+p.z*.8+time*.7)*.018+cos(p.z*2.1-time*.6)*.012);
        world=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
      }`,
    fragmentShader:`
      uniform float time; uniform float sun; uniform float wind; varying vec3 world;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        vec2 p=world.xz;
        float n=sin(p.x*1.45+p.y*2.3+sin(p.y*1.4-time*.55)*.9+time*.65);
        float n2=cos(p.x*3.1-p.y*1.8+time*.42+sin(p.x+time*.3));
        float broad=sin(p.x*.33-p.y*.27+time*.14);
        vec3 a=vec3(.06,.34,.31),b=vec3(.14,.51,.43),c=vec3(.42,.7,.53);
        vec3 color=mix(a,b,step(-.12,broad)*.7);
        color=mix(color,c,step(.77,n)*step(.28,n2)*.58);
        float sparkle=step(.985,n)*step(.58,n2)*sun;
        color=mix(color,vec3(.94,.96,.76),sparkle*.84);
        float breeze=step(.94,sin(p.y*12.0+p.x*2.0-time*2.3))*step(.65,n2)*wind;
        color+=breeze*.09;
        float edge=p.y < -9.8 ? min(p.x+4.0,-10.0-p.y) : min(p.x+4.0,p.y+6.0);
        color=mix(vec3(.14,.43,.43),color,smoothstep(.0,.45,edge));
        gl_FragColor=vec4(color*(.94+sun*.06),.66);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const geo=new THREE.PlaneGeometry(16,18,60,64);geo.rotateX(-Math.PI/2);geo.translate(4,0,3);
  const surface=mesh(scene,geo,material);surface.castShadow=false;surface.renderOrder=3;
  const distantGeo=new THREE.PlaneGeometry(16,2,32,4);distantGeo.rotateX(-Math.PI/2);distantGeo.translate(4,0,-11);
  const distantSurface=mesh(scene,distantGeo,material);distantSurface.castShadow=false;distantSurface.renderOrder=3;
  const sideMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`varying float y; varying vec2 uvv; void main(){y=position.y;uvv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`varying float y;varying vec2 uvv;void main(){vec3 c=mix(vec3(.18,.48,.44),vec3(.38,.72,.63),uvv.y);float rim=step(.984,uvv.y);c=mix(c,vec3(.76,.9,.77),rim*.8);gl_FragColor=vec4(c,.49); #include <tonemapping_fragment>\n #include <colorspace_fragment>\n}`.replace(' #include','\n #include')});
  mesh(scene,new THREE.PlaneGeometry(16,1.65),sideMaterial,4,-.825,12).renderOrder=4;
  const side=mesh(scene,new THREE.PlaneGeometry(18,1.65),sideMaterial,12,-.825,3);side.rotation.y=Math.PI/2;side.renderOrder=4;
  const distantSide=mesh(scene,new THREE.PlaneGeometry(2,1.65),sideMaterial,12,-.825,-11);distantSide.rotation.y=Math.PI/2;distantSide.renderOrder=4;
  const back=mesh(scene,new THREE.PlaneGeometry(16,1.65),sideMaterial,4,-.825,-12);back.rotation.y=Math.PI;back.renderOrder=4;
  // Slim polished waterline makes the cutaway read as a collectible solid.
  box(scene,16,.025,.028,4,0,12,mats.teal);
  box(scene,.028,.025,18,12,0,3,mats.teal);
  return {surface,uniforms};
}

function createReflections(){
  const count=boats.boats.length*32,geo=new THREE.PlaneGeometry(1,1);geo.rotateX(-Math.PI/2);
  const material=basic('#ffffff',{transparent:true,opacity:.49,depthWrite:false,side:THREE.DoubleSide});
  const instance=new THREE.InstancedMesh(geo,material,count);instance.renderOrder=5;instance.frustumCulled=false;scene.add(instance);
  const patches=[];
  for(let i=0;i<count;i++){
    patches.push({boat:Math.floor(i/32),x:rand(-.95,1.4),z:rand(-2.1,2.2),sx:rand(.13,.5),sz:rand(.045,.18),phase:rand(0,TAU)});
    instance.setColorAt(i,new THREE.Color(i%4===0?'#255b65':i%3===0?'#6eafa5':'#e3e8cf'));
  }
  return {instance,patches};
}
const dummy=new THREE.Object3D();
function updateReflections(t){
  reflections.patches.forEach((p,i)=>{
    const boat=boats.boats[p.boat].group,angle=boat.rotation.y;
    const x=p.x+Math.sin(t*.85+p.phase)*.08,z=p.z+Math.sin(t*.5+p.x)*.1;
    dummy.position.set(boat.position.x+Math.cos(angle)*x+Math.sin(angle)*z,.04,boat.position.z-Math.sin(angle)*x+Math.cos(angle)*z);
    dummy.rotation.set(0,angle+Math.sin(t*.5+p.phase)*.1,0);dummy.scale.set(p.sx*(1+Math.sin(t*.8+p.phase)*.3),1,p.sz);dummy.updateMatrix();reflections.instance.setMatrixAt(i,dummy.matrix);
  });reflections.instance.instanceMatrix.needsUpdate=true;
}

// Each shot is expressed in seconds. Export, live preview and all animations
// evaluate the same absolute timeline; rendering never integrates a delta.
const shots=[
  {from:0,to:8,a:[31,26,34],b:[24,20,28],ta:[0,1,0],tb:[0,1,0],fov:36},
  {from:8,to:14,a:[11,7.5,8],b:[7.3,5.3,6.2],ta:[2,1,-1.7],tb:[1.4,1.1,-1.7],fov:42},
  {from:14,to:19,a:[-.8,3.8,12],b:[-2.2,3,10.5],ta:[-4.45,2,8.4],tb:[-4.45,2.2,8.4],fov:42},
  {from:19,to:25,a:[.5,5.8,10.6],b:[-1.3,4.3,9.2],ta:[-5.6,1.9,6],tb:[-5.4,1.9,6.3],fov:42},
  {from:25,to:30,a:[-7,1.67,12.2],b:[-7.15,1.62,11.7],ta:[-7.35,1.65,9.6],tb:[-7.35,1.68,9.6],fov:43},
  {from:30,to:36,a:[3.2,3.3,1.7],b:[.55,2.4,.85],ta:[-1.2,1.4,-2.25],tb:[-1.3,1.4,-2.25],fov:45},
  {from:36,to:42,a:[-1.8,3.5,-2.2],b:[-3.5,2.9,-3.9],ta:[-8,2.5,-5.3],tb:[-8.2,2.5,-5.4],fov:48},
  {from:42,to:47,a:[-2.8,3.25,4],b:[-4,2.9,1.6],ta:[-8.4,2.3,1.3],tb:[-8.5,2.3,1.2],fov:48},
  {from:47,to:52,a:[13,2.3,17],b:[11,.3,15],ta:[4,-.7,8],tb:[3.2,-.8,7.5],fov:43},
  {from:52,to:56,a:[18,9,10],b:[16,8,8],ta:[10,2.3,.6],tb:[9.7,2.3,.7],fov:41},
  {from:56,to:60,a:[23,19,28],b:[30,25,33],ta:[1,1,1],tb:[0,1,0],fov:36},
];
function setTourCamera(t){
  const shot=shots.find(s=>t>=s.from&&t<s.to)||shots.at(-1);
  const u=THREE.MathUtils.clamp((t-shot.from)/(shot.to-shot.from),0,1),e=u*u*(3-2*u);
  camera.position.lerpVectors(vec(...shot.a),vec(...shot.b),e);
  const target=vec(...shot.ta).lerp(vec(...shot.tb),e);
  // Wider portrait shots preserve the scene when the caller uses a tall viewport.
  if(camera.aspect<1)camera.position.sub(target).multiplyScalar(Math.max(1,1.18/camera.aspect)).add(target);
  camera.fov=shot.fov;camera.updateProjectionMatrix();camera.lookAt(target);
}

let exportState=null;
let liveTime=0;
let lastNow=performance.now();
let lastRender=-Infinity;
let requested=true;
let renderedFrames=0;
let frameBudget=Number(params.get('frames')||0);
let fpsLimit=testing?Math.min(12,Math.max(1,Number(params.get('fps')||6))):30;
const playback={playing:!still,mode:'free',speed:1,loop:true,actualFps:0};
let consolePanel=null;
let freeView=null;
let sampleStarted=performance.now();
let sampleFrames=0;
let savedView=null;
let nearResponse=0;
function syncConsole(){
  consolePanel?.sync({...playback,time:liveTime,fps:fpsLimit});
}
function resetFrameSample(){
  sampleStarted=performance.now();sampleFrames=0;playback.actualFps=0;
}
function captureView(){
  return {position:camera.position.clone(),target:controls.target.clone(),fov:camera.fov};
}
function restoreView(view){
  camera.position.copy(view.position);controls.target.copy(view.target);camera.fov=view.fov;camera.updateProjectionMatrix();
}
function renderAt(t,tour=false){
  if(tour)setTourCamera(t);
  scene.fog.near=Math.max(52,camera.position.length()*1.15);
  scene.fog.far=scene.fog.near+70;
  const weather=weatherAt(t);
  updateBoats(boats,t,weather.wind);
  const cameraDistance=camera.position.distanceTo(controls.target);
  const near=tour?(t>14&&t<19?1:0):THREE.MathUtils.clamp((14-cameraDistance)/10,0,1);
  nearResponse=near;
  updateLife(life,harbor,boats,t,camera,near,tour);
  water.uniforms.time.value=t;water.uniforms.sun.value=1-weather.cloud*.45;water.uniforms.wind.value=weather.wind;
  sun.intensity=2.5-weather.cloud*.75;
  updateReflections(t);
  renderer.render(scene,camera);
  renderedFrames++;
  if(testing)document.documentElement.dataset.renderState=JSON.stringify({time:t,tour,playing:playback.playing,mode:playback.mode,fpsLimit,speed:playback.speed,camera:camera.position.toArray(),target:controls.target.toArray(),size:renderer.getSize(new THREE.Vector2()).toArray(),drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles});
  if(!exportState)syncConsole();
}
function redraw(){
  if(exportState)return;
  requested=false;
  if(controls.enabled)controls.update();
  renderAt(liveTime,playback.mode==='tour');
  lastRender=performance.now();
}
function advanceTime(seconds){
  liveTime+=seconds;
  if(playback.mode==='tour'&&liveTime>=60){
    if(playback.loop)liveTime%=60;
    else{liveTime=60;playback.playing=false;requested=true;}
  }
}
function setMode(mode){
  if(exportState||playback.mode===mode)return;
  if(mode==='tour'){
    // Finish any orbit inertia before saving the manual view.
    controls.enableDamping=false;controls.update();controls.enableDamping=true;
    freeView=captureView();liveTime=0;life.startleAt=null;
  }else if(freeView)restoreView(freeView);
  playback.mode=mode;controls.enabled=mode==='free';
  resetFrameSample();lastNow=performance.now();redraw();
}
function tick(now){
  requestAnimationFrame(tick);
  if(exportState||document.hidden){lastNow=now;return;}
  const elapsed=Math.min((now-lastNow)/1000,.25);lastNow=now;
  if(frameBudget&&renderedFrames>=frameBudget){playback.playing=false;frameBudget=0;requested=true;}
  if(playback.playing)advanceTime(elapsed*playback.speed);
  const interval=1000/fpsLimit;
  if(now-lastRender<interval)return;
  if(!playback.playing&&!requested)return;
  requested=false;
  if(controls.enabled)controls.update();
  sampleFrames++;
  if(now-sampleStarted>=1000){playback.actualFps=sampleFrames*1000/(now-sampleStarted);sampleStarted=now;sampleFrames=0;}
  renderAt(liveTime,playback.mode==='tour');
  lastRender=Number.isFinite(lastRender)?now-(now-lastRender)%interval:now;
}
controls.addEventListener('change',()=>{requested=true;});
function resetView(){
  if(exportState)return;
  if(playback.mode==='tour')setMode('free');
  controls.enableDamping=false;controls.update();controls.enableDamping=true;
  camera.fov=36;camera.updateProjectionMatrix();defaultCamera();redraw();
}
canvas.addEventListener('dblclick',resetView);
document.addEventListener('visibilitychange',()=>{lastNow=performance.now();resetFrameSample();});
window.addEventListener('resize',()=>{
  const oldFit=Math.max(1,1.18/camera.aspect);
  const newFit=Math.max(1,1.18/(innerWidth/innerHeight));
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();requested=true;
  if(exportState)renderAt(exportState.frame/exportState.fps,true);
  else{
    camera.position.sub(controls.target).multiplyScalar(newFit/oldFit).add(controls.target);
    controls.maxDistance=68*newFit;
    if(freeView)freeView.position.sub(freeView.target).multiplyScalar(newFit/oldFit).add(freeView.target);
    redraw();
  }
});
window.videoExport={
  runs:['tour'],
  async begin(runId,{fps=60}={}){
    if(runId!=='tour')throw new RangeError('Unknown run: '+runId);
    if(!Number.isFinite(fps)||fps<=0||fps>240)throw new RangeError('fps must be between 0 and 240.');
    if(!exportState)savedView={...captureView(),time:liveTime,playback:{...playback}};
    consolePanel.setExporting(true);
    controls.enabled=false;exportState={fps,frame:0,frames:Math.round(60*fps)};
    // Flush pending damping before restoring the first scripted view.
    controls.update();renderAt(0,true);await renderer.compileAsync(scene,camera);renderAt(0,true);
    renderer.getContext().finish();
    return {frames:exportState.frames};
  },
  async frame(i){
    if(!exportState)throw new Error('Call videoExport.begin first.');
    if(!Number.isInteger(i)||i<0||i>=exportState.frames)throw new RangeError('Frame index outside this run.');
    exportState.frame=i;renderAt(i/exportState.fps,true);
    // WebGL rendering commands are submitted before this promise resolves.
    renderer.getContext().finish();
  },
  end(){
    if(!exportState)return;
    exportState=null;restoreView(savedView);liveTime=savedView.time;Object.assign(playback,savedView.playback);
    controls.enabled=playback.mode==='free';consolePanel.setExporting(false);
    lastNow=performance.now();resetFrameSample();redraw();
  },
};
consolePanel=createPlaybackConsole({
  toggle(){
    if(exportState)return;
    if(!playback.playing&&playback.mode==='tour'&&liveTime>=60)liveTime=0;
    playback.playing=!playback.playing;frameBudget=0;lastNow=performance.now();resetFrameSample();redraw();
  },
  restart(){if(!exportState){liveTime=0;life.startleAt=null;lastNow=performance.now();resetFrameSample();redraw();}},
  step(){if(!exportState&&!playback.playing){advanceTime(1/fpsLimit);redraw();}},
  seek(time){if(!exportState){liveTime=Math.max(0,Math.min(time,playback.mode==='tour'?60:Infinity));life.startleAt=null;lastNow=performance.now();redraw();}},
  mode:setMode,
  resetView,
  fps(value){if(!exportState){fpsLimit=THREE.MathUtils.clamp(value,1,60);resetFrameSample();redraw();}},
  speed(value){if(!exportState){playback.speed=value;lastNow=performance.now();syncConsole();}},
  loop(value){if(!exportState){playback.loop=value;syncConsole();}},
});
// Read-only diagnostics keep browser checks brief and make export verification
// possible without adding any visible interface to the artwork.
window.harborDiagnostics={
  get ready(){return true;},
  get state(){return {time:exportState?exportState.frame/exportState.fps:liveTime,exporting:!!exportState,fps:exportState?.fps,playing:playback.playing,mode:playback.mode,fpsLimit,speed:playback.speed,loop:playback.loop,actualFps:playback.actualFps,frames:renderedFrames,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,camera:camera.position.toArray(),target:controls.target.toArray(),size:renderer.getSize(new THREE.Vector2()).toArray(),boats:boats.boats.map(b=>b.group.position.toArray()),rain:weatherAt(exportState?exportState.frame/exportState.fps:liveTime).rain,nearResponse};},
};
renderAt(0);
if(testing&&params.has('shot')){
  const shotTime=Math.max(0,Math.min(59.999,Number(params.get('shot'))||0));
  await window.videoExport.begin('tour',{fps:60});
  await window.videoExport.frame(Math.round(shotTime*60));
}
requestAnimationFrame(tick);
