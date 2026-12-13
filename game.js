'use strict';
const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)];
const names=['Губатый','Чёрный','Коллектор','Мирный','Альфонс','ТП1','ТП2','Большой начальник','Тупая фемка','Помелочь'];
const real=['Костя','Влад','Егор','Дима','Дима'];
const moves=['Залп Tuborg','Два Петровича','Подкрепление','Верный друг','Гари Борн','Кипа дипломов','Алый вихрь','Дедлайн','Звуковая волна','Цитрус-рывок'];
const notes=['Бросает три бутылки Tuborg','Гребери вызывает двух усатых Петровичей','Зовёт на помощь целый отряд','Пёс отвлекает соперника и оглушает его','Роняет на соперника огромный том «Гари Борн»','Запускает веер дипломов','Атакует стремительным вращением','Обрушивает стопку документов','Оглушает мощной звуковой волной','Разгоняется и бьёт в прыжке'];
const colors=['#ffbb16','#18f5ee'],ink='#140f19',paper='#fff5de';
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(v,h)), mix=(a,b,t)=>a+(b-a)*t;
const order=[[0,1,2,3,4],[5,6,7,8,9]],picked=[[],[]];
let page=0,scene='select',sound=true,audio,paused=false,over=false,clock=0,round=1,keys={},taps={},teams,players,fx=[],sparks=[],texts=[],shake=0,stop=0,freeze=0,transition='',banner='',cpuWait=0,ai={},winner=0;
function beep(f=270,d=.08,v=.07,type='triangle',end=f*.48,delay=0){
 if(!audio||!sound)return;
 const t=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(end,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+d);
}
const theme=$('#theme'),volume=$('#volume');
let unlocked=false,musicOn=true;
function playMusic(){
 const enabled=musicOn&&Number(volume.value)>0;
 for(const el of [$('#music'),$('#mToggle')])el.setAttribute('aria-pressed',String(enabled));
 $('#music').ariaLabel=enabled?'Выключить музыку':'Включить музыку';
 $('#mToggle').textContent='Музыка · '+(enabled?'вкл':'выкл');
 theme.volume=Number(volume.value)/100*(paused?.45:1);
 if(!enabled||document.hidden){theme.pause();return}
 if(unlocked&&theme.paused)theme.play().catch(()=>{unlocked=false})
}
function toggleMusic(){
 if(Number(volume.value)===0){volume.value='34';musicOn=true}else musicOn=!musicOn;
 unlocked=true;playMusic()
}
$('#music').onclick=$('#mToggle').onclick=toggleMusic;
volume.oninput=()=>{unlocked=true;musicOn=true;playMusic()};
document.addEventListener('visibilitychange',playMusic);

