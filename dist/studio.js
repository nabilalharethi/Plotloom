'use strict';
const $=q=>document.querySelector(q);
const $$=q=>[...document.querySelectorAll(q)];
const {esc,format,short,compact,names,palettes,colorAt,clamp,sum}=Charts;
const icons={
  join:'M11 12a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2 M13 12a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  filter:'M3 4h18l-7 9v6l-4 2v-8z',pivot:'M3 5h18v15H3z M9 5v15 M3 11h18 M14 16h3m-1.5-1.5v3',
  calc:'M3 19q4 3 6-7l1-5q1-5 5-3 M5 10h8m1 3 6 7m-6 0 6-7',
  undo:'M9 5 4 10l5 5 M4 10h10a6 6 0 0 1 0 12h-2',redo:'m15 5 5 5-5 5 M20 10H10a6 6 0 0 0 0 12h2',
  upload:'M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4 M12 16V3m-5 5 5-5 5 5',
  download:'M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4 M12 3v13m-5-5 5 5 5-5',
  down:'m6 9 6 6 6-6',pencil:'m4 16 12-12q2-2 4 0t0 4L8 20l-5 1z M14 6l4 4',
  sliders:'M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11 M13 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M10 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  palette:'M12 2a10 10 0 0 0 0 20c4 0 1-4 3-5s7 1 7-5A10 10 0 0 0 12 2Z M6 12h.5 M9 7h.5 M14 6h.5 M18 10h.5',
  chart:'M3 3v17h18 M7 15l4-6 4 3 6-8',table:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2Z M3 9h18M3 15h18M10 9v12',
  note:'M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7 M9 15l1-4 9-9 3 3-9 9Z',
  expand:'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6',collapse:'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6',
  data:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 1 0 16 0V6M4 12a8 3 0 1 0 16 0',
  number:'M5 9h16M3 15h16M10 4 7 20M17 4l-3 16',text:'M3 18 9 4l6 14M6 13h6m5 0c5-3 4 3 4 5m0-3c-6-2-6 5 0 2',
  date:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2Z M3 10h18M8 3v4m8-4v4',
  close:'m6 6 12 12M6 18 18 6',reset:'M4 5v6h6M4 11a8 8 0 1 1 2 7',
  image:'M3 3h18v18H3z M3 17l6-6 4 4 4-5 4 4M16 7h.1',
  code:'M7 6l-5 6 5 6m10-12 5 6-5 6M14 3l-4 18',save:'M4 3h12l5 5v13H3V3Z M7 21v-8h10v8M8 3v5h7V3',
  add:'M12 5v14M5 12h14',check:'m4 12 6 6L20 6',grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'
};
const icon=k=>`<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
$$('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
function miniature(kind) {
  const shape=(d,a=1)=>`<path fill="currentColor" opacity="${a}" d="${d}"/>`;
  const path=(d,a=1)=>`<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" opacity="${a}" stroke-width="2.3" d="${d}"/>`;
  const waves='M1 15 Q8 2 16 7 T30 6 Q36 1 43 7 L43 12 Q36 6 30 12 T16 12 Q9 8 1 16Z';
  let value='';
  switch(kind) {
    case 'Stream':value=shape(waves,.56)+shape('M1 16 Q9 8 16 12 T30 12 Q36 6 43 12 L43 17 Q36 13 30 19 T16 18 Q9 13 1 18Z')+shape('M1 18 Q9 13 16 18 T30 19 Q36 13 43 17 Q35 16 28 24 T15 23 Q9 17 1 18Z',.64);break;
    case 'Area':value=shape('M1 18 11 8 19 14 29 5 35 9 43 2V26H1Z',.4)+shape('M1 23 11 15 19 20 29 11 35 17 43 9V26H1Z',.87);break;
    case 'Line':value=path('M2 23 11 17 18 20 26 15 34 19 42 13',.5)+path('M2 17 11 7 18 12 26 6 34 10 42 2');break;
    case 'Ridge':value=[0,7,14].map((y,i)=>`<g transform="translate(0 ${y})">${shape('M2 12Q12 -4 20 5T33 6L42 12Z',.48+.2*i)}</g>`).join('');break;
    case 'Flow':value=shape('M2 2C24 2 20 17 42 17V26C18 26 23 12 2 12Z',.86)+shape('M2 18C20 18 22 2 42 2V8C24 8 20 25 2 25Z',.55);break;
    case 'Bar':value=[11,21,15,25,18].map((h,i)=>`<rect fill="currentColor" opacity="${i%2?.95:.63}" x="${2+8.6*i}" y="${27-h}" height="${h}" width="6" rx="1"/>`).join('');break;
    case 'Heatmap':value=[.3,.55,.3,.7,.5,.7,.4,.7,1,.4,.9,.7,.45,.6,.35].map((a,i)=>`<rect fill="currentColor" opacity="${a}" x="${1+i%5*8.6}" y="${2+Math.floor(i/5)*8.5}" width="7" height="7" rx="1"/>`).join('');break;
    default:value=[[3,22],[10,14],[14,21],[14,8],[21,13],[25,18],[29,7],[35,13],[40,4],[32,19]].map(([x,y],i)=>`<circle cx="${x}" cy="${kind==='Dot'?7+i%3*7:y}" r="2.4" fill="currentColor" opacity="${i%2?.65:1}"/>`).join('');
  }
  return `<svg aria-hidden="true" class="mini" viewBox="0 0 44 29">${value}</svg>`;
}
let state, model, drawing, currentTab='build', view='chart', placement=false, pinned=false;
let past=[], future=[], messageTimeout;
const modal=$('#modal');
function notify(message) {
  clearTimeout(messageTimeout); $('#toast').textContent=message; $('#toast').hidden=false;
  messageTimeout=setTimeout(()=>$('#toast').hidden=true,3200);
}
function openDialog(title,content,wide=false) {
  modal.className=wide?'wide':'';
  modal.innerHTML=`<div class="dialogtop"><h2 id="modalTitle">${esc(title)}</h2><button class="icon" aria-label="Close" id="closeDialog">${icon('close')}</button></div>${content}<p role="alert" class="error"></p>`;
  $('#closeDialog').onclick=()=>modal.close();
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
function error(e){$('#modal .error').textContent=e.message||String(e);}
function base(example) {
  return {palette:'Spectrum',grid:true,legend:true,smooth:true,agg:'Sum',hidden:[],note:null,lo:0,hi:Infinity,
    raw:example.data,formulas:[],board:Analysis.initial(example.data),project:example.data.name,...example};
}
function loadExample(i){change(base(examples[i]),true,true);}
function currentModel(s){
  const values=Analysis.filter(s.data,s.board.filters);
  try{return {...Model.aggregate({...s.data,values},s),values};}
  catch(e){return {problem:e.message,groups:[],keys:[],series:[],axis:[],values};}
}
function change(patch,remap=false,replace=false,keepFields=false) {
  const next=replace ? patch : {...state,...patch};
  try {
    Analysis.validate(next.data,next.board);
    const m=currentModel(next);
    if(remap)Object.assign(next,{lo:0,hi:Math.max(0,m.keys.length-1),hidden:[],note:null});
    if(state)past=[...past.slice(-29),state];
    future=[]; state=next;model=m;
    if(modal.open)modal.close();
    if(remap||replace){search='';page=0;}
    if(replace){currentTab='build';view=next.home||'chart';}
    if(keepFields){
      $('#undo').disabled=false;$('#redo').disabled=true;renderPreview();
    } else render();
  } catch(e) {if(modal.open)error(e);else{notify(e.message);editor();}}
}
function restore(from,to){
  if(!from.length)return;
  to.push(state);state=from.pop();model=currentModel(state);
  search='';page=0;render();
}
function render(){
  placement=false;
  $('#project').innerHTML=`<span class="truncate">${esc(state.project)}</span>${icon('pencil')}`;
  $('#undo').disabled=!past.length;$('#redo').disabled=!future.length;
  document.title=state.project+' · Plotloom';
  editor();renderPreview();
}
const swatches=key=>`<span class="swatches">${palettes[key].slice(0,6).map(c=>`<b style="--c:${c}"></b>`).join('')}</span>`;
const paletteButton=()=>`<button class="chooser" id="colors">${swatches(state.palette)}${state.palette}${icon('down')}</button>`;
function field(label,key,options,type) {
  return `<label class="field"><span>${label}</span><span class="control">${type?icon(type):''}<select data-field="${key}">${options.map(([k,v])=>`<option value="${esc(k)}" ${state[key]===k?'selected':''}>${esc(v)}</option>`).join('')}</select></span></label>`;
}
function editor() {
  $('#tabs').hidden=view!=='chart';
  if(view!=='chart')return Board.editor();
  const s=state;
  $$('[data-tab]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.tab===currentTab));
  const cols=s.data.cols.map((c,i)=>[i,c]),nums=cols.filter(([i])=>s.data.types[i]==='number');
  const picks=Object.keys(names).slice(0,6);
  if(!picks.includes(s.kind))picks[5]=s.kind;
  const card=(title,body,action='')=>`<section><div class="row"><h2>${title}</h2>${action}</div>${body}</section>`;
  const toggle=(key,name)=>`<label class="toggle">${name}<input type="checkbox" data-toggle="${key}" ${s[key]?'checked':''}></label>`;
  const type=i=>s.data.types[i];
  const metrics=[[-1,'Row count'],...cols.filter(([i])=>type(i)==='number'||s.data.values.some(r=>Number.isFinite(Model.number(r[i]))))];
  if(nums.length>1)metrics.push([-2,'All numeric columns']);
  const build=card('Dataset',`<button class="chooser" id="chooseData">${icon('data')}<span class="truncate">${esc(s.data.name)}</span>${icon('down')}</button>`,
    `<button class="link" id="viewRows">${format(s.data.values.length)} rows</button>`)
  +card('Chart type',`<div class="plots">${picks.map(k=>`<button class="tile" data-kind="${k}" aria-pressed="${k===s.kind}" title="${names[k]}">${miniature(k)}${k}</button>`).join('')}</div>`,
    '<button class="link" id="gallery">All charts</button>')
  +card('Data mapping',field(s.kind==='Flow'?'From':'X axis','x',cols,type(s.x))
    +field(s.kind==='Flow'?'Weight':'Y axis','y',metrics,type(s.y)||'number')
    +(s.y===-2?'':field(s.kind==='Flow'?'To':'Group by','group',[[-1,'None'],...cols],type(s.group)))
    +(s.y===-1||s.kind==='Scatter'?'':field('Aggregate','agg',['Sum','Mean','Min','Max'].map(k=>[k,k]))))
  +card('Color palette',paletteButton());
  const style=card('Chart text', ['title','subtitle','source'].map(key=>`<label class="stack">${key[0].toUpperCase()+key.slice(1)}<input type="text" data-label="${key}" value="${esc(s[key])}" maxlength="160"></label>`).join(''))
    +card('Color palette',paletteButton())
    +card('Appearance',(s.kind==='Flow'?'':toggle('legend','Show legend'))+(['Flow','Bar','Heatmap'].includes(s.kind)?'':toggle('grid','Show gridlines'))+(['Stream','Area','Line','Ridge'].includes(s.kind)?toggle('smooth','Smooth curves'):''))
    +card('Annotation',`<button class="btn" id="editnote">${icon('note')}${s.note?'Edit annotation':'Add annotation'}</button>`);
  $('#editor').innerHTML=currentTab==='build'?build:style;
  $('#colors').onclick=chooseColors;
  if(currentTab==='build') {
    $('#chooseData').onclick=chooseData;$('#viewRows').onclick=()=>setView('data');$('#gallery').onclick=chartGallery;
  } else $('#editnote').onclick=()=>{setView('chart');annotate();};
}
function setView(next) {
  view=next;placement=false;editor();renderPreview();
}
function renderPreview() {
  const chart=view==='chart';
  $$('#views [data-view]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.view===view));
  $('#paper').hidden=!chart;$('#note').hidden=!chart;$('#tableView').hidden=view!=='data';
  $('#analysisView').hidden=chart||view==='data';
  document.body.dataset.view=view;
  Board.toolbar();
  $('#range').hidden=true;$('#status').textContent='';hideTip();
  if(chart){plot();navigatorView();} else if(view==='data')showTable();else Board.render();
}
function plot() {
  if(view!=='chart')return;
  hideTip();
  const s=state;
  $('#caption').textContent=s.title;
  $('#subtitle').textContent=s.subtitle;
  const g=$('#graph');
  $('#legend').innerHTML=!s.legend||s.kind==='Flow'||(model.groups.length<2 && s.kind!=='Heatmap')?'':model.groups.map((name,i)=>
    `<button class="series" data-group="${i}" aria-pressed="${!s.hidden.includes(name)}" title="${esc(name)}">${s.kind==='Heatmap'?'':`<span class="dot" style="background:${colorAt(s.palette,i)}"></span>`}${esc(short(name,38))}</button>`).join('');
  const w=g.clientWidth,h=g.clientHeight;
  const why=[];
  if(!model.problem&&(s.lo!==0||s.hi!==model.keys.length-1))why.push('Showing '+short(model.keys[s.lo],30)+' to '+short(model.keys[s.hi],30)+'.');
  try {
    Model.check(model.values.length,'No rows match these filters.');
    Model.check(!model.problem,model.problem);
    drawing=Charts.draw(model,s,w,h);
    g.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(drawing.label)}" tabindex="0" font-family="Inter,Arial,sans-serif" font-size="${w<475?11.8:12.5}" fill="#6a7084">${drawing.body}<g id="guide" pointer-events="none"></g></svg>`;
    g.style.cursor=placement?'copy':'crosshair';
    const footer=drawing.foot || (s.kind==='Stream'?'Band thickness shows '+model.measure.toLowerCase():s.kind==='Scatter'?'Each dot represents one observation':s.y===-1?'Row count':s.agg+' of '+model.measure.toLowerCase());
    $('#foot').innerHTML=(s.source?`<span>Source: ${esc(s.source)}</span>`:'')+(footer?`<span class="key">${esc(footer)}</span>`:'');
    if(model.skipped)why.push(`${model.skipped} rows omitted for missing fields or nonnumeric values.`);
    if(['Area','Ridge','Stream'].includes(s.kind) && model.series.some(a=>a.includes(null)))why.push('Missing group values are shown as zero.');
    if(s.hidden.length && (!s.legend || s.kind==='Flow'))why.push('Some series are hidden.');
    if(s.kind==='Scatter'&&s.data.types[s.x]==='text')why.push('X positions follow category order.');
  } catch(e) {
    drawing=null;g.innerHTML=`<div class="empty"><p>${esc(e.message)}</p><button class="btn" id="suggest">${model.values.length?'Use suggested chart':'Clear filters'}</button></div>`;
    $('#suggest').onclick=()=>model.values.length?change(Model.recommend({...s.data,values:model.values}),true):Board.filters([]);
    $('#foot').replaceChildren();
  }
  $('#status').textContent=why.join(' ');
  if(s.hidden.length && (!s.legend || s.kind==='Flow')) {
    const b=document.createElement('button');b.className='link';b.textContent='Show all';b.onclick=()=>change({hidden:[]});$('#status').append(b);
  }
  $('#note').disabled=!drawing;
  $('#note').innerHTML=icon(placement?'close':'note')+(placement?'Cancel':s.note?'Edit note':'Annotate');
}
function navigatorView() {
  const {keys,series}=model,n=keys.length,outer=$('#range');
  outer.hidden=n<6||view!=='chart';
  if(outer.hidden)return;
  // Bucket the overview to avoid creating a very large path on long inputs.
  const bins=Math.min(340,n);
  const totals=keys.map((_,i)=>sum(series.map(a=>Math.abs(a[i]))));
  const values=Array.from({length:bins},(_,i)=>Math.max(...totals.slice(Math.floor(i*n/bins),Math.floor((i+1)*n/bins))));
  const max=Math.max(...values)||1;
  const d=values.map((v,i)=>`${i?'L':'M'}${(i/(bins-1)*1000).toFixed(2)},${(37-v/max*30).toFixed(2)}`).join(' ');
  outer.innerHTML=`<span id="first"></span><div class="navigator">
    <svg viewBox="0 0 1000 42" preserveAspectRatio="none" aria-hidden="true">
      <rect x="0" y="0" width="1000" height="42" fill="#e9ebf2" rx="4"/>
      <path d="${d} L1000,42 H0Z" fill="#d2d7e5"/>
      <clipPath id="window"><rect y="0" height="42" id="crop"/></clipPath>
      <g clip-path="url(#window)"><rect width="1000" height="42" fill="#eeebff"/>
      <path d="${d} L1000,42 H0Z" fill="#c4b8ff"/><path d="${d}" fill="none" stroke="#9079f1" stroke-width="1.5"/>
      <path d="M0 0H1000 M0 42H1000" stroke="#ae9aff" stroke-width="2"/></g>
    </svg>
    <input type="range" min="0" max="${n-1}" value="${state.lo}" aria-label="First position" id="lo">
    <input type="range" min="0" max="${n-1}" value="${state.hi}" aria-label="Last position" id="hi"></div>
    <span id="last"></span><button class="icon" title="Reset range" aria-label="Reset range" id="resetRange">${icon('reset')}</button>`;
  function refresh() {
    const {lo,hi}=state;
    $('#lo').value=lo;$('#hi').value=hi;$('#lo').setAttribute('aria-valuetext',keys[lo]);$('#hi').setAttribute('aria-valuetext',keys[hi]);
    $('#first').textContent=short(keys[lo],10);$('#last').textContent=short(keys[hi],10);
    $('#crop').setAttribute('x',lo/(n-1)*1000);$('#crop').setAttribute('width',(hi-lo)/(n-1)*1000);
    $('#resetRange').hidden=lo===0 && hi===n-1;
  }
  let original;
  for(const key of ['lo','hi']) {
    const slider=$('#'+key);
    slider.oninput=()=>{
      original ||=state;
      const v=+slider.value;
      state={...state,[key]:key==='lo'?Math.min(v,state.hi-1):Math.max(v,state.lo+1),note:null};
      plot();refresh();
    };
    slider.onchange=()=>{
      if(!original)return;
      past=[...past.slice(-29),original];original=null;future=[];
      $('#undo').disabled=false;$('#redo').disabled=true;
    };
  }
  $('#resetRange').onclick=()=>change({lo:0,hi:n-1,note:null});
  refresh();
}
function hideTip() {
  pinned=false;$('#tip').hidden=true;$('#guide')?.replaceChildren();
}
function tooltip(hit,x,y) {
  if(!hit){hideTip();return;}
  const tip=$('#tip');
  tip.innerHTML=`<b>${esc(hit.title)}</b>`+hit.rows.map(([g,v,c])=>`<div class="key"><span class="dot" style="background:${c}"></span>${esc(short(g,32))}<strong>${format(v)}</strong></div>`).join('');
  $('#guide').innerHTML=hit.guide||'';tip.hidden=false;
  tip.style.left=clamp(x+tip.offsetWidth+22>innerWidth?x-tip.offsetWidth-14:x+14,6,innerWidth-tip.offsetWidth-6)+'px';
  tip.style.top=clamp(y-tip.offsetHeight/2,8,innerHeight-tip.offsetHeight-8)+'px';
}
function inspect(e) {
  if(!drawing || pinned || placement || e.target.closest('[data-note]'))return;
  const box=$('#graph').getBoundingClientRect();
  tooltip(drawing.inspect(e.clientX-box.x,e.clientY-box.y,e.target),e.clientX,e.clientY);
}
$('#graph').onpointermove=inspect;
$('#graph').onpointerleave=()=>{if(!pinned)hideTip();};
$('#graph').onclick=e=>{
  if(!drawing)return;
  const box=$('#graph').getBoundingClientRect();
  if(placement||e.target.closest('[data-note]')){
    const pos=placement?{x:(e.clientX-box.x)/box.width,y:(e.clientY-box.y)/box.height}:state.note;
    placement=false;plot();noteDialog(pos);
  } else if(pinned)hideTip();
  else{inspect(e);pinned=!$('#tip').hidden;}
};
let keyIndex=-1;
$('#graph').onkeydown=e=>{
  if(!drawing || !['ArrowRight','ArrowLeft','Enter'].includes(e.key))return;
  e.preventDefault();
  if(placement){placement=false;plot();noteDialog({x:.5,y:.5});return;}
  const box=$('#graph').getBoundingClientRect();
  const n=drawing.hits.length||state.hi-state.lo+1;
  keyIndex=clamp(keyIndex+(e.key==='ArrowLeft'?-1:1),0,n-1);
  const x=keyIndex/Math.max(1,n-1)*box.width;
  const hit=drawing.hits[keyIndex]||drawing.inspect(x,box.height/2);
  tooltip(hit,box.left+x,box.top+box.height/2);
};
$('#graph').onfocusout=()=>{hideTip();keyIndex=-1;};
$('#legend').onclick=e=>{
  const btn=e.target.closest('[data-group]');if(!btn)return;
  const name=model.groups[+btn.dataset.group],set=new Set(state.hidden);
  if(set.has(name))set.delete(name);else set.add(name);
  if(set.size===model.groups.length){notify('Keep at least one series visible.');return;}
  change({hidden:[...set],note:null});
  $('#legend [data-group="'+btn.dataset.group+'"]')?.focus({preventScroll:true});
};
$('#legend').onpointerover=e=>{
  const b=e.target.closest('[data-group]');if(!b)return;
  $$('[data-series]').forEach(p=>p.style.opacity=p.dataset.series===b.dataset.group?'1':'.22');
};
$('#legend').onpointerout=()=>$$('[data-series]').forEach(p=>p.style.opacity='');
let search='',page=0;
function showTable(){
  const data=state.data;
  const matching=new Set(model.values);
  const rows=data.values.flatMap((r,i)=>matching.has(r)&&(!search||r.some(v=>v.toLowerCase().includes(search.toLowerCase())))?[[i+1,...r]]:[]);
  const pages=Math.max(1,Math.ceil(rows.length/50));page=clamp(page,0,pages-1);
  const table=$('#tableView');
  if(!$('#search')){
    table.innerHTML=`<div class="row"><input type="search" id="search" placeholder="Search rows" aria-label="Search rows"><button class="btn" id="editRows">${icon('pencil')}Edit data</button></div><div class="scroll"></div><div class="row paging"></div>`;
    $('#search').oninput=e=>{search=e.target.value;page=0;showTable();};
    $('#editRows').onclick=()=>importData(true);
  }
  $('#search').value=search;
  const cell=(value,j,tag)=>`<${tag} class="${data.types[j-1]==='number'?'num':''}" title="${esc(value)}">${esc(value)}</${tag}>`;
  $('#tableView .scroll').innerHTML=`<table><thead><tr>${['#',...data.cols].map((c,j)=>cell(c,j,'th')).join('')}</tr></thead><tbody>${rows.slice(page*50,page*50+50).map(r=>'<tr>'+r.map((v,j)=>cell(v,j,'td')).join('')+'</tr>').join('')}</tbody></table>`;
  $('#tableView .scroll').scrollTop=0;
  $('#tableView .paging').innerHTML=`<span>${format(rows.length)} rows · Page ${page+1} of ${pages}</span><div><button id="prev" ${!page?'disabled':''}>Previous</button><button id="next" ${page===pages-1?'disabled':''}>Next</button></div>`;
  $('#prev').onclick=()=>{page--;showTable();};$('#next').onclick=()=>{page++;showTable();};
}
function chooseData() {
  openDialog('Choose a dataset',`<p class="hint">Examples</p>${examples.map((e,i)=>`<button class="choice" data-example="${i}" aria-pressed="${e.data===state.raw}">${miniature(e.kind)}<span><b>${esc(e.data.name)}</b><small>${e.kind} · ${e.data.values.length} rows</small></span></button>`).join('')}<div class="actions"><button class="btn primary" id="newData">${icon('upload')}Import data</button></div>`);
  $$('[data-example]').forEach(b=>b.onclick=()=>loadExample(+b.dataset.example));
  $('#newData').onclick=()=>importData();
}
function chooseColors() {
  openDialog('Color palette',Object.keys(palettes).map(k=>`<button class="choice" data-palette="${k}" aria-pressed="${state.palette===k}">${k}${swatches(k)}</button>`).join(''));
  $$('[data-palette]').forEach(b=>b.onclick=()=>change({palette:b.dataset.palette}));
}
function chartGallery(){
  openDialog('What do you want to compare?',Object.entries(names).map(([k,desc])=>`<button class="choice" data-choose="${k}" aria-pressed="${state.kind===k}">${miniature(k)}<span><b>${k}</b><small>${desc}</small></span></button>`).join('')+`<p class="hint">Inspired by <i>Beautiful Visualization</i>, edited by Julie Steele and Noah Iliinsky.</p>`,true);
  $$('[data-choose]').forEach(b=>b.onclick=()=>switchChart(b.dataset.choose));
}
function switchChart(kind) {
  view='chart';
  const patch={kind,note:null,hidden:[]};
  if(kind==='Scatter'&&state.y===-1){
    const y=state.data.types.findIndex((t,i)=>t==='number' && i!==state.x);
    if(y>=0)Object.assign(patch,{y,agg:'Sum'});
  }
  change(patch);
}
function textDialog(keys) {
  openDialog(keys[0]==='project'?'Project name':'Chart text',`<form id="textform">${keys.map(k=>`<label class="stack">${k[0].toUpperCase()+k.slice(1)}<input name="${k}" type="text" maxlength="160" value="${esc(state[k])}" ${k==='project'?'required':''}></label>`).join('')}<div class="actions"><button class="btn primary">Apply</button></div></form>`);
  $('#textform').onsubmit=e=>{e.preventDefault();change(Object.fromEntries(new FormData(e.target)));};
  $('#textform input').select();
}
function annotate(move=false) {
  if(!drawing)return;
  if(state.note && !move)return noteDialog(state.note);
  hideTip();placement=!placement;plot();
  if(placement) {
    notify('Select a point on the chart for your note.');
    $('#graph').scrollIntoView({block:'nearest'});
  }
}
function noteDialog(pos) {
  openDialog('Chart annotation',`<form id="noteform"><label class="stack">Label<input type="text" id="noteText" maxlength="52" required value="${esc(state.note?.text||'')}"></label><div class="actions">${state.note?'<button type="button" class="danger" id="deleteNote">Remove</button><button type="button" id="moveNote">Move</button>':''}<button class="btn primary">Apply</button></div></form>`);
  $('#noteText').select();
  $('#noteform').onsubmit=e=>{e.preventDefault();change({note:{...pos,text:$('#noteText').value}});};
  if(state.note){
    $('#deleteNote').onclick=()=>change({note:null});
    $('#moveNote').onclick=()=>{modal.close();annotate(true);};
  }
}
function readProject(raw) {
  const d=raw.data;
  const source=Model.table(d.name,d.cols,d.values);
  const formulas=(raw.formulas||[]).map(({name,expr})=>({name,expr}));
  const data=Analysis.calculate(source,formulas);
  const board=Analysis.validate(data,{...Analysis.initial(data),...raw.board});
  const home=['dashboard','chart','pivot','data'].includes(raw.home)?raw.home:'chart';
  const fields={data,raw:source,formulas,board,home};
  for(const key of ['project','title','subtitle','source'])fields[key]=String(raw[key]??'').slice(0,160);
  const valid=(key,values)=>{Model.check(values.includes(raw[key]),'Invalid project field '+key);fields[key]=raw[key];};
  valid('kind',Object.keys(names));valid('palette',Object.keys(palettes));
  valid('agg',['Sum','Mean','Min','Max','Count']);
  const cols=data.cols.map((_,i)=>i);
  valid('x',cols);valid('y',[-2,-1,...cols]);valid('group',[-1,...cols]);
  for(const k of ['smooth','grid','legend'])fields[k]=!!raw[k];
  const m=currentModel(fields);
  const index=(v,def)=>Number.isInteger(v)?clamp(v,0,m.keys.length-1):def;
  fields.lo=Math.max(0,index(raw.lo,0));fields.hi=Math.max(fields.lo,index(raw.hi,m.keys.length-1));
  fields.hidden=m.groups.filter(k=>Array.isArray(raw.hidden)&&raw.hidden.includes(k));
  if(fields.hidden.length===m.groups.length)fields.hidden=[];
  const n=raw.note;
  if(n && Number.isFinite(n.x) && Number.isFinite(n.y))fields.note={text:String(n.text).slice(0,52),x:clamp(n.x,0,1),y:clamp(n.y,0,1)};
  return base(fields);
}
function importData(edit=false) {
  const section=edit?'':`<input type="file" id="file" hidden accept=".csv,.tsv,.txt,.json"><button class="drop" id="drop">${icon('upload')}Choose or drop a file<small>CSV, TSV, JSON or a saved Plotloom project</small></button>`;
  openDialog(edit?'Edit data':'Import data',`${section}<label class="stack">${edit?'CSV data':'Or paste a table with column headers'}<textarea rows="7" id="pasted" placeholder="Year,Genre,Hours&#10;2024,Pop,560&#10;2025,Pop,740" spellcheck="false"></textarea></label><p class="hint">Your data stays in this browser. Use up to 25,000 rows, 400,000 cells and 10 MB. Export a project to keep your work.</p><div class="actions"><button class="btn primary" id="useData">${edit?'Apply changes':'Analyze data'}</button></div>`,true);
  const area=$('#pasted');
  if(edit){
    area.value=Model.csv(state.raw);
    $('#modal .hint').textContent='You are editing all source rows, including filtered rows. Keeping column names and order preserves formulas. Changing columns starts a new analysis.';
  }
  function accept(text,name) {
    try {
      if(text.trimStart().startsWith('{')){
        const raw=JSON.parse(text);
        Model.check(raw&&typeof raw==='object','Use a saved project or a JSON array.');
        if(['plotloom-1','plotloom-2'].includes(raw.format)){change(readProject(raw),false,true);return;}
      }
      Model.check(new Blob([text]).size<10000000,'Use a source table under 10 MB.');
      const data=Model.parse(text,name);
      if(edit && data.cols.join('\0')===state.raw.cols.join('\0')) {
        change({raw:data,data:Analysis.calculate(data,state.formulas),source:'Edited data'},true);return;
      }
      const rec=Model.recommend(data);
      change(base({...rec,data,home:'dashboard',title:(rec.y===-2?'Values':data.cols[rec.y]||'Rows')+' by '+data.cols[rec.x],
        subtitle:rec.group<0?'':'Grouped by '+data.cols[rec.group],source:name}),true,true);
    } catch(e){error(e);}
  }
  $('#useData').onclick=()=>accept(area.value,edit?state.data.name:'Pasted data');
  if(edit)return;
  const f=$('#file'),drop=$('#drop');
  async function load(file) {
    if(!file)return;
    try{
      Model.check(file.size<36000000,'Use a project under 36 MB or a table under 10 MB.');
      const text=await file.text();
      if(modal.open && drop.isConnected)accept(text,file.name);
    }catch(e){error(e);}
  }
  f.onchange=()=>load(f.files[0]);drop.onclick=()=>f.click();
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('active');};
  drop.ondragleave=()=>drop.classList.remove('active');
  drop.ondrop=e=>{e.preventDefault();drop.classList.remove('active');load(e.dataTransfer.files[0]);};
}
$('#editor').onclick=e=>{
  const btn=e.target.closest('[data-kind]');if(btn)switchChart(btn.dataset.kind);
};
$('#editor').onchange=e=>{
  const {field,toggle,label}=e.target.dataset;
  if(field) {
    const value=field==='agg'?e.target.value:+e.target.value;
    const patch={[field]:value};
    if(field==='y'){patch.agg=value===-1?'Count':state.agg==='Count'?'Sum':state.agg;}
    if(field==='x'||field==='y'||field==='group') {
      const current={...state,...patch};
      patch.title=(current.y===-1?'Rows':current.y===-2?'Values':current.data.cols[current.y])+' by '+current.data.cols[current.x];
      patch.subtitle=current.group<0||current.y===-2?'':'Grouped by '+current.data.cols[current.group];
    }
    view='chart';change(patch,true);
  }
  if(toggle)change({[toggle]:e.target.checked});
  if(label)change({[label]:e.target.value},false,false,true);
};
$$('[data-tab]').forEach(b=>b.onclick=()=>{currentTab=b.dataset.tab;editor();});
$$('#views [data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
$('#project').onclick=()=>textDialog(['project']);
$('#caption').onclick=$('#subtitle').onclick=()=>textDialog(['title','subtitle','source']);
$('#import').onclick=()=>importData();
$('#note').onclick=()=>annotate();
$('#undo').onclick=()=>restore(past,future);
$('#redo').onclick=()=>restore(future,past);
$('#focus').onclick=()=>{
  const active=document.body.classList.toggle('focus');
  $('#focus').innerHTML=icon(active?'collapse':'expand');
  $('#focus').title=active?'Exit expanded view':'Expand view';
  $('#focus').setAttribute('aria-label',$('#focus').title);
  renderPreview();
};
document.addEventListener('keydown',e=>{
  if(modal.open||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;
  if(e.key==='Escape'){
    if(placement||pinned){placement=false;hideTip();plot();}
    else if(document.body.classList.contains('focus'))$('#focus').click();
  }
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
    e.preventDefault();$(e.shiftKey?'#redo':'#undo').click();
  }
});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#graph'))hideTip();});
examples.unshift(retailExample());
$('#filter').onclick=()=>Board.filterDialog();
loadExample(0);
if(['#compare','#margin'].includes(location.hash)){
  const filters=[{col:0,kind:'range',min:'2025-01-01',max:'2025-12-31'}];
  const spec=location.hash==='#margin'?{measure:5,agg:'Ratio %',denominator:4}:{};
  change({board:{...state.board,...spec,filters}},true);
}
new ResizeObserver(()=>plot()).observe($('#graph'));
$('#export').onclick=()=>{
  const choices=[
    ...(view==='chart'&&drawing?[
      ['png','image','PNG image','2,400 pixels wide for slides and sharing'],
      ['svg','code','SVG chart','Scalable vector artwork with editable text']
    ]:[]),
    ...(['dashboard','pivot'].includes(view)?[['print','image','Print or save PDF','Current panels and visible pivot page. Choose landscape for wide tables.']]:[]),
    ['pivot','pivot','Pivot CSV','All matching groups and totals, including other pages'],
    ['filtered','filter','Filtered CSV','Matching rows and calculated fields. Ignores table search and chart zoom.'],
    ['csv','table','Source CSV','All original rows and fields, including filtered-out rows'],
    ['json','save','Plotloom project','Full source data, formulas and settings. Open again with Import data.']
  ];
  openDialog('Export',choices.map(([ext,ico,name,desc])=>`<button class="choice" data-format="${ext}">${icon(ico)}<span><b>${name}</b><small>${desc}</small></span></button>`).join(''));
  $$('[data-format]').forEach(b=>b.onclick=async()=>{
    const ext=b.dataset.format;
    b.disabled=true;
    try{
      if(ext==='print'){modal.close();window.print();return;}
      const {raw,data,...rest}=state;
      const board=state.board;
      let output,suffix=ext;
      if(['csv','filtered','pivot'].includes(ext)){
        const table=ext==='csv'?raw:ext==='filtered'?{...data,values:model.values}:
          Analysis.pivotTable(Analysis.pivot(model.values,data,board),data,board);
        output=new Blob(['\uFEFF',Model.csv(table,true)],{type:'text/csv;charset=utf-8'});
        suffix=ext==='csv'?'source.csv':ext+'.csv';
      }else if(ext==='json'){
        const project={...rest,format:'plotloom-2',data:{name:raw.name,cols:raw.cols,values:raw.values},home:view};
        output=new Blob([JSON.stringify(project)],{type:'application/json'});
        Model.check(output.size<36000000,'Project exceeds 36 MB. Narrow large filter lists or reduce the table.');
        suffix='plotloom.json';
      }else output=await Exporter.image(state,model,ext);
      const name=(state.project.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').trim()||'Plotloom')+'.'+suffix;
      Exporter.save(output,name);
      modal.close();notify('Prepared '+name);
    }catch(e){b.disabled=false;error(e);}
  });
};
