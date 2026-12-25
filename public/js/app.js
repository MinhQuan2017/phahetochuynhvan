const SAMPLE={people:{},posts:{}};
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TABS=[['home','Trang chủ'],['tree','Sơ đồ'],['gio','Giỗ & mộ'],['news','Sinh hoạt'],['phaky','Phả ký'],['list','Phả hệ'],['people','Thành viên'],['rel','Quan hệ'],['admin','Quản trị']];
const MAIN=['home','tree','gio','news'];
let P={},posts={},tab='home',db=null,assets=null,dl=null,uid=null,canEdit=false,demo=false;
let closed=new Set(),view={x:0,y:20,s:.85},first=true,q='',unit='',relA='',relB='';
const urls={}; // ảnh tải lên khi xem thử
let C={},mode='tree',reqs={},settings={},asUser=false,myName='';
const admin=()=>(canEdit||demo)&&!asUser;
const TEMPLE=`<svg viewBox="0 0 800 660"><g stroke="#80190f" stroke-width="3" stroke-linejoin="round">
<path fill="#c4952f" d="M400 34a24 24 0 1 1-.1 0zM250 108q40-6 60-40q20 30 66 18M550 108q-40-6-60-40q-20 30-66 18"/>
<path fill="#80190f" d="M170 110H630Q660 170 760 165Q720 195 660 195H140Q80 195 40 165Q140 170 170 110Z"/>
<path fill="#d9b978" d="M200 195H600V250H200Z"/>
<path fill="#80190f" d="M130 250H670Q695 300 790 298Q750 325 690 325H110Q50 325 10 298Q105 300 130 250Z"/>
<path fill="#e6d3a8" d="M100 325H700V490H100Z"/>
<path fill="#80190f" d="M125 325h24v165h-24zM240 325h24v165h-24zM536 325h24v165h-24zM651 325h24v165h-24z"/>
<path fill="#9c4a22" d="M295 390H505V490H295ZM160 395h65v95h-65zM575 395h65v95h-65z"/><path fill="none" d="M347 390v100M400 390v100M453 390v100M192 395v95M607 395v95"/>
<path fill="#b9ab8c" d="M80 490H720V512H80ZM55 512H745V534H55ZM30 534H770V556H30Z"/>
<rect x="215" y="332" width="370" height="50" rx="4" fill="#80190f" stroke="#c4952f" stroke-width="6"/></g>
<text x="400" y="368" text-anchor="middle" font-family="Noto Serif Display,Georgia,serif" font-weight="800" font-size="34" fill="#f0d68a">HUỲNH VĂN TỘC</text><text x="400" y="635" text-anchor="middle" font-family="Noto Serif Display,Georgia,serif" font-weight="800" font-size="72" fill="#80190f" stroke="#c4952f" stroke-width="1.5">HUỲNH VĂN TỘC</text></svg>`;
function drawBg(){const f=settings.bg?.photo;$('#bg').innerHTML=f?`<img src="${esc(photo(f))}" alt=""><span class="name">HUỲNH VĂN TỘC</span>`:TEMPLE}

/* ---------- dữ liệu ---------- */
const live=()=>Object.entries(P).filter(([,p])=>!p.deleted).map(([id,p])=>({...p,...C[id],id}));
const get=id=>P[id]&&!P[id].deleted?{...P[id],...C[id],id}:null;
const byOrder=(a,b)=>(+a.birth||9999)-(+b.birth||9999)||a.order-b.order;
const kids=id=>live().filter(p=>p.kind==='blood'&&p.parentId===id).sort(byOrder);
const spouses=id=>live().filter(p=>p.kind==='spouse'&&p.spouseOf===id).sort(byOrder);
const roots=()=>live().filter(p=>p.kind==='blood'&&!get(p.parentId)).sort(byOrder);
const blood=p=>p.kind==='spouse'?get(p.spouseOf):p;
function chain(p){const a=[],seen=new Set();let c=blood(p);while(c&&!seen.has(c.id)){seen.add(c.id);a.push(c);c=get(c.parentId)}return a}
const doi=p=>chain(p).length;
const units=p=>chain(p).filter(x=>x.unitName).map(x=>x.unitName).reverse();
const years=p=>(p.birth||'?')+(p.living?' – nay':' – '+(p.death||'?'));
const photo=id=>id?(urls[id]||'/_blob/'+encodeURIComponent(id)):'';
const av=(p,c='')=>`<span class="av ${p.gender==='f'?'f':''} ${c}">${p.photo?`<img src="${esc(photo(p.photo))}" alt="">`:esc((w=>/^\d+$/.test(w)?w:w[0])(p.name.trim().split(/\s+/).pop()||'?'))}</span>`;
function toast(m){const t=$('#toast');($('#dlg').open?$('#dlg'):document.body).append(t);t.textContent=m;t.hidden=false;clearTimeout(t.h);t.h=setTimeout(()=>t.hidden=true,4000)}
const CONTACT=['phone','address','map'];
async function save(col,id,data){
  try{
    if(col==='people'){data={...data};const c={};let has=false;for(const k of CONTACT){if(k in data){c[k]=data[k]||'';has=true;delete data[k]}}
      if(has&&CONTACT.some(k=>c[k]!==(C[id]?.[k]||''))){if(db)await db.doc('contacts/'+id).set(c);C={...C,[id]:c}}}
    if(db)await db.doc(col+'/'+id).set(data);(col==='people'?P:posts)[id]=data;render();return true}
  catch(e){toast('Chưa lưu được. Kiểm tra mạng và quyền sửa rồi thử lại.');return false}}
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

/* ---------- khung ---------- */
function render(){
  const n_=pending().length;$('#nav').innerHTML=TABS.map(([k,n])=>[k,k!=='admin'?n:(admin()?'Quản trị':'Đề nghị')+(n_?' ('+n_+')':'')]).map(([k,n])=>`<button class="${MAIN.includes(k)?'':'d'}" data-tab="${k}" aria-current="${k===tab}">${n}</button>`).join('')+`<button class="m" data-tab="more" aria-current="${!MAIN.includes(tab)}">Thêm${n_?' ('+n_+')':''}</button>`;
  const b=$('#banner'),n=pending().length;
  b.hidden=!(demo||asUser||(admin()&&n));
  b.innerHTML=asUser?'Đang xem như người dùng. <button data-asuser>Trở lại quản trị</button>':demo?'Đang xem thử. Thay đổi sẽ không được lưu.':`Có ${n} đề nghị chờ duyệt. <button data-tab="admin">Xem</button>`;
  ({home:vHome,gio:vGio,phaky:vPhaKy,more:vMore,tree:vTree,list:vList,people:vPeople,rel:vRel,news:vNews,admin:vAdmin})[tab]()}
const unitOptions=()=>'<option value="">Toàn tộc</option>'+live().filter(p=>p.unitName).sort((a,b)=>doi(a)-doi(b)||byOrder(a,b)).map(p=>`<option value="${p.id}" ${unit===p.id?'selected':''}>${esc(p.unitName)} (${esc(p.name)})</option>`).join('');
const tools=()=>`<div class="bar"><select id="unit" aria-label="Chọn phái, chi, nhánh">${unitOptions()}</select><button data-lv="2">Đến đời 2</button><button data-lv="3">Đến đời 3</button><button data-lv="99">Bung tất cả</button></div>`;
const top_=()=>get(unit)?[get(unit)]:roots();
const empty=()=>`<div class="card">Gia phả chưa có ai. ${admin()?'<button class="pri" data-add="child" data-id="">Thêm Thủy tổ</button>':'Người quản trị sẽ thêm thành viên.'}</div>`;

