// Scanner gratuito condizione Cardmarket per Ciemmeci Card 6.1.
// Usa SOLO Cloudflare Workers AI Binding "AI", niente chiave OpenAI.
const PROJECT='https://acvwmomxjmzlrpfqsgov.supabase.co';
const PUBLISHABLE_KEY='sb_publishable_hyZL0D_pW29tFt7XtGwyVQ_2nfJWL4W';
const ADMIN_UID='c16d859e-d7a7-48cc-befc-5101829c120f';
const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers});
const validGrades=['NM','EX','GD','LP','PL','PO'];
const model='@cf/meta/llama-3.2-11b-vision-instruct';
function parseResult(response){
  let raw=typeof response==='string'?response:(response?.response||response?.result?.response||response?.text||'');
  if(typeof raw!=='string')raw=JSON.stringify(raw);
  raw=raw.replace(/^```(?:json)?\s*/i,'').replace(/```\s*$/,'').trim();
  const start=raw.indexOf('{'),end=raw.lastIndexOf('}');
  if(start>=0&&end>start)raw=raw.slice(start,end+1);
  let value={};try{value=JSON.parse(raw)}catch{return {grade:null,observations:[],uncertainties:['Analisi non strutturata: verifica manualmente.'],recognized:{}}}
  const grade=validGrades.includes(value.grade)?value.grade:null;
  const cleanArray=x=>Array.isArray(x)?x.slice(0,6).map(v=>String(v).slice(0,220)):[];
  let recognized={};if(value.recognized&&typeof value.recognized==='object'){
    for(const k of ['name','set_name','card_number','language'])if(typeof value.recognized[k]==='string'&&value.recognized[k].trim())recognized[k]=value.recognized[k].trim().slice(0,140);
  }
  return {grade,observations:cleanArray(value.observations),uncertainties:cleanArray(value.uncertainties),recognized};
}
async function analyze(env,image,side){
 const prompt=`Analizza SOLO la foto del ${side} di una carta Pokémon. Restituisci SOLO un oggetto JSON con chiavi:
 {"grade":"NM|EX|GD|LP|PL|PO|null", "observations":["difetti realmente visibili"], "uncertainties":["difetti non valutabili"], "recognized":{"name":"", "set_name":"", "card_number":"", "language":""}}.
 La scala è quella Cardmarket: NM, EX, GD, LP, PL, PO. Non indicare Mint dalle foto.
 Sii severo con whitening, graffi, pieghe, grinze, ammaccature, angoli consumati e sporco, ma NON inventare difetti invisibili.
 In caso di foto sfocate, riflessi o protezioni usa grade=null. Non dare certezze assolute.
 ${side==='retro'?'Il retro NON permette di identificare con certezza nome e codice: recognized deve essere un oggetto vuoto.':'Se riesci, trascrivi con prudenza nome Pokémon, espansione, codice e lingua. Usa stringa vuota per dati incerti.'}
 Rispondi in italiano con JSON senza testo ulteriore.`;
 const result=await env.AI.run(model,{messages:[{role:'system',content:'Sei un esaminatore prudente di carte collezionabili; restituisci soltanto JSON.'},{role:'user',content:prompt}],image});
 return parseResult(result);
}
export async function onRequestPost({request,env}){
 const token=(request.headers.get('authorization')||'').match(/^Bearer\s+(.+)$/i)?.[1];
 if(!token)return json({error:'Autenticazione amministratore richiesta.'},401);
 try{
   const check=await fetch(PROJECT+'/auth/v1/user',{headers:{apikey:PUBLISHABLE_KEY,authorization:'Bearer '+token}});
   if(!check.ok)return json({error:'Sessione scaduta. Accedi nuovamente.'},401);
   const user=await check.json();if(user.id!==ADMIN_UID)return json({error:'Accesso negato.'},403);
 }catch{return json({error:'Impossibile controllare la sessione.'},503)}
 if(!env.AI)return json({error:'Scanner non attivato: in Cloudflare Pages aggiungi il binding Workers AI con nome AI (Production), poi ridistribuisci.'},503);
 if(Number(request.headers.get('content-length')||0)>10_000_000)return json({error:'Immagini troppo grandi.'},413);
 let data;try{data=await request.json()}catch{return json({error:'JSON non valido.'},400)}
 for(const field of ['front','back']){
   if(typeof data?.[field]!=='string'||data[field].length>5_000_000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data[field]))
      return json({error:'Carica due fotografie JPG fronte/retro valide e non troppo grandi.'},400);
 }
 try{
   const front=await analyze(env,data.front,'fronte');
   const back=await analyze(env,data.back,'retro');
   const ranked=validGrades.filter(x=>x===front.grade||x===back.grade);const grade=front.grade&&back.grade&&ranked.length?ranked[ranked.length-1]:null;
   const observations=[...front.observations.map(x=>'Fronte: '+x),...back.observations.map(x=>'Retro: '+x)].slice(0,6);
   const uncertainties=[...front.uncertainties,...back.uncertainties,'Controlla dal vivo sotto più inclinazioni: pressioni, micrograffi e pieghe possono non emergere dalle foto.'].slice(0,6);
   return json({grade,confidence:'low',observations,uncertainties,recognized:front.recognized||{},provider:'Cloudflare Workers AI',manual_confirmation_required:true});
 }catch(error){
   return json({error:'Analisi visiva non disponibile ('+String(error?.message||'errore').slice(0,140)+'). Controlla binding AI, limiti gratuiti e consenso alla licenza Meta.'},502);
 }
}
