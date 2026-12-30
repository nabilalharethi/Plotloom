/* Scales, geometry and hit testing share one plot coordinate system. */
const Charts = (() => {
  const palettes = {
    'Spectrum':['#6144e7','#a993ff','#ff7964','#ffbb49','#39c5ac','#218aae','#cc5a9c','#4f5c99'],
    'Lagoon':['#19548a','#349ad1','#5ccadc','#34b494','#99d4be','#539077','#373e77','#8da0c7'],
    'Sunset':['#652981','#a74982','#df5380','#fc7363','#ff9e54','#ffcb65','#ae4752','#964338'],
    'Contrast':['#0072b2','#e69f00','#009e73','#cc79a7','#56b4e9','#d55e00','#3d465d','#9070b2'],
    'Ink':['#212e46','#465f81','#778fa8','#b3cde0','#8c80ac','#645382','#6d617b','#40334d']
  };
  const names = {
    Stream:'How does the mix change? Compare band thickness over an ordered axis.',
    Line:'When do trends cross? Follow each group on a common scale.',
    Bar:'Which categories are larger? Compare lengths from a zero baseline.',
    Area:'How much does each group add to the total? Read the top edge for the sum.',
    Scatter:'How do two measures relate? Each dot represents an observation.',
    Heatmap:'Where are the largest values? Darker cells represent higher values.',
    Flow:'How are two categories connected? Thicker ribbons represent more weight.',
    Ridge:'When does each group peak? Compare profiles at the same scale.',
    Dot:'Which groups differ most? Compare points within each category.'
  };
  const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const format = n => n == null ? 'No data' : n.toLocaleString('en-US',{maximumSignificantDigits:9});
  const compact = n => Math.abs(n)>=1e12 || (Math.abs(n)<.001 && n!==0) ? n.toExponential(1) :
    n.toLocaleString('en-US',{maximumSignificantDigits:3,notation:'compact'});
  const short = (s,max=20) => s.length>max ? s.slice(0,Math.max(1,max-1))+'…' : s;
  const round = n => Math.round(n*100)/100;
  const sum = a => a.reduce((x,y)=>x+(y||0),0);
  const clamp = (n,l,h) => Math.min(h,Math.max(l,n));
  const colorAt = (palette,i) => {
    const p = palettes[palette];
    if (i<p.length) return p[i];
    return tint(p[i%p.length], .68, 0);
  };
  function tint(hex,amount,base=255) {
    return '#'+[1,3,5].map(i=>Math.round(base*(1-amount)+parseInt(hex.slice(i,i+2),16)*amount).toString(16).padStart(2,'0')).join('');
  }
  function text(x,y,label,anchor='middle',attrs='') {
    return `<text x="${round(x)}" y="${round(y)}" text-anchor="${anchor}" ${attrs}>${esc(label)}</text>`;
  }
  function line(x,y,a,b,attrs='stroke="#e8eaf0"') {
    return `<line x1="${round(x)}" y1="${round(y)}" x2="${round(a)}" y2="${round(b)}" ${attrs}/>`;
  }
  function rect(x,y,w,h,fill,attrs='') {
    return `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" fill="${fill}" ${attrs}/>`;
  }
  function circle(x,y,r,fill,attrs='') {
    return `<circle cx="${round(x)}" cy="${round(y)}" r="${r}" fill="${fill}" ${attrs}/>`;
  }
  function nice(lo,hi) {
    let a=Math.min(0,lo), b=Math.max(0,hi);
    if(a===b) b=1;
    const raw=(b-a)/4, base=10**Math.floor(Math.log10(raw)) || raw;
    const step = ([1,2,2.5,5,10].find(v=>v*base>=raw)||10)*base;
    a=Math.floor(a/step)*step;
    b=Math.ceil(b/step)*step;
    return {a,b,ticks:Array.from({length:Math.round((b-a)/step)+1},(_,i)=>+(a+i*step).toPrecision(10))};
  }
  // Shape-preserving Hermite controls. Adding the curves for individual layers
  // keeps boundaries shared and prevents a thin layer from becoming negative.
  function curve(xs,ys,smooth) {
    const slopes = ys.slice(1).map((v,i)=>(v-ys[i])/(xs[i+1]-xs[i]||1));
    const tangent = ys.map((_,i)=>{
      if(i===0) return slopes[0];
      if(i===ys.length-1) return slopes[i-1];
      const a=slopes[i-1], b=slopes[i];
      return a*b>0 ? 2*a*b/(a+b) : 0;
    });
    const path = [ys[0]];
    for(let i=1;i<ys.length;i++) {
      const dx=(xs[i]-xs[i-1])/3;
      if(smooth) path.push(ys[i-1]+dx*tangent[i-1],ys[i]-dx*tangent[i]);
      path.push(ys[i]);
    }
    return path;
  }
  function stroke(xs,vals,smooth,reverse=false) {
    const ys=reverse ? vals.slice().reverse() : vals;
    const x=reverse ? xs.slice().reverse() : xs;
    let d=`${reverse?'L':'M'}${round(x[0])},${round(ys[0])}`;
    for(let i=1;i<x.length;i++){
      const delta=(x[i]-x[i-1])/3;
      d+=smooth ? `C${round(x[i-1]+delta)},${round(ys[i*3-2])} ${round(x[i]-delta)},${round(ys[i*3-1])} ${round(x[i])},${round(ys[i*3])}`
        : `L${round(x[i])},${round(ys[i])}`;
    }
    return d;
  }
  function draw(model,s,w,h) {
    const kind=s.kind, small=w<530, smooth=s.smooth;
    const stream=kind==='Stream', area=kind==='Area', flow=kind==='Flow', scatter=kind==='Scatter';
    const heat=kind==='Heatmap', ridge=kind==='Ridge', bar=kind==='Bar';
    const ordered=stream || area || ridge || kind==='Line';
    const {check}=Model;
    const indices=model.groups.map((g,i)=>i).filter(i=>!s.hidden.includes(model.groups[i]));
    check(indices.length,'Choose at least one series.');
    const {lo,hi}=s;
    const groups=indices.map(i=>model.groups[i]);
    const colors=indices.map(i=>colorAt(s.palette,i));
    const keys=model.keys.slice(lo,hi+1), n=keys.length, m=groups.length;
    const axis=model.axis.slice(lo,hi+1);
    const series=indices.map(i=>model.series[i].slice(lo,hi+1));
    const totals=keys.map((_,i)=>sum(series.map(row=>row[i])));
    const numeric=series.flat().filter(x=>x!=null);
    check(numeric.length,'No visible data. Change the range or show another series.');
    check(!ordered || n>1,'Choose at least two positions for this chart.');
    check(!(stream||area||flow||ridge) || numeric.every(x=>x>=0),'Use a line, bar, dot or heatmap for negative values.');
    check(n <= (flow?14:bar?300:heat?500:6000),flow?'Use up to 14 source categories. Choose a smaller range or change the X field.':'Too many positions. Narrow the range or group by another field.');
    check(!(stream||area||flow||ridge) || totals.some(x=>x>0),'This chart needs positive values. Choose another measure or count rows.');
    check(!flow || s.group>=0 || s.y===-2,'Choose a destination field in Group by.');
    check(!scatter || s.y!==-1,'Choose a numeric value for the scatter plot.');
    const labels=heat || ridge;
    const maxLabel=Math.max(...groups.map(g=>g.length));
    const L=stream?10:labels?Math.min(w*.27,maxLabel*7.6+16):small?47:57;
    const R=w-(stream?10:12);
    const angled=heat && model.xType==='text' && (R-L)/n>=15 && (R-L)/n<Math.max(...keys.map(k=>k.length))*7.5+8;
    const T=stream?7:scatter?29:16, B=h-(angled?89:scatter?55:33);
    const W=R-L,H=B-T;
    const categorical=bar || heat || model.xType==='text';
    const centered=bar || heat || n===1;
    const xs=keys.map((k,i)=>L+W*(centered?(i+.5)/n:categorical || axis[0]===axis[n-1]?i/(n-1):(axis[i]-axis[0])/(axis[n-1]-axis[0])));
    let back='',body='',front='',foot='',hits=[],labelsAt=[],guides=[],hitTest;
    const ticks=()=> {
      if(angled){
        keys.forEach((key,i)=>{
          const x=round(xs[i]+2);
          front+=text(x,B+12,short(key,11),'end',`transform="rotate(-65 ${x} ${B+12})"`);
        });
        return;
      }
      const size=Math.max(...keys.map(k=>Math.min(k.length,14)))*7.5+17;
      const count=Math.max(2,Math.floor(W/(size+12))+1);
      const step=Math.ceil((n-1)/(count-1)) || 1;
      const years=keys.every(k=>/^(19|20)\d\d$/.test(k)) && axis.every((v,i)=>!i||v-axis[i-1]===1);
      const stride=years && step>1 ? ([2,5,10,20,25,50,100].find(x=>x>=step)||step) : step;
      let last=-Infinity;
      for(let i=0;i<n;i++){
        if (i%stride && i!==n-1) continue;
        const x=xs[i];
        if (i!==n-1 && (x-last<size || (xs[n-1]-x < size && i!==0))) continue;
        const cap=Math.max(years?4:3,Math.min(14,Math.floor((W/Math.max(2,Math.min(n,count)) - 4)/7)));
        const txt=short(keys[i],cap);
        const dx=clamp(x,txt.length*3.8,w-txt.length*3.8);
        front+=text(dx,B+25,txt);
        if(s.grid && !bar && !heat) back+=line(x,T,x,B,'stroke="#e3e5ee" stroke-dasharray="3 4"');
        last=x;
      }
    };
    if (!flow) ticks();
    if(stream || area) {
      const peak=Math.max(...totals), scale=(stream?peak:nice(0,peak).b);
      const factor=H/scale, curves=series.map(a=>curve(xs,a.map(v=>(v||0)*factor),smooth));
      let boundary=curves[0].map((_,i)=>stream ? T+(H-sum(curves.map(c=>c[i])))/2 : B);
      if(area) {
        for(const v of nice(0,peak).ticks) {
          const y=B-v*factor;
          if(s.grid||v===0) back+=line(L,y,R,y);
          back+=text(L-12,y+4,compact(v),'end');
        }
      } else {
        const unit=nice(0,peak/2).ticks[1];
        foot=compact(unit)+' per scale mark';
        const rulerY=B-10;
        const rulerTop=rulerY-unit*factor;
        if(totals[0]/peak>.50)front+=rect(L-4,rulerTop-4,56,unit*factor+8,'white','rx="4" fill-opacity=".92"');
        for(const dy of [0,unit*factor]) front+=line(L,rulerY-dy,L+8,rulerY-dy,'stroke="#9396a8"');
        front+=line(L+4,rulerY,L+4,rulerY-unit*factor,'stroke="#9396a8"');
        front+=text(L+14,rulerY-unit*factor/2+4,compact(unit),'start','stroke="white" stroke-width="3" paint-order="stroke"');
      }
      curves.forEach((v,j)=>{
        const next=v.map((t,i)=>boundary[i]+(stream?1:-1)*t);
        body+=`<path data-series="${indices[j]}" d="${stroke(xs,boundary,smooth)}${stroke(xs,next,smooth,true)}Z" fill="${colors[j]}" stroke="white" stroke-width="0.8" stroke-linejoin="round"/>`;
        guides[j]=keys.map((k,i)=>(boundary[smooth?3*i:i]+next[smooth?3*i:i])/2);
        boundary=next;
      });
    } else if(heat || ridge) {
      const rowH=H/m, low=Math.min(...numeric), high=Math.max(...numeric);
      check(rowH>=14,'Use fewer groups or expand the chart for readable rows.');
      const base=tint(colorAt(s.palette,0),.82,0);
      const labelStride=Math.max(1,Math.ceil(42/(W/n)));
      series.forEach((vals,j)=>{
        const y=T+j*rowH;
        back+=text(L-10,y+rowH/2+4,short(groups[j],Math.floor((L-12)/7.6)),'end');
        guides[j]=[];
        if (heat) {
          vals.forEach((v,i)=>{
            const a=v==null?0:high===low?1:.1+.9*(v-low)/(high-low);
            const fill=v==null?'#f1f2f7':tint(base,a);
            body+=rect(L+i*W/n,y,Math.max(.4,W/n-2),rowH-2,fill,'rx="3"');
            if (labelStride===1 && rowH>23) front+=text(xs[i]-1,y+rowH/2+3,v==null?'·':compact(v),'middle',`fill="${a>.68?'white':'#252638'}"`);
            guides[j].push(y+rowH/2);
          });
          foot=`${compact(low)} to ${compact(high)} · Darker cells show higher values`;
        } else {
          const baseY=y+rowH-2;
          const yy=vals.map(v=>baseY-(v||0)/high*rowH*.9);
          guides[j]=yy;
          body+=line(L,baseY,R,baseY)+`<path data-series="${indices[j]}" d="${stroke(xs,curve(xs,yy,smooth),smooth)} L${R},${baseY} L${L},${baseY}Z" fill="${colors[j]}" fill-opacity=".85"/>`;
          foot='Shared scale from 0 to '+compact(high);
        }
      });
    } else if(flow) {
      const total=sum(totals), gap=10;
      const sourceColor=i=>colorAt(s.palette,n===2 && i===1?4:i);
      const unit=(H-20-Math.max(n-1,m-1)*gap)/total;
      check(unit>0,'Expand this chart or choose fewer categories.');
      const left=Math.min(132,w*.22),right=w-left;
      const titleLen=small?12:24;
      front+=text(left,T,short(s.data.cols[s.x],titleLen))+text(right,T,short(s.data.cols[s.group]||'Metric',titleLen));
      const sums=series.map(sum);
      function nodes(values,labels,origin){
        let at=T+20+(Math.max(m,n)-values.length)*gap/2;
        const positions=[];
        values.forEach((v,i)=>{
          const x=origin?left:right;
          positions.push(at);
          const cy=at+v*unit/2;
          const label=short(labels[i],Math.floor((left-12)/7.4));
          front+=rect(x-4,at,8,v*unit,origin?sourceColor(i):'#535971','rx="2"');
          labelsAt.push({x:origin?x-12:x+12,y:cy,label,v,origin});
          at+=gap+v*unit;
        });
        return positions;
      }
      const from=nodes(totals,keys,true),to=nodes(sums,groups,false);
      for(const origin of [true,false]){
        const side=labelsAt.filter(o=>o.origin===origin);
        const space=Math.min(34,(H-16)/side.length);
        check(space>=14,'Use fewer categories for a flow chart.');
        let prev=T+12-space;
        side.forEach(({x,y,label,v},i)=>{
          const dy=clamp(y,prev+space,B+12-(side.length-i-.5)*space);
          const anchor=origin?'end':'start';
          front+=text(x,dy,label,anchor,'font-weight="bold" fill="#303345"');
          if(space>28)front+=text(x,dy+16,compact(v),anchor);
          prev=dy;
        });
      }
      series.forEach((vals,j)=>vals.forEach((v,i)=>{
        if(!v)return;
        const y=from[i],z=to[j],dy=v*unit,c=w/2;
        const id=hits.push({title:keys[i]+' → '+groups[j],rows:[[model.measure,v,sourceColor(i)]]})-1;
        body+=`<path class="hit" data-id="${id}" d="M${left},${y} C${c},${y} ${c},${z} ${right},${z} v${dy} C${c},${z+dy} ${c},${y+dy} ${left},${y+dy}Z" fill="${sourceColor(i)}" fill-opacity=".72" stroke="white" stroke-width=".6"/>`;
        if (n*m<=12 && (dy>=18 || (n===2 && m===2)) && right-left>130) {
          const label=format(v).length<7?format(v):compact(v);
          const x=left+(small?22:32), t=(x-left)/(right-left);
          const at=y+dy/2+(z-y)*t*t*1.6;
          front+=rect(x-6-label.length*3.9,at-10,label.length*7.8+12,20,'white','rx="5" fill-opacity=".92" pointer-events="none"');
          front+=text(x,at+4,label,'middle','fill="#282b44" font-weight="bold" pointer-events="none"');
        }
        from[i]+=dy;to[j]+=dy;
      }));
      foot=format(total)+' '+model.measure.toLowerCase();
    } else {
      const lookup=new Map(keys.map((k,i)=>[k,i]));
      const points=scatter ? model.points.filter(p=>lookup.has(p.k) && groups.includes(p.series)) : [];
      const vals=scatter?points.map(p=>p.val):numeric;
      const {a,b,ticks:yt}=nice(Math.min(...vals),Math.max(...vals));
      const Y=v=>B-(v-a)/(b-a)*H;
      for(const v of yt) {
        const y=Y(v);
        if(s.grid || v===0) back+=line(L,y,R,y, v===0?'stroke="#cdd1df"':'stroke="#eaebf2"');
        back+=text(L-10,y+4,compact(v),'end');
      }
      if(scatter) {
        points.forEach(({k,series:g,val})=>{
          const i=lookup.get(k), x=xs[i], y=Y(val), j=groups.indexOf(g);
          const id=hits.push({x,y,title:s.data.cols[s.x]+' · '+k,rows:[[g,val,colors[j]]]})-1;
          body+=circle(x,y,points.length>1200?3.5:5.2,colors[j],`class="hit" data-id="${id}" data-series="${indices[j]}" fill-opacity=".69" stroke="white" stroke-width=".6"`);
        });
        front+=text(L+W/2,h-2,short(s.data.cols[s.x],30));
        front+=text(L,11,short(model.measure,30),'start');
      } else series.forEach((vals,j)=>{
        const attr=`data-series="${indices[j]}"`;
        guides[j]=vals.map(v=>v==null?null:Y(v));
        if (bar) {
          const dx=W/n*.8/m;
          vals.forEach((v,i)=>{
            if (v!=null) body+=rect(xs[i]-dx*m/2+dx*j,Math.min(Y(v),Y(0)),dx*.94,Math.abs(Y(v)-Y(0)),colors[j],attr+' rx="1.5"');
          });
        } else {
          let start=0;
          for(let i=0;i<=n;i++) {
            if(i!==n && vals[i]!=null) continue;
            const x=xs.slice(start,i), yy=guides[j].slice(start,i);
            if(x.length>1 && kind==='Line') body+=`<path ${attr} d="${stroke(x,curve(x,yy,smooth),smooth)}" stroke="${colors[j]}" stroke-width="2.7" fill="none" stroke-linejoin="round"/>`;
            if(kind==='Dot'||x.length===1||n<16) x.forEach((px,k)=>body+=circle(px,yy[k],kind==='Dot'?5:3.5,colors[j],attr+' stroke="white"'));
            start=i+1;
          }
        }
      });
    }
    function inspect(x,y,target) {
      if(flow || scatter){
        if(target?.dataset.id!=null)return hits[+target.dataset.id];
        if(flow)return null;
        let dist=22**2, best=null;
        for(const p of hits) {
          const d=(p.x-x)**2+(p.y-y)**2;
          if(d<dist){dist=d;best=p;}
        }
        return best;
      }
      const i=xs.reduce((best,p,j)=>Math.abs(p-x)<Math.abs(xs[best]-x)?j:best,0);
      const rows=groups.map((g,j)=>[g,series[j][i],colors[j]]);
      const marks=guides.map((ys,j)=>ys[i]==null?'':circle(xs[i],ys[i],4.7,colors[j],'stroke="white" stroke-width="2"')).join('');
      return {title:keys[i],rows,guide:line(xs[i],T,xs[i],B,'stroke="#22233d" stroke-opacity=".53"')+(bar||heat?'':marks)};
    }
    const label=`${s.title}. ${kind} chart. ${model.measure} by ${s.data.cols[s.x]}. ${keys[0]} to ${keys[n-1]}.`;
    const note=s.note;
    if(note) {
      const maxChars=Math.max(10,Math.floor((w-40)/8));
      const label=short(note.text,maxChars);
      const width=Math.min(w-6,23+label.length*7.8);
      const cx=clamp(w*note.x,width/2+2,w-width/2-2), cy=clamp(h*note.y,4,h-35);
      const dy=cy>72?-52:52;
      front+=`<g class="noteMark" data-note="edit">${line(cx,cy,cx,cy+dy,'stroke="#232338" stroke-width="1.2"')}${circle(cx,cy,4.4,'#252638','stroke="white" stroke-width="1.8"')}${rect(cx-width/2,cy+dy-16,width,32,'#252638','rx="7"')}${text(cx,cy+dy+4,label,'middle','fill="white" font-weight="bold"')}</g>`;
    }
    return {body:back+body+front,inspect,foot:stream?'':foot,label,w,h,colors,groups,hits};
  }
  return {draw,esc,format,short,compact,names,palettes,colorAt,clamp,sum};
})();
if (typeof module !== 'undefined') module.exports = Charts;
