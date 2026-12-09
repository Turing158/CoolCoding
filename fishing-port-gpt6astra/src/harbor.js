import { THREE, TAU, vec, rand, mats, toon, basic, mesh, box, ball, cyl, rod, ring, curve, group, label, crate, lifeRing, roof, mergeStatic } from './kit.js';

export function createHarbor(scene) {
  const terrain = group(scene);
  const moving = { trees: [], flags: [], nets: [], beams: [], caustics: [], buoys: [] };
  box(terrain, 24.2, 0.45, 24.2, 0, -1.98, 0, mats.dark, true);
  box(terrain, 24, 0.18, 24, 0, -1.66, 0, mats.sand);
  box(terrain, 7.9, 2.7, 24, -8.05, -0.23, 0, mats.concrete);
  box(terrain, 16.1, 2.7, 4, 3.95, -0.23, -8, mats.concrete);
  box(terrain, 8, 0.16, 24, -8, 1.19, 0, mats.edge, true);
  box(terrain, 16, 0.16, 4, 4, 1.19, -8, mats.edge, true);

  // Concrete blocks, seams, tide stains and shell colonies are modeled, not images.
  for (let row = 0; row < 6; row++) {
    const y = -1.35 + row * 0.43;
    for (let j = 0; j < 23; j++) {
      const z = -5.55 + j * 0.76;
      const m = row < 2 ? mats.dark : row < 4 ? mats.stone : mats.concrete;
      box(terrain, 0.09 + rand(0, 0.06), 0.405, 0.73, -4.01, y, z, m, row > 3);
    }
    for (let j = 0; j < 21; j++) box(terrain, 0.75, 0.405, 0.1, -3.6 + j * 0.75, y, -5.99, row < 3 ? mats.stone : mats.concrete, row > 3);
  }
  for (let i = 0; i < 100; i++) {
    const y = rand(-0.9, 0.3), z = rand(-5.5, 11.6);
    ball(terrain, rand(0.025, 0.075), -3.89, y, z, i % 2 ? mats.chalk : mats.stone, [0.5, 1, 1]);
  }
  for (let z = -11; z < 12; z += 2.8) box(terrain, 7.9, 0.008, 0.018, -8, 1.279, z, mats.stone);
  for (let x = -11; x < 12; x += 2.8) {
    box(terrain, 0.018, 0.008, 3.8, x, 1.28, -8, mats.stone);
    if (x < -4) box(terrain, 0.018, 0.008, 24, x, 1.28, 0, mats.stone);
  }
  for (let i = 0; i < 115; i++) {
    const x = rand(-11.8, 11.7), z = x < -4.2 ? rand(-11.7, 11.6) : rand(-9.7, -6.2);
    const m = box(terrain, rand(0.04, 0.26), 0.006, rand(0.01, 0.06), x, 1.283, z, i % 3 ? mats.concrete : mats.stone); m.rotation.y = rand(0, TAU);
  }
  // Soft, irregular puddles with a few pale reflected strokes.
  for (const [x, z, sx, sz] of [[-6.1,6,1.15,0.55],[-9,4.6,0.8,0.4],[-4.9,-3.8,0.65,0.35],[1,-8,1.1,0.4],[-6.7,9,0.9,0.4]]) {
    const p = mesh(terrain, new THREE.CircleGeometry(1, 13), mats.wet, x, 1.287, z); p.rotation.x = -Math.PI / 2; p.scale.set(sx, sz, 1);
    for (let j = 0; j < 3; j++) box(terrain, sx * rand(0.3, 0.8), 0.002, 0.018, x + rand(-0.2,0.2), 1.291, z + j * 0.12, mats.silver);
    if(x===-6.1||x===-6.7){
      const reflection=basic('#517f79',{transparent:true,opacity:.3,depthWrite:false});
      box(terrain,.035,.002,sz*1.25,x+.18,1.292,z,reflection);
      const halo=ring(terrain,.105,.014,x+.18,1.294,z-sz*.57,reflection,[Math.PI/2,0,0]);halo.scale.y=.6;
      box(terrain,.2,.002,.045,x+.18,1.292,z+sz*.5,reflection);
    }
  }
  // Deliberately narrow painted curb: the warning stripes belong to the model.
  const warning = label(terrain, '', 0.25, 17.7, -3.88, 1.43, 3, { width: 32, draw(ctx,w,h) {
    ctx.fillStyle = '#e6c66e'; ctx.fillRect(0,0,w,h); ctx.fillStyle = '#455451';
    for (let y = -w * 2; y < h; y += w * 2.6) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(w,y+w); ctx.lineTo(w,y+w*2.1); ctx.lineTo(0,y+w*1.1); ctx.fill(); }
  } }); warning.rotation.x = -Math.PI / 2;
  box(terrain, 0.26, 0.2, 17.7, -3.88, 1.32, 3, mats.edge);
  for (let i = 0; i < 5; i++) {
    box(terrain, 0.38, 0.23, 2.3, -3.75 + i * 0.34, 1.12 - i * 0.23, 5.4, mats.concrete, true);
  }
  box(terrain, 1.9, 0.24, 2.8, -2.75, 0.1, 5.4, mats.edge, true);
  for (const z of [-4.6, -0.4, 3.1, 8.4, 10.5]) bollard(terrain,-4.45,1.28,z);
  for (const x of [-1.8,2.3,6.3,9.3]) bollard(terrain,x,1.28,-6.4);
  for (const z of [1.5, 8.9]) {
    for (const dz of [-0.31,0.31]) rod(terrain,[-3.77,-1,z+dz],[-3.77,1.6,z+dz],0.045,mats.rust);
    for (let y = -0.9; y < 1.6; y += 0.3) rod(terrain,[-3.7,y,z-0.31],[-3.7,y,z+0.31],0.035,mats.rust);
    ring(terrain,0.16,0.035,-3.78,0.8,z+0.7,mats.rust,[0,Math.PI/2,0]);
  }
  for (const z of [-2,2.2,7.5]) {
    ring(terrain,0.34,0.1,-3.74,0.25,z,mats.tire,[0,Math.PI/2,0]);
    curve(terrain,[[-4.35,1.5,z],[-3.8,1.1,z],[-3.69,0.5,z]],0.025,mats.rope);
  }

  createWarehouse(terrain, moving);
  createWaitingRoom(terrain, moving);
  createDockProps(terrain, moving);
  createHill(terrain, moving);
  createBreakwater(terrain, moving);
  // A sunken tire, anchor and chain below the clear front cutaway.
  ring(terrain,0.67,0.17,4,-1.46,8.5,mats.tire,[Math.PI/2+0.22,0,0]);
  const anchor = group(terrain,7.6,-1.38,8.9,0.5);
  rod(anchor,[0,0,0],[0,0,1.4],0.065,mats.rust);
  rod(anchor,[-0.7,0,0.9],[0.7,0,0.9],0.06,mats.rust);
  curve(anchor,[[-0.72,0,0.75],[-0.55,0,1.4],[0,0,1.6],[0.55,0,1.4],[0.72,0,0.75]],0.07,mats.rust);
  for (let i = 0; i < 23; i++) ring(terrain,0.085,0.025,7.6-i*0.12,-1.45+Math.sin(i)*0.015,8.9-i*0.04,mats.rust,[Math.PI/2,i%2*Math.PI/2,0]);
  for (let i = 0; i < 140; i++) {
    const x = rand(-3.7,11.7), z = rand(-5.6,11.7);
    const r = rand(0.05,0.21); ball(terrain,r,x,-1.47,z,i%4 ? mats.stone : mats.chalk,[1.3,0.5,1]);
  }
  mergeStatic(terrain);
  return { terrain, moving };
}

