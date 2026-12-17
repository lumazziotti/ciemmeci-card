// Ciemmeci Card 5.1 — Scambi multipli. Every trade is one atomic Supabase RPC.
export function attachMultiTrade({db,$,getCards,load,money,esc,host}) {
  if (!host) return;
  const wrapper=document.createElement('section');wrapper.className='cmc-multi-trade';
  wrapper.innerHTML=`<h3>Scambi multipli 2.0</h3>
    <p>Aggiungi liberamente le carte che cedi e quelle che ricevi: 1 → 100, 100 → 1 o qualsiasi combinazione. Le carte già catalogate aggiornano automaticamente il magazzino; le nuove finiscono nelle carte da catalogare.</p>
    <form id="cmcMultiForm">
      <div class="cmc-multi-head"><h4>Carte che cedo</h4><button type="button" data-add="out">+ Aggiungi carta ceduta</button></div>
      <div id="cmcMultiOut" class="cmc-multi-rows"></div>
      <div class="cmc-multi-head"><h4>Carte che ricevo</h4><button type="button" data-add="in">+ Aggiungi carta ricevuta</button></div>
      <div id="cmcMultiIn" class="cmc-multi-rows"></div>
      <div class="cmc-multi-money">
      <label>Denaro ricevuto (€)<input name="cash_in" type="number" min="0" step="0.01" value="0" required></label>
      <label>Denaro pagato (€)<input name="cash_out" type="number" min="0" step="0.01" value="0" required></label>
      <label>Spese (€)<input name="fees" type="number" min="0" step="0.01" value="0" required></label>
      </div>
      <label>Note facoltative<input name="notes" maxlength="500" placeholder="Accordi, condizioni…"></label>
      <p class="cmc-multi-summary" id="cmcMultiSummary" aria-live="polite"></p>
      <button class="primary" type="submit">Registra scambio multiplo</button>
      <p id="cmcMultiMessage" role="status" aria-live="polite"></p>
    </form>`;
  // Remove the obsolete single-outgoing-card form, not its other admin features.
  const formerHeading=host.previousElementSibling;
  if(formerHeading?.tagName==='P')formerHeading.remove();
  const maybeTitle=host.previousElementSibling;
  if(maybeTitle?.tagName==='H3' && maybeTitle.textContent.includes('Registra scambio'))maybeTitle.remove();
  const message=$('v4TradeMsg');if(message)message.remove();
  host.replaceWith(wrapper);
  const form=wrapper.querySelector('#cmcMultiForm');
  const outBox=wrapper.querySelector('#cmcMultiOut');
  const inBox=wrapper.querySelector('#cmcMultiIn');
  const status=wrapper.querySelector('#cmcMultiMessage');
  const summary=wrapper.querySelector('#cmcMultiSummary');
  const cards=getCards();
  const opts=(side)=>`<option value="">${side==='out'?'Seleziona carta da cedere':'Nuova carta da catalogare'}</option>`+cards
    .filter(c=>side==='in'||(Number(c.quantity)>0 && !['Venduta','In arrivo'].includes(c.status)))
    .map(c=>`<option value="${esc(c.id)}">${esc(c.name)} · ${esc(c.set_name||'')} · ${esc(c.card_number||'')} (${Number(c.quantity)||0} pz)</option>`).join('');
  function add(side){
    const box=side==='out'?outBox:inBox;
    if(box.children.length>=300){status.textContent='Limite: 300 righe per lato.';return}
    const row=document.createElement('div');row.className='cmc-multi-row';row.dataset.side=side;
    row.innerHTML=`<label>${side==='out'?'Carta ceduta':'Carta già nel catalogo'}<select class="cmc-multi-card">${opts(side)}</select></label>
      <label>Quantità<input class="cmc-multi-qty" type="number" min="1" step="1" value="1" required></label>
      ${side==='in'?`<label class="cmc-multi-new">Nome nuova carta<input class="cmc-multi-name" maxlength="150" placeholder="Nome Pokémon"></label>
        <label class="cmc-multi-new">Set<input class="cmc-multi-set" placeholder="Espansione"></label>
        <label class="cmc-multi-new">Codice<input class="cmc-multi-code" placeholder="Codice carta"></label>
        <label>Valore stimato totale (€)<input class="cmc-multi-value" type="number" min="0" step="0.01" value="0" required></label>`:''}
      <button type="button" class="cmc-multi-remove" aria-label="Rimuovi questa riga">Rimuovi</button>`;
    const selection=row.querySelector('select');
    selection.onchange=()=>{
      const existing=!!selection.value;
      if(side==='in')row.querySelectorAll('.cmc-multi-new').forEach(el=>{el.hidden=existing});
      update();
    };
    row.querySelector('.cmc-multi-remove').onclick=()=>{if(box.children.length===1){status.textContent='Deve esserci almeno una carta per lato.';return}row.remove();update()};
    row.addEventListener('input',update);box.append(row);update();
  }
  function readRows(side){
    const box=side==='out'?outBox:inBox;
    return [...box.children].map(row=>{
      const card_id=row.querySelector('select').value;
      const quantity=Number(row.querySelector('.cmc-multi-qty').value);
      if(side==='out')return {card_id,quantity};
      return {card_id:card_id||null,quantity,estimated_value:Number(row.querySelector('.cmc-multi-value').value),
        name:row.querySelector('.cmc-multi-name').value.trim(),set_name:row.querySelector('.cmc-multi-set').value.trim(),
        card_number:row.querySelector('.cmc-multi-code').value.trim()};
    });
  }
  function update(){
    const outs=readRows('out'),ins=readRows('in');
    summary.textContent=`${outs.reduce((n,x)=>n+(x.quantity||0),0)} copie cedute (${outs.length} righe) · `+
      `${ins.reduce((n,x)=>n+(x.quantity||0),0)} copie ricevute (${ins.length} righe) · `+
      `valore stimato ricevuto ${money(ins.reduce((n,x)=>n+(Number.isFinite(x.estimated_value)?x.estimated_value:0),0))}`;
  }
  wrapper.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>add(b.dataset.add));
  add('out');add('in');
  form.onsubmit=async e=>{
    e.preventDefault();status.textContent='';
    const outgoing=readRows('out'),incoming=readRows('in');
    const outIds=outgoing.map(x=>x.card_id),inIds=incoming.filter(x=>x.card_id).map(x=>x.card_id);
    const amounts=['cash_in','cash_out','fees'].map(k=>Number(form.elements.namedItem(k).value));
    const validQty=x=>Number.isSafeInteger(x.quantity)&&x.quantity>=1;
    if(outgoing.some(x=>!x.card_id||!validQty(x))||incoming.some(x=>!validQty(x)||
       !Number.isFinite(x.estimated_value)||x.estimated_value<0||(!x.card_id&&!x.name))||
       outIds.length!==new Set(outIds).size||inIds.length!==new Set(inIds).size||
       inIds.some(id=>outIds.includes(id))||amounts.some(x=>!Number.isFinite(x)||x<0)){
      status.textContent='Controlla quantità, nomi, importi e carte duplicate: una carta non può essere sia ceduta sia ricevuta.';return;
    }
    if(outgoing.some(x=>x.quantity>Number(cards.find(c=>c.id===x.card_id)?.quantity||0))){
      status.textContent='Una carta ceduta supera la quantità disponibile.';return;
    }
    if(!confirm(`Confermi lo scambio? ${outgoing.length} tipi ceduti e ${incoming.length} tipi ricevuti. `+
      `Denaro ricevuto ${money(amounts[0])}, pagato ${money(amounts[1])}, spese ${money(amounts[2])}. `+
      'L’inventario verrà aggiornato in una singola operazione.'))return;
    const submit=form.querySelector('[type=submit]');submit.disabled=true;
    try{
      const result=await db.rpc('cmc_v6_trade',{
        p_outgoing:outgoing,p_incoming:incoming,p_cash_in:amounts[0],p_cash_out:amounts[1],
        p_fees:amounts[2],p_notes:form.elements.namedItem('notes').value.trim()
      });
      if(result.error){status.textContent='Scambio non registrato: '+result.error.message;return}
      status.textContent='Scambio multiplo registrato correttamente. Inventario e conguagli aggiornati.';
      await load();
    }catch(error){status.textContent='Errore: '+error.message}
    finally{submit.disabled=false}
  };
}
