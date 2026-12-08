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
  const flag=new THREE.Mesh(new THREE.PlaneGeometry(.9,.52),new THREE.MeshStandardMaterial({color:0xe7b95d,side:THREE.DoubleSide,roughness:.75}));flag.position.set(x+.43,2.25,z);parent.add(flag);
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
  const top=new THREE.Mesh(new THREE.BoxGeometry(1.76,.12,1.29),mat(COURSE_COLORS[i]));top.position.y=.29;top.castShadow=true;group.add(top);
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
  const legs=[];[-.105,.105].forEach(x=>{const leg=new THREE.Mesh(new THREE.CylinderGeometry(.075,.085,.38,8),pants);leg.position.set(x,.31,0);g.add(leg);const foot=new THREE.Mesh(new THREE.BoxGeometry(.14,.09,.23),shoe);foot.position.set(x,.08,.06);g.add(foot);legs.push(leg)});
  [-1,1].forEach(s=>{const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.055,.24,3,6),skin);arm.position.set(s*.29,.82,0);arm.rotation.z=s*.18;g.add(arm)});
  if(a.prop==='book') {const book=box(g,-.3,.77,.18,.23,.28,.08,mat(0xe5c76f));book.rotation.z=-.2;}
  if(a.prop==='tablet') {const tablet=box(g,.29,.82,.15,.25,.32,.045,mat(0x344d58));tablet.rotation.z=-.12;}
  if(a.prop==='hood') {const hood=new THREE.Mesh(new THREE.TorusGeometry(.19,.055,8,16,Math.PI),hair);hood.position.set(0,1.3,-.04);hood.rotation.x=Math.PI/2;g.add(hood)}
  if(a.prop==='badge') {const badge=new THREE.Mesh(new THREE.CircleGeometry(.085,16),mat(0xf4d16d));badge.position.set(.18,.93,.215);g.add(badge)}
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.38,20),new THREE.MeshBasicMaterial({color:0x294536,transparent:true,opacity:.18}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.015;g.add(shadow);
  g.userData={legs,archetype:a.name}; return g;
}
function placePlayers(state) {
  while(players.length<state.players.length){const i=players.length;const g=makeCharacter(state.players[i].character ?? i);scene.add(g);players.push(g)}
  players.forEach((g,i)=>{
    if(i>=state.players.length){g.visible=false;return;}g.visible=true;
    const p=state.players[i];let x,z;
    let y=.43;if(p.position<0){x=-9.1;z=0.5+(i-1)*.75;y=.08;}else{[x,z]=tilePosition(p.position);x+=(i-(state.players.length-1)/2)*.38;z+=(i%2?-.25:.25)}
    g.position.set(x,y,z);g.rotation.y=Math.PI;
  });
}
function buildScene() {
  scene=new THREE.Scene();scene.background=new THREE.Color(0xdcebd8);scene.fog=new THREE.Fog(0xdcebd8,22,38);
  camera=new THREE.OrthographicCamera(-10.8,10.8,7.45,-7.45,.1,100);camera.position.set(0,23,10.5);camera.lookAt(0,0,0);
  const hemi=new THREE.HemisphereLight(0xffffff,0x8aab7d,2.05);scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xfff2d8,2.2);sun.position.set(-8,16,9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-14;sun.shadow.camera.right=14;sun.shadow.camera.top=14;sun.shadow.camera.bottom=-14;scene.add(sun);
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
function render() {renderer.render(scene,camera)}
function init() {
  host=document.getElementById('campus3d');if(!host)return;
  try {
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
    host.appendChild(renderer.domElement);renderer.domElement.setAttribute('aria-label','Three.js 3D 校園棋盤');buildScene();resize();resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);window.addEventListener('resize',resize);render();
    window.Campus3D={update(state){placePlayers(state);render()},render};
    if(window.latestGameState)window.Campus3D.update(window.latestGameState);
    host.classList.add('ready');
  } catch(err) {host.innerHTML='<div class="scene-fallback">目前瀏覽器無法建立 WebGL 3D 畫面。原本的遊戲操作仍可使用，請確認 Chrome 已啟用硬體加速。</div>';console.error('Campus3D initialization failed:',err)}
}
init();
