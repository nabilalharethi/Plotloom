/* Reproducible, simulated monthly sales segments in SEK. */
function retailExample(){
  const rows=[];
  let seed=90;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const categories=['Furniture','Lighting','Textiles','Kitchen','Decor','Outdoor'];
  const markets=['Sweden','Denmark','Norway','Finland','Iceland'];
  const channels=['Online','In store'];
  for(let t=0;t<36;t++){
    const month=new Date(Date.UTC(2023,t,1)).toISOString().slice(0,7);
    const season=[.74,.81,.97,.88,1.08,1.21,.93,.87,1.07,1.02,1.39,1.17][t%12];
    const cycle=.91+.16*random();
    categories.forEach((c,i)=>markets.forEach((market,j)=>channels.forEach((channel,k)=>{
      const weight=[1,.72,.56,.47,.39,.29][i]*[1,.76,.62,.48,.21][j];
      const seasonal=i===5?1+.7*Math.cos((t-5)*Math.PI/6):i===1?1+.37*Math.cos((t-10)*Math.PI/6):1;
      const scale=weight*season*seasonal*cycle*(.7+random()*.6)*(k?.79:1)*(1+t*(.014+.02*(i%2)));
      const revenue=Math.round(38000*scale);
      const orders=Math.round(revenue/(320+random()*190+(i===0?250:0)));
      const costs=Math.round(revenue*(.49+.32*random()+j*.018+i*.009));
      rows.push([month,c,market,channel,revenue,revenue-costs,orders,Math.ceil(orders*(1+random()*2)),costs]);
    })));
  }
  return {data:Model.table('Nordic retail',['Month','Category','Market','Channel','Revenue','Profit','Orders','Units','Cost'],rows),
    x:0,group:1,y:4,kind:'Stream',project:'Nordic retail',title:'Revenue by category',
    subtitle:'Monthly sales in SEK',source:'Simulated retail data · SEK',home:'dashboard'};
}
if(typeof module!=='undefined')module.exports=retailExample;
