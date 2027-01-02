// แมพโรงเรียนฝางวิทยายน (จากไฟล์ โรงเรียนฝางวิทยายน_3D)
window.buildMap = function (world) {
const T=THREE,H=3.5,S=.39,sun={target:{}};
const scene=new T.Group();world.add(scene);
/* ระดับพื้นหน้าโรงเรียน: ถนนสูงกว่าในโรงเรียน RH เมตร */
const RH=1.4, hAt=(x,z)=>{if((x>.4&&x<10.6&&z>56&&z<73)||(x>-18.6&&x<-12&&z>74&&z<80.2))return RH;return RH*Math.max(0,Math.min(1,(z-(77.8-.255*x)+7)/6))};
/* ข้อมูลแก้ไขได้: พิกัด px จากภาพแผนผังที่วาดทับ */
const X=p=>(p-360)*S, Z=p=>(p-850)*S;
const groups={},batch={},col=[],surf=[],doors=[],rooms=[];
['school_ground','school_boundary','school_road','school_pathways','building_1','building_2_demolished','building_3_floor_1','building_3_floor_2','building_3_floor_3','building_3_stairs','auditorium','cafeteria','football_field','pond','trees','environment','other_buildings'].forEach(n=>{groups[n]=new T.Group();groups[n].name=n;scene.add(groups[n])});
let G='environment';
/* กล่อง: x0,x1,y0,y1,z0,z1,สี,ชน */
function box(x0,x1,y0,y1,z0,z1,c,solid){(batch[G+'|'+c]=batch[G+'|'+c]||[]).push([x0,x1,y0,y1,z0,z1]);if(solid)col.push({x0,x1,y0,y1,z0,z1})}
const flat=(x0,x1,z0,z1,y,c)=>box(x0,x1,y-.04,y,z0,z1,c);
const floor=(x0,x1,z0,z1,y)=>surf.push({x0,x1,z0,z1,h:()=>y});
const NOISE=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,128,128);let n=7;const r=()=>(n=(n*16807)%2147483647)/2147483647;for(let i=0;i<2200;i++){const v=200+r()*55|0;g.fillStyle=`rgb(${v},${v},${v})`;g.fillRect(r()*128,r()*128,2,2)}return c})();
function tex(rx,ry){const t=new T.CanvasTexture(NOISE);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=4;return t}
const paths=[],treeSpots=[];
function strip(a,b,w,y,c){if(G=='school_pathways'||(G=='school_road'&&w>1))paths.push({a,b,w});const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),m=new T.Mesh(new T.BoxGeometry(len,.04,w,Math.ceil(len/1.2),1,Math.ceil(w/2)),new T.MeshLambertMaterial({color:c,map:w>1?tex(len/4,w/4):null}));m.position.set((a[0]+b[0])/2,y,(a[1]+b[1])/2);m.rotation.y=-Math.atan2(dz,dx);m.receiveShadow=true;m.userData.drape=true;groups[G].add(m);return m}
function disc(x,z,r,y,c){const m=new T.Mesh(new T.CylinderGeometry(r,r,.04,16),new T.MeshLambertMaterial({color:c}));m.position.set(x,y,z);m.receiveShadow=true;groups[G].add(m)}
function label(text,x,y,z,w,ry=0,bg='#14285a'){const c=document.createElement('canvas');c.width=512;c.height=96;const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,512,96);g.fillStyle='#ffe9a8';g.font='bold 48px sans-serif';g.textAlign='center';g.fillText(text,256,64,496);const m=new T.Mesh(new T.PlaneGeometry(w,w*.1875),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),side:T.DoubleSide}));m.position.set(x,y,z);m.rotation.y=ry;scene.add(m)}

/* ผนังมีช่อง: axis 'x' = ผนังวิ่งตามแกน x ที่ z=f */
function wall(axis,f,a,b,y,open=[],c=0xf1efe6,h=3.3){
 const seg=(p,q,y0,y1,cc=c)=>{if(q-p<.02)return;axis=='x'?box(p,q,y0,y1,f-.1,f+.1,cc,true):box(f-.1,f+.1,y0,y1,p,q,cc,true)};
 const tr=(p,q,y0,y1,col_='0xffffff')=>axis=='x'?box(p,q,y0,y1,f-.15,f+.15,0xffffff):box(f-.15,f+.15,y0,y1,p,q,0xffffff);
 let p=a;open.sort((m,n)=>m[0]-n[0]).forEach(([s,e,t])=>{seg(p,s,y,y+h);
 if(t=='w'){tr(s-.08,e+.08,y+.94,y+1.04);tr(s-.08,e+.08,y+2.28,y+2.38);tr(s-.08,s,y+1.04,y+2.28);tr(e,e+.08,y+1.04,y+2.28);for(let i=1,n=Math.round((e-s)/.9);i<n;i++){const q=s+(e-s)*i/n;tr(q-.03,q+.03,y+1.04,y+2.28)}}
 if(t=='d'){tr(s-.1,s,y,y+2.5);tr(e,e+.1,y,y+2.5);tr(s,e,y+2.4,y+2.5)}
 if(t=='w'){seg(s,e,y,y+1,0x2f55a4);seg(s,e,y+1,y+2.3,'glass');seg(s,e,y+2.3,y+h)}else if(t=='g'){seg(s,e,y,y+2.4,'glass');seg(s,e,y+2.4,y+h)}else seg(s,e,y+2.4,y+h);p=e});seg(p,b,y,y+h)}
