/* Local full-text search. This module needs no DOM, network or answer engine. */
(function () {
  'use strict';

  // Keep offsets into the original string. A folded character may expand
  // (e.g. Ⅰ or ㎾) and punctuation/spacing can vary between model numbers.
  const fold = text => text.normalize('NFKC').toLowerCase()
    .replace(/[\s\p{Dash_Punctuation}−_/·、,，:：()（）【】\[\]。!?！？“”"']/gu, '');
  function prepare(row) {
    let body = '', at = 0;
    const offsets = [];
    for (const ch of row.body) {
      const key = fold(ch);
      body += key;
      for (let i = 0; i < key.length; i++) offsets.push(at);
      at += ch.length;
    }
    offsets.push(at);
    return {row, body, offsets, names:[row.title,...(row.names || [])].map(fold), headings:row.headings.map(fold)};
  }
  // Keep readings inside diagrams searchable without confusing a sample
  // reading with a product specification or project figure.
  const records = (window.HNFullTextIndex || []).flatMap(row => {
    const parts = [prepare(row)];
    if (row.illustration) parts.push(prepare({...row, body:row.illustration, headings:[], sample:true}));
    return parts;
  });

  function excerpt(record, phrase, terms) {
    const {body, offsets, row} = record;
    const source = row.body;
    let start = body.indexOf(phrase);
    let size = phrase.length;
    if (start < 0) {
      // Prefer a passage containing several terms. If the product name was
      // matched in the title, show the requested parameter in the excerpt.
      let best = -1;
      for (const term of terms) {
        for (let pos = body.indexOf(term); pos >= 0; pos = body.indexOf(term,pos+term.length)) {
          const nearby = body.slice(Math.max(0,pos-24),pos+32);
          const score = terms.reduce((s,t)=>s+(nearby.includes(t) ? (record.names.some(name=>name.includes(t)) ? 1 : 10) : 0),0)
            + (record.names.some(name=>name.includes(term)) ? 0 : 3);
          if (score > best) { best = score; start = pos; size = term.length; }
        }
      }
    }
    if (row.legal && (start < 0 || offsets[start] >= source.indexOf(row.legal))) return row.legal;
    const left = offsets[Math.max(start,0)];
    const right = start < 0 ? 0 : offsets[Math.min(body.length,start+size)];
    const width = 72;
    const from = Math.max(0,Math.min(source.length-width,left-Math.max(0,Math.floor((width-(right-left))/2))));
    const to = from+width;
    return (from ? '…' : '')+source.slice(from,to).trim()+(to < source.length ? '…' : '');
  }

  function search(query) {
    if (typeof query !== 'string') return [];
    const phrase = fold(query);
    if (!/[\p{L}\p{N}]/u.test(phrase)) return [];
    const terms = [...new Set(query.split(/[\s，,、；;]+/u).map(fold).filter(Boolean))];
    if (!terms.length) return [];
    const hits = [];
    for (const record of records) {
      const {names, headings, body, row} = record;
      const inName = term => names.some(name=>name.includes(term));
      const inHeading = term => headings.some(title=>title.includes(term));
      const direct = body.includes(phrase);
      if (!direct && !inName(phrase) && !terms.every(t=>body.includes(t) || inName(t) || inHeading(t))) continue;
      const match = names.includes(phrase) ? 500 : inName(phrase) ? 350 : inHeading(phrase) ? 150 : 0;
      const termsScore = terms.reduce((score,t)=>score+(inName(t) ? 90 : inHeading(t) ? 35 : 0),0)/terms.length;
      const score = match+termsScore+(direct ? (terms.length > 1 ? 20 : 60) : 0)
        +(row.names ? 30 : 0)-(row.footer ? 80 : 0)-(row.sample ? 100 : 0);
      hits.push({record,score});
    }
    const seen = new Set();
    const snippets = new Set();
    const results = [];
    for (const {record} of hits.sort((a,b)=>b.score-a.score)) {
      const {title,href,sample} = record.row;
      if (seen.has(href)) continue;
      const snippet = excerpt(record,phrase,terms);
      if (record.row.footer && snippets.has(snippet)) continue;
      seen.add(href);
      snippets.add(snippet);
      results.push({title:sample ? title+'（图示）' : title,href,snippet,...(sample ? {sample:true} : {})});
    }
    return results;
  }
  window.HNFullText = {search};
})();
