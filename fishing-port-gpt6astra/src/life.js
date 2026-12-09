import { THREE, TAU, vec, rand, mats, toon, basic, mesh, box, ball, cyl, rod, ring, curve, group, mergeStatic } from './kit.js';

export function createLife(scene,lowPower=false){
  const state={birds:[],fish:[],weeds:[],buoys:[],foam:[],rainSeeds:[],ripples:[],drops:[]};
  for(let i=0;i<8;i++){
    const g=group(scene),body=group(g);
    ball(body,0.16,0,0,0,mats.white,[0.7,0.7,1.7]);ball(body,0.09,0,0.1,0.2,mats.white);
    const beak=mesh(body,new THREE.ConeGeometry(0.035,0.16,5),mats.yellow,0,0.09,0.32);beak.rotation.x=Math.PI/2;
    for(const s of [-1,1])ball(body,0.016,s*0.06,0.13,0.24,mats.ink);
    const wings=[];
    for(const s of [-1,1]){
      const wing=group(g,s*0.07,0.04,0);const shape=new THREE.Shape();shape.moveTo(0,0);shape.lineTo(s*0.34,0.09);shape.lineTo(s*0.75,-0.12);shape.lineTo(s*0.4,-0.2);shape.lineTo(0,-0.13);shape.closePath();
      const m=mesh(wing,new THREE.ShapeGeometry(shape),toon('#f3f3df',{side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;
      rod(wing,[s*0.48,0,0.15],[s*0.74,0,0.12],0.024,mats.dark);wings.push(wing);
      rod(body,[s*0.045,-0.08,0],[s*0.05,-0.19,0.04],0.014,mats.yellow);
    }
    mergeStatic(body);state.birds.push({g,wings,index:i});
  }
  // Harbor cat: ivory fur with warm ginger patches, whiskers and a curved tail.
  const cat=group(scene,-7.35,1.29,9.4),body=group(cat);
  ball(body,0.27,0,0.24,0,mats.white,[0.8,0.8,1.6]);ball(body,0.19,0.05,0.34,-0.09,mats.rust,[0.85,0.5,1.5]);
  for(const s of [-1,1])for(const z of [-0.24,0.24])ball(body,0.085,s*0.13,0.08,z,mats.white,[0.65,1,1.2]);
  curve(body,[[0,0.25,-0.3],[0.24,0.2,-0.55],[0.33,0.1,-0.25],[0.3,0.1,0.08]],0.05,mats.rust);
  const head=group(cat,0,0.43,0.34);ball(head,0.19,0,0,0,mats.white,[1,0.9,0.9]);
  for(const s of [-1,1]){
    const ear=mesh(head,new THREE.ConeGeometry(0.09,0.21,3),s<0?mats.rust:mats.white,s*0.12,0.16,0);ear.rotation.z=s*-0.2;
    ball(head,0.032,s*0.075,0.015,0.15,mats.leafDark,[1,0.5,0.4]);ball(head,0.009,s*0.075,0.015,0.165,mats.ink);
    for(let j=0;j<3;j++)rod(head,[s*0.075,-0.045,0.145],[s*0.26,-0.05+j*0.03,0.17],0.003,mats.silver);
  }
  ball(head,0.025,0,-0.04,0.17,mats.red,[1,0.6,0.6]);mergeStatic(body);mergeStatic(head);state.cat={g:cat,head};
  for(let i=0;i<20;i++){
    const g=group(scene);ball(g,0.12,0,0,0,i%3?mats.dark:mats.silver,[0.5,0.7,1.8]);
    const tail=mesh(g,new THREE.ConeGeometry(0.1,0.16,3),mats.teal,0,0,-0.24);tail.rotation.x=-Math.PI/2;
    mergeStatic(g);state.fish.push(g);
  }
  for(let i=0;i<20;i++){
    const g=group(scene,rand(-3.4,11.5),-1.5,rand(2,11.6));
    for(let j=0;j<4;j++){
      const h=rand(0.3,0.95),dx=rand(-0.2,0.2),dz=rand(-0.2,0.2);
      curve(g,[[dx,0,dz],[dx+0.08,h*.5,dz+0.05],[dx-0.08,h,dz+0.07]],0.025,j%2?mats.leafDark:mats.teal,8);
    }
    mergeStatic(g);state.weeds.push(g);
  }
  for(const [i,x,z] of [[0,1.8,5],[1,6.2,6.2],[2,9.3,8.7],[3,-0.5,9.4]]){
    const g=group(scene,x,0,z);cyl(g,0.23,0.3,0.3,0,0.08,0,i%2?mats.yellow:mats.red);cyl(g,0.12,0.12,0.18,0,0.31,0,mats.chalk);ring(g,0.09,0.018,0,0.5,0,mats.dark);
    curve(g,[[0,0,0],[0.15,-0.8,0.1],[0.4,-1.4,0.2]],0.012,mats.rope);mergeStatic(g);state.buoys.push({g,x,z,index:i});
  }
  // Low-cost instanced ripple rings and short warm rain strokes.
  const rippleMaterial=basic('#def4db',{transparent:true,opacity:0.44,depthWrite:false,side:THREE.DoubleSide});
  const rippleGeo=new THREE.RingGeometry(0.94,1,28);rippleGeo.rotateX(-Math.PI/2);
  const rippleCount=lowPower?36:80;state.rippleMesh=new THREE.InstancedMesh(rippleGeo,rippleMaterial,rippleCount);state.rippleMesh.frustumCulled=false;scene.add(state.rippleMesh);
  for(let i=0;i<rippleCount;i++){
    state.ripples.push(i<7?{x:-6.1+rand(-.55,.55),z:6+rand(-.23,.23),y:1.296,phase:rand(0,1),speed:rand(.4,.7)}:{x:rand(-3.7,11.7),z:rand(-5.5,11.7),y:.018,phase:rand(0,1),speed:rand(0.4,0.7)});
  }
  const rainCount=lowPower?340:950;
  for(let i=0;i<rainCount;i++)state.rainSeeds.push({x:rand(-12,12),z:rand(-12,12),y:rand(0,11),speed:rand(5.8,8),len:rand(0.09,0.2)});
  const rainGeo=new THREE.BufferGeometry();rainGeo.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(rainCount*6),3));
  state.rain=new THREE.LineSegments(rainGeo,new THREE.LineBasicMaterial({color:'#fff2bd',transparent:true,opacity:0.43,depthWrite:false}));state.rain.frustumCulled=false;scene.add(state.rain);
  const foamGeo=new THREE.PlaneGeometry(1,1);foamGeo.rotateX(-Math.PI/2);
  state.foamMesh=new THREE.InstancedMesh(foamGeo,mats.foam,100);state.foamMesh.frustumCulled=false;scene.add(state.foamMesh);
  for(let i=0;i<100;i++)state.foam.push({x:rand(9.5,11.7),z:rand(-4.8,1.9),phase:rand(0,TAU)});
  state.wake=new THREE.InstancedMesh(foamGeo,mats.foam,90);state.wake.frustumCulled=false;scene.add(state.wake);
  // Individual dripping beads at umbrella tips, lamp rims and eaves.
  const dropGeo=new THREE.IcosahedronGeometry(0.025,0);state.dropMesh=new THREE.InstancedMesh(dropGeo,mats.glow,22);scene.add(state.dropMesh);
  for(let i=0;i<22;i++)state.drops.push({x:i<8?-4.65+Math.cos(i*TAU/8)*0.7:i<13?-4.8: -5.9,z:i<8?6.9+Math.sin(i*TAU/8)*0.7:i<13?-1.5: -5.4+(i-17)*0.4,y:i<8?2.6:i<13?6.05:4.8,phase:rand(0,4)});
  const rainbow=group(scene,0,0,-4);
  const colors=['#eeb49a','#ebd49b','#e9e2ac','#b9d8b0','#a4d3c7','#adc7de'];
  for(let i=0;i<6;i++){
    const arc=mesh(rainbow,new THREE.TorusGeometry(5.8-i*0.055,0.028,3,64,Math.PI),basic(colors[i],{transparent:true,opacity:0,depthWrite:false}),0,2,0);arc.rotation.z=0.12;
  }
  state.rainbow=rainbow;
  const fog=group(scene,5.5,1.65,-10.1);
  for(let i=0;i<5;i++)ball(fog,1,i*0.6-1.2,i*0.05,0,basic('#dcece4',{transparent:true,opacity:0.055,depthWrite:false}),[3,0.08,0.35]);
  state.fog=fog;
  return state;
}

const dummy=new THREE.Object3D();
const fract=x=>x-Math.floor(x);
const pulse=(t,start,length)=>t<start||t>start+length?0:Math.sin((t-start)/length*Math.PI)**2;
export function weatherAt(t){
  const phase=((t%78)+78)%78;
  return {wind:pulse(phase,15,11),cloud:pulse(phase,27,12),rain:0.4+0.6*(1-pulse(phase,32,20)),rainbow:pulse(phase,38,12),phase};
}

export function updateLife(state,harbor,boats,t,camera,near,exporting){
  const weather=weatherAt(t),{wind,cloud,rain}=weather;
  const moving=harbor.moving;
  moving.trees.forEach((g,i)=>{const gust=pulse(weather.phase,17+i*0.05,8);g.rotation.z=Math.sin(t*1.1+i)*(.009+gust*.035);g.rotation.x=Math.sin(t*.8+i)*.008;});
  moving.flags.forEach((g,i)=>{if(i===0)g.rotation.z=-1.15+Math.sin(t*2.3)*(.04+wind*.16);else{const a=g.geometry.attributes.position;for(let j=0;j<a.count;j++){const x=a.getX(j);a.setZ(j,Math.sin(t*3+x*5)*(.025+wind*.1)*(x+.4));}a.needsUpdate=true;}});
  moving.nets.forEach((g,i)=>{g.rotation.x=Math.sin(t*1.2+i)*(.006+pulse(weather.phase,16.5,9)*.028);});
  moving.beams.forEach(g=>{g.material.opacity=.045*(1-cloud*.75);});
  moving.caustics.forEach((g,i)=>{g.scale.x=1+Math.sin(t*.8+i)*.2;g.rotation.y=Math.sin(t*.4+i)*.1;});
  moving.lighthouse.material.color.set(cloud>.83?'#fff6bb':'#d8c89b');moving.lighthouse.scale.setScalar(cloud>.83?.264:.22);
  state.fog.position.x=5.5+Math.sin(t*.04)*.65;
  state.rainbow.children.forEach(m=>{m.material.opacity=weather.rainbow*.13;});
  if(!exporting){
    if(near>.25&&state.startleAt==null)state.startleAt=t;
    if(near<=.25)state.startleAt=null;
  }
  // Different birds alternate resting, gliding, and brief wingbeats.
  state.birds.forEach(({g,wings,index:i})=>{
    const resting=(i===0&&((t%48)<19))||(i===1&&((t%57)<27))||(i===2&&t%63>43);
    const startled=exporting ? i===0&&t>=15.8&&t<22 : near>.25;
    if(resting&&!startled){g.position.set(i===0?-4.45:i===1?2.65:4.1,i===0?1.96:i===1?2.45:.14+Math.sin(t)*.02,i===0?8.4:i===1?-3.9:3.2);g.rotation.set(0,i===0?.5:1.7,0);wings.forEach((w,s)=>{w.rotation.z=(s===0?1:-1)*1.25;});}
    else{
      const phase=t*(.14+i*.012)+i*1.7,r=4.6+i*.47;
      const dive=(i===3||i===4)?Math.pow(Math.max(0,Math.sin(t*.16+i)),8)*3.9:0;
      g.position.set(2+Math.cos(phase)*r,5.5+i*.27+Math.sin(phase*1.8)*.6-dive,2+Math.sin(phase)*r*.72);
      const takeoff=exporting&&i===0&&t>=15.8&&t<22?t-15.8:!exporting&&state.startleAt!=null&&i<2?t-state.startleAt:-1;
      if(takeoff>=0&&takeoff<3.5){
        const u=takeoff/3.5,f=u*u*(3-2*u),rest=vec(i===0?-4.45:2.65,i===0?1.96:2.45,i===0?8.4:-3.9);
        g.position.lerpVectors(rest,g.position,f);
      }
      g.rotation.set(0,-phase-Math.PI/2,Math.sin(phase)*.12);
      const flap=Math.sin(t*(4.3+i*.11)+i)*(.1+Math.pow(Math.max(0,Math.sin(t*.55+i)),8)*.55);
      wings.forEach((w,s)=>{w.rotation.z=(s===0?-1:1)*flap;});
    }
  });
  const cat=state.cat;
  const cphase=weather.phase;
  if(cphase>36&&cphase<50){
    const u=(cphase-36)/14,cycle=Math.floor(t/78),side=Math.sin(cycle*7.13)*.6;
    cat.g.position.set(-7.35+Math.sin(u*Math.PI)*(1.9+side),1.29,9.4-Math.sin(u*Math.PI)*3.25);
    cat.g.rotation.y=u<.5?2.6:-.55;cat.g.position.y+=Math.sin(t*12)*.012;
  }else{cat.g.position.set(-7.35,1.29,9.4);cat.g.rotation.y=.4;}
  const catDistance=camera.position.distanceTo(cat.g.position);
  if(catDistance<9){const v=camera.position.clone().sub(cat.g.position);cat.head.rotation.y=THREE.MathUtils.clamp(Math.atan2(v.x,v.z)-cat.g.rotation.y,-.7,.7);cat.head.rotation.x=-.18;}else{cat.head.rotation.y=Math.sin(t*.3)*.08;cat.head.rotation.x=.06;}
  state.fish.forEach((g,i)=>{
    const a=t*.25+i*2.4,scatter=near*(.4+.6*Math.sin(t*.6+i)**2);
    g.position.set(3.8+Math.cos(a*.4+i*.3)*(2+i*.06+scatter*2),-.9+Math.sin(a*1.2)*.22,7.4+Math.sin(a*.6+i*.4)*(1.5+scatter*1.7));
    g.rotation.y=Math.atan2(-Math.sin(a*.4+i*.3)*.4,Math.cos(a*.6+i*.4)*.6);g.rotation.z=Math.sin(t*4+i)*.05;
  });
  state.weeds.forEach((g,i)=>{g.rotation.z=Math.sin(t*.85+i*.7)*.1;g.rotation.x=Math.sin(t*.61+i)*.07;});
  state.buoys.forEach(({g,index:i})=>{const wake=boats.travelling?Math.sin(t*2.5-i*1.8)*Math.max(0,1-Math.abs(boats.departPhase-11-i*1.7)/5)*.13:0;g.position.y=.06+Math.sin(t*.9+i)*.055+wake;g.rotation.z=Math.sin(t*1.05+i)*.08+wake;});
  state.ripples.forEach((r,i)=>{
    const f=fract(t*r.speed+r.phase),scale=.035+f*.34;
    dummy.position.set(r.x,r.y+Math.sin(t+r.x)*.003,r.z);dummy.scale.set(scale,1,scale*.7);dummy.rotation.set(0,0,0);dummy.updateMatrix();state.rippleMesh.setMatrixAt(i,dummy.matrix);state.rippleMesh.setColorAt(i,new THREE.Color().setRGB(.62+.3*(1-f),.77+.2*(1-f),.68+.25*(1-f)));
  });state.rippleMesh.instanceMatrix.needsUpdate=true;state.rippleMesh.instanceColor.needsUpdate=true;
  const rainPos=state.rain.geometry.attributes.position;
  state.rainSeeds.forEach((r,i)=>{
    const y=11-fract((t*r.speed+r.y)/11)*11,x=r.x-(11-y)*(.11+wind*.17),z=r.z+(11-y)*.028;
    let floor=x<-4||(z<-6&&z>-10)?1.3:0;
    if(x>-10.8&&x<-5.5&&z>-8.1&&z<-2.7)floor=5.8;
    if(x>-10.4&&x<-6.6&&z>-1.1&&z<3.7)floor=4.5;
    for(let boatIndex=0;boatIndex<3;boatIndex++){
      const b=boats.boats[boatIndex];
      const dx=x-b.group.position.x,dz=z-b.group.position.z,a=b.group.rotation.y;
      const lx=Math.cos(a)*dx-Math.sin(a)*dz,lz=Math.sin(a)*dx+Math.cos(a)*dz;
      if(Math.abs(lx)<.88&&lz>-1.5&&lz<.6)floor=Math.max(floor,2.23);
    }
    if(y<floor||x<-12||i>state.rainSeeds.length*(.45+.55*rain)){rainPos.setXYZ(i*2,0,-4,0);rainPos.setXYZ(i*2+1,0,-4,0);}
    else{rainPos.setXYZ(i*2,x,y,z);rainPos.setXYZ(i*2+1,x-r.len*(.14+wind*.2),y-r.len,z+.008);}
  });rainPos.needsUpdate=true;state.rain.material.opacity=.22+rain*.28;
  state.foam.forEach((f,i)=>{dummy.position.set(f.x+Math.sin(t*.6+f.phase)*.08,.025,f.z+Math.sin(t*.8+f.phase)*.11);dummy.scale.set(.08+Math.sin(t*.7+f.phase)**2*.14,1,.018+Math.sin(t+f.phase)**2*.04);dummy.rotation.set(0,f.phase,0);dummy.updateMatrix();state.foamMesh.setMatrixAt(i,dummy.matrix);});state.foamMesh.instanceMatrix.needsUpdate=true;
  state.wake.visible=boats.travelling;
  if(boats.travelling){
    const boat=boats.boats[2].group;
    for(let i=0;i<90;i++){
      const f=i/90,age=f*3.7,u=THREE.MathUtils.clamp((boats.departPhase-age)/29,0,1),pos=boats.route.getPoint(u*u*(3-2*u)),dir=boats.route.getTangent(u*u*(3-2*u));
      const width=Math.sin(i*47.5)*(.15+f*.75);
      dummy.position.set(pos.x+dir.z*width,.03,pos.z-dir.x*width);dummy.scale.set(.055+f*.11,1,.035);dummy.rotation.set(0,Math.atan2(dir.x,dir.z)+Math.sin(i)*.7,0);dummy.updateMatrix();state.wake.setMatrixAt(i,dummy.matrix);
    }state.wake.instanceMatrix.needsUpdate=true;
  }
  state.drops.forEach((d,i)=>{const f=fract((t+d.phase)/3.4),fall=f<.7?0:((f-.7)/.3)**2*(d.y-1.3);dummy.position.set(d.x,d.y-fall,d.z);dummy.scale.set(.7,1.2,.7);dummy.rotation.set(0,0,0);dummy.updateMatrix();state.dropMesh.setMatrixAt(i,dummy.matrix);});state.dropMesh.instanceMatrix.needsUpdate=true;
  return weather;
}