/* ---------- sơ đồ ---------- */
const COLORS=['#80190f','#2f6b5c','#35568f','#8a5a12','#6d3a7c','#56661c'];
const phai=()=>live().filter(p=>p.unitType==='Phái').sort(byOrder);
function color(p){const list=phai().map(x=>x.id),h=chain(p).find(x=>list.includes(x.id));return h?COLORS[list.indexOf(h.id)%COLORS.length]:'#9a7320'}
function fanSvg(){
  const root=top_()[0],leaves={},count=p=>leaves[p.id]??=Math.max(1,kids(p.id).reduce((a,c)=>a+count(c),0));
  let depth=0;const items=[];
  (function walk(p,a0,a1,d){depth=Math.max(depth,d);items.push({p,a0,a1,d});let a=a0;for(const c of kids(p.id)){const b=a+(a1-a0)*count(c)/count(p);walk(c,a,b,d+1);a=b}})(root,0,Math.PI*2,0);
  const R0=80,W_=120,R=R0+depth*W_+10,pt=(r,a)=>`${(R+r*Math.sin(a)).toFixed(1)} ${(R-r*Math.cos(a)).toFixed(1)}`;
  let out=`<circle cx="${R}" cy="${R}" r="${R0}" fill="#80190f" data-open="${root.id}"/><text x="${R}" y="${R+5}" text-anchor="middle" font-size="14" font-weight="700" fill="#f0d68a" pointer-events="none">${esc(root.name)}</text>`;
  for(const{p,a0,a1,d}of items){if(!d)continue;const r0=R0+(d-1)*W_,r1=r0+W_,e=Math.min(a1,a0+6.2831),big=e-a0>Math.PI?1:0,m=(a0+a1)/2,rm=(r0+r1)/2;
    let rot=m*180/Math.PI-90;if(m>Math.PI)rot+=180;
    out+=`<path data-open="${p.id}" fill="${color(p)}" fill-opacity="${1-(d-1)*.09}" stroke="#f0d68a" stroke-width="1.5" d="M${pt(r0,a0)}L${pt(r1,a0)}A${r1} ${r1} 0 ${big} 1 ${pt(r1,e)}L${pt(r0,e)}A${r0} ${r0} 0 ${big} 0 ${pt(r0,a0)}Z"><title>${esc(p.name)}</title></path><text transform="translate(${pt(rm,m)}) rotate(${rot.toFixed(1)})" text-anchor="middle" dominant-baseline="middle" font-size="12" fill="#fff" pointer-events="none">${esc(p.name)}</text>`}
  return{size:R*2,body:out}}
function treeSvg(){
  const keep=closed;closed=new Set();draw();const all=live().filter(p=>pos[p.id]);let out='';
  const paths=$('#canvas svg').innerHTML.replaceAll('<path ','<path fill="none" stroke="#c4952f" stroke-width="2" ');
  for(const p of all){const{x,y}=pos[p.id],t=(dy,txt,sz,w,f)=>`<text x="${x+W/2}" y="${y+dy}" text-anchor="middle" font-size="${sz}" font-weight="${w}" fill="${f}">${esc(txt)}</text>`;
    out+=`<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="8" fill="#fbfbf7" stroke="#c9c6b9"/><rect x="${x}" y="${y}" width="${W}" height="6" fill="${color(p)}"/>`+t(30,p.name,14,700,'#22201d')+t(48,years(p)+' · Đời '+doi(p),11,400,'#6a675f')+spouses(p.id).slice(0,3).map((q,i)=>t(68+i*16,'⚭ '+q.name,12,400,'#22201d')).join('')+(p.unitName?t(118,p.unitName,11,700,'#80190f'):'')}
  const r={w:box.w,h:box.h,body:paths+out};closed=keep;draw();return r}
async function exportPng(){
  let w,h,body;if(mode==='fan'){const f=fanSvg();w=h=f.size;body=f.body}else({w,h,body}=treeSvg());
  const W2=Math.max(w,700),H2=h+80,k=Math.min(3,7000/W2,7000/H2);
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W2*k}" height="${H2*k}" viewBox="0 0 ${W2} ${H2}" font-family="serif"><rect width="100%" height="100%" fill="#f6f3e8"/><text x="${W2/2}" y="50" text-anchor="middle" font-size="36" font-weight="800" fill="#80190f">GIA PHẢ HUỲNH VĂN TỘC</text><g transform="translate(${(W2-w)/2} 80)">${body}</g></svg>`;
  try{const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);await img.decode();
    const c=document.createElement('canvas');c.width=W2*k;c.height=H2*k;c.getContext('2d').drawImage(img,0,0);
    const blob=await new Promise(r=>c.toBlob(r,'image/png'));await dl.save({filename:'gia-pha-huynh-van.png',data:blob})}
  catch(x){if(x?.code!=='declined')toast('Chưa xuất được ảnh. Hãy chọn một phái hoặc chi rồi thử lại.')}}
const modeBar=()=>`<div class="bar"><button data-mode="tree" class="${mode==='tree'?'pri':''}">Sơ đồ cây</button><button data-mode="fan" class="${mode==='fan'?'pri':''}">Biểu đồ quạt</button>${dl?'<button data-png>Tải ảnh khổ lớn</button>':''}</div><div class="rel">${phai().map((p,i)=>`<span class="tag" style="background:${COLORS[i%COLORS.length]};color:#fff">${esc(p.unitName)}</span>`).join('')}</div>`;
const W=190,H=128,GX=18,GY=52;
function vTree(){
  if(!live().length){$('#main').innerHTML=empty();return}
  if(mode==='fan'){const f=fanSvg();$('#main').innerHTML=modeBar()+`<div class="bar"><select id="unit" aria-label="Chọn phái, chi, nhánh">${unitOptions()}</select></div><svg id="fan" viewBox="0 0 ${f.size} ${f.size}">${f.body}</svg>`;return}
  $('#main').innerHTML=modeBar()+tools()+`<div class="bar"><input id="find" type="search" placeholder="Tìm tên trên sơ đồ" aria-label="Tìm tên"><button data-z="1.25" aria-label="Phóng to">＋</button><button data-z="0.8" aria-label="Thu nhỏ">－</button><button data-z="fit">Vừa khung</button></div><div id="stage"><div id="canvas"></div></div><p style="color:var(--mute)">Kéo để di chuyển, chụm hai ngón để phóng to. Chạm vào tên để xem hồ sơ, nút dưới mỗi ô để thu hoặc bung.</p>`;
  draw();if(first){center();first=false}apply();pan($('#stage'))}
let box={w:0,h:0},pos={};
function draw(){
  const memo={};pos={};let html='',paths='',maxY=0;
  const ch=p=>closed.has(p.id)?[]:kids(p.id);
  const width=p=>memo[p.id]??=Math.max(W,ch(p).reduce((s,c)=>s+width(c)+GX,-GX));
  function place(p,left,depth){
    const w=width(p),x=left+(w-W)/2,y=depth*(H+GY)+10,c=ch(p),all=kids(p.id).length;pos[p.id]={x,y};maxY=Math.max(maxY,y+H);
    html+=`<div class="node ${p.gender==='f'?'f':''}" id="n-${p.id}" style="left:${x}px;top:${y}px;border-top-color:${color(p)}"><button class="who" data-open="${p.id}">${av(p)}<span><b>${esc(p.name)}</b><small>${esc(years(p))} · Đời ${doi(p)}</small></span></button>${spouses(p.id).slice(0,2).map(s=>`<button class="sp" data-open="${s.id}">⚭ ${esc(s.name)}</button>`).join('')}${p.unitName?`<div><span class="tag">${esc(p.unitName)}</span></div>`:''}${all?`<button class="tog" data-fold="${p.id}" aria-expanded="${!closed.has(p.id)}">${closed.has(p.id)?'＋ '+all+' con':'－ thu gọn'}</button>`:''}</div>`;
    let cx=left+(w-c.reduce((s,k)=>s+width(k)+GX,-GX))/2;
    for(const k of c){place(k,cx,depth+1);const a=x+W/2,b=pos[k.id].x+W/2,y1=y+H,y2=pos[k.id].y,m=y1+GY/2+4;paths+=`<path d="M${a} ${y1}V${m}H${b}V${y2}"/>`;cx+=width(k)+GX}
  }
  let left=10;for(const r of top_()){place(r,left,0);left+=width(r)+60}
  box={w:left,h:maxY+30};
  $('#canvas').innerHTML=`<svg width="${box.w}" height="${box.h}">${paths}</svg>`+html}