function bollard(p,x,y,z) {
  box(p,0.55,0.09,0.5,x,y+0.045,z,mats.ink,true);
  cyl(p,0.13,0.19,0.43,x,y+0.27,z,mats.tire);
  const cap = cyl(p,0.12,0.12,0.54,x,y+0.46,z,mats.tire); cap.rotation.z = Math.PI/2;
  for (let i = 0; i < 3; i++) ring(p,0.175,0.025,x,y+0.14+i*0.05,z,mats.rope,[Math.PI/2,0,0]);
}

function createWarehouse(p, moving) {
  const g = group(p,-8.2,1.28,-5.4,Math.PI/2);
  const w = 5, d = 4.8, h = 3.5;
  box(g,w,0.13,d,0,0.06,0,mats.stone);
  box(g,w,h,0.13,0,h/2,-d/2,mats.wall,true);
  for (const s of [-1,1]) {
    box(g,0.15,2.75,d,s*w/2,1.375,0,mats.wall,true);
    box(g,0.15,0.36,d,s*w/2,3.33,0,mats.wall);
    for (let z = -2.2; z <= 2.3; z += 0.65) rod(g,[s*2.58,0,z],[s*2.58,2.75,z],0.022,mats.concrete);
    box(g,0.04,0.43,d-0.35,s*2.5,2.96,0,mats.glass);
    for (let z=-2;z<2.2;z+=0.8) box(g,0.18,0.48,0.055,s*2.5,2.96,z,mats.dark);
  }
  // An actual open loading bay, with the rolled shutter above eye level.
  for (const s of [-1,1]) box(g,0.55,h,0.18,s*2.22,h/2,2.4,mats.wall,true);
  box(g,4.1,1.08,0.17,0,2.96,2.4,mats.metal,true);
  for (let y=2.43;y<3.5;y+=0.09) box(g,4.1,0.025,0.022,0,y,2.5,mats.stone);
  for (const s of [-1,1]) box(g,0.11,2.5,0.25,s*1.97,1.25,2.42,mats.dark);
  roof(g,5.15,5.05,3.53,mats.roof,1.0);
  label(g,'晴 雨 港 漁 業 協 同 組 合',4.45,0.45,0,3.76,2.73,{bg:'#d9dfc8',fg:'#33585c'});
  label(g,'水揚げ場  02',1.55,0.36,-1.2,2.18,2.52,{bg:'#eee4c2'});
  // Interior: each object is visible through the half-open shutter.
  for (let x=-1.5;x<1.7;x+=0.82) for (let i=0;i<3;i++) crate(g,x,0.13+i*0.33,-1.5,(i+Math.round(x))%3===0);
  box(g,1.35,0.95,0.8,1.48,0.6,-0.2,mats.chalk,true);
  box(g,1.42,0.09,0.87,1.48,1.12,-0.2,mats.silver,true);
  box(g,0.3,0.08,0.035,1.48,0.91,0.23,mats.dark);
  box(g,0.9,0.2,0.75,-1.1,0.28,0.35,mats.blue,true);
  box(g,0.76,0.08,0.63,-1.1,0.42,0.35,mats.silver);
  rod(g,[-1.1,0.5,0.15],[-1.1,1.3,0.15],0.04,mats.metal);
  label(g,'0.00 kg',0.5,0.24,-1.1,1.3,0.2,{bg:'#304c48',fg:'#cee2ac'});
  label(g,'本日の水揚げ\n鯵   ¥ 480\n鯖   ¥ 620\n鯛   ¥ 1,200',1.55,1.15,-0.15,2.04,-2.3,{bg:'#315550',fg:'#dce1c0'});
  for (const x of [-1.85,-1.55]) {
    cyl(g,0.1,0.1,0.42,x,1.7,-2.18,mats.yellow);
    box(g,0.18,0.13,0.3,x,1.48,-2.08,mats.yellow);
    rod(g,[x,1.95,-2.25],[x,2.05,-2.25],0.025,mats.rust);
  }
  for (let i=0;i<22;i++) {
    const ice = box(g,rand(0.05,0.14),0.07,rand(0.06,0.16),rand(-1.5,1.7),0.18,rand(0.5,2),mats.silver); ice.rotation.y=rand(0,TAU);
  }
  const wet = mesh(g,new THREE.CircleGeometry(1,12),mats.wet,0.15,0.14,1); wet.rotation.x=-Math.PI/2; wet.scale.set(1.3,0.6,1);
  for (const x of [-1.2,0.8]) {
    rod(g,[x,3.45,0],[x,3.05,0],0.022,mats.ink); cyl(g,0.12,0.24,0.12,x,3,0,mats.dark); cyl(g,0.17,0.17,0.02,x,2.93,0,mats.glow);
  }
  for (let i=0;i<3;i++) {
    const beamMat = basic('#ffe8b1',{transparent:true,opacity:0.045,depthWrite:false,side:THREE.DoubleSide});
    const beam = mesh(g,new THREE.ConeGeometry(0.65,3.2,4,1,true),beamMat,-1.4+i*1.2,1.7,-0.6); beam.rotation.z=0.43; moving.beams.push(beam);
  }
  const causticMat=basic('#d9f2ce',{transparent:true,opacity:0.2,depthWrite:false});
  for (let i=0;i<10;i++) { const m=box(g,rand(0.25,0.7),0.012,0.06,rand(-1.8,1.8),3.45,rand(-2,2),causticMat); moving.caustics.push(m); }
  // Exterior drainpipes and a tiny weathered electricity cabinet.
  rod(g,[-2.7,0.1,2.38],[-2.7,3.6,2.38],0.055,mats.rust);
  box(g,0.45,0.65,0.22,-2.24,1.3,2.58,mats.teal,true);
}

