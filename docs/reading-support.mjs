import {installFloatingCollapse} from './reading-collapse.mjs';
const han=c=>/\p{Script=Han}/u.test(c);
export function alignReadingZhuyin(text,data){
 const paragraphs=text.split('\n\n');if(paragraphs.length!==data.zhuyin.paragraphs.length)throw Error('原文與注音段數不符');
 const aligned=[];
 paragraphs.forEach((paragraph,index)=>{
  const supplied=[];
  for(const run of data.zhuyin.paragraphs[index].runs){const characters=[...run.text].filter(han),syllables=run.reading.replace(/[，。、；？！,;!?]/gu,' ').trim().split(/\s+/u);if(characters.length!==syllables.length)throw Error(`第${index+1}段注音字數不符`);for(let i=0;i<characters.length;i++){if(!/^[\u3105-\u3129ˊˇˋ˙]+$/u.test(syllables[i]))throw Error('注音格式不符');supplied.push({text:characters[i],reading:syllables[i]});}}
  const actual=[...paragraph].filter(han);if(actual.join('')!==supplied.map(s=>s.text).join(''))throw Error(`第${index+1}段原文與注音用字不一致`);
  let cursor=0;for(const character of paragraph)aligned.push(han(character)?supplied[cursor++]:{text:character,reading:null});
  if(index<paragraphs.length-1)aligned.push({text:'\n',reading:null},{text:'\n',reading:null});
 });return aligned;
}
const readingFiles={'er-shi-ji-qu':'reading-er-shi-ji-qu.json','lou-shi-ming':'reading-lou-shi-ming.json'};
let renderVersion=0;
let disposeFloatingCollapse=null;
const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
export function splitZhuyinDisplay(reading){
 const tones=[...reading.matchAll(/[ˊˇˋ˙]/gu)].map(m=>m[0]),symbols=[...reading.replace(/[ˊˇˋ˙]/gu,'')];
 if(tones.length>1||!symbols.length||symbols.length>3||symbols.some(s=>!/[\u3105-\u3129]/u.test(s)))throw Error('單字注音顯示格式不符');
 return {symbols,tone:tones[0]??'',neutral:tones[0]==='˙'};
}
export function createZhuyinAnnotation(reading){
 const parts=splitZhuyinDisplay(reading),rt=node('rt'),stack=node('span');rt.dataset.reading=reading;rt.setAttribute('aria-label',reading);stack.className='zhuyin-stack'+(parts.neutral?' neutral-stack':'');if(parts.neutral)rt.className='has-neutral-tone';
 const tone=parts.tone?node('span',parts.tone):null;if(tone)tone.className='zhuyin-tone'+(parts.neutral?' neutral-tone':'');
 if(parts.neutral)stack.append(tone);for(const symbol of parts.symbols){const glyph=node('span',symbol);glyph.className='zhuyin-symbol';stack.append(glyph);}if(tone&&!parts.neutral)stack.append(tone);rt.append(stack);return rt;
}
export function locateReadingNotes(text,notes,scope='body'){
 const anchors=[];
 notes.forEach((note,noteIndex)=>{if((note.scope??'body')!==scope)return;
  if(note.anchor&&note.focus){
   for(const target of note.targets??[note]){
    const parts=text.split('\n\n'),part=target.paragraph?parts[target.paragraph-1]:text;if(part===undefined)continue;
    const prefix=target.paragraph?parts.slice(0,target.paragraph-1).reduce((n,p)=>n+p.length+2,0):0;
    const at=part.indexOf(target.anchor),inside=target.anchor.indexOf(target.focus);if(at<0||inside<0)continue;
    const end=prefix+at+inside+target.focus.length,offset=[...text.slice(0,end)].length-1;
    anchors.push({offset,character:[...target.focus].at(-1),noteIndex});
   }
   return;
  }const scoped=note.text.match(/^「([^」]+)」的「([^」]+)」/u),character=scoped?.[2]??note.character??note.text.match(/^「([\p{Script=Han}])」/u)?.[1];if(!character||[...character].length!==1)return;
  if(scoped){const phrase=scoped[1],within=phrase.lastIndexOf(character);if(within<0)return;let start=0,index;while((index=text.indexOf(phrase,start))!==-1){anchors.push({offset:[...text.slice(0,index+within)].length,character,noteIndex});start=index+phrase.length;}}
  else [...text].forEach((c,offset)=>{if(c===character)anchors.push({offset,character,noteIndex});});
 });return anchors.sort((a,b)=>a.offset-b.offset||a.noteIndex-b.noteIndex);
}
function focusReadingTarget(target) {
 target.focus({preventScroll:true});
 target.scrollIntoView({block:'center'});
}
function noteHint(character, noteIndex, offset, returnLinks) {
 const sup=node('sup'), link=node('a','＊');
 sup.className='reading-note-hint';
 link.className='reading-note-marker';
 link.id='reading-marker-'+offset+'-'+noteIndex;
 link.href='#reading-note-'+noteIndex;
 link.setAttribute('aria-label','查看「'+character+'」的讀音備註');
 link.onclick=event=>{
  event.preventDefault();
  document.getElementById('reading-pronunciation-notes').open=true;
  const back=returnLinks[noteIndex];
  back.href='#'+link.id;
  back.hidden=false;
  focusReadingTarget(document.getElementById('reading-note-'+noteIndex));
 };
 sup.append(link);
 return sup;
}
export async function renderReadingSupport(work){
 disposeFloatingCollapse?.();disposeFloatingCollapse=null;
 const version=++renderVersion,full=document.getElementById('full-text');let controls=document.getElementById('reading-support-controls'),content=document.getElementById('reading-support');
 if(!controls){controls=node('div');controls.id='reading-support-controls';controls.className='reading-support-controls';full.before(controls);content=node('section');content.id='reading-support';full.after(content);}
 controls.replaceChildren();content.replaceChildren();controls.hidden=true;content.hidden=true;full.classList.remove('with-zhuyin','reading-poem-lines');
 const file=readingFiles[work.id]??(work.readingSupport===true?'reading-'+work.id+'.json':null);if(!file)return;
 controls.hidden=false;const label=node('label'),toggle=node('input'),status=node('span','正在讀取閱讀輔助資料…');toggle.type='checkbox';toggle.id='show-reading-zhuyin';toggle.disabled=true;toggle.setAttribute('aria-controls','full-text');status.setAttribute('role','status');label.append(toggle,document.createTextNode('顯示注音'));controls.append(label,status);
 try{
  const response=await fetch(new URL('./data/'+file,import.meta.url));if(!response.ok)throw Error('閱讀資料無法載入');const data=await response.json();
  if(data.schoolTranslation?.textSource==='work.explanation'){
   if(!work.explanation)throw Error('教材白話來源缺漏');
   data.schoolTranslation.paragraphs=[work.explanation];
  }
  if(version!==renderVersion)return;if(data.workId!==work.id)throw Error('閱讀資料篇目不符');const aligned=data.zhuyin?alignReadingZhuyin(work.text,data):[...work.text].map(text=>({text,reading:null}));
  const readingNotes=(data.zhuyin?.notes??data.pronunciationNotes??[]).filter(note=>note?.enabled!==false&&typeof note?.text==='string'&&note.text.trim());
  label.hidden=!data.zhuyin;
  if(data.schoolTranslation){const legacy=document.getElementById('reading-explanation');if(legacy)legacy.hidden=true;}
  const anchors=new Map();for(const anchor of locateReadingNotes(work.text,readingNotes)){const notes=anchors.get(anchor.offset)??[];notes.push(anchor.noteIndex);anchors.set(anchor.offset,notes);}
  toggle.disabled=false;
  status.textContent='';
  status.hidden=true;
  function select(labelText, options) {
   const wrapper=node('label',labelText), field=node('select');
   for(const [value,text] of options){const option=node('option',text);option.value=value;field.append(option);}
   wrapper.append(field);controls.append(wrapper);return field;
  }
  const mode=select('閱讀方式',[['original','純原文閱讀'],['parallel','逐段對照']]);
  const hasParallel=Boolean(data.schoolTranslation);
  mode.parentElement.hidden=!hasParallel;
  const translation=select('對照版本',[['schoolTranslation','教材白話'],...(data.childExplanation?[['childExplanation','姐姐版淺白解說']]:[])]);
  const opened=new Set(), paragraphs=[[]], returnLinks=[];
  const stanzaEnds=new Set();
  let stanzaEnd=0;
  for(const size of data.lineGroups??[]){
   stanzaEnd+=size;
   stanzaEnds.add(stanzaEnd);
  }
  function paintHeading(element, scope){
   const heading = element.textContent;
   const headingAnchors = locateReadingNotes(heading, readingNotes, scope);
   if(!headingAnchors.length)return;
   element.replaceChildren();
   for(const [offset,character] of [...heading].entries()){
    const anchors=headingAnchors.filter(anchor=>anchor.offset===offset);
    if(!anchors.length){element.append(character);continue;}
    const unit=node('span',character);
    unit.className='reading-note-unit reading-base';
    for(const anchor of anchors)unit.append(noteHint(character,anchor.noteIndex,scope+'-'+offset,returnLinks));
    element.append(unit);
   }
  }

  let nameEnd=-1;
  const names=new Set(data.properNames??[]);
  const characters=aligned.map((character,index)=>{
   const name=[...names].find(value=>work.text.startsWith(value,index));
   if(name)nameEnd=index+name.length;
   return {...character,index,name,insideName:index<nameEnd};
  });
  for(const character of characters){
   if(character.text==='\n'){
    if(paragraphs.at(-1).length)paragraphs.push([]);
   }else paragraphs.at(-1).push(character);
  }
  function paintText(){
   const parallel=hasParallel&&mode.value==='parallel';
   const materialNotes=document.getElementById('reading-material-notes');
   if(materialNotes)materialNotes.hidden=parallel||!materialNotes.childElementCount;
   translation.parentElement.hidden=!parallel;
   full.classList.toggle('with-zhuyin',toggle.checked);
   full.classList.toggle('reading-poem-lines',work.layout==='poem-lines');
   full.replaceChildren();
   const layer=data[translation.value];
   let lines=0;
   for(const [index,characters] of paragraphs.entries()){
    const paragraph=node('p');let target=paragraph;
    for(const character of characters){
     if(character.name){target=node('span');target.className='reading-proper-name';target.setAttribute('aria-label',character.name);paragraph.append(target);}
     if(!character.insideName)target=paragraph;
     const noteIndexes=anchors.get(character.index);
     if(!(toggle.checked&&character.reading)&&!noteIndexes){target.append(document.createTextNode(character.text));continue;}
     const unit=node(toggle.checked?'ruby':'span'),base=node('span',character.text);
     base.className='reading-base';
     if(noteIndexes){unit.classList.add('reading-note-unit');for(const noteIndex of noteIndexes)base.append(noteHint(character.text,noteIndex,character.index,returnLinks));}
     unit.append(base);
     if(toggle.checked)unit.append(createZhuyinAnnotation(character.reading));
     target.append(unit);
    }
    if(index)full.append(document.createTextNode(work.layout==='poem-lines'&&(!parallel||!stanzaEnds.has(index))?'\n':'\n\n'));
    full.append(paragraph);
    if(!parallel)continue;
    const group=layer.lineGroups?layer.lineGroups.findIndex(size=>{lines+=size;return index+1===lines;}):index;
    lines=0;
    if(group<0)continue;
    const details=node('details'),summary=node('summary','第 '+(group+1)+' 段｜'+layer.label);
    details.open=opened.has(group);details.ontoggle=()=>{if(details.isConnected){if(details.open)opened.add(group);else opened.delete(group);}};
    details.append(summary,node('p',layer.paragraphs[group]));
    for(const supplement of layer.supplements??[])if(supplement.paragraph===group+1){const note=node('p',supplement.note);note.className='reading-source-note';details.append(note);}
    full.append(details);
   }
  }
  toggle.onchange=mode.onchange=translation.onchange=paintText;
  const notes=node('details'),summary=node('summary','讀音備註'),list=node('ul');
  notes.id='reading-pronunciation-notes';
  readingNotes.forEach((note,index)=>{
   const item=node('li','＊ '+note.text), back=node('a','↩ 返回原文');
   item.id='reading-note-'+index;
   item.tabIndex=-1;
   back.className='reading-note-return';
   back.hidden=true;
   back.onclick=event=>{
    event.preventDefault();
    const marker=document.getElementById(back.hash.slice(1));
    if(marker)focusReadingTarget(marker);
   };
   returnLinks.push(back);
   for(const source of note.sources??[]){const link=node('a',source.title);link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';item.append(document.createTextNode(' '),link);}
   item.append(document.createTextNode(' '),back);
   list.append(item);
  });
  const collapseSections=[];
  function appendCollapse(details, heading, label){
   if(!data.bottomCollapseControls)return;
   heading.id=details.id+'-title';
   const button=node('button','收合'+label);button.type='button';button.className='reading-collapse-bottom';button.setAttribute('aria-controls',details.id);
   const collapse=()=>{details.open=false;focusReadingTarget(heading);};button.onclick=collapse;
   details.classList.add('reading-collapse-section');collapseSections.push({details,heading,label,collapse,button});
   details.append(button);
  }
  notes.append(summary,list);
  if(readingNotes.length)appendCollapse(notes,summary,'讀音備註');
  if(readingNotes.length)content.append(notes);
  const supplement=data.supplement;
  if(supplement?.stories?.length){
   const extra=node('details'),heading=node('summary',supplement.title);extra.id='reading-supplement';extra.className='reading-explanation';extra.open=supplement.default_collapsed===false;extra.append(heading,node('p',supplement.label));
   for(const story of supplement.stories){
    const article=node('section');article.append(node('h3',story.person),node('p',story.quote),node('p',story.story),node('p','記憶線索：'+story.memory));
    if(story.keyword)article.append(node('p','關鍵詞：'+story.keyword));
    if(story.source_note)article.append(node('p',story.source_note));
    const sources=node('p');for(const source of story.sources??[]){const link=node('a',source.title);link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';sources.append(link,document.createTextNode(' '));}article.append(sources);extra.append(article);
   }
   if(supplement.mnemonic)extra.append(node('p','記憶口訣：'+supplement.mnemonic));
   if(supplement.keyword_sequence)extra.append(node('p','關鍵詞順序：'+supplement.keyword_sequence.join(' → ')));
   appendCollapse(extra,heading,supplement.title);
   content.append(extra);
  }
  content.hidden=!readingNotes.length&&!supplement?.stories?.length;
  paintHeading(document.getElementById('reading-title'), 'title');
  paintHeading(document.getElementById('reading-author'), 'author');
  paintText();
  if(collapseSections.length)disposeFloatingCollapse=installFloatingCollapse(document.getElementById('reading'),collapseSections);
 }catch(error){if(version!==renderVersion)return;status.hidden=false;status.textContent='閱讀輔助資料暫時無法顯示；原文與練習仍可使用。';toggle.disabled=true;}
}
