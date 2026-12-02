/* true if two answers share a main word (so one can't be a distractor for the other) */
SC.overlap = (a, b) => { const w = s => s.replace(/\(.*?\)/g, '').toLowerCase().replace(/great britain/, 'united kingdom').split(/[^a-z]+/).filter(x => x.length > 3 && !['official','incl','facto','and','the'].includes(x)); const A = w(a); return w(b).some(x => A.includes(x)); };