function createWaitingRoom(p,moving) {
  const g=group(p,-8.5,1.28,1.3,Math.PI/2);
  const w=4.3,d=3.3,h=2.8;
  box(g,w,0.15,d,0,0.075,0,mats.wood,true);
  box(g,w,h,0.12,0,h/2,-d/2,mats.wall,true);
  box(g,0.12,h,d,-w/2,h/2,0,mats.wall,true);
  // Glass extends to the floor; the clear material keeps every prop readable.
  box(g,w,0.14,0.14,0,0.15,d/2,mats.teal);
  box(g,w,0.16,0.16,0,h,d/2,mats.teal);
  for (const x of [-2.1,-0.7,0.7,2.1]) box(g,0.075,h,0.08,x,h/2,d/2,mats.teal);
  for (const x of [-1.4,0,1.4]) box(g,1.32,h-0.2,0.015,x,h/2,d/2,mats.glass);
  box(g,0.015,h-0.2,d,2.15,h/2,0,mats.glass);
  for (const z of [-1.65,0,1.65]) box(g,0.07,h,0.07,2.15,h/2,z,mats.teal);
  roof(g,4.6,3.7,2.87,mats.red,0.55);
  label(g,'晴雨港 待合室',2.8,0.4,0,2.63,1.73,{bg:'#e7e7cd'});
  for (const x of [-1.28,0.65]) {
    for (let j=0;j<4;j++) box(g,1.5,0.08,0.12,x,0.65,-0.4+j*0.14,mats.wood);
    for (let j=0;j<3;j++) box(g,1.5,0.1,0.07,x,0.92+j*0.15,-0.53,mats.wood);
    for (const s of [-0.55,0.55]) { rod(g,[x+s,0.15,-0.4],[x+s,1.3,-0.53],0.035,mats.dark); rod(g,[x+s,0.15,0.1],[x+s,0.65,0.1],0.035,mats.dark); }
  }
  label(g,'航 路 時 刻 表\n青島   08:10   10:30\n小浜   13:40   16:20\n最終便     18:05',1.45,1.1,-0.95,1.95,-1.57,{bg:'#e6ddbb',fg:'#637a77'});
  const clock=group(g,0.8,2.18,-1.53); clock.rotation.z=0.09;
  ring(clock,0.28,0.03,0,0,0,mats.wood);
  const face=mesh(clock,new THREE.CircleGeometry(0.26,32),mats.white);
  for(let i=0;i<12;i++){const a=i*TAU/12;rod(clock,[Math.sin(a)*0.215,Math.cos(a)*0.215,0.012],[Math.sin(a)*0.238,Math.cos(a)*0.238,0.012],0.009,mats.dark);}
  rod(clock,[0,0,0.02],[0.12,0.06,0.02],0.013,mats.dark);rod(clock,[0,0,0.02],[-0.06,0.18,0.02],0.009,mats.dark);
  box(g,0.74,0.07,0.65,1.65,1.07,-0.95,mats.wood);
  for(const x of [1.4,1.9])for(const z of [-1.2,-0.7])rod(g,[x,0.15,z],[x,1.07,z],0.035,mats.dark);
  box(g,0.55,0.31,0.2,1.64,1.28,-1.08,mats.rust,true);
  ring(g,0.09,0.018,1.5,1.29,-0.97,mats.ink);
  label(g,'FM  76.8',0.21,0.08,1.77,1.36,-0.967,{bg:'#d8c892'});
  rod(g,[1.85,1.45,-1.08],[1.97,2.02,-1.15],0.009,mats.silver);
  cyl(g,0.1,0.13,0.28,1.65,1.26,-0.7,mats.silver);ring(g,0.09,0.015,1.79,1.3,-0.7,mats.dark,[0,Math.PI/2,0]);
  cyl(g,0.24,0.17,0.35,-1.86,0.3,1.12,mats.rust);
  for(let i=0;i<8;i++){const a=i*2.4;curve(g,[[-1.86,0.4,1.12],[-1.86+Math.cos(a)*0.2,0.9,1.12+Math.sin(a)*0.2],[-1.86+Math.cos(a)*0.4,0.45,1.12+Math.sin(a)*0.4]],0.02,mats.leafDark);ball(g,0.14,-1.86+Math.cos(a)*0.25,0.73,1.12+Math.sin(a)*0.25,mats.leaf,[1,0.5,1.7]);}
  const refl=box(g,1.4,0.015,0.4,0,2.75,0,mats.foam);moving.caustics.push(refl);
}

