import {gradeWorks} from './library.mjs';
// Preserve the published curriculum order; collections keep their own navigation.
export function readingNavigationGroup(library, selection, work) {
 if(!library||work.children||work.linkedPractice)return null;
 const grades=selection==='all'?[...new Set(library.publishedCurricula.map(c=>c.grade))].sort((a,b)=>a-b):[Number(selection)];
 for(const grade of grades){
  const entries=gradeWorks(library,grade);
  if(!entries.some(w=>w.id===work.id))continue;
  const children=entries.filter(w=>!w.children&&!w.linkedPractice&&w.category===work.category);
  return children.length>1?{id:'grade-'+grade+'-'+work.category+'-reading',children}:null;
 }
 return null;
}
