/* PixiJS 8 board renderer. Game state and payouts remain in game.js. */
class PixiReelEngine {
  constructor(host, symbols, randomSymbol) {
    this.host=host;this.symbols=symbols;this.randomSymbol=randomSymbol;
    this.width=1500;this.height=780;this.cellWidth=300;this.cellHeight=260;
    this.reels=[];this.jobs=[];this.time=0;this.winElapsed=0;this.winners=new Set();
  }
  async init(board) {
    this.app=new PIXI.Application();
    await this.app.init({backgroundAlpha:0,antialias:true,autoDensity:true,resolution:Math.min(devicePixelRatio||1,2),preference:'webgl',width:this.host.clientWidth,height:this.host.clientHeight});
    this.host.append(this.app.canvas);
    this.app.canvas.setAttribute('aria-hidden','true');
    const charmFiles=['assets/collar-base.png','assets/collar-bell.png','assets/collar-heart.png'];
    const textures=await PIXI.Assets.load([...this.symbols.map(s=>s.file),...charmFiles,'assets/cherry-petal.png']);
    this.petalTexture=textures['assets/cherry-petal.png'];
    const bounds=[[40,259,1176,655],[365,722,377,485],[568,631,551,533]];
    this.charmTextures=charmFiles.map((file,i)=>new PIXI.Texture({source:textures[file].source,frame:new PIXI.Rectangle(...bounds[i])}));
    this.textures=this.symbols.map(s=>textures[s.file]);
    const multi=this.textures[12],mw=multi.width/2,mh=multi.height/2;
    for(let i=0;i<4;i++)this.textures[12+i]=new PIXI.Texture({source:multi.source,frame:new PIXI.Rectangle(i%2*mw,Math.floor(i/2)*mh,mw,mh)});
    const sheet=this.textures[10],sw=sheet.width,sh=sheet.height;
    this.wildFrames=Array.from({length:8},(_,i)=>{
      const col=i%4,row=Math.floor(i/4),x=Math.round(col*sw/4),y=Math.round(row*sh/2);
      return new PIXI.Texture({source:sheet.source,frame:new PIXI.Rectangle(x,y,Math.round((col+1)*sw/4)-x,Math.round((row+1)*sh/2)-y)});
    });
    this.wildSequence=this.wildFrames.map((texture,i)=>({texture,time:[300,65,65,110,50,65,100,240][i]}));

    this.reelBackgrounds=[];this.bonusMode=false;this.root=new PIXI.Container();this.app.stage.addChild(this.root);
    for(let col=0;col<5;col++) {
      const bg=new PIXI.Graphics().rect(col*300,0,300,780).fill(col%2?0x4d0d2b:0x520e2e);
      this.root.addChild(bg);this.reelBackgrounds.push(bg);
      const reel=new PIXI.Container();reel.x=col*300;this.root.addChild(reel);
      const strip=new PIXI.Container();strip.sortableChildren=true;reel.addChild(strip);
      const mask=new PIXI.Graphics().rect(0,0,300,780).fill(0xffffff);reel.addChild(mask);strip.mask=mask;
      const highlight=new PIXI.Graphics();reel.addChildAt(highlight,0);
      const anticipationGlow=new PIXI.Graphics().rect(0,0,300,780).fill({color:0xffd9ec,alpha:.23}).roundRect(5,5,290,770,18).stroke({color:0xffe7f2,width:7,alpha:.9});anticipationGlow.blendMode='add';anticipationGlow.visible=false;reel.addChildAt(anticipationGlow,1);
      this.reels.push({reel,strip,mask,highlight,anticipationGlow});
      if(col>0)this.root.addChild(new PIXI.Graphics().rect(col*300-1,0,2,780).fill({color:0xed81b2,alpha:.16}));
    }
    this.anticipationPetals=new PIXI.Container();this.root.addChild(this.anticipationPetals);this.borderPetals=Array.from({length:26},(_,i)=>{const petal=new PIXI.Sprite(this.petalTexture);petal.anchor.set(.5);petal.width=22+i%4*4;petal.height=petal.width;petal.visible=false;this.anticipationPetals.addChild(petal);return petal});
    this.pinLayer=new PIXI.Container();this.root.addChild(this.pinLayer);
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(this.host);this.resize();
    this.app.ticker.add(ticker=>this.tick(ticker.deltaMS));
    this.showBoard(board);
  }
  reelColor(col){return this.bonusMode?0x211642:(col%2?0x4d0d2b:0x520e2e)}
  setBonusMode(active){this.bonusMode=active;this.reelBackgrounds.forEach((bg,col)=>bg.clear().rect(col*300,0,300,780).fill(this.reelColor(col)))}
  resize() {
    const width=this.host.clientWidth,height=this.host.clientHeight;
    if(!width||!height)return;
    this.app.renderer.resize(width,height);
    this.root.scale.set(width/this.width,height/this.height);
  }
  makeSymbol(id,row) {
    const cell=new PIXI.Container();cell.y=row*this.cellHeight;cell.symbolId=id;
    if(id===2){
      const layer=new PIXI.Container();layer.visible=false;cell.addChild(layer);cell.musicLayer=layer;cell.musicNotes=[];
      for(let i=0;i<8;i++){
        const note=new PIXI.Graphics();const color=[0xffc1df,0xffe39c,0xdac0ff][i%3];
        note.ellipse(0,0,7,5).fill(color).rect(4,-25,3,25).fill(color);
        if(i%2)note.poly([7,-25,18,-20,18,-12,7,-18]).fill(color);
        else note.rect(7,-25,16,4).fill(color).rect(20,-25,3,22).fill(color).ellipse(16,-2,7,5).fill(color);
        layer.addChild(note);cell.musicNotes.push(note);
      }
    }
    if(id===6){
      const scale=Math.min(280/1280,246/1280);
      const base=new PIXI.Sprite(this.charmTextures[0]);
      base.position.set(150+(50-640)*scale,130+(177-640)*scale);base.width=1150*scale;base.height=630*scale;
      cell.addChild(base);cell.charms=[];
      const parts=[{x:500,y:710,w:295,h:390,anchor:160/295},{x:807,y:730,w:390,h:380,anchor:167/390}];
      parts.forEach((part,i)=>{
        const charm=new PIXI.Sprite(this.charmTextures[i+1]);charm.anchor.set(part.anchor,0);
        charm.position.set(150+(part.x-640)*scale,130+(part.y-640)*scale);
        charm.width=part.w*scale;charm.height=part.h*scale;cell.addChild(charm);cell.charms.push(charm);
      });
      return cell;
    }
    const sprite=id===10?new PIXI.AnimatedSprite(this.wildSequence):new PIXI.Sprite(this.textures[id]);
    if(id===10){
      // Fit the clean shield's visible width; allow its height to exceed the cell.
      sprite.anchor.set(.5);sprite.position.set(150,130);
      sprite.scale.set(280/(this.wildFrames[0].width*.85));cell.zIndex=10;
      sprite.animationSpeed=1;sprite.loop=true;sprite.play();
    }else{
      sprite.anchor.set(.5);sprite.position.set(150,130);
      sprite.scale.set(id>=12?296/sprite.texture.width:id===11?290/sprite.texture.width:Math.min(280/sprite.texture.width,246/sprite.texture.height));
      if(id===11)cell.zIndex=5;else if(id>=12){
        cell.zIndex=8;
        // Oversized cushions stay inside the board at the first and last row.
        const halfHeight=sprite.height/2;
        sprite.y=Math.max(halfHeight+2-row*260,Math.min(130,780-2-halfHeight-row*260));
      }
    }
    cell.addChild(sprite);cell.symbolSprite=sprite;
    if(id===10){
      // The generated atlas has a raised ear crossing the next tile's boundary.
      // Clip the lower corners around the shield tip so adjacent-frame pixels cannot leak.
      const w=this.wildFrames[0].width,h=this.wildFrames[0].height,scale=sprite.scale.x;
      const shieldMask=new PIXI.Graphics().poly([0,0,w,0,w,h*.77,w*.5,h*.975,0,h*.77]).fill(0xffffff);
      shieldMask.position.set(150-w*scale/2,130-h*scale/2);shieldMask.scale.set(scale);
      cell.addChild(shieldMask);sprite.mask=shieldMask;
      cell.sparkles=[];
      [[35,52],[260,65],[245,202],[63,225],[160,48]].forEach(([x,y],i)=>{
        const sparkle=new PIXI.Graphics().poly([0,-9,2,-2,9,0,2,2,0,9,-2,2,-9,0,-2,-2]).fill(i%2?0xffec9b:0xffffff);
        sparkle.position.set(x,y);sparkle.alpha=0;cell.addChild(sparkle);cell.sparkles.push(sparkle);
      });
    }
    if(id<5){
      // Keep the lower body fixed. Only the upper head layer pivots at the neck.
      const scale=sprite.scale.x;
      const w=sprite.texture.width*scale,h=sprite.texture.height*scale;
      const split=[.70,.68,.66,.68,.67][id];
      const neck=130-h/2+h*split;
      const bodyMask=new PIXI.Graphics().rect(150-w/2,neck-2,w,h*(1-split)+2).fill(0xffffff);
      cell.addChild(bodyMask);sprite.mask=bodyMask;
      const head=new PIXI.Container();head.position.set(150,neck);
      const portrait=new PIXI.Sprite(sprite.texture);portrait.anchor.set(.5);portrait.scale.set(scale);portrait.position.set(0,130-neck);
      const headMask=new PIXI.Graphics().rect(-w/2,-h*split,w,h*split).fill(0xffffff);
      head.addChild(portrait,headMask);portrait.mask=headMask;
      cell.addChild(head);cell.headLayer=head;
      if(id===4){
        const mouth=new PIXI.Graphics().ellipse(0,25,36,40).fill(0x26101f).ellipse(0,43,23,14).fill(0xee789a);
        mouth.position.set((750-sprite.texture.width/2)*scale,130-neck+(742-sprite.texture.height/2)*scale);
        mouth.scale.set(scale,0);mouth.visible=false;head.addChild(mouth);cell.meowMouth=mouth;cell.mouthScale=scale;
      }
    }
    if(['A','Q','J','K'].includes(this.symbols[id].name)){
      const shine=new PIXI.Graphics().rect(-30,-170,60,340).fill({color:0xfff6e3,alpha:.24}).rect(-12,-170,24,340).fill({color:0xffffff,alpha:.85});
      shine.rotation=.24;shine.y=130;shine.visible=false;shine.blendMode='add';
      const maskSprite=new PIXI.Sprite(sprite.texture);maskSprite.anchor.set(.5);maskSprite.position.set(150,130);maskSprite.scale.set(sprite.scale.x);
      const shineLayer=new PIXI.Container();shineLayer.blendMode='add';
      cell.addChild(shineLayer);shineLayer.addChild(shine,maskSprite);
      shine.setMask({mask:maskSprite,channel:'alpha'});cell.winShine=shine;
    }
    return cell;
  }
  setStrip(col,ids) {
    const strip=this.reels[col].strip;
    for(const child of strip.removeChildren())child.destroy({children:true});
    strip.y=0;this.reels[col].cells=ids.map((id,row)=>this.makeSymbol(id,row));this.reels[col].cells.forEach(cell=>strip.addChild(cell));
  }
  showBoard(board) {
    board.forEach((ids,col)=>this.setStrip(col,ids));
    this.host.setAttribute('aria-label',board.map((ids,col)=>`${col+1}번째 릴: ${ids.map(id=>this.symbols[id].name).join(', ')}`).join('; '));
  }
  clearHighlights(){this.winners.clear();this.winElapsed=0;this.reels.forEach(r=>{r.highlight.clear();r.highlight.alpha=1;for(const cell of r.strip.children){if(cell.winShine)cell.winShine.visible=false;if(cell.musicLayer)cell.musicLayer.visible=false;if(cell.headLayer)cell.headLayer.rotation=0;if(cell.meowMouth){cell.meowMouth.visible=false;cell.meowMouth.scale.y=0;}if(cell.charms)cell.charms.forEach(charm=>charm.rotation=0)}})}
  setPinnedMultipliers(pins){
    this.clearPinnedMultipliers();
    for(const pin of pins){const cell=this.makeSymbol(pin.id,pin.row);cell.x=pin.col*300;
      const bg=new PIXI.Graphics().rect(0,0,300,260).fill(this.reelColor(pin.col));cell.addChildAt(bg,0);this.pinLayer.addChild(cell)}
  }
  clearPinnedMultipliers(){for(const child of this.pinLayer.removeChildren())child.destroy({children:true})}
  highlight(winners){
    this.clearHighlights();this.winners=new Set(winners);
    for(const key of winners){
      const[c,row]=key.split('-').map(Number);const cell=this.reels[c].cells[row];
      if(cell?.winShine){cell.winShine.x=-50;cell.winShine.visible=!matchMedia('(prefers-reduced-motion: reduce)').matches}
      if(cell?.symbolId===10)continue;
      this.reels[c].highlight.roundRect(7,row*260+6,286,248,16).fill({color:0xffa6cf,alpha:.22}).stroke({color:0xffc4de,width:6});
    }
  }
  spin(result,current) {
    if(this.jobs.length)throw Error('릴이 회전 중입니다');
    let bonusSeen=0,anticipationStart=-1;if(!this.bonusMode)for(let col=0;col<result.length-1;col++){bonusSeen+=result[col].filter(id=>id===11).length;if(bonusSeen>=2){anticipationStart=col;break}}
    this.clearHighlights();this.stoppedBonus=0;this.anticipation=false;this.anticipationCols=new Set();this.host.setAttribute('aria-label','릴 회전 중');
    return Promise.all(this.reels.map((reel,col)=>new Promise(resolve=>{
      const steps=9+col*2;
      const spinningIds=ids=>this.pinLayer.children.length?ids.map(id=>id>=12?this.randomSymbol():id):ids;
      const ids=[...spinningIds(result[col]),...Array.from({length:steps-3},this.randomSymbol),...spinningIds(current[col])];
      this.setStrip(col,ids);
      reel.strip.y=-steps*260;
      this.jobs.push({col,elapsed:0,duration:anticipationStart>=0&&col>anticipationStart?1050+anticipationStart*190+1800+(col-anticipationStart)*220:1050+col*190,distance:steps*260,result:result[col],resolve});
    }))).finally(()=>{this.anticipation=false;this.anticipationCols?.clear();this.setBonusMode(this.bonusMode);this.host.closest('.machine')?.classList.remove('bonus-anticipation')});
  }
  tick(delta) {
    this.time+=delta;
    for(const job of [...this.jobs]) {
      job.elapsed+=delta;const p=Math.min(job.elapsed/job.duration,1);
      const ease=1-Math.pow(1-p,3);
      this.reels[job.col].strip.y=-job.distance*(1-ease);
      if(p===1){this.setStrip(job.col,job.result);this.jobs.splice(this.jobs.indexOf(job),1);
        const landedBonus=job.result.filter(id=>id===11).length;this.stoppedBonus+=landedBonus;if(landedBonus)this.onBonusLand?.(landedBonus);
        if(!this.bonusMode&&!this.anticipation&&this.stoppedBonus>=2&&this.jobs.length){
          this.anticipation=true;this.anticipationCols=new Set([this.jobs[0].col]);this.setBonusMode(false);this.host.closest('.machine')?.classList.add('bonus-anticipation');
        }
        if(this.anticipationCols?.delete(job.col)){this.setBonusMode(this.bonusMode);}
        job.resolve()}
    }
    const activeCol=this.anticipationCols?.values().next().value;
    this.reels.forEach((reel,col)=>{reel.anticipationGlow.visible=col===activeCol;reel.anticipationGlow.alpha=.75+Math.sin(this.time/170)*.2});
    this.borderPetals.forEach((petal,i)=>{petal.visible=activeCol!==undefined;if(!petal.visible)return;const age=((this.time+i*85)%1900)/1900;petal.position.set(activeCol*300+(i%2?287:13)+Math.sin(age*9+i)*11,780-age*780);petal.alpha=Math.sin(age*Math.PI)*.95;petal.rotation=age*5+i});
    const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
    for(const reel of this.reels)for(const cell of reel.cells||[]){
      if(cell.sparkles)cell.sparkles.forEach((sparkle,i)=>{
        const intensity=reducedMotion?0:Math.pow(Math.max(0,Math.sin(this.time/330+i*1.9)),5);
        sparkle.alpha=intensity*.9;sparkle.scale.set(.5+intensity*.6);
      });
    }
    const pulse=reducedMotion?1:.75+Math.sin(this.time/180)*.25;
    if(this.winners.size){
      this.winElapsed+=delta;
      const tilt=reducedMotion?0:-Math.PI/90*(1-Math.cos(this.winElapsed/1800*Math.PI*2))/2;
      for(const key of this.winners){const[c,row]=key.split('-').map(Number);const cell=this.reels[c].cells[row];if(cell?.winShine){cell.winShine.x=-50+400*Math.min(this.winElapsed/950,1);cell.winShine.visible=!reducedMotion&&this.winElapsed<950}if(cell?.musicLayer){cell.musicLayer.visible=!reducedMotion;cell.musicNotes.forEach((note,i)=>{const age=(this.winElapsed+i*210)%1700/1700;const side=i%2?-1:1;note.position.set(150+side*(72+age*52)+Math.sin(age*6+i)*9,190-age*145);note.alpha=Math.sin(Math.PI*age)*.9;note.rotation=side*(.12+age*.3);note.scale.set(.65+age*.35)})}const head=cell?.headLayer;if(head)head.rotation=tilt;if(cell?.meowMouth){const phase=this.winElapsed%1900;const open=reducedMotion?0:phase<520?Math.pow(Math.sin(Math.PI*phase/520),.8):0;cell.meowMouth.visible=open>.03;cell.meowMouth.scale.y=cell.mouthScale*open;}const charms=this.reels[c].cells[row]?.charms;if(charms)charms.forEach((charm,i)=>charm.rotation=reducedMotion?0:Math.sin(this.winElapsed/(i?360:310))*(i?.11:.15))}
      this.reels.forEach(r=>r.highlight.alpha=pulse);
    }
  }
  destroy(){this.resizeObserver?.disconnect();this.app?.destroy(true,{children:true,texture:false,textureSource:false})}
}
