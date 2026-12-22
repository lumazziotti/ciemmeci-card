// Ciemmeci Card 5.0 — UI improvements and owner-only action reversal.
export function initV5({db,$,getCards,openDetail,esc,money,load}){
 const WA=()=>window.CMC_SETTINGS?.whatsapp||'393496940260';
 const stock=c=>c.status==='Disponibile'&&Number(c.quantity)>0;
 let lastDetail='';
 const contact=(c,type)=>{
  const quantity=c.card_number?' · '+c.card_number:'';
  const head=`Ciao! Vorrei ${type==='trade'?'proporre uno scambio per':'fare un’offerta per'} ${c.name}${quantity} (${c.set_name||'Set non indicato'}).`;
  const suffix=type==='trade'?`\nCarta/e che propongo:\nConguaglio in entrata/uscita:\nCondizioni:`:`\nLa mia offerta è: € \nEventuali note:`;
  window.open('https://wa.me/'+encodeURIComponent(WA())+'?text='+encodeURIComponent(head+suffix),'_blank','noopener,noreferrer');
 };
 // A detail dialog is rebuilt by app.js; augment without altering its existing photo/zoom handlers.
 function enhanceDetail(){
  const dialog=$('detail'),id=dialog?.dataset.card;if(!id||!dialog.querySelector('.product-actions')||!dialog.querySelector('.v5-related'))return;
  if(id===lastDetail && dialog.querySelector('.v5-offer-actions'))return;lastDetail=id;
  const c=getCards().find(x=>x.id===id);if(!c)return;
  const actions=document.createElement('div');actions.className='v5-offer-actions';
  for(const [text,type] of [['Proponi un prezzo','offer'],['Proponi scambio','trade']]){
   const b=document.createElement('button');b.type='button';b.textContent=text;b.disabled=!stock(c);b.onclick=()=>contact(c,type);actions.append(b);
  }
  dialog.querySelector('.product-actions').before(actions);
  const related=getCards().filter(x=>x.visible&&x.id!==id&&(x.set_name===c.set_name||x.name===c.name)).slice(0,4);
  const host=dialog.querySelector('#v5Related');
  host.replaceChildren();if(!related.length){dialog.querySelector('.v5-related').hidden=true;return;}
  for(const item of related){const b=document.createElement('button');b.className='v5-mini';b.type='button';
   if(item.images?.[0]){const img=document.createElement('img');img.src=db.storage.from('card-images').getPublicUrl(item.images[0]).data.publicUrl;img.alt=item.name;b.append(img)}
   const name=document.createElement('div');name.textContent=item.name;const price=document.createElement('span');price.textContent=item.status==='Non in vendita'?'Collezione personale':money(item.price);b.append(name,price);b.onclick=()=>openDetail(item.id);host.append(b);
  }
 }
 new MutationObserver(enhanceDetail).observe($('detail'),{childList:true,subtree:false});enhanceDetail();
 // Share links have a card URL that the existing app.js already resolves.
 const originalTitle=document.title;
 new MutationObserver(()=>{const id=$('detail')?.dataset.card;const c=getCards().find(x=>x.id===id);if(!c)return;document.title=c.name+' · '+(c.set_name||'Pokémon')+' | Ciemmeci Card';
  let desc=document.querySelector('meta[name="description"]');if(desc)desc.content=`${c.name} ${c.card_number||''} · ${c.set_name||''} · ${c.cardmarket_condition||'Non valutata'}. Fotografie e condizioni reali su Ciemmeci Card.`;
 }).observe($('detail'),{attributes:true,attributeFilter:['data-card']});
 // Dynamic active-filter chips, with remove-by-click.
 const filterFields=['collectionMode','eraFilter','setFilter','langFilter','condFilter','varFilter','editionFilter','statusFilter','numberFilter','yearMin','yearMax','gradingFilter','min','max'];
 const chips=$('v5ActiveFilters');
 function updateChips(){if(!chips)return;chips.replaceChildren();for(const id of filterFields){const el=$(id);if(!el?.value||el.value==='all')continue;const b=document.createElement('button');b.type='button';
  const label=el.options?.[el.selectedIndex]?.textContent||el.value;b.textContent=(el.getAttribute('aria-label')||id.replace('Filter',''))+': '+label+' ×';
  b.onclick=()=>{el.value=(id==='collectionMode'?'all':'');el.dispatchEvent(new Event('input',{bubbles:true}));updateChips()};chips.append(b);
 }}
 $('filters')?.addEventListener('change',updateChips);$('filters')?.addEventListener('input',updateChips);$('resetFilters')?.addEventListener('click',()=>setTimeout(updateChips,0));
 $('v5FilterToggle')?.addEventListener('click',()=>{const active=document.body.classList.toggle('v5-mobile-filters');$('v5FilterToggle').setAttribute('aria-expanded',String(active))});
 // Render owner history. Cancelling updates stock and marks the record. Archiving only hides it.
 let busy=false;
 async function renderOperations(){const host=$('v5Operations');if(!host||$('manage').hidden)return;
  const [sr,tr,mr]=await Promise.all([db.from('cmc_sales').select('*').order('sold_at',{ascending:false}).limit(150),db.from('cmc_trades').select('*').order('created_at',{ascending:false}).limit(150),db.from('cmc_trade_outgoings').select('trade_id,card_name,quantity').limit(2000)]);
  if(sr.error||tr.error){host.textContent='Operazioni non disponibili: '+(sr.error?.message||tr.error?.message);return}
  const outMap=new Map();for(const line of mr.data||[]){const group=outMap.get(line.trade_id)||[];group.push(`${line.quantity} × ${line.card_name}`);outMap.set(line.trade_id,group)}
  const all=[...(sr.data||[]).map(x=>({...x,kind:'sale',date:x.sold_at,desc:`Vendita · ${x.quantity} × ${x.card_name} · ${money(Number(x.quantity)*Number(x.unit_price))}`})),...(tr.data||[]).map(x=>({...x,kind:'trade',date:x.created_at,desc:`Scambio · cedute: ${outMap.get(x.id)?.join('; ')||`${x.quantity_out} × ${x.card_name_out}`} · ricevute: ${x.cards_in}`}))].filter(x=>!x.archived_at).sort((a,b)=>new Date(b.date)-new Date(a.date));
  host.replaceChildren();if(!all.length){host.textContent='Nessuna operazione da mostrare.';return}
  const status=document.createElement('p');status.className='v5-admin-status';status.setAttribute('role','status');host.append(status);
  for(const op of all){const row=document.createElement('div');row.className='v5-op-row'+(op.cancelled_at?' v5-cancelled':'');const main=document.createElement('div');
   const label=document.createElement('strong');label.textContent=op.desc;const small=document.createElement('small');small.textContent=new Date(op.date).toLocaleDateString('it-IT')+(op.cancelled_at?' · ANNULLATA':' · Attiva');main.append(label,small);
   const actions=document.createElement('div');actions.className='v5-op-actions';const b=document.createElement('button');b.type='button';b.className=op.cancelled_at?'danger':'warn';b.textContent=op.cancelled_at?'Nascondi dallo storico':'Annulla operazione';
   b.onclick=async()=>{if(busy)return;const archive=!!op.cancelled_at;
    const question=archive?'Nascondere questa operazione già annullata dallo storico? Rimarrà registrata nel database.':'Annullare questa operazione? Il database tenterà il ripristino atomico del magazzino; se le carte ricevute non sono più disponibili, l’annullamento sarà bloccato.';
    if(!confirm(question))return;let reason='';if(!archive){reason=prompt('Motivo dell’annullamento (facoltativo):','')??'';if(reason.length>500)return alert('Massimo 500 caratteri')}
    busy=true;b.disabled=true;const query=archive?db.rpc('cmc_v5_archive',{p_kind:op.kind,p_id:op.id}):db.rpc('cmc_v6_cancel',{p_kind:op.kind,p_id:op.id,p_reason:reason});
    const result=await query;busy=false;if(result.error){status.textContent='Operazione non eseguita: '+result.error.message;alert(result.error.message);b.disabled=false;return}
    await load();await renderOperations();};actions.append(b);row.append(main,actions);host.append(row);
  }
 }
 // Admin section is shown only when authenticated, so fetch private data only after login.
 new MutationObserver(()=>{if(!$('manage').hidden)renderOperations()}).observe($('manage'),{attributes:true,attributeFilter:['hidden']});
 let refreshHandle;
 $('adminBtn')?.addEventListener('click',()=>{clearTimeout(refreshHandle);refreshHandle=setTimeout(renderOperations,500)});
 // Reload after an operation is recorded, but never poll or repeatedly request data.
 $('v4Panel')?.addEventListener('submit',()=>setTimeout(renderOperations,1400));
 $('inventory')?.addEventListener('click',e=>{if(e.target.closest('[data-sale],[data-trade]'))setTimeout(renderOperations,1400)});
 updateChips();
}
