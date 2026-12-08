(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const scene = document.querySelector('.scene');
  const host = scene.parentElement;
  let app, observer;
  async function initialize() {
    app = new PIXI.Application();
    await app.init({width:host.clientWidth,height:host.clientHeight,backgroundAlpha:0,antialias:true,resolution:1,preference:'webgl'});
    const texture = await PIXI.Assets.load(scene.getAttribute('src'));
    const mesh = new PIXI.MeshPlane({texture,verticesX:161,verticesY:105});
    const {buffer} = mesh.geometry.getAttribute('aPosition');
    const original = new Float32Array(buffer.data), w=texture.width, h=texture.height;
    const points=[];
    const weight=(x,y,cx,cy,rx,ry)=>{
      const d=Math.hypot((x-cx)/rx,(y-cy)/ry);
      return d>=1?0:Math.pow(1-d*d,2);
    };
    const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)};
    for(let i=0;i<original.length;i+=2){
      const x=original[i]/w,y=original[i+1]/h;
      const left=weight(x,y,.451,.081,.028,.037);
      const right=weight(x,y,.536,.089,.026,.036);
      const eyes=Math.max(weight(x,y,.466,.151,.018,.026),weight(x,y,.511,.153,.018,.026));
      // Feather the head movement into the stationary neck and surrounding art.
      const head=smooth(.42,.445,x)*(1-smooth(.535,.56,x))*smooth(.035,.06,y)*(1-smooth(.19,.225,y));
      if(left+right+eyes+head>0)points.push({i,left,right,eyes,head});
    }
    app.stage.addChild(mesh);
    app.canvas.className='mascot-motion-canvas';
    app.canvas.setAttribute('aria-hidden','true');
    scene.after(app.canvas);
    const resize=()=>{
      app.renderer.resize(host.clientWidth,host.clientHeight);
      mesh.scale.set(host.clientWidth/w,host.clientHeight/h);
    };
    observer=new ResizeObserver(resize);observer.observe(host);resize();
    let time=0;
    const twitch=(phase,start)=>phase>start&&phase<start+.6?Math.sin((phase-start)/.6*Math.PI)*Math.sin((phase-start)/.6*Math.PI*3):0;
    app.ticker.add(ticker=>{
      if(document.hidden)return;
      time+=Math.min(ticker.deltaMS,50)/1000;
      const phase=time%6.8;
      const left=twitch(phase,1.0),right=left;
      const gaze=Math.sin(time*.85)*Math.sin(time*.31)*w*.0016;
      const angle=Math.sin(time*Math.PI*2/5.6)*.022;
      const cos=Math.cos(angle),sin=Math.sin(angle);
      for(const p of points){
        const dx=original[p.i]-w*.49,dy=original[p.i+1]-h*.215;
        buffer.data[p.i]=original[p.i]+p.head*(dx*(cos-1)-dy*sin)+p.eyes*gaze+p.left*left*w*.0008-p.right*right*w*.0008;
        buffer.data[p.i+1]=original[p.i+1]+p.head*(dx*sin+dy*(cos-1))-(p.left*left+p.right*right)*h*.006;
      }
      buffer.update();
    });
  }
  initialize().catch(error=>{observer?.disconnect();app?.destroy(true,{children:true,texture:false,textureSource:false});console.warn('Mascot motion unavailable',error)});
  window.addEventListener('pagehide',()=>{observer?.disconnect();app?.destroy(true,{children:true,texture:false,textureSource:false})},{once:true});
})();