function wake(){try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume();if(!unlocked){unlocked=true;playMusic()}}catch{}}
document.addEventListener('pointerdown',wake,{once:true});document.addEventListener('keydown',wake,{once:true});
$('#audio').onclick=()=>{sound=!sound;$('#audio use').setAttribute('href',sound?'#sound':'#muted');$('#audio').ariaLabel=sound?'Выключить звук':'Включить звук';beep(540)};
if(!document.fullscreenEnabled)$('#screen').hidden=true;
$('#screen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>{});
function hint(i){
 const n=picked[page].length;
 $('#hint').innerHTML=i!=null?'<b>'+moves[i]+'</b> · '+notes[i]:n===5?'<b>Состав готов.</b> Нажми на бойца, чтобы изменить порядок.':n?'<b>Кто выйдет '+['','вторым','третьим','четвёртым','пятым'][n]+'?</b> Остальные выйдут по номерам.':'<b>Задай порядок выхода</b> нажатием на портреты или оставь как есть.';
}
function mark(){
 $$('.fighter').forEach((el,k)=>{const i=k+page*5,n=order[page].indexOf(i)+1;el.querySelector('.rank').textContent='0'+n;el.classList.toggle('fixed',picked[page].includes(i));el.setAttribute('aria-label',names[i]+', номер '+n+', '+notes[i])});hint()
}
function choose(i){
 let p=picked[page];if(p.length===5)p.length=0;
 if(p.includes(i))p.splice(p.indexOf(i),1);else p.push(i);
 order[page]=p.concat(order[page].filter(x=>!p.includes(x)));beep(320+p.length*90,.12);mark();
}
function fitNames(){
 $$('.who,.move').forEach(el=>{
  const w=el.parentElement.clientWidth;
  if(!w||!el.offsetWidth)return;
  el.style.transform='skew(-3deg) scaleX('+Math.min(1,w*.92/Math.max(el.scrollWidth,el.offsetWidth))+')'
 })
}
window.addEventListener('resize',fitNames);
function select(p){
 page=p;scene='select';document.body.className=p?'cpu':'';$('#home').hidden=false;$('#arena').hidden=true;
 $('#step').textContent=p?'02 / 02   ·   Компьютер':'01 / 02   ·   Игрок';
 $('#title').innerHTML=p?'Команда <i>соперников</i>':'Твоя <i>пятёрка</i>';
 $('#next').textContent=p?'В бой!':'К соперникам';$('#back').hidden=!p;
 $('#lineup').replaceChildren();
 for(let k=0;k<5;k++){
  const i=k+p*5,el=document.createElement('button');el.className='fighter';el.style.setProperty('--x',(.5+24.75*k)+'%');
  el.innerHTML='<span class="portrait"></span><span class="rank"></span>'+(i===0?'<img class="bottle" alt="Tuborg" src="bottle.svg">':'')+'<span class="meta">'+(p?'':'<span class="real">'+real[i]+'</span>')+'<span class="who '+(names[i].length>9?'long':'')+'">'+names[i]+'</span><span class="move"><svg><use href="#bolt"/></svg>'+moves[i]+'</span></span>';
  el.onclick=()=>choose(i);el.onpointerenter=e=>{if(e.pointerType==='mouse')hint(i)};el.onpointerleave=()=>hint();el.onfocus=()=>hint(i);el.onblur=()=>hint();$('#lineup').append(el);
 }
 mark();fitNames();window.scrollTo(0,0)
}
$('#mix').onclick=()=>{const a=order[page];for(let i=4;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}picked[page]=a.slice();beep(620,.12);mark()};
$('#next').onclick=()=>{beep(450,.16,.09,'triangle',910);page?start():select(1)};
$('#back').onclick=()=>select(0);
const modal=$('#modal');
function show(mode){
 paused=true;playMusic();release();let home=scene==='select';$('#help').hidden=mode==='end';$('#leave').hidden=home;$('#kicker').textContent=home?'Cringe Fighting • 5×5':over?'Матч окончен':'Cringe Fighting • Бой '+round;
 $('h2').textContent=home?'Управление':over?winner?'Поражение':'Победа!':'Пауза';
 $('#summary').hidden=!over;$('#summary').textContent=over?'На ногах остались '+teams.map(t=>t.filter(f=>f.hp>0).length).join(' : ')+'. Решающий бой выиграл боец «'+names[players[winner].i]+'».':'';
 $('#resume').textContent=home?'Понятно':over?'Реванш':'Продолжить';modal.showModal()
}
$('#pauseBtn').onclick=$('#info').onclick=()=>show('pause');
function resume(){modal.close();paused=false;playMusic();release();if(over)start()}
$('#resume').onclick=resume;modal.oncancel=e=>{e.preventDefault();if(!over)resume()};
$('#leave').onclick=()=>{modal.close();paused=over=false;playMusic();select(0)};
function release(){keys={};taps={};$$('.down').forEach(b=>b.classList.remove('down'))}
const aliases={ArrowLeft:'KeyA',ArrowRight:'KeyD',ArrowUp:'KeyW',ArrowDown:'KeyS',Space:'KeyL'};
function press(k){if(!keys[k])taps[k]=clock+.15;keys[k]=true}
window.addEventListener('keydown',e=>{
 if(e.code==='KeyM'&&!e.repeat&&!e.metaKey&&!e.ctrlKey){toggleMusic();return}
 if(modal.open)return;
 if(scene==='select'){if(e.code.startsWith('Digit')&&+e.key>=1&&+e.key<=5)choose(+e.key-1+5*page);return}
 if(e.repeat||e.metaKey||e.ctrlKey)return;
 const k=aliases[e.code]||e.code;if(k==='Escape'||k==='KeyP'){show('pause');return}
 if(['KeyW','KeyS','KeyA','KeyD','KeyJ','KeyK','KeyL','KeyQ'].includes(k)){e.preventDefault();press(k)}
});
window.addEventListener('keyup',e=>keys[aliases[e.code]||e.code]=false);
window.addEventListener('blur',()=>{release();if(scene==='fight'&&!paused)show('pause')});
$$('[data-code]').forEach(b=>{
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(b.dataset.code);b.classList.add('down')};
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>{keys[b.dataset.code]=false;b.classList.remove('down')}
});
const canvas=$('canvas');let c=canvas.getContext('2d');
const imgs={};const ready=Promise.all(['court','crew','rivals','bottle','dog'].map(key=>{let im=imgs[key]=new Image();im.src=key+(key==='bottle'?'.svg':'.png');return im.decode()}));
let W,H,floor,scale;
function resize(){
 let ratio=innerWidth/innerHeight;W=clamp(715*ratio,810,1460);H=W/ratio;
 const px=Math.min(2,devicePixelRatio);canvas.width=innerWidth*px;canvas.height=innerHeight*px;scale=canvas.width/W;
 floor=H*(ratio<1?.65:.805);
 if(players)for(const f of players)f.x=clamp(f.x,80,W-80)
}
window.addEventListener('resize',resize);resize();
async function start(){
 $('#next').disabled=true;try{await ready}catch{ $('#hint').textContent='Не загрузилась графика. Обнови страницу.';return}finally{$('#next').disabled=false}
 document.body.className='fight';$('#home').hidden=true;$('#arena').hidden=false;scene='fight';paused=over=false;clock=0;round=1;shake=stop=0;resize();
 teams=order.map((arr,s)=>arr.map(i=>({i,s,hp:100,energy:s?28:100,tag:0})));players=teams.map(t=>t[0]);begin();
}
function fresh(f,x){
 Object.assign(f,{x,pose:null,speed:0,y:0,vy:0,dx:0,d:f.s?-1:1,walk:0,stun:0,atk:null,block:false,flash:0,guard:0,chain:0,combo:0})
}
function begin(){
 release();fx=[];texts=[];sparks=[];ai={};cpuWait=.4;
 players.forEach((f,s)=>fresh(f,W/2+(s?1:-1)*Math.min(W*.21,242)));
 transition='intro';banner='БОЙ '+round;freeze=1.2;beep(340,.27);beep(460,.27,.12,'triangle',740,.72)
}
function tag(){
 const f=players[0];if(f.stun>0||f.atk||f.tag>0||f.y>0)return;
 const a=teams[0],j=a.indexOf(f);
 for(let k=1;k<5;k++){const next=a[(j+k)%5];if(next.hp>0){fresh(next,f.x);next.tag=1.2;next.guard=.32;players[0]=next;shout(names[next.i],next.x,floor-304,colors[0]);beep(230,.16,.1,'triangle',760);break}}
}
function shout(str,x,y,col=paper,life=.78){texts.push({str,x,y,col,life,max:life})}
function burst(x,y,col,n=14){
 for(let j=0;j<n;j++){let a=Math.random()*6.28,v=110+Math.random()*490;sparks.push({x,y,vx:v*Math.cos(a),vy:v*Math.sin(a),time:.16+Math.random()*.18,col:j%2?col:paper})}
}
function damage(att,target,amt,stun,push,special=false){
 if(target.hp<=0||target.guard>0)return;
 let b=target.block&&!target.stun;const n=b?Math.ceil(amt*.15):amt;
 target.hp=Math.max(0,target.hp-n);target.flash=.105;target.dx=Math.sign(target.x-att.x||att.d)*push*(b?.42:1);target.stun=b?.065:stun;
 if(!special)att.energy=Math.min(100,att.energy+12);target.energy=Math.min(100,target.energy+6);
 if(!b){target.atk=null;att.combo=att.chain>0?att.combo+1:1;att.chain=.85}
 const y=floor-target.y-192;
 burst(target.x,y,b?'#50dfff':'#ffaf19',b?7:17);shake=b?2:amt>15?8:4;stop=b?.008:.022;
 shout(b?'БЛОК':att.combo>1?att.combo+' × КОМБО':'−'+n,target.x,y-88,b?'#8efaff':colors[att.s],.48);
 beep(b?430:135,b?.07:.15,.14,'square',42);
}
function strike(f,type){
 let special=type==='super';if(special&&f.energy<100)return;
 f.atk={type,t:0,len:special?.65:type==='kick'?.51:.32,hit:false};
 if(special){f.energy=0;f.guard=.32;
 const target=players[1-f.s],i=f.i;
 fx.push({i,owner:f,t:0,x:f.x,tx:target.x,dir:f.d,hit:0,dur:[1.14,1.52,1.65,1.95,1.2,1.03,.86,1.2,.95,.79][i]});
 beep(i===3?600:240,.32,.12,'sawtooth',800);if(i===3){beep(640,.12,.08,'square',240,.47);beep(580,.11,.08,'square',220,.64)}
 }else beep(125,.1,.036,'sawtooth',38)
}
function control(f,other,input,dt){
 for(const k of ['guard','flash','tag','stun','chain'])f[k]=Math.max(0,f[k]-dt);
 f.energy=Math.min(100,f.energy+dt*(f.s?6.2:8));f.d=f.x<other.x?1:-1;
 f.x+=f.dx*dt;f.dx*=Math.exp(-10*dt);f.y=Math.max(0,f.y+f.vy*dt);f.vy=f.y>0?f.vy-dt*1780:0;
 f.walk=0;
 if(f.stun>0||f.hp<=0||other.hp<=0){f.speed=0;return}
 f.block=!!(input.block&&!f.atk&&f.y===0);
 if(!f.atk&&!f.block){
 if(input.jump&&!f.y)f.vy=700;
 if(input.super&&f.energy>=100)strike(f,'super');else if(input.kick)strike(f,'kick');else if(input.punch)strike(f,'punch');
 if(!f.s&&f.atk)taps.KeyJ=taps.KeyK=taps.KeyL=-1;
 }
 const drive=(!f.block&&(!f.atk||f.y>0))?(input.axis||0):0;
 f.speed+=(drive-f.speed)*(1-Math.exp(-dt*(drive?22:31)));f.walk=Math.abs(f.speed)>.1?Math.sign(f.speed):0;
 f.x+=f.speed*dt*(f.s?222:326);
 let a=f.atk;if(!a)return;
 a.t+=dt;
 if(a.type!=='super'){
 let kick=a.type==='kick';if(!a.hit&&a.t>(kick?.208:.105)){a.hit=true;
 if(Math.abs(f.x-other.x)<(kick?199:159)&&Math.abs(f.y-other.y)<(kick?126:96))damage(f,other,kick?15:9,kick?.26:.17,kick?425:208)
 }}
 if(a.t>=a.len)f.atk=null;
}
function specials(dt){
 for(const e of fx){
 e.t+=dt;const f=e.owner,t=players[1-f.s],i=e.i,p=e.t/e.dur;
 if(i<5&&e.hit===0)e.tx=mix(e.tx,t.x,1-Math.exp(-dt*12));
 if(f.hp<=0||t.hp<=0)continue;
 const timings=[[.43,.62,.81],[.48,.68],[.43,.51,.59,.67,.75],[.49],[.55],[.44,.58,.72],[.53],[.55],[.55],[.57]][i];
 if([6,9].includes(i)&&p<.58)f.x=mix(e.x,e.tx-e.dir*95,p/.58);
 if(p>=timings[e.hit]){
 e.hit++;let range=[135,195,220,220,158,142,180,158,230,150][i];
 if(Math.abs(t.x-e.tx)<range&&(t.y<115||[4,7,8].includes(i))){
 damage(f,t,[10,16,7,15,34,7,21,24,16,23][i],i===3?1.55:i===8?.64:.3,i===3?40:135,true);
 if(i===3)shout('ГАВ!',e.tx-70,floor-120)
 }else if(e.hit===timings.length)shout('МИМО',t.x,floor-285);
 }
 }
 fx=fx.filter(e=>e.t<e.dur)
}
function think(dt){
 let [a,b]=players,x=a.x-b.x,d=Math.abs(x),r=Math.random();cpuWait-=dt;
 if(cpuWait<=0){
 cpuWait=.18+Math.random()*.26;ai={axis:d>145?Math.sign(x):0};
 if(b.energy>=100&&r<.6){ai.super=true;cpuWait=.76}
 else if(d<207){if(r<.19)ai.block=true;else if(r<.74){ai.kick=d>153||Math.random()<.47;ai.punch=!ai.kick;cpuWait=.44+Math.random()*.34}else if(r<.84)ai.axis=-Math.sign(x)}
 else if(r<.056)ai.jump=true;
 }
 return ai
}
function update(dt){
 if(stop>0){stop-=dt;return}
 clock+=dt;shake*=Math.exp(-14*dt);
 for(const p of sparks){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*680;p.time-=dt}sparks=sparks.filter(p=>p.time>0);
 for(const m of texts){m.life-=dt;m.y-=dt*65}texts=texts.filter(m=>m.life>0);
 if(freeze>0){
 freeze-=dt;
 if(freeze<=0&&transition==='ko'){
 const lost=players.findIndex(f=>f.hp<=0),next=teams[lost].find(f=>f.hp>0);
 if(!next){over=true;winner=1-lost;show('end');return}
 players[lost]=next;round++;begin()
 }
 return
 }
 if(taps.KeyQ>clock){tag();delete taps.KeyQ}
 const [a,b]=players;
 control(a,b,{axis:(keys.KeyD?1:0)-(keys.KeyA?1:0),block:keys.KeyS,jump:taps.KeyW>clock,punch:taps.KeyJ>clock||keys.KeyJ,kick:taps.KeyK>clock||keys.KeyK,super:taps.KeyL>clock},dt);
 control(b,a,think(dt),dt);specials(dt);rig.pose(a,dt);rig.pose(b,dt);
 let gap=b.x-a.x;if(Math.abs(gap)<95&&Math.abs(a.y-b.y)<105){let n=(95-Math.abs(gap))*(gap<0?-1:1)/2;b.x+=n;a.x-=n}
 for(const f of players){f.x=clamp(f.x,75,W-75)}
 if(players.some(f=>!f.hp)){
 transition='ko';freeze=1.45;banner='НОКАУТ!';fx=[];beep(150,.5,.13,'sawtooth',27);
 }
}
select(0);
const facePaths=[
'M97 268L64 205 47 188 63 139 108 93 164 72 210 62 266 81 310 117 333 169 322 244Q353 230 330 325L315 334 305 377 252 419 182 433 137 402 108 359 86 322Q50 248 97 268',
'M85 264Q10 202 74 119L125 80 202 49 286 73 330 106Q382 155 333 269Q317 373 266 419L230 441 180 436 119 401 98 344Q57 304 85 264',
'M78 249L69 178 87 124 63 99 114 105 85 64 145 80 141 56 216 85 263 55 255 78 323 62 309 99 351 145 334 156 336 250Q371 226 342 329L316 346 293 405 213 462 158 466 118 415 87 355Z',
'M77 249Q38 96 175 66Q310 44 322 235Q353 222 329 307L311 319 294 379 254 415 192 422 137 400 103 360 95 330Q45 313 60 249Z',
'M85 237Q79 67 203 67Q322 72 330 239L321 319 298 407 255 451 195 443 133 380 106 321Q52 294 65 230Z',
'M3 363L68 214Q98 88 209 71Q345 38 393 246L393 411 328 486 307 378 235 419 170 432 106 397 73 352 22 433Z',
'M71 257Q41 81 184 64Q320 59 338 228L327 320 394 410 385 556 307 493 275 377 226 412 153 446 100 429 69 356Z',
'M80 248L63 150 86 89 148 45 226 34 301 75 330 134 314 249Q366 219 334 313L306 335 273 382 196 431 139 426 91 376Z',
'M30 264L58 151Q111 42 204 69Q304 46 369 229L395 339 362 450 303 398 218 456 135 434 101 403 25 443 8 327Z',
'M3 403L50 285 112 211 166 171 182 128 199 141Q330 13 396 213L261 151 200 179 289 219 356 313 395 394 385 565 329 660 223 740 156 741 64 666 3 530Z'
].map(s=>new Path2D(s));
function poly(fill,pts,sw=3,line=ink){c.beginPath();for(let j=0;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1]);c.closePath();c.fillStyle=fill;c.fill();if(sw){c.strokeStyle=line;c.lineWidth=sw;c.stroke()}}
function ellipse(x,y,rx,ry,fill,sw=0,line=ink){c.beginPath();c.ellipse(x,y,rx,ry,0,0,6.29);c.fillStyle=fill;c.fill();if(sw){c.lineWidth=sw;c.strokeStyle=line;c.stroke()}}
function line(x,y,a,b,w,col){c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
function rect(x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}
function label(str,x,y,size,fill=paper,align='center',limit=1300,stroke=0){
 c.save();c.translate(x,y);c.transform(1,0,-.105,1,0,0);c.fillStyle=fill;c.textAlign=align;c.font='900 '+size+'px Impact,"Arial Black",Arial,sans-serif';str=str.toUpperCase();
 if(stroke){c.lineWidth=stroke;c.strokeStyle=ink;c.strokeText(str,0,0,limit)}c.fillText(str,0,0,limit);c.restore()
}
function helperHead(i){
 ellipse(0,0,31,34,'#e9a372',4);
 ellipse(6,-6,3,4,ink);ellipse(23,-7,3,4,ink);
 line(1,-12,10,-10,4,ink);line(19,-11,28,-14,4,ink);line(10,21,21,18,3,ink);
 if(i===10){poly('#523421',[-31,4,-36,-20,-20,-36,10,-38,30,-21,6,-25,-14,-13,-23,6]);ellipse(1,10,16,8,'#482617',3);ellipse(24,9,13,7,'#482617',3)}
 else{poly('#6a763e',[-33,-7,-31,-32,-1,-38,29,-32,32,-21,49,-18,39,-12,8,-17],4);rect(-20,-28,13,6,'#293827')}
}
const support=new Map();
// Orthographic character renderer. Each ring is a cross section of a jointed mesh.
// Depth testing, directional lighting, a warm rim and ink contours share one pixel buffer.
const rig=(()=>{
const V=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>V(a,b,-1),mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],lerp=(a,b,t)=>V(a,sub(b,a),t);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>mul(a,1/(Math.sqrt(dot(a,a))||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const Y=[0,1,0],Z=[0,0,1],X=[1,0,0],sin=Math.sin,cos=Math.cos,pi=Math.PI;
function smooth(x){x=clamp(x);return x*x*(3-2*x)}
const ramp=(t,a,b)=>smooth((t-a)/(b-a)),pulse=(t,a,b,h,end)=>ramp(t,a,b)*(1-ramp(t,h,end));
const S=1.5,BW=540,BH=540,O=202,T=498,layer=document.createElement('canvas');layer.width=BW;layer.height=BH;
const context=layer.getContext('2d'),image=context.createImageData(BW,BH),pix=new Uint32Array(image.data.buffer),depth=new Float32Array(pix.length);
let darken=1,gloss=.1;
const palettes=new Map();
function material(col){
 if(palettes.has(col))return palettes.get(col);
 const n=parseInt(col.slice(1),16),v=new Uint32Array(256);
 for(let j=0;j<256;j++){
 const L=j/154,shine=Math.max(0,L-1)*110;
 const r=Math.min(255,(n>>16)*L+shine+5),g=Math.min(255,((n>>8)&255)*L+shine*.89+3),b=Math.min(255,(n&255)*(.82*L+.18)+shine*.89+9);
 v[j]=0xff000000|b<<16|g<<8|r|0
 }
 palettes.set(col,v);return v
}
function triangle(a,b,q,pal){
 const dx=b[0]-a[0],dy=b[1]-a[1],ex=q[0]-a[0],ey=q[1]-a[1],det=dx*ey-dy*ex;
 if(det>-.0001)return;
 let l=Math.max(2,Math.ceil(Math.min(a[0],b[0],q[0]))),r=Math.min(BW-3,Math.max(a[0],b[0],q[0])|0);
 let t=Math.max(2,Math.ceil(Math.min(a[1],b[1],q[1]))),bot=Math.min(BH-3,Math.max(a[1],b[1],q[1])|0);
 const du=ey/det,dv=-dy/det,dz=b[2]-a[2],ez=q[2]-a[2],dc=b[3]-a[3],ec=q[3]-a[3];
 for(let y=t;y<=bot;y++){
 let u=(l-a[0])*du-(y-a[1])*ex/det,v=(l-a[0])*dv+(y-a[1])*dx/det;
 for(let j=y*BW+l,end=y*BW+r;j<=end;j++,u+=du,v+=dv){
 if(u<-.00001||v<-.00001||u+v>1.00001)continue;
 const z=a[2]+u*dz+v*ez;if(z<=depth[j])continue;
 depth[j]=z;pix[j]=pal[(a[3]+u*dc+v*ec)|0]
 }
 }
}
const circles={};
function tube(A,B,profile,col,ref=Z,count=12){
 let v=unit(sub(B,A)),len=Math.sqrt(dot(sub(B,A),sub(B,A)));
 if(len<.1)return;
 let u=unit(cross(v,Math.abs(dot(v,ref))>.998?X:ref)),w=cross(u,v);
 let ring=circles[count]??=Array.from({length:count},(_,i)=>[cos(i*2*pi/count),sin(i*2*pi/count)]);
 let prev,now,pal=material(col);
 for(let k=0;k<profile.length;k++){
 const [p,r,rr=r,shade=1,paint]=profile[k],m=lerp(A,B,p);
 const lo=profile[k?k-1:k],hi=profile[k+1<profile.length?k+1:k];
 const slope=(lo[1]-hi[1])/Math.max(.05,(hi[0]-lo[0])*len);
 now=[];
 for(let j=0;j<count;j++){
 let [cs,sn]=ring[j],x=cs*r,y=sn*rr;
 let h=cs*rr/Math.max(.01,r),d=1/Math.sqrt(h*h+sn*sn+slope*slope);
 let nx=(u[0]*h+w[0]*sn+v[0]*slope)*d,ny=(u[1]*h+w[1]*sn+v[1]*slope)*d,nz=(u[2]*h+w[2]*sn+v[2]*slope)*d;
 const dif=.51*nx-.74*ny+.43*nz,spec=Math.max(0,.31*nx-.45*ny+.837*nz),rim=Math.max(0,.74*nx-.55*ny-.4*nz);
 let intensity=(.42+.59*Math.max(0,dif)+.085*dif+.13*Math.max(0,-nx)+gloss*spec**16+.54*rim**4)*shade*darken;
 now.push([O+S*(m[0]+u[0]*x+w[0]*y),T+S*(m[1]+u[1]*x+w[1]*y),m[2]+u[2]*x+w[2]*y,clamp(intensity*154,2,254)]);
 }
 if(prev)for(let j=0;j<count;j++){
 let h=(j+1)%count,mat=paint?material(paint):pal;
 triangle(prev[j],prev[h],now[j],mat);triangle(prev[h],now[h],now[j],mat)
 }
 prev=now
 }
}
function oval(pos,rx,ry,rz,col,ref=Z,n=10){
 tube(V(pos,Y,-ry),V(pos,Y,ry),[[0,.01,.01],[.074,rx*.53,rz*.53],[.25,rx*.87,rz*.87],[.5,rx,rz],[.75,rx*.87,rz*.87],[.926,rx*.53,rz*.53],[1,.01,.01]],col,ref,n)
}
function bar(a,b,r,col){tube(a,b,[[0,.01],[.05,r],[.95,r],[1,.01]],col,Z,8)}
function hinge(a,b,pole,len){
 let ab=sub(b,a),m=lerp(a,b,.5),line=unit(ab),dir=unit(V(pole,line,-dot(line,pole)));
 return V(m,dir,Math.sqrt(Math.max(0,len*len-dot(ab,ab)/4)))
}
const faces=[];
function texture(i){
 if(faces[i])return faces[i];
 const cv=document.createElement('canvas');cv.width=cv.height=216;
 const g=cv.getContext('2d');g.scale(.54,.54);g.translate(2,-48);g.lineJoin='round';
 if(i===9)g.setTransform(.31,0,0,.31,46,-18);
 if(i===12){g.setTransform(1,0,0,1,0,0);g.drawImage(imgs.bottle,75,0,66,216)}
 else{g.save();g.clip(facePaths[i]);g.drawImage(i<5?imgs.crew:imgs.rivals,(i%5)*396.6,0,396.6,793,0,0,397,793);g.restore();g.strokeStyle=ink;g.lineWidth=8;g.stroke(facePaths[i])}
 return faces[i]=new Uint32Array(g.getImageData(0,0,216,216).data.buffer)
}
function decal(i,x,y,z,width,angle){
 const face=texture(i),q=width*S/2,mx=O+x*S,my=T+y*S,cs=cos(angle)*108/q,sn=sin(angle)*108/q;
 const ext=q*1.25;
 for(let yy=Math.max(2,(my-ext)|0);yy<Math.min(BH-2,my+ext);yy++){
 for(let xx=Math.max(2,(mx-ext)|0);xx<Math.min(BW-2,mx+ext);xx++){
 let j=xx+yy*BW;if(depth[j]>z)continue;
 let a=(xx-mx)*cs+(yy-my)*sn,b=(yy-my)*cs-(xx-mx)*sn;
 if(i>4&&i<10)a=-a;
 if(Math.abs(a)>=108||Math.abs(b)>=108)continue;
 let col=face[((a+108)|0)+216*((b+108)|0)];if((col>>>24)<100)continue;
 const r=col&255,g=(col>>8)&255,blue=(col>>16)&255;
 if(i<5&&r>220&&g>122&&blue<27||i>4&&i<10&&g>168&&blue>158&&r<60)continue;
 if(i===9&&b>21&&(r>g*1.5||b>42||Math.abs(a)>27))continue;
 depth[j]=z;pix[j]=col|0xff000000;
 }
 }
}
function outline(){
 const edge=0xff1a1016;
 for(let j=BW*2+2;j<pix.length-BW*2-2;j++){
 let z=depth[j];if(z===-500){if(depth[j-2]+depth[j+2]+depth[j-BW*2]+depth[j+BW*2]>-2000)pix[j]=edge;continue}
 if(depth[j+1]>z+12||depth[j-1]>z+12||depth[j-BW]>z+12||depth[j+BW]>z+12)pix[j]=edge
 }
}
const tops=['#e9edf7','#1554c0','#f0a36f','#f4f4f5','#303043','#fff2c6','#28202e','#323557','#505838','#ffce21','#4781ae','#697849'];
const legs=['#373549','#25263b','#949ca9','#334e86','#82a6cd','#373441','#be243d','#31344d','#302b3e','#ce2524','#27384f','#525942'];
const skin='#eea16c',blk='#242032',milk='#f7f1dc',leather='#303244',gold='#ffd25d';
function shoe(P,angle,i,far){
 const a=cos(angle),b=sin(angle),loc=(x,y,z=0)=>V(P,[x*a-y*b,x*b+y*a,z]);
 let col=i===2?skin:i===3||i===4?milk:blk;
 const sole=i===2?'#146356':i===7?'#241e2a':milk;
 tube(loc(-14,4),loc(35,4),[[0,.1],[.08,7,10],[.26,9,13],[.52,6,12],[.78,5,14],[.94,4,11],[1,.1]],col,Z);
 tube(loc(-14,10),loc(36,10),[[0,.1],[.07,3.8,11],[.54,3.8,12],[.83,3.5,13],[.96,3,8],[1,.1]],sole,Z);
 if(i===2){tube(loc(10,4),loc(23,4),[[0,8,15],[.9,8,15],[1,6,14]],sole,Z);return}
 tube(loc(-8,-4),loc(18,3),[[0,4,8],[.22,10,12],[.7,8,12],[1,3,10]],col);
 bar(loc(-3,4,12),loc(12,-2,12),2.1,i===3?'#2d4eb7':i===4?blk:'#de9353');
 for(let n=0;n<3;n++)bar(loc(6+n*4,-7+n*2,8),loc(11+n*4,-3+n*2,9),1.2,milk)
}
function fist(p,h,i){
 let red=i===9,mit=red?'#fa3724':i===1?'#193db2':i===3?'#2452a2':i===5?'#b88738':i===6?'#ad1535':blk;
 gloss=.36;
 tube(lerp(p,h,.62),lerp(p,h,.94),[[0,12,12,.9],[.16,13,13,1,milk],[.34,13],[.4,13.4,13.4,1,milk],[1,13]],mit);
 if(red){oval(h,25,24,24,mit);oval(V(h,[-12,9,13]),13,12,10,'#c62225');return}
 oval(h,15,14,13,mit);for(let n=0;n<4;n++){
 let k=V(h,[9+(n===0?-1:0),-8+n*5,4]);
 oval(k,6,3.6,8,n===3?'#ce754f':skin,Z,8)
 }
 oval(V(h,[0,6,10]),8,5.4,5,skin);bar(V(h,[-7,-1,12]),V(h,[3,-6,12]),1.5,milk)
}
function body(i,hip,shoulder,R,F,width){
 let col=tops[i],mid=(t,u=0,v=0)=>V(V(lerp(hip,shoulder,t),R,u*width),F,v*width);
 let sport=i===1,vest=i===0,jacket=[4,5,6,7,8].includes(i),bare=i===2;
 gloss=i===4?.42:.11;
 let profile=[[0,23,19,.78],[.07,29,22,.95],[.14,31,23],[.21,29,21,.85],[.29,30,22,1],[.34,28.5,21,.85],[.47,30,22],[.69,36,26],[.8,39,27],[.93,40,25],[1,37,22],[1.09,26,17],[1.15,13,12,.74],[1.17,1,1]];
 if(i===8)profile=profile.map(([t,w,h,s])=>[t,w+(t<.69?8:0),h+(t<.69?5:0),s]);
 tube(hip,shoulder,profile.map(([t,w,h,s])=>[t,w*width,h*width,s]),vest?leather:col,F,20);
 if(vest){
 for(let side of [-1,1]){
 bar(mid(.67,side*23,22),mid(1.09,side*24,11),6.5,blk);bar(mid(.85,side*23,22),mid(.93,side*23,20),7,'#53505a')}
 for(let n=0;n<4;n++)bar(mid(.27+.108*n,-18,20),mid(.27+.108*n,16,19),2.6,'#454557');
 bar(mid(.98,-15,21),mid(.85,1,27),5,milk);bar(mid(.98,15,21),mid(.85,1,27),5,milk)
 }
 if(sport){
 for(let n of [-1,0,1])for(let row=0;row<3;row++){
 const u=n*17,h=n?17:21;bar(mid(.08+.31*row,u,h+row*2),mid(.4+.31*row,u,h+row*2+1),5.5,'#12162c')}
 oval(mid(.78,14,26),5,6,5,gold)
 }
 if(bare){
 for(let n of [-1,1]){
 oval(mid(.77,n*16,20),18,12,9,skin,F);
 for(let k=0;k<3;k++)oval(mid(.28+.125*k,n*8,19),9,7.5,4.7,skin,F)
 }
 for(let n=0;n<7;n++)bar(mid(.12+n*.156,-20+n*7,20+(n>2&&n<6?6:0)),mid(.28+n*.156,-13+n*7,21+(n>1&&n<5?6:0)),6,n%2?'#565b37':'#5c6041');
 oval(mid(.09,-21,17),18,13,10,'#4e5236',F)
 }
 if(jacket){
 let inner=[4,5,7].includes(i)?milk:blk;
 tube(mid(.15,0,20),mid(.97,0,25),[[0,8,4],[.18,10,5],[.62,13,5],[1,17,5]],inner,F);
 for(let sign of [-1,1]){
 bar(mid(.47,sign*10,26),mid(1.08,sign*17,20),6,col);bar(mid(1.03,sign*16,21),mid(.84,sign*23,23),5,col)
 }
 if(i===7){bar(mid(.55,0,32),mid(1.03,0,27),5,'#653ab5');oval(mid(.98,0,29),6,7,6,'#7c3ec7')}
 if(i===5)for(let k=0;k<4;k++)oval(mid(.19+k*.17,9,28),3,3,3,gold);
 if(i===8)oval(mid(.86,18,26),6,6,6,gold)
 }
 if(i===3){tube(mid(.68,15,25),mid(.88,15,25),[[0,8,2],[.5,8,3],[1,8,2]],'#184ab5',F,10)}
 if(i===11)for(let n=0;n<10;n++)oval(mid(.15+.083*n,16*cos(2*n),23),9,5,4,n%2?'#303b24':'#90905a');
 tube(mid(.03),mid(.13),[[0,30*width,23*width],[.6,30*width,23*width],[1,30*width,23*width]],blk,F);
 if(i!==2)oval(mid(.09,3,24),6,4,4,i===5?gold:'#98939a');
}
function model(f){
 pix.fill(0);depth.fill(-500);
 const i=f.i,m=f.pose||{},a=f.atk,t=a?clamp(a.t/a.len):0;
 let punch=m.punch??(a?.type==='punch'?pulse(t,.055,.34,.38,.95):0),kick=m.kick??(a?.type==='kick'?pulse(t,.165,.41,.5,.9):0);
 const wind=m.wind??(a?.type==='kick'?pulse(t,0,.24,.64,1):0),superP=m.superP??(a?.type==='super'?pulse(t,0,.36,.56,1):0);
 const phase=m.phase??clock*14,walk=m.walk??Math.abs(f.walk),b=m.block||0,st=m.hurt||0,air=clamp(f.y/91),breath=sin(clock*5.7+i*.73);
 const size=[1.03,1.05,1.11,1.03,1,.84,.83,.94,1.14,1,1.08,1.04][i];
 const bob=breath*2.7+walk*(4+3*cos(phase*2))+b*17+(m.land||0)*13+air*5+st*10;
 const sway=sin(clock*2.85+i)*3.2;
 const hip=[sway+10*punch-5*wind,-139+bob,0];
 const lean=12+sway+16*punch-35*wind-23*st+11*b+superP*8;
 const shoulder=V(hip,[lean,-81+8*b+7*wind+st*6,0]);
 const twist=.92+.13*sin(phase)*walk-.72*punch+.17*wind-.2*superP;
 const R=[cos(twist),0,-sin(twist)],F=[sin(twist),0,cos(twist)];
 const face=V(shoulder,[9+4*b-9*st,-43+6*b+4*wind+breath,9]);
 const fruit=i===9;
 if(!fruit){
 for(const sign of [1,-1]){
 let near=sign<0;darken=near?1:.8;gloss=.1;
 let A=V(hip,[sign*11,0,-sign*13]);
 let stride=sign*sin(phase)*walk,lift=Math.max(0,cos(phase)*sign)*walk;
 let foot=[sign*56+stride*30,-14-21*lift-22*air,-sign*22];
 if(!near){foot=lerp(foot,[38,-90,10],wind);foot=lerp(foot,[146,-159,15],kick);foot[1]-=air*24*(1-wind)}
 else foot[0]+=wind*27;
 const knee=hinge(A,foot,[1,-.15,near?.56:-.34],71);
 let pants=legs[i],short=i===2,skirt=i===6;
 const width=size*(i===8?1.05:1);
 tube(A,knee,[[-.23,1],[-.16,18],[-.04,23],[.22,23],[.49,20],[.65,18],[.79,18,.0+17,.92],[.9,16,16,.72],[1.04,14],[1.14,8],[1.18,.5]].map(([p,r,h=r,k])=>[p,r*width,h*width,k]),skirt?legs[6]:pants);
 tube(knee,foot,[[-.16,1],[-.095,11],[.03,15],[.17,16],[.27,17],[.4,16],[.72,12],[.78,12.7],[.83,11,11,.8],[.9,12],[.98,11],[1.1,.1]].map(([p,r,h=r,k])=>[p,r*width,h*width,k]),short||skirt?skin:pants);
 if(!short&&!skirt){
 const band=i===11?'#828c52':null;
 if(band){let o=[-5,0,near?19:13];bar(V(A,o),V(knee,[0,0,15]),2,band);bar(V(knee,[0,0,15]),V(foot,[0,0,11]),1.8,band)}
 }
 shoe(foot,near?.12*wind+.22*lift:-.8*kick+.22*lift,i,!near)
 }
 darken=1;
 oval(V(hip,[0,-2,0]),30*size,21,23*size,legs[i],F);
 if(i===6)tube(V(hip,[0,-13,0]),V(hip,[12+40*wind,61-47*wind,0]),[[0,33,27],[.3,39,34],[.9,60,47],[1,63,49]],legs[i],F,18);
 body(i,hip,shoulder,R,F,size);
 tube(V(shoulder,[0,9,0]),face,[[0,20],[.35,16],[.68,13,14,.77],[1,12]],skin,F);
 tube(V(shoulder,[0,-7,0]),V(shoulder,[2,-16,1]),[[0,21,18],[.62,20,19],[1,17,17]],i===2?skin:i===0?milk:tops[i],F);
 if(i===0)decal(12,shoulder[0]+21,shoulder[1]+44,36,55,.21);
 if(i<10)decal(i,face[0],face[1],28,i===5||i===8?64:70,.085+.025*breath+.12*b-.34*st+.12*punch-.16*wind);
 }else{
 const x=7+14*punch+kick*50,y=-144+breath*9;
 tube([x,y-74,-65],[x,y+96,-65],[[0,.01],[.1,29],[.35,57],[.57,66],[.74,63],[.87,51],[.97,28],[1,0]],'#ffce15',Z,22);
 decal(9,x,y,13,211,.04*breath-.1*st+.1*superP)
 }
 for(let sign of [1,-1]){
 const near=sign<0;darken=near?1:.81;gloss=i===4?.4:.13;
 let A=V(shoulder,R,sign*34*size);A[1]+=5-near*4;
 let guard=near?[37,-13,36]:[80,-6,-9],target=V(shoulder,guard);
 target[0]+=4*breath+sign*walk*10*sin(phase);target[1]+=5*cos(clock*5+i+sign);
 target=lerp(target,V(shoulder,near?[30,-41,45]:[51,-36,10]),b);
 target=lerp(target,V(shoulder,near?[-48,45,43]:[75,39,-12]),st);
 if(near){
 target=lerp(target,V(shoulder,[-48,38,44]),wind);
 target=lerp(target,V(shoulder,[61,-79,41]),superP)
 }else{
 target=lerp(target,V(shoulder,[123,-9,-1]),punch);
 target=lerp(target,V(shoulder,[78,-65,-4]),superP)
 }
 if(fruit){
 A=[sign*33,-129,-sign*25];target=near?[-39,-99+breath*8,45]:[85,-130+breath*8,35];
 target[0]+=(near?kick*174:punch*63)+superP*41;target[1]-=b*47;
 }
 const elbow=hinge(A,target,[near?-.12:.28,1,near?.19:-.18],54);
 let col=tops[i],short=[1,2,3].includes(i),arm=short?skin:col;
 if(fruit){fist(elbow,target,i);continue}
 const upper=[[-.28,.2],[-.2,12],[-.05,17],[.12,19],[.32,18],[.5,16],[.58,16.3],[.62,16,16,.85],[.67,14,14,1,arm],[.86,13,13,1,arm],[1.06,12,12,.91,arm],[1.18,.1,.1,1,arm]];
 tube(A,elbow,upper.map(([p,r,h=r,k,c])=>[p,r*size,h*size,k,c]),col);
 if(i===1)bar(V(A,[0,0,15]),V(lerp(A,elbow,.57),[0,0,13]),3,'#151826');
 if(i===2)oval(lerp(A,elbow,.14),19,19,17,skin);
 tube(elbow,target,[[-.19,.1],[-.09,10],[.05,12.7],[.19,14.7],[.33,14.1],[.5,12],[.71,10],[.92,10],[1,.1]].map(([p,r])=>[p,r*size]),arm);
 fist(elbow,target,i)
 }
 darken=1;outline();return face
}
function pose(f,dt){
 let m=f.pose??={walk:0,phase:0,block:0,hurt:0,land:0,prevY:0};
 m.walk+=(Math.abs(f.walk)-m.walk)*(1-Math.exp(-dt*17));
 m.phase+=(f.walk*f.d||m.sign||1)*dt*(f.s?10:13);
 if(f.walk)m.sign=f.walk*f.d;
 m.block+=((f.block?1:0)-m.block)*(1-Math.exp(-dt*27));
 m.hurt+=((f.stun>0&&!f.block?1:0)-m.hurt)*(1-Math.exp(-dt*(f.stun>0?30:14)));
 m.land=m.prevY>0&&f.y===0?1:m.land*Math.exp(-dt*14);m.prevY=f.y;
 const a=f.atk,t=a?clamp(a.t/a.len):0;
 for(let [k,name,p] of [['kick','kick',pulse(t,.16,.41,.5,.92)],['punch','punch',pulse(t,.05,.33,.41,.96)],['wind','kick',pulse(t,0,.22,.64,1)],['superP','super',pulse(t,0,.36,.56,1)]]){
 m[k]=a?.type===name?p:(m[k]||0)*Math.exp(-dt*21)
 }
}
function draw(f){
 const face=model(f);context.putImageData(image,0,0);
 c.drawImage(layer,-O/S,-T/S,BW/S,BH/S);
 if(f.i>=10){c.save();c.translate(face[0],face[1]);c.scale(.81,.81);helperHead(f.i);c.restore()}
}
return {draw,model,pix,faces,BW,BH,pose};
})();
function fighter(f){
 c.save();c.translate(f.x,floor);c.scale(f.d,1);
 const shadow=clamp(1-f.y/340,.35,1);
 ellipse(0,2,104*shadow,13*shadow,'#100d2290');ellipse(0,0,74*shadow,7*shadow,'#0d071e70');
 c.translate(0,-f.y);
 if(f.hp<=0){let u=clamp((1.45-freeze)*2.1);u=u*u*(3-2*u);c.translate(55*u,-13*u-26*Math.sin(u*Math.PI));c.rotate(-1.48*u);c.scale(1-u*.21,1-u*.21)}
 if(f.flash>.065)c.filter='brightness(1.45)';
 if(f.i>=10){
 const frame=Math.floor(24*f.atk.t)%24,key=f.i*100+frame;
 let cached=support.get(key);
 if(!cached){
  cached=document.createElement('canvas');cached.width=340;cached.height=356;
  const g=cached.getContext('2d');g.translate(129,330);g.lineJoin='round';g.lineCap='round';
  const original=c;try{c=g;rig.draw(f)}finally{c=original}support.set(key,cached)
 }
 c.drawImage(cached,-129,-330)
 }else rig.draw(f);c.restore()
}
function effect(e){
 const p=e.t/e.dur,i=e.i,d=e.dir;
 c.save();
 if(i===0||i===5){
 for(let j=0;j<3;j++){
 let t=(p-j*(i?.14:.19))/(i?.44:.43);if(t<0||t>1)continue;
 c.save();c.translate(mix(e.x+d*62,e.tx,t),floor-164-Math.sin(t*Math.PI)*(70+j*38));c.rotate(d*t*7-1);
 if(i===0)c.drawImage(imgs.bottle,-16,-52,32,104);else{rect(-32,-42,64,84,ink);rect(-29,-39,58,78,paper);for(let n=0;n<4;n++)rect(-20,-24+n*9,40,4,'#405281');ellipse(10,21,10,10,'#c73437')}
 c.restore()
 }
 }else if(i===1||i===2){
 for(let j=0;j<(i===1?2:5);j++){
 let t=p-(i===1?.2:.08)*j;if(t<0)continue;
 let x=mix(e.x-d*(130+j*8),e.tx,t/(i===1?.48:.43));
 c.save();c.translate(x,floor+12-Math.sin(j*8)*14);let z=i===1?.86:.63+(j%3)*.06;c.scale(z,z);c.translate(-x,-floor);
 c.globalAlpha=clamp((1-p)*6);
 fighter({i:i===1?10:11,d,x,y:Math.abs(Math.sin(t*21))*12,walk:d,hp:100,atk:{type:'punch',t:(t*4+.4)%1,len:1}});c.restore()
 }
 }else if(i===3){
 const turn=p>.73;
 let x=p<.49?mix(e.x-150,e.tx-53,p/.49):turn?mix(e.tx-53,-120,(p-.73)/.27):e.tx-53;
 let frame=Math.floor(15*e.t)%4,w=imgs.dog.width/4,h=imgs.dog.height;
 c.save();c.translate(x,floor+15);ellipse(0,-8,64,10,'#0d0a1a99');c.scale(turn?-1:1,1);
 c.drawImage(imgs.dog,frame*w,0,w,h,-82,-191-Math.abs(Math.sin(p*22))*20,164,164*h/w);c.restore()
 }else if(i===4||i===7){
 let t=clamp(p/.55),y=mix(-165,floor-220,t*t)-Math.sin(clamp((p-.55)/.45)*Math.PI)*78;
 c.save();c.translate(e.tx,y);c.rotate(-.16+(1-t)*1.1);c.globalAlpha=clamp((1-p)*4);
 if(i===4){
 rect(-108,-136,216,278,ink);rect(-101,-129,202,265,paper);rect(-108,-151,216,273,ink);rect(-102,-145,204,261,'#8f2132');rect(-98,-145,22,261,'#521426');
 c.strokeStyle='#ffcc5d';c.lineWidth=3;c.strokeRect(-67,-132,156,233);label('ГАРИ',11,-33,56,'#ffde87','center',138);label('БОРН',11,25,55,'#ffde87','center',138);label('★',11,78,32,'#ffde87')
 }else{for(let j=0;j<8;j++){rect(-116,-30+j*12,232,18,ink);rect(-110,-28+j*12,220,10,paper)}rect(-120,-78,242,87,'#a22330');label('СРОЧНО',0,-16,48,paper)}
 c.restore()
 }else{
 c.globalAlpha=Math.sin(p*Math.PI);let x=i===8?mix(e.x,e.tx,p/.55):e.owner.x;
 for(let j=0;j<4;j++){c.beginPath();c.strokeStyle=i===9?'#ffeb39':i===6?'#eb2649':'#7efcff';c.lineWidth=9-j*1.6;c.ellipse(x-d*24*j,floor-148,100-j*12,134-j*8,i===6?p*9:0,-1.7+p*7,3.8+p*7);c.stroke()}
 }
 c.restore()
}
function hud(s){
 let f=players[s],col=colors[s],w=W*.415,x=W*.037;
 c.save();c.translate(s?W:0,0);c.scale(s?-1:1,1);
 const y=29;c.translate(x,y);
 poly('#100d17ee',[-8,-10,w+10,-10,w-8,76,-14,76],3);
 rect(0,-1,62,68,col);
 c.save();c.beginPath();c.rect(0,0,62,67);c.clip();if(s){c.translate(62,0);c.scale(-1,1)}
 c.drawImage(s?imgs.rivals:imgs.crew,396.8*(f.i%5)+9,57,375,410,0,0,62,67);c.restore();
 let bar=w-85;rect(70,34,bar,19,'#552337');rect(70,34,bar*f.hp/100,19,col);rect(70,34,bar*f.hp/100,4,'#ffffff77');
 for(let n=1;n<10;n++)rect(70+n*bar/10,34,2,19,'#14111b70');
 rect(70,60,bar,7,'#483b4d');rect(70,60,bar*f.energy/100,7,f.energy>=100?'#ffde42':'#ddd6ed');
 let a=teams[s];for(let j=0;j<5;j++){
 const v=a[j];c.save();c.translate(42*j,83);rect(-2,-2,40,41,v===f?col:ink);c.globalAlpha=v.hp?.93:.25;if(s){c.translate(36,0);c.scale(-1,1)}c.drawImage(s?imgs.rivals:imgs.crew,396.8*(v.i%5)+8,56,380,404,0,0,36,37);if(!v.hp){c.globalAlpha=1;line(0,37,36,0,4,'#ff5247')}c.restore()
 }
 c.restore();
 const sign=s?-1:1,edge=s?W-x:x,align=s?'right':'left';
 label(names[f.i],edge+sign*70,y+27,30,paper,align,w-143);label(String(f.hp),edge+sign*(w-17),y+26,26,col,s?'left':'right',47);
 label('⚡ '+moves[f.i]+(f.energy>=100?'  •  ГОТОВО':''),edge,y+149,21,f.energy>=100?'#ffdb3a':paper,align,w-25,5)
}
function render(){
 c.setTransform(scale,0,0,scale,0,0);c.lineJoin='round';c.lineCap='round';
 c.save();let z=Math.max(W/imgs.court.width,H/imgs.court.height)*1.05,iw=imgs.court.width*z,ih=imgs.court.height*z;
 c.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
 c.drawImage(imgs.court,(W-iw)/2,clamp(floor-ih*.816,H-ih,0),iw,ih);
 const shade=c.createLinearGradient(0,0,0,H);shade.addColorStop(0,'#0c0914ca');shade.addColorStop(.33,'#0c091413');shade.addColorStop(.71,'#0c091400');shade.addColorStop(1,'#0c091496');rect(-12,-12,W+24,H+24,shade);
 let small=Math.min(1.09,H/682);
 for(let f of players){c.save();c.translate(f.x,floor);c.scale(small,small);c.translate(-f.x,-floor);fighter(f);c.restore()}
 for(let e of fx)effect(e);
 for(let p of sparks){c.globalAlpha=clamp(p.time*6);line(p.x,p.y,p.x-p.vx*.052,p.y-p.vy*.052,4,p.col)}
 for(let m of texts){c.globalAlpha=clamp(m.life*6);label(m.str,clamp(m.x,122,W-122),m.y,31,m.col,'center',244,6)}
 c.restore();hud(0);hud(1);
 if(freeze>0){
 const str=transition==='intro'&&freeze<.47?'В БОЙ!':banner;
 c.save();c.translate(W/2,floor*.62);c.rotate(-.068);poly(ink,[-232,-49,250,-64,217,46,-256,65],0);label(str,0,32,90,transition==='ko'?'#ffbc17':paper,'center',403);c.restore()
 }else if(fx.length){
 let e=fx[fx.length-1];label(moves[e.i]+'!',W/2,Math.max(165,H*.29),40,colors[e.owner.s],'center',W*.48,8)
 }
}
let last=0,accumulator=0;
function tick(now){
 let dt=Math.min(.06,(now-last)/1000);last=now;
 if(scene==='fight'&&!paused){accumulator+=dt;while(accumulator>=1/120&&!paused){update(1/120);accumulator-=1/120}render()}
 requestAnimationFrame(tick)
}
requestAnimationFrame(tick);