/* ประตูแยกอิสระ: จุดหมุนที่ปลาย a, เปิดเข้าด้านใน dir */
function door(id,axis,f,a,w,y,dir,glass){
 const g=new T.Group(),m=new T.Mesh(new T.BoxGeometry(w,2.38,.08),new T.MeshLambertMaterial({color:glass?0x9fdcff:0x8a4b25,transparent:!!glass,opacity:glass?.5:1}));
 const k=new T.Mesh(new T.BoxGeometry(.1,.1,.2),new T.MeshLambertMaterial({color:0xffd34d}));k.position.set(w*.38,-.1,0);m.add(k);m.position.set(w/2,1.19,0);g.add(m);
 const x=axis=='x',base=x?0:-Math.PI/2;g.position.set(x?a:f,y,x?f:a);g.rotation.y=base;scene.add(g);
 const c=x?{x0:a,x1:a+w,z0:f-.08,z1:f+.08}:{x0:f-.08,x1:f+.08,z0:a,z1:a+w};c.y0=y;c.y1=y+2.38;col.push(c);
 doors.push({id,g,c,y,open:false,base,target:base+(x?-dir:dir)*Math.PI/2,x:x?a+w/2:f,z:x?f:a+w/2,w})}

/* พื้น ถนน ทางเดิน */
G='school_ground';{const m=new T.Mesh(new T.PlaneGeometry(440,380,293,253),new T.MeshLambertMaterial({color:0x7ea852,map:tex(70,60)}));m.rotation.x=-Math.PI/2;m.position.set(0,-.005,-30);m.receiveShadow=true;m.userData.drape=true;groups[G].add(m)}floor(-220,220,-220,160,0);
G='school_road';
const zf=x=>77.8-.255*x, road=(x0,x1,off,w,y,c)=>strip([x0,zf(x0)+off],[x1,zf(x1)+off],w,y,c);
road(-190,190,14.7,21,.02,0x54575b);
[4.9,24.5].forEach(o=>road(-190,190,o,.18,.05,0xf2f2ee));
[14.45,14.95].forEach(o=>road(-190,190,o,.16,.05,0xf4c430));
for(let x=-188;x<188;x+=7)[9.6,19.8].forEach(o=>road(x,x+3,o,.16,.05,0xf2f2ee));
road(-190,-18,2.2,1.2,.012,0x6f6a4a);
road(1,90,2,3,.045,0xb9b3a8);
for(let x=1;x<90;x+=1)road(x,x+.06,2,3,.07,0x8f8a80);
for(let x=1,i=0;x<90;x+=1.2,i++)if(x<60||x>74)road(x,x+1.2,3.75,.45,.1,i%2?0xf4f4f0:0xc4312f);
[[-7.6,.6],[63.4,73.1]].forEach(([a,b])=>{const m=(a+b)/2;road(a,b,2,4.6,.052,0x9d9a94)});
G='school_pathways';
[[[0,522],[160,530],[378,538],[425,455]],[[0,597],[150,597],[163,590]],[[160,530],[163,590]],[[163,590],[193,590],[193,685],[314,685],[372,710]],[[390,535],[620,570],[590,715],[588,812],[570,900]],[[388,535],[372,710],[365,800],[362,940],[347,1052]],[[372,710],[590,720]],[[366,805],[588,805]],[[368,885],[570,900],[553,905],[540,1004]]].forEach((l,k)=>{const w=k==6?3.6:4.5,y=.04+k*.001,pts=l.map(([p,q])=>[X(p),Z(q)]);pts.forEach((b,i)=>{if(i){const ww=w;strip(pts[i-1],b,ww+.3,.025,0x8f8b82);strip(pts[i-1],b,ww,y,0xcfcbc0)}disc(b[0],b[1],w/2,y-.001,0xcfcbc0)})});

/* รั้ว: เว้นช่องประตู 1 และทางออกด้านขวา */
G='school_boundary';const fences=[],pickets=[];
const bar=(x,z,y0,y1,ry=0,w=.05,d=.05)=>pickets.push([x,(y0+y1)/2,z,w,y1-y0,d,ry]);
[[[0,465],[420,462]],[[432,462],[665,520]],[[665,520],[570,995]],[[570,995],[548,1001]],[[522,1007],[362,1049]],[[332,1056],[68,1122]],[[68,1122],[55,650]],[[55,650],[0,645]],[[0,645],[0,465]]].forEach(([p,q],k)=>{const a=[X(p[0]),Z(p[1])],b=[X(q[0]),Z(q[1])];fences.push([a,b]);
 const len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(len/3),front=k>=3&&k<=5,at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 const skip=x=>k==4&&x<14.6;
 for(let i=0;i<n;i++){const s=at(i/n),e=at((i+1)/n);if(skip((s[0]+e[0])/2))continue;
  strip(s,e,.28,.25,0xf4f4f0).scale.y=12.5;[.55,1.5].forEach(y=>strip(s,e,.1,y,0x2646a8));
  const m=Math.round(len/n/.28);for(let j=1;j<m;j++){const t=(i+j/m)/n,[x,z]=at(t),h=front?1.55+Math.sin(j/m*Math.PI)*.45:1.6;bar(x,z,.5,h)}}
 for(let i=0;i<=n;i++){const [x,z]=at(i/n);if(skip(x))continue;box(x-.16,x+.16,0,2,z-.16,z+.16,0x2646a8);box(x-.11,x+.11,2,2.22,z-.11,z+.11,0xf4f4f0)}});

/* ทางเข้าประตู 1 ตามภาพ Street View */
const RY=Math.atan(.255);
{const g=new T.Group();g.position.set(7.8,0,zf(7.8));g.rotation.y=RY;groups[G].add(g);
 const b=(w,h,d,x,y,z,c)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color:c}));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m)};
 b(11.6,.6,.8,0,.3,0,0x8d8f94);b(10.8,2.1,.6,0,1.65,0,0xe8e8e4);b(10.4,1.8,.64,0,1.65,0,0x1b201e);
 [-6,6].forEach(x=>{b(1.1,3.4,1,x,1.7,0,0x2646a8);b(1.35,.22,1.25,x,3.5,0,0xf4f4f0);b(.4,1.8,.04,x,1.8,.52,0xf4f4f0)});
 const c=document.createElement('canvas');c.width=1024;c.height=180;const q=c.getContext('2d');q.fillStyle='#1b201e';q.fillRect(0,0,1024,180);q.fillStyle='#e9c46a';q.textAlign='center';q.font='bold 92px Sarabun,serif';q.fillText('โรงเรียนฝางวิทยายน',512,108,980);q.font='bold 40px serif';q.fillText('FANGWITTAYAYON SCHOOL',512,162,900);
 const m=new T.Mesh(new T.PlaneGeometry(10.3,1.8),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}));m.position.set(0,1.65,.33);g.add(m)}
