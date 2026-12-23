const phone=matchMedia('(max-width:740px)');
document.querySelectorAll('.xy-rail').forEach(mount);
const standalone=document.querySelector('html.xy-page body > .xy-gallery');
const ua=navigator.userAgent;
if(standalone&&/iPhone/.test(ua)&&/Version\/[\d.]+.*Safari\//.test(ua)&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches&&new URLSearchParams(location.search).get('safariBleed')!=='0'){
  standalone.classList.add('xy-native-bleed');
  document.querySelector('meta[name="theme-color"]')?.remove();
  const align=()=>requestAnimationFrame(()=>window.scrollTo(0,standalone.offsetTop));
  if(document.readyState==='complete')align();else window.addEventListener('load',align,{once:true});
  window.addEventListener('pageshow',e=>{if(e.persisted)align()});
}

function mount(rail){
  const cards=[...rail.children],count=cards.length;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const poses=[[0,0,0,1],[-24,0,-9,.96],[25,1,8,.94],[-9,-17,3,.94]];
  const tilts=[-5,3,-4,4,-3],offsets=[-5,10,-9,8,-3];
  let index=0,press=null,touch=null,suppressClick=false,flight;
  const inPortal=!!rail.closest('.portal-stack');
  const css=(el,vars)=>Object.entries(vars).forEach(([k,v])=>el.style.setProperty(`--${k}`,v));
  cards.forEach((c,i)=>css(c,{order:i,tilt:`${tilts[i%5]}deg`,dy:`${offsets[i%5]}px`}));

  function layout(){
    const width=cards.reduce((sum,c)=>sum+c.offsetWidth,0)+(count-1)*parseFloat(getComputedStyle(rail).columnGap);
    rail.classList.toggle('xy-fits',!phone.matches&&count<=3&&width+100<=rail.clientWidth);
  }
  function draw(){
    for(const [i,c] of cards.entries()){
      const p=(i-index+count)%count;
      const [x,y,angle,scale]=poses[Math.min(p,3)];
      css(c,{x:`${x}px`,y:`${y}px`,angle:`${angle}deg`,scale,layer:10-p,shown:p<4?1:0});
      c.classList.toggle('xy-front',p===0);
      if(phone.matches&&p!==0){c.tabIndex=-1;c.setAttribute('aria-hidden','true')}
      else{c.removeAttribute('tabindex');c.removeAttribute('aria-hidden')}
    }
    rail.dataset.active=String(index+1);
  }
  function shift(dir,dx=0){
    if(count<2)return;
    const old=cards[index],focused=document.activeElement===old;
    flight?.cancel();index=(index+dir+count)%count;draw();
    if(focused)cards[index].focus({preventScroll:true});
    if(reduce.matches||!old.animate)return;
    const p=(cards.indexOf(old)-index+count)%count,[x,y,a,s]=poses[Math.min(p,3)];
    flight=old.animate([
      {transform:`translate(-50%,-50%) translateX(${dx}px) rotate(${dx/18}deg)`,zIndex:20,opacity:1},
      {transform:`translate(-50%,-50%) translateX(${-dir*155}px) rotate(${-dir*19}deg)`,zIndex:20,opacity:.35,offset:.50},
      {transform:`translate(-50%,-50%) translate(${x}px,${y}px) rotate(${a}deg) scale(${s})`,zIndex:10-p,opacity:p<4?1:0}
    ],{duration:380,easing:'cubic-bezier(.22,.68,.28,1)'});
  }
  function pressStart(e){
    if(!e.isPrimary||e.button!==0||(inPortal&&phone.matches&&e.pointerType==='touch'))return;
    suppressClick=false;
    if(phone.matches?count<2:(e.pointerType==='touch'||rail.scrollWidth<=rail.clientWidth))return;
    flight?.cancel();press={id:e.pointerId,x:e.clientX,y:e.clientY,left:rail.scrollLeft,dx:0,drag:false};
  }
  function move(e){
    if(!press||e.pointerId!==press.id)return;
    const x=e.clientX-press.x,y=e.clientY-press.y;
    if(!press.drag){
      if(Math.abs(y)>10&&Math.abs(y)>Math.abs(x)){press=null;return}
      if(Math.abs(x)<9)return;
      press.drag=true;rail.setPointerCapture(e.pointerId);rail.classList.add('xy-dragging');
    }
    press.dx=Math.max(-165,Math.min(165,x));
    if(!phone.matches)rail.scrollLeft=press.left-x;
    else if(!reduce.matches)css(rail,{flick:`${press.dx}px`,'flick-angle':`${press.dx/18}deg`});
  }
  function end(e){
    if(e.type==='lostpointercapture'&&e.target!==rail)return;
    if(!press||e.pointerId!==press.id)return;
    const {dx,drag}=press;press=null;
    clearDrag();
    suppressClick=drag;
    if(phone.matches&&drag&&e.type==='pointerup'&&Math.abs(dx)>=42)shift(dx<0?1:-1,reduce.matches?0:dx);
  }
  function clearDrag(){
    rail.classList.remove('xy-dragging');rail.style.removeProperty('--flick');rail.style.removeProperty('--flick-angle');
  }
  // Lock horizontal intent before native vertical snap scrolling takes over.
  // A vertical gesture is left to the browser, including swipes on the card.
  if(inPortal){
    rail.addEventListener('touchstart',e=>{
      if(!phone.matches||count<2)return;
      if(e.touches.length!==1){if(touch){suppressClick=true;touch=null;clearDrag()}return}
      const p=e.touches[0];suppressClick=false;
      touch={id:p.identifier,x:p.clientX,y:p.clientY,dx:0,axis:null};
    },{passive:true});
    rail.addEventListener('touchmove',e=>{
      if(!touch||e.touches.length!==1)return;
      const p=e.touches[0];if(p.identifier!==touch.id)return;
      const x=p.clientX-touch.x,y=p.clientY-touch.y,ax=Math.abs(x),ay=Math.abs(y);
      if(!touch.axis){
        if(Math.max(ax,ay)<6)return;
        touch.axis=ax>=ay*.9&&e.cancelable?'x':'y';
        if(touch.axis==='x'){flight?.cancel();rail.classList.add('xy-dragging')}
      }
      if(touch.axis!=='x')return;
      if(!e.cancelable){touch.axis='y';clearDrag();return}
      e.preventDefault();
      touch.dx=Math.max(-165,Math.min(165,x));
      if(!reduce.matches)css(rail,{flick:`${touch.dx}px`,'flick-angle':`${touch.dx/18}deg`});
    },{passive:false});
    function finishTouch(e){
      if(!touch||![...e.changedTouches].some(p=>p.identifier===touch.id))return;
      const {axis,dx}=touch;touch=null;
      if(axis)suppressClick=true;
      if(axis!=='x')return;
      clearDrag();
      if(e.type==='touchend'&&Math.abs(dx)>=42)shift(dx<0?1:-1,reduce.matches?0:dx);
    }
    for(const event of ['touchend','touchcancel'])rail.addEventListener(event,finishTouch,{passive:true});
  }
  rail.addEventListener('pointerdown',pressStart);rail.addEventListener('pointermove',move);
  for(const event of ['pointerup','pointercancel','lostpointercapture'])rail.addEventListener(event,end);
  rail.addEventListener('dragstart',e=>e.preventDefault());
  rail.addEventListener('click',e=>{if(suppressClick&&e.detail){e.preventDefault();e.stopImmediatePropagation()}},true);
  rail.addEventListener('keydown',e=>{
    if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
    if(count<2)return;
    e.preventDefault();const dir=e.key==='ArrowRight'?1:-1;
    if(phone.matches)shift(dir);
    else if(!rail.classList.contains('xy-fits')){
      const origin=cards[0].offsetLeft,left=rail.scrollLeft;
      const positions=cards.map(card=>card.offsetLeft-origin);
      const next=dir>0?positions.find(x=>x>left+2):positions.findLast(x=>x<left-2);
      rail.scrollTo({left:next??(dir>0?rail.scrollWidth:0),behavior:reduce.matches?'auto':'smooth'});
    }
  });
  phone.addEventListener('change',()=>{flight?.cancel();rail.scrollLeft=0;layout();draw()});
  new ResizeObserver(layout).observe(rail);layout();draw();loadPosters(cards,layout);
}

