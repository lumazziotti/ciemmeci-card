// Ciemmeci Card — Admin Workspace 6.0
// Non modifica la logica di vendita / permuta / inserimento esistente.
export function initAdminWorkspace({db,$,getCards,load,form,money,esc}) {
  const manage=$('manage');
  if (!manage || !db || !$('finance') || !$('editor') || !$('inventory') || !$('v4Panel')) return;
  if (manage.querySelector('#cmcAdminWorkspace')) return;
  const hold={};
  for(const id of ['logout','finance','exportBtn','lookup','lookupBtn','ocrBtn','lookupResults','bulkFiles','bulkNext','bulkStatus','formTitle','editor','v4Panel','v5Operations','inventory']){
    hold[id]=$(id);
  }
  const ops=hold.v5Operations?.closest('.v5-operation-section');
  const bulkLabel=hold.bulkFiles?.closest('label');
  const intro=manage.querySelector('.admin-intro');
  const make=(tag,cls,content)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(content!==undefined)n.textContent=content;return n};
  const workspace=make('div','cmc-workspace');workspace.id='cmcAdminWorkspace';
  workspace.innerHTML=`
  <aside class="cmc-side" aria-label="Menu del gestionale">
    <div class="cmc-side-brand"><span class="cmc-side-symbol">✦</span><div><strong>CIEMMECI CARD</strong><small>COLLECTOR OS · 6.0</small></div></div>
    <p class="cmc-side-caption">GESTIONE QUOTIDIANA</p>
    <nav class="cmc-side-nav" aria-label="Sezioni amministratore">
      <button type="button" data-cmc-tab="dashboard"><span>▦</span> Panoramica</button>
      <button type="button" data-cmc-tab="cards"><span>▤</span> Inventario e catalogo</button>
      <button type="button" data-cmc-tab="personal"><span>◇</span> Collezione personale</button>
      <button type="button" data-cmc-tab="edit"><span>＋</span> Aggiungi / modifica carta</button>
      <button type="button" data-cmc-tab="operations"><span>⇄</span> Vendite e scambi</button>
      <button type="button" data-cmc-tab="history"><span>↶</span> Storico e annullamenti</button>
      <p class="cmc-side-caption">COLLEZIONISMO</p>
      <button type="button" data-cmc-tab="projects"><span>☆</span> Wishlist e obiettivi</button>
      <button type="button" data-cmc-tab="archive"><span>▣</span> Archivio e provenienza</button>
      <p class="cmc-side-caption">STRUMENTI</p>
      <button type="button" data-cmc-tab="tools"><span>⚙</span> Scanner e importazione</button>
      <button type="button" data-cmc-tab="quality"><span>✓</span> Controllo catalogo</button>
    </nav>
    <p class="cmc-side-foot">Dati commerciali e collezione personale rimangono separati.</p>
  </aside>
  <div class="cmc-content">
    <div class="cmc-content-header"><div><span class="cmc-mini-eyebrow">AREA AMMINISTRATORE</span><h2 id="cmcAdminTitle">Panoramica</h2><p id="cmcAdminSubtitle">Il tuo negozio e la tua collezione, senza confusione.</p></div><div class="cmc-top-actions"><button type="button" data-cmc-go="edit" class="primary">+ Nuova carta</button><div id="cmcLogoutSlot"></div></div></div>
    <section class="cmc-view" id="cmcViewDashboard" data-cmc-view="dashboard"><div class="cmc-welcome"><strong>Buon lavoro.</strong><span>Qui trovi i valori principali e gli elementi da controllare.</span></div><div class="cmc-quick-stats" id="cmcQuickStats"></div><h3>Situazione economica</h3><div id="cmcFinanceSlot"></div><div class="cmc-shortcuts"><button type="button" data-cmc-go="cards">Apri inventario</button><button type="button" data-cmc-go="operations">Registra uno scambio</button><button type="button" data-cmc-go="projects">I tuoi obiettivi</button></div></section>
    <section class="cmc-view" id="cmcViewCards" data-cmc-view="cards" hidden><p class="cmc-helper">Tutte le schede in un solo elenco. Usa la ricerca per trovarle rapidamente.</p><div class="cmc-inventory-toolbar"><input id="cmcInventorySearch" type="search" placeholder="Cerca nome, codice, set o stato" aria-label="Cerca nell'inventario"><select id="cmcInventoryFilter"><option value="all">Tutte le carte</option><option value="commercial">Commerciali</option><option value="personal">Collezione personale</option><option value="incoming">In arrivo</option><option value="sold">Vendute / senza quantità</option></select><span id="cmcInventoryCount"></span></div><div id="cmcInventorySlot"></div></section>
    <section class="cmc-view" id="cmcViewEdit" data-cmc-view="edit" hidden><p class="cmc-helper">Inserisci la carta, aggiungi le foto fronte/retro e conferma la condizione Cardmarket suggerita dallo scanner.</p><div id="cmcEditorSlot"></div></section>
    <section class="cmc-view" id="cmcViewOperations" data-cmc-view="operations" hidden><p class="cmc-helper">Vendite, scambi multipli, conguagli, carte ricevute e annunci in un'unica area operativa. Apri soltanto il gruppo che ti serve.</p><div id="cmcOperationsSlot"></div></section>
    <section class="cmc-view" id="cmcViewHistory" data-cmc-view="history" hidden><p class="cmc-helper">Controlla movimenti e annullamenti. Prima di annullare una permuta, verifica tutte le carte collegate.</p><div id="cmcHistorySlot"></div></section>
    <section class="cmc-view" id="cmcViewProjects" data-cmc-view="projects" hidden><div class="cmc-tool-intro"><h3>Wishlist, set, grading e progetti</h3><p>Tieni traccia di carte desiderate, obiettivi per i set, invii al grading e appuntamenti. I dati sono privati e salvati su Supabase.</p></div><div id="cmcProjectHub"></div></section>
    <section class="cmc-view" id="cmcViewArchive" data-cmc-view="archive" hidden><div class="cmc-tool-intro"><h3>Archivio fisico e provenienza</h3><p>Registra dove si trova ogni carta, da chi proviene e come l'hai ottenuta. Le note qui non alterano prezzi, capitale o storico delle vendite.</p></div><div id="cmcArchiveHub"></div></section>
    <section class="cmc-view" id="cmcViewTools" data-cmc-view="tools" hidden><h3>Identificazione assistita e caricamento multiplo</h3><p class="cmc-helper">Per utilizzare il fronte/retro dello scanner, apri prima Aggiungi carta. Qui trovi la ricerca automatica del nome e l'importazione multipla.</p><div id="cmcToolsSlot"></div><h3>Esporta i tuoi dati</h3><div id="cmcExportSlot"></div></section>
    <section class="cmc-view" id="cmcViewQuality" data-cmc-view="quality" hidden><h3>Controllo qualità del catalogo</h3><p class="cmc-helper">Trova record incompleti, potenziali doppioni, foto mancanti e condizioni non compilate. Nessuna correzione automatica senza la tua scelta.</p><div id="cmcQualityHub"></div></section>
  </div>`;
  manage.replaceChildren(workspace);
  const append=(slot,element)=>{if(element)$(slot)?.append(element)};
  append('cmcLogoutSlot',hold.logout);
  append('cmcFinanceSlot',hold.finance);
  append('cmcInventorySlot',hold.inventory);
  append('cmcEditorSlot',hold.formTitle);
  append('cmcEditorSlot',hold.editor);
  append('cmcOperationsSlot',hold.v4Panel);
  if(ops)append('cmcHistorySlot',ops);else append('cmcHistorySlot',hold.v5Operations);
  const tools=$('cmcToolsSlot');
  for(const n of [hold.lookup,hold.lookupBtn,hold.ocrBtn,hold.lookupResults,bulkLabel||hold.bulkFiles,hold.bulkNext,hold.bulkStatus])if(n)tools.append(n);
  append('cmcExportSlot',hold.exportBtn);
  const titles={dashboard:['Panoramica','Tutto sotto controllo, in un solo posto.'],cards:['Inventario e catalogo','Cerca e gestisci le tue carte.'],personal:['Collezione personale','Le carte esposte, separate dal catalogo commerciale.'],edit:['Aggiungi / modifica carta','Fronte, retro, informazioni e condizioni.'],operations:['Vendite e scambi','Operazioni commerciali e permute multiple.'],history:['Storico e annullamenti','Registro di controllo delle operazioni.'],projects:['Wishlist e obiettivi','La tua raccolta, pianificata.'],archive:['Archivio e provenienza','Sai sempre dove si trova ogni carta.'],tools:['Scanner e strumenti','Automatizza i caricamenti e i dati.'],quality:['Controllo catalogo','Individua errori e doppioni.']};
  let current='dashboard';
  function go(target){
    if(!titles[target])return;
    current=target;
    workspace.querySelectorAll('[data-cmc-view]').forEach(n=>{n.hidden=n.dataset.cmcView!==(target==='personal'?'cards':target)});
    workspace.querySelectorAll('[data-cmc-tab]').forEach(n=>{const selected=n.dataset.cmcTab===target;n.classList.toggle('is-current',selected);n.setAttribute('aria-current',selected?'page':'false')});
    $('cmcAdminTitle').textContent=titles[target][0];$('cmcAdminSubtitle').textContent=titles[target][1];
    try{sessionStorage.setItem('cmc-admin-view',target)}catch{}
    if(target==='projects')refreshProjects();
    if(target==='archive')renderArchiveOptions();
    if(target==='quality')renderQuality();
    if(target==='personal'){inventoryFilter.value='personal';filterInventory()}
    if(target==='cards'){inventoryFilter.value='all';filterInventory()}
    if(target==='dashboard')refreshQuickStats();
    if(target==='operations')groupOperations();
    if(target==='edit')hold.editor?.querySelector('[name=name]')?.focus({preventScroll:true});
    if(target==='projects'||target==='archive')return;
    if(target==='cards'||target==='personal'||target==='quality')return;
    if(window.innerWidth<900)$('admin')?.scrollIntoView({block:'start',behavior:'smooth'});
  }
  workspace.addEventListener('click',e=>{
    const b=e.target.closest('[data-cmc-tab],[data-cmc-go]');if(!b)return;
    go(b.dataset.cmcTab||b.dataset.cmcGo);
  });
  // Il codice originale apre l'editor dopo aver premuto "Modifica".
  hold.inventory?.addEventListener('click',e=>{
    if(e.target.closest('[data-edit]'))go('edit');
    else if(e.target.closest('button') && /registra scambio|permuta/i.test(e.target.textContent)){
      go('operations');
      panel.querySelector('.cmc-op-group[data-group=trade]')?.setAttribute('open','');
    }
  },true);
  hold.v4Panel?.addEventListener('click',e=>{if(e.target.closest('[data-catalog]'))go('edit')},true);
  const inventorySearch=$('cmcInventorySearch'),inventoryFilter=$('cmcInventoryFilter');
  function filterInventory(){
    const source=(inventorySearch.value||'').trim().toLowerCase(),selected=inventoryFilter.value,rows=[...hold.inventory.querySelectorAll('p')];let shown=0;
    rows.forEach(p=>{
      const txt=p.textContent.toLowerCase(),personal=txt.includes('non in vendita'),incoming=txt.includes('in arrivo'),sold=txt.includes('venduta')||txt.includes('venduto');
      const category=selected==='all'||(selected==='commercial'&&!personal&&!incoming)||(selected==='personal'&&personal)||(selected==='incoming'&&incoming)||(selected==='sold'&&sold);
      p.hidden=!(category&&txt.includes(source));if(!p.hidden)shown++;
    });
    $('cmcInventoryCount').textContent=shown+' schede';
  }
  inventorySearch.addEventListener('input',filterInventory);inventoryFilter.addEventListener('change',filterInventory);
  function refreshQuickStats(){
    const cards=getCards()||[];
    const personal=cards.filter(c=>c.status==='Non in vendita');
    const incoming=cards.filter(c=>c.status==='In arrivo');
    const commercial=cards.filter(c=>!['Non in vendita','In arrivo'].includes(c.status));
    const sumValue=arr=>arr.reduce((s,c)=>s+Math.max(0,Number(c.quantity)||0)*Math.max(0,Number(c.price)||0),0);
    const lacking=cards.filter(c=>!(c.images||[])[0]||!(c.images||[])[1]||!c.cardmarket_condition).length;
    $('cmcQuickStats').innerHTML=`<div><small>Schede registrate</small><strong>${cards.length}</strong></div><div><small>Catalogo commerciale</small><strong>${money(sumValue(commercial))}</strong></div><div><small>Collezione personale</small><strong>${money(sumValue(personal))}</strong></div><div><small>Carte in arrivo</small><strong>${incoming.length}</strong></div><div><small>Da verificare</small><strong>${lacking}</strong><button type="button" data-cmc-go="quality">Controlla →</button></div>`;
  }
  const inventoryObserver=new MutationObserver(()=>{filterInventory();refreshQuickStats();if(current==='quality')renderQuality()});
  inventoryObserver.observe(hold.inventory,{childList:true});
  function renderQuality(){
    const cards=getCards()||[],issues=[];
    const buckets=new Map();
    for(const c of cards){
      const key=[c.name,c.set_name,c.card_number,c.language,c.variant,c.edition].map(x=>String(x||'').trim().toLowerCase()).join('|');
      if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(c);
      const list=[];
      if(!(c.images||[])[0])list.push('Fronte mancante');
      if(!(c.images||[])[1])list.push('Retro mancante');
      if(!c.cardmarket_condition)list.push('Condizione mancante');
      if(!c.card_number)list.push('Codice mancante');
      if(!c.set_name)list.push('Set mancante');
      if(!Number.isFinite(Number(c.price))||Number(c.price)<0)list.push('Prezzo non valido');
      if(list.length)issues.push({c,problems:list.join(' · ')});
    }
    for(const matches of buckets.values())if(matches.length>1)for(const c of matches){const v=issues.find(x=>x.c.id===c.id);if(v)v.problems+=' · Possibile doppione';else issues.push({c,problems:'Possibile doppione'})}
    const root=$('cmcQualityHub');root.replaceChildren();
    const stat=make('p','cmc-helper',`${issues.length} schede da verificare su ${cards.length}. Le correzioni rimangono sempre manuali.`);root.append(stat);
    if(!issues.length){root.append(make('p','cmc-success','Nessuna anomalia rilevata nei controlli automatici.'));return}
    const list=make('div','cmc-quality-list');
    for(const item of issues.slice(0,250)){
      const row=make('div','cmc-quality-row');
      const info=make('div');info.append(make('strong','',`${item.c.name||'Carta'} · ${item.c.card_number||'Senza codice'}`),make('small','',item.problems));
      const edit=make('button','','Apri scheda');edit.type='button';edit.addEventListener('click',()=>{form(item.c);go('edit')});
      row.append(info,edit);list.append(row);
    }
    root.append(list);
    if(issues.length>250)root.append(make('p','cmc-helper','Sono mostrate soltanto le prime 250 anomalie.'));
  }
  // v4Panel cambia completamente HTML dopo ogni aggiornamento: usa una riorganizzazione
  // non distruttiva, dopo che i suoi gestori originali sono già stati collegati.
  const panel=hold.v4Panel;let grouping=false;
  function groupOperations(){
    if(grouping||!panel?.children.length||panel.querySelector(':scope > .cmc-operations-organized'))return;
    grouping=true;observer.disconnect();
    try{
      const old=[...panel.children],tab=make('div','cmc-operations-organized');
      const titles=[['overview','Riepilogo operazioni'],['trade','Scambi multipli'],['receipts','Carte da catalogare'],['vinted','Annunci e pubblicazioni']];
      const groups={};
      for(const [key,title] of titles){const d=make('details','cmc-op-group');d.dataset.group=key;d.open=key==='trade';const s=make('summary','',title);const inner=make('div','cmc-op-inner');d.append(s,inner);tab.append(d);groups[key]=inner}
      let group='overview',dialogs=[];
      for(const el of old){
        if(el.tagName==='DIALOG'){dialogs.push(el);continue}
        const h=el.tagName==='H3'?el.textContent.toLocaleLowerCase('it-IT'):'';
        if(h.includes('registra scambio')||h.includes('scambi multipli'))group='trade';
        if(h.includes('carte ricevute'))group='receipts';
        if(h.includes('annunci vinted'))group='vinted';
        groups[group].append(el);
      }
      panel.replaceChildren(tab,...dialogs);
    }finally{grouping=false;observer.observe(panel,{childList:true})}
  }
  const observer=new MutationObserver(()=>{if(!grouping)queueMicrotask(groupOperations)});observer.observe(panel,{childList:true});
  // Hub persistente di collezionismo
  const types={wishlist:'Wishlist',set:'Set da completare',grading:'Grading',event:'Eventi / fiere',research:'Ricerca e acquisti'};
  const projectHub=$('cmcProjectHub');
  projectHub.innerHTML=`<form id="cmcProjectForm" class="cmc-collector-form"><input type="hidden" name="id"><label>Tipo<select name="kind">${Object.entries(types).map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select></label><label>Nome carta / obiettivo<input name="title" maxlength="180" required placeholder="Es. Darkrai LV.X prima edizione"></label><label>Set<input name="set_name" maxlength="120" placeholder="Set, espansione o evento"></label><label>Codice<input name="card_code" maxlength="60" placeholder="Codice carta"></label><label>Budget obiettivo (€)<input name="budget" type="number" min="0" step="0.01" placeholder="Facoltativo"></label><label>Priorità<select name="priority"><option>Normale</option><option>Alta</option><option>Bassa</option></select></label><label>Stato<select name="status"><option value="open">In corso</option><option value="done">Completato</option><option value="paused">In pausa</option></select></label><label>Progresso (es. carte del set)<input name="progress" type="number" min="0" step="1" value="0"></label><label>Obiettivo totale<input name="target" type="number" min="0" step="1" value="0"></label><label class="cmc-wide">Note<textarea name="notes" rows="3" maxlength="3000" placeholder="Condizione desiderata, prezzi, gradazione, link venditore…"></textarea></label><div class="cmc-form-actions"><button class="primary" type="submit">Salva progetto</button><button type="button" id="cmcProjectReset">Nuovo / Annulla</button></div></form><p id="cmcProjectStatus" role="status" class="cmc-helper"></p><div class="cmc-collection-filters"><label>Mostra<select id="cmcProjectFilter"><option value="all">Tutti i progetti</option>${Object.entries(types).map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select></label></div><div id="cmcProjectList" class="cmc-project-list"></div>`;
  const projectForm=$('cmcProjectForm'),projectStatus=$('cmcProjectStatus');let projects=[];
  const parseNum=v=>v===''?null:Number(v);
  const projectFields=['kind','title','set_name','card_code','budget','priority','status','progress','target','notes'];
  function resetProject(){projectForm.reset();projectForm.elements.id.value=''}
  $('cmcProjectReset').onclick=resetProject;
  function renderProjects(){
    const list=$('cmcProjectList'),filter=$('cmcProjectFilter').value;list.replaceChildren();
    const rows=projects.filter(p=>filter==='all'||p.kind===filter);
    if(!rows.length){list.append(make('p','cmc-helper','Nessun progetto salvato per questa categoria.'));return}
    for(const p of rows){
      const card=make('article','cmc-project-item');
      const head=make('div','cmc-project-head');head.append(make('strong','',p.title),make('span','cmc-status',`${types[p.kind]||p.kind} · ${p.status==='done'?'Completato':p.status==='paused'?'In pausa':'In corso'}`));
      card.append(head);
      const meta=make('p','cmc-project-meta',[p.set_name,p.card_code,p.budget!==null?'Budget '+money(p.budget):'',p.priority==='Alta'?'Priorità alta':''].filter(Boolean).join(' · '));card.append(meta);
      if(Number(p.target)>0){const pct=Math.min(100,Math.max(0,Math.round(Number(p.progress||0)/Number(p.target)*100)));const bar=make('progress');bar.max=100;bar.value=pct;bar.setAttribute('aria-label','Completamento '+pct+'%');card.append(bar,make('small','',`${Number(p.progress||0)} su ${Number(p.target)} · ${pct}%`))}
      if(p.notes)card.append(make('p','cmc-project-notes',p.notes));
      const actions=make('div','cmc-card-actions');
      const edit=make('button','','Modifica');edit.type='button';edit.onclick=()=>{for(const k of projectFields)projectForm.elements[k].value=p[k]??'';projectForm.elements.id.value=p.id;projectForm.scrollIntoView({behavior:'smooth',block:'start'})};actions.append(edit);
      if(p.status!=='done'){const done=make('button','','Completa');done.type='button';done.onclick=async()=>await saveProjectUpdate(p.id,{status:'done'});actions.append(done)}
      if(p.kind==='wishlist'&&p.title){const a=document.createElement('a');a.textContent='Cardmarket';a.href='https://www.cardmarket.com/it/Pokemon/Products/Search?searchString='+encodeURIComponent([p.title,p.card_code].filter(Boolean).join(' '));a.target='_blank';a.rel='noopener noreferrer';actions.append(a)}
      const del=make('button','cmc-danger-btn','Elimina');del.type='button';del.onclick=async()=>{if(!confirm('Eliminare questo progetto dalla tua raccolta?'))return;const r=await db.from('cmc_collector_projects').delete().eq('id',p.id);if(r.error)projectStatus.textContent=r.error.message;else await refreshProjects()};actions.append(del);card.append(actions);list.append(card);
    }
  }
  async function saveProjectUpdate(id,values){const r=await db.from('cmc_collector_projects').update({...values,updated_at:new Date().toISOString()}).eq('id',id);if(r.error)projectStatus.textContent=r.error.message;else await refreshProjects()}
  async function refreshProjects(){if(manage.hidden)return;
    const result=await db.from('cmc_collector_projects').select('*').order('created_at',{ascending:false}).limit(800);
    if(result.error){projectStatus.textContent='Archivio progetti non configurato: esegui 10-collezionismo.sql su Supabase. Dettaglio: '+result.error.message;projects=[];renderProjects();return}
    projectStatus.textContent='Progetti salvati in modo privato su Supabase.';projects=result.data||[];renderProjects();
  }
  projectForm.onsubmit=async e=>{e.preventDefault();const button=projectForm.querySelector('[type=submit]');button.disabled=true;
    const row={};for(const k of projectFields)row[k]=projectForm.elements[k].value;
    row.title=row.title.trim();row.set_name=row.set_name.trim();row.card_code=row.card_code.trim();row.budget=parseNum(row.budget);row.progress=Number(row.progress||0);row.target=Number(row.target||0);
    if(!row.title||!Number.isFinite(row.progress)||row.progress<0||!Number.isFinite(row.target)||row.target<0||(row.budget!==null&&(!Number.isFinite(row.budget)||row.budget<0))){projectStatus.textContent='Controlla titolo, budget e progressi.';button.disabled=false;return}
    try{const id=projectForm.elements.id.value;const res=id?await db.from('cmc_collector_projects').update({...row,updated_at:new Date().toISOString()}).eq('id',id):await db.from('cmc_collector_projects').insert(row);if(res.error)throw res.error;resetProject();await refreshProjects();projectStatus.textContent='Progetto salvato.'}catch(err){projectStatus.textContent='Impossibile salvare: '+err.message}finally{button.disabled=false}
  };
  $('cmcProjectFilter').onchange=renderProjects;
  const archiveHub=$('cmcArchiveHub');
  archiveHub.innerHTML=`<form id="cmcArchiveForm" class="cmc-collector-form"><label class="cmc-wide">Carta<select id="cmcArchiveCard" name="card_id" required></select></label><label>Posizione fisica<input name="storage_place" maxlength="200" placeholder="Raccoglitore A · pagina 12"></label><label>Provenienza<input name="source" maxlength="200" placeholder="Acquisto, scambio, fiera, regalo"></label><label>Data acquisizione<input name="acquired_at" type="date"></label><label>Codice identificativo interno<input name="inventory_code" maxlength="100"></label><label>Valore assicurativo dichiarato (€)<input name="insured_value" type="number" min="0" step="0.01"></label><label>Tag<input name="tags" maxlength="400" placeholder="1ª edizione, personale, vintage"></label><label class="cmc-wide">Note e storia della carta<textarea name="notes" rows="4" maxlength="4000"></textarea></label><div class="cmc-form-actions"><button type="submit" class="primary">Salva archivio</button><button type="button" id="cmcArchiveRefresh">Ricarica dati</button></div></form><p id="cmcArchiveStatus" class="cmc-helper" role="status"></p>`;
  const archiveForm=$('cmcArchiveForm'),archiveStatus=$('cmcArchiveStatus');let archiveSelection='';
  function renderArchiveOptions(){const select=$('cmcArchiveCard'),cards=getCards()||[];const old=archiveSelection||select.value;
    select.innerHTML='<option value="">Seleziona una carta…</option>'+cards.map(c=>`<option value="${esc(c.id)}">${esc(c.name||'Carta')} · ${esc(c.set_name||'')} · ${esc(c.card_number||'')} (${esc(c.status||'')})</option>`).join('');
    if(cards.some(c=>c.id===old)){select.value=old;archiveSelection=old} else archiveSelection='';
    if(select.value)loadArchive();
  }
  async function loadArchive(){const id=$('cmcArchiveCard').value;archiveSelection=id;archiveForm.reset();$('cmcArchiveCard').value=id;archiveStatus.textContent='';if(!id)return;
    const r=await db.from('cmc_card_archive').select('*').eq('card_id',id).maybeSingle();
    if(r.error){archiveStatus.textContent='Archivio non configurato: esegui 10-collezionismo.sql su Supabase. '+r.error.message;return}
    if(!r.data){archiveStatus.textContent='Nessuna informazione aggiuntiva per questa carta.';return}
    for(const k of ['storage_place','source','acquired_at','inventory_code','insured_value','tags','notes']) archiveForm.elements[k].value=r.data[k]??'';
    archiveStatus.textContent='Scheda archivio caricata.';
  }
  $('cmcArchiveCard').onchange=loadArchive;
  $('cmcArchiveRefresh').onclick=loadArchive;
  archiveForm.onsubmit=async e=>{e.preventDefault();const data=new FormData(archiveForm),id=data.get('card_id');if(!id){archiveStatus.textContent='Seleziona una carta.';return}
    const insured=data.get('insured_value');const value=insured===''?null:Number(insured);if(value!==null&&(!Number.isFinite(value)||value<0)){archiveStatus.textContent='Valore non valido.';return}
    const record={card_id:id,storage_place:String(data.get('storage_place')||'').trim(),source:String(data.get('source')||'').trim(),acquired_at:data.get('acquired_at')||null,inventory_code:String(data.get('inventory_code')||'').trim(),insured_value:value,tags:String(data.get('tags')||'').trim(),notes:String(data.get('notes')||'').trim(),updated_at:new Date().toISOString()};
    const button=archiveForm.querySelector('[type=submit]');button.disabled=true;const r=await db.from('cmc_card_archive').upsert(record,{onConflict:'card_id'});button.disabled=false;archiveStatus.textContent=r.error?'Errore nel salvataggio: '+r.error.message:'Archivio della carta salvato.';
  };
  // Reinizializza le viste dopo il login, mantenendo la selezione.
  const manageObserver=new MutationObserver(()=>{if(!manage.hidden){refreshQuickStats();filterInventory();if(current==='projects')refreshProjects();if(current==='archive')renderArchiveOptions()}});
  manageObserver.observe(manage,{attributes:true,attributeFilter:['hidden']});
  let last='dashboard';try{last=sessionStorage.getItem('cmc-admin-view')||last}catch{}
  go(titles[last]?last:'dashboard');
  groupOperations();refreshQuickStats();filterInventory();
  return {go,refreshQuickStats};
}
