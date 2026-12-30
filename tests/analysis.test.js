const test=require('node:test');
const assert=require('node:assert/strict');
const Model=global.Model=require('../dist/model.js');
const A=require('../dist/analysis.js');
const d=require('../dist/retail.js')().data;
const base=A.initial(d);
const year={kind:'range',col:0,min:'2025-01-01',max:'2025-12-31'};
const sales={...base,filters:[year]};
test('the retail fixture reconciles from source to rows, cells and totals',()=>{
  const p=A.pivot(d.values,d,base);
  assert.equal(d.values.length,2160);
  assert.equal(p.total,36506845);
  assert.equal(p.entries[0].key,'Furniture');
  assert.equal(p.entries[0].total,9535176);
  assert.equal(p.entries[0].cells.get('Sweden'),3113882);
  const rows=A.filter(d,[{kind:'set',col:1,values:['Furniture']},{kind:'set',col:2,values:['Sweden']}]);
  assert.equal(rows.length,72);
  assert.equal(A.summary(rows,5,'Sum'),1066918);
});
test('comparison aligns previous months and holds other filters constant',()=>{
  const rows=A.filter(d,sales.filters);
  const cmp=A.comparison(d,sales,rows);
  assert.equal(rows.length,720);
  assert.equal(A.summary(rows,4,'Sum'),14375745);
  assert.equal(A.summary(cmp.prior,4,'Sum'),12144439);
  assert.equal(cmp.lookup.size,12);
  assert.equal(cmp.complete,true);
  assert.equal(A.summary(rows,5,'Ratio %',4).toFixed(2),'30.91');
  assert.equal(A.summary(cmp.prior,5,'Ratio %',4).toFixed(2),'31.30');
  const b={...base,filters:[year,{kind:'set',col:1,values:['Decor','Kitchen']}]};
  const restricted=A.comparison(d,b,A.filter(d,b.filters));
  assert.equal(restricted.prior.length,240);
  assert.equal(A.filter(d,b.filters,1).length,720);
});
test('an incomplete prior period cannot supply a headline comparison',()=>{
  const partial={...d,values:d.values.filter(r=>!r[0].startsWith('2024-07'))};
  assert.equal(A.comparison(partial,sales,A.filter(partial,sales.filters)).complete,false);
  assert.equal(A.comparison(d,base,d.values),null);
});
test('date grains sort chronologically and recombine quarters',()=>{
  const points=A.trend(d.values,d,{...base,grain:'Quarter'});
  assert.equal(points.length,12);
  assert.equal(points[0].key,'2023 Q1');
  assert.equal(points.at(-1).key,'2025 Q4');
  assert.equal(points.reduce((sum,p)=>sum+p.value,0),36506845);
  const p=A.pivot(d.values,d,{...base,columns:0,grain:'Year'});
  assert.deepEqual(p.keys,['2023','2024','2025']);
  assert.equal(p.totals.get('2025'),14375745);
});
test('ratio totals use valid paired sums, including zero and missing denominators',()=>{
  const t=Model.parse('Item,Group,Gain,Sales\nA,X,30,100\nB,Y,30,300\nC,Y,100,');
  const b={...A.initial(t),by:0,columns:1,agg:'Ratio %',denominator:3};
  const p=A.pivot(t.values,t,b);
  assert.equal(p.total,15);
  assert.equal(p.entries[0].total,30);
  assert.equal(p.entries[1].total,10);
  assert.equal(p.entries[2].total,null);
  assert.equal(A.summary([['1','0']],0,'Ratio %',1),null);
});
test('row formulas handle precedence, escaped names, dependencies and missing numbers',()=>{
  const source=Model.table('X',['p]rice','N'],[[6,2],[4,0],[null,1]]);
  const t=A.calculate(source,[{name:'unit',expr:'[p]]rice] / [N]'},{name:'result',expr:'-([unit] + 1) * 2 + 3e-1'}]);
  assert.deepEqual(t.values.map(r=>r.slice(2)),[['3','-7.7'],['',''],['','']]);
  assert.equal(source.cols.length,2);
});
test('formulas reject unknown fields, duplicates and expressions outside the grammar',()=>{
  for(const expr of ['[missing]','[Revenue] +','x()','(1+2','1 2','[Profit].constructor','1e355']){
    assert.throws(()=>A.compile(expr,d.cols));
  }
  assert.throws(()=>A.calculate(d,[{name:'Revenue',expr:'1'}]));
});
test('ranges are inclusive, blanks do not turn into zero and profile retains zero',()=>{
  const t=Model.parse('Item,Qty\nA,0\nB,\nA,2\nC,-2');
  const profile=A.profile(t.values,t);
  assert.deepEqual(profile[1],{name:'Qty',type:'number',unique:3,min:-2,max:2,missing:1,median:0});
  assert.equal(A.filter(t,[{col:1,kind:'blank'}]).length,1);
  assert.equal(A.filter(t,[{col:1,kind:'filled'}]).length,3);
  assert.equal(A.filter(t,[{col:1,kind:'range',min:'0',max:'2'}]).length,2);
});
test('nonadditive totals are calculated on rows and missing combinations stay empty',()=>{
  const t=Model.parse('Item,Type,Value\nC,X,1\nC,X,1\nZ,Y,10');
  const totals={Mean:4,Median:1,Min:1,Max:10,Sum:12,Count:3,Distinct:2};
  for(const [agg,v] of Object.entries(totals)){
    const b={...A.initial(t),agg};
    const p=A.pivot(t.values,t,b);
    assert.equal(p.total,v);
    assert.equal(A.pivotTable(p,t,b).values[0].filter(x=>x==='').length,1);
  }
  assert.equal(A.summary([],2,'Sum'),null);
});
test('pivot export preserves quoted labels and escapes spreadsheet formulas',()=>{
  const t=Model.table('X',['k','t','v'],[['=2+2','"x"',1]]);
  const b=A.initial(t);
  const csv=Model.csv(A.pivotTable(A.pivot(t.values,t,b),t,b),true);
  assert.ok(csv.includes('"""x"""'));
  assert.ok(csv.includes("'=2+2"));
});
test('rolling averages require a full window and propagate gaps',()=>{
  assert.deepEqual(A.rolling([1,2,3,null,1,1,1]),[null,null,2,null,null,null,1]);
});
test('restored dashboard settings must use valid fields, ranges and aggregations',()=>{
  assert.equal(A.validate(d,base),base);
  for(const patch of [{axis:999},{agg:'Mode'},{filters:[year,year]},{filters:[{...year,max:'2025-02-31'}]},
    {agg:'Ratio %',denominator:1},{measure:-1},{limit:25000},{filters:[{col:1,kind:'set',values:[]}]}]){
    assert.throws(()=>A.validate(d,{...base,...patch}));
  }
});

