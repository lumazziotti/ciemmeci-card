/* Ciemmeci Card 6.2 · addon isolato. Non sovrascrive salvataggio, vendite o scambi esistenti. */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>Number(x)||0;
const euro=x=>num(x).toLocaleString('it-IT',{style:'currency',currency:'EUR'});
const date=x=>x?new Date(x).toLocaleString('it-IT'):'—';
const get=(form,name)=>String(new FormData(form).get(name)??'').trim();
const defaultWidgets=['cards','incoming','orders','sales','trades','profit'];
const widgetLabels={cards:'Schede totali',incoming:'Carte in arrivo',orders:'Ordini aperti',sales:'Incassi vendite',trades:'Conguagli netti',profit:'Margine vendite noto'};
const allowedStatuses=['nuovo','riservato','in_lavorazione','completato','annullato'];
const publicTheme={accent_color:'#e0bd79',promo_text:'',hero_eyebrow:'CIEMMECI / COLLECTOR SERIES',footer_note:'Catalogo indipendente di carte da collezione',show_personal:true};

// Aggiunge soltanto impostazioni visuali sicure (testo e variabile CSS), non HTML arbitrario.
// Separazione contabile: ogni copia appartiene a un solo contenitore.
// Il costo noto delle giacenze NON è la spesa storica totale.
export function splitCollectorAssets(cards = [], costRows = [], valuationRows = [], products = []) {
  const costBy = new Map((costRows || []).filter(r => r.card_id && r.unit_cost !== null && r.unit_cost !== undefined && Number.isFinite(Number(r.unit_cost))).map(r => [r.card_id, Math.max(0, Number(r.unit_cost))]));
  const valuationBy = new Map((valuationRows || []).filter(r => r.card_id && r.unit_value !== null && r.unit_value !== undefined && Number.isFinite(Number(r.unit_value))).map(r => [r.card_id, Math.max(0, Number(r.unit_value))]));
  const make = () => ({ value: 0, cost: 0, copies: 0, missingCost: 0 });
  const result = { inventory: make(), private: make(), incoming: make() };
  const quantity = x => Math.max(0, Math.trunc(Number(x) || 0));
  const amount = x => Number.isFinite(Number(x)) ? Math.max(0, Number(x)) : 0;
  const add = (bucket, qty, value, knownCost, hasCost) => {
    if (!qty) return;
    bucket.copies += qty;
    bucket.value += qty * amount(value);
    if (hasCost) bucket.cost += qty * amount(knownCost);
    else bucket.missingCost += qty;
  };
  for (const card of cards || []) {
    const group = card.status === 'Non in vendita' ? result.private : card.status === 'In arrivo' ? result.incoming : result.inventory;
    add(group, quantity(card.quantity), valuationBy.has(card.id) ? valuationBy.get(card.id) : card.price, costBy.get(card.id), costBy.has(card.id));
  }
  for (const product of products || []) {
    const hasCost = product.unit_cost !== null && product.unit_cost !== undefined && Number.isFinite(Number(product.unit_cost));
    const hasEstimate = product.estimated_value !== null && product.estimated_value !== undefined && Number.isFinite(Number(product.estimated_value));
    add(product.personal ? result.private : result.inventory, quantity(product.quantity), hasEstimate ? product.estimated_value : product.list_price, product.unit_cost, hasCost);
  }
  return result;
}

function renderFinanceSplit(split) {
  const group=(kind,title,label,asset)=>`<section class="cmc62-finance-group cmc62-finance-${kind}"><h4>${title}</h4><div class="cmc62-finance-pair"><article><small>Valore ${label}</small><strong>${euro(asset.value)}</strong><p>Stima delle giacenze attuali, non incasso.</p></article><article><small>Spesa ${label} · costo noto</small><strong>${euro(asset.cost)}</strong><p>${asset.missingCost ? `${asset.missingCost} ${asset.missingCost === 1 ? 'copia senza costo registrato' : 'copie senza costo registrato'}: totale parziale.` : 'Costo noto delle copie possedute.'}</p></article></div></section>`;
  return group('inventory','Inventario commerciale','inventario',split.inventory)+group('personal','Collezione privata','collezione privata',split.private);
}

