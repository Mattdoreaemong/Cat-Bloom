const symbols=[
{name:'하얀 고양이',file:"assets/white-cat.png",pay:[1,3,8]},
{name:'치즈 고양이',file:"assets/orange-cat.png",pay:[.8,2,6]},
{name:'음악 고양이',file:"assets/music-cat.png",pay:[.8,2,6]},
{name:'리본 고양이',file:"assets/bow-cat-cream.png",pay:[.6,1.5,4]},
{name:'검은 고양이',file:"assets/black-cat.png",pay:[.6,1.5,4]},
{name:'털실',file:"assets/yarn.png",pay:[.3,.8,2]},
{name:'목걸이',file:"assets/collar.png",pay:[.3,.8,2]},
{name:'캣타워',file:"assets/cat-tree.png",pay:[.3,.8,2]},
{name:'A',file:"assets/letter-a.png",pay:[.2,.5,1.5]},
{name:'Q',file:"assets/letter-q.png",pay:[.2,.5,1.5]},
{name:'와일드 고양이',file:"assets/wild-peekaboo-sheet.png",pay:null},
{name:'BONUS',file:"assets/bonus-gift-purple.png",pay:null},
...SlotRules.multiplierValues.map(v=>({name:"×"+v,file:"assets/multiplier-ivory-sheet.png",pay:null}))
];
const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString('ko-KR');
let balance=10000,betIndex=2,busy=false,board=[[0,5,8],[1,3,6],[2,10,0],[8,5,9],[0,7,4]];
const bets=[20,50,100,200,500],wild=10,bonus=11;
const winAudio=new WinAudio("assets/win-meow.mp3","assets/spring-picnic.mp3","assets/reel-roll.mp3","assets/five-cat-pop-pop-pang.wav?v=2");
let engine,ready=false;
function render(){ $('balance').textContent=fmt(balance);$('bet').textContent=fmt(bets[betIndex]);$('minus').disabled=busy||!ready||betIndex===0;$('plus').disabled=busy||!ready||betIndex===bets.length-1;$('reset').disabled=busy||!ready;$('testFiveCat').disabled=busy||!ready;$('testBonus').disabled=busy||!ready;$('testBonusCount').disabled=busy||!ready;$('spin').disabled=busy||!ready||balance<bets[betIndex]}
function randomSymbol(){const a=new Uint32Array(1);crypto.getRandomValues(a);const n=a[0]%101;return n===0?wild:n<=4?bonus:Math.floor((n-5)/10)%10}
function evaluate(grid,bet){return SlotRules.evaluate(grid,bet,symbols)}
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function runFreeSpins(bonusCount,bet,test=false){
 const count=SlotRules.freeSpinCount(bonusCount),candidates=await BonusGame.play({count,test});let total=0;
 document.querySelector('.machine').classList.add('bonus-mode');engine.setBonusMode(true);
 try{
  for(let index=1;index<=count;index++){
   engine.clearHighlights();engine.clearPinnedMultipliers();
   const pins=SlotRules.placeMultipliers(candidates),result=Array.from({length:5},()=>Array.from({length:3},()=>SlotRules.randomIndex(10)));
   pins.forEach(p=>result[p.col][p.row]=p.id);
   const preview=board.map(col=>col.map(id=>id>=11?SlotRules.randomIndex(10):id));pins.forEach(p=>preview[p.col][p.row]=p.id);
   engine.showBoard(preview);engine.setPinnedMultipliers(pins);FreeSpinsUI.show(index,count,candidates,total);
   $('message').textContent=`프리스핀 ${index}/${count} · 배수 ${pins.length}개가 자리를 잡았어요`;await pause(750);
   winAudio.startSpin();try{await engine.spin(result,preview)}finally{winAudio.stopSpin()}
   board=result;engine.showBoard(board);engine.clearPinnedMultipliers();const payout=evaluate(board,bet);engine.highlight(payout.winners);total+=payout.amount;
   $('win').textContent=fmt(total);FreeSpinsUI.show(index,count,candidates,total,true);$('message').textContent=payout.amount?`프리스핀 당첨 +${fmt(payout.amount)} · 누적 ${fmt(total)} 코인`:'이번에는 당첨이 없어요. 다음 소풍을 기대해요!';
   if(payout.catWin)winAudio.playWin();await pause(1150);
  }
  await FreeSpinsUI.result(total,count,test);
  if(!test)balance+=total;
  $('win').textContent=fmt(total);$('message').textContent=(test?'테스트 · ':'')+`프리스핀 총 보상 ${fmt(total)} 코인`+(test?' · 보유 코인은 그대로예요.':'을 받았어요!');return total;
 }finally{winAudio.stopSpin();engine.clearPinnedMultipliers();FreeSpinsUI.hide();engine.setBonusMode(false);document.querySelector('.machine').classList.remove('bonus-mode')}
}
async function spin(){
 if(!ready)throw Error('심볼을 불러오는 중입니다');if(busy)throw Error('릴이 회전 중입니다');
 const bet=bets[betIndex];if(balance<bet)throw Error('코인이 부족합니다');
 winAudio.arm();busy=true;balance-=bet;$('win').textContent='0';$('celebration').hidden=true;$('message').textContent='고양이들이 행운을 모으고 있어요…';render();
 const result=Array.from({length:5},()=>Array.from({length:3},randomSymbol));
 try{
  winAudio.startSpin();try{await engine.spin(result,board)}finally{winAudio.stopSpin()}
  board=result;const payout=evaluate(board,bet),bonusCount=board.flat().filter(id=>id===bonus).length;
  balance+=payout.amount;engine.showBoard(board);engine.highlight(payout.winners);render();$('win').textContent=fmt(payout.amount);
  if(payout.amount>0&&payout.catWin&&!payout.fiveCat)winAudio.playWin();
  $('message').textContent=payout.amount?`${payout.combinations}개 조합 당첨! +${fmt(payout.amount)} 코인`:'다음 스핀에는 어떤 고양이가 찾아올까요?';
  if(!payout.fiveCat&&bonusCount<3&&payout.amount>=bet*5){$('celebrateAmount').textContent='+'+fmt(payout.amount);$('celebration').hidden=false;setTimeout(()=>{$('celebration').hidden=true},2200)}
  if(payout.fiveCat){winAudio.playFiveCat();await FiveOfCat.play(payout.amount)}
  let bonusReward=0;
  if(bonusCount>=3){$('message').textContent=`BONUS ${bonusCount}개! 도시락 소풍으로 출발해요`;bonusReward=await runFreeSpins(bonusCount,bet);$('win').textContent=fmt(payout.amount+bonusReward);$('message').textContent=`프리스핀 보너스 +${fmt(bonusReward)} 코인을 받았어요!`}
  return{balance,win:payout.amount+bonusReward,combinations:payout.combinations};
 }finally{winAudio.stopSpin();busy=false;render()}
}
$('spin').onclick=()=>spin().catch(e=>{$('message').textContent=e.message});$('minus').onclick=()=>{if(!busy&&betIndex>0){betIndex--;render()}};$('plus').onclick=()=>{if(!busy&&betIndex<bets.length-1){betIndex++;render()}};$('reset').onclick=()=>{if(busy)return;balance=10000;$('win').textContent='0';$('message').textContent='10,000 코인으로 다시 시작해요';$('celebration').hidden=true;engine.clearHighlights();render()};$('help').onclick=()=>$('rules').showModal();$('close').onclick=()=>$('rules').close();$('rules').addEventListener('click',e=>{if(e.target===$('rules'))$('rules').close()});document.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat&&!$('rules').open&&e.target===document.body){e.preventDefault();if(!busy&&balance>=bets[betIndex])$('spin').click()}});
$('paytable').innerHTML='<div class="payrow"><b>심볼</b><b>3릴</b><b>4릴</b><b>5릴</b></div>'+symbols.filter(s=>s.pay).map(s=>`<div class="payrow"><span>${s.name}</span>${s.pay.map(v=>`<span>×${v}</span>`).join('')}</div>`).join('');render();
if(document.modelContext?.registerTool){try{Promise.resolve(document.modelContext.registerTool({name:'spin_cat_bloom',description:'현재 베팅으로 가상 코인 슬롯을 한 번 돌리고 결과를 반환합니다.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:false,untrustedContentHint:false},execute:input=>{if(!input||Object.keys(input).length)throw Error('입력은 빈 객체여야 합니다');return spin()}})).catch(()=>{})}catch{}}

async function initialize(){render();$('message').textContent='고양이 심볼을 불러오는 중…';try{engine=new PixiReelEngine($('reels'),symbols,randomSymbol);engine.onBonusLand=count=>winAudio.playBonusDing(count);await engine.init(board);ready=true;render();$('message').textContent='같은 심볼을 왼쪽부터 3릴 이상 연결해 보세요'}catch(error){engine?.destroy();$('message').textContent='게임을 불러오지 못했어요. 페이지를 새로고침해 주세요.';console.error('Pixi initialization failed',error)}}
initialize();

$('sound').onclick=()=>{winAudio.setMuted(!winAudio.muted);$('sound').textContent=winAudio.muted?'🔇':'🔊';$('sound').setAttribute('aria-pressed',String(winAudio.muted));$('sound').setAttribute('aria-label',winAudio.muted?'소리 켜기':'소리 끄기')};

$('testFiveCat').onclick=async()=>{
  if(!ready||busy)return;
  busy=true;render();winAudio.arm();
  const result=[[5,0,8],[6,0,9],[7,0,8],[9,0,6],[8,0,7]];
  $('celebration').hidden=true;$('win').textContent='0';
  $('message').textContent='테스트 · 고양이 다섯 마리가 찾아오고 있어요…';
  try{
    winAudio.startSpin();
    try{await engine.spin(result,board)}finally{winAudio.stopSpin()}
    board=result;
    const payout=evaluate(board,bets[betIndex]);
    engine.showBoard(board);engine.highlight(payout.winners);
    $('win').textContent=fmt(payout.amount);
    $('message').textContent='테스트 · 하얀 고양이 5마리 당첨! 보유 코인은 그대로예요.';
    winAudio.playFiveCat();await FiveOfCat.play(payout.amount);
  }catch(error){$('message').textContent=error.message}
  finally{busy=false;render()}
};

$('testBonus').onclick=async()=>{
 if(!ready||busy)return;busy=true;render();winAudio.arm();$('celebration').hidden=true;$('win').textContent='0';
 const count=Number($('testBonusCount').value),result=[[bonus,5,8],[6,bonus,9],[7,8,bonus],[9,6,8],[8,7,5]];
 if(count>=4)result[3][1]=bonus;if(count===5)result[4][1]=bonus;
 $('message').textContent=`테스트 · BONUS ${count}개를 모으고 있어요…`;
 try{winAudio.startSpin();try{await engine.spin(result,board)}finally{winAudio.stopSpin()}board=result;engine.showBoard(board);engine.clearHighlights();await runFreeSpins(count,bets[betIndex],true)}catch(error){$('message').textContent=error.message}finally{busy=false;render()}
};