/* ธง และกรอบภาพหลังป้าย (ไม่จำลองภาพบุคคล) */
for(let i=0;i<9;i++){const x=1.6+i*1.05,z=zf(x)-2.2;box(x-.03,x+.03,0,4.3,z-.03,z+.03,0xdddddd);const cs=i%3==2?[0x6b3fa0]:[0xc0272d,0xffffff,0x21358c,0xffffff,0xc0272d];cs.forEach((c,j)=>box(x,x+.75,4.3-(j+1)*.5/cs.length,4.3-j*.5/cs.length,z-.02,z+.02,c))}
box(4.6,6.6,3.5,6,71.9,72.1,0xd4a53a);box(4.8,6.4,3.7,5.8,72.1,72.13,0xf1e4b8);
for(let x=1;x<=10;x+=1.5)box(x,x+1.5,2.9,3.3,72.4,72.5,0x7a4fa8);
/* ป้อมยาม หลังคากระเบื้องน้ำเงิน */
box(-18,-12.5,0,3,75,79.6,0xf4f4f0,true);box(-18.05,-12.45,0,.7,74.95,79.65,0x8a4b36);
[[-17.3,-15.8],[-14.8,-13.3]].forEach(([a,b])=>{box(a,b,1.2,2.3,79.6,79.66,'glass');box(a-.08,b+.08,1.1,1.2,79.6,79.72,0xffffff);box(a-.08,b+.08,2.3,2.4,79.6,79.72,0xffffff)});
label('ป้อมยาม',-15.25,2.7,79.75,2.6);
box(-12.3,-7.4,3.2,4.6,79.3,79.4,0xbfd8c8);box(-12.2,-12.05,0,3.2,79.3,79.4,0x666666);
/* ประตู 1 (ตรง) และประตู 2 (ด้านบนโค้ง) เปิด/ปิดได้ */
function gate(id,x0,x1,arch){const a=[x0,zf(x0)],b=[x1,zf(x1)],W=Math.hypot(b[0]-a[0],b[1]-a[1]),half=W/2,mat=new T.MeshLambertMaterial({color:0xf4f4f0});
 const leaves=[0].map(()=>{const g=new T.Group(),ux=(b[0]-a[0])/W,uz=(b[1]-a[1])/W;
  const top=x=>2.1+(arch?Math.sin(x/W*Math.PI)*.9:0);
  const bar_=(x,y,w,ht,rz=0)=>{const m=new T.Mesh(new T.BoxGeometry(w,ht,.07),mat);m.position.set(x,y,0);m.rotation.z=rz;g.add(m)};
  for(let x=.1;x<W;x+=.24)bar_(x,(top(x)+.12)/2,.06,top(x)-.12);
  [.2,1.1].forEach(y=>bar_(W/2,y,W,.12));[.06,W-.06].forEach(x=>bar_(x,top(x)/2,.14,top(x)));
  for(let k=0;k<20;k++){const m=W*k/20,q=W*(k+1)/20;bar_((m+q)/2,(top(m)+top(q))/2,Math.hypot(q-m,top(q)-top(m)),.1,Math.atan2(top(q)-top(m),q-m))}
  [.4,W/2,W-.4].forEach(x=>bar_(x,.1,.22,.2));
  const closed=new T.Vector3(a[0]-.08,RH,a[1]-.32),opened=new T.Vector3(closed.x-ux*W,RH,closed.z-uz*W);
  g.position.copy(opened);g.rotation.y=Math.atan2(-uz,ux);g.userData.noLift=true;groups.school_boundary.add(g);return {g,base:closed,target:opened}});
 [x0,x1].forEach(x=>{const z=zf(x);box(x-.25,x+.25,0,2.6,z-.25,z+.25,0x2646a8,true);box(x-.3,x+.3,2.6,2.8,z-.3,z+.3,0xf4f4f0)});
 doors.push({id,leaves,seg:[a,b],y:0,open:true,x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,w:W})}
gate('ประตู 1',-11,.6,false);gate('ประตู 2',63.35,73.2,true);
{const m=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial({color:0xe6e6e2}),pickets.length),q=new T.Object3D();pickets.forEach(([x,y,z,w,h,d,r],i)=>{q.position.set(x,y,z);q.scale.set(w,h,d);q.rotation.y=r;q.updateMatrix();m.setMatrixAt(i,q.matrix)});m.frustumCulled=false;groups[G].add(m)}

/* อาคาร 3: u = ซ้าย→ขวา เมื่อยืนหน้าอาคาร (+x), v = หลัง→ระเบียง */
const BX=-103,BZ=41,wx=v=>BX+v,wz=u=>BZ-u;
const b3=(u0,u1,v0,v1,y0,y1,c,s)=>box(wx(v0),wx(v1),y0,y1,wz(u1),wz(u0),c,s);
const b3f=(u0,u1,v0,v1,y)=>floor(wx(v0),wx(v1),wz(u1),wz(u0),y);
function furn(u0,u1,y){const m=(u0+u1)/2;for(let v=2.6;v<6;v+=1.5)for(let u=u0+2;u<u1-1.6;u+=1.7){b3(u-.4,u+.4,v-.25,v+.25,y+.65,y+.75,0xb98a52,true);b3(u-.3,u+.3,v+.4,v+.8,y+.4,y+.48,0x6a7f99);b3(u-.3,u+.3,v+.75,v+.82,y+.48,y+1,0x6a7f99);b3(u-.05,u+.05,v-.05,v+.05,y,y+.65,0x444444)}
 b3(m-.8,m+.8,.9,1.5,y,y+.8,0x7a5230,true);b3(m-2,m+2,.11,.18,y+1,y+2.3,0x1f5c3f)}
