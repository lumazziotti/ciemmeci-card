// Cloudflare Pages Function. Le chiavi segrete sono SOLTANTO nelle variabili Cloudflare.
// Endpoint per l'amministratore autenticato, non pubblico.
const PROJECT = 'https://acvwmomxjmzlrpfqsgov.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_hyZL0D_pW29tFt7XtGwyVQ_2nfJWL4W';
const ADMIN_UID = 'c16d859e-d7a7-48cc-befc-5101829c120f';
const noCache = {'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:noCache});
const VALID = new Set(['NM','EX','GD','LP','PL','PO']);

export async function onRequestPost({request, env}) {
  const token=(request.headers.get('authorization')||'').match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json({error:'Autenticazione amministratore richiesta.'},401);
  try {
    const auth=await fetch(`${PROJECT}/auth/v1/user`,{headers:{'apikey':PUBLISHABLE_KEY,authorization:`Bearer ${token}`}});
    if (!auth.ok) return json({error:'Sessione scaduta: accedi nuovamente.'},401);
    const user=await auth.json();
    if (user.id!==ADMIN_UID) return json({error:'Operazione riservata all’amministratore.'},403);
  } catch {return json({error:'Impossibile verificare l’accesso.'},503);}

  if (!env.OPENAI_API_KEY) return json({error:'Scanner non attivato: configura OPENAI_API_KEY come Secret su Cloudflare Pages.'},503);
  const length=Number(request.headers.get('content-length')||0);
  if (length>10_000_000) return json({error:'Foto troppo grandi per l’analisi.'},413);
  let data;
  try {data=await request.json();} catch {return json({error:'Formato richiesta non valido.'},400);}
  for (const side of ['front','back']) {
    const image=data?.[side];
    if(typeof image!=='string'||image.length>5_000_000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image)) {
      return json({error:'Servono foto fronte/retro JPG compresse e valide.'},400);
    }
  }

  const instructions = `Sei un assistente che osserva fotografie fronte e retro di una carta Pokémon e PROPONE una condizione secondo la scala ufficiale Cardmarket.
La classificazione finale spetta al venditore dopo esame dal vivo. Rispondi in italiano.
Gradi utilizzabili come suggerimento: NM, EX, GD, LP, PL, PO, oppure null se non si può dedurre. Non suggerire Mint solo da fotografie.
Valuta con prudenza bordi, angoli, whitening, graffi visibili, superficie, pieghe, segni di pressione, sporco, inked, abrasioni, opacizzazione.
Se sono visibili graffi di superficie, considera al massimo GD secondo la guida Cardmarket; più grave se il danno lo impone. In caso di pieghe, grinze, macchie o pressione, evita una classificazione alta e spiega ciò che è visibile.
NON inventare difetti o certezze: una foto non permette di escludere micrograffi, pieghe interne, indentazioni e difetti invisibili con illuminazione frontale. Se foto sfuocate, con sleeve, riflessi forti o tagliate, usa null quando non valutabili.
confidence può essere solo low o medium, mai high. observations = difetti realmente visibili e dove; uncertainties = cose da verificare di persona. Se il fronte e il retro non sembrano la stessa carta, usa grade null.
Restituisci solo un JSON valido con chiavi grade, confidence, observations, uncertainties.`;
  const model=env.OPENAI_GRADE_MODEL||'gpt-4.1-mini';
  let result;
  try {
    result=await fetch('https://api.openai.com/v1/responses',{
      method:'POST',
      headers:{'content-type':'application/json',authorization:`Bearer ${env.OPENAI_API_KEY}`},
      body:JSON.stringify({
        model,store:false,max_output_tokens:550,
        input:[{role:'user',content:[
          {type:'input_text',text:instructions},
          {type:'input_text',text:'Fronte della carta:'},
          {type:'input_image',image_url:data.front,detail:'high'},
          {type:'input_text',text:'Retro della stessa carta:'},
          {type:'input_image',image_url:data.back,detail:'high'}
        ]}],
        text:{format:{type:'json_schema',name:'card_condition_suggestion',strict:true,
          schema:{type:'object',additionalProperties:false,properties:{
            grade:{type:['string','null'],enum:['NM','EX','GD','LP','PL','PO',null]},
            confidence:{type:'string',enum:['low','medium']},
            observations:{type:'array',items:{type:'string'}},
            uncertainties:{type:'array',items:{type:'string'}}
          },required:['grade','confidence','observations','uncertainties']}}}
      }),signal:AbortSignal.timeout(45000)
    });
  } catch {return json({error:'Analisi non disponibile. Riprova o scegli la condizione manualmente.'},502);}
  if (!result.ok) {
    return json({error:`Servizio di analisi non disponibile (${result.status}); controlla API key, crediti e modello.`},502);
  }
  const response=await result.json();
  const textOut=(response.output||[]).flatMap(item=>item.content||[]).filter(item=>item.type==='output_text').map(item=>item.text).join('') || response.output_text;
  let parsed;
  try {parsed=JSON.parse(textOut);} catch {return json({error:'Analisi inconcludente: riprova con foto più nitide.'},502);}
  if (parsed.grade!==null&&!VALID.has(parsed.grade)) parsed.grade=null;
  return json({grade:parsed.grade??null,confidence:parsed.confidence==='medium'?'medium':'low',
    observations:Array.isArray(parsed.observations)?parsed.observations.slice(0,6).map(String):[],
    uncertainties:Array.isArray(parsed.uncertainties)?parsed.uncertainties.slice(0,6).map(String):[]});
}
