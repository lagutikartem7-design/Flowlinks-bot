/* Small optional audio controller; Ogg support and autoplay vary by browser. */
(function(){
 'use strict';
 class GameAudio {
  constructor(){this.enabled=true;try{this.enabled=localStorage.getItem('shapel-audio-enabled')!=='0'}catch(_){}this.sound=null}
  play(){if(!this.enabled)return;try{if(!this.sound){this.sound=new Audio((window.SHAPEL_SOUND||{})['ui-select']||'assets/audio/ui-select.ogg');this.sound.volume=.25}this.sound.currentTime=0;const p=this.sound.play();if(p&&p.catch)p.catch(()=>{})}catch(_){}}
  toggle(){this.enabled=!this.enabled;try{localStorage.setItem('shapel-audio-enabled',this.enabled?'1':'0')}catch(_){}if(this.enabled)this.play();return this.enabled}
 }
 window.GameAudio=GameAudio;
})();
