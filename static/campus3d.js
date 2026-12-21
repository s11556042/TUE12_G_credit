let THREE;
try {
  THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
} catch (err) {
  const host = document.getElementById('campus3d');
  if (host) host.innerHTML = '<div class="scene-fallback">無法載入 Three.js 3D 元件。請確認網路連線，或稍後再重新整理；原本的遊戲操作介面仍可使用。</div>';
  console.error('Three.js CDN load failed:', err);
}
if (!THREE) throw new Error('Three.js module unavailable');

const COURSE_NAMES = ['微積分','教育','體育','音樂','國文','英文','數學','資訊','生物','戲劇','物理','化學','法律','行銷','藝術','心理學','健康','經濟','歷史','公民','地理','特教','幼教','哲學'];
const COURSE_COLORS = [0x9cb8db,0xe8c58a,0x93c9a4,0xd9a2c3,0xe7b1a1,0x9cc8d6,0xa7b4df,0x8fb8bc,0x91c99e,0xd7a4a4,0x9eb3d8,0x9ac8d1,0xc6acd9,0xe4b889,0xd4a6c9,0xb2b8d8,0x8fc4b5,0xe2c47c,0xd4a58e,0x9db8a6,0x9bbbd1,0xc4b3d9,0xd5c58b,0xb6a8d5];
const PLAYER_COLORS = [0xf0b94e,0x65a8c9,0xd88bb5];
const ARCHETYPES = [
  {name:'全勤學霸', body:0x5c83a5, hair:0x302a2a, prop:'book'},
  {name:'選課精算師', body:0x9b80bb, hair:0x342d3b, prop:'tablet'},
  {name:'歐氣賭徒', body:0x5d9b83, hair:0x302a2a, prop:'hood'},
  {name:'社團萬事通', body:0xd58b68, hair:0x49342b, prop:'badge'}
];

let scene, camera, renderer, host, boardTiles = [], players = [], resizeObserver;
let cameraTarget = null, cameraTween = null, campusFlag = null;
const mat = (color, roughness=0.85) => new THREE.MeshStandardMaterial({color, roughness});
const mats = {
  grass:mat(0x91bd7d), path:mat(0xd9cfad), cream:mat(0xfff4dc), wood:mat(0xb77e4d),
  roof:mat(0x668b83), wall:mat(0xf1e7d2), dark:mat(0x344c49), leaf:mat(0x5e9c68),
  trunk:mat(0x805b3d), tileEdge:mat(0x8b9a82), white:mat(0xffffff)
};