function room(id,u0,u1,y,type,status){
 rooms.push({id,type,status,x0:BX,x1:BX+7,z0:wz(u1),z1:wz(u0),y});
 const two=u1-u0>=9&&type!='glass',ds=type=='single'||!two?[(u0+u1)/2-.6]:[u0+.5,u1-1.7];
 if(type=='glass'){const m=(u0+u1)/2;wall('z',wx(7),wz(u1),wz(u0),y,[[wz(u1)+.2,wz(m)-.6,'g'],[wz(m)-.6,wz(m)+.6,'d'],[wz(m)+.6,wz(u0)-.2,'g']]);door(id+'_DOOR_01','z',wx(7),wz(m)-.6,1.2,y,-1,true)}
 else{const o=ds.map(u=>[wz(u+1.2),wz(u),'d']);if(u1-u0>=9)o.push(two?[wz(u1-2.3),wz(u0+2.3),'w']:[wz(u0+3),wz(u0+.8),'w']);
  wall('z',wx(7),wz(u1),wz(u0),y,o);ds.forEach((u,i)=>door(id+'_DOOR_0'+(i+1),'z',wx(7),wz(u+1.2),1.2,y,-1))}
 wall('z',wx(0),wz(u1),wz(u0),y,u1-u0>=9?[[wz(u1-1),wz(u1-3.5),'w'],[wz(u0+3.5),wz(u0+1),'w']]:[[wz(u1-1.2),wz(u0+1.2),'w']]);
 wall('x',wz(u0),BX,BX+7,y);wall('x',wz(u1),BX,BX+7,y);
 label(id,wx(7.12),y+2.85,wz((u0+u1)/2),2.6,Math.PI/2)}
for(let L=0;L<3;L++){
 const y=L*H;G='building_3_floor_'+(L+1);
 const slab=(u0,u1,v0,v1)=>{if(L){b3(u0,u1,v0,v1,y-.2,y,0xbdb9ae);b3f(u0,u1,v0,v1,y)}else b3(u0,u1,v0,v1,0,.06,0xbdb9ae)};
 slab(0,13.5,0,7);slab(18,54,0,7);slab(58.5,72,0,7);slab(13.5,18,6,7);slab(54,58.5,6,7);slab(0,72,7,9.5);
 if(L)b3(0,72,9.35,9.5,y,y+1.05,0x2f55a4),col.push({x0:wx(9.35),x1:wx(9.5),z0:wz(72),z1:wz(0),y0:y,y1:y+1.4}),b3(0,.15,7,9.5,y,y+1.4,0x2f55a4,true),b3(71.85,72,7,9.5,y,y+1.4,0x2f55a4,true);
 for(let u=0;u<=72;u+=4.5)b3(u-.15,u+.15,9.1,9.4,y,y+H-.2,0xf7f5ee,true);
 const n=i=>'B3_F'+(L+1)+'_ROOM_0'+i;
 if(L==0){[0,4.5,9,13.5,58.5,63,67.5,72].forEach(u=>b3(u-.2,u+.2,.1,.5,0,H,0xf7f5ee,true));
  room(n(1),18,27,0,'single','PLACEHOLDER');room(n(2),27,36,0,'class2','PLACEHOLDER');
  rooms.push({id:'B3_F1_ZONE_03',status:'PLACEHOLDER: รอข้อมูลผนัง/ประตู',x0:BX,x1:BX+7,z0:wz(54),z1:wz(36),y:0});
  for(let u=40.5;u<=54;u+=4.5)b3(u-.2,u+.2,.1,.5,0,H,0xf7f5ee,true)}
 if(L==1){[[1,0,4.5,'ห้องน้ำหญิง'],[2,4.5,13.5],[3,18,27],[4,27,36],[5,36,45],[6,45,54],[7,58.5,67.5],[8,67.5,72,'ห้องน้ำชาย']].forEach(([i,a,b,wc])=>{room(n(i),a,b,y,wc||'class',wc?'CONFIRMED':'CONFIRMED (ตกแต่งพื้นฐาน)');
   if(wc){label(wc,wx(7.13),y+2.45,wz((a+b)/2),1.8,Math.PI/2);for(let u=a+.2;u<b;u+=1.35)b3(u,u+.08,.1,2,y,y+1.8,0x5b8fc9,true)}else if(i>2&&i<7)furn(a,b,y)});furn(4.5,13.5,y);furn(58.5,67.5,y)}
 if(L==2){room(n(1),0,13.5,y,'glass','CONFIRMED ตำแหน่ง / APPROXIMATE ขนาด');[18,27,36,45].forEach((a,i)=>{room(n(i+2),a,a+9,y,'class','CONFIRMED');furn(a,a+9,y)});room(n(6),58.5,72,y,'glass','CONFIRMED ตำแหน่ง / APPROXIMATE ขนาด')}
}
/* บันไดสองช่วงมีชานพัก */
G='building_3_stairs';
[13.5,54].forEach((u,s)=>{const id=s?'B3_STAIR_RIGHT':'B3_STAIR_LEFT';
 for(let L=0;L<2;L++){const y=L*H;[[u,u+2.25,0],[u+2.25,u+4.5,1]].forEach(([a,b,k])=>{
   const h=v=>k?y+H/2+(v-1.5)/4.5*H/2:y+(6-v)/4.5*H/2;
   surf.push({x0:wx(1.5),x1:wx(6),z0:wz(b),z1:wz(a),h:x=>h(x-BX),id});
   for(let i=0;i<10;i++){const v=1.5+i*.45,t=h(v+.225);b3(a+.05,b-.05,v,v+.45,t-.22,t,i%2?0x8d8a84:0xa5a29b);if(i%3==1)b3(k?b-.12:a+.08,k?b-.08:a+.12,v,v+.06,t,t+1,0x2f55a4)}});
  b3(u,u+4.5,0,1.5,y+H/2-.2,y+H/2,0xa5a29b);b3f(u,u+4.5,0,1.5,y+H/2)}
 b3(u+2.2,u+2.3,1.5,6,0,8.2,0xd9d6cc,true);b3(u+2.3,u+4.5,3.4,3.55,0,1.4,0xd9d6cc,true);
 b3(u,u+2.25,5.95,6.05,2*H,2*H+1.4,0x2f55a4,true);
 for(let L=0;L<3;L++){wall('z',wx(0),wz(u+4.5),wz(u),L*H,[[wz(u+3.5),wz(u+1),'w']]);wall('x',wz(u),BX,BX+7,L*H);wall('x',wz(u+4.5),BX,BX+7,L*H)}});
