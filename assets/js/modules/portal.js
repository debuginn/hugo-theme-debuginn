const split=document.querySelector('.split'),exp=document.querySelector('.expander'),reduce=matchMedia('(prefers-reduced-motion: reduce)');let pending=false,timer,revealing;
const stack=document.querySelector('.portal-stack');
const next=document.querySelector('.portal-next');
const screens=[...stack.children], rail=[...document.querySelectorAll('.portal-home,[data-rail]')];
const screenFor=hash=>screens.find(section=>`#${section.id}`===hash);
const offset=section=>section.getBoundingClientRect().top-stack.getBoundingClientRect().top+stack.scrollTop;
function setActive(section){
  for(const link of rail){const active=link.hash===`#${section.id}`;link.classList.toggle('is-active',active);if(active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')}
  const following=screens[screens.indexOf(section)+1];next.hidden=!following;
  next.classList.toggle('portal-next--light',section.id==='xianyu');
  if(following){next.href=`#${following.id}`;next.setAttribute('aria-label',`下一页：${following.getAttribute('aria-label')}`)}
}
function current(){return screens.reduce((best,section)=>Math.abs(offset(section)-stack.scrollTop)<Math.abs(offset(best)-stack.scrollTop)?section:best,screens[0])}
let restoreSnap=0, scrollTimer=0;
const sectionHash=section=>section===split?'':`#${section.id}`;
function goTo(section,{record=false,focus=false}={}){
  if(!section)return;
  clearTimeout(scrollTimer);
  const hash=sectionHash(section);
  if(record&&location.hash!==hash)history.pushState(null,'',hash||location.pathname+location.search);
  // WebKit can retain the previous snap target across fragment and history jumps.
  cancelAnimationFrame(restoreSnap);
  stack.style.scrollSnapType='none';
  stack.scrollTop=offset(section);
  setActive(section);
  restoreSnap=requestAnimationFrame(()=>{
    stack.scrollTop=offset(section);
    restoreSnap=requestAnimationFrame(()=>{stack.style.removeProperty('scroll-snap-type')});
  });
  if(focus&&section!==split)section.focus({preventScroll:true});
}
let scrollFrame=0;
stack.addEventListener('scroll',()=>{
  if(!scrollFrame)scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;if(!pending)setActive(current())});
  clearTimeout(scrollTimer);
  scrollTimer=setTimeout(()=>{
    if(pending)return;
    const section=current(),hash=sectionHash(section);
    if(Math.abs(offset(section)-stack.scrollTop)>2)return;
    if((location.hash&&location.hash!== '#home'&&!screenFor(location.hash))||location.hash===hash)return;
    history.replaceState(history.state,'',hash||location.pathname+location.search);
  },180);
},{passive:true});
function followHash(){goTo(screenFor(location.hash)||split)}
addEventListener('hashchange',followHash);addEventListener('popstate',followHash);
function ordinary(e){return !e.defaultPrevented&&!e.button&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey}
for(const a of document.querySelectorAll('.pane,.portal-home,[data-rail],.portal-next'))a.addEventListener('click',e=>{
  const section=screenFor(a.hash);if(!ordinary(e)||!section)return;
  e.preventDefault();if(pending)return;
  if(section===split||reduce.matches||current()!==split){goTo(section,{record:true,focus:e.detail===0});return}
  startReveal(ps.find(pane=>pane.hash===a.hash),e.detail===0);
});
function resetReveal(){
  clearTimeout(timer);pending=false;split.classList.remove('scanning');exp.hidden=true;
  if(revealing){revealing.classList.remove('portal-revealing');for(const key of ['--reveal','--reveal-offset','--reveal-opacity'])revealing.style.removeProperty(key);revealing=null}
}
function startReveal(a,focus=false){
  const section=screenFor(a.hash);if(pending||!section||current()!==split)return;
  if(reduce.matches){goTo(section,{record:true,focus});return}
  pending=true;split.classList.add('scanning');
  const lift=stack.getBoundingClientRect().top-section.getBoundingClientRect().top;
  revealing=section;section.style.setProperty('--reveal-offset',`${lift}px`);
  section.classList.add('portal-revealing');exp.hidden=false;
  const go=()=>{resetReveal();goTo(section,{record:true,focus})};
  const i=ps.indexOf(a);
  paint(i,0);
  const start=performance.now();function tick(now){if(!revealing)return;const t=Math.min(1,(now-start)/660);paint(i,t);if(t<1)requestAnimationFrame(tick);else timer=setTimeout(go,20)}requestAnimationFrame(tick);
}
addEventListener('pageshow',e=>{if(e.persisted){resetReveal();followHash()}});
requestAnimationFrame(followHash);
const main=split,ps=[...main.querySelectorAll(".pane")],cuts=[...main.querySelectorAll(".cuts line")];let points=[],geo;function clip(poly,f,t,above=false){let out=[];for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],a=f(p)-t,b=f(q)-t,inside=above?a>=0:a<=0,next=above?b>=0:b<=0;if(inside)out.push(p);if(inside!==next){const s=a/(a-b);out.push([p[0]+(q[0]-p[0])*s,p[1]+(q[1]-p[1])*s])}}return out}
function measure(p){let sum=0,x=0,y=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],k=a[0]*b[1]-b[0]*a[1];sum+=k;x+=(a[0]+b[0])*k;y+=(a[1]+b[1])*k}return [Math.abs(sum)/2,x/(3*sum),y/(3*sum)]}
function draw(){const w=main.clientWidth,h=main.clientHeight,tall=w<h,rect=[[0,0],[w,0],[w,h],[0,h]],slope=Math.min(1,h/(8*w)),f=([x,y])=>tall?y-x*slope:x-y;
function limit(fraction){let l=tall?-w*slope:-h,r=tall?h:w;for(let i=0;i<40;i++){const m=(l+r)/2;if(measure(clip(rect,f,m))[0]<w*h*fraction)l=m;else r=m}return(l+r)/2}
const a=limit(tall?1/3:.28),b=limit(tall?2/3:.72),polys=[clip(rect,f,a),clip(clip(rect,f,a,true),f,b),clip(rect,f,b,true)];geo={rect,f,a,b,min:tall?-w*slope:-h,max:tall?h:w};main.dataset.areas=polys.map(p=>(measure(p)[0]/(w*h)).toFixed(6)).join(',');
points=polys.map((poly,i)=>{
  const [,cx,cy]=measure(poly),el=ps[i],xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
  const compact=Number(tall?el.dataset.previewMobileScale:el.dataset.previewScale);
  const scale=compact>0?compact*Math.min(1,w/(tall?390:1440)):Math.max((r-l)/1440,(b-t)/840,tall?.48:.72);
  const fx=Number(el.dataset.focusX),fy=Number(tall?el.dataset.focusMobileY:el.dataset.focusY);
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const x=compact>0?cx-fx*scale:clamp(cx-fx*scale,r-1440*scale,l),y=compact>0?cy-fy*scale:clamp(cy-fy*scale,b-840*scale,t);
  const vars={shape:`polygon(${poly.map(([x,y])=>`${x}px ${y}px`).join(',')})`,iw:`${1440*scale+1}px`,ix:`${x}px`,iy:`${y}px`};
  Object.entries(vars).forEach(([k,v])=>el.style.setProperty('--'+k,v));
  return [cx,cy];
});
[a,b].forEach((t,i)=>{const ds=clip(rect,f,t).filter(p=>Math.abs(f(p)-t)<.001);if(ds.length>=2){for(const [j,k] of [[0,'x1'],[1,'y1'],[2,'x2'],[3,'y2']])cuts[i].setAttribute(k,ds[Math.floor(j/2)][j%2])}});}
function paint(i,t){const {rect,f,a,b,min,max}=geo;const ease=t*t*(3-2*t), mix=(x,y)=>x+(y-x)*ease, lo=i===0?min:mix(i===1?a:b,min),hi=i===2?max:mix(i===0?a:b,max);const p=clip(clip(rect,f,lo,true),f,hi);revealing.style.setProperty('--reveal',`polygon(${p.map(([x,y])=>`${x}px ${y}px`).join(',')})`);revealing.style.setProperty('--reveal-opacity',String(Math.min(1,t/.16)));exp.dataset.low=lo;exp.dataset.high=hi;exp.dataset.progress=t;[lo,hi].forEach((k,j)=>{const el=exp.querySelectorAll('.edge-glow line')[j],ds=clip(rect,f,k).filter(p=>Math.abs(f(p)-k)<.001);el.style.opacity=ds.length<2||t>=1||i===0&&j===0||i===2&&j===1?0:Math.min(1,t*9)*Math.min(1,(1-t)*7);if(ds.length>=2){['x1','y1','x2','y2'].forEach((k,n)=>el.setAttribute(k,ds[Math.floor(n/2)][n%2]))}})}new ResizeObserver(draw).observe(main);draw();