function labelTexture(text, bg='#fff8e8', fg='#344b40', width=512, height=160) {
  const canvas=document.createElement('canvas'); canvas.width=width; canvas.height=height;
  const ctx=canvas.getContext('2d'); ctx.fillStyle=bg; ctx.fillRect(0,0,width,height);
  ctx.fillStyle=fg; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.font='bold 58px "Noto Sans TC", sans-serif'; ctx.fillText(text,width/2,height/2);
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace; return texture;
}
function box(parent, x,y,z, sx,sy,sz, material, radius=false) {
  const geo= new THREE.BoxGeometry(sx,sy,sz); const mesh=new THREE.Mesh(geo,material);
  mesh.position.set(x,y,z); mesh.castShadow=true; mesh.receiveShadow=true; parent.add(mesh); return mesh;
}
function makeSign(parent, text, x,y,z, w=2.3,h=.55, bg='#fff4d9', fg='#365448') {
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:labelTexture(text,bg,fg),transparent:false}));
  mesh.position.set(x,y,z); mesh.rotation.x=-Math.PI/2; parent.add(mesh); return mesh;
}
function makeBuilding(parent, x,z, title, color=0xe7dfca, w=2.5,d=1.8) {
  const g=new THREE.Group(); g.position.set(x,0,z); parent.add(g);
  box(g,0,.7,0,w,1.4,d,mat(color));
  const roof=box(g,0,1.52,0,w+.18,.22,d+.18,mats.roof); roof.material=mat(0x6d9387);
  for(let i=-1;i<=1;i++) box(g,i*.62,.78,d/2+.012,.38,.55,.035,mat(0x9bc7d1));
  box(g,0,.35,d/2+.04,.52,.7,.08,mat(0x9a7657));
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(w*.9,.42),new THREE.MeshBasicMaterial({map:labelTexture(title,'#fff8e8','#365448'),side:THREE.DoubleSide}));
  sign.position.set(0,1.95,d/2+.04); g.add(sign);
  return g;
}
function makeTree(parent,x,z,scale=1) {
  const g=new THREE.Group(); g.position.set(x,0,z); g.scale.setScalar(scale); parent.add(g);
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.12,.19,1.05,7),mats.trunk); trunk.position.y=.52; trunk.castShadow=true; g.add(trunk);
  [[0,1.35,0,.72],[.35,1.55,.05,.53],[-.32,1.65,-.08,.55],[0,1.95,0,.52]].forEach(([a,b,c,r])=>{const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(r,1),mats.leaf);crown.position.set(a,b,c);crown.castShadow=true;g.add(crown)});
}
function makeBench(parent,x,z,rot=0) {
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot;parent.add(g);
  box(g,0,.38,0,1.05,.13,.35,mats.wood);box(g,0,.68,-.13,1.05,.48,.12,mats.wood);
  [-.38,.38].forEach(xp=>box(g,xp,.18,0,.09,.38,.1,mats.dark));
}
function makeLamp(parent,x,z) {
  const g=new THREE.Group();g.position.set(x,0,z);parent.add(g);
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.045,.065,1.8,8),mat(0x52635b));pole.position.y=.9;g.add(pole);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.19,12,8),mat(0xffe6a3));head.position.y=1.85;g.add(head);
}
function makeCampusFlag(parent,x,z) {
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.035,.055,2.7,8),mat(0x697a70));pole.position.set(x,1.35,z);parent.add(pole);
  const flag=new THREE.Mesh(new THREE.PlaneGeometry(.9,.52),new THREE.MeshStandardMaterial({color:0xe7b95d,side:THREE.DoubleSide,roughness:.75}));flag.position.set(x+.43,2.25,z);parent.add(flag);campusFlag=flag;
  const emblem=new THREE.Mesh(new THREE.CircleGeometry(.13,16),mat(0x5c8b70));emblem.position.set(x+.43,2.25,z+.012);parent.add(emblem);
}
function makeNoticeBoard(parent,x,z) {
  const g=new THREE.Group();g.position.set(x,0,z);parent.add(g);
  box(g,0,1.05,0,2.25,1.35,.16,mat(0x8b6546));
  box(g,0,1.05,.095,2.05,1.15,.045,mat(0xf1e6c9));
  const paperColors=[0xe7c77d,0x9dc6bb,0xd8a4a7];
  paperColors.forEach((color,i)=>box(g,-.62+i*.62,1.12,.13,.48,.66,.035,mat(color)));
  const header=new THREE.Mesh(new THREE.PlaneGeometry(1.75,.28),new THREE.MeshBasicMaterial({map:labelTexture('校園公告欄','#fff2ce','#4d5e4f'),side:THREE.DoubleSide}));header.position.set(0,1.73,.11);g.add(header);
  [-.78,.78].forEach(px=>box(g,px,.45,0,.09,.9,.09,mats.wood));
}
function tilePosition(i) {
  const top=[-7.15,-5.1,-3.05,-1,1,3.05,5.1,7.15];
  if(i<8)return [top[i],-4.75];
  if(i<12)return [7.55,[-3.15,-1.05,1.05,3.15][i-8]];
  if(i<20)return [top[7-(i-12)],4.75];
  return [-7.55,[3.15,1.05,-1.05,-3.15][i-20]];
}
function makeTile(i) {
  const [x,z]=tilePosition(i), group=new THREE.Group(); group.position.set(x,0,z); scene.add(group);
  const base=new THREE.Mesh(new THREE.BoxGeometry(1.82,.25,1.35),mats.tileEdge);base.position.y=.13;base.castShadow=true;base.receiveShadow=true;group.add(base);
  const topMaterial=mat(COURSE_COLORS[i]);
  const top=new THREE.Mesh(new THREE.BoxGeometry(1.76,.12,1.29),topMaterial);top.position.y=.29;top.castShadow=true;group.add(top);
  group.userData.topMaterial=topMaterial;group.userData.courseIndex=i;
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;const c=canvas.getContext('2d');
  c.fillStyle='#fff9ed';c.fillRect(0,0,512,256);c.fillStyle='#7b8b7f';c.font='bold 46px sans-serif';c.textAlign='center';c.fillText(String(i+1).padStart(2,'0'),256,76);
  c.fillStyle='#31483d';c.font='bold 66px "Noto Sans TC", sans-serif';c.fillText(COURSE_NAMES[i],256,166);
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
  const face=new THREE.Mesh(new THREE.PlaneGeometry(1.58, .79),new THREE.MeshBasicMaterial({map:tex}));face.rotation.x=-Math.PI/2;face.position.y=.36;group.add(face);
  boardTiles.push(group);
}
function makeCharacter(characterIndex) {
  const a=ARCHETYPES[characterIndex%4], g=new THREE.Group();
  const skin=mat(0xf0c6a5), clothes=mat(a.body), hair=mat(a.hair), shoe=mat(0x39464a), pants=mat(0x455a68);
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.22,.38,4,8),clothes);torso.position.y=.78;torso.castShadow=true;g.add(torso);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.22,16,12),skin);head.position.y=1.28;head.castShadow=true;g.add(head);
  const hairCap=new THREE.Mesh(new THREE.SphereGeometry(.225,12,8,0,Math.PI*2,0,Math.PI*.55),hair);hairCap.position.y=1.37;g.add(hairCap);
  const eyeMat=mat(0x283b36);[-.075,.075].forEach(x=>{const eye=new THREE.Mesh(new THREE.SphereGeometry(.025,8,6),eyeMat);eye.position.set(x,1.29,.195);g.add(eye)});
  const legs=[],arms=[];[-.105,.105].forEach(x=>{const leg=new THREE.Mesh(new THREE.CylinderGeometry(.075,.085,.38,8),pants);leg.position.set(x,.31,0);g.add(leg);const foot=new THREE.Mesh(new THREE.BoxGeometry(.14,.09,.23),shoe);foot.position.set(x,.08,.06);g.add(foot);legs.push(leg)});
  [-1,1].forEach(s=>{const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.055,.24,3,6),skin);arm.position.set(s*.29,.82,0);arm.rotation.z=s*.18;g.add(arm);arms.push(arm)});
  if(a.prop==='book') {const book=box(g,-.3,.77,.18,.23,.28,.08,mat(0xe5c76f));book.rotation.z=-.2;}
  if(a.prop==='tablet') {const tablet=box(g,.29,.82,.15,.25,.32,.045,mat(0x344d58));tablet.rotation.z=-.12;}
  if(a.prop==='hood') {const hood=new THREE.Mesh(new THREE.TorusGeometry(.19,.055,8,16,Math.PI),hair);hood.position.set(0,1.3,-.04);hood.rotation.x=Math.PI/2;g.add(hood)}
  if(a.prop==='badge') {const badge=new THREE.Mesh(new THREE.CircleGeometry(.085,16),mat(0xf4d16d));badge.position.set(.18,.93,.215);g.add(badge)}
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.38,20),new THREE.MeshBasicMaterial({color:0x294536,transparent:true,opacity:.18}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.015;g.add(shadow);
  g.userData={legs,arms,torso,head,archetype:a.name,baseY:.43,animOffset:Math.random()*Math.PI*2,moving:false}; return g;
}
function placePlayers(state) {
  while(players.length<state.players.length){const i=players.length;const g=makeCharacter(state.players[i].character ?? i);scene.add(g);players.push(g)}
  players.forEach((g,i)=>{
    if(i>=state.players.length){g.visible=false;return;}g.visible=true;
    const p=state.players[i];let x,z;
    let y=.43;if(p.position<0){x=-9.1;z=0.5+(i-1)*.75;y=.08;}else{[x,z]=tilePosition(p.position);x+=(i-(state.players.length-1)/2)*.38;z+=(i%2?-.25:.25)}
    g.position.set(x,y,z);g.rotation.y=Math.PI;g.userData.baseY=y;
  });
}

