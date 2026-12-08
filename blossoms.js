// Decorative background particles. Independent from reel timing and game state.
(async function createBlossoms(){
 const host=document.querySelector('.machine'),motion=matchMedia('(prefers-reduced-motion: reduce)');
 if(motion.matches)return;
 const app=new PIXI.Application();
 try{
  await app.init({width:host.clientWidth,height:host.clientHeight,backgroundAlpha:0,antialias:true,autoDensity:true,resolution:Math.min(devicePixelRatio||1,2),preference:'webgl'});
  app.canvas.className='blossom-canvas';app.canvas.setAttribute('aria-hidden','true');host.append(app.canvas);
  const texture=await PIXI.Assets.load('assets/cherry-petal.png');
  const layer=new PIXI.Container();app.stage.addChild(layer);
  // Only scenery: protect the jackpots, character, reels and frame.
  const mask=new PIXI.Graphics().rect(0,0,780,120).rect(1510,0,782,120).rect(0,0,150,1470).rect(2142,0,150,1470).rect(0,1390,2292,80).fill(0xffffff);
  layer.addChild(mask);const petals=new PIXI.Container();layer.addChild(petals);petals.mask=mask;
  const particles=Array.from({length:120},()=>{
   const sprite=new PIXI.Sprite(texture);sprite.anchor.set(.5);const size=34+Math.random()*36;sprite.width=size;sprite.height=size;
   sprite.position.set(Math.random()*2292,Math.random()*1470);sprite.rotation=Math.random()*Math.PI*2;sprite.alpha=.65+Math.random()*.3;petals.addChild(sprite);
   return{sprite,size,speed:35+Math.random()*45,drift:15+Math.random()*30,phase:Math.random()*Math.PI*2,turn:(Math.random()-.5)*1.3};
  });
  const resize=()=>{app.renderer.resize(host.clientWidth,host.clientHeight);layer.scale.set(host.clientWidth/2292,host.clientHeight/1470)};
  const observer=new ResizeObserver(resize);observer.observe(host);resize();let time=0;
  app.ticker.add(ticker=>{const dt=Math.min(ticker.deltaMS,50)/1000;time+=dt;for(const p of particles){p.sprite.x+=(p.drift+Math.sin(time*.8+p.phase)*24)*dt;p.sprite.y+=p.speed*dt;p.sprite.rotation+=p.turn*dt;p.sprite.scale.x=Math.cos(time*.9+p.phase)*p.size/texture.width;if(p.sprite.y>1510){p.sprite.y=-40;p.sprite.x=Math.random()*2292}if(p.sprite.x>2332)p.sprite.x=-40}});
  let cleaned=false;const cleanup=()=>{if(cleaned)return;cleaned=true;observer.disconnect();app.destroy(true,{children:true,texture:false,textureSource:false})};
  motion.addEventListener('change',event=>{if(event.matches)cleanup()},{once:true});window.addEventListener('pagehide',cleanup,{once:true});
 }catch(error){app.destroy(true,{children:true});console.warn('Blossom background unavailable',error)}
})();
