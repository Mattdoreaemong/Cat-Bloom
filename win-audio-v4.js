// Unlock with the spin gesture; audio failures never interrupt a game.
class WinAudio {
  constructor(url, musicUrl, rollUrl, fiveCatUrl) {
    this.url=url;this.context=null;this.buffer=null;this.generation=0;this.muted=false;this.spinning=false;this.rollGeneration=0;
    this.rollData=fetch(rollUrl).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
    this.fiveCatData=fetch(fiveCatUrl).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
    this.musicData=fetch(musicUrl).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
    this.data=fetch(url).then(response=>{if(!response.ok)throw Error('Sound unavailable');return response.arrayBuffer()}).catch(()=>null);
  }
  arm() {
    this.generation++;
    const AudioContext=window.AudioContext||window.webkitAudioContext;
    if(!AudioContext)return;
    try{
      this.context??=new AudioContext();
      // resume must happen synchronously in the user's click/keyboard handler.
      const resumed=this.context.resume().catch(()=>{});this.resumeReady=resumed;
      this.rollReady??=this.rollData.then(data=>data?this.context.decodeAudioData(data):null).catch(()=>null);
      this.fiveCatReady??=this.fiveCatData.then(data=>data?this.context.decodeAudioData(data):null).catch(()=>null);
      this.ready??=this.data.then(data=>data?this.context.decodeAudioData(data):null).then(buffer=>{this.buffer=buffer}).catch(()=>{});
      this.musicReady??=this.musicData.then(data=>data?this.context.decodeAudioData(data):null).catch(()=>null);
      void Promise.all([resumed,this.musicReady]).then(([,buffer])=>{
        if(!buffer||this.context.state!=='running'||this.musicSource)return;
        const source=this.context.createBufferSource();this.musicGain=this.context.createGain();
        source.buffer=buffer;source.loop=true;this.musicGain.gain.value=this.muted?0:.18;
        source.connect(this.musicGain);this.musicGain.connect(this.context.destination);source.start();this.musicSource=source;
      }).catch(()=>{});
    }catch{/* Unsupported or denied audio must not block spinning. */}
  }
  startSpin(){
    this.spinning=true;const generation=++this.rollGeneration;
    if(this.muted||!this.context||!this.rollReady)return;
    void Promise.all([this.resumeReady,this.rollReady]).then(([,buffer])=>{
      if(!buffer||this.muted||!this.spinning||generation!==this.rollGeneration||this.context.state!=='running')return;
      this.haltRoll();const source=this.context.createBufferSource(),gain=this.context.createGain();
      source.buffer=buffer;source.loop=true;gain.gain.setValueAtTime(0,this.context.currentTime);gain.gain.linearRampToValueAtTime(.28,this.context.currentTime+.025);
      source.connect(gain);gain.connect(this.context.destination);
      source.onended=()=>{source.disconnect();gain.disconnect()};source.start();this.rollSource=source;this.rollGain=gain;
    }).catch(()=>{});
  }
  haltRoll(){
    if(!this.rollSource)return;
    const source=this.rollSource,gain=this.rollGain.gain,t=this.context.currentTime;
    gain.cancelScheduledValues(t);gain.setValueAtTime(gain.value,t);gain.linearRampToValueAtTime(0,t+.035);source.stop(t+.04);this.rollSource=null;this.rollGain=null;
  }
  stopSpin(){this.spinning=false;this.rollGeneration++;this.haltRoll()}
  setMuted(muted){
    this.muted=muted;
    if(this.musicGain){const gain=this.musicGain.gain,t=this.context.currentTime;gain.cancelScheduledValues(t);gain.setValueAtTime(muted?0:.18,t)}
    if(muted){this.source?.stop();this.source=null;this.rollGeneration++;this.haltRoll()}else{this.arm();if(this.spinning)this.startSpin()}
  }
  playBonusDing(count=1){
    if(this.muted||!this.context||this.context.state!=='running')return;
    try{for(let i=0;i<count;i++){
      const t=this.context.currentTime+i*.18;
      // Keep each bonus landing audible over the reel roll and music.
      for(const [node,level] of [[this.rollGain,.28],[this.musicGain,.18]]){
        if(!node)continue;const g=node.gain;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(.035,t+.015);g.setValueAtTime(.035,t+.22);g.linearRampToValueAtTime(this.muted?0:level,t+.5);
      }
      [[1318.5,.32],[2637,.085],[3955.5,.032]].forEach(([frequency,volume])=>{
        const oscillator=this.context.createOscillator(),gain=this.context.createGain();oscillator.type='sine';oscillator.frequency.value=frequency;
        gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(volume,t+.006);gain.gain.exponentialRampToValueAtTime(.0001,t+.65);
        oscillator.connect(gain);gain.connect(this.context.destination);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()};oscillator.start(t);oscillator.stop(t+.68);
      });
    }}catch{/* Sound must not interrupt a reel stop. */}
  }
  playWin() {
    if(this.muted||!this.context||!this.ready)return;
    const generation=this.generation;
    void this.ready.then(()=>{
      if(this.muted||!this.buffer||this.context.state!=='running'||generation!==this.generation)return;
      this.playBuffer(this.buffer);
    }).catch(()=>{});
  }
  playFiveCat() {
    if(this.muted||!this.context||!this.fiveCatReady)return;
    this.source?.stop();this.source=null;
    const generation=this.generation;
    void this.fiveCatReady.then(buffer=>{
      if(this.muted||!buffer||this.context.state!=='running'||generation!==this.generation)return;
      this.playBuffer(buffer);
    }).catch(()=>{});
  }
  playBuffer(buffer) {
      this.source?.stop();
      const source=this.context.createBufferSource(),volume=this.context.createGain();
      source.buffer=buffer;volume.gain.value=.65;
      source.connect(volume);volume.connect(this.context.destination);
      source.onended=()=>{source.disconnect();volume.disconnect();if(this.source===source)this.source=null};
      this.source=source;source.start();
      if(this.musicGain){const gain=this.musicGain.gain,t=this.context.currentTime;gain.cancelScheduledValues(t);gain.setValueAtTime(gain.value,t);gain.linearRampToValueAtTime(.07,t+.06);gain.linearRampToValueAtTime(.18,t+buffer.duration+.25)}
  }
}
