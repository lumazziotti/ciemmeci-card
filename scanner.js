// Ciemmeci Card — Scanner 2.0. Foto originali conservate intatte.
// Tutti i suggerimenti richiedono conferma manuale.
const grades = ['NM','EX','GD','LP','PL','PO'];
const gradeNames = {NM:'Near Mint', EX:'Excellent', GD:'Good', LP:'Light Played', PL:'Played', PO:'Poor'};
const defectNames = {whitening:'Whitening',corner_wear:'Usura angolo',edge_wear:'Usura bordo',scratch:'Graffio',crease:'Possibile piega/grinza',dent:'Possibile pressione/ammaccatura',clouding:'Opacizzazione',stain:'Macchia',water_damage:'Possibile danno da acqua',ink:'Possibile ritocco',other:'Segno'};
function node(tag, content, className) {
  const el=document.createElement(tag);if(content!=null)el.textContent=String(content);
  if(className)el.className=className;return el;
}
function scannerStyles() {
  if (document.getElementById('cmc-scan-v2-styles')) return;
  const css=document.createElement('style');css.id='cmc-scan-v2-styles';
  css.textContent=`
  #cmcGradeResult .cmc-scan-group {padding:10px 12px;border:1px solid rgba(181,199,227,.22);border-radius:11px;margin:9px 0;background:rgba(255,255,255,.025)}
  #cmcGradeResult .cmc-scan-group h5 {margin:0 0 7px;font-size:.95rem;color:#edd09c}
  #cmcGradeResult .cmc-scan-group p {margin:5px 0;line-height:1.55}
  #cmcGradeResult .cmc-scan-list {padding-left:22px;margin:5px 0}
  #cmcGradeResult .cmc-scan-list li {margin:4px 0;line-height:1.5}
  #cmcGradeResult .cmc-scan-pill {display:inline-block;border:1px solid rgba(230,197,126,.38);border-radius:99px;padding:3px 9px;margin:0 5px 6px 0;color:#e8c987;font-weight:600;font-size:.88rem}
  #cmcGradeResult .cmc-scan-actions {display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
  #cmcGradeResult .cmc-scan-actions button {max-width:100%;white-space:normal}
  #cmcGradeResult .cmc-scan-footnote {font-size:.85rem;opacity:.88}
  `;
  document.head.append(css);
}
async function previewForAnalysis(file) {
  if (!file || !['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Servono foto JPG, PNG o WEBP.');
  if (file.size>5*1024*1024) throw new Error('Ogni fotografia deve pesare meno di 5 MB.');
  const bitmap=await createImageBitmap(file);
  try {
    if (Math.min(bitmap.width,bitmap.height)<550) throw new Error('Foto troppo piccola: almeno 550 px sul lato minore.');
    const scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const ctx=canvas.getContext('2d',{alpha:false});
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',.92);
  } finally {bitmap.close();}
}
function addList(host, values, heading) {
  if (!Array.isArray(values)||!values.length) return;
  const box=node('section',null,'cmc-scan-group');box.append(node('h5',heading));
  const ul=node('ul',null,'cmc-scan-list');values.slice(0,9).forEach(item=>ul.append(node('li',item)));box.append(ul);host.append(box);
}
function readDefect(d) {
  const side=d.side==='retro'?'Retro':'Fronte';
  return `${side} · ${defectNames[d.kind]||'Segno'} · ${d.location||'zona non specificata'}: ${d.detail||'verifica dal vivo'}`;
}
export function initConditionScanner({db,$}) {
  const editor=$('editor');if (!editor) return;
  scannerStyles();
  let requestNo=0, lastSignature='', aborter=null;
  const controls=()=>({
    status:editor.querySelector('#cmcGradeStatus'),
    result:editor.querySelector('#cmcGradeResult'),
    retry:editor.querySelector('#cmcGradeScan'),
    select:editor.elements.namedItem('cardmarket_condition')
  });
  function status(message){const el=controls().status;if(el)el.textContent=message;}
  function render(data) {
    const {result, select}=controls();if(!result)return;
    result.replaceChildren();
    const grade=grades.includes(data?.grade)?data.grade:null;
    const preliminary=grades.includes(data?.preliminary_grade)?data.preliminary_grade:null;
    const headline=grade?`Condizione suggerita: ${grade} — ${gradeNames[grade]}`:
      preliminary?`Grado provvisorio: ${preliminary} — NON applicabile senza verifica`:'Condizione non determinabile con affidabilità dalle foto';
    const summary=node('section',null,'cmc-scan-group');summary.append(node('h5',headline));
    const confidence=data?.confidence==='medium'?'media':'limitata';
    summary.append(node('p',`Affidabilità fotografica: ${confidence}. Non è un grading professionale.`));
    if(data?.side_grades){
      summary.append(node('span',`Fronte: ${data.side_grades.front||'incerto'}`,'cmc-scan-pill'));
      summary.append(node('span',`Retro: ${data.side_grades.back||'incerto'}`,'cmc-scan-pill'));
    }
    if(data?.photo_quality){const x=data.photo_quality;summary.append(node('p',`Qualità immagini — Fronte: ${x.front||'non nota'}; Retro: ${x.back||'non nota'}.`,'cmc-scan-footnote'));}
    result.append(summary);
    if(Array.isArray(data?.defects)){
      addList(result,data.defects.filter(d=>d.confirmed).map(readDefect),'Difetti visibili riportati dall’AI (controlla di persona)');
      addList(result,data.defects.filter(d=>!d.confirmed).map(readDefect),'Segni sospetti — NON confermati');
    } else addList(result,data.observations,'Segni segnalati dall’AI');
    addList(result,data.uncertainties,'Limiti e verifiche consigliate');
    if(data?.recognized && typeof data.recognized==='object') {
      const labels={name:'Nome',card_number:'Codice',set_name:'Set',language:'Lingua'};
      const values=Object.entries(labels).filter(([k])=>typeof data.recognized[k]==='string'&&data.recognized[k].trim());
      const box=node('section',null,'cmc-scan-group');box.append(node('h5','Identificazione: proposta da controllare'));
      if(values.length){
        addList(box,values.map(([k,label])=>`${label}: ${data.recognized[k]}`),'Dati letti');
        const actions=node('div',null,'cmc-scan-actions');const button=node('button','Applica i dati identificati (da verificare)');button.type='button';
        button.addEventListener('click',()=>{
          const toSet=values.map(([k])=>[k,editor.elements.namedItem(k),String(data.recognized[k]).slice(0,140)])
            .filter(([k,el,v])=>el && (el.tagName!=='SELECT'||[...el.options].some(o=>o.value===v)));
          const differences=toSet.filter(([k,el,v])=>el.value.trim() && el.value.trim()!==v);
          if(differences.length && !window.confirm('Alcuni campi sono già compilati. Vuoi sostituirli con i valori suggeriti dall’AI?'))return;
          for(const [k,el,v] of toSet){el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));}
          status('Dati inseriti nel modulo: verifica sempre il nome e soprattutto il codice in basso sulla carta.');
        });
        actions.append(button);box.append(actions);
      } else box.append(node('p','Identificazione incerta: nessun dato verrà inserito.'));
      if(Array.isArray(data.recognized_notes))data.recognized_notes.forEach(x=>box.append(node('p',x,'cmc-scan-footnote')));
      result.append(box);
    }
    if(grade && select){
      const actions=node('div',null,'cmc-scan-actions');const apply=node('button',`Applica ${grade} al campo Cardmarket`,'cmc-grade-apply');apply.type='button';
      apply.addEventListener('click',()=>{
        select.value=grade;select.dispatchEvent(new Event('change',{bubbles:true}));
        status('Grado inserito nel modulo, NON salvato. Controlla segni, graffi e pieghe dal vivo prima di salvare.');
      });
      actions.append(apply);result.append(actions);
    }
    result.append(node('p','Per maggiore precisione usa luce diffusa, niente sleeve, carta perfettamente a fuoco e foto aggiuntive inclinate per controllare i graffi.','cmc-scan-footnote'));
  }
  async function scan(force=false){
    const frontFile=editor.elements.namedItem('photo0')?.files?.[0];
    const backFile=editor.elements.namedItem('photo1')?.files?.[0];
    if(!frontFile||!backFile){status('Seleziona entrambe le immagini fronte e retro.');return;}
    const signature=[frontFile.name,frontFile.size,frontFile.lastModified,backFile.name,backFile.size,backFile.lastModified].join('|');
    if(!force&&signature===lastSignature)return;
    lastSignature=signature;
    const rid=++requestNo;
    aborter?.abort();aborter=new AbortController();const currentAbort=aborter;
    const {result,retry}=controls();if(result)result.replaceChildren();if(retry)retry.disabled=true;
    status('Controllo fronte e retro in corso. L’AI non modificherà la condizione automaticamente…');
    try{
      const [front,back,session]=await Promise.all([
        previewForAnalysis(frontFile),previewForAnalysis(backFile),db.auth.getSession()
      ]);
      if(rid!==requestNo)return;
      const token=session.data?.session?.access_token;
      if(!token)throw new Error('Sessione scaduta: accedi nuovamente all’amministrazione.');
      const resp=await fetch('/api/grade-card',{
        method:'POST',signal:currentAbort.signal,
        headers:{'content-type':'application/json','authorization':`Bearer ${token}`},
        body:JSON.stringify({front,back})
      });
      const data=await resp.json().catch(()=>({}));if(!resp.ok)throw new Error(data.error||`Servizio momentaneamente non disponibile (${resp.status})`);
      if(rid!==requestNo)return;
      render(data);
      status('Analisi completata. Nessun campo o dato è stato modificato automaticamente.');
    }catch(error){
      if(rid!==requestNo||error.name==='AbortError')return;
      status('Scanner: '+(error.message||'errore sconosciuto')+' — Puoi sempre scegliere manualmente la condizione e salvare.');
    }finally{if(rid===requestNo){const el=controls().retry;if(el)el.disabled=false;}}
  }
  editor.addEventListener('change',event=>{
    if(!['photo0','photo1'].includes(event.target.name))return;
    requestNo++;aborter?.abort();lastSignature='';
    const {result}=controls();if(result)result.replaceChildren();
    if(editor.elements.namedItem('photo0')?.files?.[0]&&editor.elements.namedItem('photo1')?.files?.[0])void scan();
    else status('Carica fronte e retro per avviare l’analisi.');
  });
  editor.addEventListener('click',event=>{if(event.target.id==='cmcGradeScan')void scan(true);});
}
