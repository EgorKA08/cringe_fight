// The opening runs on its own canvas. The match clock and both rosters stay untouched.
(() => {
  'use strict';
  const movie = $('#prologue'), screen = movie.querySelector('canvas'), g = screen.getContext('2d');
  const home = $('#home'), skip = $('#skipIntro'), replay = $('#replay'), speaker = $('#introSound');
  const progress = movie.querySelector('progress'), reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const gold = '#ffbc19', ice = '#3cf4ef', cream = '#fff6e2', black = '#090811';
  const length = 16, cut = [0, 3.05, 7.07, 9.91, 13.77];
  let w, h, unit, tall, live = false, previous, time, raf, loaded = false, withSound = false;
  let sceneIndex = -1, savedFocus, lastHit = -1;
  const scale01 = (v, a, b) => clamp((v - a) / (b - a));
  const ease = v => 1 - (1 - clamp(v)) ** 4;
  const fade = (v, a, b) => ease(scale01(v, a, b));
  let seed = 3926;
  function rand() { seed = (Math.imul(seed,1664525) + 1013904223) >>> 0; return seed / 4294967296 }
  const ash = Array.from({length: 97}, () => [rand(),rand(),rand(),rand()]);
  const silhouettes = new Map();

  function resizeMovie() {
    const dpr = Math.min(2, window.devicePixelRatio || 1, 2200 / Math.max(innerWidth,innerHeight));
    w = innerWidth; h = innerHeight; unit = Math.min(w/1280, h/720); tall = h > w;
    screen.width = Math.round(dpr*w); screen.height = Math.round(dpr*h);
    g.setTransform(dpr,0,0,dpr,0,0);
    g.lineJoin = 'round';
  }
  function fill(color,x=0,y=0,width=w,height=h) {
    g.fillStyle=color; g.fillRect(x,y,width,height)
  }
  function poly(color,points) {
    g.fillStyle=color; g.beginPath();
    for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
    g.closePath();g.fill()
  }
  function shade(start,end,from,to) {
    const grad=g.createLinearGradient(0,start,0,end);
    grad.addColorStop(0,from);grad.addColorStop(1,to);
    fill(grad,0,Math.min(start,end),w,Math.abs(end-start))
  }
  function type(str,x,y,size,color,limit,outline=true) {
    g.save();g.translate(x,y);g.transform(1,0,-.115,1,0,0);
    g.font='900 '+size+'px Impact,"Arial Black","Arial Narrow",Arial,sans-serif';
    g.textAlign='center';g.textBaseline='middle';
    if(outline){
      g.strokeStyle=black;g.lineWidth=Math.max(2,size*.065);
      g.strokeText(str,0,size*.048,limit);g.strokeText(str,0,0,limit)
    }
    g.fillStyle=color;g.fillText(str,0,0,limit);g.restore()
  }
  function lineIn(str,t,at,y,size,color,maxWidth,dir=1) {
    if(t<at)return;
    const a=reduce.matches?1:fade(t,at,at+.55);
    g.save();g.globalAlpha*=a;
    type(str,w/2+dir*(1-a)*w*.19,y,size,color,maxWidth);
    g.restore()
  }
  function stage(t,cold) {
    const img=imgs.court;
    const z=Math.max(w/img.width,h/img.height)*(reduce.matches?1.06:1.04+t*.026);
    const iw=img.width*z,ih=img.height*z;
    g.drawImage(img,(w-iw)/2,Math.min(0,(h-ih)*.43),iw,ih);
    if(cold){
      g.save();g.globalCompositeOperation='color';fill('#134a7e');g.restore();
      fill('#030c2280')
    }
    shade(0,h*.53,'#080612f2','#0b061100');
    shade(h*.55,h,'#0c081100','#090711f7');
  }
  // Rasterize the same 3D meshes used in battle once per character for the backlit group shots.
  function shadow(i) {
    if(silhouettes.has(i))return silhouettes.get(i);
    const tile=document.createElement('canvas');tile.width=rig.BW;tile.height=rig.BH;
    const ctx=tile.getContext('2d'), frame=ctx.createImageData(tile.width,tile.height);
    rig.model({i,y:0,walk:0,pose:{phase:i*.7,walk:0,block:[.18,.54,0,.38,.06][i%5]}});
    const rgba=new Uint32Array(frame.data.buffer);
    for(let j=0;j<rgba.length;j++)if(rig.pix[j])rgba[j]=0xff140d0e;
    ctx.putImageData(frame,0,0);silhouettes.set(i,tile);return tile
  }
  function group(t,cold) {
    const sign=cold?-1:1, focus=cold?ice:gold;
    const base=Math.min(h*.388,w*.31), horizon=tall?.672:.837;
    for(const n of [0,4,1,3,2]){
      const off=n-2, dist=Math.abs(off), i=n+(cold?5:0);
      const a=reduce.matches?1:fade(t,.05+.08*(2-dist),.92+.08*(2-dist));
      const size=base*(1.16-dist*.127)*(reduce.matches?1:1+t*.024);
      const x=w*.5+off*Math.min(w*.169,h*.256)+(1-a)*off*unit*23;
      const y=h*horizon-dist*base*.083;
      g.save();g.translate(x,y);g.scale(off>0?-1:off<0?1:sign,1);g.globalAlpha=a;
      g.fillStyle='#0a0814b0';g.beginPath();g.ellipse(0,0,size*.35,size*.045,0,0,Math.PI*2);g.fill();
      g.shadowColor=focus;g.shadowBlur=6*unit;g.shadowOffsetX=off>0?-2:2;
      g.drawImage(shadow(i),-size*202/458,-size*498/458,size*540/458,size*540/458);
      g.restore()
    }
    const font=Math.min(h*.096,w*.095);
    const y=h*(tall?.276:.215);
    lineIn(cold?'НО СТОИЛО ПАЦАНАМ':'ЭТА ПЯТЁРКА',t,.08,y,font,cream,w*.896,sign);
    lineIn(cold?'НАЧАТЬ РАЗВИВАТЬСЯ…':'БЫЛА ПРИЗВАНА…',t,.53,y+font*1.03,font*1.07,focus,w*.915,-sign)
  }
  function panel(img,n,x,y,pw,ph,amount,zoom,slope,direction,color) {
    if(amount<=0)return;
    g.save();g.translate(x,y+(1-amount)*(ph+8)*direction);
    g.beginPath();g.moveTo(-pw/2+slope,-ph/2);g.lineTo(pw/2+slope,-ph/2);
    g.lineTo(pw/2-slope,ph/2);g.lineTo(-pw/2-slope,ph/2);g.closePath();g.clip();
    const cw=img.width/5,sw=cw-6,sh=img.height-5;
    const dz=Math.max((pw+2*Math.abs(slope)+2)/sw,ph/sh)*zoom;
    g.drawImage(img,n*cw+3,2,sw,sh,-sw*dz*.5,-ph*.5-(sh*dz-ph)*.232,sw*dz,sh*dz);
    if(amount<.96){g.globalAlpha*=1-amount;fill(color,-pw,-ph,pw*2,ph*2)}
    g.restore()
  }
  function lineup(t,evil) {
    const img=evil?imgs.rivals:imgs.crew,accent=evil?ice:gold;
    const gap=Math.max(3,5*unit);
    let landed=-1;
    for(let i=0;i<5;i++){
      const n=evil?[3,2,1,0,4][i]:i;
      const delay=i*.213+(evil&&n===4?.18:0);
      let a=reduce.matches?1:fade(t,delay,delay+.485);
      if(t>=delay+.15)landed=i;
      const count=tall?(n<3?3:2):5;
      const column=tall?n<3?n:n-3:n;
      const ph=tall?h*.286:h*.68, pw=w/count;
      const x=(column+.5)*pw, y=tall?(n<3?.217:.51)*h:.409*h;
      const slope=(evil?-1:1)*Math.min(pw*.079,ph*.055);
      const zoom=reduce.matches?1:1+.13*(1-a)+.009*Math.max(0,t-delay);
      panel(img,n,x,y,pw-gap,ph,a,zoom,slope,n%2===0?1:-1,accent);
      const cap=names[n+(evil?5:0)].toUpperCase();
      const f=Math.min(pw*.125,ph*.096);
      g.save();g.globalAlpha=fade(t,delay+.2,delay+.46);
      g.translate(x-slope*.6,y+ph*.343);g.rotate(-.05);
      poly(black,[-pw*.45,-f*.71,pw*.47,-f*.68,pw*.41,f*.63,-pw*.47,f*.73]);
      type(cap,0,0,f,cream,pw*.82,false);g.restore()
    }
    if(landed>lastHit){lastHit=landed;impact(landed===4)}
    shade(h*(tall?.62:.69),h*.79,'#09081100',black);
    const font=Math.min(h*.073,w*.077),y=h*(tall?.723:.771);
    lineIn(evil?'КАК НА ИХ ПУТИ ВСТАЛИ':'СПАСТИ МИР',t,.24,y,font,cream,w*.92);
    lineIn(evil?'ЭТИ ПЯТЕРО.':'ОТ НЕСПРАВЕДЛИВОСТИ.',t,1.08,y+font*1.04,font*1.1,accent,w*.925,-1)
  }
  function logo(t) {
    stage(t,false);
    fill('#0a0715a8');
    const a=reduce.matches?1:fade(t,0,.37);
    const z=Math.min(w/1024,h/590);
    const x=w/2,y=h*.49;
    g.save();g.translate(x,y);g.rotate(-.073);g.scale(z*(1+.58*(1-a)),z*(1+.58*(1-a)));g.globalAlpha=a;
    for(let j=0;j<16;j++){
      const dir=j%2===0?1:-1,y0=(j%8-4)*32;
      const x0=dir*(310+Math.sin(j)*50),x1=dir*(530+Math.cos(j*7)*116+80*t);
      poly(j%3===0?ice:gold,[x0,y0-7,x1,y0*1.15,x0,y0+10])
    }
    poly(black,[-396,-149,416,-154,370,0,335,143,-455,148]);
    type('CRINGE',7,-72,177,cream,726);
    const b=reduce.matches?1:fade(t,.21,.53);
    g.save();g.translate((1-b)*-550,0);g.globalAlpha*=b;
    poly(gold,[-368,-1,415,-5,374,143,-418,149]);
    type('FIGHTING',-8,77,151,black,733,false);g.restore();
    g.restore()
  }
  function atmosphere(t,col) {
    if(reduce.matches)return;
    g.save();
    for(const [a,b,v,k] of ash){
      const x=((a+.019*t*(1+k))%1)*w,y=(1-(b+.074*t*(.24+v))%1)*h;
      const r=unit*(1+2.4*k);
      g.globalAlpha=(.4+.55*v)*(.7+.3*Math.sin(k*21+t*3));
      poly(k>.75?cream:col,[x,y,x+r,y+r,x+r*2,y-r*(1+2*v)])
    }
    g.restore()
  }
  function impact(heavy=false) {
    if(!withSound || !unlocked || !sound)return;
    beep(heavy?124:161,heavy?.49:.16,heavy?.19:.106,'sine',heavy?31:45);
    beep(heavy?1050:710,.082,.022,'triangle',68)
  }
  function renderMovie(total) {
    let n=0;
    while(n<cut.length-1 && total>=cut[n+1])n++;
    if(n!==sceneIndex){sceneIndex=n;lastHit=-1;if(n===2||n===4)impact(true)}
    const t=total-cut[n],cold=n===2||n===3,col=cold?ice:gold;
    fill(black);
    if(n===4)logo(t);
    else if(n===0||n===2){stage(t,cold);group(t,cold)}
    else lineup(t,cold);
    atmosphere(total,col);
    const edge=h*.065;
    fill(black,0,0,w,edge);fill(black,0,h-edge,w,edge);
    if(!reduce.matches){
      const next=cut[n+1]||length;
      const u=scale01(total,next-.24,next);
      if(u>0){
        const x=-w*.15+u*w*1.34;
        poly(col,[x,0,x+w*.055,0,x-w*.087,h,x-w*.14,h]);
        poly(black,[0,0,x,0,x-w*.14,h,0,h])
      }
      if(n&&t<.22){
        const x=w*fade(t,0,.22)*1.17;
        poly(black,[x,0,w,0,w,h,x-w*.15,h])
      }
    }
    progress.value=total;progress.style.setProperty('--bar',col)
  }
  function soundUI() {
    speaker.querySelector('span').textContent=withSound?'Выключить звук':'Включить звук';
    speaker.querySelector('use').setAttribute('href',withSound?'#muted':'#sound')
  }
  function end() {
    if(!live)return;
    live=false;cancelAnimationFrame(raf);movie.hidden=true;home.inert=false;
    silhouettes.clear();
    if(savedFocus && savedFocus!==document.body)savedFocus.focus({preventScroll:true});
    fitNames()
  }
  function frame(now) {
    if(!live)return;
    if(previous!==null&&!document.hidden)time+=Math.min(.1,(now-previous)/1000);
    previous=now;
    if(time>=length){end();return}
    try{renderMovie(time)}catch(error){console.warn('Opening skipped',error);end();return}
    raf=requestAnimationFrame(frame)
  }
  function beginMovie() {
    if(live||scene!=='select'||modal.open)return;
    savedFocus=document.activeElement;live=true;home.inert=true;movie.hidden=false;resizeMovie();
    time=0;previous=null;sceneIndex=-1;
    withSound=unlocked&&musicOn&&Number(volume.value)>0;
    soundUI();skip.focus({preventScroll:true});
    if(loaded)raf=requestAnimationFrame(frame)
  }
  skip.onclick=end;
  speaker.onclick=()=>{
    withSound=!withSound;
    if(withSound){if(!Number(volume.value))volume.value=34;musicOn=true;wake();playMusic();impact(true)}
    else{musicOn=false;playMusic()}
    soundUI()
  };
  replay.onclick=beginMovie;
  window.addEventListener('keydown',e=>{
    if(!live||e.metaKey||e.ctrlKey||e.altKey||e.key==='Tab')return;
    if((e.code==='Enter'||e.code==='Space')&&document.activeElement===speaker)return;
    e.stopImmediatePropagation();e.preventDefault();
    if(e.repeat)return;
    if(['Escape','Enter','Space'].includes(e.code)){wake();end()}
    else if(e.code==='KeyM')speaker.click()
  },true);
  window.addEventListener('resize',()=>{if(live)resizeMovie()});
  document.addEventListener('visibilitychange',()=>{previous=null});
  if(!reduce.matches)beginMovie();
  Promise.all([imgs.court,imgs.crew,imgs.rivals].map(img=>img.decode())).then(()=>{
    loaded=true;replay.hidden=false;
    if(live)raf=requestAnimationFrame(frame)
  }).catch(end)
})();
