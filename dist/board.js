/* Linked views use one immutable board specification and share the studio's undo stack. */
const Board=(()=>{
  const A=Analysis;
  const text=n=>n==null?'—':format(n);
  const label=v=>v||'(blank)';
  const options=(items,selected)=>items.map(([v,t])=>`<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(t)}</option>`).join('');
  const fields=()=>state.data.cols.map((name,i)=>[i,name]);
  const numeric=()=>fields().filter(([i])=>state.data.types[i]==='number');
  const pick=(name,key,items)=>`<select aria-label="${name}" data-board="${key}">${options(items,state.board[key])}</select>`;
  const simple=(name,key,list)=>pick(name,key,list.map(k=>[k,k]));
  const fieldRow=(name,control)=>`<label class="field"><span>${name}</span><span class="control">${control}</span></label>`;
  const measureName=(b,d)=>b.measure===-1?'Row count':b.agg==='Ratio %'?d.cols[b.measure]+' / '+d.cols[b.denominator]:
    b.agg+' of '+d.cols[b.measure];
  const title=(b,d)=>b.agg==='Ratio %'?measureName(b,d):d.cols[b.measure]||'Rows';
  const display=(v,b,small=true)=>v==null?'—':b.agg==='Ratio %'?v.toFixed(2)+'%':small?compact(v):text(v);
  const metric=(rows,b)=>A.summary(rows,b.measure,b.agg,b.denominator);
  const section=(name,content,action='')=>`<section><div class="row"><h2>${name}</h2>${action}</div>${content}</section>`;
  const patch=changes=>change({board:{...state.board,...changes}},'filters' in changes);
  const filters=rules=>patch({filters:rules});
  const without=col=>state.board.filters.filter(f=>f.col!==col);
  const mergeRules=rules=>filters([...state.board.filters.filter(f=>!rules.some(r=>r.col===f.col)),...rules]);
  const setRule=(col,values)=>({col,kind:'set',values});
  function setField(key,v){
    const b=state.board,d=state.data;
    const value=typeof b[key]==='number'?Number(v):v;
    const updates={[key]:value};
    if(key==='measure'){
      updates.agg=d.types[value]==='number'?'Sum':'Count';
      updates.denominator=numeric().find(([id])=>id!==value)?.[0]??value;
    }
    if(key==='agg'&&value==='Ratio %'&&d.types[b.denominator]!=='number')updates.denominator=numeric()[0][0];
    if(key==='axis')updates.grain=d.types[value]==='date'?'Month':'Original';
    if(key==='by'&&value===b.columns)updates.columns=b.by===value?-1:b.by;
    patch(updates);
  }
  function bindSelectors(parent){
    parent.querySelectorAll('select[data-board]').forEach(el=>el.onchange=()=>setField(el.dataset.board,el.value));
  }
  function editor(){
    const {board:b,data:d}=state;
    const aggs=b.measure===-1?['Count']:d.types[b.measure]==='number'?A.aggregations:['Count','Distinct'];
    const settings=fieldRow('Field',pick('Field','measure',[[-1,'Row count'],...fields()]))
      +fieldRow('Calculate',simple('Calculate','agg',aggs))
      +(b.agg==='Ratio %'?fieldRow('Divide by',pick('Divide by','denominator',numeric())):'');
    const edits=state.formulas.map((f,i)=>`<button class="editCalc" data-formula="${i}">${icon('calc')}<span class="truncate">${esc(f.name)}</span>${icon('pencil')}</button>`).join('');
    const group=fieldRow('X axis',pick('X axis','axis',fields()))
      +(d.types[b.axis]==='date'?fieldRow('Time unit',simple('Time unit','grain',A.grains)):'')
      +fieldRow('Rows',pick('Rows','by',fields()))
      +fieldRow('Columns',pick('Columns','columns',[[-1,'None'],...fields().filter(([i])=>i!==b.by)]))
      +fieldRow('Sort rows',simple('Sort rows','sort',['High','Low','Name']));
    const filterList=fields().map(([i,name])=>{
      const active=b.filters.some(f=>f.col===i);
      return `<button data-filter="${i}" aria-pressed="${active}">${icon(d.types[i])}<span class="truncate">${esc(name)}</span>${icon(active?'check':'add')}</button>`;
    }).join('');
    $('#editor').innerHTML=section('Dataset',`<button class="chooser" id="chooseData">${icon('data')}<span class="truncate">${esc(d.name)}</span>${icon('down')}</button>`,
      '<span class="sourceTools"><button class="link" id="join">Join data</button><button class="link" id="profile">Profile</button></span>')
      +section('Measure',settings+edits,`<button class="link" id="formula">${icon('calc')}New field</button>`)
      +section('Breakdown',group)
      +section('Filters',`<div class="filterList">${filterList}</div>`,b.filters.length?'<button class="link" id="resetFilters">Clear all</button>':'')
      +section('Color palette',paletteButton());
    $('#chooseData').onclick=chooseData;
    $('#profile').onclick=profileDialog;
    $('#join').onclick=joinDialog;
    $('#colors').onclick=chooseColors;
    $('#formula').onclick=()=>formulaDialog();
    if($('#resetFilters'))$('#resetFilters').onclick=()=>filters([]);
    $$('[data-formula]').forEach(btn=>btn.onclick=()=>formulaDialog(+btn.dataset.formula));
    $$('[data-filter]').forEach(btn=>btn.onclick=()=>filterDialog(+btn.dataset.filter));
    bindSelectors($('#editor'));
  }
  function joinDialog(){
    const source=state.raw;
    const sample=source.cols.includes('Market')&&state.data.name==='Nordic retail';
    openDialog('Join a lookup table',`<p class="hint">Add columns to ${esc(source.name)} using a shared field. The preview checks every source row, including rows hidden by filters.</p>
      <input type="file" id="lookupFile" accept=".csv,.tsv,.txt,.json" hidden>
      <div class="joinTools"><button class="btn" id="openLookup">${icon('upload')}Choose file</button>${sample?'<button id="sampleLookup" class="link">Try sample teams</button>':''}</div>
      <label class="stack">Or paste a lookup table<textarea rows="4" id="lookupText" placeholder="Market,Team&#10;Sweden,North&#10;Denmark,South" spellcheck="false"></textarea></label>
      <div class="actions"><button id="previewLookup" class="btn primary">Preview join</button></div>`,true);
    const area=$('#lookupText'),file=$('#lookupFile');
    function preview(text,name){
      try{
        Model.check(new Blob([text]).size<10000000,'Choose a lookup table under 10 MB.');
        const lookup=Model.parse(text,name);
        Model.check(lookup.cols.length>1,'Include a key and at least one additional field.');
        configureJoin(lookup);
      }catch(e){error(e);}
    }
    $('#openLookup').onclick=()=>file.click();
    file.onchange=async()=>{
      const f=file.files[0];if(!f)return;
      try{
        Model.check(f.size<10000000,'Choose a lookup table under 10 MB.');
        const text=await f.text();
        if(file.isConnected&&modal.open)preview(text,f.name);
      }catch(e){error(e);}
    };
    if(sample)$('#sampleLookup').onclick=()=>{
      area.value='Market,Sales team\nSweden,North\nDenmark,South\nNorway,West\nFinland,North\nIceland,West';
    };
    $('#previewLookup').onclick=()=>preview(area.value,'Pasted lookup');
  }
  function configureJoin(lookup){
    const source=state.raw;
    const common=source.cols.find(c=>lookup.cols.includes(c));
    const key=(id,title,d)=>`<label class="stack">${title}<select id="${id}">${options(d.cols.map((c,i)=>[i,c]),Math.max(0,d.cols.indexOf(common)))}</select></label>`;
    openDialog('Preview join',`<p class="hint">${esc(source.name)} · ${format(source.values.length)} rows &nbsp; + &nbsp; ${esc(lookup.name)} · ${format(lookup.values.length)} rows</p>
      <div class="pair">${key('leftKey','Source key',source)}${key('rightKey','Lookup key',lookup)}</div>
      <label class="stack">Join type<select id="joinMode"><option value="left">Left · Keep every source row</option><option value="inner">Inner · Keep matching rows only</option></select></label>
      <div id="matchStats" role="status"></div><h3>Fields to add</h3><div id="joinColumns"></div>
      <p class="hint">Keys must match exactly. Blank keys never match. Duplicate field names get a number. The joined table becomes the new source for this project.</p>
      <div class="actions"><button class="btn" id="otherLookup">Change table</button><button class="btn primary" id="joinNow">${icon('join')}Apply join</button></div>`,true);
    const left=$('#leftKey'),right=$('#rightKey'),mode=$('#joinMode');
    function columns(){
      $('#joinColumns').innerHTML=lookup.cols.map((c,i)=>i===+right.value?'':`<label><input type="checkbox" checked data-join="${i}">${esc(c)}</label>`).join('');
    }
    function refresh(){
      error('');
      const plan=A.joinPlan(source,lookup,+left.value,+right.value);
      const issues=plan.duplicates.length?'Duplicate lookup keys · '+plan.duplicates.slice(0,3).join(', ')+'. Choose a unique key or clean the lookup table.':
        !plan.matched?'No matches. Check the key fields.':'';
      const count=mode.value==='left'?source.values.length:plan.matched;
      $('#matchStats').textContent=format(plan.matched)+' matched · '+format(plan.unmatched)+' unmatched · '+format(count)+' output rows'+(plan.blanks?' · '+plan.blanks+' blank lookup keys ignored':'');
      $('#joinNow').disabled=!!issues;
      if(issues)error(issues);
    }
    left.onchange=mode.onchange=refresh;
    right.onchange=()=>{columns();refresh();};
    columns();refresh();
    $('#otherLookup').onclick=joinDialog;
    $('#joinNow').onclick=()=>{
      try{
        const selected=$$('[data-join]:checked').map(el=>+el.dataset.join);
        const joined=A.join(state,lookup,+left.value,+right.value,selected,mode.value);
        const note=state.source?state.source+' + '+lookup.name:source.name+' + '+lookup.name;
        change({...joined,source:note.slice(0,160)},true);
        if(!modal.open)notify(selected.length+' field'+(selected.length===1?'':'s')+' added to '+format(joined.raw.values.length)+' rows');
      }catch(e){error(e);}
    };
  }
  function profileDialog(){
    const profiles=A.profile(model.values,state.data);
    openDialog('Field profile',`<p class="hint">${format(model.values.length)} matching rows · Distinct counts exclude blanks.</p>
      <div class="profileWrap"><table><thead><tr>${['Field','Type','Missing','Distinct','Min','Median','Max'].map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>
      ${profiles.map(p=>'<tr>'+[p.name,p.type,p.missing,p.unique,p.min,p.median,p.max].map(v=>`<td>${esc(typeof v==='number'?text(v):v??'—')}</td>`).join('')+'</tr>').join('')}
      </tbody></table></div>`,true);
    modal.classList.add('profileDialog');
  }
  function formulaDialog(i=state.formulas.length){
    const old=state.formulas[i],cols=state.data.cols.slice(0,state.raw.cols.length+i);
    const ref=c=>'['+c.replaceAll(']',']]')+']';
    openDialog(old?'Edit calculated field':'New calculated field',`<form id="calcForm">
      <label class="stack">Field name<input type="text" id="calcName" maxlength="100" required value="${esc(old?.name||'')}" ${old?'readonly':''} placeholder="Net revenue"></label>
      <label class="stack">Formula<textarea id="expression" rows="3" required placeholder="[Revenue] - [Cost]" spellcheck="false">${esc(old?.expr||'')}</textarea></label>
      <p class="hint">Select fields to insert them. Use +, −, *, / and parentheses. Missing numbers and division by zero return blanks.</p>
      <div class="inserts">${cols.map((c,j)=>`<button type="button" data-insert="${j}">${esc(c)}</button>`).join('')}</div>
      <div id="calcPreview" role="status"></div>
      <div class="actions">${old&&i===state.formulas.length-1?'<button type="button" class="danger" id="removeCalc">Remove field</button>':''}<button class="btn primary">${old?'Apply changes':'Create field'}</button></div></form>`,true);
    const expr=$('#expression');
    const preview=()=>{
      let result='Enter an expression to preview the first three matching rows.';
      if(expr.value.trim())try{
        const fn=A.compile(expr.value.replaceAll('−','-'),cols);
        const first=model.values.slice(0,3).map(row=>text(fn(row)));
        result=first.length?'Preview  ·  '+first.join('   ·   '):'No rows match these filters.';
      }catch(e){result=e.message;}
      $('#calcPreview').textContent=result;
    };
    expr.oninput=preview;preview();
    $$('[data-insert]').forEach(btn=>btn.onclick=()=>{
      expr.setRangeText(ref(cols[+btn.dataset.insert]),expr.selectionStart,expr.selectionEnd,'end');
      expr.focus();preview();
    });
    $('#calcForm').onsubmit=e=>{
      e.preventDefault();
      try{
        const formulas=state.formulas.slice();
        formulas[i]={name:$('#calcName').value.trim(),expr:expr.value.replaceAll('−','-')};
        const data=A.calculate(state.raw,formulas);
        const board=old?state.board:{...state.board,measure:data.cols.length-1,agg:'Sum',denominator:numeric()[0]?.[0]??data.cols.length-1};
        change({formulas,data,board},true);
      }catch(err){error(err);}
    };
    if($('#removeCalc'))$('#removeCalc').onclick=()=>{
      const formulas=state.formulas.slice(0,-1),data=A.calculate(state.raw,formulas);
      const b=state.board,n=data.cols.length,defaults=A.initial(data);
      const board={...b,filters:without(n)};
      for(const key of ['axis','by','columns','measure','denominator']){
        if(board[key]===n)board[key]=defaults[key];
      }
      if(b.measure===n||b.denominator===n)Object.assign(board,{measure:defaults.measure,agg:defaults.agg,denominator:defaults.denominator});
      if(b.axis===n)board.grain=defaults.grain;
      if(board.columns===board.by)board.columns=-1;
      const remap=[state.x,state.y,state.group].includes(n)?Model.recommend(data):{};
      change({formulas,data,board,...remap},true);
    };
  }
  function filterDialog(col=state.board.by){
    const d=state.data,f=state.board.filters.find(rule=>rule.col===col),type=d.types[col];
    const ordered=A.sorted(A.distinct(d.values.map(r=>r[col])),type);
    const modes=[['set','Selected values'],['blank','Is blank'],['filled','Is not blank']];
    if(type!=='text'&&ordered.some(Boolean))modes.unshift(['range','Inclusive range']);
    const chosen=new Set(f?.values||[]);
    openDialog('Filter rows',`<div class="pair"><label class="stack">Field<select id="filterField">${options(fields(),col)}</select></label>
      <label class="stack">Match<select id="filterMode">${options(modes,f?.kind||modes[0][0])}</select></label></div>
      <div id="filterControls"></div><div class="actions">${f?'<button class="danger" id="removeFilter">Remove filter</button>':''}
      <button class="btn primary" id="applyFilter">Apply filter</button></div>`);
    $('#filterField').onchange=e=>filterDialog(+e.target.value);
    const mode=$('#filterMode');
    function controls(){
      const body=$('#filterControls');
      if(mode.value==='range'){
        const items=ordered.filter(Boolean);
        const bounds=[f?.min??items[0],f?.max??items.at(-1)];
        body.innerHTML=`<div class="pair">${bounds.map((v,i)=>`<label class="stack">${i?'To':'From'}<input type="text" id="bound${i}" value="${esc(v)}"></label>`).join('')}</div>
          <p class="hint">${type==='date'?'Enter ISO dates such as 2025-01 or 2025-01-31.':'Both bounds are included.'}</p>`;
      }else if(mode.value==='set'){
        body.innerHTML=`<input type="search" id="findValue" aria-label="Find a value" placeholder="Find a value">
          <div class="row pickActions"><button id="selectAll" class="link">Select matches</button><button id="clearValues" class="link">Clear</button><small id="selection"></small></div>
          <div id="filterValues"></div>`;
        function list(){
          const q=$('#findValue').value.toLowerCase();
          const matches=ordered.filter(v=>label(v).toLowerCase().includes(q));
          const count=()=>$('#selection').textContent=chosen.size+' selected';
          count();
          $('#filterValues').innerHTML=matches.slice(0,150).map((v,j)=>`<label><input type="checkbox" data-choice="${j}" ${chosen.has(v)?'checked':''}>${esc(label(v))}</label>`).join('')+
            (matches.length>150?'<small>Showing the first 150. Search to narrow the list.</small>':matches.length?'':'<small>No matches</small>');
          $$('[data-choice]').forEach(box=>box.onchange=()=>{
            const v=matches[+box.dataset.choice];
            if(box.checked)chosen.add(v);else chosen.delete(v);
            count();
          });
          $('#selectAll').onclick=()=>{matches.forEach(v=>chosen.add(v));list();};
          $('#clearValues').onclick=()=>{chosen.clear();list();};
        }
        $('#findValue').oninput=list;list();
      }else body.innerHTML='';
    }
    mode.onchange=controls;controls();
    if(f)$('#removeFilter').onclick=()=>filters(without(col));
    $('#applyFilter').onclick=()=>{
      const rule={kind:mode.value,col};
      if(rule.kind==='range')Object.assign(rule,{min:$('#bound0').value.trim(),max:$('#bound1').value.trim()});
      if(rule.kind==='set')rule.values=[...chosen];
      mergeRules([rule]);
    };
  }
  function ruleText(f){
    return f.kind==='range'?f.min+' to '+f.max:f.kind==='set'?(f.values.length>3?f.values.length+' selected':f.values.map(label).join(', ')):
      f.kind==='blank'?'is blank':'is not blank';
  }
  function toolbar(){
    const {board:b,data:d}=state;
    const years=d.types[b.axis]==='date'?A.distinct(d.values.map(r=>r[b.axis].slice(0,4)).filter(Boolean)).sort().reverse():[];
    const f=b.filters.find(rule=>rule.col===b.axis);
    const current=f?.kind==='range'&&f.min.endsWith('-01-01')&&f.max===f.min.slice(0,4)+'-12-31'?f.min.slice(0,4):f?'custom':'';
    const available=new Set(years);
    const items=[['','All dates'],...years.map(y=>[y,available.has(String(+y-1))?y+' vs '+(+y-1):y])];
    if(current==='custom'||current&&!years.includes(current))items.push([current,'Filtered dates']);
    $('#periodMenu').innerHTML=years.length?`<span class="control">${icon('date')}<select id="datePeriod" aria-label="Period">${options(items,current)}</select></span>`:'';
    if(years.length)$('#datePeriod').onchange=e=>{
      const y=e.target.value;
      if(!y)filters(without(b.axis));
      else if(y!=='custom')mergeRules([{kind:'range',col:b.axis,min:y+'-01-01',max:y+'-12-31'}]);
    };
    $('#viewTitle').innerHTML=`<h1>${view[0].toUpperCase()+view.slice(1)}</h1><small>${format(model.values.length)} of ${format(d.values.length)} rows</small>`;
    $('#applied').innerHTML=b.filters.map(rule=>{
      const name=d.cols[rule.col]+' · '+ruleText(rule);
      return `<span class="chip"><button data-rule="${rule.col}" title="${esc(name)}">${esc(short(name,46))}</button>
        <button data-drop="${rule.col}" aria-label="Remove ${esc(d.cols[rule.col])} filter">${icon('close')}</button></span>`;
    }).join('')+(b.filters.length?'<button id="clearApplied" class="link">Clear all</button>':'');
    $$('[data-rule]').forEach(btn=>btn.onclick=()=>filterDialog(+btn.dataset.rule));
    $$('[data-drop]').forEach(btn=>btn.onclick=()=>filters(without(+btn.dataset.drop)));
    if($('#clearApplied'))$('#clearApplied').onclick=()=>filters([]);
  }
  const pos=(i,n)=>n<2?.5:i/(n-1);
  function spark(values,color){
    const nums=values.filter(Number.isFinite);
    if(nums.length<2)return '';
    const lo=Math.min(...nums),span=Math.max(...nums)-lo;
    const points=values.map((v,i)=>v==null?'':(i&&values[i-1]!=null?'L':'M')+
      (2+96*pos(i,values.length)).toFixed(1)+' '+(span?32-29*(v-lo)/span:17).toFixed(1)).join('');
    return `<svg aria-hidden="true" viewBox="0 0 100 35"><path stroke="${color}" fill="none" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round" d="${points}"/></svg>`;
  }
  function kpis(points,cmp){
    const b=state.board,d=state.data;
    const color=state.palette==='Spectrum'?['#6144e7','#0eaa94','#f18b30','#3484de']:palettes[state.palette];
    const fields=numeric().map(([i])=>i).filter(i=>i!==b.axis);
    if(!fields.slice(0,4).includes(b.measure))fields.unshift(b.measure);
    if(fields.length<4&&!fields.includes(-1))fields.push(-1);
    const list=fields.slice(0,4);
    return `<div class="kpis" style="--count:${list.length}">`+list.map((i,j)=>{
      const active=i===b.measure,spec=active?b:{measure:i,agg:i===-1?'Count':'Sum'};
      const v=metric(model.values,spec),name=measureName(spec,d),ratio=spec.agg==='Ratio %';
      let delta='';
      if(cmp){
        const prior=metric(cmp.prior,spec);
        const change=cmp.complete&&v!=null&&prior!=null&&(ratio||prior!==0)?
          (v-prior)*(ratio?1:100/Math.abs(prior)):null;
        const desc=!Number.isFinite(change)?'No comparable value':(change>0?'+':'')+change.toFixed(2)+(ratio?' pp':'%')+' vs '+cmp.prev;
        delta=`<small class="delta ${change>0?'gain':change<0?'loss':''}" title="Previous · ${esc(display(prior,spec,false))}">${desc}</small>`;
      }
      const series=d.types[b.axis]==='text'||points.length>500?'':spark(points.map(p=>active?p.value:metric(p.rows,spec)),color[j]);
      return `<button data-kpi="${i}" class="kpi" title="${esc(name)} · ${esc(display(v,spec,false))}" aria-pressed="${active}">
        <span class="kpiLabel truncate">${esc(name)}</span><span class="reading"><strong>${display(v,spec)}</strong>${series}</span>${delta}</button>`;
    }).join('')+'</div>';
  }
  function ranks(){
    const b=state.board,d=state.data;
    const rule=b.filters.find(f=>f.col===b.by);
    const rows=A.filter(d,b.filters,b.by);
    const all=A.pivot(rows,d,{...b,columns:-1}).entries;
    const groups=all.slice(0,b.limit);
    const min=Math.min(0,...groups.map(g=>g.total)),max=Math.max(0,...groups.map(g=>g.total));
    const scale=v=>(v-min)/(max-min||1)*100;
    const active=new Set(model.values.map(r=>r[b.by]));
    const header=`<div class="panelHead"><h2>By ${esc(d.cols[b.by])}</h2>${pick('Visible groups','limit',[5,6,10,20].map(v=>[v,(b.sort==='Low'?'Bottom ':b.sort==='Name'?'First ':'Top ')+v]))}</div>`;
    return header+`<div class="rankList">`+groups.map(g=>{
      const value=g.total??0;
      const selected=rule&&active.has(g.key);
      return `<button data-rank="${esc(g.key)}" aria-pressed="${!!selected}" class="rank ${rule&&!selected?'muted':''}"
        title="${esc(label(g.key))} · ${esc(display(g.total,b,false))} · Shift-click to combine">
        <span class="rankTitle"><span class="truncate">${esc(label(g.key))}</span><b>${display(g.total,b)}</b></span>
        <span class="track"><span style="left:${scale(Math.min(0,value))}%;width:${Math.abs(scale(value)-scale(0))}%;background:${value<0?'#d76828':'var(--main)'}"></span>${min<0?`<i style="left:${scale(0)}%"></i>`:''}</span>
      </button>`;
    }).join('')+'</div>';
  }
  function selectRank(key,multi){
    const b=state.board, prior=b.filters.find(f=>f.col===b.by&&f.kind==='set');
    const chosen=new Set(multi||prior?.values.length===1?prior?.values:[]);
    if(chosen.has(key))chosen.delete(key);
    else{if(!multi)chosen.clear();chosen.add(key);}
    if(!chosen.size)filters(without(b.by));
    else mergeRules([setRule(b.by,[...chosen])]);
  }
  function dateLabel(key){
    if(!/^\d{4}-\d\d$/.test(key))return short(key,12);
    return new Date(key+'-01T00:00:00Z').toLocaleString('en',{month:'short',timeZone:'UTC'})+' ’'+key.slice(2,4);
  }
  function selectSpan(points,a,z){
    const b=state.board,d=state.data,col=b.axis;
    const values=A.sorted(A.distinct(points.slice(Math.min(a,z),Math.max(a,z)+1).flatMap(p=>p.rows.map(r=>r[col]))),d.types[col]);
    if(d.types[col]==='text')mergeRules([setRule(col,values)]);
    else mergeRules([{kind:'range',col,min:values[0],max:values.at(-1)}]);
  }
  function drawTrend(points,cmp){
    const mount=$('#trendPlot');
    if(!mount)return;
    const b=state.board,d=state.data;
    const n=points.length,date=d.types[b.axis]==='date',categorical=d.types[b.axis]==='text';
    const values=points.map(p=>p.value);
    const prev=cmp?points.map(p=>cmp.lookup.get(p.key)??null):b.average&&!categorical?A.rolling(values):[];
    const nums=values.concat(prev).filter(Number.isFinite);
    if(!nums.length||n>1500||(categorical&&n>70)){
      mount.innerHTML=`<div class="empty">${!nums.length?'No values to plot.':'Narrow the range or choose an axis with fewer values.'}</div>`;
      return;
    }
    const w=mount.clientWidth,h=mount.clientHeight;
    if(w<90||h<60)return;
    const left=b.agg==='Ratio %'?63:51,right=w-19,height=h-30;
    const low=Math.min(0,...nums),high=Math.max(0,...nums);
    const magnitude=Math.pow(10,Math.floor(Math.log10((high-low||1)/4)));
    const step=[1,1.5,2,2.5,3,4,5,6,8,10].find(a=>a*magnitude>=(high-low||1)/4)*magnitude;
    if(!Number.isFinite(step)||step<=0){
      mount.innerHTML='<div class="empty">Rescale extreme values to plot this measure.</div>';
      return;
    }
    const lo=Math.floor(low/step),hi=Math.ceil(high/step)||(!lo?1:0);
    const y=v=>height-(v/step-lo)/(hi-lo)*(height-12);
    const time=p=>date?Date.parse(p.key.replace(/ Q([1-4])$/,(_,q)=>'-'+String(q*3-2).padStart(2,'0'))):Model.number(p.key);
    const ticks=points.map(time),span=ticks.at(-1)-ticks[0];
    if(!categorical&&(!ticks.every(Number.isFinite)||!Number.isFinite(span))){
      mount.innerHTML='<div class="empty">Rescale the horizontal field to plot this range.</div>';
      return;
    }
    const x=i=>left+(right-left)*(categorical?(i+.5)/n:span?(ticks[i]-ticks[0])/span:pos(i,n));
    const dot=(i,v,r)=>`<circle cx="${x(i)}" cy="${y(v)}" r="${r}" fill="var(--main)" stroke="white" stroke-width="1.5"/>`;
    const path=(vs,fill=false)=>vs.map((v,i)=>{
      if(v==null)return '';
      const start=!i||vs[i-1]==null,stop=vs[i+1]==null;
      return (start?(fill?'M'+x(i)+' '+y(0)+'L':'M'):'L')+x(i)+' '+y(v)+(fill&&stop?'L'+x(i)+' '+y(0)+'Z':'');
    }).join('');
    let body='';
    for(let i=lo;i<=hi;i++)body+=`<path stroke="${i?'#e8eaf1':'#d7dae5'}" d="M${left} ${y(i*step)}H${right}"/>
      <text x="${left-12}" y="${y(i*step)+4}" text-anchor="end">${compact(i*step)}${b.agg==='Ratio %'?'%':''}</text>`;
    let last=-Infinity;
    for(let i=0;i<n;i++){
      const label=date?dateLabel(points[i].key):short(points[i].key,10);
      if(x(i)-last<Math.max(58,label.length*6.8+9))continue;
      if(date&&b.grain==='Month'&&n>=24&&i&&![1,4,7,10].includes(+points[i].key.slice(-2)))continue;
      const anchor=x(i)>w-37?'end':'middle';
      body+=`<text x="${x(i)}" y="${h-6}" text-anchor="${anchor}">${esc(label)}</text>`;
      last=x(i);
    }
    if(categorical){
      const size=(right-left)/n*.72;
      body+=values.map((v,i)=>v==null?'':`<rect fill="${v<0?'#d76828':'var(--main)'}" x="${x(i)-size/2}" y="${Math.min(y(v),y(0))}" width="${size}" height="${Math.abs(y(v)-y(0))}" rx="2"/>`).join('');
    }else{
      body+=`<defs><linearGradient id="tint" x1="0" x2="0" y1="0" y2="1"><stop stop-color="var(--main)" stop-opacity=".24"/><stop offset="1" stop-color="var(--main)" stop-opacity=".015"/></linearGradient></defs>
        <path d="${path(values,true)}" fill="url(#tint)"/>
        <path d="${path(prev)}" fill="none" stroke="#e88430" stroke-width="2.1" stroke-dasharray="5 5" stroke-linecap="round"/>
        <path d="${path(values)}" fill="none" stroke="var(--main)" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.8"/>`;
      const peak=values.indexOf(Math.max(...values.filter(Number.isFinite)));
      body+=values.map((v,i)=>v!=null&&(i===peak||i===n-1||n<16||(values[i-1]==null&&values[i+1]==null))?dot(i,v,n<16?3.5:4.2):'').join('');
    }
    mount.innerHTML=`<svg role="img" aria-label="${esc(measureName(b,d)+' by '+d.cols[b.axis])}. Arrow keys inspect points. Enter filters." tabindex="0" viewBox="0 0 ${w} ${h}" width="100%" height="100%" fill="#676d82" font-size="11.5">${body}<g id="crosshair"/></svg>`;
    const svg=mount.firstElementChild;
    let start=null,index=0;
    function inspect(i){
      index=i;
      const v=values[i],guide=$('#crosshair');
      guide.innerHTML=(start==null?'':`<rect x="${Math.min(x(i),x(start))}" y="7" width="${Math.abs(x(i)-x(start))}" height="${height-7}" fill="var(--main)" opacity=".15"/>`)+
        `<path stroke="#9297ae" stroke-dasharray="4 4" d="M${x(i)} 7V${height}"/>`+(v==null?'':dot(i,v,5));
      const tip=$('#tip'),box=svg.getBoundingClientRect();
      tip.innerHTML=`<b>${esc(points[i].key)}</b><div class="key">${esc(short(measureName(b,d),26))}<strong>${display(v,b,false)}</strong></div>`+
        (prev.length?`<div class="key">${cmp?cmp.prev:'3-point mean'}<strong>${display(prev[i],b,false)}</strong></div>`:'')+
        `<div class="tipHelp">${start==null?'Drag to filter a range':'Release to apply filter'}</div>`;
      tip.hidden=false;
      const px=box.left+x(i);
      tip.style.left=clamp(px+(px+tip.offsetWidth+15>innerWidth?-tip.offsetWidth-12:12),4,innerWidth-tip.offsetWidth-4)+'px';
      tip.style.top=clamp(box.top+y(v??0)-tip.offsetHeight/2,4,innerHeight-tip.offsetHeight-4)+'px';
    }
    function nearest(e){
      const px=e.clientX-svg.getBoundingClientRect().left;
      let i=0;
      while(i<n-1&&(x(i)+x(i+1))/2<px)i++;
      return i;
    }
    function leave(){hideTip();$('#crosshair')?.replaceChildren();}
    svg.onpointermove=e=>inspect(nearest(e));
    svg.onpointerdown=e=>{
      if(e.button!==0)return;
      start=nearest(e);svg.setPointerCapture(e.pointerId);inspect(start);
    };
    svg.onpointerup=e=>{if(start!=null)selectSpan(points,start,nearest(e));start=null;};
    svg.onpointercancel=()=>{start=null;leave();};
    svg.onblur=svg.onpointerleave=()=>{if(start==null)leave();};
    svg.onkeydown=e=>{
      if(['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();inspect(clamp(index+(e.key==='ArrowRight'?1:-1),0,n-1));
      }else if(e.key==='Enter')selectSpan(points,index,index);
      else if(e.key==='Escape')leave();
    };
  }
  function drawPivot(p,full=false,rPage=0,cPage=0){
    const d=state.data,b=state.board;
    const nRows=full?40:6,nCols=full?12:6;
    const entries=p.entries.slice(rPage*nRows,(rPage+1)*nRows);
    const keys=p.keys.slice(cPage*nCols,(cPage+1)*nCols);
    const scale=p.entries.reduce((max,e)=>Math.max(max,...[...e.cells.values()].map(Math.abs)),0)||1;
    const name=b.columns<0?'By '+d.cols[b.by]:d.cols[b.by]+' by '+d.cols[b.columns];
    function cell(e,i,k,j){
      const v=e.cells.get(k),strength=4+Math.round(Math.abs(v)/scale*43);
      if(v==null)return '<td>—</td>';
      const hint=label(e.key)+' · '+label(k)+' · '+display(v,b,false);
      return `<td style="background:color-mix(in srgb,${v<0?'#e67836':'var(--main)'} ${strength}%,white)">
        <button data-cell="${i}-${j}" title="${esc(hint)}" aria-label="${esc(hint)}">${display(v,b,!full)}</button></td>`;
    }
    const total=v=>`<td class="total" title="${esc(display(v,b,false))}">${display(v,b,!full)}</td>`;
    function pager(which,count,size,page){
      if(count<=size)return '';
      return `<div><button data-page="${which}" data-dir="-1" ${page?'':'disabled'}>Previous</button>
        ${which} ${page*size+1}–${Math.min(count,(page+1)*size)} of ${count}
        <button data-page="${which}" data-dir="1" ${(page+1)*size<count?'disabled':''}>Next</button></div>`;
    }
    const more=entries.length<p.entries.length||p.keys.length>keys.length;
    const target=$('#pivotPanel');
    target.innerHTML=`<div class="panelHead"><h2>${esc(name)}</h2>${full?`<span class="hint">${esc(measureName(b,d))}</span>`:
      `<button id="fullPivot" class="link">${icon('pivot')}Full pivot</button>`}</div>
      <div class="pivotWrap"><table aria-label="${esc(name+' · '+measureName(b,d))}"><thead><tr><th>${esc(d.cols[b.by])}</th>
      ${keys.map(k=>`<th title="${esc(k)}">${esc(label(k))}</th>`).join('')}<th>Grand total</th></tr></thead>
      <tbody>${entries.map((e,i)=>`<tr><th scope="row" title="${esc(label(e.key))}">${esc(label(e.key))}</th>
      ${keys.map((k,j)=>cell(e,i,k,j)).join('')}<td class="total"><button data-cell="${i}" title="${esc(display(e.total,b,false))}">${display(e.total,b,!full)}</button></td></tr>`).join('')}</tbody>
      <tfoot><tr><th>Grand total</th>${keys.map(k=>total(p.totals.get(k))).join('')}${total(p.total)}</tr></tfoot></table></div>
      ${more?`<div class="pivotPages">${full?pager('Rows',p.entries.length,nRows,rPage)+pager('Columns',p.keys.length,nCols,cPage):
        `Showing ${entries.length} of ${p.entries.length} rows and ${keys.length} of ${p.keys.length} columns.`} Totals cover all matching rows.</div>`:''}`;
    if(!full)$('#fullPivot').onclick=()=>setView('pivot');
    target.querySelectorAll('[data-page]').forEach(btn=>btn.onclick=()=>{
      const rows=btn.dataset.page==='Rows',delta=Number(btn.dataset.dir);
      drawPivot(p,true,rPage+(rows?delta:0),cPage+(rows?0:delta));
    });
    target.querySelectorAll('[data-cell]').forEach(btn=>btn.onclick=()=>{
      const [i,j]=btn.dataset.cell.split('-').map(Number);
      const rules=[setRule(b.by,[entries[i].key])];
      if(j!=null){
        const matched=model.values.filter(r=>r[b.by]===entries[i].key&&
          (b.columns===b.axis?A.bucket(r[b.columns],b.grain):r[b.columns])===keys[j]);
        rules.push(setRule(b.columns,A.distinct(matched.map(r=>r[b.columns]))));
      }
      view='data';mergeRules(rules);
    });
  }
  let observer;
  function render(){
    observer?.disconnect();
    const d=state.data,b=state.board,rows=model.values,board=$('#analysisView');
    board.style.setProperty('--main',colorAt(state.palette,0));
    if(!rows.length){
      board.innerHTML='<div class="panel empty"><h2>No rows match these filters</h2><button class="btn" id="emptyReset">Clear filters</button></div>';
      $('#emptyReset').onclick=()=>filters([]);
      return;
    }
    const p=A.pivot(rows,d,b);
    const footer=`<div class="boardFoot"><span>${esc(state.source||d.name)}</span><span>Select a cell to inspect its rows.</span></div>`;
    const pivot='<section id="pivotPanel" class="panel"></section>';
    if(view==='pivot'){
      board.innerHTML=pivot+footer;drawPivot(p,true);return;
    }
    const cmp=A.comparison(d,b,rows),points=A.trend(rows,d,b);
    const axis=b.grain==='Original'?d.cols[b.axis]:b.grain;
    const legend=cmp?`<span class="comparison"><i></i>${cmp.prev}${cmp.complete?'':' · partial'}</span>`:
      d.types[b.axis]==='text'||points.length<3?'':`<button id="rolling" class="comparison" aria-pressed="${b.average}"><i></i>3-point mean</button>`;
    board.innerHTML=kpis(points,cmp)+`<div class="insights">
      <section class="panel trendPanel">
        <div class="panelHead"><h2>${esc(title(b,d))} by ${esc(axis)}</h2>${d.types[b.axis]==='date'?simple('Trend interval','grain',A.grains):''}</div>
        <div class="trendLegend"><span><i></i>${esc(measureName(b,d))}${cmp?' · '+cmp.year:''}</span>${legend}</div>
        <div id="trendPlot"></div>
      </section>
      <section class="panel rankPanel">${ranks()}</section></div>`+pivot+footer;
    $$('[data-kpi]').forEach(btn=>btn.onclick=()=>{if(+btn.dataset.kpi!==b.measure)setField('measure',btn.dataset.kpi);});
    $$('[data-rank]').forEach(btn=>btn.onclick=e=>selectRank(btn.dataset.rank,e.shiftKey));
    if($('#rolling'))$('#rolling').onclick=()=>patch({average:!b.average});
    bindSelectors(board);
    drawPivot(p);
    drawTrend(points,cmp);
    observer=new ResizeObserver(()=>drawTrend(points,cmp));
    observer.observe($('#trendPlot'));
  }
  return {editor,toolbar,render,filters,filterDialog};
})();