function createDockProps(p,moving) {
  for(const [x,z] of [[-4.8,-1.5],[-4.9,8.5],[3,-7.1]]) createLamp(p,x,z);
  curve(p,[[-4.8,6.4,-1.5],[-4.3,5.8,3.5],[-4.9,6.4,8.5]],0.018,mats.ink);
  curve(p,[[-4.8,6.4,-1.5],[-0.5,5.8,-4],[3,6.4,-7.1]],0.017,mats.ink);
  const vending=group(p,-5.6,1.28,-1.7,Math.PI/2);
  box(vending,0.9,1.9,0.75,0,0.95,0,mats.red,true);
  label(vending,'つめたい',0.75,0.21,0,1.67,0.383,{bg:'#fbebbc',fg:'#4e7a76'});
  box(vending,0.7,1.05,0.02,0,1.04,0.39,mats.dark);
  for(let y=0;y<3;y++)for(let x=0;x<4;x++){cyl(vending,0.045,0.045,0.16,-0.255+x*0.17,0.75+y*0.3,0.42,[mats.white,mats.yellow,mats.blue,mats.teal][x]);box(vending,0.075,0.025,0.03,-0.255+x*0.17,0.62+y*0.3,0.43,mats.glow);}
  box(vending,0.5,0.15,0.025,0,0.27,0.385,mats.ink);
  box(vending,1.2,0.08,1.15,0,2.04,0.13,mats.rust,true);
  for (let i=0;i<6;i++) crate(p,-5.05-(i%2)*0.79,1.28+Math.floor(i/2)*0.33,-2.9,i%3===0);
  for (let i=0;i<6;i++) crate(p,-10.9+(i%2)*0.8,1.28+Math.floor(i/2)*0.33,5,i%2===0);
  // Net drying rack, with explicit knotted diamond mesh and float line.
  const ng=group(p,-9.3,1.28,6.5); ng.userData.dynamic=true; moving.nets.push(ng);
  for(const x of [-1.2,1.2])rod(ng,[x,0,0],[x,2.65,0],0.045,mats.rust);
  rod(ng,[-1.35,2.6,0],[1.35,2.6,0],0.04,mats.rust);
  for(let x=-1.1;x<1.2;x+=0.17)curve(ng,[[x,2.55,0],[x,1.6,0.14],[x,0.6,0.07]],0.009,mats.dark,8);
  for(let y=0.6;y<2.5;y+=0.16)curve(ng,[[-1.1,y,0.05],[0,y-0.12,0.2],[1.1,y,0.05]],0.009,mats.dark,12);
  curve(ng,[[-1.2,2.6,0.08],[0,2.15,0.15],[1.2,2.6,0.08]],0.025,mats.rope);
  for(let i=0;i<9;i++){const x=-1.1+i*0.275;ball(ng,0.09,x,2.15+0.37*x*x,0.15,i%2?mats.white:mats.red);}
  mergeStatic(ng);
  // Slipway and upturned wooden dinghy, leaving a refuge below its rim.
  const slip=box(p,3.1,0.18,4,-7.4,1.2,10,mats.concrete,true);slip.rotation.x=-0.1;
  for(const x of [-8.4,-6.4])rod(p,[x,1.3,8],[x,0.92,11.9],0.055,mats.rust);
  const dinghy=group(p,-7.4,1.98,9.5,0.15);
  const hullOutline=[[-.65,-1.45],[-.86,-.7],[-.84,.55],[-.58,1.3],[0,1.68],[.58,1.3],[.84,.55],[.86,-.7],[.65,-1.45]];
  const hullPositions=[];
  for(const [lower,upper,s1,s2] of [[0,.4,1,.8],[.4,.68,.8,.48],[.68,.76,.48,0]]){
    for(let i=0;i<hullOutline.length;i++){
      const a=hullOutline[i],b=hullOutline[(i+1)%hullOutline.length];
      hullPositions.push(a[0]*s1,lower,a[1],b[0]*s1,lower,b[1],b[0]*s2,upper,b[1],a[0]*s1,lower,a[1],b[0]*s2,upper,b[1],a[0]*s2,upper,a[1]);
      if(s2>0)rod(dinghy,[a[0]*s2,upper+.012,a[1]],[b[0]*s2,upper+.012,b[1]],.014,mats.rust);
    }
  }
  const hullGeometry=new THREE.BufferGeometry();hullGeometry.setAttribute('position',new THREE.Float32BufferAttribute(hullPositions,3));hullGeometry.computeVertexNormals();
  mesh(dinghy,hullGeometry,toon('#a98d61',{side:THREE.DoubleSide}));
  rod(dinghy,[0,.81,-1.45],[0,.81,1.62],.05,mats.rust);
  for(const z of [-1.1,1.1])for(const x of [-.65,.65])box(dinghy,.2,.7,.25,x,-.35,z,mats.wood);
  // Two instrument cases, hinges, latches, handles and seams.
  for(const [x,z,a] of [[-5.4,5.6,0.16],[-6.3,5.9,0.1]]){
    const c=group(p,x,1.4,z,a);box(c,0.56,0.23,1.45,0,0,0,mats.silver,true);box(c,0.58,0.025,1.47,0,0.01,0,mats.dark);
    for(const zz of [-0.43,0.43]){box(c,0.06,0.1,0.12,0.29,0.035,zz,mats.brass);box(c,0.04,0.06,0.12,-0.29,0.025,zz,mats.dark);}
    curve(c,[[0.29,0,-0.14],[0.42,0.03,-0.14],[0.42,0.03,0.14],[0.29,0,0.14]],0.025,mats.ink,8);
  }
  createUmbrella(p);
  // Hand winch and a compact articulated crane.
  const winch=group(p,-5.2,1.28,3.3);
  box(winch,0.85,0.12,0.7,0,0.06,0,mats.dark);for(const x of [-0.3,0.3])box(winch,0.08,0.7,0.5,x,0.44,0,mats.rust);
  const drum=cyl(winch,0.26,0.26,0.57,0,0.62,0,mats.rope);drum.rotation.z=Math.PI/2;
  for(const x of [-0.28,0.28]){const r=cyl(winch,0.35,0.35,0.06,x,0.62,0,mats.rust);r.rotation.z=Math.PI/2;}
  rod(winch,[0.4,0.62,0],[0.4,0.96,0],0.04,mats.rust);rod(winch,[0.4,0.96,0],[0.65,0.96,0],0.045,mats.wood);
  rod(winch,[-0.4,0.1,-0.3],[-0.4,2.1,-0.3],0.1,mats.teal);rod(winch,[-0.4,2.1,-0.3],[1.1,2.5,-0.3],0.07,mats.teal);rod(winch,[1.1,2.5,-0.3],[1.1,1.3,-0.3],0.018,mats.ink);ring(winch,0.09,0.025,1.1,1.24,-0.3,mats.rust);
  for(const [x,z] of [[-6.2,-2.8],[-5.8,4.4]]){cyl(p,0.2,0.16,0.38,x,1.47,z,mats.blue);ring(p,0.2,0.014,x,1.65,z,mats.silver,[Math.PI/2,0,0]);rod(p,[x+0.1,1.3,z],[x-0.2,3,z-0.25],0.025,mats.wood);ring(p,0.26,0.025,x-0.22,3.14,z-0.27,mats.metal);}
  for(const [x,z] of [[-4.7,10.8],[5,-7.1]]){
    rod(p,[x,1.3,z],[x,2.6,z],0.055,mats.wood);
    label(p,'晴 雨 港\n足元注意・転落注意',1.65,0.75,x,2.55,z+0.02,{bg:'#dedcba',fg:'#496764'});
  }
  const flag=group(p,1.7,1.28,-8.8);rod(flag,[0,0,0],[0,4.3,0],0.04,mats.silver);
  const sock=group(flag,0,4,0);sock.rotation.z=-1.15;sock.userData.dynamic=true;
  for(let i=0;i<6;i++)cyl(sock,0.18-i*0.018,0.19-i*0.018,0.24,0,i*0.24,0,i%2?mats.chalk:mats.red);
  mergeStatic(sock);
  moving.flags.push(sock);
  const cloth=mesh(flag,new THREE.PlaneGeometry(0.8,0.43,8,2),toon('#e9c667',{side:THREE.DoubleSide}),0.42,3.2,0);cloth.userData.dynamic=true;moving.flags.push(cloth);
}