G='building_3_floor_3';b3(0,72,0,9.5,3*H-.2,3*H,0xf7f5ee);
[13.5,54].forEach(u=>{for(let L=0;L<2;L++){const y=L*H+3.3;b3(u-.1,u+.1,0,7,y,y+.2,0xf1efe6);b3(u+4.4,u+4.6,0,7,y,y+.2,0xf1efe6);b3(u,u+4.5,-.1,.1,y,y+.2,0xf1efe6)}});
b3(-.6,72.6,10.3,10.45,3*H,3*H+.15,0x2f55a4);b3(-.6,72.6,-.8,10.3,3*H,3*H+.3,0xf7f5ee,true);
function roof(x,z,w,l,y,h,c,along){const s=new T.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(0,h);const m=new T.Mesh(new T.ExtrudeGeometry(s,{depth:l,bevelEnabled:false}),new T.MeshLambertMaterial({color:c}));m.geometry.translate(0,0,-l/2);m.position.set(x,y,z);if(along)m.rotation.y=Math.PI/2;m.castShadow=true;scene.add(m)}
roof(wx(4.75),wz(36),11.4,73.5,3*H+.3,2.6,0x2457c5);label('อาคาร 3',wx(9.56),2*H,wz(36),5,Math.PI/2);

/* หอประชุม (ภายใน APPROXIMATE) */
G='auditorium';const ax=-74,bx=-25,az=-60,bz=-27,mx=(ax+bx)/2,mz=(az+bz)/2,AC=0xf0e8d4;
flat(ax,bx,az,bz,.07,0xc9a979);
wall('z',bx,az,bz,0,[[mz-9,mz-6,'d'],[mz+6,mz+9,'d']],AC,6);
[[mz-9,1],[mz+6,2]].forEach(([p,i])=>{door('AUD_DOOR_0'+i+'A','z',bx,p,1.5,0,-1);
 const n=doors.length;door('AUD_DOOR_0'+i+'B','z',bx,p+1.5,1.5,0,-1);const d=doors[n];d.g.position.z=p+3;d.g.rotation.y=d.base=Math.PI/2;d.target=Math.PI});
wall('z',ax,az,bz,0,[],AC,6);[az,bz].forEach(z=>wall('x',z,ax,bx,0,[[-66,-62,'w'],[-54,-50,'w'],[-42,-38,'w'],[-34,-30,'w']],AC,6));
box(bx+.11,bx+.2,4,4.8,az-.2,bz+.2,0xe8772e);box(ax,bx,6,6.2,az,bz,0xd8d4c8,true);roof(mx,mz,36,52,6.2,4.5,0x8a8d91,true);
label('หอประชุมเฉลิมพระเกียรติ',bx+.25,5.4,mz,16,Math.PI/2);
for(let z=az;z<=bz;z+=5.5)if(Math.abs(Math.abs(z-mz)-7.5)>2.5)box(bx+1.8,bx+2.3,0,4,z-.25,z+.25,0xf7f5ee,true);box(bx,bx+2.8,4,4.3,az,bz,0xe8772e);
box(ax+.2,ax+8,0,.8,mz-11,mz+11,0x8a5a32);floor(ax+.2,ax+8,mz-11,mz+11,.8);box(ax+8,ax+9,0,.4,mz-11,mz+11,0x9a6a42);floor(ax+8,ax+9,mz-11,mz+11,.4);
box(ax+.2,ax+.5,.8,5.6,mz-11,mz+11,0x8b1e2d);[-1,1].forEach(k=>box(ax+.5,ax+1,.8,5.6,mz+k*11-.5,mz+k*11+.5,0x6e1522));box(ax+.2,ax+1.1,5,5.8,mz-11.5,mz+11.5,0x6e1522);

/* อาคารอื่น: ภายนอก + PLACEHOLDER */
G='building_1';{const a=X(378),b=X(566),c=Z(810),d=Z(866);box(a,b,0,14,c,d,0xf1efe6,true);for(let L=0;L<4;L++){box(a-1,b+1,L*H+.1,L*H+1.1,c-1,d+1,0x2f55a4,!L);for(let x=a+2;x<b-2;x+=3.5)box(x,x+2.4,L*H+1.4,L*H+2.8,c-.06,d+.06,'glass')}for(let x=a;x<=b;x+=9)box(x-.3,x+.3,0,14,d+.6,d+1.2,0xf7f5ee,true);box(a-1,b+1,14,14.5,c-1,d+1,0x9aa0a8);for(let L=0;L<4;L++)for(let x=a+2;x<b-2;x+=3.5)[c-.1,d+.1].forEach(z=>{const y=L*H;box(x-.08,x+2.48,y+1.32,y+1.4,z-.04,z+.04,0xffffff);box(x-.08,x+2.48,y+2.8,y+2.88,z-.04,z+.04,0xffffff);[x-.04,x+1.2,x+2.44].forEach(q=>box(q-.04,q+.04,y+1.4,y+2.8,z-.04,z+.04,0xffffff))});
box(a+18,a+21,0,14.8,d+1,d+1.5,0xf7f5ee);label('ฝางวิทยายน',(a+b)/2,3*H+.6,d+1.3,11);label('อาคาร 1',(a+b)/2,H+.6,d+1.3,5)}
function shed(name,x0,x1,y0,y1,c,rc,open){const a=X(x0),b=X(x1),z0=Z(y0),z1=Z(y1),m=(a+b)/2;
 if(open){for(let x=a;x<=b+.1;x+=(b-a)/4)[z0,z1].forEach(z=>box(x-.2,x+.2,0,3.5,z-.2,z+.2,c,true));flat(a,b,z0,z1,.08,0xbdb9ae)}else{box(a,b,0,3.5,z0,z1,c,true);for(let x=a+1;x<b-2;x+=3)box(x,x+1.6,1,2.4,z1,z1+.05,'glass')}
 roof(m,(z0+z1)/2,z1-z0+1.5,b-a+1.5,3.5,2,rc,true);label(name,m,3,name=='ลานหลวงปู่ฝาง'?z0-.9:z1+.9,Math.min(8,b-a))}