// V3.0 animation layer: procedural animation, no external character assets required.
const clock = new THREE.Clock();
const activeEffects = [];
let animationFrame = 0;
let highlightedCourseIndex = -1;
const cameraOffset = new THREE.Vector3(0,23,10.5);
function moveCamera(target, zoom=1, duration=850) {
  if(!camera || !cameraTarget) return Promise.resolve();
  const startPosition=camera.position.clone(), startTarget=cameraTarget.clone(), startZoom=camera.zoom;
  const endTarget=target.clone();
  const endPosition=endTarget.clone().add(cameraOffset);
  const started=performance.now();
  cameraTween={target:endTarget,zoom};
  return new Promise(resolve=>{
    const tick=now=>{
      const raw=Math.min(1,(now-started)/duration), t=raw<.5?4*raw*raw*raw:1-Math.pow(-2*raw+2,3)/2;
      camera.position.lerpVectors(startPosition,endPosition,t);
      cameraTarget.lerpVectors(startTarget,endTarget,t);
      camera.zoom=THREE.MathUtils.lerp(startZoom,zoom,t);
      camera.lookAt(cameraTarget);camera.updateProjectionMatrix();render();
      if(raw<1)requestAnimationFrame(tick);else{cameraTween=null;resolve();}
    };
    requestAnimationFrame(tick);
  });
}
function focusCourse(courseId) {
  const i=Number(courseId)-1;if(i<0||i>=24)return Promise.resolve();
  const [x,z]=tilePosition(i);return moveCamera(new THREE.Vector3(x,0,z),1.48,760);
}
function focusPlayer(index) {
  const g=players[index];if(!g)return Promise.resolve();
  return moveCamera(new THREE.Vector3(g.position.x,0,g.position.z),1.22,900);
}
function overviewCamera(duration=720) {return moveCamera(new THREE.Vector3(0,0,0),1,duration)}
function introCamera() {return moveCamera(new THREE.Vector3(0,0,0),1.16,1000).then(()=>new Promise(resolve=>setTimeout(resolve,350))).then(()=>overviewCamera(900));}
function worldPosition(position, playerIndex=0, playerCount=2) {
  if(position < 0) return new THREE.Vector3(-9.1,.08,.5+(playerIndex-1)*.75);
  const [x,z]=tilePosition(position);
  return new THREE.Vector3(x+(playerIndex-(playerCount-1)/2)*.38,.43,z+(playerIndex%2?-.25:.25));
}
function easeOut(t){return 1-Math.pow(1-t,3)}
function animateMove(playerIndex, fromPosition, toPosition, steps) {
  const g=players[playerIndex]; if(!g) return Promise.resolve();
  const count=Math.max(1,steps||1), path=[];
  for(let n=1;n<=count;n++) path.push((fromPosition+n)%24);
  const start=worldPosition(fromPosition,playerIndex,players.length);
  g.position.copy(start); g.userData.moving=true;
  const duration=310, started=performance.now();
  return new Promise(resolve=>{
    function frame(now){
      const elapsed=now-started, segment=Math.min(count-1,Math.floor(elapsed/duration));
      const local=Math.min(1,(elapsed-segment*duration)/duration), t=easeOut(local);
      const a=segment===0?start:worldPosition(path[segment-1],playerIndex,players.length);
      const b=worldPosition(path[segment],playerIndex,players.length);
      g.position.x=THREE.MathUtils.lerp(a.x,b.x,t);
      g.position.z=THREE.MathUtils.lerp(a.z,b.z,t);
      g.position.y=.43+Math.sin(local*Math.PI)*.62;
      g.rotation.z=Math.sin(local*Math.PI*2)*.08;
      const squash=1-Math.sin(local*Math.PI)*.12;
      g.scale.set(1/squash,squash,1/squash);
      if(elapsed < count*duration){render();requestAnimationFrame(frame);}
      else{
        const end=worldPosition(toPosition,playerIndex,players.length);
        g.position.copy(end);g.position.y=.43;g.rotation.z=0;g.scale.set(1,1,1);
        g.userData.moving=false;playLandingEffect(end);render();resolve();
      }
    }
    requestAnimationFrame(frame);
  });
}
function playLandingEffect(pos){
  const ring=new THREE.Mesh(new THREE.RingGeometry(.16,.23,24),new THREE.MeshBasicMaterial({color:0xffdf83,transparent:true,opacity:.9,side:THREE.DoubleSide}));
  ring.rotation.x=-Math.PI/2;ring.position.set(pos.x,.035,pos.z);scene.add(ring);
  activeEffects.push({mesh:ring,life:0,duration:.48,kind:'ring'});
}
function burstAtPlayer(index, good=true){
  const g=players[index];if(!g)return;
  const center=g.position.clone();center.y+=1.15;
  for(let i=0;i<12;i++){
    const particle=new THREE.Mesh(new THREE.SphereGeometry(.055+(i%3)*.018,8,6),new THREE.MeshBasicMaterial({color:good?[0xffd36e,0x8bd5a4,0xffffff][i%3]:[0xe98c83,0xf2c5a2][i%2],transparent:true}));
    particle.position.copy(center);scene.add(particle);
    const angle=i/12*Math.PI*2;
    activeEffects.push({mesh:particle,life:0,duration:.85,kind:'particle',vx:Math.cos(angle)*(.8+(i%2)*.35),vy:.9+(i%4)*.16,vz:Math.sin(angle)*(.8+(i%2)*.35)});
  }
  g.userData.reactUntil=performance.now()+700;g.userData.reaction=good?'success':'fail';
}
function playSkillEffect(index, skillType='spark'){
  const g=players[index];if(!g)return;
  const pos=g.position.clone();pos.y+=.9;
  const color=skillType==='planner'?0x8bc9f0:skillType==='social'?0xf1a9c8:skillType==='risk'?0xf29b54:0xf4d16f;
  const orb=new THREE.Mesh(new THREE.TorusGeometry(.35,.045,8,28),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.95}));
  orb.position.copy(pos);scene.add(orb);activeEffects.push({mesh:orb,life:0,duration:.75,kind:'skill'});
  g.userData.skillUntil=performance.now()+650;
}
function makeCreatureEffect(index, good=true, skill=false){
  const group=new THREE.Group(); const tiger=!good&&!skill; const orange=mat(tiger?0xe9a447:0x568c62,.55), cream=mat(0xffe8c5,.6), dark=mat(0x34423e,.65), gold=mat(0xf5d26f,.4), stripe=mat(tiger?0x3c3029:0x8bd0a0,.55);
  const sphere=(x,y,z,sx,sy,sz,m)=>{const o=new THREE.Mesh(new THREE.SphereGeometry(1,18,14),m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;group.add(o);return o};
  sphere(0,.65,0,.78,.52,.43,orange);sphere(0,1.18,.05,.43,.43,.39,orange);sphere(0,1.05,.39,.3,.2,.14,cream);
  for(const x of [-.3,.3]){sphere(x,1.23,.35,.1,.11,.07,dark);sphere(x,1.25,.405,.035,.04,.025,gold)}
  if(tiger){for(let i=0;i<5;i++){const s=sphere((i-2)*.24,.74,.398,.055,.25,.035,dark);s.rotation.z=(i-2)*-.16}for(const x of [-.3,.3]){const ear=new THREE.Mesh(new THREE.ConeGeometry(.16,.28,5),orange);ear.position.set(x,1.52,.02);ear.rotation.z=x*.55;group.add(ear)}}
  else{for(const x of [-.27,.27]){const horn=new THREE.Mesh(new THREE.ConeGeometry(.11,.48,7),gold);horn.position.set(x,1.55,-.01);horn.rotation.z=x*.8;group.add(horn)}const tail=new THREE.Mesh(new THREE.TorusGeometry(.53,.09,8,24,Math.PI*1.55),gold);tail.position.set(.67,.78,-.08);tail.rotation.y=Math.PI/2;group.add(tail);for(let i=0;i<4;i++){const spike=new THREE.Mesh(new THREE.ConeGeometry(.12,.26,5),stripe);spike.position.set((i-1.5)*.25,1.04,-.2);spike.rotation.z=Math.PI;group.add(spike)}for(const side of [-1,1]){const wingShape=new THREE.Shape();wingShape.moveTo(0,0);wingShape.quadraticCurveTo(side*.55,.9,side*1.22,.58);wingShape.quadraticCurveTo(side*.92,.38,side*.72,-.35);wingShape.quadraticCurveTo(side*.38,-.05,0,0);const wing=new THREE.Mesh(new THREE.ShapeGeometry(wingShape),new THREE.MeshStandardMaterial({color:0x75b98a,side:THREE.DoubleSide,roughness:.5,emissive:0x224b30,emissiveIntensity:.35}));wing.position.set(0,1.12,-.28);wing.rotation.y=side*.18;group.add(wing)}}
  for(const x of [-.42,.42])sphere(x,.2,0,.18,.42,.2,orange);
  group.position.set(0,1.35,0);group.scale.setScalar(3.05);group.rotation.y=-.35;scene.add(group);
  const halo=new THREE.Mesh(new THREE.TorusGeometry(1.22,.07,10,48),new THREE.MeshBasicMaterial({color:good?0xffd765:0x8bd4ed,transparent:true}));halo.rotation.x=Math.PI/2;halo.position.set(0,1.25,0);group.add(halo);
  activeEffects.push({mesh:group,life:0,duration:2.1,kind:'creature',good});
  for(let i=0;i<34;i++){const c=tiger?[0xffae37,0xff6b35,0xffe78b][i%3]:[0x77e5a1,0x8deaff,0xffdf79][i%3];const shard=new THREE.Mesh(new THREE.TetrahedronGeometry(.10+Math.random()*.12),new THREE.MeshBasicMaterial({color:c,transparent:true}));shard.position.set((Math.random()-.5)*1.8,1.1+Math.random()*1.5,(Math.random()-.5)*1.4);group.add(shard);shard.userData.spin=(Math.random()-.5)*.2}
}
function rollDieEffect(value){return new Promise(resolve=>{const g=new THREE.Group(),body=new THREE.Mesh(new THREE.BoxGeometry(1.45,1.45,1.45),new THREE.MeshStandardMaterial({color:0xfff6dd,roughness:.24,metalness:.08,emissive:0x9b6922,emissiveIntensity:.15}));body.castShadow=true;g.add(body);const pipMat=new THREE.MeshBasicMaterial({color:0x286c52});const faces=[[0,0,.74],[0,0,-.74],[.74,0,0],[-.74,0,0],[0,.74,0],[0,-.74,0]];const count=Math.max(1,Math.min(6,value));for(let i=0;i<count;i++){const pip=new THREE.Mesh(new THREE.SphereGeometry(.105,12,10),pipMat);const f=faces[(value-1)%6];pip.position.set(f[0]+((i%3)-1)*.24,f[1]+(Math.floor(i/3)-.5)*.25,f[2]);g.add(pip)}g.position.set(0,3.3,0);g.scale.setScalar(1.45);scene.add(g);activeEffects.push({mesh:g,life:0,duration:1.45,kind:'die',resolve});const ring=new THREE.Mesh(new THREE.TorusGeometry(.55,.055,10,48),new THREE.MeshBasicMaterial({color:0xffd76d,transparent:true}));ring.rotation.x=Math.PI/2;ring.position.set(0,.18,0);scene.add(ring);activeEffects.push({mesh:ring,life:0,duration:.72,kind:'rollring'});setTimeout(resolve,1500)})}
function playPropCardEffect(index, label='校園道具'){
  const g=players[index];if(!g)return;
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff4d5';ctx.fillRect(0,0,512,256);
  ctx.strokeStyle='#bd9650';ctx.lineWidth=12;ctx.strokeRect(8,8,496,240);
  ctx.fillStyle='#3d5948';ctx.textAlign='center';ctx.font='bold 54px sans-serif';ctx.fillText(label,256,145);
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
  const card=new THREE.Mesh(new THREE.PlaneGeometry(1.25,.62),new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.DoubleSide}));
  card.position.copy(g.position);card.position.y+=1.7;scene.add(card);
  activeEffects.push({mesh:card,life:0,duration:1,kind:'card',target:g});
}
function animateLoop(){
  const dt=Math.min(clock.getDelta(),.05), t=clock.elapsedTime, now=performance.now();
  if(campusFlag)campusFlag.rotation.y=Math.sin(t*1.35)*.12;
  boardTiles.forEach((tile,i)=>{if(tile.userData.topMaterial){const active=tile.userData.courseIndex===highlightedCourseIndex;tile.userData.topMaterial.emissive.setHex(active?0x7a5a22:0x000000);tile.userData.topMaterial.emissiveIntensity=active ? (0.16+Math.sin(t*4)*.09) : 0;}});
  players.forEach(g=>{
    if(!g.visible||g.userData.moving)return;
    const phase=t*2.1+(g.userData.animOffset||0);
    g.position.y=(g.userData.baseY??.43)+Math.sin(phase)*.035;
    g.rotation.y=Math.PI+Math.sin(phase*.55)*.035;
    if(g.userData.torso)g.userData.torso.rotation.z=Math.sin(phase)*.025;
    if(g.userData.head)g.userData.head.rotation.z=Math.sin(phase*.7)*.018;
    (g.userData.arms||[]).forEach((arm,i)=>{arm.rotation.z=(i?-.18:.18)+Math.sin(phase+i)*.035});
    if(g.userData.reactUntil>now){
      const pulse=1+Math.sin((g.userData.reactUntil-now)*.025)*.035;
      g.scale.set(pulse,pulse,pulse);
    } else if(g.scale.x!==1&&!g.userData.moving)g.scale.set(1,1,1);
    if(g.userData.skillUntil>now)g.rotation.y+=Math.sin(t*22)*.08;
  });
  for(let i=activeEffects.length-1;i>=0;i--){
    const e=activeEffects[i];e.elapsed=(e.elapsed||0)+dt;
    const u=Math.min(1,e.elapsed/e.duration);
    if(e.kind==='ring'){e.mesh.scale.setScalar(1+u*3);e.mesh.material.opacity=1-u;}
    else if(e.kind==='particle'){e.mesh.position.x+=e.vx*.016;e.mesh.position.y+=e.vy*.016;e.mesh.position.z+=e.vz*.016;e.vy-=.035;e.mesh.material.opacity=1-u;}
    else if(e.kind==='skill'){e.mesh.scale.setScalar(1+u*2.2);e.mesh.material.opacity=1-u;}
    else if(e.kind==='card'){e.mesh.position.y+=.018;e.mesh.rotation.y+=.055;e.mesh.material.opacity=1-u;}
    else if(e.kind==='creature'){e.mesh.position.y=1.35+Math.sin(u*Math.PI*5)*.42;e.mesh.rotation.y+=dt*(e.good?2.5:-3.4);e.mesh.scale.setScalar(3.05*(1+.2*Math.sin(u*Math.PI*5))*(1-u*.38));}
    else if(e.kind==='die'){e.mesh.position.y=3.3+Math.sin(u*Math.PI*5)*1.25*(1-u*.5);e.mesh.rotation.set(u*Math.PI*12,u*Math.PI*16,u*Math.PI*14);if(u>.82)e.mesh.rotation.set(0,0,0);}
    else if(e.kind==='rollring'){e.mesh.scale.setScalar(.5+u*11);e.mesh.material.opacity=1-u;}
    if(u>=1){scene.remove(e.mesh);e.mesh.traverse?.(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(o.material.map)o.material.map.dispose();o.material.dispose()}});if(e.mesh.geometry)e.mesh.geometry.dispose();if(e.mesh.material){if(e.mesh.material.map)e.mesh.material.map.dispose();e.mesh.material.dispose()}activeEffects.splice(i,1);}
  }
  render();animationFrame=requestAnimationFrame(animateLoop);
}

