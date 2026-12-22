// Ciemmeci Card — Scanner 2.0 (stesso modello Cloudflare Workers AI della 6.1).
// Nessuna nuova credenziale, nessuna scrittura sul database, nessuna modifica alle foto originali.
const PROJECT = 'https://acvwmomxjmzlrpfqsgov.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_hyZL0D_pW29tFt7XtGwyVQ_2nfJWL4W';
const ADMIN_UID = 'c16d859e-d7a7-48cc-befc-5101829c120f';
const MODEL = '@cf/meta/llama-3.2-11b-vision-instruct';
const GRADES = ['NM', 'EX', 'GD', 'LP', 'PL', 'PO'];
const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff'
};
const respond = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
const text = (value, limit = 180) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const uniq = list => [...new Set(list.filter(Boolean))];
const NOISE = /\b(pok[eé]dex|numero nazionale|national dex|national pokedex|dex number)\b/i;

// Accetta solo codici esplicitamente stampati come codice CARTA: 4/102, 113/110,
// 025/XY-P, XY 34, DR 95, SM12a 055, SWSH123, 001/ADV-P ecc.
// Numeri soli e "N. 470" sono numeri Pokédex, NON codici di espansione.
function cleanCardCode(raw) {
  const s = text(raw, 60).replace(/\s+/g, ' ');
  if (!s || NOISE.test(s) || /^(?:no\.?|n\.?|#)\s*\d+\b/i.test(s) || /^\d{1,5}$/.test(s)) return '';
  if (/^\d{1,4}\s*\/\s*(?:\d{1,4}|[A-Z]{1,6}[- ]?P)$/i.test(s)) return s;
  if (/^[A-Z]{1,8}[- ]?\d{1,4}[A-Z]?$/i.test(s)) return s;
  if (/^\d{1,4}\s*\/\s*[A-Z0-9-]{2,12}$/i.test(s)) return s;
  if (/^[A-Z0-9]{2,10}\s+\d{1,4}\s*\/\s*\d{1,4}$/i.test(s)) return s;
  return '';
}

function decodeModel(out) {
  let raw = typeof out === 'string' ? out : out?.response ?? out?.result?.response ?? out?.text ?? '';
  if (typeof raw !== 'string') raw = JSON.stringify(raw);
  raw = raw.replace(/^\s*```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  let data;
  try { data = JSON.parse(raw); }
  catch {
    const begin = raw.indexOf('{'), end = raw.lastIndexOf('}');
    try { data = begin >= 0 && end > begin ? JSON.parse(raw.slice(begin, end + 1)) : {}; }
    catch { data = {}; }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) data = {};
  return data;
}

const KINDS = ['whitening','corner_wear','edge_wear','scratch','crease','dent','clouding','stain','water_damage','ink','other'];
const SYNONYMS = {
  whitening:'whitening', sbiancamento:'whitening', bordo_bianco:'whitening',
  scratch:'scratch', graffio:'scratch', graffi:'scratch',
  crease:'crease', piega:'crease', grinza:'crease',
  dent:'dent', ammaccatura:'dent', pressione:'dent',
  corner_wear:'corner_wear', angolo_consumato:'corner_wear',
  edge_wear:'edge_wear', bordo_consumato:'edge_wear',
  clouding:'clouding', opacizzazione:'clouding',
  stain:'stain', sporco:'stain', macchia:'stain',
  ink:'ink', pennarello:'ink', water_damage:'water_damage', acqua:'water_damage'
};
function cleanDefects(input, side) {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 9).map(d => {
    if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
    const k = text(d.kind ?? d.type, 40).toLowerCase().replace(/\s+/g, '_');
    const kind = SYNONYMS[k] ?? (KINDS.includes(k) ? k : 'other');
    const location = text(d.location, 95);
    const detail = text(d.detail ?? d.evidence ?? d.description, 170);
    const certainty = ['high', 'medium', 'low'].includes(d.certainty) ? d.certainty : 'low';
    const severity = ['minor','moderate','major'].includes(d.severity) ? d.severity : 'unknown';
    if (!detail || !location) return null;
    // La visione non può certificare che una linea sia una vera piega o pressione.
    const structural = ['crease','dent','water_damage','ink'].includes(kind);
    const confirmed = certainty === 'high' && !structural;
    return {side, kind, location, detail, certainty, severity, confirmed};
  }).filter(Boolean);
}
function readOne(output, side) {
  const data = decodeModel(output);
  const quality = ['good','limited','poor'].includes(data.quality) ? data.quality : 'limited';
  const grade = GRADES.includes(data.grade) ? data.grade : null;
  const certainty = ['high','medium','low'].includes(data.grade_confidence) ? data.grade_confidence : 'low';
  const defects = cleanDefects(data.defects, side);
  const caution = (Array.isArray(data.uncertainties) ? data.uncertainties : [])
    .slice(0,4).map(x=>text(x,150)).filter(Boolean);
  let recognized = {};
  if (side === 'fronte' && data.recognized && typeof data.recognized === 'object') {
    const v = data.recognized;
    const name = text(v.name, 90), code = cleanCardCode(v.card_number), language = text(v.language, 45);
    const validLanguages = ['Italiano','Inglese','Giapponese','Francese','Tedesco','Spagnolo','Coreano','Portoghese','Cinese','Cinese semplificato','Cinese tradizionale'];
    if (name && !NOISE.test(name) && !/^\d+$/.test(name)) recognized.name = name;
    if (code) recognized.card_number = code;
    if (validLanguages.includes(language)) recognized.language = language;
    // Il nome del set di solito non è stampato sulla carta: mai inventarlo dal solo Pokémon.
    // Lo mostriamo solo se il modello dichiara di avere letto letteralmente il nome.
    if (v.set_name_visible === true && text(v.set_name,90)) recognized.set_name = text(v.set_name,90);
  }
  return {quality, grade, certainty, defects, caution, recognized};
}

const GUIDE = `Applica i criteri delle condizioni Cardmarket M/NM/EX/GD/LP/PL/PO, ma dalle foto NON proporre M.
Le foto non mostrano tutto: non dedurre pieghe, grinze, ammaccature o graffi da riflessi, stampa, ombre, disegni o compressione JPEG.
Indica un difetto come visibile solo se sai descriverne ESATTAMENTE zona, aspetto ed evidenza. Dubbi in uncertainties.
Un graffio superficiale realmente confermato limita il grado a GD al massimo secondo la guida Cardmarket; opacizzazione visibile esclude NM.
Danni da pressione, pieghe e curvatura strutturale richiedono SEMPRE conferma dal vivo: dichiarali come sospetti, anche se sembrano visibili.
Nessuno sconto per l'età della carta. Foto sotto sleeve o con riverbero = quality limited o poor.
Se i bordi o gli angoli non sono distinguibili, non assegnare un grado affidabile. Non fingere una certezza.
JSON esclusivo, in italiano, senza markdown, breve ma preciso.
Schema esatto:
{"quality":"good|limited|poor","grade":"NM|EX|GD|LP|PL|PO|null","grade_confidence":"high|medium|low", "defects":[{"kind":"whitening|corner_wear|edge_wear|scratch|crease|dent|clouding|stain|water_damage|ink|other","location":"es. angolo alto a destra","detail":"evidenza concreta non generica","certainty":"high|medium|low","severity":"minor|moderate|major"}],"uncertainties":["aspetti da verificare"],"recognized":{"name":"","card_number":"","set_name":"","set_name_visible":false,"language":""}}.
Se non puoi scegliere grade motivato, restituisci null (vero null JSON, non stringa).`;

async function analyze(env, image, side) {
  const frontInstructions = `FRONTE. Controlla tutta la superficie stampata, gli angoli e il bordo. Identifica nome/lingua SOLO se visibili.
Codice carta: leggi il codice di collezione stampato normalmente in basso (es. "4/102", "DR 95", "025/XY-P").
IMPORTANTE: "N. 470" o "#470" è il numero Pokédex di Leafeon, NON il codice carta. Non usare il Pokédex.
Non inventare espansioni: set_name SOLO se il NOME DEL SET è letteralmente scritto e leggibile sulla carta; il simbolo da solo non basta. set_name_visible deve essere false altrimenti.
Se il codice è sfocato o piccolo, usa stringa vuota.`;
  const backInstructions = `RETRO. Ignora graffi e segni che fanno parte del motivo stampato del retro, evita di scambiare il riflesso per una piega.
Esamina soprattutto bordi blu, quattro angoli, whitening, punti e abrasioni. recognized deve essere {}.`;
  const prompt = `${GUIDE}\n${side==='fronte' ? frontInstructions : backInstructions}`;
  const out = await env.AI.run(MODEL, {
    messages: [
      {role:'system', content:'Esamina solo ciò che è osservabile nella fotografia. Evita inferenze o confabulazioni. Rispondi solo in JSON valido.'},
      {role:'user', content:prompt}
    ],
    image,
    max_tokens: 1100,
    temperature: 0.1
  });
  return readOne(out, side);
}

function reconcile(front, back) {
  const all = [...front.defects, ...back.defects];
  const confirmed = all.filter(x => x.confirmed);
  const suspected = all.filter(x => !x.confirmed);
  const observations = confirmed.map(d => `${d.side}: ${d.detail} (${d.location})`).slice(0, 8);
  const cautions = uniq([
    ...front.caution.map(x=>'Fronte: '+x),
    ...back.caution.map(x=>'Retro: '+x),
    ...suspected.map(x=>`${x.side}: possibile ${x.kind.replace(/_/g,' ')} (${x.location}) — ${x.detail}`),
    'Verificare fisicamente inclinando la carta: micrograffi, pressioni, pieghe e riflessi possono non risultare dalle foto.'
  ]).slice(0,9);
  const qualityOK = front.quality === 'good' && back.quality === 'good';
  const gradesOK = Boolean(front.grade && back.grade);
  // In presenza di foto con qualità limitata, il grado non deve essere applicabile.
  const suggested = gradesOK ? GRADES[Math.max(GRADES.indexOf(front.grade),GRADES.indexOf(back.grade))] : null;
  const grade = qualityOK && gradesOK && front.certainty !== 'low' && back.certainty !== 'low' ? suggested : null;
  const blocking = suspected.some(x=>['crease','dent','water_damage','ink'].includes(x.kind));
  // Se un difetto strutturale sospetto può cambiare drasticamente il grado,
  // non è responsabile offrirlo come grado applicabile.
  const appliedGrade = blocking ? null : grade;
  let confidence = appliedGrade && front.certainty === 'high' && back.certainty === 'high' && suspected.length===0 ? 'medium' : 'low';
  if (!appliedGrade && suggested) cautions.unshift('Grado preliminare '+suggested+' NON applicabile: immagini insufficienti o possibili danni da verificare.');
  // Regola Cardmarket per graffi superficiali REALMENTE visibili: max GD.
  const hasScratch = confirmed.some(x=>x.kind==='scratch');
  const finalGrade = appliedGrade && hasScratch && GRADES.indexOf(appliedGrade)<GRADES.indexOf('GD') ? 'GD' : appliedGrade;
  if (hasScratch) cautions.unshift('Graffio confermato: il limite massimo consentito dalla guida Cardmarket è GD.');
  return {
    grade: finalGrade,
    preliminary_grade: suggested && !finalGrade ? suggested : null,
    confidence,
    observations,
    uncertainties: uniq(cautions).slice(0,9),
    defects: all,
    side_grades: {front:front.grade,back:back.grade},
    photo_quality: {front:front.quality,back:back.quality},
    recognized: front.recognized,
    recognized_notes: [
      !front.recognized.card_number ? 'Codice non leggibile o non riconoscibile come codice della carta: non viene inventato.' : '',
      !front.recognized.set_name ? 'Espansione da selezionare manualmente: il set non è ricavabile con certezza dalla sola foto.' : ''
    ].filter(Boolean),
    requires_review: true,
    provider: 'Cloudflare Workers AI',
    manual_confirmation_required: true
  };
}

export async function onRequestPost({request, env}) {
  const bearer = (request.headers.get('authorization')||'').match(/^Bearer\s+(.+)$/i)?.[1];
  if (!bearer) return respond({error:'Autenticazione amministratore richiesta.'},401);
  try {
    const auth = await fetch(PROJECT + '/auth/v1/user', {headers:{apikey:PUBLISHABLE_KEY,authorization:'Bearer '+bearer}});
    if (!auth.ok) return respond({error:'Sessione scaduta. Accedi nuovamente.'},401);
    const user = await auth.json();
    if (user.id !== ADMIN_UID) return respond({error:'Accesso negato.'},403);
  } catch {return respond({error:'Impossibile controllare la sessione.'},503);}
  if (!env.AI) return respond({error:'Binding Workers AI mancante: controlla AI su Cloudflare Pages.'},503);
  if (Number(request.headers.get('content-length')||0)>10_000_000) return respond({error:'Fotografie troppo grandi.'},413);
  let data;
  try {data = await request.json();} catch {return respond({error:'JSON non valido.'},400);}
  for (const key of ['front','back']) {
    if (typeof data?.[key] !== 'string' || data[key].length > 5_000_000 ||
      !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data[key]))
      return respond({error:'Servono due immagini JPEG fronte/retro valide e non troppo grandi.'},400);
  }
  try {
    const [front, back] = await Promise.all([
      analyze(env,data.front,'fronte'),
      analyze(env,data.back,'retro')
    ]);
    return respond(reconcile(front,back));
  } catch (e) {
    const code=Number(e?.code||0);
    const message = text(String(e?.message||'errore temporaneo'), 180);
    return respond({error:`Analisi visiva non disponibile (${code||'servizio'}: ${message}). Riprova; la condizione manuale resta disponibile.`},502);
  }
}

// Esportati solo per test automatici, non richiamati dal sito.
export const __scannerTest = {cleanCardCode, decodeModel, readOne, reconcile};
