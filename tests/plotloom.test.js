const test = require('node:test');
const assert = require('node:assert/strict');
const Model = global.Model = require('../dist/model.js');
const Charts = global.Charts = require('../dist/charts.js');
const examples = require('../dist/examples.js');
const Exporter = require('../dist/export.js');

function scene(example, overrides = {}) {
  const spec = {hidden: [], agg: 'Sum', palette: 'Spectrum', grid: true,
    legend: true, smooth: true, ...example, ...overrides};
  const data = Model.aggregate(spec.data, spec);
  return [data, {lo: 0, hi: data.keys.length - 1, ...spec}];
}

test('round trip quoted CSV with commas, quotes, CRLF and a multiline cell', () => {
  const d = Model.parse('\uFEFFCity,Label,Trips\r\n"Växjö","A, ""B""\nC","1,250"\r\n');
  assert.deepEqual(d.values[0], ['Växjö', 'A, "B"\nC', '1,250']);
  assert.deepEqual(Model.parse(Model.csv(d)), d);
  assert.equal(Model.number(d.values[0][2]),1250);
});

test('accepts pasted tabular text, semicolon decimals, JSON records and JSON tables', () => {
  assert.deepEqual(Model.parse('Name\tValue\nA\t8').types, ['text','number']);
  assert.equal(Model.parse('Name;Hours\nA;12,5').values[0][1],'12.5');
  assert.deepEqual(Model.parse('[{"A":1},{"A":2,"B":3}]').values,[['1',''],['2','3']]);
  assert.deepEqual(Model.parse('[["City","Trips"],["Växjö",700]]').cols,['City','Trips']);
});

test('malformed uploads fail before replacing data', () => {
  for (const sample of ['a,b\n1','a,a\n1,2','col\n"a','[]','[{"A":{"x":2}}]','x']) {
    assert.throws(() => Model.parse(sample));
  }
  assert.throws(() => Model.table('test',['col'],Array(25001).fill([1])),/25,000/);
});

test('spreadsheet-safe CSV protects formulas and preserves signed numbers', () => {
  const data=Model.parse('X,Y\n=SUM(A1),-33\n@text,+9');
  assert.equal(Model.csv(data,true),'"X","Y"\r\n"\'=SUM(A1)","-33"\r\n"\'@text","+9"');
  assert.deepEqual(Model.parse(Model.csv(data)),data);
});

test('missing numbers are omitted instead of silently turning into zero', () => {
  const data=Model.parse('Name,Value\nA,1\nA,7\nB,0\nB,\nB,unknown');
  for (const [agg,expected] of [['Sum',8],['Mean',4],['Min',1],['Max',7]]) {
    const m=Model.aggregate(data,{x:0,y:1,group:-1,agg});
    assert.deepEqual(m.series,[[expected,0]]);
    assert.equal(m.skipped,2);
  }
  assert.deepEqual(Model.aggregate(data,{x:0,y:-1,group:-1,agg:'Count'}).series,[[2,3]]);
});

test('date detection, ordering and wide series', () => {
  const data = Model.parse('Month,A,B\n2026-03,3,7\n2026-01,2,1\n2026-02,6,9');
  assert.equal(data.types[0],'date');
  const spec=Model.recommend(data);
  assert.equal(spec.kind,'Line');
  assert.equal(spec.y,-2);
  const m=Model.aggregate(data,spec);
  assert.deepEqual(m.series,[[2,6,3],[1,9,7]]);
  assert.equal((m.axis[1]-m.axis[0])/86400000,31);
  assert.equal((m.axis[2]-m.axis[1])/86400000,28);
  assert.ok(Number.isNaN(Model.date('2025-02-29')));
});

test('PlotWitness counts agree across both views', () => {
  const [flows]=scene(examples[3]),[languages]=scene(examples[4]);
  assert.deepEqual(flows.series,[[489,258],[258,19]]);
  assert.deepEqual(languages.series.map(Charts.sum),[277,246,269,277]);
  assert.equal(Charts.sum(flows.series.flat()),1024);
});

test('each chart has finite geometry on phone and desktop and exports an annotated SVG', () => {
  for (const kind of Object.keys(Charts.names)) {
    const which = {Flow:3, Heatmap:4, Scatter:2}[kind] ?? 0;
    for(const smooth of [true,false]){
      const [m,s]=scene(examples[which],{kind,smooth,note:{x:.5,y:.6,text:'<high> & low'}});
      for (const w of [276,600,1050]) {
        const d=Charts.draw(m,s,w,w<400?239:410);
        assert.doesNotMatch(d.body,/NaN|Infinity|undefined/);
        assert.match(d.body,/&lt;high&gt; &amp; low/);
        if (!d.hits.length) assert.ok(d.inspect(w/2,120).rows.length);
      }
      const result=Exporter.figure(s,m,txt=>txt.length*10);
      assert.match(result.svg,/^<svg/);
      assert.ok(result.svg.includes(s.source));
      assert.ok(result.svg.includes(s.title));
      assert.match(result.svg,/&lt;high&gt; &amp; low/);
    }
  }
});

test('each view respects range and legend filters and keeps colors stable', () => {
  const [m,s]=scene(examples[0],{lo:3,hi:15,hidden:['Pop']});
  const d=Charts.draw(m,s,780,360);
  assert.equal(d.colors[0],Charts.palettes.Spectrum[1]);
  assert.equal(d.groups.length,5);
  assert.equal(d.inspect(0,0).title,'1993');
  assert.equal(d.inspect(780,0).title,'2005');
  assert.doesNotMatch(d.body,/data-series="0"/);
});

test('negative weights are refused for thickness encodings', () => {
  const data=Model.parse('x,y\nA,-1\nB,5');
  for(const kind of ['Area','Stream','Ridge','Flow']){
    const [m,s]=scene({data,kind,x:0,y:1,group:-1});
    assert.throws(()=>Charts.draw(m,s,780,360),/negative/);
  }
});

test('scatter keeps repeated observations separate and the tooltip shows raw values', () => {
  const data=Model.parse('x,y\n3,5\n3,6\n5,9');
  const [m,s]=scene({data,kind:'Scatter',x:0,y:1,group:-1});
  assert.equal(m.points.length,3);
  const d=Charts.draw(m,s,780,360);
  assert.equal(d.inspect(d.hits[1].x,d.hits[1].y).rows[0][1],6);
});

test('external strings are escaped in SVG exports', () => {
  const [m,s]=scene(examples[0],{source:'<script>test</script>',title:'X & Y'});
  const {svg}=Exporter.figure(s,m,txt=>txt.length*10);
  assert.doesNotMatch(svg,/<script>/);
  assert.match(svg,/X &amp; Y/);
});