function buildScene() {
  scene=new THREE.Scene();scene.background=new THREE.Color(0xdcebd8);scene.fog=new THREE.Fog(0xdcebd8,22,38);
  camera=new THREE.OrthographicCamera(-10.8,10.8,7.45,-7.45,.1,100);cameraTarget=new THREE.Vector3(0,0,0);camera.position.copy(cameraOffset);camera.lookAt(cameraTarget);
  const hemi=new THREE.HemisphereLight(0xffffff,0x8aab7d,1.75);scene.add(hemi);
  const fill=new THREE.DirectionalLight(0xffffff,.42);fill.position.set(10,9,-8);scene.add(fill);
  const sun=new THREE.DirectionalLight(0xfff2d8,2.15);sun.position.set(-8,16,9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-14;sun.shadow.camera.right=14;sun.shadow.camera.top=14;sun.shadow.camera.bottom=-14;sun.shadow.camera.near=.5;sun.shadow.camera.far=45;sun.shadow.bias=-.00025;sun.shadow.normalBias=.025;sun.shadow.radius=3;scene.add(sun);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(40,30),mats.grass);ground.rotation.x=-Math.PI/2;ground.position.y=-.16;ground.receiveShadow=true;scene.add(ground);
  const plaza=new THREE.Mesh(new THREE.CircleGeometry(3.55,48),mat(0xd8c9a6));plaza.rotation.x=-Math.PI/2;plaza.position.y=-.055;scene.add(plaza);
  const inner=new THREE.Mesh(new THREE.CircleGeometry(2.9,48),mat(0xece4cd));inner.rotation.x=-Math.PI/2;inner.position.y=-.045;scene.add(inner);
  // Walkway bands, entrance, and campus signage.
  box(scene,0,-.07,-6.35,17,.08,.48,mats.path);box(scene,0,-.07,6.35,17,.08,.48,mats.path);
  box(scene,-9.35,-.07,0,.48,.08,10.8,mats.path);box(scene,9.35,-.07,0,.48,.08,10.8,mats.path);
  makeBuilding(scene,-9.15,-6.15,'圖書館',0xe9dfc8,2.45,1.6);
  makeBuilding(scene,9.15,-6.15,'自然科學實驗室',0xe6e8d8,2.8,1.6);
  makeBuilding(scene,-9.15,6.15,'藝術與音樂教室',0xf0dfd2,2.8,1.6);
  makeBuilding(scene,9.15,6.15,'體育館',0xe4e9d9,2.45,1.6);
  // Central campus sign and small decorative facilities.
  const arch=box(scene,0,.82,-.15,3.5,.22,.28,mats.wood);box(scene,-1.62,.38,-.15,.18,.9,.18,mats.wood);box(scene,1.62,.38,-.15,.18,.9,.18,mats.wood);
  const title=new THREE.Mesh(new THREE.PlaneGeometry(3.25,.58),new THREE.MeshBasicMaterial({map:labelTexture('學分大作戰','#fff0c9','#365448')}));title.position.set(0,.85,.02);scene.add(title);
  makeSign(scene,'CAMPUS CREDIT ARENA',0,.02,1.35,3.6,.35,'#e5efdc','#54705e');
  makeSign(scene,'START / 起點',-9.1,.03,.65,1.8,.4,'#fff0c9','#755a36');
  makeCampusFlag(scene,-8.1,.2);makeNoticeBoard(scene,0,-6.3);
  for(let i=0;i<boardTiles.length;i++){} // tiles are added after the ground and plaza.
  [[-8.7,-3.5],[-8.7,3.5],[8.7,-3.5],[8.7,3.5],[-5.5,-6.2],[5.5,-6.2],[-5.5,6.2],[5.5,6.2]].forEach(([x,z],i)=>makeTree(scene,x,z,.78+(i%3)*.12));
  makeBench(scene,-3.9,-1.6,.15);makeBench(scene,3.9,1.6,Math.PI);
  makeLamp(scene,-4.6,0);makeLamp(scene,4.6,0);
  // Flower beds along the plaza edges.
  [[-4.8,-3.2],[4.8,-3.2],[-4.8,3.2],[4.8,3.2]].forEach(([x,z])=>{
    const bed=new THREE.Mesh(new THREE.BoxGeometry(1.15,.18,.55),mat(0x9c7956));bed.position.set(x,.02,z);scene.add(bed);
    for(let j=0;j<5;j++){const f=new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),mat([0xe6a5ae,0xf1d47b,0xb3a5d9][j%3]));f.position.set(x-.42+j*.21,.2,z);scene.add(f)}
  });
  for(let i=0;i<24;i++)makeTile(i);
}
function resize() {
  if(!renderer||!host)return;const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
  renderer.setSize(w,h,false);const aspect=w/h;const halfH=Math.max(7.55,9.8/aspect);camera.left=-halfH*aspect;camera.right=halfH*aspect;camera.top=halfH;camera.bottom=-halfH;camera.updateProjectionMatrix();
}