function createUmbrella(p){
  const g=group(p,-4.65,1.35,6.9);g.rotation.z=0.55;g.rotation.x=0.14;
  rod(g,[0,0,0],[0,1.35,0],0.019,mats.silver);
  curve(g,[[0,0.1,0],[0,-0.12,0],[0.14,-0.17,0],[0.2,-0.06,0]],0.035,mats.wood);
  const material=basic('#e4f4e6',{transparent:true,opacity:0.28,side:THREE.DoubleSide,depthWrite:false});
  for(let i=0;i<8;i++){
    const a=i*TAU/8,b=(i+1)*TAU/8;
    const points=[0,1.45,0,Math.cos(a)*0.43,1.34,Math.sin(a)*0.43,Math.cos(b)*0.43,1.34,Math.sin(b)*0.43,Math.cos(a)*0.43,1.34,Math.sin(a)*0.43,Math.cos(a)*0.83,1.02,Math.sin(a)*0.83,Math.cos(b)*0.83,1.02,Math.sin(b)*0.83,Math.cos(a)*0.43,1.34,Math.sin(a)*0.43,Math.cos(b)*0.83,1.02,Math.sin(b)*0.83,Math.cos(b)*0.43,1.34,Math.sin(b)*0.43];
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geo.computeVertexNormals();mesh(g,geo,material);
    curve(g,[[0,1.45,0],[Math.cos(a)*0.43,1.34,Math.sin(a)*0.43],[Math.cos(a)*0.83,1.02,Math.sin(a)*0.83]],0.012,mats.silver,12);
    rod(g,[Math.cos(a)*0.83,1.02,Math.sin(a)*0.83],[Math.cos(b)*0.83,1.02,Math.sin(b)*0.83],0.012,mats.silver);
    ball(g,0.025,Math.cos(a)*0.83,1.01,Math.sin(a)*0.83,mats.glow);
  }
}

