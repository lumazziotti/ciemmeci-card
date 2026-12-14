// Cloudflare Pages Function: server-rendered share preview for each public card.
// Keys are public publishable/anon, never service_role. Only visible cards are queried.
const project='https://acvwmomxjmzlrpfqsgov.supabase.co';
const key='sb_publishable_hyZL0D_pW29tFt7XtGwyVQ_2nfJWL4W';
const escapeHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export async function onRequestGet({params}){
 const id=String(params.id||'');if(!/^[a-f0-9-]{36}$/i.test(id))return new Response('Carta non trovata',{status:404});
 const api=project+'/rest/v1/cards?select=name,set_name,card_number,images,description,visible&id=eq.'+encodeURIComponent(id)+'&visible=eq.true&limit=1';
 try{
  const r=await fetch(api,{headers:{apikey:key,Accept:'application/json'}});
  if(!r.ok)return new Response('Anteprima non disponibile',{status:503});
  const cards=await r.json();const c=cards[0];if(!c)return new Response('Carta non trovata',{status:404});
  const name=[c.name,c.set_name,c.card_number].filter(Boolean).join(' · ');
  const img=c.images?.[0]?project+'/storage/v1/object/public/card-images/'+String(c.images[0]).split('/').map(encodeURIComponent).join('/'): 'https://ciemmeci-card.pages.dev/logo.png';
  const desc=String(c.description||'Scopri questa carta Pokémon da collezione su Ciemmeci Card.').slice(0,200);
  const canonical='https://ciemmeci-card.pages.dev/card/'+id;const redirect='/?card='+encodeURIComponent(id);
  const html=`<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(name)} | Ciemmeci Card</title><meta name="description" content="${escapeHtml(desc)}"><meta property="og:type" content="product"><meta property="og:title" content="${escapeHtml(name)}"><meta property="og:description" content="${escapeHtml(desc)}"><meta property="og:image" content="${escapeHtml(img)}"><meta property="og:url" content="${escapeHtml(canonical)}"><meta name="twitter:card" content="summary_large_image"><link rel="canonical" href="${escapeHtml(canonical)}"><meta http-equiv="refresh" content="0;url=${escapeHtml(redirect)}"></head><body style="background:#071322;color:#fff;font:18px system-ui;padding:40px"><h1>${escapeHtml(name)}</h1><p>${escapeHtml(desc)}</p><a style="color:#dbbb72" href="${escapeHtml(redirect)}">Apri carta su Ciemmeci Card</a><script>location.replace(${JSON.stringify(redirect)})</script></body></html>`;
  return new Response(html,{headers:{'content-type':'text/html;charset=utf-8','cache-control':'public,max-age=120','x-content-type-options':'nosniff'}});
 }catch{return new Response('Anteprima temporaneamente non disponibile',{status:503})}
}
