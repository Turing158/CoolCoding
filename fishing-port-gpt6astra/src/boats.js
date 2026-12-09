import { THREE, TAU, vec, mats, toon, basic, mesh, box, ball, cyl, rod, ring, curve, group, label, crate, lifeRing, mergeStatic } from './kit.js';

const perimeter = [[-0.68,-2],[-0.91,-1.35],[-0.88,0.8],[-0.58,1.8],[0,2.5],[0.58,1.8],[0.88,0.8],[0.91,-1.35],[0.68,-2]];

function hullBand(parent, y1, y2, scale1, scale2, mat) {
  const positions=[];
  for(let i=0;i<perimeter.length;i++){
    const a=perimeter[i],b=perimeter[(i+1)%perimeter.length];
    positions.push(a[0]*scale1,y1,a[1]*scale1,b[0]*scale1,y1,b[1]*scale1,b[0]*scale2,y2,b[1]*scale2,
      a[0]*scale1,y1,a[1]*scale1,b[0]*scale2,y2,b[1]*scale2,a[0]*scale2,y2,a[1]*scale2);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.computeVertexNormals();
  return mesh(parent,geo,mat);
}

function deck(parent,y,scale,mat){
  const positions=[];
  for(let i=0;i<perimeter.length;i++){
    const a=perimeter[i],b=perimeter[(i+1)%perimeter.length];
    positions.push(0,y,0,a[0]*scale,y,a[1]*scale,b[0]*scale,y,b[1]*scale);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.computeVertexNormals();mesh(parent,geo,mat);
}

export function createBoats(scene) {
  const boats=[];
  for(const [i,x,z,a,scale] of [[0,-1.25,-2,0.08,1],[1,2.65,-2.6,-0.06,1.05],[2,6.45,-1.8,0.08,1]]){
    const g=group(scene,x,0.08,z,a);g.scale.setScalar(scale);
    buildBoat(g,i);
    mergeStatic(g);
    boats.push({group:g,x,z,a,scale,index:i});
  }
  const skiff=group(scene,-1.7,0.02,3.2,-0.15);skiff.scale.setScalar(0.57);
  hullBand(skiff,-0.3,0.2,0.62,0.92,mats.teal);hullBand(skiff,0.2,0.56,0.92,1,mats.chalk);deck(skiff,0.25,0.88,mats.wood);
  for(const z of [-1.1,0,1])box(skiff,1.5,0.1,0.3,0,0.55,z,mats.wood,true);
  rod(skiff,[-0.8,0.7,-1.7],[0.45,0.7,1.9],0.045,mats.wood);
  box(skiff,0.3,0.7,0.35,0,0.3,-2.1,mats.dark,true);
  lifeRing(skiff,0.88,0.4,0.1,0.26);crate(skiff,0,0.27,-0.5,true);
  mergeStatic(skiff);boats.push({group:skiff,x:-1.7,z:3.2,a:-0.15,scale:0.57,index:3});
  const moorings=[];
  for(const b of boats){
    const start=b.index<3?vec(b.x,1.65,-6.4):vec(-4.45,1.65,3.1);
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(25*3),3));
    const line=new THREE.Line(geometry,new THREE.LineBasicMaterial({color:'#8b7752'}));scene.add(line);moorings.push({line,start,boat:b});
  }
  const distant=group(scene,-1,0.02,-11.5,Math.PI/2);distant.scale.setScalar(.2);
  hullBand(distant,-.4,.15,.6,.95,mats.blue);hullBand(distant,.15,.6,.95,1,mats.white);deck(distant,.4,.9,mats.chalk);
  box(distant,1.3,1.2,1.5,0,1.1,-.4,mats.chalk);box(distant,1.4,.09,1.7,0,1.75,-.4,mats.red);
  box(distant,.014,.5,1.25,0.66,1.35,-.4,mats.dark);box(distant,1.2,.5,.02,0,1.35,.36,mats.dark);
  rod(distant,[0,1.7,-.5],[0,3.3,-.5],.035,mats.dark);mergeStatic(distant);
  return {boats,moorings,distant};
}

