/* Data input and aggregation are independent of the browser and SVG renderer. */
const Model = (() => {
  const maxRows = 25000, maxCells = 400000;
  function check(condition, message) {
    if (!condition) throw new Error(message);
  }
  function table(name, headers, rows) {
    check(Array.isArray(headers) && headers.length && headers.length <= 100, 'Use 1 to 100 columns.');
    check(Array.isArray(rows) && rows.length, 'Add a header and at least one row of data.');
    check(rows.length <= maxRows && rows.length * headers.length <= maxCells, 'Use up to 25,000 rows and 400,000 cells.');
    const cols = headers.map(x => String(x).trim());
    check(cols.every(h => h && h.length <= 100) && new Set(cols).size === cols.length,
      'Give each column a unique, nonempty heading of up to 100 characters.');
    const values = rows.map((row, i) => {
      check(Array.isArray(row) && row.length === cols.length, `Row ${i+2} needs ${cols.length} fields. Found ${row.length}.`);
      return row.map(x => {
        check(x == null || ['string','number','boolean'].includes(typeof x), 'Use a flat table without nested objects or arrays.');
        return String(x ?? '').trim();
      });
    });
    const types = cols.map((_, i) => {
      const col = values.map(r => r[i]).filter(Boolean);
      if (col.length && col.every(x => Number.isFinite(number(x)))) return 'number';
      if (col.length && col.every(x => Number.isFinite(date(x)))) return 'date';
      return 'text';
    });
    return {name:String(name).slice(0,100),cols,values,types};
  }
  function number(s) {
    if (s == null || !String(s).trim()) return NaN;
    const raw = String(s).replace(/\u2212/g,'-');
    if (/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw)) return Number(raw.replaceAll(',',''));
    return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) ? Number(raw) : NaN;
  }
  function date(s) {
    if (!/^\d{4}-\d\d(-\d\d)?$/.test(s)) return NaN;
    const d = Date.parse(s);
    return Number.isFinite(d) && new Date(d).toISOString().startsWith(s) ? d : NaN;
  }
  function parse(text, name = 'Pasted data') {
    const s = text.replace(/^\uFEFF/, '').trim();
    check(s && s.length < 10000000,'Use a nonempty file under 10 MB.');
    if (s[0] === '[' || s[0] === '{') {
      const data = JSON.parse(s);
      check(Array.isArray(data) && data.length, 'Expected a JSON array of records.');
      if (Array.isArray(data[0])) return table(name,data[0],data.slice(1));
      check(data.every(r => r && typeof r === 'object' && !Array.isArray(r)), 'Use a JSON array of objects.');
      const keys = [...new Set(data.flatMap(Object.keys))];
      check(keys.length <= 100 && keys.length * data.length <= maxCells, 'Too many columns or cells.');
      return table(name,keys,data.map(r => keys.map(k => Object.hasOwn(r,k) ? r[k] : '')));
    }
    const header = s.split(/[\n\r]/,1)[0].replace(/"(?:[^"]|"")*"/g, '');
    const size = sep => header.split(sep).length;
    const sep = [',','\t',';'].sort((a,b) => size(b)-size(a))[0];
    const rows = [];
    let field = '', row = [], quoted = false, closed = false;
    for (let i=0; i<=s.length; i++) {
      const c = s[i];
      if (quoted) {
        if (c === '"' && s[i+1] === '"') {field += '"'; i++;}
        else if (c === '"') {quoted = false; closed = true;}
        else if (c != null) field += c;
      } else if (c === '"' && !field && !closed) {
        quoted = true;
      } else if (c === sep || !c || c === '\n' || c === '\r') {
        row.push(field);
        field = ''; closed = false;
        check(row.length <= 100,'Use up to 100 columns.');
        if (c !== sep) {
          if (row.some(x => x.trim())) rows.push(row);
          check(rows.length <= maxRows + 1,'Use up to 25,000 rows.');
          row = [];
          if (c === '\r' && s[i+1] === '\n') i++;
        }
      } else {
        check(!closed || !c.trim(), 'Unexpected text after a closing quote.');
        field += c;
      }
    }
    check(!quoted,'Close the quoted field before importing.');
    // A semicolon delimiter commonly accompanies Swedish decimal commas.
    if (sep === ';') for (const row of rows.slice(1)) {
      for (let i=0;i<row.length;i++) if (/^[+-]?\d+,\d+$/.test(row[i].trim())) row[i]=row[i].replace(',','.');
    }
    return table(name,rows[0],rows.slice(1));
  }
  function csv(data,spreadsheet=false) {
    const escape = x => {
      const prefix=spreadsheet && /^[=+@-]/.test(x) && !Number.isFinite(number(x)) ? "'" : '';
      return '"' + prefix + x.replaceAll('"','""') + '"';
    };
    return [data.cols,...data.values].map(row => row.map(escape).join(',')).join('\r\n');
  }
  function recommend(data) {
    const {cols,values,types} = data;
    const nums = types.flatMap((t,i) => t === 'number' ? [i] : []);
    const dateCol = types.findIndex((t,i) => t === 'date' || (t === 'number' && /year|time|hour|week|month|day/i.test(cols[i])));
    const textCol = types.indexOf('text');
    const x = dateCol >= 0 ? dateCol : textCol >= 0 ? textCol : 0;
    const measures = nums.filter(i => i !== x);
    const y = measures[0] ?? -1;
    const distinct = i => new Set(values.map(r => r[i])).size;
    const group = types.findIndex((t,i) => t === 'text' && i !== x && distinct(i) <= 10);
    const size = distinct(x);
    let kind = dateCol >= 0 && y !== -1 && size > 1 ? 'Line' : 'Bar';
    if (x === 0 && types[0] === 'number' && y !== -1 && dateCol < 0) kind = 'Scatter';
    if (group !== -1 && y === -1 && distinct(x) <= 12) kind = 'Flow';
    if (size>300 && kind==='Bar' && y!==-1) kind='Dot';
    if (kind==='Line' && group===-1 && measures.length>1 && measures.length<=8)
      return {kind,x,y:-2,group,agg:'Sum'};
    return {kind,x,y,group,agg:y < 0 ? 'Count' : 'Sum'};
  }
  function aggregate(data, spec) {
    const {cols,types,values} = data;
    const {x,y,group,kind,agg} = spec;
    const isCount = agg === 'Count' || y === -1;
    const isPoint = kind === 'Scatter';
    const wide = y === -2 && !isCount;
    const metrics = wide ? cols.flatMap((_,i) => types[i] === 'number' && i !== x ? [i] : []) : [y];
    check(metrics.length,'Choose a numeric column for the value.');
    const rows = new Map(), names = new Set(), points = [];
    let skipped = 0;
    const xType = types[x];
    const position = k => xType === 'date' ? date(k) : xType === 'number' ? number(k) : NaN;
    const measure = isCount ? 'Rows' : wide ? 'Value' : cols[y];
    for (const row of values) {
      let valid = false;
      for (const col of metrics) {
        const k = row[x];
        const val = isCount ? 1 : number(row[col]);
        if (!k || !Number.isFinite(val)) continue;
        valid = true;
        const series = wide ? cols[col] : group < 0 ? measure : row[group] || '(blank)';
        names.add(series);
        if (!rows.has(k)) rows.set(k,new Map());
        const bin = rows.get(k);
        const item = bin.get(series) || {sum:0,count:0,min:Infinity,max:-Infinity};
        item.sum+=val; item.count++; item.min=Math.min(item.min,val); item.max=Math.max(item.max,val);
        bin.set(series,item);
        if (isPoint) points.push({k,series,val});
      }
      if (!valid) skipped++;
    }
    check(rows.size,'No usable values. Choose another field or count rows.');
    check(names.size <= 16, 'Choose a grouping with 16 or fewer categories, or select None.');
    check(!isPoint || points.length <= 6000,'Scatter plots support up to 6,000 points. Try an aggregated chart.');
    const keys = [...rows.keys()], groups = [...names];
    if (xType !== 'text') keys.sort((a,b) => position(a)-position(b));
    const axis = keys.map((k,i) => xType === 'text' ? i : position(k));
    const series = groups.map(name => keys.map(key => {
      const v = rows.get(key).get(name);
      if (!v) return null;
      const n = agg === 'Mean' ? v.sum / v.count : agg === 'Min' ? v.min : agg === 'Max' ? v.max : v.sum;
      check(Number.isFinite(n) && (n===0 || (Math.abs(n)<1e100 && Math.abs(n)>1e-100)),'Rescale extreme values before plotting.');
      return n;
    }));
    return {keys,groups,series,axis,skipped,measure,xType,points};
  }
  return {table,parse,csv,recommend,aggregate,check,number,date};
})();
if (typeof module !== 'undefined') module.exports = Model;