G='cafeteria';shed('โรงอาหาร',207,307,600,675,0xd9d4c4,0x8a8d91,true);
for(let x=X(215);x<X(295);x+=5)for(let z=Z(610);z<Z(668);z+=4)box(x,x+2.4,.7,.8,z,z+1,0xb98a52,true);
G='other_buildings';shed('ห้องดนตรี',165,181,612,690,0xf1efe6,0xb5472f);shed('ห้องน้ำนักเรียน',398,492,660,684,0xe9eef2,0x2457c5);
shed('ห้องครู',372,404,904,932,0xf5dbe8,0xc04f8f);shed('ห้องสมุด',370,406,945,988,0xf1efe6,0x2457c5);shed('ลานหลวงปู่ฝาง',362,386,996,1035,0xe8b84a,0x8a3b2a,true);
/* ลานเสาธง สนามบาส ที่โล่ง */
flat(X(432),X(528),Z(920),Z(970),.08,0xbdb9ae);
{const x=X(480),z=30.4;
 [[4,3,.4,0xd8d5cc],[3,2,.8,0xeceae3]].forEach(([a,b,h,c])=>{box(x-a,x+a,h-.4,h,z-b,z+b,c);floor(x-a,x+a,z-b,z+b,h)});
 box(x-.6,x+.6,.8,1.4,z-.6,z+.6,0x2646a8,true);box(x-.09,x+.09,1.4,13,z-.09,z+.09,0xdddddd,true);box(x-.16,x+.16,13,13.25,z-.16,z+.16,0xd4a53a);
 let y=12.9;[[0xc0272d,1],[0xffffff,1],[0x21358c,2],[0xffffff,1],[0xc0272d,1]].forEach(([c,n])=>{box(x+.09,x+3.2,y-n*.33,y,z-.04,z+.04,c);y-=n*.33})}
flat(X(303),X(350),Z(725),Z(798),.08,0xb4553f);[730,793].forEach(p=>{box(X(326)-.1,X(326)+.1,0,3,Z(p)-.1,Z(p)+.1,0x444444,true);box(X(326)-.9,X(326)+.9,2.7,3.8,Z(p)-.05,Z(p)+.05,0xffffff)});
G='building_2_demolished';flat(X(386),X(558),Z(724),Z(782),.08,0xa8794f);
for(let i=0;i<60;i++)flat(X(390)+(i*37%63),X(390)+(i*37%63)+1.5,Z(728)+(i*17%19),Z(728)+(i*17%19)+1,.1,i%3?0x96693f:0xbb8d60);
G='football_field';flat(X(163),X(328),Z(785),Z(1022),.06,0x8fae55);flat(X(195),X(300),Z(850),Z(990),.08,0xb59566);
[800,1012].forEach(p=>{const z=Z(p),m=X(245);[m-3.6,m+3.6].forEach(x=>box(x-.1,x+.1,0,2.4,z-.1,z+.1,0xffffff,true));box(m-3.6,m+3.6,2.3,2.45,z-.1,z+.1,0xffffff)});
[[163,328,785,787],[163,328,1020,1022],[163,165,785,1022],[326,328,785,1022]].forEach(([a,b,c,d])=>flat(X(a),X(b),Z(c),Z(d),.11,0xd8d5cc));
/* โดมม้าหินอ่อน หลังอาคาร 1 */
G='other_buildings';{const a=X(378),b=X(566),z0=-26.2,z1=-19.4,zc=(z0+z1)/2,rad=3.65,base=3.1,rise=.55,len=b-a;
 flat(a,b,z0-.1,z1+.2,.075,0xc4bfb4);
 const m=new T.Mesh(new T.CylinderGeometry(rad,rad,len+.6,24,1,true,0,Math.PI),new T.MeshLambertMaterial({color:0x9ea3a8,side:T.DoubleSide}));m.rotation.z=Math.PI/2;m.scale.x=rise;m.position.set((a+b)/2,base,zc);m.castShadow=true;groups[G].add(m);
 for(let i=0;i<=12;i++){const x=a+len*i/12;[z0,z1].forEach(z=>box(x-.14,x+.14,0,base,z-.14,z+.14,0xd5d8db,true));
  const r=new T.Mesh(new T.TorusGeometry(rad,.08,6,24,Math.PI),new T.MeshLambertMaterial({color:0x6d7278}));r.rotation.y=Math.PI/2;r.scale.y=rise;r.position.set(x,base,zc);groups[G].add(r)}
 [z0,z1].forEach(z=>box(a,b,base-.15,base+.05,z-.08,z+.08,0x6d7278));
 col.push({x0:a,x1:b,z0,z1,y0:base,y1:base+2.2});
 for(let x=a+3;x<b-2;x+=6.1){const z=z0+1.5;box(x-.6,x+.6,.7,.82,z-.45,z+.45,0xe9e6e0,true);box(x-.15,x+.15,0,.7,z-.15,z+.15,0xb8b4ad);[-1.05,1.05].forEach(o=>{box(x+o-.22,x+o+.22,.4,.52,z-.6,z+.6,0xe9e6e0,true);box(x+o-.12,x+o+.12,0,.4,z-.4,z+.4,0xb8b4ad)})}
 label('โดมม้าหินอ่อน',a-.4,2.75,zc,5,-Math.PI/2)}