async function loadPosters(cards,layout){
  for(const card of cards){
    card.classList.replace('xy-pending','xy-loading');
    const img=new Image();img.alt='';img.draggable=false;img.decoding='async';
    let timer;
    try{
      await Promise.race([
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('poster timeout')),6500)}),
        (async()=>{img.src=card.dataset.poster;await img.decode()})()
      ]);
      card.style.setProperty('--poster-ratio',img.naturalWidth/img.naturalHeight);
      card.append(img);requestAnimationFrame(()=>{card.classList.replace('xy-loading','xy-ready');layout()});
    }catch{img.removeAttribute('src');card.classList.replace('xy-loading','xy-unavailable')}
    finally{clearTimeout(timer)}
  }
}

(() => {
 if(!document.querySelector('.xy-card')||typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return;
 const d=document.createElement('dialog');d.className='xy-lightbox';d.setAttribute('aria-labelledby','xy-lightbox-title');d.innerHTML=`<div class="xy-lightbox-shell"><div class="xy-lightbox-top"><span>闲鱼小铺 · 商品预览</span><button class="xy-lightbox-close" type="button" aria-label="关闭预览">×</button></div><img class="xy-lightbox-poster" alt=""><p class="xy-lightbox-poster-note" hidden>海报暂时无法加载</p><div class="xy-lightbox-bottom"><span class="xy-lightbox-title" id="xy-lightbox-title"></span><a class="xy-lightbox-link" target="_blank" rel="noopener noreferrer">去闲鱼查看 <span aria-hidden="true">↗</span></a></div></div>`;document.body.append(d);
 const close=d.querySelector('button'),poster=d.querySelector('img'),title=d.querySelector('#xy-lightbox-title'),link=d.querySelector('a');let source,motion,request=0;
 const note=d.querySelector('.xy-lightbox-poster-note');
 close.onclick=()=>d.close();d.addEventListener('click',e=>{if(e.target===d)d.close()});d.addEventListener('close',()=>{motion?.cancel();source?.focus({preventScroll:true})});
 document.addEventListener('click',async e=>{
   const c=e.target.closest('.xy-card');if(!c||phone.matches||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||d.open)return;
   e.preventDefault();const id=++request;let ready=false,timer;
   poster.src=c.dataset.poster;
   try{
     await Promise.race([poster.decode(),new Promise((_,reject)=>{timer=setTimeout(reject,6500)})]);
     ready=poster.naturalWidth>0;
   }catch{}finally{clearTimeout(timer)}
   if(id!==request||phone.matches||!c.isConnected)return;
   if(!ready)poster.removeAttribute('src');
   source=c;const name=c.getAttribute('aria-label').replace(/^在闲鱼查看/,'');
   title.textContent=name;poster.alt=name+'商品海报';poster.hidden=!ready;note.hidden=ready;link.href=c.href;
   d.showModal();close.focus({preventScroll:true});
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)motion=d.querySelector('.xy-lightbox-shell').animate([{opacity:.3},{opacity:1}],{duration:180,easing:'cubic-bezier(.2,.75,.25,1)'});
 });
})();