(()=>{
  const button=document.getElementById('fullscreen');
  function fit(){document.documentElement.style.setProperty('--game-scale',Math.min(innerWidth/1920,innerHeight/1080));}
  async function toggle(){
    try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else button.textContent='브라우저 메뉴에서 전체화면';}catch{button.textContent='브라우저 메뉴에서 전체화면';}
  }
  button.addEventListener('click',toggle);
  document.addEventListener('fullscreenchange',()=>{button.textContent=document.fullscreenElement?'전체화면 종료':'전체화면';button.setAttribute('aria-label',button.textContent);fit();});
  document.addEventListener('keydown',e=>{if(e.code==='KeyF'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){e.preventDefault();toggle();}});
  window.addEventListener('resize',fit);fit();
})();
