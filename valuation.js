// Riepilogo economico per il solo amministratore.
// Il valore è prezzo indicativo per copia × quantità; NON è un prezzo di mercato verificato.
export function collectionTotals(cards, costs = {}) {
  const out = {
    commercialValue: 0, personalValue: 0, incomingValue: 0,
    commercialCost: 0, personalCost: 0, incomingCost: 0,
    commercialCopies: 0, personalCopies: 0, incomingCopies: 0,
    commercialLines: 0, personalLines: 0, incomingLines: 0
  };
  for (const card of cards || []) {
    const personal = card.status === 'Non in vendita';
    const incoming = card.status === 'In arrivo';
    const qty = Math.max(0, Number(card.quantity) || 0);
    if (!qty) continue;
    const prefix = personal ? 'personal' : incoming ? 'incoming' : 'commercial';
    const price = Math.max(0, Number(card.price) || 0);
    const cost = costs[card.id];
    out[prefix + 'Copies'] += qty;
    out[prefix + 'Lines'] += 1;
    out[prefix + 'Value'] += qty * price;
    if (cost !== undefined && cost !== null && Number.isFinite(Number(cost))) {
      out[prefix + 'Cost'] += qty * Math.max(0, Number(cost));
    }
  }
  return out;
}