function createLamp(p,x,z){
  cyl(p,0.19,0.24,0.17,x,1.36,z,mats.dark);
  rod(p,[x,1.4,z],[x,6.25,z],0.06,mats.dark);
  ring(p,0.38,0.055,x,6.15,z,mats.dark,[Math.PI/2,0,0]);
  cyl(p,0.12,0.24,0.16,x,6.1,z,mats.chalk);ball(p,0.13,x,5.97,z,mats.glow);
  for(const s of [-1,1])rod(p,[x+s*0.35,6.15,z],[x,6.45,z],0.025,mats.dark);
}

function createHill(p,moving){
  for(const [x,z,r] of [[-9.5,-9.6,2.5],[-5.8,-10.4,2],[-10.4,-7.8,1.6]])ball(p,r,x,1.15,z,mats.leafDark,[1,0.7,0.85]);
  for(const [x,z,s] of [[-9.5,-10,0.7],[-6,-10.3,0.65],[-10.7,-7.9,0.5]]){
    const g=group(p,x,2.4,z,0.08);g.scale.setScalar(s);
    box(g,2.3,2.3,2.1,0,1.15,0,mats.wall,true);roof(g,2.5,2.35,2.3,mats.roof,0.8);
    for(const xx of [-0.68,0.68]){box(g,0.65,0.7,0.025,xx,1.5,1.07,mats.dark);box(g,0.035,0.7,0.035,xx,1.5,1.1,mats.wood);box(g,0.66,0.035,0.035,xx,1.5,1.1,mats.wood);}
    box(g,0.6,1.25,0.04,-0.55,0.625,1.09,mats.wood);box(g,0.5,0.25,0.4,0.6,0.6,1.3,mats.concrete);
  }
  for(let i=0;i<27;i++){
    const x=rand(-11.4,-4.5),z=rand(-11.6,-8.3),height=rand(1,2);
    const g=group(p.parent,x,2.25,z);rod(g,[0,0,0],[0,height,0],0.07,mats.wood);
    for(let j=0;j<4;j++)ball(g,rand(0.45,0.7),rand(-0.35,0.35),height+rand(-0.1,0.45),rand(-0.3,0.3),[mats.leaf,mats.leafLight,mats.leafDark][(i+j)%3],[1,1.05,1]);
    mergeStatic(g);moving.trees.push(g);
  }
}