function center(){const st=$('#stage'),r=top_()[0];if(!r||!pos[r.id])return;view.s=st.clientWidth<600?.75:.9;view.x=st.clientWidth/2-(pos[r.id].x+W/2)*view.s;view.y=16}
function apply(){const c=$('#canvas');if(c)c.style.transform=`translate(${view.x}px,${view.y}px) scale(${view.s})`}
function zoom(f,cx,cy){const s=Math.min(2,Math.max(.08,view.s*f)),k=s/view.s;view.x=cx-(cx-view.x)*k;view.y=cy-(cy-view.y)*k;view.s=s;apply()}
function pan(st){
  st.onscroll=()=>{st.scrollLeft=st.scrollTop=0};const pts=new Map();let moved=0,dist=0;
  st.onpointerdown=e=>{pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===1)moved=0;dist=0};
  st.onpointermove=e=>{const o=pts.get(e.pointerId);if(!o)return;const n=[e.clientX,e.clientY];
    if(pts.size===1){moved+=Math.abs(n[0]-o[0])+Math.abs(n[1]-o[1]);if(moved>6){st.setPointerCapture(e.pointerId);view.x+=n[0]-o[0];view.y+=n[1]-o[1];apply()}}
    pts.set(e.pointerId,n);
    if(pts.size===2){moved=99;const[a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),r=st.getBoundingClientRect();if(dist)zoom(d/dist,(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top);dist=d}};
  st.onpointerup=st.onpointercancel=e=>{pts.delete(e.pointerId);dist=0};
  st.addEventListener('click',e=>{if(moved>6){e.stopPropagation();e.preventDefault()}},true);
  st.onwheel=e=>{e.preventDefault();const r=st.getBoundingClientRect();zoom(e.deltaY<0?1.12:.89,e.clientX-r.left,e.clientY-r.top)}}

/* ---------- phả hệ dạng cây dọc ---------- */
function vList(){
  if(!live().length){$('#main').innerHTML=empty();return}
  const li=p=>{const c=kids(p.id),o=!closed.has(p.id);return `<li><div class="row">${c.length?`<button class="fold" data-fold="${p.id}" aria-expanded="${o}" aria-label="Thu hoặc bung">${o?'▾':'▸'}</button>`:'<span class="fold"></span>'}<button class="open" data-open="${p.id}">${av(p)}<span><b>${esc(p.name)}</b> ${p.unitName?`<span class="tag">${esc(p.unitName)}</span>`:''}<br><small>Đời ${doi(p)} · ${esc(years(p))}${spouses(p.id).map(s=>' · ⚭ '+esc(s.name)).join('')}</small></span></button></div>${c.length&&o?`<ul>${c.map(li).join('')}</ul>`:''}</li>`};
  $('#main').innerHTML=tools()+`<ul class="tree">${top_().map(li).join('')}</ul>`}

/* ---------- âm lịch Việt Nam (thuật toán Hồ Ngọc Đức, múi giờ +7) ---------- */
const DR=Math.PI/180,INT=Math.floor,sin=x=>Math.sin(x*DR);
function newMoon(k){const T=k/1236.85,T2=T*T,T3=T2*T;
  const Jd=2415020.75933+29.53058868*k+.0001178*T2-.000000155*T3+.00033*sin(166.56+132.87*T-.009173*T2);
  const M=359.2242+29.10535608*k-.0000333*T2-.00000347*T3,N=306.0253+385.81691806*k+.0107306*T2+.00001236*T3,F=21.2964+390.67050646*k-.0016528*T2-.00000239*T3;
  const C1=(.1734-.000393*T)*sin(M)+.0021*sin(2*M)-.4068*sin(N)+.0161*sin(2*N)-.0004*sin(3*N)+.0104*sin(2*F)-.0051*sin(M+N)-.0074*sin(M-N)+.0004*sin(2*F+M)-.0004*sin(2*F-M)-.0006*sin(2*F+N)+.001*sin(2*F-N)+.0005*sin(2*N+M);
  return INT(Jd+C1-(-.000278+.000265*T+.000262*T2)+.5+7/24)}
function sunSeg(day){const T=(day-.5-7/24-2451545)/36525,T2=T*T,M=357.5291+35999.0503*T-.0001559*T2-.00000048*T*T2,L0=280.46645+36000.76983*T+.0003032*T2;
  const L=L0+(1.9146-.004817*T-.000014*T2)*sin(M)+(.019993-.000101*T)*sin(2*M)+.00029*sin(3*M);return INT((((L%360)+360)%360)/30)}
const jdn=(d,m,y)=>Math.round(Date.UTC(y,m-1,d)/864e5)+2440588;
function month11(y){const k=INT((jdn(31,12,y)-2415021)/29.530588853),n=newMoon(k);return sunSeg(n)>=9?newMoon(k-1):n}
function solar(d,m,y){
  const a=month11(m<11?y-1:y),b=month11(m<11?y:y+1),k=INT(.5+(a-2415021.076998695)/29.530588853);let off=(m-11+12)%12;
  if(b-a>365){let i=1,last,arc=sunSeg(newMoon(k+1));do{last=arc;i++;arc=sunSeg(newMoon(k+i))}while(arc!==last&&i<14);if(off>=i-1)off++}
  const start=newMoon(k+off);return new Date((Math.min(start+d-1,newMoon(k+off+1)-1)-2440588)*864e5)}
function parseGio(v){const m=String(v||'').match(/^\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*$/);return m&&+m[1]>=1&&+m[1]<=30&&+m[2]>=1&&+m[2]<=12?[+m[1],+m[2]]:null}
const today=()=>{const n=new Date();return Date.UTC(n.getFullYear(),n.getMonth(),n.getDate())};
const fmt=d=>[d.getUTCDate(),d.getUTCMonth()+1,d.getUTCFullYear()].map(v=>String(v).padStart(2,'0')).join('/');
function upcoming(){const t=today(),y=new Date(t).getUTCFullYear();
  return live().filter(p=>!p.living&&parseGio(p.gio)).map(p=>{const[d,m]=parseGio(p.gio),date=[y-1,y,y+1].map(v=>solar(d,m,v)).find(x=>x.getTime()>=t);return{p,date,days:Math.round((date-t)/864e5)}}).sort((a,b)=>a.days-b.days)}
const phoneNum=v=>{let n=String(v||'').replace(/[^\d+]/g,'').replace(/^\+?84/,'0');return /^0\d{8,10}$/.test(n)?n:''};
const mapUrl=(link,addr)=>String(link||'').startsWith('https://')?link:addr?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(addr):'';

/* ---------- trang chủ, phả ký, giỗ & mộ ---------- */
const gioRow=({p,date,days})=>`<div class="card" style="margin-bottom:8px"><b>${esc(p.name)}</b> · ${esc(p.gio)} âm lịch<br><small>Dương lịch ${fmt(date)} · ${days?'còn '+days+' ngày':'hôm nay'}</small><div class="rel"><button class="pri" data-remind="${p.id}">Nhắc qua Zalo</button><button data-open="${p.id}">Hồ sơ</button></div></div>`;
const noGio='<p class="card">Chưa có ngày giỗ nào. Mở hồ sơ người đã mất, chọn Sửa và nhập ngày/tháng âm lịch.</p>';
function vHome(){
  const a=live(),g=upcoming(),soon=g.filter(x=>x.days<=30),news=Object.values(posts).filter(p=>!p.deleted).sort((x,y)=>y.date.localeCompare(x.date)).slice(0,3);
  $('#main').innerHTML=`<div class="card"><h2>Kính chào bà con</h2><p><b>${a.length}</b> người · <b>${Math.max(0,...a.map(doi))}</b> đời · <b>${phai().length}</b> phái</p><div class="rel"><button class="pri" data-tab="tree">Xem sơ đồ</button><button data-tab="phaky">Đọc Phả ký</button><button data-big>${document.body.classList.contains('big')?'Chữ thường':'Chữ to'}</button></div></div>
  <h2 style="margin:18px 0 8px">Giỗ sắp tới</h2>${(soon.length?soon:g.slice(0,3)).map(gioRow).join('')||noGio}
  <h2 style="margin:18px 0 8px">Tin mới</h2>${news.map(p=>`<div class="card" style="margin-bottom:8px"><span class="tag">${esc(p.category)}</span> <b>${esc(p.title)}</b></div>`).join('')||'<p class="card">Chưa có tin.</p>'}<button data-tab="news">Xem tất cả tin</button>`}