export async function initPublic62({db}){
  const r=await db.from('cmc62_display_settings').select('*').eq('id',1).maybeSingle();
  if(r.error||!r.data)return;
  const setting={...publicTheme,...r.data};
  if(/^#[0-9a-f]{6}$/i.test(setting.accent_color))document.documentElement.style.setProperty('--cmc62-accent',setting.accent_color);
  const badge=document.querySelector('#home .eyebrow');if(badge)badge.textContent=setting.hero_eyebrow;
  const footer=document.querySelector('footer span');if(footer)footer.textContent=setting.footer_note;
  if(setting.promo_text){const banner=document.querySelector('.v5-banner');if(banner){let note=banner.querySelector('.cmc62-promo');if(!note){note=document.createElement('span');note.className='cmc62-promo';banner.append(note)}note.textContent=setting.promo_text}}
  const personal=document.getElementById('personalBtn'),entry=document.querySelector('.cmc-personal-entry');
  if(setting.show_personal===false){if(personal)personal.hidden=true;if(entry)entry.hidden=true;}
}

// Lista commerciale esportabile: dati esclusivamente dalle carte già caricate.
// La funzione è pura, non salva dati né legge credenziali.
export function createCardList(cards, opts={}) {
 const scope=opts.scope||'available';
 const query=String(opts.query||'').trim().toLocaleLowerCase('it-IT');
 const sort=opts.sort||'name';
 const clean=value=>String(value??'').trim();
 const validGrades=new Set(['M','NM','EX','GD','LP','PL','PO']);
 const ignoredVariants=/^(normale|normal|standard|regular|base|nessuna|nessuno|n\/a|-|)$/i;
 const flagFor=language=>{
  const key=clean(language).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if(/^(it|ita|italian|italiano|italiana)$/.test(key))return '🇮🇹';
  if(/^(en|eng|english|inglese)$/.test(key))return '🇬🇧';
  if(/^(jp|jpn|ja|giapponese|japanese)$/.test(key))return '🇯🇵';
  if(/^(fr|fra|francese|french)$/.test(key))return '🇫🇷';
  if(/^(de|deu|tedesco|german)$/.test(key))return '🇩🇪';
  if(/^(es|esp|spagnolo|spanish)$/.test(key))return '🇪🇸';
  if(/^(ko|kor|coreano|korean)$/.test(key))return '🇰🇷';
  if(/^(pt|por|portoghese|portuguese)$/.test(key))return '🇵🇹';
  if(/^(zh|zho|cn|cinese|chinese|cinese semplificato|cinese tradizionale)$/.test(key))return '🇨🇳';
  return clean(language)||'Lingua non indicata';
 };
 // I prezzi sono numeri provenienti dal database, non stringhe da reinterpretare.
 const priceOf=value=>value!==null&&value!==undefined&&clean(value)!==''&&Number.isFinite(Number(value))&&Number(value)>=0?Number(value):null;
 const priceLabel=value=>value===null?'Prezzo da definire':new Intl.NumberFormat('it-IT',{maximumFractionDigits:2,minimumFractionDigits:0}).format(value)+' €';
 const collator=new Intl.Collator('it-IT',{sensitivity:'base',numeric:true});
 let rows=(Array.isArray(cards)?cards:[]).filter(card=>{
  if(!card||card.visible===false||card.status==='Non in vendita')return false;
  const qty=Number(card.quantity)||0;
  if(scope==='incoming')return card.status==='In arrivo';
  if(scope==='reserved')return card.status==='Riservata'&&qty>0;
  if(scope==='commercial')return ['Disponibile','Riservata','In arrivo'].includes(card.status)&&(qty>0||card.status==='In arrivo');
  return card.status==='Disponibile'&&qty>0;
 }).map(card=>{
  const grade=clean(card.cardmarket_condition).toUpperCase();
  const code=clean(card.card_number)||clean(card.set_name);
  const variant=clean(card.variant);
  return {
   name:clean(card.name)||'Nome non specificato',
   code:code||'Set non indicato',
   condition:validGrades.has(grade)?grade:'Non valutata',
   language:flagFor(card.language),
   languageName:clean(card.language),
   variant:ignoredVariants.test(variant)?'':variant,
   price:priceOf(card.price),
   created_at:card.created_at||''
  };
 });
 if(query)rows=rows.filter(card=>[card.name,card.code,card.condition,card.languageName,card.variant].join(' ').toLocaleLowerCase('it-IT').includes(query));
 rows.sort((a,b)=>{
  if(sort==='priceAsc')return (a.price??Infinity)-(b.price??Infinity)||collator.compare(a.name,b.name);
  if(sort==='priceDesc')return (b.price??-Infinity)-(a.price??-Infinity)||collator.compare(a.name,b.name);
  if(sort==='newest')return (Date.parse(b.created_at)||0)-(Date.parse(a.created_at)||0);
  return collator.compare(a.name,b.name)||collator.compare(a.code,b.code);
 });
 const text=rows.map(card=>`${card.name}(${card.code}), ${card.condition}, ${card.language}${card.variant?', '+card.variant:''}, ${priceLabel(card.price)}`).join('\n');
 const csvSafe=value=>{let s=String(value??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 const csv=[['Nome Pokémon','Codice / Set','Condizione Cardmarket','Lingua','Variante','Prezzo (€)'],...rows.map(card=>[card.name,card.code,card.condition,card.languageName,card.variant,card.price===null?'':card.price.toFixed(2).replace('.',',')])].map(row=>row.map(csvSafe).join(';')).join('\r\n');
 return {text,csv,count:rows.length};
}

export function initCollector62({db,$,getCards,load,form}){
 const root=$('cmcAdminWorkspace'),manage=$('manage');if(!root||!manage||root.querySelector('[data-cmc62-view]'))return;
 const nav=root.querySelector('.cmc-side-nav'),main=root.querySelector('.cmc-content');
 if(!nav||!main)return;
 const sections=[['hub','Panoramica 6.2','◈'],['cardlist','Genera lista carte','≡'],['orders','Ordini e spedizioni','▣'],['history','Scheda storica carta','▤'],['ledger','Movimenti e annullamenti','↶'],['finance','Contabilità verificabile','€'],['design','Grafica e autonomia','⚙']];
 const sep=document.createElement('p');sep.className='cmc-side-caption';sep.textContent='COLLECTOR OS 6.2';nav.append(sep);
 for(const [id,title,glyph] of sections){const b=document.createElement('button');b.type='button';b.dataset.cmc62=id;b.innerHTML=`<span>${glyph}</span> ${esc(title)}`;nav.append(b);
  const s=document.createElement('section');s.className='cmc62-view';s.hidden=true;s.dataset.cmc62View=id;s.id='cmc62View'+id;s.innerHTML=`<div class="cmc62-heading"><span>COLLECTOR OS · 6.2</span><h3>${esc(title)}</h3></div><div id="cmc62Body${id}" class="cmc62-body"></div>`;main.append(s)}

 // Menu realmente compatto: i pulsanti 6.0/6.1 rimangono disponibili,
 // ma non occupano più una lista infinita nella sidebar.
 const legacyButtons=[...nav.querySelectorAll(':scope > button[data-cmc-tab]')];
 const collectorButtons=[...nav.querySelectorAll(':scope > button[data-cmc61]')];
 const currentButtons=[...nav.querySelectorAll(':scope > button[data-cmc62]')];
 const navGroup=(label,buttons,open=false)=>{
   const d=document.createElement('details');d.className='cmc62-nav-group';d.open=open;
   const sum=document.createElement('summary');sum.textContent=label;d.append(sum,...buttons);return d;
 };
 nav.replaceChildren(navGroup('Collector OS 6.2',currentButtons,true),navGroup('Gestione carte e scambi',legacyButtons),navGroup('Strumenti 6.1',collectorButtons));
 nav.addEventListener('click',e=>{const b=e.target.closest('button');if(b)b.closest('details')?.setAttribute('open','')});
 const body=id=>$('cmc62Body'+id);
 let selected='hub',cacheOrders=[],cacheLines=[],widgets=[...defaultWidgets],loading=false;
 const cardBy=id=>getCards().find(x=>x.id===id);
 const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;return b};
 const banner=(id,msg,error=false)=>{const e=$(id);if(!e)return;e.textContent=msg;e.classList.toggle('cmc62-error',!!error)};
 const options=()=>getCards().map(c=>`<option value="${esc(c.id)}">${esc(c.name||'Carta')} · ${esc(c.set_name||'Set?')} · ${esc(c.card_number||'—')} · ${num(c.quantity)} pz</option>`).join('');
 async function query(table,columns='*',n=300,sort='created_at'){
  const r=await db.from(table).select(columns).order(sort,{ascending:false}).limit(n);
  if(r.error)throw new Error(table+': '+r.error.message);return r.data||[];
 }
 function go(view){selected=view;
  root.querySelectorAll('[data-cmc-view],[data-cmc61-view]').forEach(x=>x.hidden=true);
  root.querySelectorAll('[data-cmc62-view]').forEach(x=>x.hidden=x.dataset.cmc62View!==view);
  root.querySelectorAll('[data-cmc62],[data-cmc61],[data-cmc-tab]').forEach(x=>{x.classList.toggle('is-current',x.dataset.cmc62===view);if(x.dataset.cmc62===view)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current')});
  const title=sections.find(x=>x[0]===view)?.[1];if($('cmcAdminTitle'))$('cmcAdminTitle').textContent=title||'Collector OS 6.2';
  if($('cmcAdminSubtitle'))$('cmcAdminSubtitle').textContent='Dati reali del gestionale, operazioni protette dal database.';
  const fn={hub:refreshHub,orders:refreshOrders,history:refreshHistory,ledger:refreshLedger,finance:refreshFinance,design:refreshDesign}[view];
  fn?.();if(innerWidth<850)document.getElementById('admin')?.scrollIntoView({block:'start',behavior:'smooth'});
 }
 nav.addEventListener('click',e=>{const target=e.target.closest('[data-cmc62]');if(target)go(target.dataset.cmc62)});
 root.addEventListener('click',e=>{if(e.target.closest('[data-cmc-tab],[data-cmc-go],[data-cmc61]'))root.querySelectorAll('[data-cmc62-view]').forEach(x=>x.hidden=true)},true);

 // Ricerca universale locale di schede e, quando disponibili, ordini e lotti.
 const header=root.querySelector('.cmc-content-header');const search=document.createElement('div');search.className='cmc62-global';
 search.innerHTML='<label class="cmc62-sr" for="cmc62Search">Ricerca universale</label><input id="cmc62Search" type="search" placeholder="Cerca carte, lotti e ordini…" autocomplete="off"><div id="cmc62SearchResults" class="cmc62-search-results" hidden></div>';
 header?.append(search);
 let searchTimer;const searchInput=$('cmc62Search'),searchResults=$('cmc62SearchResults');
 searchInput?.addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(searchAll,230)});
 searchInput?.addEventListener('keydown',e=>{if(e.key==='Escape')searchResults.hidden=true});
 async function searchAll(){const term=searchInput.value.trim().toLowerCase();searchResults.replaceChildren();if(term.length<2){searchResults.hidden=true;return}
  const local=getCards().filter(c=>[c.name,c.set_name,c.card_number,c.language,c.status].join(' ').toLowerCase().includes(term)).slice(0,12);
  for(const c of local)searchResults.append(button(`Carta · ${c.name} · ${c.card_number||''}`,()=>{go('history');$('cmc62CardChoice').value=c.id;refreshHistory();searchResults.hidden=true}));
  try {const [ords,lots]=await Promise.all([
   db.from('cmc62_orders').select('id,reference,customer_name,status').order('created_at',{ascending:false}).limit(150),
   db.from('cmc61_lots').select('id,title').order('created_at',{ascending:false}).limit(150)]);
   for(const o of ords.data||[]){if([o.reference,o.customer_name,o.status].join(' ').toLowerCase().includes(term))searchResults.append(button('Ordine · '+(o.reference||o.customer_name),async()=>{go('orders');await refreshOrders();await openOrder(o.id);searchResults.hidden=true}))}
   for(const l of lots.data||[]){if(l.title.toLowerCase().includes(term))searchResults.append(button('Lotto · '+l.title,()=>{root.querySelector('[data-cmc61="lots"]')?.click();searchResults.hidden=true}))}
  }catch(e){console.warn('Ricerca universale',e)}
  if(!searchResults.children.length)searchResults.textContent='Nessun risultato';searchResults.hidden=false;
 }

 // — LISTA CARTE: nessun database aggiuntivo; usa i dati già caricati in amministrazione.
 body('cardlist').innerHTML=`
  <p class="cmc62-info">Crea un elenco da inviare su WhatsApp o esportare. Ogni riga contiene <strong>Nome(Codice), condizione Cardmarket, bandiera della lingua, eventuale variante e prezzo</strong>. La collezione personale e le carte nascoste sono escluse.</p>
  <div class="cmc62-list-controls">
    <label>Quali carte?
      <select id="cmc62ListScope">
        <option value="available">Solo disponibili (predefinito)</option>
        <option value="commercial">Commerciali, riservate e in arrivo</option>
        <option value="reserved">Solo riservate</option>
        <option value="incoming">Solo in arrivo</option>
      </select>
    </label>
    <label>Cerca nome, espansione, lingua…
      <input id="cmc62ListQuery" type="search" placeholder="Facoltativo" autocomplete="off">
    </label>
    <label>Ordina per
      <select id="cmc62ListSort">
        <option value="name">Nome A–Z</option>
        <option value="newest">Ultime aggiunte</option>
        <option value="priceAsc">Prezzo crescente</option>
        <option value="priceDesc">Prezzo decrescente</option>
      </select>
    </label>
  </div>
  <div class="cmc62-list-actions">
    <button id="cmc62MakeList" class="primary" type="button">Genera lista carte</button>
    <button id="cmc62CopyList" type="button" disabled>Copia lista</button>
    <button id="cmc62TxtList" type="button" disabled>Scarica TXT</button>
    <button id="cmc62CsvList" type="button" disabled>Scarica CSV per Excel</button>
  </div>
  <p id="cmc62ListMessage" role="status" aria-live="polite">Scegli i filtri e premi Genera lista carte.</p>
  <label class="cmc62-list-result-label" for="cmc62ListOutput">Lista generata</label>
  <textarea id="cmc62ListOutput" rows="12" readonly placeholder="Qui apparirà la tua lista, una carta per riga."></textarea>
  <p class="cmc62-list-footnote">Esempio: Charizard(BS 4), LP, 🇮🇹, 100 €. Il campo Codice appare tra parentesi; se manca, viene mostrato il set. Nessuna modifica ai dati. Le carte senza condizione Cardmarket saranno indicate come «Non valutata».</p>`;
 let activeList={text:'',csv:'',count:0};
 const listScope=$('cmc62ListScope'),listQuery=$('cmc62ListQuery'),listSort=$('cmc62ListSort'),listOut=$('cmc62ListOutput');
 const listMessage=$('cmc62ListMessage');
 const listButtons=['cmc62CopyList','cmc62TxtList','cmc62CsvList'];
 function generateList(){
  activeList=createCardList(getCards(),{scope:listScope.value,query:listQuery.value,sort:listSort.value});
  listOut.value=activeList.text;
  for(const id of listButtons)$(id).disabled=activeList.count===0;
  listMessage.textContent=activeList.count?`Lista pronta: ${activeList.count} ${activeList.count===1?'carta':'carte'}. Puoi copiarla o scaricarla.`:'Nessuna carta corrisponde ai filtri scelti.';
 }
 $('cmc62MakeList').onclick=generateList;
 listQuery.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();generateList()}});
 function downloadList(content,file,type){const blob=new Blob([content],{type});const address=URL.createObjectURL(blob);const link=document.createElement('a');link.href=address;link.download=file;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(address),2000)}
 $('cmc62CopyList').onclick=async()=>{
  if(!activeList.count)return;
  try {if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(activeList.text);
   else{listOut.focus();listOut.select();if(!document.execCommand('copy'))throw Error('Copia non supportata');}}
  catch(e){listMessage.textContent='Copia automatica non riuscita: seleziona il testo e premi Ctrl+C.';return;}
  listMessage.textContent=`Copiate ${activeList.count} ${activeList.count===1?'carta':'carte'} negli appunti.`;
 };
 $('cmc62TxtList').onclick=()=>{if(activeList.count)downloadList(activeList.text+'\n','ciemmeci-lista-carte.txt','text/plain;charset=utf-8')};
 $('cmc62CsvList').onclick=()=>{if(activeList.count)downloadList('\uFEFF'+activeList.csv,'ciemmeci-lista-carte.csv','text/csv;charset=utf-8')};

 // — DASHBOARD PERSONALIZZABILE
 body('hub').innerHTML=`<p class="cmc62-info">Scegli quali indicatori mostrare: le preferenze sono salvate nel database e valide anche da altri dispositivi.</p><div class="cmc62-split-grid" id="cmc62HubSplit" aria-label="Valori e spese separati delle giacenze"></div><div class="cmc62-kpis" id="cmc62Widgets"></div><details><summary>Personalizza gli altri indicatori</summary><div id="cmc62WidgetChoices" class="cmc62-choices"></div><button type="button" id="cmc62SaveWidgets">Salva disposizione</button></details><div class="cmc62-shortcuts"><button data-cmc62-nav="cardlist">≡ Genera listino</button><button data-cmc62-nav="edit">+ Nuova carta</button><button data-cmc62-nav="orders">+ Nuovo ordine</button><button data-cmc62-nav="operations">⇄ Scambio</button><button data-cmc62-nav="lots">◫ Nuovo lotto</button></div><p role="status" id="cmc62HubStatus"></p>`;
 for(const [k,v] of Object.entries(widgetLabels)){
  const label=document.createElement('label');label.innerHTML=`<input type="checkbox" value="${k}"> ${esc(v)}`;$('cmc62WidgetChoices').append(label)
 }
 body('hub').addEventListener('click',e=>{const b=e.target.closest('[data-cmc62-nav]');if(!b)return;const path=b.dataset.cmc62Nav;if(path==='orders'||path==='cardlist')go(path);else if(path==='edit'||path==='operations')root.querySelector(`[data-cmc-tab="${path}"]`)?.click();else root.querySelector(`[data-cmc61="${path}"]`)?.click()});
 async function refreshHub(){try{
  const r=await db.from('cmc62_admin_preferences').select('visible_widgets').limit(1).maybeSingle();if(r.error)throw r.error;
  widgets=(Array.isArray(r.data?.visible_widgets)?r.data.visible_widgets:defaultWidgets).filter(x=>x in widgetLabels);
  $('cmc62WidgetChoices').querySelectorAll('input').forEach(x=>x.checked=widgets.includes(x.value));
  const [sales,trade,orders,costs,valuations,products]=await Promise.all([query('cmc_sales'),query('cmc_trades'),query('cmc62_orders'),query('cmc_costs'),query('cmc61_valuations'),query('cmc61_products')]);
  const sc=sales.filter(x=>!x.cancelled_at),tr=trade.filter(x=>!x.cancelled_at),active=orders.filter(x=>x.status!=='annullato'&&x.status!=='completato');
  const all=getCards();
  const split=splitCollectorAssets(all,costs,valuations,products);
  $('cmc62HubSplit').innerHTML=renderFinanceSplit(split);
  const values={cards:all.length,incoming:all.filter(x=>x.status==='In arrivo').length,orders:active.length,sales:euro(sc.reduce((s,x)=>s+num(x.quantity)*num(x.unit_price),0)),trades:euro(tr.reduce((s,x)=>s+num(x.cash_in)-num(x.cash_out)-num(x.fees),0)),profit:euro(sc.filter(x=>x.unit_cost!==null).reduce((s,x)=>s+num(x.quantity)*(num(x.unit_price)-num(x.unit_cost))-num(x.fees),0))};
  $('cmc62Widgets').innerHTML=widgets.map(k=>`<article><small>${esc(widgetLabels[k])}</small><strong>${esc(values[k])}</strong></article>`).join('');banner('cmc62HubStatus','Valori inventario e collezione separati. Le spese rappresentano soltanto costi noti delle giacenze attuali.');
 }catch(e){banner('cmc62HubStatus','Dashboard: '+e.message,true)}}
 $('cmc62SaveWidgets').onclick=async()=>{const v=[...$('cmc62WidgetChoices').querySelectorAll('input:checked')].map(x=>x.value);const r=await db.rpc('cmc62_save_preferences',{p_widgets:v});if(r.error)banner('cmc62HubStatus',r.error.message,true);else{widgets=v;refreshHub();banner('cmc62HubStatus','Preferenze salvate.')}};

 // — ORDINI WHATSAPP: monitoraggio, senza doppio aggiornamento stock / contabilità.
 body('orders').innerHTML=`<p class="cmc62-info"><strong>Importante:</strong> un ordine è una pratica da seguire. La prenotazione non blocca fisicamente le quantità e i pagamenti inseriti qui non vengono sommati agli incassi. Registra la vendita una sola volta dalla sezione Vendite.</p>
 <form id="cmc62OrderForm" class="cmc62-form"><input name="id" type="hidden"><label>Riferimento<input name="reference" maxlength="100" placeholder="ORD-001"></label><label>Cliente<input name="customer_name" required maxlength="160" placeholder="Nome cliente"></label><label>Contatto<input name="contact" maxlength="200" placeholder="Nome WhatsApp o recapito"></label><label>Canale<select name="channel"><option>WhatsApp</option><option>Email</option><option>Altro</option></select></label><label>Stato ordine<select name="status"><option value="nuovo">Nuovo</option><option value="riservato">Riservato (solo informativo)</option><option value="in_lavorazione">In lavorazione</option><option value="completato">Completato (vendita da registrare separatamente)</option><option value="annullato">Annullato</option></select></label><label>Pagamento<select name="payment_status"><option value="non_pagato">Non pagato</option><option value="parziale">Parziale</option><option value="pagato">Pagato</option><option value="rimborsato">Rimborsato</option></select></label><label>Spedizione<select name="shipping_status"><option value="da_preparare">Da preparare</option><option value="pronto">Pronto</option><option value="spedito">Spedito</option><option value="consegnato">Consegnato</option></select></label><label>Corriere<input name="shipping_carrier" maxlength="100"></label><label>Tracking<input name="tracking_code" maxlength="150"></label><label>Spedizione addebitata (€)<input type="number" step="0.01" min="0" name="shipping_charge" value="0"></label><label>Sconto (€)<input type="number" step="0.01" min="0" name="discount" value="0"></label><label>Spese stimate (€)<input type="number" step="0.01" min="0" name="fee_estimate" value="0"></label><label>Somma ricevuta (€) — solo promemoria<input type="number" step="0.01" min="0" name="amount_received" value="0"></label><label class="cmc62-full">Note<textarea name="notes" maxlength="4000" rows="2"></textarea></label><div class="cmc62-full"><h4>Carte nell'ordine</h4><div id="cmc62OrderLines"></div><button type="button" id="cmc62AddOrderLine">+ Aggiungi carta</button></div><div class="cmc62-full" id="cmc62OrderTotal"></div><div class="cmc62-actions cmc62-full"><button class="primary" type="submit">Salva ordine</button><button type="button" id="cmc62OrderReset">Nuovo ordine</button></div></form><p id="cmc62OrderStatus" role="status"></p><h4>Storico ordini</h4><button type="button" id="cmc62RefreshOrders">Aggiorna elenco</button><div id="cmc62OrderList"></div><h4>Storico della pratica aperta</h4><div id="cmc62OrderEvents"></div>`;
 const orderForm=$('cmc62OrderForm'),lineHost=$('cmc62OrderLines');
 function addLine(data={}){const row=document.createElement('div');row.className='cmc62-order-line';row.innerHTML=`<label>Carta<select name="card_id">${options()}</select></label><label>Copie<input type="number" name="quantity" step="1" min="1" max="100000" value="${Number.isSafeInteger(num(data.quantity))&&num(data.quantity)>0?num(data.quantity):1}"></label><label>Prezzo unitario (€)<input type="number" name="unit_price" step="0.01" min="0" value="${Number.isFinite(Number(data.unit_price))?Number(data.unit_price):0}"></label><button type="button" aria-label="Rimuovi riga">×</button>`;
  if(data.card_id)row.querySelector('select').value=data.card_id;row.querySelector('button').onclick=()=>{if(lineHost.children.length>1){row.remove();totalOrder()}};row.addEventListener('input',totalOrder);lineHost.append(row);totalOrder()}
 function orderLines(){return [...lineHost.children].map(x=>({card_id:x.querySelector('[name=card_id]').value,quantity:Number(x.querySelector('[name=quantity]').value),unit_price:Number(x.querySelector('[name=unit_price]').value)}))}
 function totalOrder(){const f=new FormData(orderForm);const subtotal=orderLines().reduce((s,x)=>s+num(x.quantity)*num(x.unit_price),0);$('cmc62OrderTotal').textContent=`Totale indicativo: ${euro(subtotal+num(f.get('shipping_charge'))-num(f.get('discount')))} (merce ${euro(subtotal)}) · non contabilizzato.`}
 function resetOrder(){orderForm.reset();orderForm.elements.id.value='';lineHost.replaceChildren();addLine();banner('cmc62OrderStatus','')}
 $('cmc62AddOrderLine').onclick=()=>addLine();$('cmc62OrderReset').onclick=resetOrder;orderForm.addEventListener('input',totalOrder);$('cmc62RefreshOrders').onclick=refreshOrders;resetOrder();
 orderForm.onsubmit=async e=>{e.preventDefault();const lines=orderLines();if(!lines.length||lines.some(x=>!x.card_id||!Number.isSafeInteger(x.quantity)||x.quantity<1||!Number.isFinite(x.unit_price)||x.unit_price<0)||new Set(lines.map(x=>x.card_id)).size!==lines.length){banner('cmc62OrderStatus','Controlla quantità, prezzi e righe duplicate.',true);return}
  if(get(orderForm,'status')==='annullato'){banner('cmc62OrderStatus','Per annullare un ordine esistente usa il pulsante Annulla nello storico.',true);return}
  const fields=['reference','customer_name','contact','channel','status','payment_status','shipping_status','shipping_carrier','tracking_code','notes'];const data=Object.fromEntries(fields.map(x=>[x,get(orderForm,x)]));for(const k of ['shipping_charge','discount','fee_estimate','amount_received'])data[k]=Number(get(orderForm,k)||0);
  if(!confirm('Salvare la pratica? NON modificherà le quantità delle carte né registrerà una seconda vendita.'))return;
  const submit=orderForm.querySelector('[type=submit]');submit.disabled=true;
  const r=await db.rpc('cmc62_save_order',{p_id:get(orderForm,'id')||null,p_data:data,p_lines:lines});submit.disabled=false;
  if(r.error){banner('cmc62OrderStatus',r.error.message,true);return}resetOrder();banner('cmc62OrderStatus','Ordine salvato. Ricorda di registrare la vendita separatamente.');refreshOrders();
 };
 async function refreshOrders(){try{
  const [a,b]=await Promise.all([query('cmc62_orders','*',300,'created_at'),db.from('cmc62_order_lines').select('*').limit(3000)]);
  if(b.error)throw b.error;cacheOrders=a;cacheLines=b.data||[];
  const host=$('cmc62OrderList');host.replaceChildren();if(!a.length){host.textContent='Nessun ordine registrato.';return}
  for(const o of a){const lines=cacheLines.filter(x=>x.order_id===o.id),subtotal=lines.reduce((s,x)=>s+num(x.quantity)*num(x.unit_price),0);const el=document.createElement('article');el.className='cmc62-entry';
   el.innerHTML=`<strong>${esc(o.reference||'Ordine')} · ${esc(o.customer_name)}</strong><small>${esc(date(o.created_at))} · Stato ${esc(o.status)} · Pagamento ${esc(o.payment_status)} · Spedizione ${esc(o.shipping_status)}</small><p>${esc(lines.map(x=>`${x.quantity} × ${cardBy(x.card_id)?.name||'Carta'}`).join(' · '))}</p><p><b>${euro(subtotal+num(o.shipping_charge)-num(o.discount))}</b> · Promemoria ricevuto ${euro(o.amount_received)} · ${esc(o.shipping_carrier||'')} ${esc(o.tracking_code||'')}</p>`;
   const actions=document.createElement('div');actions.className='cmc62-actions';actions.append(button('Apri / modifica',()=>openOrder(o.id)));
   if(o.status!=='annullato')actions.append(button('Annulla pratica',()=>cancelOrder(o.id)));
   const w=button('Copia messaggio cliente',()=>{const text=`Ciemmeci Card — ordine ${o.reference||o.id}\nCiao ${o.customer_name}, aggiornamento: ${o.status}. Spedizione: ${o.shipping_status}${o.tracking_code?' — tracking '+o.tracking_code:''}`;navigator.clipboard?.writeText(text).then(()=>banner('cmc62OrderStatus','Messaggio copiato. Apri WhatsApp e incollalo.')).catch(()=>banner('cmc62OrderStatus','Impossibile copiare automaticamente: usa gli appunti manualmente.',true))});actions.append(w);el.append(actions);host.append(el)}
 }catch(e){banner('cmc62OrderStatus','Ordini: '+e.message,true)}}
 async function openOrder(id){const o=cacheOrders.find(x=>x.id===id);if(!o)return;orderForm.reset();for(const k of Object.keys(o))if(orderForm.elements[k]&&o[k]!==null)orderForm.elements[k].value=o[k];lineHost.replaceChildren();for(const l of cacheLines.filter(x=>x.order_id===id))addLine(l);if(!lineHost.children.length)addLine();totalOrder();orderForm.scrollIntoView({behavior:'smooth',block:'start'});banner('cmc62OrderStatus','Stai modificando un ordine esistente.');const events=await db.from('cmc62_order_events').select('*').eq('order_id',id).order('occurred_at',{ascending:false}).limit(150);const host=$('cmc62OrderEvents');host.replaceChildren();if(events.error){host.textContent=events.error.message;return}for(const ev of events.data||[]){const node=document.createElement('article');node.className='cmc62-move';node.textContent=`${date(ev.occurred_at)} · ${ev.event_type} · ${ev.description||''}`;host.append(node)} }
 async function cancelOrder(id){const reason=prompt('Motivo annullamento della pratica (non cambia l’inventario):','');if(reason===null)return;if(!confirm('Confermi? La pratica passerà ad Annullata, senza ripristinare stock o denaro.'))return;const r=await db.rpc('cmc62_cancel_order',{p_id:id,p_reason:reason});if(r.error)banner('cmc62OrderStatus',r.error.message,true);else{banner('cmc62OrderStatus','Pratica annullata.');await refreshOrders()}}

 // — SCHEDA STORICA INDIVIDUALE
 body('history').innerHTML=`<p class="cmc62-info">Provenienza, lotti, costo, posizione, vendite, log inventario e modifiche ai dati della carta. Gli eventi sono disponibili dal momento dell'installazione dei rispettivi aggiornamenti.</p><label>Seleziona carta<select id="cmc62CardChoice"></select></label><button type="button" id="cmc62RefreshCard">Aggiorna scheda</button><div id="cmc62CardHistory"></div><p id="cmc62CardStatus"></p>`;
 $('cmc62RefreshCard').onclick=refreshHistory;$('cmc62CardChoice').onchange=refreshHistory;
 async function refreshHistory(){const el=$('cmc62CardChoice'),id=el.value;const opt=options();if(el.options.length!==getCards().length){el.innerHTML=opt;if(id&&[...el.options].some(o=>o.value===id))el.value=id}
  const c=cardBy(el.value);if(!c){$('cmc62CardHistory').textContent='Seleziona una carta.';return}
  try{
   const req=[['cmc_costs','card_id'],['cmc61_valuations','card_id'],['cmc61_catalog_meta','card_id'],['cmc_card_archive','card_id'],['cmc61_lot_lines','card_id'],['cmc61_movements','card_id'],['cmc62_card_changes','card_id'],['cmc_sales','card_id'],['cmc61_grading','card_id'],['cmc_trades','card_id_out'],['cmc_trade_receipts','card_id'],['cmc_trade_outgoings','card_id']];
   const vals=await Promise.all(req.map(async([table,field])=>{const r=await db.from(table).select('*').eq(field,c.id).limit(300);return [table,r.error?[]:r.data,r.error?.message]}));const map=Object.fromEntries(vals.map(x=>[x[0],x[1]])),warnings=vals.filter(x=>x[2]).map(x=>x[0]);
   const co=map.cmc_costs?.[0],val=map.cmc61_valuations?.[0],meta=map.cmc61_catalog_meta?.[0],archive=map.cmc_card_archive?.[0];
   const events=[];
   for(const x of map.cmc61_movements||[])events.push({time:x.occurred_at,text:`${x.operation}: ${x.old_quantity??'—'} → ${x.new_quantity??'—'} (Δ ${x.delta??'—'}) ${x.notes||''}`});
   for(const x of map.cmc62_card_changes||[]){const d=x.changes||{};events.push({time:x.occurred_at,text:`Dati modificati: ${Object.keys(d.after||{}).filter(k=>JSON.stringify(d.after[k])!==JSON.stringify(d.before?.[k])).map(k=>`${k}: ${d.before?.[k]??'—'} → ${d.after[k]??'—'}`).join(' · ')}`})}
   for(const x of map.cmc61_lot_lines||[])events.push({time:null,text:`Lotto ${x.lot_id.slice(0,8)} · +${x.quantity} copie · costo assegnato ${euro(x.allocated_cost)}`});
   for(const x of map.cmc_sales||[])events.push({time:x.sold_at,text:`Vendita · ${x.quantity} copie · ${euro(x.unit_price)} cad. · ${x.cancelled_at?'ANNULLATA':'Attiva'}`});
   for(const x of map.cmc61_grading||[])events.push({time:x.created_at,text:`Grading ${x.company} · ${x.status} · ${x.grade||'non gradato'}`});
   for(const x of map.cmc_trades||[])events.push({time:x.created_at,text:`Scambio: carta ceduta ×${x.quantity_out} · ricevute: ${x.cards_in||'altre carte'} · ${x.cancelled_at?'ANNULLATO':'Attivo'}`});
   for(const x of map.cmc_trade_receipts||[])events.push({time:null,text:`Scambio: ricevute ${x.quantity} copie · operazione ${x.trade_id||'—'}`});
   for(const x of map.cmc_trade_outgoings||[])events.push({time:null,text:`Scambio: cedute ${x.quantity} copie · operazione ${x.trade_id||'—'}`});
   events.sort((a,b)=>new Date(b.time||0)-new Date(a.time||0));
   const wrapper=$('cmc62CardHistory');wrapper.innerHTML=`<article class="cmc62-card-hero"><h4>${esc(c.name)} · ${esc(c.card_number||'Senza codice')}</h4><p>${esc(c.set_name||'Set ignoto')} · ${esc(c.language||'')} · ${esc(c.cardmarket_condition||'Condizione non compilata')} · ${esc(c.status)}</p><div class="cmc62-kpis"><article><small>Copie</small><strong>${num(c.quantity)}</strong></article><article><small>Costo noto per copia</small><strong>${co?euro(co.unit_cost):'—'}</strong></article><article><small>Stima manuale / copia</small><strong>${val?euro(val.unit_value):'—'}</strong></article><article><small>Listino / copia</small><strong>${euro(c.price)}</strong></article></div><p><b>Posizione:</b> ${esc(meta?.storage_place||archive?.storage_place||'Non indicata')} · <b>Provenienza:</b> ${esc(archive?.provenance||archive?.source||'Non registrata')}</p></article><h4>Eventi della carta (${events.length})</h4><div class="cmc62-timeline">${events.slice(0,400).map(x=>`<article><time>${esc(date(x.time))}</time><span>${esc(x.text)}</span></article>`).join('')||'<p>Nessun evento storico disponibile.</p>'}</div>`;
   banner('cmc62CardStatus',warnings.length?'Alcune fonti non accessibili: '+warnings.join(', '):'Storico aggiornato. Gli eventi precedenti alle migrazioni non possono essere ricostruiti integralmente.',!!warnings.length);
  }catch(e){banner('cmc62CardStatus',e.message,true)}
 }

 // — REGISTRO E ANNULLAMENTI: riuso degli RPC server-side esistenti.
 body('ledger').innerHTML=`<p class="cmc62-info">Le quantità sono tracciate da SQL 11; prezzi e condizioni da SQL 12. Gli annullamenti di vendite/scambi e lotti utilizzano esclusivamente le funzioni atomiche già presenti. Un semplice aggiornamento manuale non può essere annullato alla cieca.</p><button id="cmc62RefreshLedger" type="button">Aggiorna registro</button><p id="cmc62LedgerStatus" role="status"></p><div id="cmc62CancelList"></div><h4>Movimenti inventario</h4><div id="cmc62MovementList"></div>`;
 $('cmc62RefreshLedger').onclick=refreshLedger;
 async function refreshLedger(){try{
  const [sales,trades,lots,moves,orders]=await Promise.all([query('cmc_sales','*',150,'sold_at'),query('cmc_trades','*',150),query('cmc61_lots','*',150),query('cmc61_movements','*',200,'occurred_at'),query('cmc62_orders','*',150)]);
  const items=[...sales.map(x=>({kind:'sale',id:x.id,t:x.sold_at,name:`Vendita ${x.card_name} ×${x.quantity}`,cancelled:!!x.cancelled_at})),...trades.map(x=>({kind:'trade',id:x.id,t:x.created_at,name:`Scambio ${x.card_name_out} → ${x.cards_in||'altre carte'}`,cancelled:!!x.cancelled_at})),...lots.map(x=>({kind:'lot',id:x.id,t:x.created_at,name:`Lotto ${x.title} · ${euro(x.total_cost)}`,cancelled:!!x.cancelled_at})),...orders.map(x=>({kind:'order',id:x.id,t:x.created_at,name:`Ordine ${x.reference||x.customer_name}`,cancelled:x.status==='annullato'}))].sort((a,b)=>new Date(b.t)-new Date(a.t));
  const host=$('cmc62CancelList');host.replaceChildren();for(const item of items.slice(0,180)){
   const row=document.createElement('article');row.className='cmc62-entry';row.innerHTML=`<strong>${esc(item.name)}</strong><small>${esc(date(item.t))} · ${item.cancelled?'ANNULLATA':'Attiva'}</small>`;
   if(!item.cancelled)row.append(button(item.kind==='order'?'Annulla pratica':'Annulla con ripristino controllato',()=>cancelItem(item)));host.append(row)
  }
  $('cmc62MovementList').innerHTML=moves.map(x=>`<div class="cmc62-move"><time>${esc(date(x.occurred_at))}</time><span>${esc(x.operation)} · ${esc(cardBy(x.card_id)?.name||x.notes||x.card_id||'prodotto')} · ${x.old_quantity??'—'} → ${x.new_quantity??'—'}</span></div>`).join('');
  banner('cmc62LedgerStatus',`Registro aggiornato · ${items.length} pratiche · ${moves.length} movimenti recenti.`);
 }catch(e){banner('cmc62LedgerStatus',e.message,true)}}
 async function cancelItem(item){if(!confirm(`Annullare «${item.name}»? Le quantità saranno ripristinate SOLO se le condizioni del database lo permettono. Ordini: nessun movimento stock.`))return;
  const reason=prompt('Motivo dell’annullamento:', 'Correzione amministrativa');if(reason===null)return;let r;
  if(item.kind==='lot')r=await db.rpc('cmc61_cancel_lot',{p_id:item.id,p_reason:reason});
  else if(item.kind==='order')r=await db.rpc('cmc62_cancel_order',{p_id:item.id,p_reason:reason});
  else r=await db.rpc('cmc_v6_cancel',{p_kind:item.kind,p_id:item.id,p_reason:reason});
  if(r.error)banner('cmc62LedgerStatus','Annullamento bloccato: '+r.error.message,true);else{await load();banner('cmc62LedgerStatus','Operazione annullata. Controlla ora inventario e contabilità.');refreshLedger()}
 }

 // — CONTABILITÀ: indici non sommati fra loro; nessun saldo bancario inventato.
 body('finance').innerHTML=`<p class="cmc62-info">Gli indicatori sotto non vanno sommati fra loro. Il costo delle giacenze è uno stato patrimoniale, i lotti sono acquisti storici; non rappresentano due costi aggiuntivi. Gli ordini sono esclusi dagli incassi per evitare duplicazioni con le vendite.</p><button type="button" id="cmc62RefreshFinance">Ricalcola</button><div class="cmc62-split-grid" id="cmc62FinanceSplit" aria-label="Riepilogo separato di inventario e collezione privata"></div><h4>Altri movimenti economici</h4><div class="cmc62-kpis" id="cmc62FinanceCards"></div><div id="cmc62FinanceExplain" class="cmc62-explain"></div><p id="cmc62FinanceStatus"></p>`;
 $('cmc62RefreshFinance').onclick=refreshFinance;
 async function refreshFinance(){try{
  const [costs,sales,trades,lots,valuations,products,grades]=await Promise.all([query('cmc_costs'),query('cmc_sales','*',1000,'sold_at'),query('cmc_trades','*',1000),query('cmc61_lots'),query('cmc61_valuations'),query('cmc61_products'),query('cmc61_grading')]);
  const activeSales=sales.filter(x=>!x.cancelled_at),activeTrades=trades.filter(x=>!x.cancelled_at),activeLots=lots.filter(x=>!x.cancelled_at);
  const split=splitCollectorAssets(getCards(),costs,valuations,products);
  const costsBy=new Map(costs.filter(x=>x.unit_cost!==null&&x.unit_cost!==undefined).map(x=>[x.card_id,num(x.unit_cost)]));
  const marketBy=new Map(valuations.filter(x=>x.unit_value!==null&&x.unit_value!==undefined).map(x=>[x.card_id,num(x.unit_value)]));
  const commercial=getCards().filter(x=>x.status!=='Non in vendita'&&x.status!=='In arrivo');
  const sum=(arr,key)=>arr.reduce((s,x)=>s+num(key(x)),0);
  $('cmc62FinanceSplit').innerHTML=renderFinanceSplit(split);
  const saleGross=sum(activeSales,x=>num(x.quantity)*num(x.unit_price)),saleFees=sum(activeSales,x=>num(x.fees));
  const knownSales=activeSales.filter(x=>x.unit_cost!==null&&x.unit_cost!==undefined);
  const realizedMargin=sum(knownSales,x=>num(x.quantity)*(num(x.unit_price)-num(x.unit_cost))-num(x.fees));
  const cashin=sum(activeTrades,x=>x.cash_in),cashout=sum(activeTrades,x=>x.cash_out),tradeFees=sum(activeTrades,x=>x.fees);
  const lotCost=sum(activeLots,x=>x.total_cost);
  const realizedNet=saleGross-saleFees+cashin-cashout-tradeFees-lotCost;
  const estimatedGain=sum(commercial.filter(x=>costsBy.has(x.id)),x=>num(x.quantity)*(num(marketBy.get(x.id)??x.price)-costsBy.get(x.id)));
  const gradeExpenses=sum(grades.filter(x=>x.status!=='cancelled'),x=>num(x.grading_fee)+num(x.shipping_fee));
  const arr=[['Acquisti registrati in lotti',lotCost,'Solo lotti tracciati; esclusi quelli annullati.'],['Incassi vendite registrate',saleGross,'Esclusi gli ordini e gli scambi.'],['Spese vendite',saleFees,'Spese applicate alle vendite registrate.'],['Conguagli ricevuti',cashin,'Non equivalgono a profitto.'],['Conguagli pagati + spese',cashout+tradeFees,'Non sommarli nuovamente al costo delle carte ricevute.'],['Saldo flussi registrati',realizedNet,'Parziale: vendite e lotti tracciati, senza movimenti bancari pregressi.'],['Margine vendite con costo noto',realizedMargin,`${activeSales.length-knownSales.length} vendite senza costo noto; profitto parziale.`],['Potenziale su carte con costo noto',estimatedGain,'Differenza non realizzata tra stima/listino e costo di carico.'],['Spese grading annotate',gradeExpenses,'Informative; NON sommate due volte alle spese lotti.'],['Valore carte in arrivo',split.incoming.value,'Separato dal magazzino e dalla collezione personale.']];
  $('cmc62FinanceCards').innerHTML=arr.map(([k,v,info])=>`<article title="${esc(info)}"><small>${esc(k)}</small><strong>${euro(v)}</strong><p>${esc(info)}</p></article>`).join('');
  $('cmc62FinanceExplain').textContent='Inventario e collezione privata sono separati per disponibilità: carte Non in vendita e sigillati personali solo nella collezione; carte In arrivo a parte. I valori sono stime da quotazione manuale o listino; le spese indicano il costo noto delle copie attualmente possedute, non la spesa storica totale. Eventuali copie senza costo registrato rendono il dato parziale. Lotti e conguagli NON si aggiungono di nuovo al costo delle giacenze. Il saldo flussi non rappresenta il saldo bancario reale.';
  banner('cmc62FinanceStatus','Contabilità ricalcolata. Operazioni annullate escluse.');
 }catch(e){banner('cmc62FinanceStatus',e.message,true)}}

 // — ASPETTO, IMPOSTAZIONI E BACKUP. WhatsApp e testi esistenti restano nella schermata 6.1.
 body('design').innerHTML=`<p class="cmc62-info">Puoi cambiare accento, banner, footer e visibilità della Collezione personale. WhatsApp, testo del titolo, sottotitolo e categorie sono già modificabili nella sezione Impostazioni sito 6.1: non duplichiamo la configurazione.</p><button id="cmc62OpenOldSettings" type="button">Apri WhatsApp, homepage e categorie</button><form id="cmc62DisplayForm" class="cmc62-form"><label>Accento grafico<input type="color" name="accent_color" value="#e0bd79"></label><label>Scritta sopra titolo homepage<input name="hero_eyebrow" maxlength="120"></label><label>Messaggio promozionale (facoltativo)<input name="promo_text" maxlength="160" placeholder="Spedizioni, novità…"></label><label>Testo footer<input name="footer_note" maxlength="250"></label><label class="cmc62-check"><input type="checkbox" name="show_personal" checked> Mostra accesso alla Collezione personale</label><button class="primary" type="submit">Salva aspetto</button></form><p id="cmc62DisplayStatus"></p><hr><h4>Esporta i dati aggiunti con la versione 6.2</h4><p>Il backup completo della 6.1 rimane utilizzabile, ma non comprende queste nuove tabelle; esportale a parte.</p><button id="cmc62ExportExtra" type="button">Esporta ordini, storico e impostazioni 6.2</button><p id="cmc62ExportStatus"></p>`;
 $('cmc62OpenOldSettings').onclick=()=>root.querySelector('[data-cmc61="settings"]')?.click();
 const appearance=$('cmc62DisplayForm');
 async function refreshDesign(){const r=await db.from('cmc62_display_settings').select('*').eq('id',1).maybeSingle();if(r.error){banner('cmc62DisplayStatus',r.error.message,true);return}const v={...publicTheme,...r.data};for(const k of ['accent_color','hero_eyebrow','promo_text','footer_note'])appearance.elements[k].value=v[k]||'';appearance.elements.show_personal.checked=v.show_personal!==false}
 appearance.onsubmit=async e=>{e.preventDefault();const data={accent_color:get(appearance,'accent_color'),hero_eyebrow:get(appearance,'hero_eyebrow'),promo_text:get(appearance,'promo_text'),footer_note:get(appearance,'footer_note'),show_personal:appearance.elements.show_personal.checked};const r=await db.rpc('cmc62_save_display',{p_data:data});if(r.error)banner('cmc62DisplayStatus',r.error.message,true);else{banner('cmc62DisplayStatus','Aspetto salvato. Ricarica il sito per vedere tutte le modifiche.');initPublic62({db})}};
 $('cmc62ExportExtra').onclick=async()=>{const tables={};try{for(const t of ['cmc62_orders','cmc62_order_lines','cmc62_order_events','cmc62_card_changes','cmc62_admin_preferences','cmc62_display_settings']){let res=[],offset=0;while(true){const r=await db.from(t).select('*').range(offset,offset+499);if(r.error)throw r.error;res.push(...(r.data||[]));if((r.data||[]).length<500)break;offset+=500;}tables[t]=res}
   const blob=new Blob([JSON.stringify({version:'6.2',created_at:new Date().toISOString(),tables},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='ciemmeci-v6-2-ordini-storico-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);banner('cmc62ExportStatus','Dati 6.2 esportati. Conservali insieme al backup completo 6.1.');
 }catch(e){banner('cmc62ExportStatus',e.message,true)}};

 // Un login/logout non deve far apparire dati economici fuori dall'area amministratore.
 new MutationObserver(()=>{if(!manage.hidden)go('hub')}).observe(manage,{attributes:true,attributeFilter:['hidden']});
 if(!manage.hidden)go('hub');
}