function createBreakwater(p,moving){
  // The short pier extends from the rear quay and frames the open channel.
  box(p,1.75,1.55,7.6,10.2,0.2,-2.4,mats.stone,true);
  box(p,1.9,0.22,7.7,10.2,1.09,-2.4,mats.edge,true);
  for(let z=-5.6;z<1.4;z+=1.15)box(p,1.78,0.02,0.025,10.2,1.21,z,mats.stone);
  for(let z=-4.8;z<0;z+=1.7){rod(p,[9.35,1.2,z],[9.35,1.85,z],0.035,mats.dark);}
  rod(p,[9.35,1.85,-4.8],[9.35,1.85,0.3],0.03,mats.dark);
  const tower=group(p,10.2,1.21,0.35);
  cyl(tower,0.8,0.91,0.2,0,0.1,0,mats.chalk,16);
  for(let i=0;i<5;i++)cyl(tower,0.51-i*0.035,0.55-i*0.035,0.6,0,0.5+i*0.6,0,i%2===0?mats.chalk:mats.red,16);
  cyl(tower,0.74,0.62,0.18,0,3.31,0,mats.chalk,16);
  cyl(tower,0.46,0.46,0.7,0,3.74,0,mats.glass,12);
  for(let i=0;i<8;i++){const a=i*TAU/8;rod(tower,[Math.cos(a)*0.46,3.38,Math.sin(a)*0.46],[Math.cos(a)*0.46,4.12,Math.sin(a)*0.46],0.027,mats.red);}
  cyl(tower,0,0.7,0.35,0,4.28,0,mats.red,16);rod(tower,[0,4.45,0],[0,4.8,0],0.035,mats.brass);
  for(let i=0;i<14;i++){const a=i*TAU/14;rod(tower,[Math.cos(a)*0.7,3.4,Math.sin(a)*0.7],[Math.cos(a)*0.7,3.85,Math.sin(a)*0.7],0.02,mats.red);}
  ring(tower,0.7,0.025,0,3.85,0,mats.red,[Math.PI/2,0,0]);
  box(tower,0.35,0.65,0.04,0,0.52,0.54,mats.dark);label(tower,'晴雨',0.35,0.4,0,1.58,0.48,{bg:'#eeead6'});
  const light=ball(tower,0.22,0,3.75,0,basic('#ffe9a1'));light.userData.keep=true;moving.lighthouse=light;
  for(let i=0;i<13;i++){
    const x=rand(10.3,11.3),z=-5.3+i*0.64;
    const g=group(p,x,0.05,z,rand(0,TAU));g.rotation.z=rand(-0.3,0.3);
    ball(g,0.25,0,0,0,mats.concrete);
    for(const v of [[0,0.65,0],[0.58,-0.25,0.12],[-0.4,-0.25,0.45],[-0.2,-0.25,-0.55]]){const a=vec(...v);const m=cyl(g,0.19,0.31,a.length(),...a.clone().multiplyScalar(0.5).toArray(),mats.edge,5);m.quaternion.setFromUnitVectors(vec(0,1,0),a.normalize());}
  }
  // A small, distant breakwater remains within the square's footprint.
  box(p,8,1.9,0.45,5.7,-0.5,-11.15,toon('#a9c4b9'),true);
  box(p,8.1,0.12,0.5,5.7,0.5,-11.15,mats.edge);
  for(let x=1.8;x<9.5;x+=0.65)box(p,0.03,0.3,0.46,x,0.4,-11.15,mats.concrete);
  cyl(p,0.12,0.18,0.65,9.4,0.84,-11.15,mats.red);
}