function render() {if(renderer&&scene&&camera)renderer.render(scene,camera)}
function init() {
  host=document.getElementById('campus3d');if(!host)return;
  try {
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
    renderer.info.autoReset=true;
    host.appendChild(renderer.domElement);renderer.domElement.setAttribute('aria-label','Three.js 3D 校園棋盤');
    buildScene();resize();resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);window.addEventListener('resize',resize);
    window.Campus3D={
      update(state){placePlayers(state);render()},
      animateMove, celebrate(index,good){burstAtPlayer(index,good);makeCreatureEffect(index,good,false)},
      rollDice(value){return rollDieEffect(value)},
      skillEffect(index,type){playSkillEffect(index,type);makeCreatureEffect(index,true,true)},
      propCardEffect(index,label){playPropCardEffect(index,label)},
      highlightCourse(courseId){highlightedCourseIndex=Number(courseId)-1;boardTiles.forEach((tile,i)=>{tile.scale.setScalar(i===highlightedCourseIndex?1.055:1);});render()},
      focusCourse, focusPlayer, overview(){return overviewCamera()}, intro(){return introCamera()},
      finale(index){return focusPlayer(index).then(()=>burstAtPlayer(index,true))},
      render
    };
    if(window.latestGameState)window.Campus3D.update(window.latestGameState);
    host.classList.add('ready');animateLoop();
  } catch(err) {
    host.innerHTML='<div class="scene-fallback">目前瀏覽器無法建立 WebGL 3D 畫面。原本的遊戲操作仍可使用，請確認 Chrome 已啟用硬體加速。</div>';
    console.error('Campus3D initialization failed:',err);
  }
}
init();
