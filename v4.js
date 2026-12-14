export function marketSetCode(setName){
  const set=String(setName||'').trim();
  const normalized=set.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const known={
   'set base':'bs','base set':'bs','base':'bs',
   'base set 2':'bs2','set base 2':'bs2',
   'jungle':'ju','fossil':'fo','team rocket':'tr',
   'neo genesis':'ng','neo discovery':'nd','neo revelation':'nr','neo destiny':'n4',
   'expedition':'exp','expedition base set':'exp','aquapolis':'aq','skyridge':'sk',
   'ex specie delta':'ds','ex delta species':'ds'
  };
  if(known[normalized])return known[normalized];
  // Avoid guessing set codes for unknown expansions: retain the original set name.
  return set;
 }
export function marketLink(c){
  const number=String(c.card_number||'').trim().split('/')[0].trim();
  const term=[c.name,marketSetCode(c.set_name),number].filter(Boolean).join(' ');
  return 'https://www.cardmarket.com/it/Pokemon/Products/Search?searchString='+encodeURIComponent(term);
 }

// Ciemmeci Card 4.0: private, owner-only management extensions.
export function filterV4(c,$){
 const value=id=>$(id)?.value?.trim()||'';
 const num=value('numberFilter').toLocaleLowerCase();
 const yr=Number(c.release_year)||0;
 return (!num||String(c.card_number||'').toLocaleLowerCase().includes(num))
  &&(!value('yearMin')||(yr>0&&yr>=Number(value('yearMin'))))
  &&(!value('yearMax')||(yr>0&&yr<=Number(value('yearMax'))))
  &&(!value('gradingFilter')||(value('gradingFilter')==='graded'?!!c.graded:!c.graded));
}
export function createV4({db,$,getCards,load,form,money,esc,uid}){
 const panel=$('v4Panel');let data={costs:{},sales:[],trades:[]},receipts=[],market=[],listings=[];
 const notify=(s)=>{$('msg').textContent=s};
 const numeric=v=>{const n=Number(String(v??'').replace(',','.'));return Number.isFinite(n)?n:NaN};
 const costFor=id=>data.costs[id];
 const cardById=id=>getCards().find(x=>x.id===id);
 const date=x=>{try{return new Date(x).toLocaleDateString('it-IT')}catch{return '—'}};
 const make=(tag,cls,content)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(content!==undefined)el.textContent=content;return el};
 const valueOf=(form,name)=>form.elements.namedItem(name)?.value?.trim()||'';
 const options=(arr,selected='')=>arr.map(x=>`<option value="${esc(x.id)}" ${String(x.id)===String(selected)?'selected':''}>${esc(x.label)}</option>`).join('');
 const cardOptions=()=>options([{id:'',label:'Scegli una carta…'},...getCards().map(c=>({id:c.id,label:`${c.name} • ${c.set_name} • ${c.card_number} • ${c.quantity} pz`}))]);
 // Cardmarket query: card name + short set identifier + card number (before "/").
 function listingDraft(c){
  const condition={Mint:'nuovo/come nuovo','Near Mint':'ottime condizioni','Slightly Played':'buone condizioni','Moderately Played':'segni di utilizzo','Played':'condizioni vissute','Poor':'condizioni molto usurate'}[c.condition]||c.condition;
  const title=[c.name,c.set_name,c.card_number,c.variant,c.edition].filter(Boolean).join(' · ').slice(0,100);
  const text=`Carta Pokémon originale: ${c.name}\nEspansione: ${c.set_name||'—'}\nNumero: ${c.card_number||'—'}\nLingua: ${c.language||'—'}\nCondizione dichiarata: ${c.condition||'—'} (${condition})\nVariante: ${c.variant||'Normale'}\n${c.edition?'Edizione: '+c.edition+'\n':''}${c.graded?'Grading: '+(c.grading_company||'')+' '+(c.grade||'')+'\n':''}Prezzo richiesto: ${money(c.price)}\n${c.description?'Difetti e dettagli: '+c.description+'\n':''}Fotografie reali fronte e retro. Controlla attentamente le condizioni dalle immagini prima dell'acquisto.`;
  return {title,description:text};
 }
 function downloadText(filename,text){const blob=new Blob(['\ufeff'+text],{type:'text/plain;charset=utf-8'}),href=URL.createObjectURL(blob),a=make('a');a.href=href;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(href),3000)}
 function exportDetailed(){
  const rows=[['TIPO','DATA','CARTA','QTA','ENTRATE €','USCITE €','COSTO NOTO €','SPESE €','NOTE'],
  ...data.sales.map(s=>['Vendita',s.sold_at,s.card_name,s.quantity,Number(s.quantity)*Number(s.unit_price),0,s.unit_cost===null?'':Number(s.quantity)*Number(s.unit_cost),s.fees,'']),
  ...data.trades.map(t=>['Scambio',t.created_at,t.card_name_out,t.quantity_out,t.cash_in,t.cash_out,'',t.fees,`Ricevute: ${t.cards_in}; ${t.notes||''}`]),
  ...receipts.map(r=>['Entrata carta',r.created_at,r.card_name,r.quantity,0,0,r.unit_cost??'',0,r.card_id?'In inventario':'Da catalogare'])];
  const csv=rows.map(row=>row.map(v=>'"'+String(v??'').replace(/^[=+\-@\t\r]/,"'$&").replaceAll('"','""')+'"').join(';')).join('\r\n');downloadText('ciemmeci-v4-movimenti.csv',csv);
 }
 async function queryOptional(table,order='created_at'){
  const r=await db.from(table).select('*').order(order,{ascending:false}).limit(1500);
  if(r.error){return {rows:[],error:r.error.message}}return {rows:r.data||[],error:null};
 }
 async function refresh(next){if($('manage').hidden)return;data=next;
  const [rec,mar,lst]=await Promise.all([queryOptional('cmc_trade_receipts'),queryOptional('cmc_market_refs','updated_at'),queryOptional('cmc_vinted_listings','updated_at')]);
  receipts=rec.rows;market=mar.rows;listings=lst.rows;
  const cardList=getCards();const validCost=cardList.filter(c=>Number(c.quantity)>0&&costFor(c.id)!==undefined);
  const stockCost=validCost.reduce((s,c)=>s+Number(c.quantity)*Number(costFor(c.id)),0);
  const missingCost=cardList.filter(c=>Number(c.quantity)>0&&costFor(c.id)===undefined);
  const grossSales=data.sales.reduce((s,x)=>s+Number(x.quantity)*Number(x.unit_price),0);
  const cashIn=data.trades.reduce((s,x)=>s+Number(x.cash_in),0),cashOut=data.trades.reduce((s,x)=>s+Number(x.cash_out),0);
  const totalFees=data.sales.reduce((s,x)=>s+Number(x.fees),0)+data.trades.reduce((s,x)=>s+Number(x.fees),0);
  const known=data.sales.filter(x=>x.unit_cost!==null);
  const margin=known.reduce((s,x)=>s+Number(x.quantity)*(Number(x.unit_price)-Number(x.unit_cost))-Number(x.fees),0);
  const now=new Date();const recentMonths=Array.from({length:6},(_,i)=>{const d=new Date(now.getFullYear(),now.getMonth()-5+i,1);const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');return {key,label:d.toLocaleDateString('it-IT',{month:'short'}),amount:data.sales.filter(x=>String(x.sold_at||'').startsWith(key)).reduce((v,x)=>v+Number(x.quantity)*Number(x.unit_price),0)}});
  const maxMonth=Math.max(...recentMonths.map(x=>x.amount),1);
  const monthlyBars=recentMonths.map(x=>`<div class="v5-month"><div style="height:${Math.max(4,Math.round(100*x.amount/maxMonth))}%" title="${esc(x.label)}: ${money(x.amount)}"></div><span>${esc(x.label)}</span></div>`).join('');
  const inStock=cardList.filter(c=>Number(c.quantity)>0),stockRetail=inStock.reduce((v,c)=>v+Number(c.quantity)*Number(c.price),0),stockCopies=inStock.reduce((v,c)=>v+Number(c.quantity),0);
  panel.innerHTML=`<div class="v4-top"><h3>Dashboard Ciemmeci 5.0</h3><span>Privata · solo amministratore</span></div>
   <div class="v4-kpis"><div><small>Capitale noto (stock + conguagli pagati)</small><strong>${money(stockCost+cashOut)}</strong></div><div><small>Incassi (vendite + conguagli ricevuti)</small><strong>${money(grossSales+cashIn)}</strong></div><div><small>Risultato monetario parziale*</small><strong>${money(margin+cashIn-cashOut-data.trades.reduce((s,x)=>s+Number(x.fees),0))}</strong></div><div><small>Margine sole vendite con costo noto</small><strong>${money(margin)}</strong></div><div><small>Conguagli pagati</small><strong>${money(cashOut)}</strong></div><div><small>Flusso netto registrato*</small><strong>${money(grossSales+cashIn-cashOut-totalFees)}</strong></div></div>
   <div class="v5-extra-kpis"><div><small>Copie in magazzino</small><strong>${stockCopies}</strong></div><div><small>Valore richiesto in catalogo</small><strong>${money(stockRetail)}</strong></div><div><small>Vendite registrate</small><strong>${data.sales.length}</strong></div><div><small>Permute registrate</small><strong>${data.trades.length}</strong></div></div><h4>Incassi vendite · ultimi sei mesi</h4><div class="v5-month-chart" aria-label="Grafico incassi mensili">${monthlyBars}</div>
   <p class="v4-note">* Il risultato monetario parziale non è profitto delle permute: il valore delle carte ricevute/cedute non è incluso nel margine. Il capitale noto somma costo dello stock e conguagli pagati: se i conguagli sono già nel costo unitario registrato, potrebbero essere conteggiati due volte. Il flusso non è utile netto né saldo bancario. ${missingCost.length} schede con costo sconosciuto. Sono escluse le operazioni annullate.</p>
   <div class="v4-actions"><button type="button" id="v4Export">Esporta movimenti CSV</button><button type="button" id="v4Refresh">Aggiorna dashboard</button></div>
   <h3>Registra scambio avanzato</h3><p>Le carte ricevute già in catalogo vengono caricate automaticamente. Le nuove vengono messe in coda per la catalogazione.</p>
   <form id="v4Trade" class="v4-form"><label>Carta ceduta<select name="out" required>${cardOptions()}</select></label><label>Quantità ceduta<input name="qty" type="number" min="1" value="1" required></label>
   <label>Carta ricevuta (se già nel catalogo)<select name="in_id">${options([{id:'',label:'Nuova carta da catalogare'},...cardList.map(c=>({id:c.id,label:`${c.name} • ${c.set_name} • ${c.card_number}`}))])}</select></label>
   <label>Nome carta ricevuta<input name="in_name" placeholder="es. Umbreon"></label><label>Set carta ricevuta<input name="in_set" placeholder="es. EX Specie Delta"></label><label>Numero carta ricevuta<input name="in_number" placeholder="es. 17/113"></label>
   <label>Quantità ricevuta<input name="in_qty" type="number" min="1" value="1" required></label><label>Valore stimato totale delle carte ricevute (€)<input name="in_value" type="number" min="0" step="0.01" value="0" required></label>
   <label>Denaro ricevuto (€)<input name="cash_in" type="number" min="0" step="0.01" value="0" required></label><label>Denaro pagato (€)<input name="cash_out" type="number" min="0" step="0.01" value="0" required></label><label>Spese (€)<input name="fees" type="number" min="0" step="0.01" value="0" required></label><label>Note<input name="notes" maxlength="500" placeholder="Condizioni, accordi…"></label>
   <button class="primary" type="submit">Registra scambio con inventario</button></form><p id="v4TradeMsg" role="status"></p>
   <h3>Carte ricevute da catalogare</h3><div id="v4Receipts"></div>${rec.error?`<p class="v4-note">Configurazione richiesta: esegui 05-upgrade-v4.sql (${esc(rec.error)})</p>`:''}
   <h3>Prezzi di riferimento Cardmarket</h3><p>Ricerca esterna e prezzo di riferimento <b>inserito manualmente</b>; nessuno scraping o prezzo live automatico.</p><div id="v4Market"></div>${mar.error?`<p class="v4-note">Configurazione richiesta: esegui 05-upgrade-v4.sql (${esc(mar.error)})</p>`:''}
   <h3>Annunci Vinted</h3><p>Bozze pronte da copiare, fotografie originali e link all'annuncio. La pubblicazione avviene manualmente su Vinted.</p><div id="v4Vinted"></div>${lst.error?`<p class="v4-note">Configurazione richiesta: esegui 05-upgrade-v4.sql (${esc(lst.error)})</p>`:''}`;
  $('v4Export').onclick=exportDetailed;
  $('v4Refresh').onclick=()=>refresh(data);
  $('v4Trade').onsubmit=trade;
  $('v4Trade').elements.in_id.onchange=e=>{const c=cardById(e.target.value);if(c){for(const [k,v] of [['in_name',c.name],['in_set',c.set_name],['in_number',c.card_number]])$('v4Trade').elements[k].value=v||''}};
  renderReceipts();renderMarket();renderVinted();
 }
 async function trade(e){e.preventDefault();const f=e.currentTarget,btn=f.querySelector('[type=submit]');const out=cardById(valueOf(f,'out')),into=cardById(valueOf(f,'in_id'));
  const qty=numeric(valueOf(f,'qty')),inq=numeric(valueOf(f,'in_qty'));
  const v=numeric(valueOf(f,'in_value')),ci=numeric(valueOf(f,'cash_in')),co=numeric(valueOf(f,'cash_out')),fees=numeric(valueOf(f,'fees'));
  const name=into?.name||valueOf(f,'in_name'),set=into?.set_name||valueOf(f,'in_set'),number=into?.card_number||valueOf(f,'in_number');
  if(!out||out.status==='In arrivo'||!Number.isInteger(qty)||qty<1||qty>out.quantity||!name||!Number.isInteger(inq)||inq<1||[v,ci,co,fees].some(x=>!Number.isFinite(x)||x<0)|| (into?.id===out.id))return notify('Verifica carta ceduta, ricevuta, quantità e importi.');
  if(!confirm(`Cedi ${qty} × ${out.name}, ricevi ${inq} × ${name}. Denaro ricevuto ${money(ci)}, pagato ${money(co)}. Confermi?`))return;
  btn.disabled=true;const r=await db.rpc('cmc_trade_v4',{p_out:out.id,p_qty:qty,p_in:into?.id||null,p_in_name:name,p_in_set:set,p_in_number:number,p_in_qty:inq,p_in_value:v,p_cash_in:ci,p_cash_out:co,p_fees:fees,p_notes:valueOf(f,'notes')});
  btn.disabled=false;if(r.error){notify('Scambio non registrato: '+r.error.message);return}notify('Scambio registrato: inventario aggiornato e ricevuta conservata.');await load();
 }
 function renderReceipts(){const h=$('v4Receipts');if(!h)return;const activeTradeIds=new Set(data.trades.map(x=>x.id));const pending=receipts.filter(r=>!r.card_id&&activeTradeIds.has(r.trade_id));
  h.innerHTML=pending.length?pending.map(r=>`<div class="v4-item"><span>${esc(r.card_name)} · ${esc(r.set_name||'Set non indicato')} · ${esc(r.card_number||'')} · ${r.quantity} pz · valore ${money(r.estimated_value)}</span><button type="button" data-catalog="${esc(r.id)}">Precompila scheda</button><button type="button" data-linked="${esc(r.id)}">Collega a carta esistente</button></div>`).join(''):'<p>Nessuna carta ricevuta in attesa di catalogazione.</p>';
  h.querySelectorAll('[data-catalog]').forEach(b=>b.onclick=()=>{const r=receipts.find(x=>x.id===b.dataset.catalog);form({name:r.card_name,set_name:r.set_name,card_number:r.card_number,price:r.estimated_value/Math.max(1,r.quantity),quantity:r.quantity,status:'Disponibile',visible:false});$('editor').scrollIntoView({behavior:'smooth'});notify('Completa le informazioni e salva. Ricorda di associare la ricevuta alla carta dopo il salvataggio, usando «Collega a carta esistente».')});
  h.querySelectorAll('[data-linked]').forEach(b=>b.onclick=async()=>{const r=receipts.find(x=>x.id===b.dataset.linked);const id=prompt('Inserisci l’ID della scheda carta appena creata per collegarla alla ricevuta. La quantità NON sarà incrementata:', '');if(!id)return;const c=cardById(id.trim());if(!c)return alert('ID non trovato nel catalogo.');if(!confirm(`Collegare la ricevuta di ${r.quantity} × ${r.card_name} a ${c.name}? Nessun aggiornamento quantità.`))return;const x=await db.from('cmc_trade_receipts').update({card_id:c.id}).eq('id',r.id).is('card_id',null);if(x.error)alert(x.error.message);else await refresh(data)});
 }
 function renderMarket(){const h=$('v4Market');if(!h)return;
  h.innerHTML=`<div class="v4-list">${getCards().map(c=>{const ref=market.find(m=>m.card_id===c.id);return `<div class="v4-item"><span>${esc(c.name)} · ${esc(c.language)} · ${esc(c.condition)} · <b>${money(c.price)}</b>${ref?` · Rif. manuale: ${money(ref.reference_price)}`:''}</span><div><a href="${esc(marketLink(c))}" target="_blank" rel="noopener noreferrer">Cerca su Cardmarket</a> <button type="button" data-market="${esc(c.id)}">Registra riferimento</button></div></div>`}).join('')}</div>`;
  h.querySelectorAll('[data-market]').forEach(b=>b.onclick=async()=>{const c=cardById(b.dataset.market),current=market.find(m=>m.card_id===c.id),v=prompt('Prezzo di riferimento verificato manualmente su Cardmarket (€):',current?.reference_price??'');if(v===null)return;const n=numeric(v);if(!Number.isFinite(n)||n<0)return alert('Prezzo non valido');const r=await db.from('cmc_market_refs').upsert({card_id:c.id,reference_price:n},{onConflict:'card_id'});if(r.error)alert(r.error.message);else await refresh(data)});
 }
 function renderVinted(){const h=$('v4Vinted');if(!h)return;
  h.innerHTML=`<div class="v4-list">${getCards().filter(c=>c.quantity>0&&c.status!=='In arrivo').map(c=>{const l=listings.find(x=>x.card_id===c.id);return `<div class="v4-item"><span>${esc(c.name)} · ${money(c.price)} · ${l?esc(l.status):'Da preparare'}</span><div><button type="button" data-draft="${esc(c.id)}">Prepara annuncio</button><button type="button" data-listing="${esc(c.id)}">Registra link</button>${l?.url?` <a href="${esc(l.url)}" rel="noopener noreferrer" target="_blank">Apri annuncio</a>`:''}</div></div>`}).join('')}</div><dialog id="v4Draft"><button type="button" id="v4DraftClose">Chiudi</button><h3>Bozza annuncio Vinted</h3><label>Titolo<input id="v4Title" readonly></label><label>Descrizione<textarea id="v4Desc" rows="12" readonly></textarea></label><div id="v4Photos"></div><button type="button" id="v4Copy">Copia titolo e descrizione</button><button type="button" id="v4Download">Scarica testo</button></dialog>`;
  h.querySelectorAll('[data-draft]').forEach(b=>b.onclick=()=>{const c=cardById(b.dataset.draft),d=listingDraft(c);$('v4Title').value=d.title;$('v4Desc').value=d.description;const images=(c.images||[]).slice(0,2).filter(Boolean);$('v4Photos').innerHTML=images.map((p,i)=>{const u=db.storage.from('card-images').getPublicUrl(p).data.publicUrl;return `<a target="_blank" rel="noopener noreferrer" href="${esc(u)}">Apri foto ${i?'retro':'fronte'}</a>`}).join(' · ');$('v4Copy').onclick=async()=>{try{await navigator.clipboard.writeText(d.title+'\n\n'+d.description);notify('Bozza copiata.')}catch{alert('Seleziona e copia il testo manualmente.')}};$('v4Download').onclick=()=>downloadText('vinted-'+c.id.slice(0,8)+'.txt',d.title+'\n\n'+d.description);$('v4Draft').showModal()});
  h.querySelectorAll('[data-listing]').forEach(b=>b.onclick=async()=>{const id=b.dataset.listing,old=listings.find(x=>x.card_id===id);const url=prompt('URL annuncio Vinted (lascia vuoto per rimuovere):',old?.url||'');if(url===null)return;let norm=url.trim();if(norm){try{const u=new URL(norm);if(u.protocol!=='https:'||!/(^|\.)vinted\.[a-z.]+$/i.test(u.hostname))throw Error();norm=u.href}catch{return alert('Inserisci un link HTTPS ufficiale di Vinted.')}}const r=await db.from('cmc_vinted_listings').upsert({card_id:id,url:norm||null,status:norm?'Pubblicato':'Bozza',updated_at:new Date().toISOString()},{onConflict:'card_id'});if(r.error)alert(r.error.message);else await refresh(data)});
  $('v4DraftClose').onclick=()=>$('v4Draft').close();
 }
 $('resetFilters').onclick=()=>{for(const el of $('filters').querySelectorAll('input,select')){if(el.id==='sort')el.value='new';else el.value=''}$('collectionMode').value='all';$('filters').dispatchEvent(new Event('input',{bubbles:true}))};
 return {refresh};
}