function vMore(){$('#main').innerHTML='<div class="grid">'+TABS.filter(([k])=>!MAIN.includes(k)).map(([k,n])=>`<button class="card" data-tab="${k}">${k==='admin'&&!admin()?'Đề nghị':n}</button>`).join('')+'</div>'}
const PK=[['origin','Nguồn gốc dòng họ'],['rules','Tộc ước, gia huấn'],['merit','Người có công, thành đạt']];
function vPhaKy(){const d=settings.phaky||{};
  $('#main').innerHTML=PK.map(([k,t])=>`<article class="card" style="margin-bottom:10px"><h2>${t}</h2><p style="white-space:pre-wrap">${esc(d[k]||'Chưa có nội dung.')}</p></article>`).join('')+(admin()?'<button class="pri" data-pkedit>Sửa Phả ký</button>':'')}
function pkForm(){const d=settings.phaky||{};
  show(`<h2>Sửa Phả ký</h2><form class="form" id="kf">${PK.map(([k,t])=>`<label class="full">${t}<textarea id="k-${k}" rows="6">${esc(d[k])}</textarea></label>`).join('')}<div class="full rel"><button class="pri">Lưu</button><button type="button" data-close>Hủy</button></div></form>`);
  $('#kf').onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(PK.map(([k])=>[k,$('#k-'+k).value.trim()]));
    try{if(db)await db.doc('settings/phaky').set(v);settings={...settings,phaky:v};close()}catch(x){toast('Chưa lưu được. Thử lại.')}}}
function vGio(){
  const g=upcoming(),dead=live().filter(p=>!p.living&&(p.grave||p.graveMap||p.gravePhoto));
  $('#main').innerHTML=`<h2 style="margin-bottom:8px">Ngày giỗ</h2>${g.length&&dl?'<div class="card" style="margin-bottom:10px">Tải lịch giỗ rồi mở bằng ứng dụng Lịch trên điện thoại. Điện thoại sẽ tự báo trước 3 ngày.<div class="rel"><button data-ics>Tải lịch giỗ 3 năm</button></div></div>':''}${g.map(gioRow).join('')||noGio}
  <h2 style="margin:18px 0 8px">Mộ phần</h2><div class="grid">${dead.map(p=>`<div class="card"><b>${esc(p.name)}</b><p>${esc(p.grave)}</p><div class="rel">${mapUrl(p.graveMap,'')?`<a class="btn" href="${esc(p.graveMap)}" target="_blank" rel="noopener">Chỉ đường</a>`:''}<button data-open="${p.id}">Hồ sơ</button></div></div>`).join('')||'<p class="card">Chưa có thông tin mộ phần.</p>'}</div>`}
function remind(id){
  const x=upcoming().find(v=>v.p.id===id);if(!x)return;
  const msg=`Kính báo bà con Huỳnh Văn tộc: ngày ${x.p.gio} âm lịch (dương lịch ${fmt(x.date)}) là ngày giỗ ${x.p.name}. Kính mời con cháu về dự.`;
  const to=live().filter(p=>p.living&&phoneNum(p.phone));
  show(`<h2>Nhắc giỗ qua Zalo</h2><p>Sao chép lời nhắn, mở Zalo từng người rồi dán và gửi.</p><textarea id="code" rows="4">${esc(msg)}</textarea><div class="rel"><button class="pri" data-copy>Sao chép lời nhắn</button></div>${to.map(p=>`<div class="row"><span style="flex:1">${esc(p.name)} · ${esc(p.phone)}</span><a class="btn" href="https://zalo.me/${phoneNum(p.phone)}" target="_blank" rel="noopener">Mở Zalo</a></div>`).join('')||'<p>Chưa có số điện thoại nào trong gia phả, hoặc tài khoản của bạn không được xem số.</p>'}<div class="rel"><button data-close>Đóng</button></div>`)}
function ics(){
  const t=today(),y=new Date(t).getUTCFullYear(),ymd=d=>d.toISOString().slice(0,10).replace(/-/g,''),txt=v=>String(v).replace(/[\\;,]/g,'\\$&').replace(/\r?\n/g,' ');
  const ev=[];for(const p of live().filter(p=>!p.living&&parseGio(p.gio))){const[d,m]=parseGio(p.gio);for(const v of[y-1,y,y+1,y+2,y+3]){const s=solar(d,m,v);if(s.getTime()<t||s.getTime()>t+3*366*864e5)continue;
    ev.push('BEGIN:VEVENT',`UID:${p.id}-${ymd(s)}@huynhvan`,`DTSTAMP:${ymd(new Date(t))}T000000Z`,`DTSTART;VALUE=DATE:${ymd(s)}`,`SUMMARY:Giỗ ${txt(p.name)} (${p.gio} âm lịch)`,'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Sắp đến ngày giỗ','TRIGGER:-P3D','END:VALARM','END:VEVENT')}}
  return['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Huynh Van//Gia pha//VI',...ev,'END:VCALENDAR'].join('\r\n')}

/* ---------- thành viên, ngày giỗ ---------- */
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
const cards=()=>live().filter(p=>norm([p.name,p.home,p.job,units(p).join(' ')].join(' ')).includes(norm(q))).sort((a,b)=>doi(a)-doi(b)||byOrder(a,b)).map(p=>`<button class="card person" data-open="${p.id}">${av(p)}<span><b>${esc(p.name)}</b><br><small>Đời ${doi(p)}${p.kind==='spouse'?(p.gender==='f'?' · Dâu':' · Rể'):''} · ${esc(years(p))}<br>${esc(units(p).join(' › '))}</small></span></button>`).join('')||'<p>Không có ai khớp.</p>';
function vPeople(){
  const a=live(),gio=a.filter(p=>p.gio&&!p.living).sort((x,y)=>{const[d,m]=x.gio.split('/').map(Number),[e,n]=y.gio.split('/').map(Number);return m-n||d-e});
  $('#main').innerHTML=`<p><b>${a.length}</b> người · <b>${Math.max(0,...a.map(doi))}</b> đời · <b>${a.filter(p=>p.living).length}</b> đang sống</p><div class="bar"><input id="q" type="search" value="${esc(q)}" placeholder="Tìm theo tên, nghề, nơi ở, chi nhánh" aria-label="Tìm thành viên"></div><div class="grid" id="cards">${cards()}</div>
  <h2 style="margin:22px 0 8px">Ngày giỗ (âm lịch)</h2><div class="rel">${gio.map(p=>`<button data-open="${p.id}">${esc(p.gio)} · ${esc(p.name)}</button>`).join('')||'Chưa nhập ngày giỗ.'}</div>`}

/* ---------- quan hệ hai người ---------- */
function relation(){
  const a=get(relA),b=get(relB);if(!a||!b)return '<p>Chọn hai người để xem họ nối với nhau qua ai.</p>';
  if(a.id===b.id)return '<p>Hãy chọn hai người khác nhau.</p>';
  if(a.spouseOf===b.id||b.spouseOf===a.id)return '<p class="card">Hai người là <b>vợ chồng</b>.</p>';
  const x=chain(a),y=chain(b),i=x.findIndex(p=>y.some(z=>z.id===p.id));if(i<0)return '<p>Chưa tìm thấy tổ tiên chung.</p>';
  const j=y.findIndex(z=>z.id===x[i].id),btn=p=>`<button data-open="${p.id}">${esc(p.name)}</button>`;
  const path=[...x.slice(0,i+1),...y.slice(0,j).reverse()];
  const head=i===0&&j===0?'':i===0?`${esc(x[i].name)} là tổ tiên trực hệ, cách ${j} đời.`:j===0?`${esc(y[j].name)} là tổ tiên trực hệ, cách ${i} đời.`:i===1&&j===1?'Hai người là anh chị em ruột hoặc cùng cha/mẹ.':`Tổ tiên chung gần nhất: ${esc(x[i].name)}.`;
  const dau=[a,b].filter(p=>p.kind==='spouse').map(p=>`${esc(p.name)} là ${p.gender==='f'?'dâu':'rể'}, tính theo ${esc(blood(p).name)}.`).join(' ');
  return `<div class="card"><p><b>${head}</b> ${dau}</p><p>Đời ${doi(a)} và đời ${doi(b)}.</p><div class="rel">${path.map(btn).join(' → ')}</div></div>`}
