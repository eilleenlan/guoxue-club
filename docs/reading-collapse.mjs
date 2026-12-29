// Resolve the currently read open section using the visible reading band.
export function selectCollapseTarget(sections, height, top=0){
 const middle=top+height/2;
 const visible=sections.filter(s=>s.open&&Math.min(s.bottom,top+height)-Math.max(s.top,top)>=72);
 return visible.sort((a,b)=>{
  const distance=s=>middle<s.top?s.top-middle:middle>s.bottom?middle-s.bottom:0;
  return distance(a)-distance(b)||b.top-a.top;
 })[0]??null;
}
export function installFloatingCollapse(root, sections){
 const button=document.createElement('button');button.type='button';button.id='reading-floating-collapse';button.className='reading-collapse-float';button.hidden=true;root.append(button);
 let active=null,frame=0,disposed=false,dismissedY=null;
 const show=visible=>{if(button.hidden===visible)button.hidden=!visible;};
 function update(){
  frame=0;if(disposed)return;
  if(root.hidden||!root.getClientRects().length){active=null;show(false);return;}
  if(dismissedY!==null){if(Math.abs(window.scrollY-dismissedY)<2){active=null;show(false);return;}dismissedY=null;}
  const viewport=window.visualViewport,height=viewport?.height??window.innerHeight,top=viewport?.offsetTop??0;
  const candidates=sections.map(section=>{const r=section.details.getBoundingClientRect();return {...section,open:section.details.open,top:r.top,bottom:r.bottom,right:r.right};});
  active=selectCollapseTarget(candidates,height,top);
  if(!active){show(false);return;}
  button.textContent='↑ 收合\n'+(active.label==='讀音備註'?'讀音備註':'人物典故');button.setAttribute('aria-label','收合'+active.label+'並返回標題');button.setAttribute('aria-controls',active.details.id);show(true);
  const size=button.getBoundingClientRect().height,lower=Math.min(top+height-12,active.bottom-12),upper=Math.max(top+12,active.top+12),y=Math.max(upper,lower-size);
  if(y+size>active.bottom-8||y+size>top+height){show(false);return;}
  button.style.top=y+'px';button.style.right=Math.max(8,window.innerWidth-active.right+8)+'px';
 }
 function schedule(){if(!disposed&&!frame)frame=requestAnimationFrame(update);}
 const dismiss=()=>{dismissedY=window.scrollY;active=null;show(false);schedule();};
 button.onclick=()=>{const section=active;if(!section)return;section.collapse();dismiss();};
 const onToggle=event=>{if(event.target.open)dismissedY=null;schedule();};
 const resume=event=>{if(sections.some(s=>s.details.open&&s.details.contains(event.target))){dismissedY=null;schedule();}};
 root.addEventListener('pointerdown',resume);
 window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);window.visualViewport?.addEventListener('scroll',schedule);
 for(const section of sections){section.details.addEventListener('toggle',onToggle);section.button.addEventListener('click',dismiss);}
 const resize=typeof ResizeObserver==='undefined'?null:new ResizeObserver(schedule);resize?.observe(root);for(const section of sections)resize?.observe(section.details);
 const observer=typeof MutationObserver==='undefined'?null:new MutationObserver(records=>{if(records.some(r=>r.target===root||sections.some(s=>s.details===r.target)))schedule();});observer?.observe(root,{attributes:true,subtree:true,attributeFilter:['hidden','open']});schedule();
 return ()=>{disposed=true;if(frame)cancelAnimationFrame(frame);window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('scroll',schedule);root.removeEventListener('pointerdown',resume);for(const section of sections){section.details.removeEventListener('toggle',onToggle);section.button.removeEventListener('click',dismiss);}resize?.disconnect();observer?.disconnect();button.remove();};
}
