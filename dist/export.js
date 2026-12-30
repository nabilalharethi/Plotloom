/* Export the chart from its data model, without controls or hover states. */
const Exporter = (() => {
  function figure(s, model, measure) {
    const {esc,short}=Charts;
    const w=1200,pad=56,inner=w-2*pad,h=510;
    const d=Charts.draw(model,s,inner,h);
    let content='',cursor=48;
    function lines(text,size,weight,color) {
      if(!text)return;
      const font=weight+' '+size+'px Arial';
      let row='';
      function write(){
        cursor+=size;
        content+=`<text x="${pad}" y="${cursor}" font-size="${size}" font-weight="${weight}" fill="${color}">${esc(row)}</text>`;
        cursor+=Math.round(size*.32);
        row='';
      }
      for(const token of text.split(/\s+/)){
        if(row && measure(row+' '+token,font)>inner)write();
        if(row)row+=' ';
        for(const letter of token) {
          if(measure(row+letter,font)>inner)write();
          row+=letter;
        }
      }
      write();
      cursor+=5;
    }
    lines(s.title,36,'bold','#1d2031');
    lines(s.subtitle,19,'normal','#595e72');
    if(s.legend && s.kind!=='Flow' && s.kind!=='Heatmap' && model.groups.length>1) {
      let x=pad;
      cursor+=28;
      d.groups.forEach((g,i)=>{
        const name=short(g,65),width=measure(name,'16px Arial')+42;
        if(x+width>w-pad){x=pad;cursor+=27;}
        content+=`<circle cx="${x+6}" cy="${cursor-5}" r="6" fill="${d.colors[i]}"/><text x="${x+20}" y="${cursor}" fill="#303345" font-size="16">${esc(name)}</text>`;
        x+=width;
      });
      cursor+=10;
    }
    cursor+=20;
    content+=`<g transform="translate(${pad} ${cursor})" font-size="14" fill="#595e72">${d.body}</g>`;
    cursor+=h+24;
    content+=`<path d="M${pad} ${cursor}h${inner}" stroke="#e4e6ed"/>`;
    cursor+=16;
    const info=[];
    if(s.source)info.push('Source: '+s.source);
    if(s.board?.filters.length){
      info.push(model.values.length+' of '+s.data.values.length+' rows');
      for(const rule of s.board.filters){
        const detail=rule.kind==='set'?rule.values.length>4?rule.values.length+' values':rule.values.map(v=>v||'(blank)').join(', '):
          rule.kind==='range'?rule.min+' to '+rule.max:rule.kind;
        info.push(s.data.cols[rule.col]+' · '+detail);
      }
    }
    info.push(s.kind==='Scatter'?model.measure:(s.y===-1?'Row count':s.agg+' of '+model.measure));
    if(d.foot)info.push(d.foot);
    if(s.kind==='Stream')info.push('Band thickness measures value');
    if(s.lo!==0||s.hi!==model.keys.length-1)info.push('Showing '+model.keys[s.lo]+' to '+model.keys[s.hi]);
    if(model.skipped)info.push(model.skipped+' rows omitted');
    if(s.hidden.length)info.push(s.hidden.length+' hidden series');
    if(['Area','Ridge','Stream'].includes(s.kind) && model.series.some(a=>a.includes(null)))info.push('Missing values treated as zero');
    lines(info.join('   ·   '),15,'normal','#64697d');
    const height=cursor+30;
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${height}" viewBox="0 0 ${w} ${height}" font-family="Arial,sans-serif" role="img"><title>${esc(d.label)}</title><rect width="100%" height="100%" fill="white"/>${content}</svg>`;
    return {svg:svg.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,''),w,h:height};
  }
  async function image(s,model,ext) {
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    const {svg,w,h}=figure(s,model,(txt,font)=>{ctx.font=font;return ctx.measureText(txt).width;});
    const blob=new Blob([svg],{type:'image/svg+xml;charset=utf-8'});
    if(ext==='svg')return blob;
    const image=new Image(),url=URL.createObjectURL(blob);
    try {
      image.src=url;
      await image.decode();
      canvas.width=w*2;canvas.height=h*2;
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if(!png)throw new Error('PNG encoding failed. Try the SVG export.');
      return png;
    } finally {URL.revokeObjectURL(url);}
  }
  function save(blob,name) {
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download=name;
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  return {figure,image,save};
})();
if (typeof module !== 'undefined') module.exports=Exporter;