function vRel(){
  const opt=v=>'<option value="">Chọn người</option>'+live().sort((a,b)=>doi(a)-doi(b)||byOrder(a,b)).map(p=>`<option value="${p.id}" ${v===p.id?'selected':''}>${esc(p.name)} (đời ${doi(p)}, ${esc(p.birth||'?')})</option>`).join('');
  $('#main').innerHTML=`<div class="bar"><select id="ra" aria-label="Người thứ nhất">${opt(relA)}</select><select id="rb" aria-label="Người thứ hai">${opt(relB)}</select></div>${relation()}`}

/* ---------- hồ sơ ---------- */
function show(html){const d=$('#dlg');document.body.append($('#toast'));d.innerHTML=html;if(!d.open)d.showModal();d.scrollTop=0}
const close=()=>$('#dlg').close();
function profile(id){
  const p=get(id);if(!p)return;
  const dad=get(p.parentId),mom=get(p.otherParent),sp=p.kind==='spouse'?[get(p.spouseOf)].filter(Boolean):spouses(id);
  const sib=p.kind==='blood'&&p.parentId?kids(p.parentId).filter(x=>x.id!==id):[];
  const ch=p.kind==='blood'?kids(id):kids(p.spouseOf).filter(c=>c.otherParent===id);
  const rel=(t,a)=>a.length?`<small>${t}</small><div class="rel">${a.map(x=>`<button data-open="${x.id}">${esc(x.name)}</button>`).join('')}</div>`:'';
  const info=[['Sinh – mất',years(p)],['Ngày giỗ',p.living?'':p.gio&&p.gio+' âm lịch'],['Nơi ở / quê',p.home],['Nghề nghiệp',p.job],['Mộ phần',p.grave],['Chi phái',units(p).join(' › ')],['Điện thoại',p.phone],['Địa chỉ nhà',p.address]].filter(r=>r[1]);
  const tel=phoneNum(p.phone),home=mapUrl(p.map,p.address),grave=p.living?'':mapUrl(p.graveMap,'');
  const links=`<div class="rel">${tel?`<a class="btn" href="tel:${tel}">Gọi</a><a class="btn" href="https://zalo.me/${tel}" target="_blank" rel="noopener">Zalo</a>`:''}${home?`<a class="btn" href="${esc(home)}" target="_blank" rel="noopener">Bản đồ nhà</a>`:''}${grave?`<a class="btn" href="${esc(grave)}" target="_blank" rel="noopener">Chỉ đường đến mộ</a>`:''}</div>${p.gravePhoto&&!p.living?`<img src="${esc(photo(p.gravePhoto))}" alt="Ảnh mộ" style="width:100%;border-radius:8px">`:''}`;
  show(`<div class="person">${av(p,'big')}<div><h2>${esc(p.name)}</h2><small>Đời ${doi(p)} · ${p.gender==='f'?'Nữ':'Nam'}${p.kind==='spouse'?(p.gender==='f'?' · Dâu':' · Rể'):''}</small></div></div>
  <dl>${info.map(r=>`<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>${links}<h3>Tiểu sử</h3><p style="white-space:pre-wrap">${esc(p.bio||'Chưa có tiểu sử.')}</p>
  ${rel(p.gender==='f'&&p.kind==='spouse'?'Chồng':p.kind==='spouse'?'Vợ':'Vợ / chồng',sp)}${rel('Cha / mẹ',[dad,mom].filter(Boolean))}${rel('Anh chị em',sib)}${rel('Con',ch)}
  <div class="rel"><button class="pri" data-close>Đóng</button><button data-edit="${id}">${admin()?'Sửa':'Đề nghị sửa'}</button>${p.kind==='blood'?`<button data-add="child" data-id="${id}">Thêm con</button><button data-add="spouse" data-id="${id}">Thêm vợ/chồng</button>`:''}<button class="danger" data-del="${id}">${admin()?'Xóa':'Đề nghị xóa'}</button></div>`)}

/* ---------- đề nghị và duyệt ---------- */
const FIELDS=['name','gender','birth','death','gio','job','home','grave','bio','otherParent','unitType','unitName','photo','living','phone','address','map','graveMap','gravePhoto'];
const LABEL={name:'Họ tên',gender:'Giới tính',birth:'Năm sinh',death:'Năm mất',gio:'Ngày giỗ',job:'Nghề nghiệp',home:'Nơi ở',grave:'Mộ phần',bio:'Tiểu sử',otherParent:'Cha/mẹ còn lại',unitType:'Đứng đầu',unitName:'Tên phái/chi/nhánh',photo:'Ảnh',phone:'Điện thoại',address:'Địa chỉ nhà',map:'Bản đồ nhà',graveMap:'Bản đồ mộ',gravePhoto:'Ảnh mộ',living:'Còn sống'};
function clean(o){const r={};for(const k of FIELDS)if(o&&k in o)r[k]=k==='living'?!!o[k]:String(o[k]??'').slice(0,k==='bio'?5000:200);
  if('gender' in r&&r.gender!=='f')r.gender='m';for(const k of ['photo','gravePhoto'])if(r[k]&&!/^[\w-]{1,100}$/.test(r[k]))r[k]='';for(const k of ['map','graveMap'])if(r[k]&&!r[k].startsWith('https://'))r[k]='';if(r.unitType&&!['Phái','Chi','Nhánh'].includes(r.unitType))r.unitType='';return r}
const allReqs=()=>Object.entries(reqs).flatMap(([doc,v])=>Object.entries(v.items||{}).map(([rid,r])=>({...r,doc,rid}))).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
const pending=()=>allReqs().filter(r=>r.status==='pending'&&(admin()||r.doc===(uid||'demo')));
async function putReq(doc,rid,item){
  if(db){const ref=db.doc('requests/'+doc),s=await ref.get();await ref[s.exists?'update':'set']({items:{[rid]:item}})}
  reqs={...reqs,[doc]:{items:{...reqs[doc]?.items,[rid]:item}}}}
function showCode(item){
  const code='GIAPHA:'+JSON.stringify(item);
  show(`<h2>Gửi phiếu này cho admin</h2><p>Tài khoản của bạn chưa gửi thẳng được. Hãy sao chép phiếu và gửi cho admin qua Zalo hoặc tin nhắn.</p><textarea id="code" rows="6" readonly>${esc(code)}</textarea><div class="rel"><button class="pri" data-copy>Sao chép</button><button data-close>Đóng</button></div>`)}
async function send(item){
  myName=item.by;
  try{if(db&&!uid)throw 0;await putReq(uid||'demo',newId(),item);close();toast('Đã gửi. Gia phả sẽ cập nhật khi admin duyệt.');render()}
  catch(e){showCode(item)}}
const asked=()=>`<label class="full">Tên của bạn<input id="r-by" value="${esc(myName)}"></label><label class="full">Lời nhắn cho admin<input id="r-note"></label>`;
function describe(r){
  const t=get(r.targetId),c=clean(r.changes),val=(k,v)=>k==='living'?(v?'Có':'Không'):k==='gender'?(v==='f'?'Nữ':'Nam'):k==='otherParent'?get(v)?.name||'':v;
  const head=r.type==='delete'?`Xóa ${esc(t?.name||'(không còn)')}`:r.type==='edit'?`Sửa hồ sơ ${esc(t?.name||'(không còn)')}`:`${r.kind==='spouse'?'Thêm vợ/chồng của':'Thêm con của'} ${esc(t?.name||'(không còn)')}`;
  const rows=r.type==='delete'?'':Object.entries(c).filter(([k,v])=>r.type==='edit'||v!=='').map(([k,v])=>`<dt>${LABEL[k]}</dt><dd>${k==='photo'||k==='gravePhoto'?(v?`<img src="${esc(photo(v))}" alt="Ảnh đề nghị" style="width:80px">`:'Bỏ ảnh'):(r.type==='edit'&&t?`<s>${esc(val(k,t[k])||'trống')}</s> → `:'')+esc(val(k,v)||'trống')}</dd>`).join('');
  return `<b>${head}</b><br><small>Người đề nghị: ${esc(r.by)}${r.note?' · '+esc(r.note):''}</small><dl>${rows}</dl>`}
async function approve(r){
  const t=get(r.targetId),c=clean(r.changes);
  if(!t)return toast('Người này không còn trong gia phả. Hãy từ chối đề nghị.'),false;
  if(r.type==='edit'){const{id,...p}=t;return save('people',id,{...p,...c})}
  if(r.type==='delete')return removeNow(t.id);
  if(t.kind!=='blood'||!c.name)return toast('Đề nghị không hợp lệ.'),false;
  const sp=r.kind==='spouse';
  return save('people',newId(),{birth:'',death:'',gio:'',job:'',home:'',grave:'',bio:'',photo:'',otherParent:'',unitType:'',unitName:'',gender:'m',living:true,...c,kind:sp?'spouse':'blood',parentId:sp?'':t.id,spouseOf:sp?t.id:'',order:Date.now(),deleted:false,sample:false})}
async function decide(key,ok){
  const r=allReqs().find(x=>x.doc+'/'+x.rid===key);if(!r||r.status!=='pending'||!admin())return;
  if(ok&&!await approve(r))return;
  const{doc,rid,...item}=r;
  try{await putReq(doc,rid,{...item,status:ok?'ok':'no'});toast(ok?'Đã duyệt và cập nhật.':'Đã từ chối.')}catch(e){toast('Chưa ghi được trạng thái. Thử lại.')}
  render()}
async function importCode(){
  let r;try{const v=$('#paste').value;r=JSON.parse(v.slice(v.indexOf('GIAPHA:')+7,v.lastIndexOf('}')+1))}catch(e){}
  if(!r||!['edit','add','delete'].includes(r.type))return toast('Phiếu không đọc được. Hãy dán đủ nội dung, bắt đầu bằng GIAPHA.');
  try{await putReq(uid||'demo',newId(),{type:r.type,kind:r.kind==='spouse'?'spouse':'blood',targetId:String(r.targetId),changes:clean(r.changes),by:String(r.by||'').slice(0,100),note:String(r.note||'').slice(0,300),at:new Date().toISOString(),status:'pending'});$('#paste').value='';render()}catch(e){toast('Chưa nhập được phiếu. Thử lại.')}}

/* ---------- thêm / sửa / xóa ---------- */
async function upload(file){
  const img=await createImageBitmap(file),k=Math.min(1,1400/Math.max(img.width,img.height)),c=document.createElement('canvas');
  c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.82));
  if(assets)return(await assets.upload(blob)).id;
  if(db)throw Error('no assets');
  const id=newId();urls[id]=URL.createObjectURL(blob);return id}
/* dán liên kết chia sẻ hoặc tọa độ, trả về liên kết bản đồ */
function pickMap(v){v=String(v||'').trim();if(!v)return'';
  const u=v.match(/https:\/\/[^\s"<>]+/);if(u)return u[0];
  const c=v.match(/(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/);
  return c&&Math.abs(c[1])<=90&&Math.abs(c[2])<=180?`https://www.google.com/maps?q=${c[1]},${c[2]}`:v}
const mapBox=(k,t,v)=>`<div class="full"><label>${t}<input id="f-${k}" data-map value="${esc(v)}" placeholder="Dán liên kết hoặc tọa độ vào đây"></label><div class="rel"><a class="btn" data-openmap="${k}" href="https://www.google.com/maps" target="_blank" rel="noopener">Mở Google Maps</a></div><small>Trên Google Maps: nhấn giữ đúng vị trí, chọn Chia sẻ rồi Sao chép liên kết, quay lại đây và dán.</small><small id="ok-${k}" role="status"></small></div>`;
function form(mode,id){
  const boss=admin();
  const base=mode==='edit'?get(id):null,par=mode!=='edit'?get(id):null;
  const p=base||{name:'',gender:mode==='spouse'&&par?.gender==='m'?'f':'m',kind:mode==='spouse'?'spouse':'blood',living:true,parentId:mode==='child'?id:'',spouseOf:mode==='spouse'?id:'',otherParent:'',order:Date.now(),sample:false,deleted:false,photo:''};
  const inp=(k,t,c='')=>`<label class="${c}">${t}<input id="f-${k}" value="${esc(p[k])}"></label>`;
  const moms=mode!=='spouse'&&p.kind==='blood'&&p.parentId?spouses(p.parentId):[];
  show(`<h2>${mode==='edit'?'Sửa hồ sơ':mode==='spouse'?'Thêm vợ/chồng của '+esc(par.name):par?'Thêm con của '+esc(par.name):'Thêm Thủy tổ'}</h2><form class="form" id="ef">
  ${inp('name','Họ và tên','full')}<label>Giới tính<select id="f-gender"><option value="m">Nam</option><option value="f" ${p.gender==='f'?'selected':''}>Nữ</option></select></label><label>Tình trạng<select id="f-living"><option value="1">Còn sống</option><option value="" ${p.living?'':'selected'}>Đã mất</option></select></label>
  ${inp('birth','Năm sinh')}${inp('death','Năm mất')}${inp('gio','Ngày giỗ (ngày/tháng âm)')}${inp('job','Nghề nghiệp')}${inp('home','Quê quán','full')}${inp('phone','Số điện thoại')}${inp('address','Địa chỉ nhà','full')}${mapBox('map','Vị trí nhà trên Google Maps',p.map)}${inp('grave','Mộ phần','full')}${mapBox('graveMap','Vị trí mộ trên Google Maps',p.graveMap)}${boss||assets||demo?'<label class="full">Ảnh mộ phần<input id="f-gfile" type="file" accept="image/*"></label>':''}
  ${moms.length?`<label class="full">Cha/mẹ còn lại<select id="f-otherParent"><option value="">Chưa rõ</option>${moms.map(m=>`<option value="${m.id}" ${p.otherParent===m.id?'selected':''}>${esc(m.name)}</option>`).join('')}</select></label>`:''}
  ${p.kind==='blood'?`<label>Đứng đầu<select id="f-unitType">${['','Phái','Chi','Nhánh'].map(t=>`<option value="${t}" ${p.unitType===t?'selected':''}>${t||'Không'}</option>`).join('')}</select></label>${inp('unitName','Tên phái/chi/nhánh')}`:''}
  <label class="full">Tóm tắt tiểu sử<textarea id="f-bio" rows="4">${esc(p.bio)}</textarea></label>${boss||assets||demo?'<label class="full">Ảnh chân dung<input id="f-file" type="file" accept="image/*"></label>':'<p class="full">Muốn đổi ảnh, hãy gửi ảnh riêng cho admin.</p>'}${boss?'':asked()}
  <div class="full rel"><button class="pri">${boss?'Lưu':'Gửi admin duyệt'}</button><button type="button" data-close>Hủy</button></div></form>`);
  $('#ef').onsubmit=async e=>{e.preventDefault();
    const d={...p};delete d.id;
    for(const k of ['name','gender','birth','death','gio','job','home','grave','bio','otherParent','unitType','unitName','phone','address','map','graveMap']){const el=$('#f-'+k);if(el)d[k]=el.value.trim();else d[k]??=''}
    d.gravePhoto??='';
    if(d.gio&&!parseGio(d.gio))return toast('Ngày giỗ ghi dạng ngày/tháng âm, ví dụ 12/3.');
    d.map=pickMap(d.map);d.graveMap=pickMap(d.graveMap);
    if([d.map,d.graveMap].some(u=>u&&!u.startsWith('https://')))return toast('Chưa nhận ra vị trí. Hãy dán liên kết Google Maps hoặc tọa độ.');
    d.living=!!$('#f-living').value;if(d.living){d.death='';d.gio=''}d.sample=false;if(!d.unitType)d.unitName='';
    if(!d.name)return toast('Hãy nhập họ và tên.');
    const by=$('#r-by')?.value.trim();if(!boss&&!by)return toast('Hãy ghi tên của bạn.');
    const file=$('#f-file')?.files[0];
    const gfile=$('#f-gfile')?.files[0];
    try{if(file)d.photo=await upload(file);if(gfile)d.gravePhoto=await upload(gfile)}catch(x){return toast('Chưa tải được ảnh. Thử ảnh JPG hoặc PNG khác.')}
    const btn=e.submitter;btn.disabled=true;
    if(boss){if(await save('people',mode==='edit'?id:newId(),d)){close();toast('Đã lưu '+d.name)}else btn.disabled=false;return}
    const changes={};for(const k of FIELDS)if(mode!=='edit'||(d[k]??'')!==(p[k]??''))changes[k]=d[k]??'';
    if(!Object.keys(changes).length){btn.disabled=false;return toast('Bạn chưa thay đổi gì.')}
    await send({type:mode==='edit'?'edit':'add',kind:d.kind,targetId:id,changes:clean(changes),by,note:$('#r-note').value.trim(),at:new Date().toISOString(),status:'pending'});btn.disabled=false}}
async function removeNow(id){
  const p=get(id);
  if(p.kind==='blood'&&kids(id).length)return toast(`Không thể xóa: ${p.name} còn ${kids(id).length} người con. Hãy xóa từ đời dưới lên.`),false;
  for(const x of p.kind==='blood'?[p,...spouses(id)]:[p]){const{id:k,...d}=x;if(!await save('people',k,{...d,deleted:true}))return false}
  toast('Đã chuyển vào thùng rác. Khôi phục trong mục Quản trị.');return true}
async function remove(id){
  if(admin()){if(await removeNow(id))close();return}
  show(`<h2>Đề nghị xóa ${esc(get(id).name)}</h2><form class="form" id="rf">${asked()}<div class="full rel"><button class="pri">Gửi admin duyệt</button><button type="button" data-close>Hủy</button></div></form>`);
  $('#rf').onsubmit=e=>{e.preventDefault();const by=$('#r-by').value.trim();if(!by)return toast('Hãy ghi tên của bạn.');
    send({type:'delete',targetId:id,changes:{},by,note:$('#r-note').value.trim(),at:new Date().toISOString(),status:'pending'})}}

/* ---------- sinh hoạt ---------- */
function vNews(){
  const a=Object.entries(posts).filter(([,p])=>!p.deleted).sort((x,y)=>y[1].date.localeCompare(x[1].date));
  $('#main').innerHTML=`<div class="bar"><h2 style="flex:1">Sinh hoạt gia tộc</h2>${admin()?'<button class="pri" data-post>Đăng bài</button>':''}</div>`+(a.map(([id,p])=>`<article class="card" style="margin-bottom:10px"><span class="tag">${esc(p.category)}</span> <small>${esc(String(p.date).split('-').reverse().join('/'))}</small><h3>${esc(p.title)}</h3><p style="white-space:pre-wrap">${esc(p.body)}</p><div class="shots">${(p.photos||[]).map(f=>`<img src="${esc(photo(f))}" alt="Ảnh: ${esc(p.title)}" data-img="${esc(f)}">`).join('')}</div>${admin()?`<div class="rel"><button class="danger" data-delpost="${esc(id)}">Xóa bài</button></div>`:''}</article>`).join('')||'<p class="card">Chưa có bài đăng nào.</p>')}
function postForm(){
  show(`<h2>Đăng tin sinh hoạt</h2><form class="form" id="bf"><label class="full">Tiêu đề<input id="b-t"></label><label class="full">Loại tin<select id="b-c"><option>Thông báo</option><option>Giỗ chạp</option><option>Khuyến học</option><option>Hiếu hỷ</option><option>Hình ảnh</option></select></label><label class="full">Nội dung<textarea id="b-b" rows="5"></textarea></label><label class="full">Hình ảnh (tối đa 12)<input id="b-f" type="file" accept="image/*" multiple></label><div class="full rel"><button class="pri">Đăng</button><button type="button" data-close>Hủy</button></div></form>`);
  $('#bf').onsubmit=async e=>{e.preventDefault();const title=$('#b-t').value.trim();if(!title)return toast('Hãy nhập tiêu đề.');
    const btn=e.submitter;btn.disabled=true;const photos=[];
    try{for(const f of [...$('#b-f').files].slice(0,12))photos.push(await upload(f))}catch(x){btn.disabled=false;return toast('Chưa tải được ảnh. Thử lại với ảnh JPG hoặc PNG.')}
    const n=new Date(),date=[n.getFullYear(),n.getMonth()+1,n.getDate()].map(v=>String(v).padStart(2,'0')).join('-');
    if(await save('posts',newId(),{title,category:$('#b-c').value,body:$('#b-b').value.trim(),photos,date,sample:false,deleted:false}))close();else btn.disabled=false}}

/* ---------- quản trị ---------- */
function vAdmin(){
  if(!admin()){const mine=allReqs().filter(r=>r.doc===(uid||'demo'));
    $('#main').innerHTML=`<div class="card"><h2>Đề nghị của bạn</h2><p>Muốn thêm, sửa hoặc xóa, hãy chạm vào tên một người. Thay đổi chỉ hiện sau khi admin duyệt.</p>${asUser?'':'<button data-login>Đăng nhập admin</button>'}</div>`+mine.map(r=>`<div class="card" style="margin-top:8px"><span class="tag">${r.status==='ok'?'Đã duyệt':r.status==='no'?'Bị từ chối':'Chờ duyệt'}</span><br>${describe(r)}</div>`).join('');return}
  const wait=pending(),trash=Object.entries(P).filter(([,p])=>p.deleted);
  $('#main').innerHTML=`<h2 style="margin-bottom:8px">Chờ duyệt (${wait.length})</h2>${wait.map(r=>`<div class="card" style="margin-bottom:8px">${describe(r)}<div class="rel"><button class="pri" data-ok="${esc(r.doc+'/'+r.rid)}">Duyệt</button><button class="danger" data-no="${esc(r.doc+'/'+r.rid)}">Từ chối</button></div></div>`).join('')||'<p class="card">Không có đề nghị nào.</p>'}
  <div class="card" style="margin-top:10px"><label for="paste">Dán phiếu đề nghị nhận qua Zalo hoặc tin nhắn</label><textarea id="paste" rows="3"></textarea><div class="rel"><button data-import>Đưa vào hàng chờ</button></div></div>
  <div class="card" style="margin-top:10px"><div class="rel"><button data-add="child" data-id="">Thêm Thủy tổ</button><button data-post>Đăng bài</button><button data-asuser>Xem như người dùng</button><button data-logout>Đăng xuất</button>${dl?'<button data-backup>Tải bản sao lưu</button>':''}</div><label>Khôi phục từ bản sao lưu (thay toàn bộ dữ liệu hiện tại)<input id="restore" type="file" accept=".json,application/json"></label><label>Dùng ảnh nhà thờ thật làm nền<input id="bgfile" type="file" accept="image/*"></label>${settings.bg?.photo?'<div class="rel"><button data-bgreset>Dùng lại hình vẽ</button></div>':''}</div>
  <h2 style="margin:18px 0 8px">Thùng rác (${trash.length})</h2>${trash.map(([id,p])=>`<div class="row"><span style="flex:1">${esc(p.name)}</span><button data-restore="${esc(id)}">Khôi phục</button></div>`).join('')||'<p>Trống.</p>'}`}
async function setBg(id){try{if(db)await db.doc('settings/bg').set({photo:id});settings={...settings,bg:{photo:id}};drawBg();render()}catch(e){toast('Chưa đổi được ảnh nền.')}}

/* ---------- thao tác ---------- */
document.addEventListener('click',async e=>{
  const t=e.target.closest('button,img[data-img],[data-open]');if(!t)return;const d=t.dataset;
  if(d.tab){tab=d.tab;render();scrollTo(0,0)}
  else if(d.mode){mode=d.mode;first=true;render()}
  else if('login' in d)GP.login();
  else if('logout' in d)GP.logout();
  else if('png' in d){if(mode==='fan'||$('#canvas'))exportPng()}
  else if(d.remind)remind(d.remind);
  else if('ics' in d){try{await dl.save({filename:'lich-gio-huynh-van.ics',data:ics()})}catch(x){if(x?.code!=='declined')toast('Chưa tải được lịch.')}}
  else if('pkedit' in d){if(admin())pkForm()}
  else if('big' in d){const on=document.body.classList.toggle('big');try{localStorage.setItem('big',on?'1':'')}catch(x){}render()}
  else if('close' in d)close();
  else if(d.open)profile(d.open);
  else if(d.fold){const before=pos[d.fold];closed.has(d.fold)?closed.delete(d.fold):closed.add(d.fold);
    if(tab==='tree'){draw();const after=pos[d.fold];if(before&&after){view.x+=(before.x-after.x)*view.s;apply()}}else render()}
  else if(d.lv){closed=new Set(live().filter(p=>doi(p)>=+d.lv&&kids(p.id).length).map(p=>p.id));first=true;render()}
  else if(d.z){const st=$('#stage');if(d.z==='fit'){view.s=Math.min(1,st.clientWidth/box.w,st.clientHeight/box.h);view.x=(st.clientWidth-box.w*view.s)/2;view.y=10;apply()}else zoom(+d.z,st.clientWidth/2,st.clientHeight/2)}
  else if(d.add)form(d.add,d.id);
  else if(d.edit)form('edit',d.edit);
  else if(d.del)remove(d.del);
  else if('copy' in d){$('#code').select();try{await navigator.clipboard.writeText($('#code').value);toast('Đã sao chép.')}catch(x){toast('Hãy giữ vào ô chữ để sao chép.')}}
  else if('asuser' in d){asUser=!asUser;tab='tree';render()}
  else if(d.ok){t.disabled=true;await decide(d.ok,true);t.disabled=false}
  else if(d.no)decide(d.no,false);
  else if('import' in d)importCode();
  else if('bgreset' in d)setBg('');
  else if('post' in d){if(admin())postForm()}
  else if(d.delpost){if(admin())save('posts',d.delpost,{...posts[d.delpost],deleted:true})}
  else if(d.restore){const p=P[d.restore];
    if(p.kind==='blood'&&p.parentId&&!get(p.parentId))return toast('Hãy khôi phục cha/mẹ trước.');
    if(p.kind==='spouse'&&!get(p.spouseOf))return toast('Hãy khôi phục người phối ngẫu trước.');
    await save('people',d.restore,{...p,deleted:false})}
  else if('backup' in d){try{await dl.save({filename:'gia-pha-huynh-van.json',data:JSON.stringify({people:P,contacts:C,posts,settings},null,1)})}catch(x){toast('Chưa tải được bản sao lưu.')}}
  else if(d.img)show(`<img src="${esc(photo(d.img))}" alt="Ảnh phóng to" style="width:100%"><div class="rel"><button data-close>Đóng</button></div>`)});
document.addEventListener('change',e=>{const t=e.target;
  if(t.id==='restore'&&t.files[0])GP.restore(t.files[0]).then(()=>toast('Đã khôi phục dữ liệu.'),e=>toast(e.message||'Tệp sao lưu không đọc được.'));
  if(t.id==='bgfile'&&t.files[0])upload(t.files[0]).then(setBg,()=>toast('Chưa tải được ảnh.'));
  if(t.id==='unit'){unit=t.value;closed.clear();first=true;render()}
  if(t.id==='ra'){relA=t.value;render()}if(t.id==='rb'){relB=t.value;render()}});
document.addEventListener('click',e=>{const a=e.target.closest('[data-openmap]');if(!a)return;
  const k=a.dataset.openmap,cur=pickMap($('#f-'+k).value),q=k==='map'?$('#f-address').value.trim():$('#f-grave').value.trim();
  a.href=cur.startsWith('https://')?cur:q?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q):'https://www.google.com/maps'},true);
document.addEventListener('input',e=>{const t=e.target;
  if('map' in t.dataset){const v=pickMap(t.value),ok=v.startsWith('https://');if(ok&&v!==t.value)t.value=v;$('#ok-'+t.id.slice(2)).textContent=ok?'Đã nhận vị trí. Bấm Lưu ở cuối form.':''}
  if(t.id==='q'){q=t.value;$('#cards').innerHTML=cards()}
  if(t.id==='find'&&t.value.trim().length>1){const m=live().find(p=>norm(p.name).includes(norm(t.value.trim())));if(!m)return;
    const c=chain(m);c.slice(1).forEach(p=>closed.delete(p.id));if(unit&&!c.some(p=>p.id===unit)){unit='';$('#unit').value=''}draw();
    const id=blood(m).id,st=$('#stage');view.s=Math.max(view.s,.75);view.x=st.clientWidth/2-(pos[id].x+W/2)*view.s;view.y=st.clientHeight/2-(pos[id].y+H/2)*view.s;apply();$('#n-'+id).classList.add('hit')}});

/* ---------- khởi động ---------- */
function useSample(){demo=true;drawBg();P=structuredClone(SAMPLE.people);posts=structuredClone(SAMPLE.posts);render()}
try{if(localStorage.getItem('big'))document.body.classList.add('big')}catch(x){}
(async()=>{
  if(!window.claude?.use)return useSample();
  const slow=setTimeout(()=>{$('#main').innerHTML='<p>Chưa kết nối được dữ liệu. Kiểm tra mạng và đăng nhập Claude.</p>'},10000);
  const[d,a,u,x]=await Promise.all(['db','assets','user','downloads'].map(n=>window.claude.use(n)));
  db=d;assets=a;dl=x;
  if(!db){clearTimeout(slow);return useSample()}
  if(!u)asUser=false;
  if(u){canEdit=await u.canEdit();uid=await u.id()}
  const got={};
  const sub=(col,set)=>db.collection(col).onSnapshot(s=>{const o={};s.docs.forEach(k=>o[k.id]={...k.data()});set(o);got[col]=1;
    if(got.people&&got.posts){clearTimeout(slow);if(!$('#dlg').open&&!['q','find','paste'].includes(document.activeElement?.id))render()}},()=>{clearTimeout(slow);$('#main').innerHTML='<p>Không đọc được dữ liệu. Hãy mở lại trang.</p>'});
  sub('people',o=>P=o);sub('posts',o=>posts=o);drawBg();
  db.collection('contacts').onSnapshot(s=>{C={};s.docs.forEach(k=>C[k.id]={...k.data()});if(!$('#dlg').open&&!['q','find','paste'].includes(document.activeElement?.id)&&got.people&&got.posts)render()},()=>{});
  db.collection('settings').onSnapshot(s=>{settings={};s.docs.forEach(k=>settings[k.id]=k.data());drawBg();if(!$('#dlg').open&&['home','phaky'].includes(tab)&&got.people&&got.posts)render()},()=>{});
  db.collection('requests').onSnapshot(s=>{reqs={};s.docs.forEach(k=>reqs[k.id]=k.data());if(!$('#dlg').open&&!['q','find','paste'].includes(document.activeElement?.id)&&got.people&&got.posts)render()},()=>{});
})();
$('#dlg').addEventListener('close',()=>{document.body.append($('#toast'));render()});
