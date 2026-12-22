// Scansione assistita: le foto originali non vengono alterate né sostituite.
// Un eventuale suggerimento è mostrato soltanto all'admin e richiede conferma esplicita.
const grades = ['NM', 'EX', 'GD', 'LP', 'PL', 'PO'];
const gradeNames = {NM: 'Near Mint', EX: 'Excellent', GD: 'Good', LP: 'Light Played', PL: 'Played', PO: 'Poor'};

async function previewForAnalysis(file) {
  if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Carica fronte e retro in JPG, PNG o WEBP.');
  }
  if (file.size > 5 * 1024 * 1024) throw new Error('Ogni fotografia deve essere inferiore a 5 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    if (Math.min(bitmap.width, bitmap.height) < 550) {
      throw new Error('Foto troppo piccola: usa una scansione nitida di almeno 550 px sul lato minore.');
    }
    const ratio = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * ratio);
    canvas.height = Math.round(bitmap.height * ratio);
    canvas.getContext('2d', {alpha: false}).drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.90);
  } finally { bitmap.close(); }
}

export function initConditionScanner({db, $}) {
  const editor = $('editor');
  let requestNo = 0;
  let lastSignature = '';
  let aborter = null;

  function elements() {
    return {
      status: editor.querySelector('#cmcGradeStatus'),
      result: editor.querySelector('#cmcGradeResult'),
      retry: editor.querySelector('#cmcGradeScan'),
      select: editor.elements.namedItem('cardmarket_condition')
    };
  }

  function setStatus(s) { const el=elements().status; if(el) el.textContent=s; }
  function display(data) {
    const {result, select} = elements();
    if (!result) return;
    result.replaceChildren();
    const heading=document.createElement('strong');
    heading.textContent=data.grade && grades.includes(data.grade)
      ? `Condizione suggerita: ${data.grade} — ${gradeNames[data.grade]}`
      : 'Condizione non determinabile dalle foto';
    result.append(heading);
    const confidence=document.createElement('p');
    confidence.textContent=`Affidabilità stimata: ${data.confidence === 'medium' ? 'media' : 'bassa'}. Conferma sempre con controllo diretto.`;
    result.append(confidence);
    for (const [label, values] of [
      ['Difetti osservati', data.observations], ['Limiti della valutazione', data.uncertainties]
    ]) {
      if (!Array.isArray(values) || !values.length) continue;
      const p=document.createElement('p');p.textContent=label+': '+values.slice(0,6).map(String).join('; ');
      result.append(p);
    }
    // Identificazione facoltativa: testo suggerito, mai sovrascritto senza clic.
    if (data.recognized && typeof data.recognized === 'object') {
      const recognized = Object.entries({name:'Nome', set_name:'Set', card_number:'Codice', language:'Lingua'})
        .filter(([key]) => typeof data.recognized[key] === 'string' && data.recognized[key].trim());
      if(recognized.length){
        const p=document.createElement('p');
        p.textContent='Identificazione fotografica da verificare: '+recognized.map(([key,label])=>label+': '+data.recognized[key]).join(' · ');
        result.append(p);
        const apply=document.createElement('button');apply.type='button';
        apply.textContent='Applica i dati identificati (da verificare)';
        apply.onclick=()=>{
          for(const [key] of recognized){const control=editor.elements.namedItem(key);if(!control)continue;
            const value=String(data.recognized[key]).slice(0,140);
            if(control.tagName==='SELECT' && ![...control.options].some(o=>o.value===value))continue;
            control.value=value;control.dispatchEvent(new Event('change',{bubbles:true}));
          }
          setStatus('Dati proposti nel modulo: verifica sempre nome, set, codice e lingua prima di salvare.');
        };
        result.append(apply);
      }
    }
    if (data.grade && grades.includes(data.grade) && select) {
      const button=document.createElement('button');
      button.type='button';button.className='cmc-grade-apply';
      button.textContent=`Applica ${data.grade} al campo Cardmarket`;
      button.addEventListener('click', () => {
        select.value=data.grade;
        select.dispatchEvent(new Event('change', {bubbles:true}));
        setStatus('Condizione inserita nel modulo. Controlla la carta prima di salvare.');
      });
      result.append(button);
    }
  }

  async function scan(force = false) {
    const f0=editor.elements.namedItem('photo0')?.files?.[0];
    const f1=editor.elements.namedItem('photo1')?.files?.[0];
    if (!f0 || !f1) {
      setStatus('Seleziona entrambe le foto (fronte e retro) per ricevere un suggerimento.');
      return;
    }
    const signature=[f0.name,f0.size,f0.lastModified,f1.name,f1.size,f1.lastModified].join('|');
    if (!force && signature===lastSignature) return;
    lastSignature=signature;
    requestNo+=1;
    const myRequest=requestNo;
    aborter?.abort();
    aborter=new AbortController();
    const currentAbort=aborter;
    const {result,retry}=elements();
    if (result) result.replaceChildren();
    if (retry) retry.disabled=true;
    setStatus('Analisi visiva fronte/retro in corso…');
    try {
      const [front, back, session] = await Promise.all([
        previewForAnalysis(f0), previewForAnalysis(f1), db.auth.getSession()
      ]);
      if (myRequest!==requestNo) return;
      const token=session.data?.session?.access_token;
      if (!token) throw new Error('Accedi nuovamente all’area amministratore.');
      const resp=await fetch('/api/grade-card', {
        method:'POST',signal:currentAbort.signal,
        headers:{'content-type':'application/json','authorization':`Bearer ${token}`},
        body:JSON.stringify({front,back})
      });
      const data=await resp.json().catch(()=>({}));
      if (!resp.ok) throw new Error(data.error||`Servizio non disponibile (${resp.status})`);
      if (myRequest!==requestNo) return;
      display(data);
      setStatus('Analisi completata. La condizione non viene salvata automaticamente.');
    } catch (e) {
      if (myRequest!==requestNo || e.name==='AbortError') return;
      setStatus('Scanner: '+e.message+' Puoi comunque scegliere manualmente la condizione e salvare.');
    } finally {
      if (myRequest===requestNo) {
        const el=elements().retry;if(el)el.disabled=false;
      }
    }
  }

  editor.addEventListener('change', (event) => {
    if (!['photo0','photo1'].includes(event.target.name)) return;
    requestNo++;aborter?.abort();lastSignature='';
    const {result}=elements();if(result)result.replaceChildren();
    // Scatta in automatico quando entrambi i file sono selezionati.
    if (editor.elements.namedItem('photo0')?.files?.[0] && editor.elements.namedItem('photo1')?.files?.[0]) {
      void scan();
    } else {
      setStatus('Seleziona fronte e retro: il suggerimento partirà automaticamente.');
    }
  });
  editor.addEventListener('click', event => {
    if (event.target.id==='cmcGradeScan') void scan(true);
  });
}