function fixture(){
  const raw=Model.parse('Key,Price,Cost\n01,5,3\n01,4,1\n02,4,3\n,10,5');
  const formulas=[{name:'Margin',expr:'[Price]-[Cost]'}],data=A.calculate(raw,formulas);
  return {raw,formulas,data,x:0,y:3,group:-1,board:{...A.initial(data),measure:3,
    filters:[{col:3,kind:'range',min:'1',max:'3'}]}};
}
test('left join preserves duplicate fact keys, blank rows and existing formula references',()=>{
  const s=fixture(),dim=Model.parse('Key,Team,Margin\n01,East,A\n,Blank,B');
  const p=A.joinPlan(s.raw,dim,0,0);
  assert.deepEqual([p.matched,p.unmatched,p.blanks],[2,2,1]);
  const out=A.join(s,dim,0,0,[1,2],'left');
  assert.deepEqual(out.data.cols,['Key','Price','Cost','Team','Margin (2)','Margin']);
  assert.deepEqual(out.data.values.map(r=>r[3]),['East','East','','']);
  assert.equal(out.y,5);
  assert.equal(out.board.measure,5);
  assert.equal(out.group,-1);
  assert.equal(out.board.filters[0].col,5);
  assert.equal(A.summary(A.filter(out.data,out.board.filters),5,'Sum'),6);
  assert.equal(s.raw.cols.length,3);
  assert.equal(s.board.filters[0].col,3);
});
test('inner join keeps only exact matches, avoiding numeric ID coercion',()=>{
  const s=fixture(),dim=Model.parse('ID,Team\n1,West\n02,East');
  const out=A.join(s,dim,0,0,[1],'inner');
  assert.deepEqual(out.data.values,[['02','4','3','East','1']]);
});
test('a join with ambiguous lookup keys or no matches stops before changing data',()=>{
  const s=fixture(),dim=Model.parse('ID,Team\n01,West\n01,East');
  assert.deepEqual(A.joinPlan(s.raw,dim,0,0).duplicates,['01']);
  assert.throws(()=>A.join(s,dim,0,0,[1],'left'),/unique/);
  assert.throws(()=>A.join(s,Model.parse('ID,Team\n1,A'),0,0,[1],'left'),/No matching/);
  assert.throws(()=>A.join(s,Model.parse('ID,Team\n01,A'),0,0,[],'left'),/new field/);
});
test('the first year has no artificial comparison against a missing year',()=>{
  const b={...base,filters:[{...year,min:'2023-01-01',max:'2023-12-31'}]};
  assert.equal(A.comparison(d,b,A.filter(d,b.filters)),null);
});