function buildBoat(g,index){
  const accent=[mats.teal,mats.blue,mats.red][index];
  hullBand(g,-0.42,-0.04,0.55,0.86,mats.dark);
  hullBand(g,-0.04,0.15,0.86,0.93,accent);
  hullBand(g,0.15,0.62,0.93,1,mats.chalk);
  hullBand(g,0.62,0.69,1,1.015,mats.dark);
  deck(g,0.4,0.89,mats.edge);
  for(let i=0;i<perimeter.length;i++){
    const a=perimeter[i],b=perimeter[(i+1)%perimeter.length];
    rod(g,[a[0],0.72,a[1]],[b[0],0.72,b[1]],0.035,mats.white);
  }
  // Bow rail, open deck and neatly coiled lines.
  for(const s of [-1,1]){
    for(const [x,z] of [[0.87,0.7],[0.58,1.8],[0.05,2.4]])rod(g,[s*x,0.7,z],[s*x,1.12,z],0.018,mats.metal);
    curve(g,[[s*0.87,1.12,0.7],[s*0.58,1.12,1.8],[0,1.12,2.5]],0.022,mats.metal,16);
    for(const z of [-1.5,0.45]){
      ring(g,0.23,0.075,s*0.93,0.38,z,mats.tire,[0,Math.PI/2,0]);
      curve(g,[[s*0.87,0.88,z],[s*1.01,0.65,z],[s*0.98,0.5,z]],0.018,mats.rope,8);
    }
    for(const z of [-1.7,-0.8,1.2])box(g,0.012,0.08,0.07,s*0.9,0.48,z,mats.rust);
  }
  for(let i=0;i<4;i++)ring(g,0.12+i*0.035,0.017,0,0.46,1.6,mats.rope,[Math.PI/2,0,0]);
  box(g,0.9,0.13,0.7,0,0.5,0.9,mats.white,true);
  box(g,0.15,0.06,0.04,0,0.57,1.26,mats.metal);
  // Wheelhouse: solid lower walls and mullions, transparent upper windows.
  const cabin=group(g,0,0.43,-0.45);
  box(cabin,1.45,0.07,1.7,0,0.035,0,mats.wood);
  box(cabin,1.45,0.68,0.07,0,0.37,0.85,mats.chalk,true);
  box(cabin,1.45,0.68,0.07,0,0.37,-0.85,mats.chalk,true);
  box(cabin,0.07,0.7,1.7,-0.72,0.37,0,mats.chalk,true);
  // Starboard doorway is a genuine gap. Its door is swung outward.
  box(cabin,0.07,0.68,0.55,0.72,0.37,0.57,mats.chalk);
  box(cabin,0.07,0.68,0.25,0.72,0.37,-0.72,mats.chalk);
  for(const x of [-0.72,0,0.72])for(const z of [-0.85,0.85])box(cabin,0.045,0.93,0.045,x,1.13,z,mats.dark);
  for(const s of [-1,1]){
    box(cabin,1.45,0.045,0.05,0,1.58,s*0.85,mats.dark);
    box(cabin,1.38,0.8,0.015,0,1.14,s*0.85,mats.glass);
    box(cabin,0.045,1.55,0.045,s*0.72,0.8,-0.1,mats.dark);
    box(cabin,0.016,0.81,1.65,s*0.72,1.15,0,mats.glass);
    box(cabin,0.045,0.04,1.7,s*0.72,1.57,0,mats.dark);
  }
  const door=group(cabin,0.76,0,-0.58,-0.92);
  box(door,0.045,0.68,0.6,0,0.37,0.3,mats.chalk,true);box(door,0.02,0.76,0.6,0,1.1,0.3,mats.glass);
  for(const z of [0,0.6])box(door,0.04,1.5,0.04,0,0.78,z,mats.dark);
  box(door,0.04,0.04,0.6,0,1.53,0.3,mats.dark);
  box(door,0.06,0.04,0.13,0.05,0.71,0.5,mats.brass);
  box(cabin,1.72,0.14,1.95,0,1.66,0,mats.chalk,true);
  box(cabin,1.75,0.04,1.97,0,1.74,0,accent);
  // Sunlit bridge: steering wheel, separate radar and fishfinder, paper charts.
  box(cabin,1.3,0.45,0.4,0,0.48,0.58,mats.teal,true);
  box(cabin,1.34,0.07,0.45,0,0.74,0.58,mats.wood);
  const wheel=group(cabin,0.26,0.95,0.3);wheel.rotation.x=0.37;
  ring(wheel,0.19,0.023,0,0,0,mats.wood);
  for(let i=0;i<6;i++){const a=i*TAU/6;rod(wheel,[0,0,0],[Math.cos(a)*0.18,Math.sin(a)*0.18,0],0.012,mats.brass);}
  cyl(cabin,0.045,0.045,0.3,0.26,0.78,0.38,mats.metal);
  label(cabin,'',0.38,0.29,-0.37,0.98,0.47,{width:256,draw(ctx,w,h){
    ctx.fillStyle='#173f3c';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#81bf8d';ctx.lineWidth=2;
    for(let i=1;i<4;i++){ctx.beginPath();ctx.arc(w/2,h/2,h*i/9,0,TAU);ctx.stroke();}
    ctx.beginPath();ctx.moveTo(w/2,h/2);ctx.lineTo(w*.8,h*.2);ctx.stroke();ctx.fillStyle='#cde0a6';for(let i=0;i<6;i++)ctx.fillRect(35+i*27,55+Math.sin(i*4)*25,4,4);
  }});
  label(cabin,'',0.23,0.23,-0.02,0.94,0.48,{width:128,draw(ctx,w,h){ctx.fillStyle='#214b55';ctx.fillRect(0,0,w,h);for(let i=0;i<12;i++){ctx.fillStyle=i%2?'#dbbd71':'#75b5ad';ctx.fillRect(i*w/12,h*(0.7+Math.sin(i)*.15),w/12,h);}ctx.fillStyle='#cbecb7';ctx.font='24px monospace';ctx.fillText('23.8m',8,30);}});
  const chart=label(cabin,'',0.52,0.37,-0.36,0.79,0.52,{width:256,draw(ctx,w,h){ctx.fillStyle='#e7dfb9';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#7ca39c';ctx.lineWidth=3;for(let j=0;j<4;j++){ctx.beginPath();for(let i=0;i<20;i++)ctx.lineTo(i*w/19,h*.2+j*25+Math.sin(i*.5)*15);ctx.stroke();}ctx.strokeStyle='#ad795a';ctx.beginPath();ctx.moveTo(40,30);ctx.lineTo(190,150);ctx.stroke();}});chart.rotation.x=-Math.PI/2;
  label(cabin,'潮 汐 表\n満潮  15:42',0.32,0.25,-0.66,1.17,-0.67,{bg:'#efe7c8'}).rotation.y=Math.PI/2;
  cyl(cabin,0.065,0.08,0.29,0.52,0.94,0.65,mats.silver);cyl(cabin,0.071,0.071,0.05,0.52,1.11,0.65,mats.dark);
  cyl(cabin,0.065,0.06,0.13,0.53,0.86,0.36,mats.white);ring(cabin,0.04,0.011,0.62,0.88,0.36,mats.blue,[0,Math.PI/2,0]);
  // Seat and the yellow raincoat with sleeves hanging behind it.
  cyl(cabin,0.035,0.035,0.43,0.2,0.27,-0.18,mats.metal);box(cabin,0.44,0.12,0.39,0.2,0.53,-0.18,mats.blue);box(cabin,0.44,0.4,0.08,0.2,0.75,-0.36,mats.blue);
  box(cabin,0.29,0.53,0.09,-0.4,0.88,-0.77,mats.yellow);ball(cabin,0.15,-0.4,1.21,-0.76,mats.yellow,[1,1,0.5]);
  for(const s of [-1,1])rod(cabin,[-0.4+s*0.11,1.08,-0.76],[-0.4+s*0.24,0.76,-0.75],0.065,mats.yellow);
  label(cabin,'海上安全',0.13,0.23,0.62,1.22,0.88,{bg:'#cf835e',fg:'#f8e7bd'});
  label(cabin,'大漁！',0.23,0.17,-0.38,1.32,-0.79,{bg:'#9ab7a6',fg:'#fff0ca'});
  // Roof fittings, antennae and a lightweight aft sun canopy.
  cyl(g,0.2,0.24,0.18,0.15,2.35,-0.5,mats.white);ball(g,0.22,0.15,2.47,-0.5,mats.white,[1,0.65,1]);
  rod(g,[-0.46,2.2,-0.95],[-0.46,3.85,-0.95],0.028,mats.dark);
  rod(g,[-0.46,3.42,-0.95],[0.45,3.42,-0.95],0.025,mats.metal);
  rod(g,[0.52,2.15,-0.8],[0.56,3.34,-0.9],0.012,mats.silver);
  ball(g,0.065,-0.46,3.88,-0.95,mats.red);
  for(const x of [-0.75,0.75]){rod(g,[x,0.6,-1.8],[x,2.02,-1.8],0.024,mats.metal);rod(g,[x,2.02,-1.8],[x,2.05,-0.9],0.025,mats.metal);}
  box(g,1.6,0.045,0.95,0,2.02,-1.55,mats.white);
  lifeRing(g,0,1.4,-1.34,0.26);
  lifeRing(g,0.78,1.25,-0.9,0.24);
  crate(g,-0.38,0.42,-1.65,true,0.7);
  const name=['凪 丸','青 葉 丸','陽 だ ま り'][index];
  const nameplate=label(g,name,1.12,0.23,0.895,0.45,0.35,{bg:'#ecebdd',fg:'#335e6b'});nameplate.rotation.y=Math.PI/2;
  label(g,'SE 0'+(index+1),0.75,0.18,0,0.37,-2.015,{bg:'#efeddb',fg:'#497f8c'}).rotation.y=Math.PI;
}

export function updateBoats(state,t,wind) {
  const departPhase=((t-40)%92+92)%92;
  const travel=departPhase<29;
  for(const b of state.boats){
    let x=b.x,z=b.z,a=b.a;
    if(b.index===2 && travel){
      const u=departPhase/29;
      // A closed, eased harbor circuit around the seaward end of the pier.
      const path=[vec(6.45,0,-1.8),vec(6.3,0,3.8),vec(8.1,0,7.7),vec(10.1,0,5.4),vec(7.3,0,2.8),vec(6.45,0,-1.8)];
      const spline=state.route||(state.route=new THREE.CatmullRomCurve3(path,false,'catmullrom',0.25));
      const eased=u*u*(3-2*u),pos=spline.getPoint(eased),dir=spline.getTangent(eased);
      x=pos.x;z=pos.z;a=Math.atan2(dir.x,dir.z);
      const blend=Math.min(1,u*12,(1-u)*12);a=b.a+(Math.atan2(Math.sin(a-b.a),Math.cos(a-b.a)))*blend;
    }
    b.group.position.set(x,0.06+Math.sin(t*0.81+b.index*2.4)*0.035,z);
    const wake=travel&&b.index!==2?Math.sin(t*2.6-b.index*1.8)*Math.max(0,1-Math.abs(departPhase-12-b.index*2.2)/4)*.038:0;
    b.group.rotation.set(Math.sin(t*0.65+b.index)*0.012,a,Math.sin(t*0.91+b.index*1.7)*0.018+wind*0.009+wake);
  }
  for(const rope of state.moorings){
    const {boat,line,start}=rope;
    line.visible=!(boat.index===2&&travel);
    const end=vec(-0.15,0.75,-1.8).multiplyScalar(boat.scale).applyEuler(boat.group.rotation).add(boat.group.position);
    const points=line.geometry.attributes.position;
    for(let i=0;i<25;i++){const f=i/24;points.setXYZ(i,THREE.MathUtils.lerp(start.x,end.x,f),THREE.MathUtils.lerp(start.y,end.y,f)-Math.sin(f*Math.PI)*(0.16+0.035*Math.sin(t+boat.index)),THREE.MathUtils.lerp(start.z,end.z,f));}
    points.needsUpdate=true;
  }
  state.travelling=travel;state.departPhase=departPhase;
  state.distant.position.x=-2.3+((t*.12)%13.3);
  state.distant.position.y=.02+Math.sin(t*1.4)*.015;
}
