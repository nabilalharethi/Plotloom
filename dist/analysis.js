/* Stateless calculations shared by the dashboard, drill-downs and exports. */
const Analysis = (() => {
  const {number, check} = Model;
  const aggregations = ['Sum','Mean','Median','Min','Max','Count','Distinct','Ratio %'];
  const grains = ['Original','Month','Quarter','Year'];
  const valid = x => Number.isFinite(x) && Math.abs(x)<1e100;
  const distinct = a => [...new Set(a)];
  const compare = new Intl.Collator('en',{numeric:true}).compare;

  // Grammar accepts decimal numbers, bracketed fields, parentheses and + - * /.
  // Compile closures directly instead of evaluating arbitrary JavaScript.
  function compile(expression,cols) {
    check(typeof expression==='string' && expression.length<=400,'Use up to 400 characters.');
    const src=expression.trim();
    let at=0;
    const skip=()=>{while(/\s/.test(src[at]||''))at++;};
    const eat=c=>{skip();if(src[at]===c){at++;return true;}return false;};
    function atom(){
      if(eat('+'))return atom();
      if(eat('-')){const f=atom();return r=>-f(r);}
      if(eat('(')){
        const f=add();
        check(eat(')'),'Close the parentheses.');
        return f;
      }
      if(eat('[')){
        let field='';
        while(at<src.length){
          if(src[at]===']'){
            at++;
            if(src[at]!==']'){
              const i=cols.indexOf(field);
              check(i>=0,'Unknown field ['+field+'].');
              return r=>number(r[i]);
            }
          }
          field+=src[at++];
        }
        throw new Error('Close the field name with ].');
      }
      const m=/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i.exec(src.slice(at));
      check(m,'Expected a number, [field] or parentheses at position '+(at+1)+'.');
      at+=m[0].length;
      const n=Number(m[0]);
      check(valid(n),'Number is too large.');
      return ()=>n;
    }
    function chain(next,ops){
      let left=next();
      while(true){
        skip();
        if(at>=src.length||!ops.includes(src[at]))break;
        const op=src[at++], l=left, right=next();
        left=r=>{
          const a=l(r), b=right(r);
          if(!valid(a)||!valid(b))return NaN;
          return op==='+'?a+b:op==='-'?a-b:op==='*'?a*b:b===0?NaN:a/b;
        };
      }
      return left;
    }
    function add(){return chain(()=>chain(atom,'*/'),'+-');}
    const fn=add();
    check(at===src.length,'Unexpected input at position '+(at+1)+'.');
    return row=>{const n=fn(row);return valid(n)?Number(n.toPrecision(14)):null;};
  }
  function calculate(source,formulas) {
    check(Array.isArray(formulas)&&formulas.length<=20,'Use up to 20 calculated fields.');
    if(!formulas.length)return source;
    const cols=source.cols.slice(), types=source.types.slice();
    check(cols.length+formulas.length<=100 && (cols.length+formulas.length)*source.values.length<=400000,
      'The additional fields would exceed the table limit.');
    const functions=formulas.map(({name,expr})=>{
      check(typeof name==='string'&&name===name.trim()&&name.length>0&&name.length<=100&&!cols.includes(name),
        'Give the calculated field a unique name of up to 100 characters.');
      const fn=compile(expr,cols);
      cols.push(name); types.push('number');
      return fn;
    });
    const values=source.values.map(input=>{
      const row=input.slice();
      for(const f of functions)row.push(String(f(row)??''));
      return row;
    });
    return {name:source.name,cols,types,values};
  }
  // Match exact strings. A single lookup record may enrich many fact rows.
  function joinPlan(source,lookup,leftKey,rightKey){
    check(source.cols[leftKey]&&lookup.cols[rightKey],'Select a key on both sides.');
    const index=new Map(),duplicates=new Set();
    let blanks=0;
    for(const r of lookup.values){
      const k=r[rightKey];
      if(!k){blanks++;continue;}
      if(index.has(k))duplicates.add(k);
      else index.set(k,r);
    }
    const matches=source.values.map(r=>index.get(r[leftKey]));
    const matched=matches.filter(Boolean).length;
    return {matched,unmatched:matches.length-matched,duplicates:[...duplicates],blanks,matches};
  }
  function join(state,lookup,leftKey,rightKey,selected,mode){
    const source=state.raw;
    check(['left','inner'].includes(mode),'Choose a left or inner join.');
    const plan=joinPlan(source,lookup,leftKey,rightKey);
    check(!plan.duplicates.length,'Each nonblank lookup key must be unique.');
    check(plan.matched,'No matching keys. Check the two fields and their formatting.');
    check(selected.length&&new Set(selected).size===selected.length&&selected.every(i=>Number.isInteger(i)&&i!==rightKey&&lookup.cols[i]),
      'Choose at least one new field from the lookup table.');
    const size=source.cols.length+selected.length+state.formulas.length;
    const count=mode==='left'?source.values.length:plan.matched;
    check(size<=100&&count*size<=400000,'Join would exceed 100 fields or 400,000 cells. Choose fewer fields.');
    const names=new Set(state.data.cols);
    const extra=selected.map(i=>{
      const name=lookup.cols[i];
      let candidate=name,suffix=1;
      while(names.has(candidate)){
        const tag=' ('+(++suffix)+')';
        candidate=name.slice(0,100-tag.length).trimEnd()+tag;
      }
      names.add(candidate);
      return candidate;
    });
    let bytes=0;
    const encoder=new TextEncoder();
    const rows=[];
    for(const [i,row] of source.values.entries()){
      const match=plan.matches[i];
      if(!match&&mode==='inner')continue;
      const next=[...row,...selected.map(j=>match?.[j]??'')];
      bytes+=encoder.encode(JSON.stringify(next)).length+1;
      check(bytes<30000000,'Joined data is too large to save. Choose fewer fields.');
      rows.push(next);
    }
    const raw=Model.table(source.name,[...source.cols,...extra],rows);
    const data=calculate(raw,state.formulas);
    // Appended source fields are inserted before any derived fields.
    const move=i=>i>=source.cols.length?i+selected.length:i;
    const board={...state.board,filters:state.board.filters.map(f=>({...f,col:move(f.col)}))};
    for(const key of ['axis','by','columns','measure','denominator'])board[key]=move(board[key]);
    validate(data,board);
    return {raw,data,board,x:move(state.x),y:move(state.y),group:move(state.group)};
  }
  function initial(d) {
    const ids=d.cols.map((_,i)=>i);
    const date=ids.find(i=>d.types[i]==='date');
    const year=ids.find(i=>d.types[i]==='number'&&/^(year|month|week|day|hour)$/i.test(d.cols[i]));
    const dims=ids.filter(i=>d.types[i]==='text');
    const nums=ids.filter(i=>d.types[i]==='number'&&i!==year);
    const measure=nums[0]??-1, axis=date??year??dims[0]??nums[1]??0;
    const by=dims.find(i=>i!==axis)??dims[0]??axis;
    const columns=dims.find(i=>i!==by)??(by!==axis?axis:-1);
    return {axis,by,columns,measure,denominator:nums[1]??measure,grain:date!=null?'Month':'Original',
      agg:measure<0?'Count':'Sum',filters:[],average:true,limit:6,sort:'High'};
  }
  function validate(d,b){
    const index=i=>Number.isInteger(i)&&i>=0&&i<d.cols.length;
    for(const k of ['axis','by','columns','measure','denominator']){
      check(index(b[k])||(['columns','measure','denominator'].includes(k)&&b[k]===-1),'Invalid field for '+k+'.');
    }
    check(b.columns!==b.by,'Choose different fields for rows and columns.');
    check(aggregations.includes(b.agg) && grains.includes(b.grain) && ['High','Low','Name'].includes(b.sort),'Invalid dashboard settings.');
    check([5,6,10,20].includes(b.limit) && typeof b.average==='boolean','Invalid display settings.');
    check(b.measure!==-1||b.agg==='Count','Select a field for this summary.');
    check(b.measure<0||['Distinct','Count'].includes(b.agg)||d.types[b.measure]==='number','Choose a numeric measure.');
    check(b.agg!=='Ratio %'||d.types[b.denominator]==='number','Choose a numeric denominator.');
    check(d.types[b.axis]==='date'||b.grain==='Original','Only dates support time grouping.');
    check(Array.isArray(b.filters)&&b.filters.length<=d.cols.length,'Invalid filter list.');
    const fields=new Set();
    for(const f of b.filters){
      check(index(f.col)&&!fields.has(f.col),'Invalid or duplicate filter.');
      fields.add(f.col);
      if(f.kind==='set'){
        check(Array.isArray(f.values)&&f.values.length>0&&f.values.length<=25000&&f.values.every(s=>typeof s==='string'),'Choose at least one value.');
      }else if(f.kind==='range'){
        const parse=d.types[f.col]==='date'?Model.date:number;
        check(d.types[f.col]!=='text' && typeof f.min==='string' && typeof f.max==='string' &&
          Number.isFinite(parse(f.min)) && Number.isFinite(parse(f.max)) && parse(f.min)<=parse(f.max),'Use a valid range with the lower bound first.');
      }else check(f.kind==='blank'||f.kind==='filled','Unknown filter type.');
    }
    return b;
  }
  function filter(data,filters,except=-1){
    const rules=filters.filter(f=>f.col!==except).map(f=>{
      if(f.kind==='set'){
        const allowed=new Set(f.values);
        return r=>allowed.has(r[f.col]);
      }
      if(f.kind==='range'){
        const parse=data.types[f.col]==='date'?Model.date:number;
        const low=parse(f.min),high=parse(f.max);
        return r=>{const v=parse(r[f.col]);return v>=low && v<=high;};
      }
      return r=>Boolean(r[f.col])===(f.kind==='filled');
    });
    return rules.length?data.values.filter(r=>rules.every(test=>test(r))):data.values;
  }
  function bucket(key,grain){
    if(!key||grain==='Original')return key;
    if(grain==='Month')return key.slice(0,7);
    if(grain==='Year')return key.slice(0,4);
    return key.slice(0,4)+' Q'+Math.ceil(+key.slice(5,7)/3);
  }
  function split(rows,key){
    const groups=new Map();
    for(const r of rows){
      const k=key(r);
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push(r);
    }
    return groups;
  }
  function median(nums){
    nums.sort((a,b)=>a-b);
    const m=Math.floor(nums.length/2);
    return nums.length%2 ? nums[m] : (nums[m-1]+nums[m])/2;
  }
  function summary(rows,field,agg,denominator){
    if(!rows?.length)return null;
    if(field===-1)return rows.length;
    if(agg==='Ratio %'){
      let num=0,den=0;
      for(const row of rows){
        const x=number(row[field]),y=number(row[denominator]);
        if(valid(x)&&valid(y)){num+=x;den+=y;}
      }
      const ratio=num/den*100;
      return den!==0&&valid(ratio)?ratio:null;
    }
    const raw=rows.map(r=>r[field]).filter(Boolean);
    if(agg==='Count')return raw.length;
    if(agg==='Distinct')return new Set(raw).size;
    const nums=raw.map(number).filter(valid);
    if(!nums.length)return null;
    if(agg==='Median')return median(nums);
    if(agg==='Max')return Math.max(...nums);
    if(agg==='Min')return Math.min(...nums);
    const sum=nums.reduce((a,b)=>a+b,0);
    return agg==='Mean'?sum/nums.length:sum;
  }
  function sorted(keys,type){
    return keys.sort((a,b)=>a===''||b==='' ? Number(a==='')-Number(b==='') : type==='number'?number(a)-number(b):compare(a,b));
  }
  function pivot(rows,d,b){
    const value=rs=>summary(rs,b.measure,b.agg,b.denominator);
    const column=r=>b.columns===b.axis?bucket(r[b.columns],b.grain):r[b.columns];
    const cols=b.columns<0?new Map():split(rows,column);
    const keys=sorted([...cols.keys()],d.types[b.columns]);
    const entries=[...split(rows,r=>r[b.by])].map(([key,rs])=>{
      const cells=new Map();
      if(b.columns>=0)for(const [k,part] of split(rs,column))cells.set(k,value(part));
      return {key,cells,total:value(rs),count:rs.length};
    });
    const order=b.sort==='Low'?1:-1;
    entries.sort((a,c)=>b.sort==='Name'?compare(a.key,c.key):
      (a.total==null)-(c.total==null)||order*(a.total-c.total)||compare(a.key,c.key));
    // Recompute medians, distinct counts, ratios and means on the original rows.
    const totals=new Map([...cols].map(([k,rs])=>[k,value(rs)]));
    return {entries,keys,totals,total:value(rows)};
  }
  function pivotTable(p,d,b){
    check((p.entries.length+1)*(p.keys.length+2)<=400000,'Narrow the pivot with a filter before exporting.');
    const str=n=>n==null?'':String(n);
    const row=(key,cells,total)=>[key,...p.keys.map(k=>str(cells.get(k))),str(total)];
    return {cols:[d.cols[b.by],...p.keys.map(k=>k||'(blank)'),'Grand total'],
      values:[...p.entries.map(e=>row(e.key||'(blank)',e.cells,e.total)),row('Grand total',p.totals,p.total)]};
  }
  function trend(rows,d,b){
    const groups=split(rows,r=>bucket(r[b.axis],b.grain));
    const keys=sorted([...groups.keys()].filter(Boolean),d.types[b.axis]);
    return keys.map(k=>({key:k,rows:groups.get(k),value:summary(groups.get(k),b.measure,b.agg,b.denominator)}));
  }
  function comparison(d,b,rows){
    if(d.types[b.axis]!=='date')return null;
    const mask=b.filters.find(f=>f.col===b.axis);
    if(!mask||mask.kind!=='range')return null;
    const year=mask.min.slice(0,4);
    if(mask.min!==year+'-01-01'||mask.max!==year+'-12-31')return null;
    const prev=String(Number(year)-1).padStart(4,'0');
    if(!d.values.some(r=>r[b.axis].startsWith(prev+'-')))return null;
    const months=new Set(rows.map(r=>r[b.axis].slice(5,7)));
    const prior=filter(d,b.filters,b.axis).filter(r=>r[b.axis].startsWith(prev+'-')&&months.has(r[b.axis].slice(5,7)));
    const complete=months.size>0&&months.size===new Set(prior.map(r=>r[b.axis].slice(5,7))).size;
    const lookup=new Map(trend(prior,d,b).map(p=>[year+p.key.slice(4),p.value]));
    return {year,prev,prior,complete,lookup};
  }
  function rolling(values,n=3){
    return values.map((v,i)=>{
      if(i+1<n)return null;
      const part=values.slice(i+1-n,i+1);
      return part.some(t=>t==null)?null:part.reduce((a,b)=>a+b,0)/n;
    });
  }
  function profile(rows,d) {
    return d.cols.map((name,i)=>{
      const raw=rows.map(r=>r[i]).filter(Boolean),type=d.types[i];
      const values=type==='number'?raw.map(number).filter(valid):raw;
      const ordered=sorted([...values],type);
      return {name,type,missing:rows.length-raw.length,unique:new Set(raw).size,
        min:ordered[0],max:ordered.at(-1),median:type==='number'&&values.length?median(values):null};
    });
  }
  return {joinPlan,join,comparison,compile,calculate,initial,validate,filter,bucket,aggregations,grains,summary,sorted,pivot,pivotTable,trend,rolling,profile,distinct};
})();
if(typeof module!=='undefined')module.exports=Analysis;