G='pond';const pa=X(410),pb=X(594),pc=Z(564),pd=Z(640);flat(pa,pb,pc,pd,.09,0x3f7d6e);[[pa,pb,pc-.6,pc],[pa,pb,pd,pd+.6],[pa-.6,pa,pc,pd],[pb,pb+.6,pc,pd]].forEach(r=>box(...r.slice(0,2),0,.5,...r.slice(2),0x9a8b72,true));
G='other_buildings';
function canopy(x0,z0,x1,z1,wd,one){const dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len,base=3.1,rise=.55,rad=wd/2+.2,g=new T.Group();
 g.position.set((x0+x1)/2,0,(z0+z1)/2);g.rotation.y=Math.atan2(-uz,ux);groups.other_buildings.add(g);
 const m=new T.Mesh(new T.CylinderGeometry(rad,rad,len+.6,24,1,true,0,Math.PI),new T.MeshLambertMaterial({color:0x9ea3a8,side:T.DoubleSide}));m.rotation.z=Math.PI/2;m.scale.x=rise;m.position.y=base;m.castShadow=true;g.add(m);
 const rm=new T.MeshLambertMaterial({color:0x6d7278}),n=Math.ceil(len/4.5);
 for(let i=0;i<=n;i++){const t=i/n,r=new T.Mesh(new T.TorusGeometry(rad,.08,6,24,Math.PI),rm);r.rotation.y=Math.PI/2;r.scale.y=rise;r.position.set(-len/2+len*t,base,0);g.add(r);
  (one?[1]:[-1,1]).forEach(k=>{const x=x0+dx*t-uz*k*wd/2,z=z0+dz*t+ux*k*wd/2;box(x-.13,x+.13,0,base,z-.13,z+.13,0xd5d8db,true)});
  if(one){const a=new T.Mesh(new T.BoxGeometry(.14,.16,wd),rm);a.position.set(-len/2+len*t,base-.05,0);g.add(a)}}
 [-1,1].forEach(k=>{const b=new T.Mesh(new T.BoxGeometry(len,.2,.16),rm);b.position.set(0,base-.05,k*wd/2);g.add(b)})}
canopy(-5.5,55.5,-7.7,72,2.4,true);
strip([-5.5,55.5],[-7.7,72],2.4,.07,0xcfcbc0);
for(let i=0;i<20;i++){const at=t=>[-5.5-2.2*t+1.35,55.5+16.5*t];strip(at(i/20),at((i+1)/20),.3,.13,i%2?0xf4f4f0:0xc4312f)}
canopy(22,zf(22)-9.5,58,zf(58)-9.5,5);
{const fx=z=>X(665)-(z-Z(520))*(X(665)-X(570))/(Z(995)-Z(520));canopy(fx(14)-4.3,14,fx(46)-4.3,46,5.6)}
G='trees';
const tg=new T.CylinderGeometry(.25,.4,3,6),lg=new T.IcosahedronGeometry(2.2,0),tm=new T.MeshLambertMaterial({color:0x6b4a2b}),lm=[0x3f7a32,0x2f6329,0x558b36].map(color=>new T.MeshLambertMaterial({color,flatShading:true}));
[[20,560],[60,555],[110,560],[30,620],[90,625],[140,590],[190,560],[215,575],[260,565],[345,610],[355,680],[405,697],[430,695],[460,698],[500,697],[530,695],[560,690],[570,640],[615,620],[612,680],[600,750],[30,700],[30,760],[35,830],[30,900],[35,980],[40,1050],[440,752],[90,742],[130,738],[560,880],[545,990],[640,540],[410,520],[500,530],[580,550],[130,500],[240,490],[330,495]].forEach(([p,q],i)=>{const x=X(p),z=Z(q);treeSpots.push([x,z]);const t=new T.Mesh(tg,tm),l=new T.Mesh(lg,lm[i%3]);t.position.set(x,1.5,z);l.position.set(x,4,z);l.scale.setScalar(.8+i%4*.15);t.castShadow=l.castShadow=true;groups.trees.add(t,l);col.push({x0:x-.3,x1:x+.3,z0:z-.3,z1:z+.3,y0:0,y1:3})});
G='environment';{const xs=[-140,-112,-84,-56,-28,18,46,92,120];xs.forEach(x=>{const z=zf(x)+3;box(x-.17,x+.17,0,10,z-.17,z+.17,0x9b9b93,true);box(x-.06,x+.06,9.4,9.52,z-1,z+1,0x555555)});for(let i=1;i<xs.length;i++)[-.8,0,.8].forEach(o=>strip([xs[i-1],zf(xs[i-1])+3+o],[xs[i],zf(xs[i])+3+o],.04,9.55,0x222222))}

/* รวมกล่องเป็น InstancedMesh */
const unit=new T.BoxGeometry(1,1,1),o=new T.Object3D();
for(const k in batch){const [g,c]=k.split('|'),l=batch[k],gl=c=='glass';const m=new T.InstancedMesh(unit,new T.MeshLambertMaterial(gl?{color:0x8fc7e8,transparent:true,opacity:.35,depthWrite:false}:{color:+c}),l.length);
 l.forEach(([a,b,c0,d,e,f],i)=>{o.position.set((a+b)/2,(c0+d)/2,(e+f)/2);o.scale.set(b-a,d-c0,f-e);o.updateMatrix();m.setMatrixAt(i,o.matrix)});m.castShadow=!gl;m.receiveShadow=true;m.frustumCulled=false;groups[g].add(m)}

