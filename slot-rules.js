(()=>{
 const multiplierValues=[1,2,3,5];
 function randomIndex(n){const a=new Uint32Array(1),limit=Math.floor(4294967296/n)*n;do{crypto.getRandomValues(a)}while(a[0]>=limit);return a[0]%n}
 function multiplierId(value){return 12+multiplierValues.indexOf(value)}
 function freeSpinCount(bonusCount){return bonusCount<3?0:Math.min(5,bonusCount)}
 function placeMultipliers(candidates){const spots=Array.from({length:15},(_,i)=>i),roll=randomIndex(100),count=roll<70?1:roll<95?2:3,pins=[];for(let i=0;i<count;i++){const spot=spots.splice(randomIndex(spots.length),1)[0],value=candidates[randomIndex(candidates.length)];pins.push({col:Math.floor(spot/3),row:spot%3,value,id:multiplierId(value)})}return pins}
 function evaluate(grid,bet,symbols){let total=0,catWin=false,fiveCat=false,combinations=0;const winners=new Set();
  for(let id=0;id<10;id++){const matches=[];for(let c=0;c<5;c++){const rows=grid[c].map((v,r)=>({v,r,c})).filter(p=>p.v===id||p.v===10||p.v>=12);if(!rows.length)break;matches.push(rows)}const length=matches.length;if(length<3)continue;
   function walk(c,chosen,sum,hasReal){if(c===length){if(!hasReal)return;const base=bet*symbols[id].pay[length-3];total+=(id<5&&length===5?Math.max(32800,base):base)*Math.max(1,sum);combinations++;if(id<5){catWin=true;if(length===5)fiveCat=true}chosen.forEach(p=>winners.add(`${p.c}-${p.r}`));return}for(const p of matches[c])walk(c+1,[...chosen,p],sum+(p.v>=12?multiplierValues[p.v-12]:0),hasReal||p.v===id)}
   walk(0,[],0,false);
  }
  return{amount:fiveCat?Math.max(32800,Math.round(total)):Math.round(total),winners,combinations,catWin,fiveCat};
 }
 const rules={multiplierValues,randomIndex,multiplierId,freeSpinCount,placeMultipliers,evaluate};
 if(typeof module!=='undefined')module.exports=rules;else window.SlotRules=rules;
})();
