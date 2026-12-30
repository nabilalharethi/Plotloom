/* Data is bundled. No request is made when someone opens a dataset. */
const examples = (() => {
  const music = [], bikes = [], urban = [], changes = [], heat = [];
  let seed = 155;
  const rand = () => (seed = seed * 16807 % 2147483647)/2147483647;
  const genres = ['Pop', 'Rock', 'Hip-hop', 'Electronic', 'R&B', 'Jazz'];
  for (let year=1990; year<=2025; year++) {
    const t = year-1990;
    const peak = (at,spread) => Math.exp(-0.5*((t-at)/spread)**2);
    const hours = [
      6+12*peak(6,2)+29*peak(15,2.4)+9*peak(22,2)+41*peak(29,2.6)+17*peak(35,1.5),
      3+28*peak(7,2.5)+16*peak(12,2)+9*peak(20,3)+7*peak(28,1.7),
      2+12*peak(10,2.8)+28*peak(18,2.2)+20*peak(24,2.3)+28*peak(32,2.9),
      2+7*peak(13,2)+14*peak(21,2.8)+35*peak(27,2.8)+13*peak(34,2),
      4+9*peak(5,2)+19*peak(13,2)+10*peak(19,1.5)+17*peak(25,2.1)+13*peak(32,2.1),
      3+9*peak(4,1.7)+9*peak(10,2.4)+14*peak(16,2.6)+6*peak(24,1.8)+10*peak(31,2.8)
    ];
    hours.forEach((v,i) => music.push([year,genres[i],Math.round(v*(0.84+rand()*0.32)*1e5)*10]));
  }
  for(let i=0;i<180;i++) {
    const temp = Math.round(rand()*285)/10;
    const weekend = i%7>4;
    bikes.push([temp,Math.round((temp*54+250+rand()*650)*(weekend?1.5:1)), weekend?'Weekend':'Weekday']);
  }
  for(let m=0;m<36;m++) {
    const date = new Date(Date.UTC(2023,m,1)).toISOString().slice(0,7);
    ['Metro','Tram','Bus','Ferry'].forEach((label,i)=>{
      const seasonal = Math.sin(m*Math.PI/6-1.6);
      urban.push([date,label,Math.round(([105,75,47,19][i]+seasonal*[-9,9,13,16][i]+rand()*11+m*0.49)*1000)]);
    });
  }
  // mT0-small results from nabilalharethi/plotwitness. See README for the derivation.
  const layouts = {
 "English": {
  "scores": [
   17,
   16,
   20,
   19
  ],
  "moves": [
   32,
   15,
   13,
   4
  ]
 },
 "Swedish": {
  "scores": [
   12,
   13,
   18,
   18
  ],
  "moves": [
   35,
   17,
   11,
   1
  ]
 },
 "Arabic": {
  "scores": [
   17,
   17,
   16,
   23
  ],
  "moves": [
   28,
   19,
   13,
   4
  ]
 },
 "Spanish": {
  "scores": [
   17,
   15,
   20,
   18
  ],
  "moves": [
   31,
   16,
   15,
   2
  ]
 },
 "French": {
  "scores": [
   16,
   11,
   16,
   19
  ],
  "moves": [
   30,
   18,
   15,
   1
  ]
 },
 "German": {
  "scores": [
   21,
   13,
   15,
   18
  ],
  "moves": [
   25,
   18,
   21,
   0
  ]
 },
 "Portuguese": {
  "scores": [
   15,
   17,
   15,
   16
  ],
  "moves": [
   33,
   16,
   15,
   0
  ]
 },
 "Chinese": {
  "scores": [
   18,
   19,
   16,
   16
  ],
  "moves": [
   30,
   16,
   18,
   0
  ]
 },
 "Hindi": {
  "scores": [
   19,
   19,
   16,
   16
  ],
  "moves": [
   31,
   14,
   17,
   2
  ]
 },
 "Bengali": {
  "scores": [
   16,
   16,
   18,
   18
  ],
  "moves": [
   30,
   18,
   16,
   0
  ]
 },
 "Russian": {
  "scores": [
   20,
   14,
   15,
   15
  ],
  "moves": [
   30,
   14,
   19,
   1
  ]
 },
 "Japanese": {
  "scores": [
   18,
   16,
   19,
   14
  ],
  "moves": [
   32,
   14,
   18,
   0
  ]
 },
 "Korean": {
  "scores": [
   20,
   16,
   16,
   16
  ],
  "moves": [
   28,
   16,
   20,
   0
  ]
 },
 "Indonesian": {
  "scores": [
   17,
   15,
   16,
   17
  ],
  "moves": [
   30,
   17,
   17,
   0
  ]
 },
 "Turkish": {
  "scores": [
   20,
   14,
   16,
   15
  ],
  "moves": [
   31,
   13,
   18,
   2
  ]
 },
 "Italian": {
  "scores": [
   14,
   15,
   17,
   19
  ],
  "moves": [
   33,
   17,
   12,
   2
  ]
 }
};
  Object.entries(layouts).forEach(([language,{moves,scores}])=>{
    moves.forEach((n,i)=>changes.push([i>=2?'Correct':'Incorrect',i%2?'Correct':'Incorrect',language,n]));
    scores.forEach((n,i)=>heat.push([language,'Layout '+(i+1),n]));
  });
  return [
    {data:Model.table('Music trends',['Year','Genre','Listening hours'],music),
      kind:'Stream',x:0,y:2,group:1,title:'The changing sound of music',
      subtitle:'Annual listening hours by genre, 1990–2025',source:'Simulated music listening data'},
    {data:Model.table('City transport',['Month','Mode','Trips'],urban),
      kind:'Area',x:0,y:2,group:1,title:'How the city gets around',subtitle:'Monthly passenger trips by mode, 2023–2025',source:'Simulated transport data'},
    {data:Model.table('Bike rentals',['Temperature (°C)','Rentals','Day type'],bikes),
      kind:'Scatter',x:0,y:1,group:2,title:'Warmer days bring more rides',subtitle:'Daily bike rentals and air temperature',source:'Simulated bike rentals'},
    {data:Model.table('PlotWitness · Outcomes',['Layout 1','Layout 4','Language','Cases'],changes),
      kind:'Flow',x:0,y:3,group:1,title:'Same score, different answers',subtitle:'Both layouts scored 277 out of 1,024. Only 19 cases were correct in both.',source:'PlotWitness · mT0-small · 16 languages'},
    {data:Model.table('PlotWitness · Languages',['Language','Layout','Correct answers'],heat),
      kind:'Heatmap',x:0,y:2,group:1,title:'Which layouts worked best?',subtitle:'Correct answers out of 64 questions per language and layout',source:'PlotWitness · mT0-small · Recorded predictions'}
  ];
})();
if (typeof module !== 'undefined') module.exports = examples;