/* ยกวัตถุตามระดับพื้น */
scene.updateMatrixWorld(true);
{const v=new T.Vector3(),mm=new T.Matrix4(),q=new T.Quaternion(),sc=new T.Vector3();
 const lift=o=>{if(o.userData.noLift||o===sun||o===sun.target)return;
  if(o.isInstancedMesh){for(let i=0;i<o.count;i++){o.getMatrixAt(i,mm);mm.decompose(v,q,sc);v.y+=hAt(v.x,v.z);mm.compose(v,q,sc);o.setMatrixAt(i,mm)}o.instanceMatrix.needsUpdate=true}
  else if(o.userData.drape){const a=o.geometry.attributes.position,inv=o.matrixWorld.clone().invert();for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);v.y+=hAt(v.x,v.z);v.applyMatrix4(inv);a.setXYZ(i,v.x,v.y,v.z)}a.needsUpdate=true;o.geometry.computeVertexNormals()}
  else{o.position.y+=hAt(o.position.x,o.position.z)}};
 scene.children.forEach(c=>{if(c.name in groups)c.children.forEach(lift);else if(c.isMesh||c.isGroup)lift(c)});
 col.forEach(c=>{const h=hAt((c.x0+c.x1)/2,(c.z0+c.z1)/2);c.y0+=h;c.y1+=h});
 doors.forEach(d=>{if(!d.leaves){const h=hAt(d.x,d.z);d.y+=h}else d.y=RH});
 {const g=new T.Mesh(new T.BoxGeometry(6.6,RH,6.2),new T.MeshLambertMaterial({color:0xb9b3a8}));g.position.set(-15.3,RH/2-.04,77.1);g.receiveShadow=true;scene.add(g)}
 /* กำแพงกันดินรอบลานหลวงปู่ฝาง */
 const w=new T.Mesh(new T.BoxGeometry(10.2,RH,17),new T.MeshLambertMaterial({color:0xb9b3a8}));w.position.set(5.5,RH/2-.04,64.5);w.receiveShadow=true;scene.add(w)}
const flats=[];for(const k in batch)if(!k.startsWith('school_ground'))batch[k].forEach(b=>{if(b[3]-b[2]<.05&&b[1]-b[0]>1.5)flats.push(b)});
if(window.decorateMap)decorateMap({root:scene,groups,col,surf,fences,doors,paths,trees:treeSpots,flats,hAt});
const defaults={};doors.forEach(d=>defaults[d.id]=d.open);
function setDoor(id,open){const d=doors.find(d=>d.id===id);if(!d||d.open===open)return;d.open=open;
 if(d.seg){if(open){const i=fences.indexOf(d.seg);if(i>=0)fences.splice(i,1)}else fences.push(d.seg)}
 else if(open){const i=col.indexOf(d.c);if(i>=0)col.splice(i,1)}else col.push(d.c)}
function segD(x,z,[a,b]){const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)}
const hit=(x,z,y,c,t=1.7)=>x+.3>c.x0&&x-.3<c.x1&&z+.3>c.z0&&z-.3<c.z1&&y+.45<c.y1&&y+t>c.y0;
return {
 root:scene, groups, hAt,
 spawn:{x:-2,y:RH,z:84}, doors, defaults, setDoor,
 floorAt(x,z,y){let h=hAt(x,z);for(const s of surf)if(x>=s.x0&&x<=s.x1&&z>=s.z0&&z<=s.z1){const v=s.h(x);if(v<=y+.5&&v>h)h=v}return h},
 // (fx,fz) = ตำแหน่งปัจจุบัน: ถ้าติดในประตูที่เพื่อนเพิ่งปิด ให้เดินออกได้
 blocked(x,z,py,fx,fz,tall){if(Math.abs(x)>200||z>130||z<-200||hAt(x,z)-py>.5)return true;
  if(py-hAt(x,z)<1.9&&fences.some(f=>segD(x,z,f)<.45&&!(segD(fx,fz,f)<.45&&segD(x,z,f)>segD(fx,fz,f))))return true;
  return col.some(c=>hit(x,z,py,c,tall)&&!(doors.some(d=>d.c===c)&&hit(fx,fz,py,c,tall)))},
 camBlocked(x,y,z){return y<hAt(x,z)+.35||col.some(c=>x>c.x0-.15&&x<c.x1+.15&&y>c.y0-.15&&y<c.y1+.15&&z>c.z0-.15&&z<c.z1+.15)},
 // ประตูใกล้ที่สุดที่กดได้
 near(x,y,z){let best=null,nd=1.9;for(const d of doors){const q=d.seg?segD(x,z,d.seg)*.6:Math.hypot(x-d.x,z-d.z);if(q<nd&&Math.abs(y-d.y)<1){best=d;nd=q}}return best},
 canToggle(d,people){return !people.some(p=>d.seg?d.open&&segD(p.x,p.z,d.seg)<.5:d.open===true&&hit(p.x,p.z,p.y,d.c))},
 update(dt){for(const d of doors){if(d.leaves)for(const l of d.leaves)l.g.position.lerp(d.open?l.target:l.base,Math.min(1,dt*3));else d.g.rotation.y+=((d.open?d.target:d.base)-d.g.rotation.y)*Math.min(1,dt*8)}},
 zone(x,y,z){const rm=rooms.find(r=>x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1&&Math.abs(y-r.y)<1);
  if(rm)return 'อาคาร 3 ชั้น '+(Math.round(rm.y/H)+1)+' • ห้อง';
  if(x>BX&&x<BX+9.5&&z>BZ-72&&z<BZ)return 'อาคาร 3 ชั้น '+(Math.min(2,Math.round(y/H))+1);
  if(z>zf(x))return 'หน้าโรงเรียน • ถนนมะลิวัลย์';
  if(x>-74&&x<-25&&z>-60&&z<-27)return 'หอประชุมเฉลิมพระเกียรติ';
  return 'โรงเรียนฝางวิทยายน'}
};
};
