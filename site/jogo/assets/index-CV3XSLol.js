(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var e=1/30,t=.35,n=1.75,r=1.15,i=1.62,a=1.05,o=.55,s=.55,c=7.2,l=4.6,u=2.4,d=.9,f=.62,p=2.6,m={hit:10,kill:60,headKill:100,meleeKill:130,startPoints:500,revive:150,bossKill:2500,nuke:400,cash:500},h=[{id:`vega`,name:`Vega`,role:`Engenheira`,color:0xc8742a,accent:2767428},{id:`kade`,name:`Kade`,role:`Soldado`,color:5069366,accent:2040856},{id:`marlow`,name:`Marlow`,role:`Médica`,color:8006700,accent:0xd9d4c7},{id:`ossian`,name:`Ossian`,role:`Saqueador`,color:3820138,accent:1317154}],g=h.map(e=>e.id),_=class{s;constructor(e){this.s=e>>>0||0x9e3779b9}next(){let e=this.s=this.s+0x6d2b79f5>>>0;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}range(e,t){return e+(t-e)*this.next()}int(e,t){return e+Math.floor(this.next()*(t-e+1))}chance(e){return this.next()<e}pick(e){return e[Math.floor(this.next()*e.length)]}shuffle(e){for(let t=e.length-1;t>0;t--){let n=Math.floor(this.next()*(t+1));[e[t],e[n]]=[e[n],e[t]]}return e}weighted(e,t){let n=0;for(let r of e)n+=Math.max(0,t(r));let r=this.next()*n;for(let n of e)if(r-=Math.max(0,t(n)),r<=0)return n;return e[e.length-1]}};function v(e){let t=String(e),n=0x811c9dc5;for(let e=0;e<t.length;e++)n^=t.charCodeAt(e),n=Math.imul(n,16777619);return n>>>0}function y(){let e=``;for(let t=0;t<8;t++)e+=`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`[Math.floor(Math.random()*32)];return e}var b={warden:{body:180,crack:2600,len:.18,noise:.7,gain:.7},revenant:{body:110,crack:1800,len:.4,noise:1,gain:1},wasp:{body:220,crack:3200,len:.12,noise:.6,gain:.55},stinger:{body:200,crack:2800,len:.14,noise:.65,gain:.6},deacon:{body:120,crack:2200,len:.35,noise:.9,gain:.9},ranger:{body:140,crack:2400,len:.22,noise:.8,gain:.75},kestrel:{body:130,crack:2300,len:.2,noise:.8,gain:.7},breacher:{body:80,crack:1200,len:.5,noise:1.2,gain:1},hellhound:{body:90,crack:1400,len:.35,noise:1.1,gain:.95},longshot:{body:70,crack:1600,len:.8,noise:1.2,gain:1.1},grinder:{body:120,crack:2e3,len:.25,noise:.9,gain:.8},thumper:{body:60,crack:400,len:.3,noise:.5,gain:.8}},x=new class{ctx=null;master;sfx;music;reverb;reverbSend;noise;ambientStarted=!1;heart={t:0};voices=0;volume=.8;musicVolume=.6;init(){if(this.ctx){this.ctx.state===`suspended`&&this.ctx.resume();return}let e=new(window.AudioContext||window.webkitAudioContext);this.ctx=e,this.master=e.createGain(),this.master.gain.value=this.volume;let t=e.createDynamicsCompressor();t.threshold.value=-14,t.ratio.value=4,this.master.connect(t).connect(e.destination),this.sfx=e.createGain(),this.sfx.connect(this.master),this.music=e.createGain(),this.music.gain.value=this.musicVolume,this.music.connect(this.master),this.reverb=e.createConvolver(),this.reverb.buffer=this.makeImpulse(2.6,2.2),this.reverbSend=e.createGain(),this.reverbSend.gain.value=.35,this.reverbSend.connect(this.reverb).connect(this.master);let n=e.sampleRate*2;this.noise=e.createBuffer(1,n,e.sampleRate);let r=this.noise.getChannelData(0);for(let e=0;e<n;e++)r[e]=Math.random()*2-1}setVolume(e,t){this.volume=e,this.musicVolume=t,this.ctx&&(this.master.gain.value=e,this.music.gain.value=t)}makeImpulse(e,t){let n=this.ctx,r=Math.floor(n.sampleRate*e),i=n.createBuffer(2,r,n.sampleRate);for(let e=0;e<2;e++){let a=i.getChannelData(e);for(let e=0;e<r;e++){let i=e/r,o=e<n.sampleRate*.08&&Math.random()<.004?.8:0;a[e]=((Math.random()*2-1)*(1-i)**t+o)*.6}}return i}setListener(e,t,n,r){if(!this.ctx)return;let i=this.ctx.listener,a=this.ctx.currentTime;i.positionX?(i.positionX.setValueAtTime(e.x,a),i.positionY.setValueAtTime(e.y,a),i.positionZ.setValueAtTime(e.z,a),i.forwardX.setValueAtTime(t,a),i.forwardY.setValueAtTime(n,a),i.forwardZ.setValueAtTime(r,a),i.upX.setValueAtTime(0,a),i.upY.setValueAtTime(1,a),i.upZ.setValueAtTime(0,a)):(i.setPosition(e.x,e.y,e.z),i.setOrientation(t,n,r,0,1,0))}out(e,t=1,n=.4,r){let i=this.ctx,a=i.createGain();a.gain.value=t;let o=a;if(e){let t=i.createPanner();t.panningModel=`HRTF`,t.distanceModel=`inverse`,t.refDistance=2.5,t.maxDistance=60,t.rolloffFactor=1.3,t.positionX.value=e.x,t.positionY.value=e.y,t.positionZ.value=e.z,a.connect(t),o=t}if(o.connect(r??this.sfx),n>0){let e=i.createGain();e.gain.value=n,o.connect(e).connect(this.reverbSend)}return a}noiseSrc(e){let t=this.ctx.createBufferSource();return t.buffer=this.noise,t.loop=!0,t.loopStart=Math.random(),t.start(this.ctx.currentTime,Math.random()*1.5,e+.1),t}env(e,t,n,r,i=this.ctx.currentTime){e.gain.setValueAtTime(1e-4,i),e.gain.exponentialRampToValueAtTime(n,i+t),e.gain.exponentialRampToValueAtTime(1e-4,i+t+r)}tone(e,t,n,r,i,a,o=this.ctx.currentTime,s=.005){let c=this.ctx,l=c.createOscillator();l.type=e,l.frequency.setValueAtTime(t,o),l.frequency.exponentialRampToValueAtTime(Math.max(1,n),o+r);let u=c.createGain();this.env(u,s,i,r,o),l.connect(u).connect(a),l.start(o),l.stop(o+r+s+.05)}noiseBurst(e,t,n,r,i,a,o=this.ctx.currentTime,s=.002){let c=this.ctx,l=this.noiseSrc(r+s),u=c.createBiquadFilter();u.type=e,u.frequency.value=t,u.Q.value=n;let d=c.createGain();this.env(d,s,i,r,o),l.connect(u).connect(d).connect(a)}shot(e,t,n){if(!this.ctx)return;if(e===`plasma`)return this.plasma(n,t);if(e===`arc`)return this.zap(n,1);let r=b[e]??b.ranger,i=this.out(n,n?.9:.55,.55),a=this.ctx.currentTime,o=1+(Math.random()-.5)*.08+t*.05;this.noiseBurst(`bandpass`,r.crack*o,.8,r.len*.35,r.gain*.9*r.noise,i,a),this.noiseBurst(`lowpass`,900,.7,r.len,r.gain*.8,i,a),this.tone(`sine`,r.body*1.8*o,r.body*.4,r.len*.8,r.gain*.9,i,a),t>0&&this.tone(`sawtooth`,1200*o,300,.15,.08*t,i,a),e===`breacher`&&this.mech(.35,n),e===`longshot`&&this.mech(.6,n)}mech(e,t){if(!this.ctx)return;let n=this.out(t,.5,.1),r=this.ctx.currentTime+e;this.noiseBurst(`highpass`,2500,2,.05,.4,n,r),this.noiseBurst(`bandpass`,1200,3,.07,.35,n,r+.12)}plasma(e,t){if(!this.ctx)return;let n=this.out(e,e?.7:.45,.5);this.tone(`sawtooth`,1400+t*200,180,.25,.35,n),this.tone(`sine`,600,80,.3,.6,n),this.noiseBurst(`bandpass`,4e3,1,.12,.2,n)}zap(e,t){if(!this.ctx)return;let n=this.out(e,.6*t,.4),r=this.ctx.currentTime;for(let e=0;e<5;e++)this.noiseBurst(`bandpass`,1500+Math.random()*4e3,4,.04,.5,n,r+e*.03+Math.random()*.02);this.tone(`square`,90,60,.3,.25,n,r)}empty(){this.ctx&&this.noiseBurst(`highpass`,3e3,3,.03,.3,this.out(null,.6,0))}reloadSound(e,t){if(!this.ctx)return;let n=this.out(null,.5,.15),r=this.ctx.currentTime;if(t){let t=Math.max(1,Math.round((e-.35)/.45));for(let i=0;i<t;i++)this.noiseBurst(`bandpass`,1800,4,.05,.5,n,r+.35+i*(e-.35)/t);this.mech(e-.05,null)}else this.noiseBurst(`bandpass`,1400,3,.05,.45,n,r+e*.2),this.tone(`triangle`,300,200,.05,.2,n,r+e*.22),this.noiseBurst(`bandpass`,2e3,3,.05,.55,n,r+e*.62),this.noiseBurst(`highpass`,2800,2,.06,.6,n,r+e*.86),this.noiseBurst(`bandpass`,1100,3,.06,.4,n,r+e*.92)}switchWeapon(){if(!this.ctx)return;let e=this.out(null,.4,.1);this.noiseBurst(`bandpass`,1600,3,.06,.4,e),this.noiseBurst(`bandpass`,900,3,.08,.3,e,this.ctx.currentTime+.15)}melee(e){if(!this.ctx)return;let t=this.out(null,.6,.2);this.noiseBurst(`bandpass`,2500,1,.12,.35,t),e&&(this.noiseBurst(`lowpass`,500,1,.12,.8,t,this.ctx.currentTime+.08),this.tone(`sine`,120,50,.12,.5,t,this.ctx.currentTime+.08))}footstep(e,t){if(!this.ctx)return;let n=this.out(null,e?.22:.14,.15),r=t===`dirt`?500:t===`metal`?1800:900;this.noiseBurst(`bandpass`,r*(.9+Math.random()*.2),1.2,.06,.6,n),this.tone(`sine`,90,50,.05,.4,n),t===`metal`&&this.tone(`triangle`,420+Math.random()*40,400,.12,.12,n)}land(e){if(!this.ctx)return;let t=this.out(null,Math.min(.5,e*.05),.2);this.noiseBurst(`lowpass`,600,1,.1,.8,t),this.tone(`sine`,80,40,.1,.6,t)}hitmarker(e,t){if(!this.ctx)return;let n=this.out(null,.35,0);this.tone(`square`,e?2400:1800,e?2200:1700,.04,.25,n),t&&this.tone(`sine`,900,500,.12,.3,n,this.ctx.currentTime+.02)}flesh(e,t){if(!this.ctx||this.voices>12)return;this.voices++,setTimeout(()=>this.voices--,150);let n=this.out(e,t?.7:.45,.2);this.noiseBurst(`lowpass`,t?700:1100,1,t?.18:.08,.8,n),t&&this.tone(`sine`,140,60,.15,.5,n)}hurt(){if(!this.ctx)return;let e=this.out(null,.5,.1);this.noiseBurst(`lowpass`,400,1,.15,.9,e),this.tone(`sawtooth`,220,140,.18,.18,e)}heartbeat(e,t){if(!this.ctx||t<=0||(this.heart.t-=e,this.heart.t>0))return;this.heart.t=.9-t*.35;let n=this.out(null,.5*t,0);this.tone(`sine`,70,40,.12,.9,n),this.tone(`sine`,65,38,.12,.6,n,this.ctx.currentTime+.18)}growl(e,t){if(!this.ctx||this.voices>10)return;this.voices++;let n=.6+Math.random()*.8;setTimeout(()=>this.voices--,n*1e3);let r=this.ctx,i=r.currentTime,a=e===1||e===5,o=a?45+Math.random()*15:e===2||e===3?140+Math.random()*60:85+Math.random()*40,s=this.out(t,a?1:.55,.45),c=r.createOscillator();c.type=`sawtooth`,c.frequency.setValueAtTime(o,i),c.frequency.linearRampToValueAtTime(o*(.7+Math.random()*.6),i+n);let l=r.createOscillator();l.frequency.value=8+Math.random()*18;let u=r.createGain();u.gain.value=o*.15,l.connect(u).connect(c.frequency);let d=r.createBiquadFilter();d.type=`bandpass`,d.frequency.value=a?300:600+Math.random()*300,d.Q.value=3;let f=r.createBiquadFilter();f.type=`bandpass`,f.frequency.value=a?800:1300+Math.random()*600,f.Q.value=4;let p=r.createGain();p.gain.setValueAtTime(1e-4,i),p.gain.exponentialRampToValueAtTime(.7,i+.08),p.gain.exponentialRampToValueAtTime(1e-4,i+n),c.connect(d),c.connect(f),d.connect(p),f.connect(p),p.connect(s);let m=this.noiseSrc(n),h=r.createBiquadFilter();h.type=`bandpass`,h.frequency.value=900,h.Q.value=1;let g=r.createGain();g.gain.value=.15,m.connect(h).connect(g).connect(p),c.start(i),l.start(i),c.stop(i+n+.05),l.stop(i+n+.05)}screech(e){if(!this.ctx)return;let t=this.out(e,.6,.4);this.tone(`sawtooth`,900,1600,.25,.3,t),this.noiseBurst(`bandpass`,2500,2,.3,.3,t)}roar(e,t){if(!this.ctx)return;let n=this.out(e,t?1.6:1.1,.7),r=this.ctx.currentTime;this.tone(`sawtooth`,t?70:110,t?35:60,t?2.2:1.3,.6,n,r,.15),this.tone(`square`,t?52:80,t?30:50,t?2:1.2,.35,n,r,.2),this.noiseBurst(`lowpass`,t?500:900,1,t?2:1.2,.6,n,r,.2)}explosion(e,t){if(!this.ctx)return;let n=this.out(e,1.4*Math.min(1.5,t/3),.8),r=this.ctx.currentTime;this.noiseBurst(`lowpass`,1800,.7,.25,1,n,r),this.noiseBurst(`lowpass`,300,.7,1.6,1,n,r),this.tone(`sine`,90,25,1,1,n,r)}slam(e){if(!this.ctx)return;let t=this.out(e,1.3,.6);this.tone(`sine`,60,25,.6,1,t),this.noiseBurst(`lowpass`,400,1,.5,.9,t)}buy(){if(!this.ctx)return;let e=this.out(null,.4,.2),t=this.ctx.currentTime;this.tone(`triangle`,1318,1318,.12,.5,e,t),this.tone(`triangle`,1760,1760,.2,.5,e,t+.08),this.noiseBurst(`highpass`,5e3,1,.1,.2,e,t)}deny(){if(!this.ctx)return;let e=this.out(null,.35,0);this.tone(`square`,180,160,.15,.3,e),this.tone(`square`,140,120,.2,.3,e,this.ctx.currentTime+.12)}door(e){if(!this.ctx)return;let t=this.out(e,1,.6),n=this.ctx.currentTime;this.noiseBurst(`lowpass`,250,1,1.5,.8,t,n,.1);for(let e=0;e<8;e++)this.noiseBurst(`bandpass`,1200+Math.random()*800,6,.05,.35,t,n+e*.13);this.tone(`sawtooth`,55,45,1.2,.2,t,n)}melody(e,t,n,r,i=.14){if(!this.ctx)return;let a=this.out(r,n,.6,r?void 0:this.music),o=this.ctx.currentTime;e.forEach(([e,n],r)=>{if(e<=0)return;let s=440*2**((e-69)/12);this.tone(t,s,s*.999,i*n,.35,a,o+r*i,.01)})}boxJingle(e){let t=[[76,1],[79,1],[83,1],[84,1],[83,1],[79,1],[76,1],[72,1],[74,1],[77,1],[81,1],[83,1],[81,1],[77,1],[74,1],[71,2],[76,1],[79,1],[83,1],[88,3]];this.melody(t,`triangle`,.5,e,.2),this.melody(t.map(([e,t])=>[e-12,t]),`sine`,.25,e,.2)}papSound(e){if(!this.ctx)return;let t=this.out(e,1,.7),n=this.ctx.currentTime;for(let e=0;e<6;e++)this.noiseBurst(`lowpass`,300,1,.3,.8,t,n+e*.6),this.tone(`square`,70,50,.3,.3,t,n+e*.6);this.zap(e,1),this.melody([[60,1],[63,1],[67,1],[72,3]],`sawtooth`,.35,e,.25)}perkJingle(e){let t={vitality:[[57,1],[60,1],[64,1],[69,2],[64,1],[69,3]],swift:[[72,1],[74,1],[76,1],[79,1],[81,1],[84,3]],quick:[[67,1],[67,1],[71,1],[74,2],[71,1],[79,3]],steady:[[60,2],[67,2],[65,1],[64,1],[60,3]],regen:[[69,1],[72,1],[76,2],[74,1],[72,1],[69,3]],overkill:[[48,1],[51,1],[55,1],[58,2],[55,1],[60,3]]};this.melody(t[e]??t.vitality,`square`,.25,null,.13),this.melody((t[e]??t.vitality).map(([e,t])=>[e-12,t]),`triangle`,.3,null,.13)}powerup(e){let t={ammo:[[60,1],[64,1],[67,1],[72,2]],double:[[67,1],[72,1],[67,1],[72,2]],insta:[[50,1],[62,1],[50,1],[62,2]],nuke:[[40,2],[35,4]],cash:[[76,1],[79,1],[84,2]]};this.melody(t[e]??t.ammo,`sawtooth`,.35,null,.11),e===`nuke`&&this.ctx&&this.explosion({x:0,y:0,z:0},6)}roundStart(e){if(!this.ctx)return;let t=this.out(null,.7,.8,this.music),n=this.ctx.currentTime,r=e?33:38;for(let[e,i]of[[r,0],[r+7,.05],[r+12,.1],[r+15,.15]]){let r=440*2**((e-69)/12);this.tone(`sawtooth`,r,r,2.8,.25,t,n+i,.4)}for(let r=0;r<(e?6:3);r++)this.tone(`sine`,70,40,.5,.9,t,n+r*.45);this.noiseBurst(`lowpass`,200,1,2.5,.4,t,n,.5)}roundEnd(){this.ctx&&this.melody([[62,2],[65,2],[69,2],[74,4],[72,2],[69,6]],`triangle`,.45,null,.22)}downed(){if(!this.ctx)return;let e=this.out(null,.6,.6,this.music);this.tone(`sawtooth`,220,55,2.5,.35,e),this.noiseBurst(`lowpass`,300,1,2,.4,e)}revived(){this.melody([[64,1],[67,1],[71,1],[76,3]],`triangle`,.4,null,.12)}pick(){this.melody([[72,1],[76,1],[79,1],[84,1],[88,3]],`square`,.25,null,.08)}gameOver(){if(!this.ctx)return;let e=this.out(null,.8,.9,this.music),t=this.ctx.currentTime;for(let[n,r]of[[38,0],[41,.6],[45,1.2],[44,2],[38,2.8]]){let i=440*2**((n-69)/12);this.tone(`sawtooth`,i,i*.98,1.6,.3,e,t+r,.2),this.tone(`sine`,i/2,i/2,1.8,.4,e,t+r,.2)}}startAmbient(){if(!this.ctx||this.ambientStarted)return;this.ambientStarted=!0;let e=this.ctx,t=e.createGain();t.gain.value=.12,t.connect(this.music);let n=e.createBufferSource();n.buffer=this.noise,n.loop=!0;let r=e.createBiquadFilter();r.type=`lowpass`,r.frequency.value=180,n.connect(r).connect(t),n.start();for(let n of[41.2,55,61.7]){let r=e.createOscillator();r.type=`sine`,r.frequency.value=n;let i=e.createGain();i.gain.value=.25;let a=e.createOscillator();a.frequency.value=.05+Math.random()*.1;let o=e.createGain();o.gain.value=.2,a.connect(o).connect(i.gain),r.connect(i).connect(t),r.start(),a.start()}let i=()=>{if(!this.ctx)return;let e={x:(Math.random()-.5)*80,y:3,z:(Math.random()-.5)*80},t=this.out(e,.25,.9),n=this.ctx.currentTime,r=200+Math.random()*600;this.tone(`triangle`,r,r*.97,1.2,.3,t,n),this.tone(`triangle`,r*2.76,r*2.7,.8,.15,t,n),this.noiseBurst(`bandpass`,2e3,2,.05,.4,t,n),setTimeout(i,4e3+Math.random()*9e3)};setTimeout(i,3e3)}},S=1e3,C=1001,w=1002,T=1003,E=1004,D=1005,O=1006,k=1007,A=1008,j=1009,M=1010,ee=1011,te=1012,ne=1013,N=1014,P=1015,re=1016,ie=1017,ae=1018,oe=1020,se=35902,ce=35899,le=1021,ue=1022,de=1023,fe=1026,pe=1027,me=1028,he=1029,ge=1030,_e=1031,ve=1033,ye=33776,be=33777,xe=33778,Se=33779,Ce=35840,we=35841,Te=35842,Ee=35843,De=36196,Oe=37492,ke=37496,Ae=37488,je=37489,Me=37490,Ne=37491,Pe=37808,F=37809,Fe=37810,Ie=37811,Le=37812,I=37813,Re=37814,L=37815,ze=37816,Be=37817,Ve=37818,He=37819,Ue=37820,We=37821,Ge=36492,Ke=36494,qe=36495,Je=36283,Ye=36284,Xe=36285,Ze=36286,Qe=2300,$e=2301,et=2302,tt=2303,nt=2400,rt=2401,it=2402,at=3200,ot=`srgb`,st=`srgb-linear`,ct=`linear`,lt=`srgb`,ut=7680,dt=35044,ft=35048,pt=2e3;function mt(e){for(let t=e.length-1;t>=0;--t)if(e[t]>=65535)return!0;return!1}function ht(e){return ArrayBuffer.isView(e)&&!(e instanceof DataView)}function gt(e){return document.createElementNS(`http://www.w3.org/1999/xhtml`,e)}function _t(){let e=gt(`canvas`);return e.style.display=`block`,e}var vt={};function yt(...e){let t=`THREE.`+e.shift();console.log(t,...e)}function bt(e){let t=e[0];if(typeof t==`string`&&t.startsWith(`TSL:`)){let t=e[1];t&&t.isStackTrace?e[0]+=` `+t.getLocation():e[1]=`Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.`}return e}function R(...e){e=bt(e);let t=`THREE.`+e.shift();{let n=e[0];n&&n.isStackTrace?console.warn(n.getError(t)):console.warn(t,...e)}}function z(...e){e=bt(e);let t=`THREE.`+e.shift();{let n=e[0];n&&n.isStackTrace?console.error(n.getError(t)):console.error(t,...e)}}function xt(...e){let t=e.join(` `);t in vt||(vt[t]=!0,R(...e))}function St(e,t,n){return new Promise(function(r,i){function a(){switch(e.clientWaitSync(t,e.SYNC_FLUSH_COMMANDS_BIT,0)){case e.WAIT_FAILED:i();break;case e.TIMEOUT_EXPIRED:setTimeout(a,n);break;default:r()}}setTimeout(a,n)})}var Ct={0:0,2:6,4:4,3:5,1:1,6:2,7:7,5:3},wt=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){let n=this._listeners;return n!==void 0&&n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){let n=this._listeners;if(n===void 0)return;let r=n[e];if(r!==void 0){let e=r.indexOf(t);e!==-1&&r.splice(e,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let n=t[e.type];if(n!==void 0){e.target=this;let t=n.slice(0);for(let n=0,r=t.length;n<r;n++)t[n].call(this,e);e.target=null}}},Tt=`00.01.02.03.04.05.06.07.08.09.0a.0b.0c.0d.0e.0f.10.11.12.13.14.15.16.17.18.19.1a.1b.1c.1d.1e.1f.20.21.22.23.24.25.26.27.28.29.2a.2b.2c.2d.2e.2f.30.31.32.33.34.35.36.37.38.39.3a.3b.3c.3d.3e.3f.40.41.42.43.44.45.46.47.48.49.4a.4b.4c.4d.4e.4f.50.51.52.53.54.55.56.57.58.59.5a.5b.5c.5d.5e.5f.60.61.62.63.64.65.66.67.68.69.6a.6b.6c.6d.6e.6f.70.71.72.73.74.75.76.77.78.79.7a.7b.7c.7d.7e.7f.80.81.82.83.84.85.86.87.88.89.8a.8b.8c.8d.8e.8f.90.91.92.93.94.95.96.97.98.99.9a.9b.9c.9d.9e.9f.a0.a1.a2.a3.a4.a5.a6.a7.a8.a9.aa.ab.ac.ad.ae.af.b0.b1.b2.b3.b4.b5.b6.b7.b8.b9.ba.bb.bc.bd.be.bf.c0.c1.c2.c3.c4.c5.c6.c7.c8.c9.ca.cb.cc.cd.ce.cf.d0.d1.d2.d3.d4.d5.d6.d7.d8.d9.da.db.dc.dd.de.df.e0.e1.e2.e3.e4.e5.e6.e7.e8.e9.ea.eb.ec.ed.ee.ef.f0.f1.f2.f3.f4.f5.f6.f7.f8.f9.fa.fb.fc.fd.fe.ff`.split(`.`),Et=Math.PI/180,Dt=180/Math.PI;function Ot(){let e=Math.random()*0xffffffff|0,t=Math.random()*0xffffffff|0,n=Math.random()*0xffffffff|0,r=Math.random()*0xffffffff|0;return(Tt[e&255]+Tt[e>>8&255]+Tt[e>>16&255]+Tt[e>>24&255]+`-`+Tt[t&255]+Tt[t>>8&255]+`-`+Tt[t>>16&15|64]+Tt[t>>24&255]+`-`+Tt[n&63|128]+Tt[n>>8&255]+`-`+Tt[n>>16&255]+Tt[n>>24&255]+Tt[r&255]+Tt[r>>8&255]+Tt[r>>16&255]+Tt[r>>24&255]).toLowerCase()}function kt(e,t,n){return Math.max(t,Math.min(n,e))}function At(e,t){return(e%t+t)%t}function jt(e,t,n){return(1-n)*e+n*t}function Mt(e){return 2**Math.floor(Math.log(e)/Math.LN2)}function Nt(e){switch(e.constructor){case Uint32Array:return 0xffffffff;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 0x7fffffff;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function Pt(e,t){if(t.constructor===Float32Array)return e;let n=Nt(t);if(n===void 0)throw Error(`THREE.MathUtils: Invalid component type.`);return Math.max(e/n,-1)}function Ft(e,t){if(t.constructor===Float32Array)return e;let n=Nt(t);if(n===void 0)throw Error(`THREE.MathUtils: Invalid component type.`);return Math.round(e*n)}var B=class{static{this.prototype.isVector2=!0}constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw Error(`THREE.Vector2: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw Error(`THREE.Vector2: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6],this.y=r[1]*t+r[4]*n+r[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=kt(this.x,e.x,t.x),this.y=kt(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=kt(this.x,e,t),this.y=kt(this.y,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(kt(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(kt(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),r=Math.sin(t),i=this.x-e.x,a=this.y-e.y;return this.x=i*n-a*r+e.x,this.y=i*r+a*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},It=class{constructor(e=0,t=0,n=0,r=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=r}static slerpFlat(e,t,n,r,i,a,o){let s=n[r+0],c=n[r+1],l=n[r+2],u=n[r+3],d=i[a+0],f=i[a+1],p=i[a+2],m=i[a+3];if(u!==m||s!==d||c!==f||l!==p){let e=s*d+c*f+l*p+u*m;e<0&&(d=-d,f=-f,p=-p,m=-m,e=-e);let t=1-o;if(e<.9995){let n=Math.acos(e),r=Math.sin(n);t=Math.sin(t*n)/r,o=Math.sin(o*n)/r,s=s*t+d*o,c=c*t+f*o,l=l*t+p*o,u=u*t+m*o}else{s=s*t+d*o,c=c*t+f*o,l=l*t+p*o,u=u*t+m*o;let e=1/Math.sqrt(s*s+c*c+l*l+u*u);s*=e,c*=e,l*=e,u*=e}}e[t]=s,e[t+1]=c,e[t+2]=l,e[t+3]=u}static multiplyQuaternionsFlat(e,t,n,r,i,a){let o=n[r],s=n[r+1],c=n[r+2],l=n[r+3],u=i[a],d=i[a+1],f=i[a+2],p=i[a+3];return e[t]=o*p+l*u+s*f-c*d,e[t+1]=s*p+l*d+c*u-o*f,e[t+2]=c*p+l*f+o*d-s*u,e[t+3]=l*p-o*u-s*d-c*f,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,r){return this._x=e,this._y=t,this._z=n,this._w=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let n=e._x,r=e._y,i=e._z,a=e._order,o=Math.cos,s=Math.sin,c=o(n/2),l=o(r/2),u=o(i/2),d=s(n/2),f=s(r/2),p=s(i/2);switch(a){case`XYZ`:this._x=d*l*u+c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u-d*f*p;break;case`YXZ`:this._x=d*l*u+c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u+d*f*p;break;case`ZXY`:this._x=d*l*u-c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u-d*f*p;break;case`ZYX`:this._x=d*l*u-c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u+d*f*p;break;case`YZX`:this._x=d*l*u+c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u-d*f*p;break;case`XZY`:this._x=d*l*u-c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u+d*f*p;break;default:R(`Quaternion: .setFromEuler() encountered an unknown order: `+a)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let n=t/2,r=Math.sin(n);return this._x=e.x*r,this._y=e.y*r,this._z=e.z*r,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],r=t[4],i=t[8],a=t[1],o=t[5],s=t[9],c=t[2],l=t[6],u=t[10],d=n+o+u;if(d>0){let e=.5/Math.sqrt(d+1);this._w=.25/e,this._x=(l-s)*e,this._y=(i-c)*e,this._z=(a-r)*e}else if(n>o&&n>u){let e=2*Math.sqrt(1+n-o-u);this._w=(l-s)/e,this._x=.25*e,this._y=(r+a)/e,this._z=(i+c)/e}else if(o>u){let e=2*Math.sqrt(1+o-n-u);this._w=(i-c)/e,this._x=(r+a)/e,this._y=.25*e,this._z=(s+l)/e}else{let e=2*Math.sqrt(1+u-n-o);this._w=(a-r)/e,this._x=(i+c)/e,this._y=(s+l)/e,this._z=.25*e}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<1e-8?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(kt(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let r=Math.min(1,t/n);return this.slerp(e,r),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x*=e,this._y*=e,this._z*=e,this._w*=e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let n=e._x,r=e._y,i=e._z,a=e._w,o=t._x,s=t._y,c=t._z,l=t._w;return this._x=n*l+a*o+r*c-i*s,this._y=r*l+a*s+i*o-n*c,this._z=i*l+a*c+n*s-r*o,this._w=a*l-n*o-r*s-i*c,this._onChangeCallback(),this}slerp(e,t){let n=e._x,r=e._y,i=e._z,a=e._w,o=this.dot(e);o<0&&(n=-n,r=-r,i=-i,a=-a,o=-o);let s=1-t;if(o<.9995){let e=Math.acos(o),c=Math.sin(e);s=Math.sin(s*e)/c,t=Math.sin(t*e)/c,this._x=this._x*s+n*t,this._y=this._y*s+r*t,this._z=this._z*s+i*t,this._w=this._w*s+a*t,this._onChangeCallback()}else this._x=this._x*s+n*t,this._y=this._y*s+r*t,this._z=this._z*s+i*t,this._w=this._w*s+a*t,this.normalize();return this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),r=Math.sqrt(1-n),i=Math.sqrt(n);return this.set(r*Math.sin(e),r*Math.cos(e),i*Math.sin(t),i*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},V=class{static{this.prototype.isVector3=!0}constructor(e=0,t=0,n=0){this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw Error(`THREE.Vector3: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw Error(`THREE.Vector3: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Rt.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Rt.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,r=this.z,i=e.elements;return this.x=i[0]*t+i[3]*n+i[6]*r,this.y=i[1]*t+i[4]*n+i[7]*r,this.z=i[2]*t+i[5]*n+i[8]*r,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,r=this.z,i=e.elements,a=1/(i[3]*t+i[7]*n+i[11]*r+i[15]);return this.x=(i[0]*t+i[4]*n+i[8]*r+i[12])*a,this.y=(i[1]*t+i[5]*n+i[9]*r+i[13])*a,this.z=(i[2]*t+i[6]*n+i[10]*r+i[14])*a,this}applyQuaternion(e){let t=this.x,n=this.y,r=this.z,i=e.x,a=e.y,o=e.z,s=e.w,c=2*(a*r-o*n),l=2*(o*t-i*r),u=2*(i*n-a*t);return this.x=t+s*c+a*u-o*l,this.y=n+s*l+o*c-i*u,this.z=r+s*u+i*l-a*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,r=this.z,i=e.elements;return this.x=i[0]*t+i[4]*n+i[8]*r,this.y=i[1]*t+i[5]*n+i[9]*r,this.z=i[2]*t+i[6]*n+i[10]*r,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=kt(this.x,e.x,t.x),this.y=kt(this.y,e.y,t.y),this.z=kt(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=kt(this.x,e,t),this.y=kt(this.y,e,t),this.z=kt(this.z,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(kt(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let n=e.x,r=e.y,i=e.z,a=t.x,o=t.y,s=t.z;return this.x=r*s-i*o,this.y=i*a-n*s,this.z=n*o-r*a,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return Lt.copy(this).projectOnVector(e),this.sub(Lt)}reflect(e){return this.sub(Lt.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(kt(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,r=this.z-e.z;return t*t+n*n+r*r}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let r=Math.sin(t)*e;return this.x=r*Math.sin(n),this.y=Math.cos(t)*e,this.z=r*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),r=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=r,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},Lt=new V,Rt=new It,H=class{static{this.prototype.isMatrix3=!0}constructor(e,t,n,r,i,a,o,s,c){this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,r,i,a,o,s,c)}set(e,t,n,r,i,a,o,s,c){let l=this.elements;return l[0]=e,l[1]=r,l[2]=o,l[3]=t,l[4]=i,l[5]=s,l[6]=n,l[7]=a,l[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,r=t.elements,i=this.elements,a=n[0],o=n[3],s=n[6],c=n[1],l=n[4],u=n[7],d=n[2],f=n[5],p=n[8],m=r[0],h=r[3],g=r[6],_=r[1],v=r[4],y=r[7],b=r[2],x=r[5],S=r[8];return i[0]=a*m+o*_+s*b,i[3]=a*h+o*v+s*x,i[6]=a*g+o*y+s*S,i[1]=c*m+l*_+u*b,i[4]=c*h+l*v+u*x,i[7]=c*g+l*y+u*S,i[2]=d*m+f*_+p*b,i[5]=d*h+f*v+p*x,i[8]=d*g+f*y+p*S,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8];return t*a*l-t*o*c-n*i*l+n*o*s+r*i*c-r*a*s}invert(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8],u=l*a-o*c,d=o*s-l*i,f=c*i-a*s,p=t*u+n*d+r*f;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let m=1/p;return e[0]=u*m,e[1]=(r*c-l*n)*m,e[2]=(o*n-r*a)*m,e[3]=d*m,e[4]=(l*t-r*s)*m,e[5]=(r*i-o*t)*m,e[6]=f*m,e[7]=(n*s-c*t)*m,e[8]=(a*t-n*i)*m,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,r,i,a,o){let s=Math.cos(i),c=Math.sin(i);return this.set(n*s,n*c,-n*(s*a+c*o)+a+e,-r*c,r*s,-r*(-c*a+s*o)+o+t,0,0,1),this}scale(e,t){return xt(`Matrix3: .scale() is deprecated. Use .makeScale() instead.`),this.premultiply(zt.makeScale(e,t)),this}rotate(e){return xt(`Matrix3: .rotate() is deprecated. Use .makeRotation() instead.`),this.premultiply(zt.makeRotation(-e)),this}translate(e,t){return xt(`Matrix3: .translate() is deprecated. Use .makeTranslation() instead.`),this.premultiply(zt.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let e=0;e<9;e++)if(t[e]!==n[e])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}},zt=new H,Bt=new H().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Vt=new H().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Ht(){let e={enabled:!0,workingColorSpace:st,spaces:{},convert:function(e,t,n){return this.enabled===!1||t===n||!t||!n||(this.spaces[t].transfer===`srgb`&&(e.r=Wt(e.r),e.g=Wt(e.g),e.b=Wt(e.b)),this.spaces[t].primaries!==this.spaces[n].primaries&&(e.applyMatrix3(this.spaces[t].toXYZ),e.applyMatrix3(this.spaces[n].fromXYZ)),this.spaces[n].transfer===`srgb`&&(e.r=Gt(e.r),e.g=Gt(e.g),e.b=Gt(e.b))),e},workingToColorSpace:function(e,t){return this.convert(e,this.workingColorSpace,t)},colorSpaceToWorking:function(e,t){return this.convert(e,t,this.workingColorSpace)},getPrimaries:function(e){return this.spaces[e].primaries},getTransfer:function(e){return e===``?ct:this.spaces[e].transfer},getToneMappingMode:function(e){return this.spaces[e].outputColorSpaceConfig.toneMappingMode||`standard`},getLuminanceCoefficients:function(e,t=this.workingColorSpace){return e.fromArray(this.spaces[t].luminanceCoefficients)},define:function(e){Object.assign(this.spaces,e)},_getMatrix:function(e,t,n){return e.copy(this.spaces[n].fromXYZ).multiply(this.spaces[t].toXYZ)},_getDrawingBufferColorSpace:function(e){return this.spaces[e].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(e=this.workingColorSpace){return this.spaces[e].workingColorSpaceConfig.unpackColorSpace}},t=[.64,.33,.3,.6,.15,.06],n=[.2126,.7152,.0722],r=[.3127,.329];return e.define({[st]:{primaries:t,whitePoint:r,transfer:ct,toXYZ:Bt,fromXYZ:Vt,luminanceCoefficients:n,workingColorSpaceConfig:{unpackColorSpace:ot},outputColorSpaceConfig:{drawingBufferColorSpace:ot}},[ot]:{primaries:t,whitePoint:r,transfer:lt,toXYZ:Bt,fromXYZ:Vt,luminanceCoefficients:n,outputColorSpaceConfig:{drawingBufferColorSpace:ot}}}),e}var Ut=Ht();function Wt(e){return e<.04045?e*.0773993808:(e*.9478672986+.0521327014)**2.4}function Gt(e){return e<.0031308?e*12.92:1.055*e**.41666-.055}var Kt,qt=class{static getDataURL(e,t=`image/png`){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>`u`)return e.src;let n;if(e instanceof HTMLCanvasElement)n=e;else{Kt===void 0&&(Kt=gt(`canvas`)),Kt.width=e.width,Kt.height=e.height;let t=Kt.getContext(`2d`);e instanceof ImageData?t.putImageData(e,0,0):t.drawImage(e,0,0,e.width,e.height),n=Kt}return n.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap){let t=gt(`canvas`);t.width=e.width,t.height=e.height;let n=t.getContext(`2d`);n.drawImage(e,0,0,e.width,e.height);let r=n.getImageData(0,0,e.width,e.height),i=r.data;for(let e=0;e<i.length;e++)i[e]=Wt(i[e]/255)*255;return n.putImageData(r,0,0),t}if(e.data){let t=e.data.slice(0);for(let e=0;e<t.length;e++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[e]=Math.floor(Wt(t[e]/255)*255):t[e]=Wt(t[e]);return{data:t,width:e.width,height:e.height}}return R(`ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied.`),e}},Jt=0,Yt=class{constructor(e=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:Jt++}),this.uuid=Ot(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<`u`&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):typeof VideoFrame<`u`&&t instanceof VideoFrame?e.set(t.displayWidth,t.displayHeight,0):t===null?e.set(0,0,0):e.set(t.width||0,t.height||0,t.depth||0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e==`string`;if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:``},r=this.data;if(r!==null){let e;if(Array.isArray(r)){e=[];for(let t=0,n=r.length;t<n;t++)r[t].isDataTexture?e.push(Xt(r[t].image)):e.push(Xt(r[t]))}else e=Xt(r);n.url=e}return t||(e.images[this.uuid]=n),n}};function Xt(e){return typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap?qt.getDataURL(e):e.data?{data:Array.from(e.data),width:e.width,height:e.height,type:e.data.constructor.name}:(R(`Texture: Unable to serialize Texture.`),{})}var Zt=0,Qt=new V,$t=class e extends wt{constructor(t=e.DEFAULT_IMAGE,n=e.DEFAULT_MAPPING,r=C,i=C,a=O,o=A,s=de,c=j,l=e.DEFAULT_ANISOTROPY,u=``){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Zt++}),this.uuid=Ot(),this.name=``,this.source=new Yt(t),this.mipmaps=[],this.mapping=n,this.channel=0,this.wrapS=r,this.wrapT=i,this.magFilter=a,this.minFilter=o,this.anisotropy=l,this.format=s,this.internalFormat=null,this.type=c,this.offset=new B(0,0),this.repeat=new B(1,1),this.center=new B(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new H,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=u,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(Qt).x}get height(){return this.source.getSize(Qt).y}get depth(){return this.source.getSize(Qt).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.mipmapsAutoUpdate=e.mipmapsAutoUpdate,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isPMREMTexture=e.isPMREMTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let n=e[t];if(n===void 0){R(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let r=this[t];r===void 0?R(`Texture.setValues(): property '${t}' does not exist.`):r&&n&&r.isVector2&&n.isVector2||r&&n&&r.isVector3&&n.isVector3||r&&n&&r.isMatrix3&&n.isMatrix3?r.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e==`string`;if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.7,type:`Texture`,generator:`Texture.toJSON`},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:`dispose`})}transformUv(e){if(this.mapping!==300)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case S:e.x-=Math.floor(e.x);break;case C:e.x=e.x<0?0:1;break;case w:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x-=Math.floor(e.x)}if(e.y<0||e.y>1)switch(this.wrapT){case S:e.y-=Math.floor(e.y);break;case C:e.y=e.y<0?0:1;break;case w:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y-=Math.floor(e.y)}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};$t.DEFAULT_IMAGE=null,$t.DEFAULT_MAPPING=300,$t.DEFAULT_ANISOTROPY=1;var en=class{static{this.prototype.isVector4=!0}constructor(e=0,t=0,n=0,r=1){this.x=e,this.y=t,this.z=n,this.w=r}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,r){return this.x=e,this.y=t,this.z=n,this.w=r,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw Error(`THREE.Vector4: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw Error(`THREE.Vector4: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w===void 0?1:e.w,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,r=this.z,i=this.w,a=e.elements;return this.x=a[0]*t+a[4]*n+a[8]*r+a[12]*i,this.y=a[1]*t+a[5]*n+a[9]*r+a[13]*i,this.z=a[2]*t+a[6]*n+a[10]*r+a[14]*i,this.w=a[3]*t+a[7]*n+a[11]*r+a[15]*i,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,n,r,i,a=.01,o=.1,s=e.elements,c=s[0],l=s[4],u=s[8],d=s[1],f=s[5],p=s[9],m=s[2],h=s[6],g=s[10];if(Math.abs(l-d)<a&&Math.abs(u-m)<a&&Math.abs(p-h)<a){if(Math.abs(l+d)<o&&Math.abs(u+m)<o&&Math.abs(p+h)<o&&Math.abs(c+f+g-3)<o)return this.set(1,0,0,0),this;t=Math.PI;let e=(c+1)/2,s=(f+1)/2,_=(g+1)/2,v=(l+d)/4,y=(u+m)/4,b=(p+h)/4;return e>s&&e>_?e<a?(n=0,r=.707106781,i=.707106781):(n=Math.sqrt(e),r=v/n,i=y/n):s>_?s<a?(n=.707106781,r=0,i=.707106781):(r=Math.sqrt(s),n=v/r,i=b/r):_<a?(n=.707106781,r=.707106781,i=0):(i=Math.sqrt(_),n=y/i,r=b/i),this.set(n,r,i,t),this}let _=Math.sqrt((h-p)*(h-p)+(u-m)*(u-m)+(d-l)*(d-l));return Math.abs(_)<.001&&(_=1),this.x=(h-p)/_,this.y=(u-m)/_,this.z=(d-l)/_,this.w=Math.acos((c+f+g-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=kt(this.x,e.x,t.x),this.y=kt(this.y,e.y,t.y),this.z=kt(this.z,e.z,t.z),this.w=kt(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=kt(this.x,e,t),this.y=kt(this.y,e,t),this.z=kt(this.z,e,t),this.w=kt(this.w,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(kt(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},tn=class extends wt{constructor(e=1,t=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:O,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=n.depth,this.scissor=new en(0,0,e,t),this.scissorTest=!1,this.viewport=new en(0,0,e,t),this.textures=[];let r=n.count;for(let i=0;i<r;i++)this.textures[i]=new $t({width:e,height:t,depth:n.depth}),this.textures[i].isRenderTargetTexture=!0,this.textures[i].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(e={}){let t={minFilter:O,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.mipmapsAutoUpdate!==void 0&&(t.mipmapsAutoUpdate=e.mipmapsAutoUpdate),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let e=0;e<this.textures.length;e++)this.textures[e].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),e!==null&&e.renderTarget===null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let r=0,i=this.textures.length;r<i;r++)this.textures[r].image.width=e,this.textures[r].image.height=t,this.textures[r].image.depth=n,this.textures[r].isData3DTexture!==!0&&(this.textures[r].isArrayTexture=this.textures[r].image.depth>1);this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,n=e.textures.length;t<n;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let n=Object.assign({},e.textures[t].image);this.textures[t].source=new Yt(n)}if(this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveColorBuffer=e.resolveColorBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,this.storeMultisampledColorBuffer=e.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=e.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=e.storeMultisampledStencilBuffer,e.depthTexture!==null){if(e.depthTexture.renderTarget===e){let t=e.depthTexture.clone();t.renderTarget=null,this.depthTexture=t}else this.depthTexture=e.depthTexture}else this.depthTexture=null;return this.samples=e.samples,this.multiview=e.multiview,this.useArrayDepthTexture=e.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:`dispose`})}},nn=class extends tn{constructor(e=1,t=1,n={}){super(e,t,n),this.isWebGLRenderTarget=!0}},rn=class extends $t{constructor(e=null,t=1,n=1,r=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:n,depth:r},this.magFilter=T,this.minFilter=T,this.wrapR=C,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}},an=class extends $t{constructor(e=null,t=1,n=1,r=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:n,depth:r},this.magFilter=T,this.minFilter=T,this.wrapR=C,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}},on=class e{static{this.prototype.isMatrix4=!0}constructor(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h)}set(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h){let g=this.elements;return g[0]=e,g[4]=t,g[8]=n,g[12]=r,g[1]=i,g[5]=a,g[9]=o,g[13]=s,g[2]=c,g[6]=l,g[10]=u,g[14]=d,g[3]=f,g[7]=p,g[11]=m,g[15]=h,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new e().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return this.determinantAffine()===0?(e.set(1,0,0),t.set(0,1,0),n.set(0,0,1),this):(e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();let t=this.elements,n=e.elements,r=1/sn.setFromMatrixColumn(e,0).length(),i=1/sn.setFromMatrixColumn(e,1).length(),a=1/sn.setFromMatrixColumn(e,2).length();return t[0]=n[0]*r,t[1]=n[1]*r,t[2]=n[2]*r,t[3]=0,t[4]=n[4]*i,t[5]=n[5]*i,t[6]=n[6]*i,t[7]=0,t[8]=n[8]*a,t[9]=n[9]*a,t[10]=n[10]*a,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,n=e.x,r=e.y,i=e.z,a=Math.cos(n),o=Math.sin(n),s=Math.cos(r),c=Math.sin(r),l=Math.cos(i),u=Math.sin(i);if(e.order===`XYZ`){let e=a*l,n=a*u,r=o*l,i=o*u;t[0]=s*l,t[4]=-s*u,t[8]=c,t[1]=n+r*c,t[5]=e-i*c,t[9]=-o*s,t[2]=i-e*c,t[6]=r+n*c,t[10]=a*s}else if(e.order===`YXZ`){let e=s*l,n=s*u,r=c*l,i=c*u;t[0]=e+i*o,t[4]=r*o-n,t[8]=a*c,t[1]=a*u,t[5]=a*l,t[9]=-o,t[2]=n*o-r,t[6]=i+e*o,t[10]=a*s}else if(e.order===`ZXY`){let e=s*l,n=s*u,r=c*l,i=c*u;t[0]=e-i*o,t[4]=-a*u,t[8]=r+n*o,t[1]=n+r*o,t[5]=a*l,t[9]=i-e*o,t[2]=-a*c,t[6]=o,t[10]=a*s}else if(e.order===`ZYX`){let e=a*l,n=a*u,r=o*l,i=o*u;t[0]=s*l,t[4]=r*c-n,t[8]=e*c+i,t[1]=s*u,t[5]=i*c+e,t[9]=n*c-r,t[2]=-c,t[6]=o*s,t[10]=a*s}else if(e.order===`YZX`){let e=a*s,n=a*c,r=o*s,i=o*c;t[0]=s*l,t[4]=i-e*u,t[8]=r*u+n,t[1]=u,t[5]=a*l,t[9]=-o*l,t[2]=-c*l,t[6]=n*u+r,t[10]=e-i*u}else if(e.order===`XZY`){let e=a*s,n=a*c,r=o*s,i=o*c;t[0]=s*l,t[4]=-u,t[8]=c*l,t[1]=e*u+i,t[5]=a*l,t[9]=n*u-r,t[2]=r*u-n,t[6]=o*l,t[10]=i*u+e}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(ln,e,un)}lookAt(e,t,n){let r=this.elements;return pn.subVectors(e,t),pn.lengthSq()===0&&(pn.z=1),pn.normalize(),dn.crossVectors(n,pn),dn.lengthSq()===0&&(Math.abs(n.z)===1?pn.x+=1e-4:pn.z+=1e-4,pn.normalize(),dn.crossVectors(n,pn)),dn.normalize(),fn.crossVectors(pn,dn),r[0]=dn.x,r[4]=fn.x,r[8]=pn.x,r[1]=dn.y,r[5]=fn.y,r[9]=pn.y,r[2]=dn.z,r[6]=fn.z,r[10]=pn.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,r=t.elements,i=this.elements,a=n[0],o=n[4],s=n[8],c=n[12],l=n[1],u=n[5],d=n[9],f=n[13],p=n[2],m=n[6],h=n[10],g=n[14],_=n[3],v=n[7],y=n[11],b=n[15],x=r[0],S=r[4],C=r[8],w=r[12],T=r[1],E=r[5],D=r[9],O=r[13],k=r[2],A=r[6],j=r[10],M=r[14],ee=r[3],te=r[7],ne=r[11],N=r[15];return i[0]=a*x+o*T+s*k+c*ee,i[4]=a*S+o*E+s*A+c*te,i[8]=a*C+o*D+s*j+c*ne,i[12]=a*w+o*O+s*M+c*N,i[1]=l*x+u*T+d*k+f*ee,i[5]=l*S+u*E+d*A+f*te,i[9]=l*C+u*D+d*j+f*ne,i[13]=l*w+u*O+d*M+f*N,i[2]=p*x+m*T+h*k+g*ee,i[6]=p*S+m*E+h*A+g*te,i[10]=p*C+m*D+h*j+g*ne,i[14]=p*w+m*O+h*M+g*N,i[3]=_*x+v*T+y*k+b*ee,i[7]=_*S+v*E+y*A+b*te,i[11]=_*C+v*D+y*j+b*ne,i[15]=_*w+v*O+y*M+b*N,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],r=e[8],i=e[12],a=e[1],o=e[5],s=e[9],c=e[13],l=e[2],u=e[6],d=e[10],f=e[14],p=e[3],m=e[7],h=e[11],g=e[15],_=s*f-c*d,v=o*f-c*u,y=o*d-s*u,b=a*f-c*l,x=a*d-s*l,S=a*u-o*l;return t*(m*_-h*v+g*y)-n*(p*_-h*b+g*x)+r*(p*v-m*b+g*S)-i*(p*y-m*x+h*S)}determinantAffine(){let e=this.elements,t=e[0],n=e[4],r=e[8],i=e[1],a=e[5],o=e[9],s=e[2],c=e[6],l=e[10];return t*(a*l-o*c)-n*(i*l-o*s)+r*(i*c-a*s)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let r=this.elements;return e.isVector3?(r[12]=e.x,r[13]=e.y,r[14]=e.z):(r[12]=e,r[13]=t,r[14]=n),this}invert(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8],u=e[9],d=e[10],f=e[11],p=e[12],m=e[13],h=e[14],g=e[15],_=t*o-n*a,v=t*s-r*a,y=t*c-i*a,b=n*s-r*o,x=n*c-i*o,S=r*c-i*s,C=l*m-u*p,w=l*h-d*p,T=l*g-f*p,E=u*h-d*m,D=u*g-f*m,O=d*g-f*h,k=_*O-v*D+y*E+b*T-x*w+S*C;if(k===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let A=1/k;return e[0]=(o*O-s*D+c*E)*A,e[1]=(r*D-n*O-i*E)*A,e[2]=(m*S-h*x+g*b)*A,e[3]=(d*x-u*S-f*b)*A,e[4]=(s*T-a*O-c*w)*A,e[5]=(t*O-r*T+i*w)*A,e[6]=(h*y-p*S-g*v)*A,e[7]=(l*S-d*y+f*v)*A,e[8]=(a*D-o*T+c*C)*A,e[9]=(n*T-t*D-i*C)*A,e[10]=(p*x-m*y+g*_)*A,e[11]=(u*y-l*x-f*_)*A,e[12]=(o*w-a*E-s*C)*A,e[13]=(t*E-n*w+r*C)*A,e[14]=(m*v-p*b-h*_)*A,e[15]=(l*b-u*v+d*_)*A,this}scale(e){let t=this.elements,n=e.x,r=e.y,i=e.z;return t[0]*=n,t[4]*=r,t[8]*=i,t[1]*=n,t[5]*=r,t[9]*=i,t[2]*=n,t[6]*=r,t[10]*=i,t[3]*=n,t[7]*=r,t[11]*=i,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],r=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,r))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),r=Math.sin(t),i=1-n,a=e.x,o=e.y,s=e.z,c=i*a,l=i*o;return this.set(c*a+n,c*o-r*s,c*s+r*o,0,c*o+r*s,l*o+n,l*s-r*a,0,c*s-r*o,l*s+r*a,i*s*s+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,r,i,a){return this.set(1,n,i,0,e,1,a,0,t,r,1,0,0,0,0,1),this}compose(e,t,n){let r=this.elements,i=t._x,a=t._y,o=t._z,s=t._w,c=i+i,l=a+a,u=o+o,d=i*c,f=i*l,p=i*u,m=a*l,h=a*u,g=o*u,_=s*c,v=s*l,y=s*u,b=n.x,x=n.y,S=n.z;return r[0]=(1-(m+g))*b,r[1]=(f+y)*b,r[2]=(p-v)*b,r[3]=0,r[4]=(f-y)*x,r[5]=(1-(d+g))*x,r[6]=(h+_)*x,r[7]=0,r[8]=(p+v)*S,r[9]=(h-_)*S,r[10]=(1-(d+m))*S,r[11]=0,r[12]=e.x,r[13]=e.y,r[14]=e.z,r[15]=1,this}decompose(e,t,n){let r=this.elements;e.x=r[12],e.y=r[13],e.z=r[14];let i=this.determinantAffine();if(i===0)return n.set(1,1,1),t.identity(),this;let a=sn.set(r[0],r[1],r[2]).length(),o=sn.set(r[4],r[5],r[6]).length(),s=sn.set(r[8],r[9],r[10]).length();i<0&&(a=-a),cn.copy(this);let c=1/a,l=1/o,u=1/s;return cn.elements[0]*=c,cn.elements[1]*=c,cn.elements[2]*=c,cn.elements[4]*=l,cn.elements[5]*=l,cn.elements[6]*=l,cn.elements[8]*=u,cn.elements[9]*=u,cn.elements[10]*=u,t.setFromRotationMatrix(cn),n.x=a,n.y=o,n.z=s,this}makePerspective(e,t,n,r,i,a,o=pt,s=!1){let c=this.elements,l=2*i/(t-e),u=2*i/(n-r),d=(t+e)/(t-e),f=(n+r)/(n-r),p,m;if(s)p=i/(a-i),m=a*i/(a-i);else if(o===2e3)p=-(a+i)/(a-i),m=-2*a*i/(a-i);else if(o===2001)p=-a/(a-i),m=-a*i/(a-i);else throw Error(`THREE.Matrix4.makePerspective(): Invalid coordinate system: `+o);return c[0]=l,c[4]=0,c[8]=d,c[12]=0,c[1]=0,c[5]=u,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=m,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,n,r,i,a,o=pt,s=!1){let c=this.elements,l=2/(t-e),u=2/(n-r),d=-(t+e)/(t-e),f=-(n+r)/(n-r),p,m;if(s)p=1/(a-i),m=a/(a-i);else if(o===2e3)p=-2/(a-i),m=-(a+i)/(a-i);else if(o===2001)p=-1/(a-i),m=-i/(a-i);else throw Error(`THREE.Matrix4.makeOrthographic(): Invalid coordinate system: `+o);return c[0]=l,c[4]=0,c[8]=0,c[12]=d,c[1]=0,c[5]=u,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=p,c[14]=m,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let e=0;e<16;e++)if(t[e]!==n[e])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}},sn=new V,cn=new on,ln=new V(0,0,0),un=new V(1,1,1),dn=new V,fn=new V,pn=new V,mn=new on,hn=new It,gn=class e{constructor(t=0,n=0,r=0,i=e.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=n,this._z=r,this._order=i}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,r=this._order){return this._x=e,this._y=t,this._z=n,this._order=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let r=e.elements,i=r[0],a=r[4],o=r[8],s=r[1],c=r[5],l=r[9],u=r[2],d=r[6],f=r[10];switch(t){case`XYZ`:this._y=Math.asin(kt(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-l,f),this._z=Math.atan2(-a,i)):(this._x=Math.atan2(d,c),this._z=0);break;case`YXZ`:this._x=Math.asin(-kt(l,-1,1)),Math.abs(l)<.9999999?(this._y=Math.atan2(o,f),this._z=Math.atan2(s,c)):(this._y=Math.atan2(-u,i),this._z=0);break;case`ZXY`:this._x=Math.asin(kt(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-u,f),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(s,i));break;case`ZYX`:this._y=Math.asin(-kt(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(s,i)):(this._x=0,this._z=Math.atan2(-a,c));break;case`YZX`:this._z=Math.asin(kt(s,-1,1)),Math.abs(s)<.9999999?(this._x=Math.atan2(-l,c),this._y=Math.atan2(-u,i)):(this._x=0,this._y=Math.atan2(o,f));break;case`XZY`:this._z=Math.asin(-kt(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(o,i)):(this._x=Math.atan2(-l,f),this._y=0);break;default:R(`Euler: .setFromRotationMatrix() encountered an unknown order: `+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return mn.makeRotationFromQuaternion(e),this.setFromRotationMatrix(mn,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return hn.setFromEuler(this),this.setFromQuaternion(hn,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};gn.DEFAULT_ORDER=`XYZ`;var _n=class{constructor(){this.mask=1}set(e){this.mask=1<<e>>>0}enable(e){this.mask|=1<<e}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e}disable(e){this.mask&=~(1<<e)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return!!(this.mask&1<<e)}},vn=0,yn=new V,bn=new It,xn=new on,Sn=new V,Cn=new V,wn=new V,Tn=new It,En=new V(1,0,0),Dn=new V(0,1,0),On=new V(0,0,1),kn={type:`added`},An={type:`removed`},jn={type:`childadded`,child:null},Mn={type:`childremoved`,child:null},Nn=class e extends wt{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:vn++}),this.uuid=Ot(),this.name=``,this.type=`Object3D`,this.parent=null,this.children=[],this.up=e.DEFAULT_UP.clone();let t=new V,n=new gn,r=new It,i=new V(1,1,1);function a(){r.setFromEuler(n,!1)}function o(){n.setFromQuaternion(r,void 0,!1)}n._onChange(a),r._onChange(o),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:n},quaternion:{configurable:!0,enumerable:!0,value:r},scale:{configurable:!0,enumerable:!0,value:i},modelViewMatrix:{value:new on},normalMatrix:{value:new H}}),this.matrix=new on,this.matrixWorld=new on,this.matrixAutoUpdate=e.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=e.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new _n,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return bn.setFromAxisAngle(e,t),this.quaternion.multiply(bn),this}rotateOnWorldAxis(e,t){return bn.setFromAxisAngle(e,t),this.quaternion.premultiply(bn),this}rotateX(e){return this.rotateOnAxis(En,e)}rotateY(e){return this.rotateOnAxis(Dn,e)}rotateZ(e){return this.rotateOnAxis(On,e)}translateOnAxis(e,t){return yn.copy(e).applyQuaternion(this.quaternion),this.position.add(yn.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(En,e)}translateY(e){return this.translateOnAxis(Dn,e)}translateZ(e){return this.translateOnAxis(On,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(xn.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?Sn.copy(e):Sn.set(e,t,n);let r=this.parent;this.updateWorldMatrix(!0,!1),Cn.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?xn.lookAt(Cn,Sn,this.up):xn.lookAt(Sn,Cn,this.up),this.quaternion.setFromRotationMatrix(xn),r&&(xn.extractRotation(r.matrixWorld),bn.setFromRotationMatrix(xn),this.quaternion.premultiply(bn.invert()))}add(e){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return e===this?(z(`Object3D.add: object can't be added as a child of itself.`,e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(kn),jn.child=e,this.dispatchEvent(jn),jn.child=null):z(`Object3D.add: object not an instance of THREE.Object3D.`,e),this)}remove(e){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.remove(arguments[e]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(An),Mn.child=e,this.dispatchEvent(Mn),Mn.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),xn.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),xn.multiply(e.parent.matrixWorld)),e.applyMatrix4(xn),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(kn),jn.child=e,this.dispatchEvent(jn),jn.child=null,this}getObjectById(e){return this.getObjectByProperty(`id`,e)}getObjectByName(e){return this.getObjectByProperty(`name`,e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,r=this.children.length;n<r;n++){let r=this.children[n].getObjectByProperty(e,t);if(r!==void 0)return r}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);let r=this.children;for(let i=0,a=r.length;i<a;i++)r[i].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Cn,e,wn),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Cn,Tn,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(e){e(this);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let e=this.pivot;if(e!==null){let t=e.x,n=e.y,r=e.z,i=this.matrix.elements;i[12]+=t-i[0]*t-i[4]*n-i[8]*r,i[13]+=n-i[1]*t-i[5]*n-i[9]*r,i[14]+=r-i[2]*t-i[6]*n-i[10]*r}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t,n=!1){let r=this.parent;if(e===!0&&r!==null&&r.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),t===!0){let e=this.children;for(let t=0,r=e.length;t<r;t++)e[t].updateWorldMatrix(!1,!0,n)}}toJSON(e){let t=e===void 0||typeof e==`string`,n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:`Object`,generator:`Object3D.toJSON`});let r={};r.uuid=this.uuid,r.type=this.type,r.name=this.name,r.castShadow=this.castShadow,r.receiveShadow=this.receiveShadow,r.visible=this.visible,r.frustumCulled=this.frustumCulled,r.renderOrder=this.renderOrder,r.static=this.static,r.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0&&(r.userData=this.userData),r.layers=this.layers.mask,r.matrix=this.matrix.toArray(),r.up=this.up.toArray(),this.pivot!==null&&(r.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(r.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(r.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(r.type=`InstancedMesh`,r.count=this.count,r.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(r.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(r.type=`BatchedMesh`,r.perObjectFrustumCulled=this.perObjectFrustumCulled,r.sortObjects=this.sortObjects,r.drawRanges=this._drawRanges,r.reservedRanges=this._reservedRanges,r.geometryInfo=this._geometryInfo.map(e=>({...e,boundingBox:e.boundingBox?e.boundingBox.toJSON():void 0,boundingSphere:e.boundingSphere?e.boundingSphere.toJSON():void 0})),r.instanceInfo=this._instanceInfo.map(e=>({...e})),r.availableInstanceIds=this._availableInstanceIds.slice(),r.availableGeometryIds=this._availableGeometryIds.slice(),r.nextIndexStart=this._nextIndexStart,r.nextVertexStart=this._nextVertexStart,r.geometryCount=this._geometryCount,r.maxInstanceCount=this._maxInstanceCount,r.maxVertexCount=this._maxVertexCount,r.maxIndexCount=this._maxIndexCount,r.geometryInitialized=this._geometryInitialized,r.matricesTexture=this._matricesTexture.toJSON(e),r.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(r.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(r.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(r.boundingBox=this.boundingBox.toJSON()));function i(t,n){return t[n.uuid]===void 0&&(t[n.uuid]=n.toJSON(e)),n.uuid}if(this.isScene)this.background&&(this.background.isColor?r.background=this.background.toJSON():this.background.isTexture&&(r.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(r.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){r.geometry=i(e.geometries,this.geometry);let t=this.geometry.parameters;if(t!==void 0&&t.shapes!==void 0){let n=t.shapes;if(Array.isArray(n))for(let t=0,r=n.length;t<r;t++){let r=n[t];i(e.shapes,r)}else i(e.shapes,n)}}if(this.isSkinnedMesh&&(r.bindMode=this.bindMode,r.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(i(e.skeletons,this.skeleton),r.skeleton=this.skeleton.uuid)),this.material!==void 0){if(Array.isArray(this.material)){let t=[];for(let n=0,r=this.material.length;n<r;n++)t.push(i(e.materials,this.material[n]));r.material=t}else r.material=i(e.materials,this.material)}if(this.children.length>0){r.children=[];for(let t=0;t<this.children.length;t++)r.children.push(this.children[t].toJSON(e).object)}if(this.animations.length>0){r.animations=[];for(let t=0;t<this.animations.length;t++){let n=this.animations[t];r.animations.push(i(e.animations,n))}}if(t){let t=a(e.geometries),r=a(e.materials),i=a(e.textures),o=a(e.images),s=a(e.shapes),c=a(e.skeletons),l=a(e.animations),u=a(e.nodes);t.length>0&&(n.geometries=t),r.length>0&&(n.materials=r),i.length>0&&(n.textures=i),o.length>0&&(n.images=o),s.length>0&&(n.shapes=s),c.length>0&&(n.skeletons=c),l.length>0&&(n.animations=l),u.length>0&&(n.nodes=u)}return n.object=r,n;function a(e){let t=[];for(let n in e){let r=e[n];delete r.metadata,t.push(r)}return t}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot===null?null:e.pivot.clone(),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let t=0;t<e.children.length;t++){let n=e.children[t];this.add(n.clone())}return this}dispose(){this.dispatchEvent({type:`dispose`})}};Nn.DEFAULT_UP=new V(0,1,0),Nn.DEFAULT_MATRIX_AUTO_UPDATE=!0,Nn.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var U=class extends Nn{constructor(){super(),this.isGroup=!0,this.type=`Group`}},Pn={type:`move`},Fn=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new U,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new U,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new V,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new V),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new U,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new V,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new V,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:`connected`,data:e}),this}disconnect(e){return this.dispatchEvent({type:`disconnected`,data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,n){let r=null,i=null,a=null,o=this._targetRay,s=this._grip,c=this._hand;if(e&&t.session.visibilityState!==`visible-blurred`){if(c&&e.hand){a=!0;for(let r of e.hand.values()){let e=t.getJointPose(r,n),i=this._getHandJoint(c,r);e!==null&&(i.matrix.fromArray(e.transform.matrix),i.matrix.decompose(i.position,i.quaternion,i.scale),i.matrixWorldNeedsUpdate=!0,i.jointRadius=e.radius),i.visible=e!==null}let r=c.joints[`index-finger-tip`],i=c.joints[`thumb-tip`],o=r.position.distanceTo(i.position);c.inputState.pinching&&o>.025?(c.inputState.pinching=!1,this.dispatchEvent({type:`pinchend`,handedness:e.handedness,target:this})):!c.inputState.pinching&&o<=.015&&(c.inputState.pinching=!0,this.dispatchEvent({type:`pinchstart`,handedness:e.handedness,target:this}))}else s!==null&&e.gripSpace&&(i=t.getPose(e.gripSpace,n),i!==null&&(s.matrix.fromArray(i.transform.matrix),s.matrix.decompose(s.position,s.quaternion,s.scale),s.matrixWorldNeedsUpdate=!0,i.linearVelocity?(s.hasLinearVelocity=!0,s.linearVelocity.copy(i.linearVelocity)):s.hasLinearVelocity=!1,i.angularVelocity?(s.hasAngularVelocity=!0,s.angularVelocity.copy(i.angularVelocity)):s.hasAngularVelocity=!1,s.eventsEnabled&&s.dispatchEvent({type:`gripUpdated`,data:e,target:this})));o!==null&&(r=t.getPose(e.targetRaySpace,n),r===null&&i!==null&&(r=i),r!==null&&(o.matrix.fromArray(r.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,r.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(r.linearVelocity)):o.hasLinearVelocity=!1,r.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(r.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(Pn)))}return o!==null&&(o.visible=r!==null),s!==null&&(s.visible=i!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let n=new U;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}},In={aliceblue:0xf0f8ff,antiquewhite:0xfaebd7,aqua:65535,aquamarine:8388564,azure:0xf0ffff,beige:0xf5f5dc,bisque:0xffe4c4,black:0,blanchedalmond:0xffebcd,blue:255,blueviolet:9055202,brown:0xa52a2a,burlywood:0xdeb887,cadetblue:6266528,chartreuse:8388352,chocolate:0xd2691e,coral:0xff7f50,cornflowerblue:6591981,cornsilk:0xfff8dc,crimson:0xdc143c,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:0xb8860b,darkgray:0xa9a9a9,darkgreen:25600,darkgrey:0xa9a9a9,darkkhaki:0xbdb76b,darkmagenta:9109643,darkolivegreen:5597999,darkorange:0xff8c00,darkorchid:0x9932cc,darkred:9109504,darksalmon:0xe9967a,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:0xff1493,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:0xb22222,floralwhite:0xfffaf0,forestgreen:2263842,fuchsia:0xff00ff,gainsboro:0xdcdcdc,ghostwhite:0xf8f8ff,gold:0xffd700,goldenrod:0xdaa520,gray:8421504,green:32768,greenyellow:0xadff2f,grey:8421504,honeydew:0xf0fff0,hotpink:0xff69b4,indianred:0xcd5c5c,indigo:4915330,ivory:0xfffff0,khaki:0xf0e68c,lavender:0xe6e6fa,lavenderblush:0xfff0f5,lawngreen:8190976,lemonchiffon:0xfffacd,lightblue:0xadd8e6,lightcoral:0xf08080,lightcyan:0xe0ffff,lightgoldenrodyellow:0xfafad2,lightgray:0xd3d3d3,lightgreen:9498256,lightgrey:0xd3d3d3,lightpink:0xffb6c1,lightsalmon:0xffa07a,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:0xb0c4de,lightyellow:0xffffe0,lime:65280,limegreen:3329330,linen:0xfaf0e6,magenta:0xff00ff,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:0xba55d3,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:0xc71585,midnightblue:1644912,mintcream:0xf5fffa,mistyrose:0xffe4e1,moccasin:0xffe4b5,navajowhite:0xffdead,navy:128,oldlace:0xfdf5e6,olive:8421376,olivedrab:7048739,orange:0xffa500,orangered:0xff4500,orchid:0xda70d6,palegoldenrod:0xeee8aa,palegreen:0x98fb98,paleturquoise:0xafeeee,palevioletred:0xdb7093,papayawhip:0xffefd5,peachpuff:0xffdab9,peru:0xcd853f,pink:0xffc0cb,plum:0xdda0dd,powderblue:0xb0e0e6,purple:8388736,rebeccapurple:6697881,red:0xff0000,rosybrown:0xbc8f8f,royalblue:4286945,saddlebrown:9127187,salmon:0xfa8072,sandybrown:0xf4a460,seagreen:3050327,seashell:0xfff5ee,sienna:0xa0522d,silver:0xc0c0c0,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:0xfffafa,springgreen:65407,steelblue:4620980,tan:0xd2b48c,teal:32896,thistle:0xd8bfd8,tomato:0xff6347,turquoise:4251856,violet:0xee82ee,wheat:0xf5deb3,white:0xffffff,whitesmoke:0xf5f5f5,yellow:0xffff00,yellowgreen:0x9acd32},Ln={h:0,s:0,l:0},Rn={h:0,s:0,l:0};function zn(e,t,n){return n<0&&(n+=1),n>1&&--n,n<1/6?e+(t-e)*6*n:n<.5?t:n<2/3?e+(t-e)*6*(2/3-n):e}var W=class{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){let t=e;t&&t.isColor?this.copy(t):typeof t==`number`?this.setHex(t):typeof t==`string`&&this.setStyle(t)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=ot){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,Ut.colorSpaceToWorking(this,t),this}setRGB(e,t,n,r=Ut.workingColorSpace){return this.r=e,this.g=t,this.b=n,Ut.colorSpaceToWorking(this,r),this}setHSL(e,t,n,r=Ut.workingColorSpace){if(e=At(e,1),t=kt(t,0,1),n=kt(n,0,1),t===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+t):n+t-n*t,i=2*n-r;this.r=zn(i,r,e+1/3),this.g=zn(i,r,e),this.b=zn(i,r,e-1/3)}return Ut.colorSpaceToWorking(this,r),this}setStyle(e,t=ot){function n(t){t!==void 0&&parseFloat(t)<1&&R(`Color: Alpha component of `+e+` will be ignored.`)}let r;if(r=/^(\w+)\(([^\)]*)\)/.exec(e)){let i,a=r[1],o=r[2];switch(a){case`rgb`:case`rgba`:if(i=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(i[4]),this.setRGB(Math.min(255,parseInt(i[1],10))/255,Math.min(255,parseInt(i[2],10))/255,Math.min(255,parseInt(i[3],10))/255,t);if(i=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(i[4]),this.setRGB(Math.min(100,parseFloat(i[1]))/100,Math.min(100,parseFloat(i[2]))/100,Math.min(100,parseFloat(i[3]))/100,t);break;case`hsl`:case`hsla`:if(i=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(i[4]),this.setHSL(parseFloat(i[1])/360,parseFloat(i[2])/100,parseFloat(i[3])/100,t);break;default:R(`Color: Unknown color model `+e)}}else if(r=/^\#([A-Fa-f\d]+)$/.exec(e)){let n=r[1],i=n.length;if(i===3)return this.setRGB(parseInt(n.charAt(0),16)/15,parseInt(n.charAt(1),16)/15,parseInt(n.charAt(2),16)/15,t);if(i===6)return this.setHex(parseInt(n,16),t);R(`Color: Invalid hex color `+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=ot){let n=In[e.toLowerCase()];return n===void 0?R(`Color: Unknown color `+e):this.setHex(n,t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=Wt(e.r),this.g=Wt(e.g),this.b=Wt(e.b),this}copyLinearToSRGB(e){return this.r=Gt(e.r),this.g=Gt(e.g),this.b=Gt(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=ot){return Ut.workingToColorSpace(Bn.copy(this),e),Math.round(kt(Bn.r*255,0,255))*65536+Math.round(kt(Bn.g*255,0,255))*256+Math.round(kt(Bn.b*255,0,255))}getHexString(e=ot){return(`000000`+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=Ut.workingColorSpace){Ut.workingToColorSpace(Bn.copy(this),t);let n=Bn.r,r=Bn.g,i=Bn.b,a=Math.max(n,r,i),o=Math.min(n,r,i),s,c,l=(o+a)/2;if(o===a)s=0,c=0;else{let e=a-o;switch(c=l<=.5?e/(a+o):e/(2-a-o),a){case n:s=(r-i)/e+(r<i?6:0);break;case r:s=(i-n)/e+2;break;case i:s=(n-r)/e+4}s/=6}return e.h=s,e.s=c,e.l=l,e}getRGB(e,t=Ut.workingColorSpace){return Ut.workingToColorSpace(Bn.copy(this),t),e.r=Bn.r,e.g=Bn.g,e.b=Bn.b,e}getStyle(e=ot){Ut.workingToColorSpace(Bn.copy(this),e);let t=Bn.r,n=Bn.g,r=Bn.b;return e===`srgb`?`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(r*255)})`:`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${r.toFixed(3)})`}offsetHSL(e,t,n){return this.getHSL(Ln),this.setHSL(Ln.h+e,Ln.s+t,Ln.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(Ln),e.getHSL(Rn);let n=jt(Ln.h,Rn.h,t),r=jt(Ln.s,Rn.s,t),i=jt(Ln.l,Rn.l,t);return this.setHSL(n,r,i),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,r=this.b,i=e.elements;return this.r=i[0]*t+i[3]*n+i[6]*r,this.g=i[1]*t+i[4]*n+i[7]*r,this.b=i[2]*t+i[5]*n+i[8]*r,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Bn=new W;W.NAMES=In;var Vn=class e{constructor(e,t=25e-5){this.isFogExp2=!0,this.name=``,this.color=new W(e),this.density=t}clone(){return new e(this.color,this.density)}toJSON(){return{type:`FogExp2`,name:this.name,color:this.color.getHex(),density:this.density}}},Hn=class extends Nn{constructor(){super(),this.isScene=!0,this.type=`Scene`,this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new gn,this.environmentIntensity=1,this.environmentRotation=new gn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`observe`,{detail:this}))}copy(e,t){return super.copy(e,t),this.background=e.background===null?null:e.background.clone(),this.environment=e.environment===null?null:e.environment.clone(),this.fog=e.fog===null?null:e.fog.clone(),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),this.overrideMaterial=e.overrideMaterial===null?null:e.overrideMaterial.clone(),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),t.object.backgroundBlurriness=this.backgroundBlurriness,t.object.backgroundIntensity=this.backgroundIntensity,t.object.backgroundRotation=this.backgroundRotation.toArray(),t.object.environmentIntensity=this.environmentIntensity,t.object.environmentRotation=this.environmentRotation.toArray(),t}},Un=new V,Wn=new V,Gn=new V,Kn=new V,qn=new V,Jn=new V,Yn=new V,Xn=new V,Zn=new V,Qn=new V,$n=new en,er=new en,tr=new en,nr=class e{constructor(e=new V,t=new V,n=new V){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,r){r.subVectors(n,t),Un.subVectors(e,t),r.cross(Un);let i=r.lengthSq();return i>0?r.multiplyScalar(1/Math.sqrt(i)):r.set(0,0,0)}static getBarycoord(e,t,n,r,i){Un.subVectors(r,t),Wn.subVectors(n,t),Gn.subVectors(e,t);let a=Un.dot(Un),o=Un.dot(Wn),s=Un.dot(Gn),c=Wn.dot(Wn),l=Wn.dot(Gn),u=a*c-o*o;if(u===0)return i.set(0,0,0),null;let d=1/u,f=(c*s-o*l)*d,p=(a*l-o*s)*d;return i.set(1-f-p,p,f)}static containsPoint(e,t,n,r){return this.getBarycoord(e,t,n,r,Kn)!==null&&Kn.x>=0&&Kn.y>=0&&Kn.x+Kn.y<=1}static getInterpolation(e,t,n,r,i,a,o,s){return this.getBarycoord(e,t,n,r,Kn)===null?(s.x=0,s.y=0,`z`in s&&(s.z=0),`w`in s&&(s.w=0),null):(s.setScalar(0),s.addScaledVector(i,Kn.x),s.addScaledVector(a,Kn.y),s.addScaledVector(o,Kn.z),s)}static getInterpolatedAttribute(e,t,n,r,i,a){return $n.setScalar(0),er.setScalar(0),tr.setScalar(0),$n.fromBufferAttribute(e,t),er.fromBufferAttribute(e,n),tr.fromBufferAttribute(e,r),a.setScalar(0),a.addScaledVector($n,i.x),a.addScaledVector(er,i.y),a.addScaledVector(tr,i.z),a}static isFrontFacing(e,t,n,r){return Un.subVectors(n,t),Wn.subVectors(e,t),Un.cross(Wn).dot(r)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,r){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[r]),this}setFromAttributeAndIndices(e,t,n,r){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,r),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return Un.subVectors(this.c,this.b),Wn.subVectors(this.a,this.b),Un.cross(Wn).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return e.getNormal(this.a,this.b,this.c,t)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,n){return e.getBarycoord(t,this.a,this.b,this.c,n)}getInterpolation(t,n,r,i,a){return e.getInterpolation(t,this.a,this.b,this.c,n,r,i,a)}containsPoint(t){return e.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return e.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let n=this.a,r=this.b,i=this.c,a,o;qn.subVectors(r,n),Jn.subVectors(i,n),Xn.subVectors(e,n);let s=qn.dot(Xn),c=Jn.dot(Xn);if(s<=0&&c<=0)return t.copy(n);Zn.subVectors(e,r);let l=qn.dot(Zn),u=Jn.dot(Zn);if(l>=0&&u<=l)return t.copy(r);let d=s*u-l*c;if(d<=0&&s>=0&&l<=0&&s-l>0)return a=s/(s-l),t.copy(n).addScaledVector(qn,a);Qn.subVectors(e,i);let f=qn.dot(Qn),p=Jn.dot(Qn);if(p>=0&&f<=p)return t.copy(i);let m=f*c-s*p;if(m<=0&&c>=0&&p<=0)return o=c/(c-p),t.copy(n).addScaledVector(Jn,o);let h=l*p-f*u;if(h<=0&&u-l>=0&&f-p>=0)return Yn.subVectors(i,r),o=(u-l)/(u-l+(f-p)),t.copy(r).addScaledVector(Yn,o);let g=1/(h+m+d);return a=m*g,o=d*g,t.copy(n).addScaledVector(qn,a).addScaledVector(Jn,o)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},rr=class{constructor(e=new V(1/0,1/0,1/0),t=new V(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(ar.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(ar.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let n=ar.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let n=e.geometry;if(n!==void 0){let r=n.getAttribute(`position`);if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0&&e.isBatchedMesh!==!0)for(let t=0,n=r.count;t<n;t++)e.isMesh===!0?e.getVertexPosition(t,ar):ar.fromBufferAttribute(r,t),ar.applyMatrix4(e.matrixWorld),this.expandByPoint(ar);else e.boundingBox===void 0?(n.boundingBox===null&&n.computeBoundingBox(),or.copy(n.boundingBox)):(e.boundingBox===null&&e.computeBoundingBox(),or.copy(e.boundingBox)),or.applyMatrix4(e.matrixWorld),this.union(or)}let r=e.children;for(let e=0,n=r.length;e<n;e++)this.expandByObject(r[e],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,ar),ar.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(pr),mr.subVectors(this.max,pr),sr.subVectors(e.a,pr),cr.subVectors(e.b,pr),lr.subVectors(e.c,pr),ur.subVectors(cr,sr),dr.subVectors(lr,cr),fr.subVectors(sr,lr);let t=[0,-ur.z,ur.y,0,-dr.z,dr.y,0,-fr.z,fr.y,ur.z,0,-ur.x,dr.z,0,-dr.x,fr.z,0,-fr.x,-ur.y,ur.x,0,-dr.y,dr.x,0,-fr.y,fr.x,0];return!_r(t,sr,cr,lr,mr)||(t=[1,0,0,0,1,0,0,0,1],!_r(t,sr,cr,lr,mr))?!1:(hr.crossVectors(ur,dr),t=[hr.x,hr.y,hr.z],_r(t,sr,cr,lr,mr))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,ar).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(ar).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()||(ir[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),ir[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),ir[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),ir[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),ir[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),ir[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),ir[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),ir[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(ir)),this}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},ir=[new V,new V,new V,new V,new V,new V,new V,new V],ar=new V,or=new rr,sr=new V,cr=new V,lr=new V,ur=new V,dr=new V,fr=new V,pr=new V,mr=new V,hr=new V,gr=new V;function _r(e,t,n,r,i){for(let a=0,o=e.length-3;a<=o;a+=3){gr.fromArray(e,a);let o=i.x*Math.abs(gr.x)+i.y*Math.abs(gr.y)+i.z*Math.abs(gr.z),s=t.dot(gr),c=n.dot(gr),l=r.dot(gr);if(Math.max(-Math.max(s,c,l),Math.min(s,c,l))>o)return!1}return!0}var vr=new V,yr=new B,br=0,xr=class extends wt{constructor(e,t,n=!1){if(super(),Array.isArray(e))throw TypeError(`THREE.BufferAttribute: array should be a Typed Array.`);this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:br++}),this.name=``,this.array=e,this.itemSize=t,this.count=e===void 0?0:e.length/t,this.normalized=n,this.usage=dt,this.updateRanges=[],this.gpuType=P,this.version=0,this._normalizationScale=e===void 0?void 0:Nt(e)}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this._normalizationScale=e._normalizationScale,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let r=0,i=this.itemSize;r<i;r++)this.array[e+r]=t.array[n+r];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)yr.fromBufferAttribute(this,t),yr.applyMatrix3(e),this.setXY(t,yr.x,yr.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)vr.fromBufferAttribute(this,t),vr.applyMatrix3(e),this.setXYZ(t,vr.x,vr.y,vr.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)vr.fromBufferAttribute(this,t),vr.applyMatrix4(e),this.setXYZ(t,vr.x,vr.y,vr.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)vr.fromBufferAttribute(this,t),vr.applyNormalMatrix(e),this.setXYZ(t,vr.x,vr.y,vr.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)vr.fromBufferAttribute(this,t),vr.transformDirection(e),this.setXYZ(t,vr.x,vr.y,vr.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=this._denormalize(n)),n}setComponent(e,t,n){return this.normalized&&(n=this._normalize(n)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=this._denormalize(t)),t}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=this._denormalize(t)),t}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=this._denormalize(t)),t}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=this._denormalize(t)),t}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,r){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=r,this}setXYZW(e,t,n,r,i){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r),i=this._normalize(i)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=r,this.array[e+3]=i,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return e.name=this.name,e.usage=this.usage,e.gpuType=this.gpuType,e}dispose(){this.dispatchEvent({type:`dispose`})}_denormalize(e){let t=this._normalizationScale;return t===void 0?Pt(e,this.array):Math.max(e/t,-1)}_normalize(e){let t=this._normalizationScale;return t===void 0?Ft(e,this.array):Math.round(e*t)}},Sr=class extends xr{constructor(e,t,n){super(new Uint16Array(e),t,n)}},Cr=class extends xr{constructor(e,t,n){super(new Uint32Array(e),t,n)}},wr=class extends xr{constructor(e,t,n){super(new Float32Array(e),t,n)}},Tr=new rr,Er=new V,Dr=new V,Or=class{constructor(e=new V,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let n=this.center;t===void 0?Tr.setFromPoints(e).getCenter(n):n.copy(t);let r=0;for(let t=0,i=e.length;t<i;t++)r=Math.max(r,n.distanceToSquared(e[t]));return this.radius=Math.sqrt(r),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius*=e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;Er.subVectors(e,this.center);let t=Er.lengthSq();if(t>this.radius*this.radius){let e=Math.sqrt(t),n=(e-this.radius)*.5;this.center.addScaledVector(Er,n/e),this.radius+=n}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(Dr.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(Er.copy(e.center).add(Dr)),this.expandByPoint(Er.copy(e.center).sub(Dr))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},kr=0,Ar=new on,jr=new Nn,Mr=new V,Nr=new rr,Pr=new rr,Fr=new V,Ir=class e extends wt{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:kr++}),this.uuid=Ot(),this.name=``,this.type=`BufferGeometry`,this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(e){return this.index=Array.isArray(e)?new(mt(e)?Cr:Sr)(e,1):e,this}setIndirect(e,t=0){return this.indirect=e,this.indirectOffset=t,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let t=new H().getNormalMatrix(e);n.applyNormalMatrix(t),n.needsUpdate=!0}let r=this.attributes.tangent;return r!==void 0&&(r.transformDirection(e),r.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(e){return Ar.makeRotationFromQuaternion(e),this.applyMatrix4(Ar),this}rotateX(e){return Ar.makeRotationX(e),this.applyMatrix4(Ar),this}rotateY(e){return Ar.makeRotationY(e),this.applyMatrix4(Ar),this}rotateZ(e){return Ar.makeRotationZ(e),this.applyMatrix4(Ar),this}translate(e,t,n){return Ar.makeTranslation(e,t,n),this.applyMatrix4(Ar),this}scale(e,t,n){return Ar.makeScale(e,t,n),this.applyMatrix4(Ar),this}lookAt(e){return jr.lookAt(e),jr.updateMatrix(),this.applyMatrix4(jr.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Mr).negate(),this.translate(Mr.x,Mr.y,Mr.z),this}setFromPoints(e){let t=this.getAttribute(`position`);if(t===void 0){let t=[];for(let n=0,r=e.length;n<r;n++){let r=e[n];t.push(r.x,r.y,r.z||0)}this.setAttribute(`position`,new wr(t,3))}else{let n=Math.min(e.length,t.count);for(let r=0;r<n;r++){let n=e[r];t.setXYZ(r,n.x,n.y,n.z||0)}e.length>t.count&&R(`BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry.`),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new rr);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute)z(`BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.`,this),this.boundingBox.set(new V(-1/0,-1/0,-1/0),new V(1/0,1/0,1/0));else{if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let e=0,n=t.length;e<n;e++){let n=t[e];Nr.setFromBufferAttribute(n),this.morphTargetsRelative?(Fr.addVectors(this.boundingBox.min,Nr.min),this.boundingBox.expandByPoint(Fr),Fr.addVectors(this.boundingBox.max,Nr.max),this.boundingBox.expandByPoint(Fr)):(this.boundingBox.expandByPoint(Nr.min),this.boundingBox.expandByPoint(Nr.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&z(`BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.`,this)}}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Or);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute)z(`BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.`,this),this.boundingSphere.set(new V,1/0);else if(e){let n=this.boundingSphere.center;if(Nr.setFromBufferAttribute(e),t)for(let e=0,n=t.length;e<n;e++){let n=t[e];Pr.setFromBufferAttribute(n),this.morphTargetsRelative?(Fr.addVectors(Nr.min,Pr.min),Nr.expandByPoint(Fr),Fr.addVectors(Nr.max,Pr.max),Nr.expandByPoint(Fr)):(Nr.expandByPoint(Pr.min),Nr.expandByPoint(Pr.max))}Nr.getCenter(n);let r=0;for(let t=0,i=e.count;t<i;t++)Fr.fromBufferAttribute(e,t),r=Math.max(r,n.distanceToSquared(Fr));if(t)for(let i=0,a=t.length;i<a;i++){let a=t[i],o=this.morphTargetsRelative;for(let t=0,i=a.count;t<i;t++)Fr.fromBufferAttribute(a,t),o&&(Mr.fromBufferAttribute(e,t),Fr.add(Mr)),r=Math.max(r,n.distanceToSquared(Fr))}this.boundingSphere.radius=Math.sqrt(r),isNaN(this.boundingSphere.radius)&&z(`BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.`,this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){z(`BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)`);return}let n=t.position,r=t.normal,i=t.uv,a=this.getAttribute(`tangent`);(a===void 0||a.count!==n.count)&&(a=new xr(new Float32Array(4*n.count),4),this.setAttribute(`tangent`,a));let o=[],s=[],c=new Uint8Array(n.count);for(let e=0;e<n.count;e++)o[e]=new V,s[e]=new V;let l=new V,u=new V,d=new V,f=new B,p=new B,m=new B,h=new V,g=new V;function _(e,t,r){c[e]=c[t]=c[r]=1,l.fromBufferAttribute(n,e),u.fromBufferAttribute(n,t),d.fromBufferAttribute(n,r),f.fromBufferAttribute(i,e),p.fromBufferAttribute(i,t),m.fromBufferAttribute(i,r),u.sub(l),d.sub(l),p.sub(f),m.sub(f);let a=1/(p.x*m.y-m.x*p.y);isFinite(a)&&(h.copy(u).multiplyScalar(m.y).addScaledVector(d,-p.y).multiplyScalar(a),g.copy(d).multiplyScalar(p.x).addScaledVector(u,-m.x).multiplyScalar(a),o[e].add(h),o[t].add(h),o[r].add(h),s[e].add(g),s[t].add(g),s[r].add(g))}let v=this.groups;v.length===0&&(v=[{start:0,count:e.count}]);for(let t=0,n=v.length;t<n;++t){let n=v[t],r=n.start,i=n.count;for(let t=r,n=r+i;t<n;t+=3)_(e.getX(t+0),e.getX(t+1),e.getX(t+2))}let y=new V,b=new V,x=new V,S=new V;function C(e){x.fromBufferAttribute(r,e),S.copy(x);let t=o[e];y.copy(t),y.sub(x.multiplyScalar(x.dot(t))).normalize(),b.crossVectors(S,t);let n=b.dot(s[e])<0?-1:1;a.setXYZW(e,y.x,y.y,y.z,n)}for(let e=0,t=n.count;e<t;++e)c[e]&&C(e);this._transformed=!0}computeVertexNormals(){let e=this.index,t=this.getAttribute(`position`);if(t!==void 0){let n=this.getAttribute(`normal`);if(n===void 0||n.count!==t.count)n=new xr(new Float32Array(t.count*3),3),this.setAttribute(`normal`,n);else for(let e=0,t=n.count;e<t;e++)n.setXYZ(e,0,0,0);let r=new V,i=new V,a=new V,o=new V,s=new V,c=new V,l=new V,u=new V;if(e)for(let d=0,f=e.count;d<f;d+=3){let f=e.getX(d+0),p=e.getX(d+1),m=e.getX(d+2);r.fromBufferAttribute(t,f),i.fromBufferAttribute(t,p),a.fromBufferAttribute(t,m),l.subVectors(a,i),u.subVectors(r,i),l.cross(u),o.fromBufferAttribute(n,f),s.fromBufferAttribute(n,p),c.fromBufferAttribute(n,m),o.add(l),s.add(l),c.add(l),n.setXYZ(f,o.x,o.y,o.z),n.setXYZ(p,s.x,s.y,s.z),n.setXYZ(m,c.x,c.y,c.z)}else for(let e=0,o=t.count;e<o;e+=3)r.fromBufferAttribute(t,e+0),i.fromBufferAttribute(t,e+1),a.fromBufferAttribute(t,e+2),l.subVectors(a,i),u.subVectors(r,i),l.cross(u),n.setXYZ(e+0,l.x,l.y,l.z),n.setXYZ(e+1,l.x,l.y,l.z),n.setXYZ(e+2,l.x,l.y,l.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)Fr.fromBufferAttribute(e,t),Fr.normalize(),e.setXYZ(t,Fr.x,Fr.y,Fr.z)}toNonIndexed(){function t(e,t){let n=e.array,r=e.itemSize,i=e.normalized,a=new n.constructor(t.length*r),o=0,s=0;for(let i=0,c=t.length;i<c;i++){o=e.isInterleavedBufferAttribute?t[i]*e.data.stride+e.offset:t[i]*r;for(let e=0;e<r;e++)a[s++]=n[o++]}return new xr(a,r,i)}if(this.index===null)return R(`BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed.`),this;let n=new e,r=this.index.array,i=this.attributes;for(let e in i){let a=t(i[e],r);n.setAttribute(e,a)}let a=this.morphAttributes;for(let e in a){let i=[],o=a[e];for(let e=0,n=o.length;e<n;e++){let n=t(o[e],r);i.push(n)}n.morphAttributes[e]=i}n.morphTargetsRelative=this.morphTargetsRelative;let o=this.groups;for(let e=0,t=o.length;e<t;e++){let t=o[e];n.addGroup(t.start,t.count,t.materialIndex)}return n}toJSON(){let e={metadata:{version:4.7,type:`BufferGeometry`,generator:`BufferGeometry.toJSON`}};if(e.uuid=this.uuid,e.type=this.parameters!==void 0&&this._transformed===!0?`BufferGeometry`:this.type,e.name=this.name,Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let t=this.parameters;for(let n in t)t[n]!==void 0&&(e[n]=t[n]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let n=this.attributes;for(let t in n){let r=n[t];e.data.attributes[t]=r.toJSON(e.data)}let r={},i=!1;for(let t in this.morphAttributes){let n=this.morphAttributes[t],a=[];for(let t=0,r=n.length;t<r;t++){let r=n[t];a.push(r.toJSON(e.data))}a.length>0&&(r[t]=a,i=!0)}i&&(e.data.morphAttributes=r,e.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(e.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(e.data.boundingSphere=o.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let n=e.index;n!==null&&this.setIndex(n.clone());let r=e.attributes;for(let e in r){let n=r[e];this.setAttribute(e,n.clone(t))}let i=e.morphAttributes;for(let e in i){let n=[],r=i[e];for(let e=0,i=r.length;e<i;e++)n.push(r[e].clone(t));this.morphAttributes[e]=n}this.morphTargetsRelative=e.morphTargetsRelative;let a=e.groups;for(let e=0,t=a.length;e<t;e++){let t=a[e];this.addGroup(t.start,t.count,t.materialIndex)}let o=e.boundingBox;o!==null&&(this.boundingBox=o.clone());let s=e.boundingSphere;return s!==null&&(this.boundingSphere=s.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this._transformed=e._transformed,this}dispose(){this.dispatchEvent({type:`dispose`})}},Lr=class{constructor(e,t){this.isInterleavedBuffer=!0,this.array=e,this.stride=t,this.count=e===void 0?0:e.length/t,this.usage=dt,this.updateRanges=[],this.version=0,this.uuid=Ot()}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.array=new e.array.constructor(e.array),this.count=e.count,this.stride=e.stride,this.usage=e.usage,this}copyAt(e,t,n){e*=this.stride,n*=t.stride;for(let r=0,i=this.stride;r<i;r++)this.array[e+r]=t.array[n+r];return this}set(e,t=0){return this.array.set(e,t),this}clone(e){e.arrayBuffers===void 0&&(e.arrayBuffers={});let t=Rr(this.array);e.arrayBuffers[t]===void 0&&(e.arrayBuffers[t]=this.array.slice(0).buffer);let n=new this.array.constructor(e.arrayBuffers[t]),r=new this.constructor(n,this.stride);return r.setUsage(this.usage),r}onUpload(e){return this.onUploadCallback=e,this}toJSON(e){e.arrayBuffers===void 0&&(e.arrayBuffers={});let t=Rr(this.array);e.arrayBuffers[t]===void 0&&(e.arrayBuffers[t]=Array.from(new Uint32Array(this.array.slice(0).buffer)));let n={uuid:this.uuid,buffer:t,type:this.array.constructor.name,stride:this.stride};return n.usage=this.usage,n}};function Rr(e){return e.buffer._uuid===void 0&&(e.buffer._uuid=Ot()),e.byteOffset===0&&e.byteLength===e.buffer.byteLength?e.buffer._uuid:e.buffer._uuid+`:`+e.byteOffset+`:`+e.byteLength}var zr=new V,Br=class e{constructor(e,t,n,r=!1){this.isInterleavedBufferAttribute=!0,this.name=``,this.data=e,this.itemSize=t,this.offset=n,this.normalized=r,this._normalizationScale=e===void 0?void 0:Nt(e.array)}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(e){this.data.needsUpdate=e}applyMatrix4(e){for(let t=0,n=this.data.count;t<n;t++)zr.fromBufferAttribute(this,t),zr.applyMatrix4(e),this.setXYZ(t,zr.x,zr.y,zr.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)zr.fromBufferAttribute(this,t),zr.applyNormalMatrix(e),this.setXYZ(t,zr.x,zr.y,zr.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)zr.fromBufferAttribute(this,t),zr.transformDirection(e),this.setXYZ(t,zr.x,zr.y,zr.z);return this}getComponent(e,t){let n=this.array[e*this.data.stride+this.offset+t];return this.normalized&&(n=this._denormalize(n)),n}setComponent(e,t,n){return this.normalized&&(n=this._normalize(n)),this.data.array[e*this.data.stride+this.offset+t]=n,this}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset]=t,this}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+1]=t,this}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+2]=t,this}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+3]=t,this}getX(e){let t=this.data.array[e*this.data.stride+this.offset];return this.normalized&&(t=this._denormalize(t)),t}getY(e){let t=this.data.array[e*this.data.stride+this.offset+1];return this.normalized&&(t=this._denormalize(t)),t}getZ(e){let t=this.data.array[e*this.data.stride+this.offset+2];return this.normalized&&(t=this._denormalize(t)),t}getW(e){let t=this.data.array[e*this.data.stride+this.offset+3];return this.normalized&&(t=this._denormalize(t)),t}setXY(e,t,n){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n)),this.data.array[e+0]=t,this.data.array[e+1]=n,this}setXYZ(e,t,n,r){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=r,this}setXYZW(e,t,n,r,i){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r),i=this._normalize(i)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=r,this.data.array[e+3]=i,this}clone(t){if(t===void 0){yt(`InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.`);let e=[];for(let t=0;t<this.count;t++){let n=t*this.data.stride+this.offset;for(let t=0;t<this.itemSize;t++)e.push(this.data.array[n+t])}return new xr(new this.array.constructor(e),this.itemSize,this.normalized)}return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.clone(t)),new e(t.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(e){if(e===void 0){yt(`InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.`);let e=[];for(let t=0;t<this.count;t++){let n=t*this.data.stride+this.offset;for(let t=0;t<this.itemSize;t++)e.push(this.data.array[n+t])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:e,normalized:this.normalized}}return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.toJSON(e)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}_denormalize(e){let t=this._normalizationScale;return t===void 0?Pt(e,this.data.array):Math.max(e/t,-1)}_normalize(e){let t=this._normalizationScale;return t===void 0?Ft(e,this.data.array):Math.round(e*t)}},Vr=new V,Hr=new V,Ur=new H,Wr=class{constructor(e=new V(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,r){return this.normal.set(e,t,n),this.constant=r,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){let r=Vr.subVectors(n,t).cross(Hr.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(r,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t,n=!0){let r=e.delta(Vr),i=this.normal.dot(r);if(i===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let a=-(e.start.dot(this.normal)+this.constant)/i;return n===!0&&(a<0||a>1)?null:t.copy(e.start).addScaledVector(r,a)}intersectsLine(e){let t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let n=t||Ur.getNormalMatrix(e),r=this.coplanarPoint(Vr).applyMatrix4(e),i=this.normal.applyMatrix3(n).normalize();return this.constant=-r.dot(i),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(e){return this.normal.fromArray(e.normal),this.constant=e.constant,this}},Gr=0,Kr=class extends wt{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:Gr++}),this.uuid=Ot(),this.name=``,this.type=`Material`,this.blending=1,this.side=0,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=204,this.blendDst=205,this.blendEquation=100,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new W(0,0,0),this.blendAlpha=0,this.depthFunc=3,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=519,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=ut,this.stencilZFail=ut,this.stencilZPass=ut,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let n=e[t];if(n===void 0){R(`Material: parameter '${t}' has value of undefined.`);continue}let r=this[t];r===void 0?R(`Material: '${t}' is not a property of THREE.${this.type}.`):r&&r.isColor?r.set(n):r&&r.isVector2&&n&&n.isVector2||r&&r.isEuler&&n&&n.isEuler||r&&r.isVector3&&n&&n.isVector3?r.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e==`string`;t&&(e={textures:{},images:{}});let n={metadata:{version:4.7,type:`Material`,generator:`Material.toJSON`}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(n.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(n.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(e).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(n.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(n.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(e=>e.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function r(e){let t=[];for(let n in e){let r=e[n];delete r.metadata,t.push(r)}return t}if(t){let t=r(e.textures),i=r(e.images);t.length>0&&(n.textures=t),i.length>0&&(n.images=i)}return n}fromJSON(e,t){if(e.uuid!==void 0&&(this.uuid=e.uuid),e.name!==void 0&&(this.name=e.name),e.color!==void 0&&this.color!==void 0&&this.color.setHex(e.color),e.roughness!==void 0&&(this.roughness=e.roughness),e.metalness!==void 0&&(this.metalness=e.metalness),e.sheen!==void 0&&(this.sheen=e.sheen),e.sheenColor!==void 0&&(this.sheenColor=new W().setHex(e.sheenColor)),e.sheenRoughness!==void 0&&(this.sheenRoughness=e.sheenRoughness),e.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(e.emissive),e.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(e.specular),e.specularIntensity!==void 0&&(this.specularIntensity=e.specularIntensity),e.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(e.specularColor),e.shininess!==void 0&&(this.shininess=e.shininess),e.clearcoat!==void 0&&(this.clearcoat=e.clearcoat),e.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=e.clearcoatRoughness),e.diffuseRoughness!==void 0&&(this.diffuseRoughness=e.diffuseRoughness),e.dispersion!==void 0&&(this.dispersion=e.dispersion),e.retroreflectivity!==void 0&&(this.retroreflectivity=e.retroreflectivity),e.iridescence!==void 0&&(this.iridescence=e.iridescence),e.iridescenceIOR!==void 0&&(this.iridescenceIOR=e.iridescenceIOR),e.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum),e.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum),e.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=e.iridescenceThicknessRange[1]),e.transmission!==void 0&&(this.transmission=e.transmission),e.thickness!==void 0&&(this.thickness=e.thickness),e.attenuationDistance!==void 0&&(this.attenuationDistance=e.attenuationDistance),e.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(e.attenuationColor),e.anisotropy!==void 0&&(this.anisotropy=e.anisotropy),e.anisotropyRotation!==void 0&&(this.anisotropyRotation=e.anisotropyRotation),e.fog!==void 0&&(this.fog=e.fog),e.flatShading!==void 0&&(this.flatShading=e.flatShading),e.blending!==void 0&&(this.blending=e.blending),e.combine!==void 0&&(this.combine=e.combine),e.side!==void 0&&(this.side=e.side),e.shadowSide!==void 0&&(this.shadowSide=e.shadowSide),e.opacity!==void 0&&(this.opacity=e.opacity),e.transparent!==void 0&&(this.transparent=e.transparent),e.alphaTest!==void 0&&(this.alphaTest=e.alphaTest),e.alphaHash!==void 0&&(this.alphaHash=e.alphaHash),e.depthFunc!==void 0&&(this.depthFunc=e.depthFunc),e.depthTest!==void 0&&(this.depthTest=e.depthTest),e.depthWrite!==void 0&&(this.depthWrite=e.depthWrite),e.colorWrite!==void 0&&(this.colorWrite=e.colorWrite),e.clippingPlanes!==void 0&&(this.clippingPlanes=e.clippingPlanes.map(e=>new Wr().fromJSON(e))),e.clipIntersection!==void 0&&(this.clipIntersection=e.clipIntersection),e.clipShadows!==void 0&&(this.clipShadows=e.clipShadows),e.depthPacking!==void 0&&(this.depthPacking=e.depthPacking),e.blendSrc!==void 0&&(this.blendSrc=e.blendSrc),e.blendDst!==void 0&&(this.blendDst=e.blendDst),e.blendEquation!==void 0&&(this.blendEquation=e.blendEquation),e.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=e.blendSrcAlpha),e.blendDstAlpha!==void 0&&(this.blendDstAlpha=e.blendDstAlpha),e.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=e.blendEquationAlpha),e.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(e.blendColor),e.blendAlpha!==void 0&&(this.blendAlpha=e.blendAlpha),e.stencilWriteMask!==void 0&&(this.stencilWriteMask=e.stencilWriteMask),e.stencilFunc!==void 0&&(this.stencilFunc=e.stencilFunc),e.stencilRef!==void 0&&(this.stencilRef=e.stencilRef),e.stencilFuncMask!==void 0&&(this.stencilFuncMask=e.stencilFuncMask),e.stencilFail!==void 0&&(this.stencilFail=e.stencilFail),e.stencilZFail!==void 0&&(this.stencilZFail=e.stencilZFail),e.stencilZPass!==void 0&&(this.stencilZPass=e.stencilZPass),e.stencilWrite!==void 0&&(this.stencilWrite=e.stencilWrite),e.wireframe!==void 0&&(this.wireframe=e.wireframe),e.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=e.wireframeLinewidth),e.wireframeLinecap!==void 0&&(this.wireframeLinecap=e.wireframeLinecap),e.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=e.wireframeLinejoin),e.rotation!==void 0&&(this.rotation=e.rotation),e.linewidth!==void 0&&(this.linewidth=e.linewidth),e.linecap!==void 0&&(this.linecap=e.linecap),e.linejoin!==void 0&&(this.linejoin=e.linejoin),e.dashSize!==void 0&&(this.dashSize=e.dashSize),e.gapSize!==void 0&&(this.gapSize=e.gapSize),e.scale!==void 0&&(this.scale=e.scale),e.polygonOffset!==void 0&&(this.polygonOffset=e.polygonOffset),e.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=e.polygonOffsetFactor),e.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=e.polygonOffsetUnits),e.dithering!==void 0&&(this.dithering=e.dithering),e.alphaToCoverage!==void 0&&(this.alphaToCoverage=e.alphaToCoverage),e.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=e.premultipliedAlpha),e.forceSinglePass!==void 0&&(this.forceSinglePass=e.forceSinglePass),e.allowOverride!==void 0&&(this.allowOverride=e.allowOverride),e.visible!==void 0&&(this.visible=e.visible),e.toneMapped!==void 0&&(this.toneMapped=e.toneMapped),e.userData!==void 0&&(this.userData=e.userData),e.vertexColors!==void 0&&(this.vertexColors=typeof e.vertexColors==`number`?e.vertexColors>0:e.vertexColors),e.size!==void 0&&(this.size=e.size),e.sizeAttenuation!==void 0&&(this.sizeAttenuation=e.sizeAttenuation),e.map!==void 0&&(this.map=t[e.map]||null),e.matcap!==void 0&&(this.matcap=t[e.matcap]||null),e.alphaMap!==void 0&&(this.alphaMap=t[e.alphaMap]||null),e.bumpMap!==void 0&&(this.bumpMap=t[e.bumpMap]||null),e.bumpScale!==void 0&&(this.bumpScale=e.bumpScale),e.normalMap!==void 0&&(this.normalMap=t[e.normalMap]||null),e.normalMapType!==void 0&&(this.normalMapType=e.normalMapType),e.normalScale!==void 0){let t=e.normalScale;Array.isArray(t)===!1&&(t=[t,t]),this.normalScale=new B().fromArray(t)}return e.displacementMap!==void 0&&(this.displacementMap=t[e.displacementMap]||null),e.displacementScale!==void 0&&(this.displacementScale=e.displacementScale),e.displacementBias!==void 0&&(this.displacementBias=e.displacementBias),e.roughnessMap!==void 0&&(this.roughnessMap=t[e.roughnessMap]||null),e.metalnessMap!==void 0&&(this.metalnessMap=t[e.metalnessMap]||null),e.emissiveMap!==void 0&&(this.emissiveMap=t[e.emissiveMap]||null),e.emissiveIntensity!==void 0&&(this.emissiveIntensity=e.emissiveIntensity),e.specularMap!==void 0&&(this.specularMap=t[e.specularMap]||null),e.specularIntensityMap!==void 0&&(this.specularIntensityMap=t[e.specularIntensityMap]||null),e.specularColorMap!==void 0&&(this.specularColorMap=t[e.specularColorMap]||null),e.envMap!==void 0&&(this.envMap=t[e.envMap]||null),e.envMapRotation!==void 0&&this.envMapRotation.fromArray(e.envMapRotation),e.envMapIntensity!==void 0&&(this.envMapIntensity=e.envMapIntensity),e.reflectivity!==void 0&&(this.reflectivity=e.reflectivity),e.refractionRatio!==void 0&&(this.refractionRatio=e.refractionRatio),e.lightMap!==void 0&&(this.lightMap=t[e.lightMap]||null),e.lightMapIntensity!==void 0&&(this.lightMapIntensity=e.lightMapIntensity),e.aoMap!==void 0&&(this.aoMap=t[e.aoMap]||null),e.aoMapIntensity!==void 0&&(this.aoMapIntensity=e.aoMapIntensity),e.gradientMap!==void 0&&(this.gradientMap=t[e.gradientMap]||null),e.clearcoatMap!==void 0&&(this.clearcoatMap=t[e.clearcoatMap]||null),e.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=t[e.clearcoatRoughnessMap]||null),e.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=t[e.clearcoatNormalMap]||null),e.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new B().fromArray(e.clearcoatNormalScale)),e.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=t[e.diffuseRoughnessMap]||null),e.iridescenceMap!==void 0&&(this.iridescenceMap=t[e.iridescenceMap]||null),e.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=t[e.iridescenceThicknessMap]||null),e.transmissionMap!==void 0&&(this.transmissionMap=t[e.transmissionMap]||null),e.thicknessMap!==void 0&&(this.thicknessMap=t[e.thicknessMap]||null),e.anisotropyMap!==void 0&&(this.anisotropyMap=t[e.anisotropyMap]||null),e.sheenColorMap!==void 0&&(this.sheenColorMap=t[e.sheenColorMap]||null),e.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=t[e.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,n=null;if(t!==null){let e=t.length;n=Array(e);for(let r=0;r!==e;++r)n[r]=t[r].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.allowOverride=e.allowOverride,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:`dispose`})}set needsUpdate(e){e===!0&&this.version++}},qr=class extends Kr{constructor(e){super(),this.isSpriteMaterial=!0,this.type=`SpriteMaterial`,this.color=new W(0xffffff),this.map=null,this.alphaMap=null,this.rotation=0,this.sizeAttenuation=!0,this.transparent=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.rotation=e.rotation,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},Jr,Yr=new V,Xr=new V,Zr=new V,Qr=new B,$r=new B,ei=new on,ti=new V,ni=new V,ri=new V,ii=new B,ai=new B,oi=new B,si=class extends Nn{constructor(e=new qr){if(super(),this.isSprite=!0,this.type=`Sprite`,Jr===void 0){Jr=new Ir;let e=new Lr(new Float32Array([-.5,-.5,0,0,0,.5,-.5,0,1,0,.5,.5,0,1,1,-.5,.5,0,0,1]),5);Jr.setIndex([0,1,2,0,2,3]),Jr.setAttribute(`position`,new Br(e,3,0,!1)),Jr.setAttribute(`uv`,new Br(e,2,3,!1))}this.geometry=Jr,this.material=e,this.center=new B(.5,.5),this.count=1}intersectsFrustum(e){return e.intersectsSprite(this)}raycast(e,t){e.camera===null&&z(`Sprite: "Raycaster.camera" needs to be set in order to raycast against sprites.`),Xr.setFromMatrixScale(this.matrixWorld),ei.copy(e.camera.matrixWorld),this.modelViewMatrix.multiplyMatrices(e.camera.matrixWorldInverse,this.matrixWorld),Zr.setFromMatrixPosition(this.modelViewMatrix),e.camera.isPerspectiveCamera&&this.material.sizeAttenuation===!1&&Xr.multiplyScalar(-Zr.z);let n=this.material.rotation,r,i;n!==0&&(i=Math.cos(n),r=Math.sin(n));let a=this.center;ci(ti.set(-.5,-.5,0),Zr,a,Xr,r,i),ci(ni.set(.5,-.5,0),Zr,a,Xr,r,i),ci(ri.set(.5,.5,0),Zr,a,Xr,r,i),ii.set(0,0),ai.set(1,0),oi.set(1,1);let o=e.ray.intersectTriangle(ti,ni,ri,!1,Yr);if(o===null&&(ci(ni.set(-.5,.5,0),Zr,a,Xr,r,i),ai.set(0,1),o=e.ray.intersectTriangle(ti,ri,ni,!1,Yr),o===null))return;let s=e.ray.origin.distanceTo(Yr);s<e.near||s>e.far||t.push({distance:s,point:Yr.clone(),uv:nr.getInterpolation(Yr,ti,ni,ri,ii,ai,oi,new B),face:null,object:this})}copy(e,t){return super.copy(e,t),e.center!==void 0&&this.center.copy(e.center),this.material=e.material,this}toJSON(e){let t=super.toJSON(e);return t.object.center=this.center.toArray(),t}};function ci(e,t,n,r,i,a){Qr.subVectors(e,n).addScalar(.5).multiply(r),i===void 0?$r.copy(Qr):($r.x=a*Qr.x-i*Qr.y,$r.y=i*Qr.x+a*Qr.y),e.copy(t),e.x+=$r.x,e.y+=$r.y,e.applyMatrix4(ei)}var li=new V,ui=new V,di=new V,fi=new V,pi=class{constructor(e=new V,t=new V(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,li)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=li.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(li.copy(this.origin).addScaledVector(this.direction,t),li.distanceToSquared(e))}distanceSqToSegment(e,t,n,r){ui.copy(e).add(t).multiplyScalar(.5),di.copy(t).sub(e).normalize(),fi.copy(this.origin).sub(ui);let i=e.distanceTo(t)*.5,a=-this.direction.dot(di),o=fi.dot(this.direction),s=-fi.dot(di),c=fi.lengthSq(),l=Math.abs(1-a*a),u,d,f,p;if(l>0){if(u=a*s-o,d=a*o-s,p=i*l,u>=0){if(d>=-p){if(d<=p){let e=1/l;u*=e,d*=e,f=u*(u+a*d+2*o)+d*(a*u+d+2*s)+c}else d=i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c}else d=-i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c}else d<=-p?(u=Math.max(0,-(-a*i+o)),d=u>0?-i:Math.min(Math.max(-i,-s),i),f=-u*u+d*(d+2*s)+c):d<=p?(u=0,d=Math.min(Math.max(-i,-s),i),f=d*(d+2*s)+c):(u=Math.max(0,-(a*i+o)),d=u>0?i:Math.min(Math.max(-i,-s),i),f=-u*u+d*(d+2*s)+c)}else d=a>0?-i:i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,u),r&&r.copy(ui).addScaledVector(di,d),f}intersectSphere(e,t){if(e.radius<0)return null;li.subVectors(e.center,this.origin);let n=li.dot(this.direction),r=li.dot(li)-n*n,i=e.radius*e.radius;if(r>i)return null;let a=Math.sqrt(i-r),o=n-a,s=n+a;return s<0?null:o<0?this.at(s,t):this.at(o,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){let n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,r,i,a,o,s,c=1/this.direction.x,l=1/this.direction.y,u=1/this.direction.z,d=this.origin;return c>=0?(n=(e.min.x-d.x)*c,r=(e.max.x-d.x)*c):(n=(e.max.x-d.x)*c,r=(e.min.x-d.x)*c),l>=0?(i=(e.min.y-d.y)*l,a=(e.max.y-d.y)*l):(i=(e.max.y-d.y)*l,a=(e.min.y-d.y)*l),n>a||i>r||((i>n||isNaN(n))&&(n=i),(a<r||isNaN(r))&&(r=a),u>=0?(o=(e.min.z-d.z)*u,s=(e.max.z-d.z)*u):(o=(e.max.z-d.z)*u,s=(e.min.z-d.z)*u),n>s||o>r)||((o>n||n!==n)&&(n=o),(s<r||r!==r)&&(r=s),r<0)?null:this.at(n>=0?n:r,t)}intersectsBox(e){return this.intersectBox(e,li)!==null}intersectTriangle(e,t,n,r,i){let a=this.origin,o=this.direction,s=o.x,c=o.y,l=o.z,u=e.x-a.x,d=e.y-a.y,f=e.z-a.z,p=t.x-a.x,m=t.y-a.y,h=t.z-a.z,g=n.x-a.x,_=n.y-a.y,v=n.z-a.z,y=Math.abs(s),b=Math.abs(c),x=Math.abs(l),S,C,w,T,E,D,O,k,A,j,M,ee;if(y>=b&&y>=x?(w=s,D=u,A=p,ee=g,s>=0?(S=c,C=l,T=d,E=f,O=m,k=h,j=_,M=v):(S=l,C=c,T=f,E=d,O=h,k=m,j=v,M=_)):b>=x?(w=c,D=d,A=m,ee=_,c>=0?(S=l,C=s,T=f,E=u,O=h,k=p,j=v,M=g):(S=s,C=l,T=u,E=f,O=p,k=h,j=g,M=v)):(w=l,D=f,A=h,ee=v,l>=0?(S=s,C=c,T=u,E=d,O=p,k=m,j=g,M=_):(S=c,C=s,T=d,E=u,O=m,k=p,j=_,M=g)),w===0)return null;let te=S/w,ne=C/w,N=1/w,P=T-te*D,re=E-ne*D,ie=O-te*A,ae=k-ne*A,oe=j-te*ee,se=M-ne*ee,ce=oe*ae-se*ie,le=P*se-re*oe,ue=ie*re-ae*P;if(r){if(ce<0||le<0||ue<0)return null}else if((ce<0||le<0||ue<0)&&(ce>0||le>0||ue>0))return null;let de=ce+le+ue;if(de===0)return null;let fe=N*(ce*D+le*A+ue*ee);return(de>0?fe<0:fe>0)?null:this.at(fe/de,i)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},mi=class extends Kr{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type=`MeshBasicMaterial`,this.color=new W(0xffffff),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new gn,this.combine=0,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap=`round`,this.wireframeLinejoin=`round`,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}},hi=new on,gi=new pi,_i=new Or,vi=new V,yi=new V,bi=new V,xi=new V,Si=new V,Ci=new V,wi=new V,Ti=new V,G=class extends Nn{constructor(e=new Ir,t=new mi){super(),this.isMesh=!0,this.type=`Mesh`,this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.morphTargetInfluences=e.morphTargetInfluences===void 0?void 0:e.morphTargetInfluences.slice(),this.morphTargetDictionary=e.morphTargetDictionary===void 0?void 0:Object.assign({},e.morphTargetDictionary),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let e=0,t=n.length;e<t;e++){let t=n[e].name||String(e);this.morphTargetInfluences.push(0),this.morphTargetDictionary[t]=e}}}}getVertexPosition(e,t){let n=this.geometry,r=n.attributes.position,i=n.morphAttributes.position,a=n.morphTargetsRelative;t.fromBufferAttribute(r,e);let o=this.morphTargetInfluences;if(i&&o){Ci.set(0,0,0);for(let n=0,r=i.length;n<r;n++){let r=o[n],s=i[n];r!==0&&(Si.fromBufferAttribute(s,e),a?Ci.addScaledVector(Si,r):Ci.addScaledVector(Si.sub(t),r))}t.add(Ci)}return t}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,r=this.material,i=this.matrixWorld;r!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),_i.copy(n.boundingSphere),_i.applyMatrix4(i),gi.copy(e.ray).recast(e.near),_i.containsPoint(gi.origin)===!1&&(gi.intersectSphere(_i,vi)===null||gi.origin.distanceToSquared(vi)>(e.far-e.near)**2)||(hi.copy(i).invert(),gi.copy(e.ray).applyMatrix4(hi),(n.boundingBox===null||gi.intersectsBox(n.boundingBox)!==!1)&&this._computeIntersections(e,t,gi)))}_computeIntersections(e,t,n){let r,i=this.geometry,a=this.material,o=i.index,s=i.attributes.position,c=i.attributes.uv,l=i.attributes.uv1,u=i.attributes.normal,d=i.groups,f=i.drawRange;if(o!==null){if(Array.isArray(a))for(let i=0,s=d.length;i<s;i++){let s=d[i],p=a[s.materialIndex],m=Math.max(s.start,f.start),h=Math.min(o.count,Math.min(s.start+s.count,f.start+f.count));for(let i=m,a=h;i<a;i+=3){let a=o.getX(i),d=o.getX(i+1),f=o.getX(i+2);r=Di(this,p,e,n,c,l,u,a,d,f),r&&(r.faceIndex=Math.floor(i/3),r.face.materialIndex=s.materialIndex,t.push(r))}}else{let i=Math.max(0,f.start),s=Math.min(o.count,f.start+f.count);for(let d=i,f=s;d<f;d+=3){let i=o.getX(d),s=o.getX(d+1),f=o.getX(d+2);r=Di(this,a,e,n,c,l,u,i,s,f),r&&(r.faceIndex=Math.floor(d/3),t.push(r))}}}else if(s!==void 0){if(Array.isArray(a))for(let i=0,o=d.length;i<o;i++){let o=d[i],p=a[o.materialIndex],m=Math.max(o.start,f.start),h=Math.min(s.count,Math.min(o.start+o.count,f.start+f.count));for(let i=m,a=h;i<a;i+=3){let a=i,s=i+1,d=i+2;r=Di(this,p,e,n,c,l,u,a,s,d),r&&(r.faceIndex=Math.floor(i/3),r.face.materialIndex=o.materialIndex,t.push(r))}}else{let i=Math.max(0,f.start),o=Math.min(s.count,f.start+f.count);for(let s=i,d=o;s<d;s+=3){let i=s,o=s+1,d=s+2;r=Di(this,a,e,n,c,l,u,i,o,d),r&&(r.faceIndex=Math.floor(s/3),t.push(r))}}}}};function Ei(e,t,n,r,i,a,o,s){let c;if(c=t.side===1?r.intersectTriangle(o,a,i,!0,s):r.intersectTriangle(i,a,o,t.side===0,s),c===null)return null;Ti.copy(s),Ti.applyMatrix4(e.matrixWorld);let l=n.ray.origin.distanceTo(Ti);return l<n.near||l>n.far?null:{distance:l,point:Ti.clone(),object:e}}function Di(e,t,n,r,i,a,o,s,c,l){e.getVertexPosition(s,yi),e.getVertexPosition(c,bi),e.getVertexPosition(l,xi);let u=Ei(e,t,n,r,yi,bi,xi,wi);if(u){let e=new V;nr.getBarycoord(wi,yi,bi,xi,e),i&&(u.uv=nr.getInterpolatedAttribute(i,s,c,l,e,new B)),a&&(u.uv1=nr.getInterpolatedAttribute(a,s,c,l,e,new B)),o&&(u.normal=nr.getInterpolatedAttribute(o,s,c,l,e,new V),u.normal.dot(r.direction)>0&&u.normal.multiplyScalar(-1));let t={a:s,b:c,c:l,normal:new V,materialIndex:0};nr.getNormal(yi,bi,xi,t.normal),u.face=t,u.barycoord=e}return u}var Oi=class extends $t{constructor(e=null,t=1,n=1,r,i,a,o,s,c=T,l=T,u,d){super(null,a,o,s,c,l,r,i,u,d),this.isDataTexture=!0,this.image={data:e,width:t,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}},ki=class extends xr{constructor(e,t,n,r=1){super(e,t,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=r}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}},Ai=new on,ji=new on,Mi=[],Ni=new rr,Pi=new on,Fi=new G,Ii=new Or,Li=class extends G{constructor(e,t,n){super(e,t),this.isInstancedMesh=!0,this.instanceMatrix=new ki(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let e=0;e<n;e++)this.setMatrixAt(e,Pi)}computeBoundingBox(){let e=this.geometry,t=this.count;this.boundingBox===null&&(this.boundingBox=new rr),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,Ai),Ni.copy(e.boundingBox).applyMatrix4(Ai),this.boundingBox.union(Ni)}computeBoundingSphere(){let e=this.geometry,t=this.count;this.boundingSphere===null&&(this.boundingSphere=new Or),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,Ai),Ii.copy(e.boundingSphere).applyMatrix4(Ai),this.boundingSphere.union(Ii)}copy(e,t){return super.copy(e,t),this.instanceMatrix.copy(e.instanceMatrix),this.morphTexture=e.morphTexture===null?null:e.morphTexture.clone(),this.instanceColor=e.instanceColor===null?null:e.instanceColor.clone(),this.count=e.count,this.boundingBox=e.boundingBox===null?null:e.boundingBox.clone(),this.boundingSphere=e.boundingSphere===null?null:e.boundingSphere.clone(),this}getColorAt(e,t){return this.instanceColor===null?t.setRGB(1,1,1):t.fromArray(this.instanceColor.array,e*3)}getMatrixAt(e,t){return t.fromArray(this.instanceMatrix.array,e*16)}getMorphAt(e,t){let n=t.morphTargetInfluences,r=this.morphTexture.source.data.data,i=e*(n.length+1)+1;for(let e=0;e<n.length;e++)n[e]=r[i+e]}raycast(e,t){let n=this.matrixWorld,r=this.count;if(Fi.geometry=this.geometry,Fi.material=this.material,Fi.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),Ii.copy(this.boundingSphere),Ii.applyMatrix4(n),e.ray.intersectsSphere(Ii)!==!1))for(let i=0;i<r;i++){this.getMatrixAt(i,Ai),ji.multiplyMatrices(n,Ai),Fi.matrixWorld=ji,Fi.raycast(e,Mi);for(let e=0,n=Mi.length;e<n;e++){let n=Mi[e];n.instanceId=i,n.object=this,t.push(n)}Mi.length=0}}setColorAt(e,t){return this.instanceColor===null&&(this.instanceColor=new ki(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),t.toArray(this.instanceColor.array,e*3),this}setMatrixAt(e,t){return t.toArray(this.instanceMatrix.array,e*16),this}setMorphAt(e,t){let n=t.morphTargetInfluences,r=n.length+1;this.morphTexture===null&&(this.morphTexture=new Oi(new Float32Array(r*this.count),r,this.count,me,P));let i=this.morphTexture.source.data.data,a=0;for(let e=0;e<n.length;e++)a+=n[e];let o=this.geometry.morphTargetsRelative?1:1-a,s=r*e;return i[s]=o,i.set(n,s+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null&&this.instanceColor.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null)}},Ri=new Or,zi=new B(.5,.5),Bi=new V,Vi=class{constructor(e=new Wr,t=new Wr,n=new Wr,r=new Wr,i=new Wr,a=new Wr){this.planes=[e,t,n,r,i,a]}set(e,t,n,r,i,a){let o=this.planes;return o[0].copy(e),o[1].copy(t),o[2].copy(n),o[3].copy(r),o[4].copy(i),o[5].copy(a),this}copy(e){let t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=pt,n=!1){let r=this.planes,i=e.elements,a=i[0],o=i[1],s=i[2],c=i[3],l=i[4],u=i[5],d=i[6],f=i[7],p=i[8],m=i[9],h=i[10],g=i[11],_=i[12],v=i[13],y=i[14],b=i[15];if(r[0].setComponents(c-a,f-l,g-p,b-_).normalize(),r[1].setComponents(c+a,f+l,g+p,b+_).normalize(),r[2].setComponents(c+o,f+u,g+m,b+v).normalize(),r[3].setComponents(c-o,f-u,g-m,b-v).normalize(),n)r[4].setComponents(s,d,h,y).normalize(),r[5].setComponents(c-s,f-d,g-h,b-y).normalize();else if(r[4].setComponents(c-s,f-d,g-h,b-y).normalize(),t===2e3)r[5].setComponents(c+s,f+d,g+h,b+y).normalize();else if(t===2001)r[5].setComponents(s,d,h,y).normalize();else throw Error(`THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: `+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),Ri.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),Ri.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(Ri)}intersectsSprite(e){return Ri.center.set(0,0,0),Ri.radius=.7071067811865476+zi.distanceTo(e.center),Ri.applyMatrix4(e.matrixWorld),this.intersectsSphere(Ri)}intersectsSphere(e){let t=this.planes,n=e.center,r=-e.radius;for(let e=0;e<6;e++)if(t[e].distanceToPoint(n)<r)return!1;return!0}intersectsBox(e){let t=this.planes;for(let n=0;n<6;n++){let r=t[n];if(Bi.x=r.normal.x>0?e.max.x:e.min.x,Bi.y=r.normal.y>0?e.max.y:e.min.y,Bi.z=r.normal.z>0?e.max.z:e.min.z,r.distanceToPoint(Bi)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},Hi=new on,Ui=class e{constructor(){this.coordinateSystem=pt,this._frustums=[],this._count=0}setFromArrayCamera(e){let t=e.cameras,n=this._frustums;for(let e=0;e<t.length;e++){let r=t[e];Hi.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),n[e]===void 0&&(n[e]=new Vi),n[e].setFromProjectionMatrix(Hi,r.coordinateSystem,r.reversedDepth)}return this._count=t.length,this}getFrustum(e){return this._frustums[e]}intersectsObject(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsObject(e))return!0;return!1}intersectsSprite(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSprite(e))return!0;return!1}intersectsSphere(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSphere(e))return!0;return!1}intersectsBox(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsBox(e))return!0;return!1}containsPoint(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].containsPoint(e))return!0;return!1}copy(e){this.coordinateSystem=e.coordinateSystem;let t=this._frustums,n=e._frustums;for(let r=0;r<e._count;r++)t[r]===void 0&&(t[r]=new Vi),t[r].copy(n[r]);return this._count=e._count,this}clone(){return new e().copy(this)}},Wi=class extends Kr{constructor(e){super(),this.isLineBasicMaterial=!0,this.type=`LineBasicMaterial`,this.color=new W(0xffffff),this.map=null,this.linewidth=1,this.linecap=`round`,this.linejoin=`round`,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.linewidth=e.linewidth,this.linecap=e.linecap,this.linejoin=e.linejoin,this.fog=e.fog,this}},Gi=new V,Ki=new V,qi=new on,Ji=new pi,Yi=new Or,Xi=new V,Zi=new V,Qi=class extends Nn{constructor(e=new Ir,t=new Wi){super(),this.isLine=!0,this.type=`Line`,this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.morphTargetInfluences=e.morphTargetInfluences===void 0?void 0:e.morphTargetInfluences.slice(),this.morphTargetDictionary=e.morphTargetDictionary===void 0?void 0:Object.assign({},e.morphTargetDictionary),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,n=[0];for(let e=1,r=t.count;e<r;e++)Gi.fromBufferAttribute(t,e-1),Ki.fromBufferAttribute(t,e),n[e]=n[e-1],n[e]+=Gi.distanceTo(Ki);e.setAttribute(`lineDistance`,new wr(n,1))}else R(`Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.`);return this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,r=this.matrixWorld,i=e.params.Line.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),Yi.copy(n.boundingSphere),Yi.applyMatrix4(r),Yi.radius+=i,e.ray.intersectsSphere(Yi)===!1)return;qi.copy(r).invert(),Ji.copy(e.ray).applyMatrix4(qi);let o=i/((this.scale.x+this.scale.y+this.scale.z)/3),s=o*o,c=this.isLineSegments?2:1,l=n.index,u=n.attributes.position;if(l!==null){let n=Math.max(0,a.start),r=Math.min(l.count,a.start+a.count);for(let i=n,a=r-1;i<a;i+=c){let n=l.getX(i),r=l.getX(i+1),a=$i(this,e,Ji,s,n,r,i);a&&t.push(a)}if(this.isLineLoop){let i=l.getX(r-1),a=l.getX(n),o=$i(this,e,Ji,s,i,a,r-1);o&&t.push(o)}}else{let n=Math.max(0,a.start),r=Math.min(u.count,a.start+a.count);for(let i=n,a=r-1;i<a;i+=c){let n=$i(this,e,Ji,s,i,i+1,i);n&&t.push(n)}if(this.isLineLoop){let i=$i(this,e,Ji,s,r-1,n,r-1);i&&t.push(i)}}}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let e=0,t=n.length;e<t;e++){let t=n[e].name||String(e);this.morphTargetInfluences.push(0),this.morphTargetDictionary[t]=e}}}}};function $i(e,t,n,r,i,a,o){let s=e.geometry.attributes.position;if(Gi.fromBufferAttribute(s,i),Ki.fromBufferAttribute(s,a),n.distanceSqToSegment(Gi,Ki,Xi,Zi)>r)return;Xi.applyMatrix4(e.matrixWorld);let c=t.ray.origin.distanceTo(Xi);if(!(c<t.near||c>t.far))return{distance:c,point:Zi.clone().applyMatrix4(e.matrixWorld),index:o,face:null,faceIndex:null,barycoord:null,object:e}}var ea=new V,ta=new V,na=class extends Qi{constructor(e,t){super(e,t),this.isLineSegments=!0,this.type=`LineSegments`}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,n=[];for(let e=0,r=t.count;e<r;e+=2)ea.fromBufferAttribute(t,e),ta.fromBufferAttribute(t,e+1),n[e]=e===0?0:n[e-1],n[e+1]=n[e]+ea.distanceTo(ta);e.setAttribute(`lineDistance`,new wr(n,1))}else R(`LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.`);return this}},ra=class extends Kr{constructor(e){super(),this.isPointsMaterial=!0,this.type=`PointsMaterial`,this.color=new W(0xffffff),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},ia=new on,aa=new pi,oa=new Or,sa=new V,ca=class extends Nn{constructor(e=new Ir,t=new ra){super(),this.isPoints=!0,this.type=`Points`,this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.morphTargetInfluences=e.morphTargetInfluences===void 0?void 0:e.morphTargetInfluences.slice(),this.morphTargetDictionary=e.morphTargetDictionary===void 0?void 0:Object.assign({},e.morphTargetDictionary),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,r=this.matrixWorld,i=e.params.Points.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),oa.copy(n.boundingSphere),oa.applyMatrix4(r),oa.radius+=i,e.ray.intersectsSphere(oa)===!1)return;ia.copy(r).invert(),aa.copy(e.ray).applyMatrix4(ia);let o=i/((this.scale.x+this.scale.y+this.scale.z)/3),s=o*o,c=n.index,l=n.attributes.position;if(c!==null){let n=Math.max(0,a.start),i=Math.min(c.count,a.start+a.count);for(let a=n,o=i;a<o;a++){let n=c.getX(a);sa.fromBufferAttribute(l,n),la(sa,n,s,r,e,t,this)}}else{let n=Math.max(0,a.start),i=Math.min(l.count,a.start+a.count);for(let a=n,o=i;a<o;a++)sa.fromBufferAttribute(l,a),la(sa,a,s,r,e,t,this)}}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let e=0,t=n.length;e<t;e++){let t=n[e].name||String(e);this.morphTargetInfluences.push(0),this.morphTargetDictionary[t]=e}}}}};function la(e,t,n,r,i,a,o){let s=aa.distanceSqToPoint(e);if(s<n){let n=new V;aa.closestPointToPoint(e,n),n.applyMatrix4(r);let c=i.ray.origin.distanceTo(n);if(c<i.near||c>i.far)return;a.push({distance:c,distanceToRay:Math.sqrt(s),point:n,index:t,face:null,faceIndex:null,barycoord:null,object:o})}}var ua=class extends $t{constructor(e=[],t=301,n,r,i,a,o,s,c,l){super(e,t,n,r,i,a,o,s,c,l),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},da=class extends $t{constructor(e,t,n,r,i,a,o,s,c){super(e,t,n,r,i,a,o,s,c),this.isCanvasTexture=!0,this.needsUpdate=!0}},fa=class extends $t{constructor(e,t,n=N,r,i,a,o=T,s=T,c,l=fe,u=1){if(l!==1026&&l!==1027)throw Error(`THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat`);super({width:e,height:t,depth:u},r,i,a,o,s,l,n,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new Yt(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return t.compareFunction=this.compareFunction,t}},pa=class extends fa{constructor(e,t=N,n=301,r,i,a=T,o=T,s,c=fe){let l={width:e,height:e,depth:1},u=[l,l,l,l,l,l];super(e,e,t,n,r,i,a,o,s,c),this.image=u,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(e){this.image=e}},ma=class extends $t{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}},K=class e extends Ir{constructor(e=1,t=1,n=1,r=1,i=1,a=1){super(),this.type=`BoxGeometry`,this.parameters={width:e,height:t,depth:n,widthSegments:r,heightSegments:i,depthSegments:a};let o=this;r=Math.floor(r),i=Math.floor(i),a=Math.floor(a);let s=[],c=[],l=[],u=[],d=0,f=0;p(`z`,`y`,`x`,-1,-1,n,t,e,a,i,0),p(`z`,`y`,`x`,1,-1,n,t,-e,a,i,1),p(`x`,`z`,`y`,1,1,e,n,t,r,a,2),p(`x`,`z`,`y`,1,-1,e,n,-t,r,a,3),p(`x`,`y`,`z`,1,-1,e,t,n,r,i,4),p(`x`,`y`,`z`,-1,-1,e,t,-n,r,i,5),this.setIndex(s),this.setAttribute(`position`,new wr(c,3)),this.setAttribute(`normal`,new wr(l,3)),this.setAttribute(`uv`,new wr(u,2));function p(e,t,n,r,i,a,p,m,h,g,_){let v=a/h,y=p/g,b=a/2,x=p/2,S=m/2,C=h+1,w=g+1,T=0,E=0,D=new V;for(let a=0;a<w;a++){let o=a*y-x;for(let s=0;s<C;s++)D[e]=(s*v-b)*r,D[t]=o*i,D[n]=S,c.push(D.x,D.y,D.z),D[e]=0,D[t]=0,D[n]=m>0?1:-1,l.push(D.x,D.y,D.z),u.push(s/h),u.push(1-a/g),T+=1}for(let e=0;e<g;e++)for(let t=0;t<h;t++){let n=d+t+C*e,r=d+t+C*(e+1),i=d+(t+1)+C*(e+1),a=d+(t+1)+C*e;s.push(n,r,a),s.push(r,i,a),E+=6}o.addGroup(f,E,_),f+=E,d+=T}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}},ha=class e extends Ir{constructor(e=1,t=32,n=0,r=Math.PI*2){super(),this.type=`CircleGeometry`,this.parameters={radius:e,segments:t,thetaStart:n,thetaLength:r},t=Math.max(3,t);let i=[],a=[],o=[],s=[],c=new V,l=new B;a.push(0,0,0),o.push(0,0,1),s.push(.5,.5);for(let i=0,u=3;i<=t;i++,u+=3){let d=n+i/t*r;c.x=e*Math.cos(d),c.y=e*Math.sin(d),a.push(c.x,c.y,c.z),o.push(0,0,1),l.x=(a[u]/e+1)/2,l.y=(a[u+1]/e+1)/2,s.push(l.x,l.y)}for(let e=1;e<=t;e++)i.push(e,e+1,0);this.setIndex(i),this.setAttribute(`position`,new wr(a,3)),this.setAttribute(`normal`,new wr(o,3)),this.setAttribute(`uv`,new wr(s,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.radius,t.segments,t.thetaStart,t.thetaLength)}},ga=class e extends Ir{constructor(e=1,t=1,n=1,r=32,i=1,a=!1,o=0,s=Math.PI*2){super(),this.type=`CylinderGeometry`,this.parameters={radiusTop:e,radiusBottom:t,height:n,radialSegments:r,heightSegments:i,openEnded:a,thetaStart:o,thetaLength:s};let c=this;r=Math.floor(r),i=Math.floor(i);let l=[],u=[],d=[],f=[],p=0,m=[],h=n/2,g=0;_(),a===!1&&(e>0&&v(!0),t>0&&v(!1)),this.setIndex(l),this.setAttribute(`position`,new wr(u,3)),this.setAttribute(`normal`,new wr(d,3)),this.setAttribute(`uv`,new wr(f,2));function _(){let a=new V,_=new V,v=0,y=(t-e)/n;for(let c=0;c<=i;c++){let l=[],g=c/i,v=g*(t-e)+e;for(let e=0;e<=r;e++){let t=e/r,i=t*s+o,c=Math.sin(i),m=Math.cos(i);_.x=v*c,_.y=-g*n+h,_.z=v*m,u.push(_.x,_.y,_.z),a.set(c,y,m).normalize(),d.push(a.x,a.y,a.z),f.push(t,1-g),l.push(p++)}m.push(l)}for(let n=0;n<r;n++)for(let r=0;r<i;r++){let a=m[r][n],o=m[r+1][n],s=m[r+1][n+1],c=m[r][n+1];(e>0||r!==0)&&(l.push(a,o,c),v+=3),(t>0||r!==i-1)&&(l.push(o,s,c),v+=3)}c.addGroup(g,v,0),g+=v}function v(n){let i=p,a=new B,m=new V,_=0,v=n===!0?e:t,y=n===!0?1:-1;for(let e=1;e<=r;e++)u.push(0,h*y,0),d.push(0,y,0),f.push(.5,.5),p++;let b=p;for(let e=0;e<=r;e++){let t=e/r*s+o,n=Math.cos(t),i=Math.sin(t);m.x=v*i,m.y=h*y,m.z=v*n,u.push(m.x,m.y,m.z),d.push(0,y,0),a.x=n*.5+.5,a.y=i*.5*y+.5,f.push(a.x,a.y),p++}for(let e=0;e<r;e++){let t=i+e,r=b+e;n===!0?l.push(r,r+1,t):l.push(r+1,r,t),_+=3}c.addGroup(g,_,n===!0?1:2),g+=_}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.radiusTop,t.radiusBottom,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},_a=class e extends ga{constructor(e=1,t=1,n=32,r=1,i=!1,a=0,o=Math.PI*2){super(0,e,t,n,r,i,a,o),this.type=`ConeGeometry`,this.parameters={radius:e,height:t,radialSegments:n,heightSegments:r,openEnded:i,thetaStart:a,thetaLength:o}}static fromJSON(t){return new e(t.radius,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},va=class e extends Ir{constructor(e=[],t=[],n=1,r=0){super(),this.type=`PolyhedronGeometry`,this.parameters={vertices:e,indices:t,radius:n,detail:r};let i=[],a=[];o(r),c(n),l(),this.setAttribute(`position`,new wr(i,3)),this.setAttribute(`normal`,new wr(i.slice(),3)),this.setAttribute(`uv`,new wr(a,2)),r===0?this.computeVertexNormals():this.normalizeNormals();function o(e){let n=new V,r=new V,i=new V;for(let a=0;a<t.length;a+=3)f(t[a+0],n),f(t[a+1],r),f(t[a+2],i),s(n,r,i,e)}function s(e,t,n,r){let i=r+1,a=[];for(let r=0;r<=i;r++){a[r]=[];let o=e.clone().lerp(n,r/i),s=t.clone().lerp(n,r/i),c=i-r;for(let e=0;e<=c;e++)e===0&&r===i?a[r][e]=o:a[r][e]=o.clone().lerp(s,e/c)}for(let e=0;e<i;e++)for(let t=0;t<2*(i-e)-1;t++){let n=Math.floor(t/2);t%2==0?(d(a[e][n+1]),d(a[e+1][n]),d(a[e][n])):(d(a[e][n+1]),d(a[e+1][n+1]),d(a[e+1][n]))}}function c(e){let t=new V;for(let n=0;n<i.length;n+=3)t.x=i[n+0],t.y=i[n+1],t.z=i[n+2],t.normalize().multiplyScalar(e),i[n+0]=t.x,i[n+1]=t.y,i[n+2]=t.z}function l(){let e=new V;for(let t=0;t<i.length;t+=3){e.x=i[t+0],e.y=i[t+1],e.z=i[t+2];let n=h(e)/2/Math.PI+.5,r=g(e)/Math.PI+.5;a.push(n,1-r)}p(),u()}function u(){for(let e=0;e<a.length;e+=6){let t=a[e+0],n=a[e+2],r=a[e+4];Math.max(t,n,r)>.9&&Math.min(t,n,r)<.1&&(t<.2&&(a[e+0]+=1),n<.2&&(a[e+2]+=1),r<.2&&(a[e+4]+=1))}}function d(e){i.push(e.x,e.y,e.z)}function f(t,n){let r=t*3;n.x=e[r+0],n.y=e[r+1],n.z=e[r+2]}function p(){let e=new V,t=new V,n=new V,r=new V,o=new B,s=new B,c=new B;for(let l=0,u=0;l<i.length;l+=9,u+=6){e.set(i[l+0],i[l+1],i[l+2]),t.set(i[l+3],i[l+4],i[l+5]),n.set(i[l+6],i[l+7],i[l+8]),o.set(a[u+0],a[u+1]),s.set(a[u+2],a[u+3]),c.set(a[u+4],a[u+5]),r.copy(e).add(t).add(n).divideScalar(3);let d=h(r);m(o,u+0,e,d),m(s,u+2,t,d),m(c,u+4,n,d)}}function m(e,t,n,r){r<0&&e.x===1&&(a[t]=e.x-1),n.x===0&&n.z===0&&(a[t]=r/2/Math.PI+.5)}function h(e){return Math.atan2(e.z,-e.x)}function g(e){return Math.atan2(-e.y,Math.sqrt(e.x*e.x+e.z*e.z))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.vertices,t.indices,t.radius,t.detail)}},ya=class e extends va{constructor(e=1,t=0){let n=(1+Math.sqrt(5))/2,r=1/n,i=[-1,-1,-1,-1,-1,1,-1,1,-1,-1,1,1,1,-1,-1,1,-1,1,1,1,-1,1,1,1,0,-r,-n,0,-r,n,0,r,-n,0,r,n,-r,-n,0,-r,n,0,r,-n,0,r,n,0,-n,0,-r,n,0,-r,-n,0,r,n,0,r];super(i,[3,11,7,3,7,15,3,15,13,7,19,17,7,17,6,7,6,15,17,4,8,17,8,10,17,10,6,8,0,16,8,16,2,8,2,10,0,12,1,0,1,18,0,18,16,6,10,2,6,2,13,6,13,15,2,16,18,2,18,3,2,3,13,18,1,9,18,9,11,18,11,3,4,14,12,4,12,0,4,0,8,11,9,5,11,5,19,11,19,7,19,5,14,19,14,4,19,4,17,1,12,14,1,14,5,1,5,9],e,t),this.type=`DodecahedronGeometry`,this.parameters={radius:e,detail:t}}static fromJSON(t){return new e(t.radius,t.detail)}},ba=class e extends va{constructor(e=1,t=0){super([1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2],e,t),this.type=`OctahedronGeometry`,this.parameters={radius:e,detail:t}}static fromJSON(t){return new e(t.radius,t.detail)}},xa=class e extends Ir{constructor(e=1,t=1,n=1,r=1){super(),this.type=`PlaneGeometry`,this.parameters={width:e,height:t,widthSegments:n,heightSegments:r};let i=e/2,a=t/2,o=Math.floor(n),s=Math.floor(r),c=o+1,l=s+1,u=e/o,d=t/s,f=[],p=[],m=[],h=[];for(let e=0;e<l;e++){let t=e*d-a;for(let n=0;n<c;n++){let r=n*u-i;p.push(r,-t,0),m.push(0,0,1),h.push(n/o),h.push(1-e/s)}}for(let e=0;e<s;e++)for(let t=0;t<o;t++){let n=t+c*e,r=t+c*(e+1),i=t+1+c*(e+1),a=t+1+c*e;f.push(n,r,a),f.push(r,i,a)}this.setIndex(f),this.setAttribute(`position`,new wr(p,3)),this.setAttribute(`normal`,new wr(m,3)),this.setAttribute(`uv`,new wr(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.width,t.height,t.widthSegments,t.heightSegments)}},Sa=class e extends Ir{constructor(e=.5,t=1,n=32,r=1,i=0,a=Math.PI*2){super(),this.type=`RingGeometry`,this.parameters={innerRadius:e,outerRadius:t,thetaSegments:n,phiSegments:r,thetaStart:i,thetaLength:a},n=Math.max(3,n),r=Math.max(1,r);let o=[],s=[],c=[],l=[],u=e,d=(t-e)/r,f=new V,p=new B;for(let e=0;e<=r;e++){for(let e=0;e<=n;e++){let r=i+e/n*a;f.x=u*Math.cos(r),f.y=u*Math.sin(r),s.push(f.x,f.y,f.z),c.push(0,0,1),p.x=(f.x/t+1)/2,p.y=(f.y/t+1)/2,l.push(p.x,p.y)}u+=d}for(let e=0;e<r;e++){let t=e*(n+1);for(let e=0;e<n;e++){let r=e+t,i=r,a=r+n+1,s=r+n+2,c=r+1;o.push(i,a,c),o.push(a,s,c)}}this.setIndex(o),this.setAttribute(`position`,new wr(s,3)),this.setAttribute(`normal`,new wr(c,3)),this.setAttribute(`uv`,new wr(l,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.innerRadius,t.outerRadius,t.thetaSegments,t.phiSegments,t.thetaStart,t.thetaLength)}},Ca=class e extends Ir{constructor(e=1,t=32,n=16,r=0,i=Math.PI*2,a=0,o=Math.PI){super(),this.type=`SphereGeometry`,this.parameters={radius:e,widthSegments:t,heightSegments:n,phiStart:r,phiLength:i,thetaStart:a,thetaLength:o},t=Math.max(3,Math.floor(t)),n=Math.max(2,Math.floor(n));let s=Math.min(a+o,Math.PI),c=0,l=[],u=new V,d=new V,f=[],p=[],m=[],h=[];for(let f=0;f<=n;f++){let g=[],_=f/n,v=a+_*o,y=e*Math.cos(v),b=Math.sqrt(e*e-y*y),x=0;f===0&&a===0?x=.5/t:f===n&&s===Math.PI&&(x=-.5/t);for(let e=0;e<=t;e++){let n=e/t,a=r+n*i;u.x=-b*Math.cos(a),u.y=y,u.z=b*Math.sin(a),p.push(u.x,u.y,u.z),d.copy(u).normalize(),m.push(d.x,d.y,d.z),h.push(n+x,1-_),g.push(c++)}l.push(g)}for(let e=0;e<n;e++)for(let r=0;r<t;r++){let t=l[e][r+1],i=l[e][r],o=l[e+1][r],c=l[e+1][r+1];(e!==0||a>0)&&f.push(t,i,c),(e!==n-1||s<Math.PI)&&f.push(i,o,c)}this.setIndex(f),this.setAttribute(`position`,new wr(p,3)),this.setAttribute(`normal`,new wr(m,3)),this.setAttribute(`uv`,new wr(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}},wa=class e extends Ir{constructor(e=1,t=.4,n=12,r=48,i=Math.PI*2,a=0,o=Math.PI*2){super(),this.type=`TorusGeometry`,this.parameters={radius:e,tube:t,radialSegments:n,tubularSegments:r,arc:i,thetaStart:a,thetaLength:o},n=Math.floor(n),r=Math.floor(r);let s=[],c=[],l=[],u=[],d=new V,f=new V,p=new V;for(let s=0;s<=n;s++){let m=a+s/n*o;for(let a=0;a<=r;a++){let o=a/r*i;f.x=(e+t*Math.cos(m))*Math.cos(o),f.y=(e+t*Math.cos(m))*Math.sin(o),f.z=t*Math.sin(m),c.push(f.x,f.y,f.z),d.x=e*Math.cos(o),d.y=e*Math.sin(o),p.subVectors(f,d).normalize(),l.push(p.x,p.y,p.z),u.push(a/r),u.push(s/n)}}for(let e=1;e<=n;e++)for(let t=1;t<=r;t++){let n=(r+1)*e+t-1,i=(r+1)*(e-1)+t-1,a=(r+1)*(e-1)+t,o=(r+1)*e+t;s.push(n,i,o),s.push(i,a,o)}this.setIndex(s),this.setAttribute(`position`,new wr(c,3)),this.setAttribute(`normal`,new wr(l,3)),this.setAttribute(`uv`,new wr(u,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.radius,t.tube,t.radialSegments,t.tubularSegments,t.arc,t.thetaStart,t.thetaLength)}};function Ta(e){let t={};for(let n in e){t[n]={};for(let r in e[n]){let i=e[n][r];if(Da(i))i.isRenderTargetTexture?(R(`UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms().`),t[n][r]=null):t[n][r]=i.clone();else if(Array.isArray(i)){if(Da(i[0])){let e=[];for(let t=0,n=i.length;t<n;t++)e[t]=i[t].clone();t[n][r]=e}else t[n][r]=i.slice()}else t[n][r]=i}}return t}function Ea(e){let t={};for(let n=0;n<e.length;n++){let r=Ta(e[n]);for(let e in r)t[e]=r[e]}return t}function Da(e){return e&&(e.isColor||e.isMatrix3||e.isMatrix4||e.isVector2||e.isVector3||e.isVector4||e.isTexture||e.isQuaternion)}function Oa(e){let t=[];for(let n=0;n<e.length;n++)t.push(e[n].clone());return t}function ka(e){let t=e.getRenderTarget();return t===null?e.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:Ut.workingColorSpace}var Aa={clone:Ta,merge:Ea},ja=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Ma=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,Na=class extends Kr{constructor(e){super(),this.isShaderMaterial=!0,this.type=`ShaderMaterial`,this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=ja,this.fragmentShader=Ma,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=Ta(e.uniforms),this.uniformsGroups=Oa(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this.defaultAttributeValues=Object.assign({},e.defaultAttributeValues),this.index0AttributeName=e.index0AttributeName,this.uniformsNeedUpdate=e.uniformsNeedUpdate,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let n in this.uniforms){let r=this.uniforms[n].value;r&&r.isTexture?t.uniforms[n]={type:`t`,value:r.toJSON(e).uuid}:r&&r.isColor?t.uniforms[n]={type:`c`,value:r.getHex()}:r&&r.isVector2?t.uniforms[n]={type:`v2`,value:r.toArray()}:r&&r.isVector3?t.uniforms[n]={type:`v3`,value:r.toArray()}:r&&r.isVector4?t.uniforms[n]={type:`v4`,value:r.toArray()}:r&&r.isMatrix3?t.uniforms[n]={type:`m3`,value:r.toArray()}:r&&r.isMatrix4?t.uniforms[n]={type:`m4`,value:r.toArray()}:t.uniforms[n]={value:r}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let n={};for(let e in this.extensions)this.extensions[e]===!0&&(n[e]=!0);return Object.keys(n).length>0&&(t.extensions=n),t}fromJSON(e,t){if(super.fromJSON(e,t),e.uniforms!==void 0)for(let n in e.uniforms){let r=e.uniforms[n];switch(this.uniforms[n]={},r.type){case`t`:this.uniforms[n].value=t[r.value]||null;break;case`c`:this.uniforms[n].value=new W().setHex(r.value);break;case`v2`:this.uniforms[n].value=new B().fromArray(r.value);break;case`v3`:this.uniforms[n].value=new V().fromArray(r.value);break;case`v4`:this.uniforms[n].value=new en().fromArray(r.value);break;case`m3`:this.uniforms[n].value=new H().fromArray(r.value);break;case`m4`:this.uniforms[n].value=new on().fromArray(r.value);break;default:this.uniforms[n].value=r.value}}if(e.defines!==void 0&&(this.defines=e.defines),e.vertexShader!==void 0&&(this.vertexShader=e.vertexShader),e.fragmentShader!==void 0&&(this.fragmentShader=e.fragmentShader),e.glslVersion!==void 0&&(this.glslVersion=e.glslVersion),e.extensions!==void 0)for(let t in e.extensions)this.extensions[t]=e.extensions[t];return e.lights!==void 0&&(this.lights=e.lights),e.clipping!==void 0&&(this.clipping=e.clipping),this}},Pa=class extends Na{constructor(e){super(e),this.isRawShaderMaterial=!0,this.type=`RawShaderMaterial`}},Fa=class extends Kr{constructor(e){super(),this.isMeshStandardMaterial=!0,this.type=`MeshStandardMaterial`,this.defines={STANDARD:``},this.color=new W(0xffffff),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new W(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new B(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new gn,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap=`round`,this.wireframeLinejoin=`round`,this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:``},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},Ia=class extends Kr{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type=`MeshDepthMaterial`,this.depthPacking=at,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},La=class extends Kr{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type=`MeshDistanceMaterial`,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function Ra(e,t){return!e||e.constructor===t?e:typeof t.BYTES_PER_ELEMENT==`number`?new t(e):Array.prototype.slice.call(e)}function za(e){return e!==void 0&&e.inTangents!==void 0&&e.outTangents!==void 0}var Ba=class{constructor(e,t,n,r){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=r===void 0?new t.constructor(n):r,this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,r=t[n],i=t[n-1];e:{t:{let a;n:{r:if(!(e<r)){for(let a=n+2;;){if(r===void 0){if(e<i)break r;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===a)break;if(i=r,r=t[++n],e<r)break t}a=t.length;break n}if(!(e>=i)){let o=t[1];e<o&&(n=2,i=o);for(let a=n-2;;){if(i===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===a)break;if(r=i,i=t[--n-1],e>=i)break t}a=n,n=0;break n}break e}for(;n<a;){let r=n+a>>>1;e<t[r]?a=r:n=r+1}if(r=t[n],i=t[n-1],i===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(r===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,i,r)}return this.interpolate_(n,i,e,r)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,r=this.valueSize,i=e*r;for(let e=0;e!==r;++e)t[e]=n[i+e];return t}interpolate_(){throw Error(`THREE.Interpolant: Call to abstract method.`)}intervalChanged_(){}},Va=class extends Ba{constructor(e,t,n,r){super(e,t,n,r),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:nt,endingEnd:nt}}intervalChanged_(e,t,n){let r=this.parameterPositions,i=e-2,a=e+1,o=r[i],s=r[a];if(o===void 0)switch(this.getSettings_().endingStart){case rt:i=e,o=2*t-n;break;case it:i=r.length-2,o=t+r[i]-r[i+1];break;default:i=e,o=n}if(s===void 0)switch(this.getSettings_().endingEnd){case rt:a=e,s=2*n-t;break;case it:a=1,s=n+r[1]-r[0];break;default:a=e-1,s=t}let c=(n-t)*.5,l=this.valueSize;this._weightPrev=c/(t-o),this._weightNext=c/(s-n),this._offsetPrev=i*l,this._offsetNext=a*l}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=this._offsetPrev,u=this._offsetNext,d=this._weightPrev,f=this._weightNext,p=(n-t)/(r-t),m=p*p,h=m*p,g=-d*h+2*d*m-d*p,_=(1+d)*h+(-1.5-2*d)*m+(-.5+d)*p+1,v=(-1-f)*h+(1.5+f)*m+.5*p,y=f*h-f*m;for(let e=0;e!==o;++e)i[e]=g*a[l+e]+_*a[c+e]+v*a[s+e]+y*a[u+e];return i}},Ha=class extends Ba{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=(n-t)/(r-t),u=1-l;for(let e=0;e!==o;++e)i[e]=a[c+e]*u+a[s+e]*l;return i}},Ua=class extends Ba{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e){return this.copySampleValue_(e-1)}},Wa=class extends Ba{interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=this.inTangents,u=this.outTangents;if(!l||!u){let e=(n-t)/(r-t),l=1-e;for(let t=0;t!==o;++t)i[t]=a[c+t]*l+a[s+t]*e;return i}let d=o*2,f=e-1;for(let p=0;p!==o;++p){let o=a[c+p],m=a[s+p],h=f*d+p*2,g=u[h],_=u[h+1],v=e*d+p*2,y=l[v],b=l[v+1],x=qa(n,t,g,y,r);i[p]=Ga(x,o,_,b,m)}return i}};function Ga(e,t,n,r,i){let a=1-e;return a*a*a*t+3*a*a*e*n+3*a*e*e*r+e*e*e*i}function Ka(e,t,n,r,i){let a=1-e;return 3*a*a*(n-t)+6*a*e*(r-n)+3*e*e*(i-r)}function qa(e,t,n,r,i){let a=(e-t)/(i-t);for(let o=0;o<8;o++){let o=Ga(a,t,n,r,i)-e;if(Math.abs(o)<1e-10)break;let s=Ka(a,t,n,r,i);if(Math.abs(s)<1e-10)break;a=Math.max(0,Math.min(1,a-o/s))}return a}var Ja=class{constructor(e,t,n,r){if(e===void 0)throw Error(`THREE.KeyframeTrack: track name is undefined`);if(t===void 0||t.length===0)throw Error(`THREE.KeyframeTrack: no keyframes in track named `+e);this.name=e,this.times=Ra(t,this.TimeBufferType),this.values=Ra(n,this.ValueBufferType),this.setInterpolation(r||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:Ra(e.times,Array),values:Ra(e.values,Array)};let t=e.getInterpolation();t!==e.DefaultInterpolation&&(n.interpolation=t),za(e.settings)&&(n.settings={inTangents:Ra(e.settings.inTangents,Array),outTangents:Ra(e.settings.outTangents,Array)})}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new Ua(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new Ha(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new Va(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodBezier(e){let t=new Wa(this.times,this.values,this.getValueSize(),e);return this.settings&&(t.inTangents=this.settings.inTangents,t.outTangents=this.settings.outTangents),t}setInterpolation(e){let t;switch(e){case Qe:t=this.InterpolantFactoryMethodDiscrete;break;case $e:t=this.InterpolantFactoryMethodLinear;break;case et:t=this.InterpolantFactoryMethodSmooth;break;case tt:t=this.InterpolantFactoryMethodBezier}if(t===void 0){let t=`unsupported interpolation for `+this.ValueTypeName+` keyframe track named `+this.name;if(this.createInterpolant===void 0){if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw Error(t)}return R(`KeyframeTrack:`,t),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return Qe;case this.InterpolantFactoryMethodLinear:return $e;case this.InterpolantFactoryMethodSmooth:return et;case this.InterpolantFactoryMethodBezier:return tt}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,r=t.length;n!==r;++n)t[n]+=e;za(this.settings)&&(Ya(this.settings.inTangents,e),Ya(this.settings.outTangents,e))}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,r=t.length;n!==r;++n)t[n]*=e;za(this.settings)&&(Xa(this.settings.inTangents,e),Xa(this.settings.outTangents,e))}return this}trim(e,t){let n=this.times,r=n.length,i=0,a=r-1;for(;i!==r&&n[i]<e;)++i;for(;a!==-1&&n[a]>t;)--a;if(++a,i!==0||a!==r){i>=a&&(a=Math.max(a,1),i=a-1);let e=this.getValueSize();this.times=n.slice(i,a),this.values=this.values.slice(i*e,a*e)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(z(`KeyframeTrack: Invalid value size in track.`,this),e=!1);let n=this.times,r=this.values,i=n.length;i===0&&(z(`KeyframeTrack: Track is empty.`,this),e=!1);let a=null;for(let t=0;t!==i;t++){let r=n[t];if(typeof r==`number`&&isNaN(r)){z(`KeyframeTrack: Time is not a valid number.`,this,t,r),e=!1;break}if(a!==null&&a>r){z(`KeyframeTrack: Out of order keys.`,this,t,r,a),e=!1;break}a=r}if(r!==void 0&&ht(r))for(let t=0,n=r.length;t!==n;++t){let n=r[t];if(isNaN(n)){z(`KeyframeTrack: Value is not a valid number.`,this,t,n),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),r=this.getInterpolation()===et,i=e.length-1,a=1;for(let o=1;o<i;++o){let i=!1,s=e[o];if(s!==e[o+1]&&(o!==1||s!==e[0])){if(r)i=!0;else{let e=o*n,r=e-n,a=e+n;for(let o=0;o!==n;++o){let n=t[e+o];if(n!==t[r+o]||n!==t[a+o]){i=!0;break}}}}if(i){if(o!==a){e[a]=e[o];let r=o*n,i=a*n;for(let e=0;e!==n;++e)t[i+e]=t[r+e]}++a}}if(i>0){e[a]=e[i];for(let e=i*n,r=a*n,o=0;o!==n;++o)t[r+o]=t[e+o];++a}return a===e.length?(this.times=e,this.values=t):(this.times=e.slice(0,a),this.values=t.slice(0,a*n)),this}clone(){let e=this.times.slice(),t=this.values.slice(),n=new this.constructor(this.name,e,t);return n.createInterpolant=this.createInterpolant,za(this.settings)&&(n.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),n}};function Ya(e,t){for(let n=0,r=e.length;n!==r;n+=2)e[n]+=t}function Xa(e,t){for(let n=0,r=e.length;n!==r;n+=2)e[n]*=t}Ja.prototype.ValueTypeName=``,Ja.prototype.TimeBufferType=Float32Array,Ja.prototype.ValueBufferType=Float32Array,Ja.prototype.DefaultInterpolation=$e;var Za=class extends Ja{constructor(e,t,n){super(e,t,n)}};Za.prototype.ValueTypeName=`bool`,Za.prototype.ValueBufferType=Array,Za.prototype.DefaultInterpolation=Qe,Za.prototype.InterpolantFactoryMethodLinear=void 0,Za.prototype.InterpolantFactoryMethodSmooth=void 0;var Qa=class extends Ja{constructor(e,t,n,r){super(e,t,n,r)}};Qa.prototype.ValueTypeName=`color`;var $a=class extends Ja{constructor(e,t,n,r){super(e,t,n,r)}};$a.prototype.ValueTypeName=`number`;var eo=class extends Ba{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=(n-t)/(r-t),c=e*o;for(let e=c+o;c!==e;c+=4)It.slerpFlat(i,0,a,c-o,a,c,s);return i}},to=class extends Ja{constructor(e,t,n,r){super(e,t,n,r)}InterpolantFactoryMethodLinear(e){return new eo(this.times,this.values,this.getValueSize(),e)}};to.prototype.ValueTypeName=`quaternion`,to.prototype.InterpolantFactoryMethodSmooth=void 0;var no=class extends Ja{constructor(e,t,n){super(e,t,n)}};no.prototype.ValueTypeName=`string`,no.prototype.ValueBufferType=Array,no.prototype.DefaultInterpolation=Qe,no.prototype.InterpolantFactoryMethodLinear=void 0,no.prototype.InterpolantFactoryMethodSmooth=void 0;var ro=class extends Ja{constructor(e,t,n,r){super(e,t,n,r)}};ro.prototype.ValueTypeName=`vector`;var io=class extends Nn{static registerNode(e){this.prototype._lightNode=e}constructor(e,t=1){super(),this.isLight=!0,this.type=`Light`,this.color=new W(e),this.intensity=t}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,t}},ao=class extends io{constructor(e,t,n){super(e,n),this.isHemisphereLight=!0,this.type=`HemisphereLight`,this.position.copy(Nn.DEFAULT_UP),this.updateMatrix(),this.groundColor=new W(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}toJSON(e){let t=super.toJSON(e);return t.object.groundColor=this.groundColor.getHex(),t}},oo=new on,so=new V,co=new V,lo=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.biasNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new B(512,512),this.mapType=j,this.map=null,this.mapPass=null,this.matrix=new on,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Vi,this._frameExtents=new B(1,1),this._viewportCount=1,this._viewports=[new en(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera;so.setFromMatrixPosition(e.matrixWorld),t.position.copy(so),co.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(co),t.updateMatrixWorld(),this._updateMatrix(t,this.matrix,this._frustum)}_updateMatrix(e,t,n,r){oo.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),n.setFromProjectionMatrix(oo,e.coordinateSystem,e.reversedDepth);let i=this._frameExtents,a=r?r.z/i.x:1,o=r?r.w/i.y:1,s=r?r.x/i.x:0,c=r?r.y/i.y:0;e.coordinateSystem===2001||e.reversedDepth?t.set(.5*a,0,0,.5*a+s,0,.5*o,0,.5*o+c,0,0,1,0,0,0,0,1):t.set(.5*a,0,0,.5*a+s,0,.5*o,0,.5*o+c,0,0,.5,.5,0,0,0,1),t.multiply(oo)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this.mapType=e.mapType,this.biasNode=e.biasNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return e.intensity=this.intensity,e.bias=this.bias,e.normalBias=this.normalBias,e.radius=this.radius,e.blurSamples=this.blurSamples,e.mapSize=this.mapSize.toArray(),e.mapType=this.mapType,e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}},uo=new V,fo=new It,po=new V,mo=class extends Nn{constructor(){super(),this.isCamera=!0,this.type=`Camera`,this.matrixWorldInverse=new on,this.projectionMatrix=new on,this.projectionMatrixInverse=new on,this.coordinateSystem=pt,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorld.decompose(uo,fo,po),po.x===1&&po.y===1&&po.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(uo,fo,po.set(1,1,1)).invert()}updateWorldMatrix(e,t,n=!1){super.updateWorldMatrix(e,t,n),this.matrixWorld.decompose(uo,fo,po),po.x===1&&po.y===1&&po.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(uo,fo,po.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}},ho=new V,go=new B,_o=new B,vo=class extends mo{constructor(e=50,t=1,n=.1,r=2e3){super(),this.isPerspectiveCamera=!0,this.type=`PerspectiveCamera`,this.fov=e,this.zoom=1,this.near=n,this.far=r,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=Dt*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(Et*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return Dt*2*Math.atan(Math.tan(Et*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){ho.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(ho.x,ho.y).multiplyScalar(-e/ho.z),ho.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(ho.x,ho.y).multiplyScalar(-e/ho.z)}getViewSize(e,t){return this.getViewBounds(e,go,_o),t.subVectors(_o,go)}setViewOffset(e,t,n,r,i,a){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=r,this.view.width=i,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(Et*.5*this.fov)/this.zoom,n=2*t,r=this.aspect*n,i=-.5*r,a=this.view;if(this.view!==null&&this.view.enabled){let e=a.fullWidth,o=a.fullHeight;i+=a.offsetX*r/e,t-=a.offsetY*n/o,r*=a.width/e,n*=a.height/o}let o=this.filmOffset;o!==0&&(i+=e*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(i,i+r,t,t-n,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}},yo=class extends lo{constructor(){super(new vo(50,1,.5,500)),this.isSpotLightShadow=!0,this.focus=1,this.aspect=1}updateMatrices(e){let t=this.camera,n=Dt*2*e.angle*this.focus,r=this.mapSize.width/this.mapSize.height*this.aspect,i=e.distance||t.far;(n!==t.fov||r!==t.aspect||i!==t.far)&&(t.fov=n,t.aspect=r,t.far=i,t.updateProjectionMatrix()),super.updateMatrices(e)}copy(e){return super.copy(e),this.focus=e.focus,this.aspect=e.aspect,this}toJSON(){let e=super.toJSON();return e.focus=this.focus,e.aspect=this.aspect,e}},bo=class extends io{constructor(e,t,n=0,r=Math.PI/3,i=0,a=2){super(e,t),this.isSpotLight=!0,this.type=`SpotLight`,this.position.copy(Nn.DEFAULT_UP),this.updateMatrix(),this.target=new Nn,this.distance=n,this.angle=r,this.penumbra=i,this.decay=a,this.map=null,this.shadow=new yo}get power(){return this.intensity*Math.PI}set power(e){this.intensity=e/Math.PI}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.angle=e.angle,this.penumbra=e.penumbra,this.decay=e.decay,this.target=e.target.clone(),this.map=e.map,this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.distance=this.distance,t.object.angle=this.angle,t.object.decay=this.decay,t.object.penumbra=this.penumbra,t.object.target=this.target.uuid,this.map&&this.map.isTexture&&(t.object.map=this.map.toJSON(e).uuid),t.object.shadow=this.shadow.toJSON(),t}},xo=class extends lo{constructor(){super(new vo(90,1,.5,500)),this.isPointLightShadow=!0}},So=class extends io{constructor(e,t,n=0,r=2){super(e,t),this.isPointLight=!0,this.type=`PointLight`,this.distance=n,this.decay=r,this.shadow=new xo}get power(){return this.intensity*4*Math.PI}set power(e){this.intensity=e/(4*Math.PI)}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.decay=e.decay,this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.distance=this.distance,t.object.decay=this.decay,t.object.shadow=this.shadow.toJSON(),t}},Co=class extends mo{constructor(e=-1,t=1,n=1,r=-1,i=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type=`OrthographicCamera`,this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=r,this.near=i,this.far=a,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,r,i,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=r,this.view.width=i,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,r=(this.top+this.bottom)/2,i=n-e,a=n+e,o=r+t,s=r-t;if(this.view!==null&&this.view.enabled){let e=(this.right-this.left)/this.view.fullWidth/this.zoom,t=(this.top-this.bottom)/this.view.fullHeight/this.zoom;i+=e*this.view.offsetX,a=i+e*this.view.width,o-=t*this.view.offsetY,s=o-t*this.view.height}this.projectionMatrix.makeOrthographic(i,a,o,s,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},wo=class extends Ir{constructor(){super(),this.isInstancedBufferGeometry=!0,this.type=`InstancedBufferGeometry`,this.instanceCount=1/0}copy(e){return super.copy(e),this.instanceCount=e.instanceCount,this}toJSON(){let e=super.toJSON();return e.instanceCount=this.instanceCount,e.isInstancedBufferGeometry=!0,e}},To=-90,Eo=1,Do=class extends Nn{constructor(e,t,n){super(),this.type=`CubeCamera`,this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let r=new vo(To,Eo,e,t);r.layers=this.layers,this.add(r);let i=new vo(To,Eo,e,t);i.layers=this.layers,this.add(i);let a=new vo(To,Eo,e,t);a.layers=this.layers,this.add(a);let o=new vo(To,Eo,e,t);o.layers=this.layers,this.add(o);let s=new vo(To,Eo,e,t);s.layers=this.layers,this.add(s);let c=new vo(To,Eo,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[n,r,i,a,o,s]=t;for(let e of t)this.remove(e);if(e===2e3)n.up.set(0,1,0),n.lookAt(1,0,0),r.up.set(0,1,0),r.lookAt(-1,0,0),i.up.set(0,0,-1),i.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),s.up.set(0,1,0),s.lookAt(0,0,-1);else if(e===2001)n.up.set(0,-1,0),n.lookAt(-1,0,0),r.up.set(0,-1,0),r.lookAt(1,0,0),i.up.set(0,0,1),i.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),s.up.set(0,-1,0),s.lookAt(0,0,-1);else throw Error(`THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: `+e);for(let e of t)this.add(e),e.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:r}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[i,a,o,s,c,l]=this.children,u=e.getRenderTarget(),d=e.getActiveCubeFace(),f=e.getActiveMipmapLevel(),p=e.xr.enabled;e.xr.enabled=!1;let m=n.texture.mipmapsAutoUpdate;n.texture.mipmapsAutoUpdate=!1;let h=!1;h=e.isWebGLRenderer===!0?e.state.buffers.depth.getReversed():e.reversedDepthBuffer,e.setRenderTarget(n,0,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,i),e.setRenderTarget(n,1,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,a),e.setRenderTarget(n,2,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,o),e.setRenderTarget(n,3,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,s),e.setRenderTarget(n,4,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,c),n.texture.mipmapsAutoUpdate=m,e.setRenderTarget(n,5,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,l),e.setRenderTarget(u,d,f),e.xr.enabled=p,n.texture.needsPMREMUpdate=!0}},Oo=class extends vo{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e,this.perCameraFrustumCulled=!1}},ko=class{constructor(){this._previousTime=0,this._currentTime=0,this._startTime=performance.now(),this._delta=0,this._elapsed=0,this._timescale=1,this._document=null,this._pageVisibilityHandler=null}connect(e){this._document=e,e.hidden!==void 0&&(this._pageVisibilityHandler=Ao.bind(this),e.addEventListener(`visibilitychange`,this._pageVisibilityHandler,!1))}disconnect(){this._pageVisibilityHandler!==null&&(this._document.removeEventListener(`visibilitychange`,this._pageVisibilityHandler),this._pageVisibilityHandler=null),this._document=null}getDelta(){return this._delta/1e3}getElapsed(){return this._elapsed/1e3}getTimescale(){return this._timescale}setTimescale(e){return this._timescale=e,this}reset(){return this._currentTime=performance.now()-this._startTime,this}dispose(){this.disconnect()}update(e){return this._pageVisibilityHandler!==null&&this._document.hidden===!0?this._delta=0:(this._previousTime=this._currentTime,this._currentTime=(e===void 0?performance.now():e)-this._startTime,this._delta=(this._currentTime-this._previousTime)*this._timescale,this._elapsed+=this._delta),this}};function Ao(){this._document.hidden===!1&&this.reset()}var jo=`\\[\\]\\.:\\/`,Mo=RegExp(`[\\[\\]\\.:\\/]`,`g`),No=`[^\\[\\]\\.:\\/]`,Po=`[^`+jo.replace(`\\.`,``)+`]`,Fo=`((?:WC+[\\/:])*)`.replace(`WC`,No),Io=`(WCOD+)?`.replace(`WCOD`,Po),Lo=`(?:\\.(WC+)(?:\\[(.+)\\])?)?`.replace(`WC`,No),Ro=`\\.(WC+)(?:\\[(.+)\\])?`.replace(`WC`,No),zo=RegExp(`^`+Fo+Io+Lo+Ro+`$`),Bo=[`material`,`materials`,`bones`,`map`],Vo=class{constructor(e,t,n){let r=n||Ho.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,r)}getValue(e,t){this.bind();let n=this._targetGroup.nCachedObjects_,r=this._bindings[n];r!==void 0&&r.getValue(e,t)}setValue(e,t){let n=this._bindings;for(let r=this._targetGroup.nCachedObjects_,i=n.length;r!==i;++r)n[r].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].unbind()}},Ho=class e{constructor(t,n,r){this.path=n,this.parsedPath=r||e.parseTrackName(n),this.node=e.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,n,r){return t&&t.isAnimationObjectGroup?new e.Composite(t,n,r):new e(t,n,r)}static sanitizeNodeName(e){return e.replace(/\s/g,`_`).replace(Mo,``)}static parseTrackName(e){let t=zo.exec(e);if(t===null)throw Error(`THREE.PropertyBinding: Cannot parse trackName: `+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},r=n.nodeName&&n.nodeName.lastIndexOf(`.`);if(r!==void 0&&r!==-1){let e=n.nodeName.substring(r+1);Bo.indexOf(e)!==-1&&(n.nodeName=n.nodeName.substring(0,r),n.objectName=e)}if(n.propertyName===null||n.propertyName.length===0)throw Error(`THREE.PropertyBinding: can not parse propertyName from trackName: `+e);return n}static findNode(e,t){if(t===void 0||t===``||t===`.`||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(e){for(let r=0;r<e.length;r++){let i=e[r];if(i.name===t||i.uuid===t)return i;let a=n(i.children);if(a)return a}return null},r=n(e.children);if(r)return r}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)e[t++]=n[r]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let t=this.node,n=this.parsedPath,r=n.objectName,i=n.propertyName,a=n.propertyIndex;if(t||(t=e.findNode(this.rootNode,n.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){R(`PropertyBinding: No target node found for track: `+this.path+`.`);return}if(r){let e=n.objectIndex;switch(r){case`materials`:if(!t.material){z(`PropertyBinding: Can not bind to material as node does not have a material.`,this);return}if(!t.material.materials){z(`PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.`,this);return}t=t.material.materials;break;case`bones`:if(!t.skeleton){z(`PropertyBinding: Can not bind to bones as node does not have a skeleton.`,this);return}t=t.skeleton.bones;for(let n=0;n<t.length;n++)if(t[n].name===e){e=n;break}break;case`map`:if(`map`in t){t=t.map;break}if(!t.material){z(`PropertyBinding: Can not bind to material as node does not have a material.`,this);return}if(!t.material.map){z(`PropertyBinding: Can not bind to material.map as node.material does not have a map.`,this);return}t=t.material.map;break;default:if(t[r]===void 0){z(`PropertyBinding: Can not bind to objectName of node undefined.`,this);return}t=t[r]}if(e!==void 0){if(t[e]===void 0){z(`PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.`,this,t);return}t=t[e]}}let o=t[i];if(o===void 0){z(`PropertyBinding: Trying to update property for track: `+n.nodeName+`.`+i+` but it wasn't found.`,t);return}let s=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?s=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(s=this.Versioning.MatrixWorldNeedsUpdate);let c=this.BindingType.Direct;if(a!==void 0){if(i===`morphTargetInfluences`){if(!t.geometry){z(`PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.`,this);return}if(!t.geometry.morphAttributes){z(`PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.`,this);return}t.morphTargetDictionary[a]!==void 0&&(a=t.morphTargetDictionary[a])}c=this.BindingType.ArrayElement,this.resolvedProperty=o,this.propertyIndex=a}else o.fromArray!==void 0&&o.toArray!==void 0?(c=this.BindingType.HasFromToArray,this.resolvedProperty=o):Array.isArray(o)?(c=this.BindingType.EntireArray,this.resolvedProperty=o):this.propertyName=i;this.getValue=this.GetterByBindingType[c],this.setValue=this.SetterByBindingTypeAndVersioning[c][s]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};Ho.Composite=Vo,Ho.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3},Ho.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2},Ho.prototype.GetterByBindingType=[Ho.prototype._getValue_direct,Ho.prototype._getValue_array,Ho.prototype._getValue_arrayElement,Ho.prototype._getValue_toArray],Ho.prototype.SetterByBindingTypeAndVersioning=[[Ho.prototype._setValue_direct,Ho.prototype._setValue_direct_setNeedsUpdate,Ho.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[Ho.prototype._setValue_array,Ho.prototype._setValue_array_setNeedsUpdate,Ho.prototype._setValue_array_setMatrixWorldNeedsUpdate],[Ho.prototype._setValue_arrayElement,Ho.prototype._setValue_arrayElement_setNeedsUpdate,Ho.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[Ho.prototype._setValue_fromArray,Ho.prototype._setValue_fromArray_setNeedsUpdate,Ho.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]],class{static{this.prototype.isMatrix2=!0}constructor(e,t,n,r){this.elements=[1,0,0,1],e!==void 0&&this.set(e,t,n,r)}identity(){return this.set(1,0,0,1),this}fromArray(e,t=0){for(let n=0;n<4;n++)this.elements[n]=e[n+t];return this}set(e,t,n,r){let i=this.elements;return i[0]=e,i[2]=t,i[1]=n,i[3]=r,this}};function Uo(e,t,n,r){let i=Wo(r);switch(n){case le:return e*t;case me:case he:return e*t/i.components*i.byteLength;case ge:case _e:return e*t*2/i.components*i.byteLength;case ue:return e*t*3/i.components*i.byteLength;case de:case ve:return e*t*4/i.components*i.byteLength;case ye:case be:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*8;case xe:case Se:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*16;case we:case Ee:return Math.max(e,16)*Math.max(t,8)/4;case Ce:case Te:return Math.max(e,8)*Math.max(t,8)/2;case De:case Oe:case Ae:case je:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*8;case ke:case Me:case Ne:case Pe:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*16;case F:return Math.floor((e+4)/5)*Math.floor((t+3)/4)*16;case Fe:return Math.floor((e+4)/5)*Math.floor((t+4)/5)*16;case Ie:return Math.floor((e+5)/6)*Math.floor((t+4)/5)*16;case Le:return Math.floor((e+5)/6)*Math.floor((t+5)/6)*16;case I:return Math.floor((e+7)/8)*Math.floor((t+4)/5)*16;case Re:return Math.floor((e+7)/8)*Math.floor((t+5)/6)*16;case L:return Math.floor((e+7)/8)*Math.floor((t+7)/8)*16;case ze:return Math.floor((e+9)/10)*Math.floor((t+4)/5)*16;case Be:return Math.floor((e+9)/10)*Math.floor((t+5)/6)*16;case Ve:return Math.floor((e+9)/10)*Math.floor((t+7)/8)*16;case He:return Math.floor((e+9)/10)*Math.floor((t+9)/10)*16;case Ue:return Math.floor((e+11)/12)*Math.floor((t+9)/10)*16;case We:return Math.floor((e+11)/12)*Math.floor((t+11)/12)*16;case Ge:case Ke:case qe:return Math.ceil(e/4)*Math.ceil(t/4)*16;case Je:case Ye:return Math.ceil(e/4)*Math.ceil(t/4)*8;case Xe:case Ze:return Math.ceil(e/4)*Math.ceil(t/4)*16}throw Error(`Unable to determine texture byte length for ${n} format.`)}function Wo(e){switch(e){case j:case M:return{byteLength:1,components:1};case te:case ee:case re:return{byteLength:2,components:1};case ie:case ae:return{byteLength:2,components:4};case N:case ne:case P:return{byteLength:4,components:1};case se:case ce:return{byteLength:4,components:3}}throw Error(`THREE.TextureUtils: Unknown texture type ${e}.`)}typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`register`,{detail:{revision:`187`}})),typeof window<`u`&&(window.__THREE__?R(`WARNING: Multiple instances of Three.js being imported.`):window.__THREE__=`187`);function Go(){let e=null,t=!1,n=null,r=null;function i(t,a){r=e.requestAnimationFrame(i),n(t,a)}return{start:function(){t!==!0&&n!==null&&e!==null&&(r=e.requestAnimationFrame(i),t=!0)},stop:function(){e!==null&&e.cancelAnimationFrame(r),t=!1},setAnimationLoop:function(e){n=e},setContext:function(t){e=t}}}function Ko(e){let t=new WeakMap;function n(t,n){let r=t.array,i=t.usage,a=r.byteLength,o=e.createBuffer();e.bindBuffer(n,o),e.bufferData(n,r,i),t.onUploadCallback();let s;if(r instanceof Float32Array)s=e.FLOAT;else if(typeof Float16Array<`u`&&r instanceof Float16Array)s=e.HALF_FLOAT;else if(r instanceof Uint16Array)s=t.isFloat16BufferAttribute?e.HALF_FLOAT:e.UNSIGNED_SHORT;else if(r instanceof Int16Array)s=e.SHORT;else if(r instanceof Uint32Array)s=e.UNSIGNED_INT;else if(r instanceof Int32Array)s=e.INT;else if(r instanceof Int8Array)s=e.BYTE;else if(r instanceof Uint8Array)s=e.UNSIGNED_BYTE;else if(r instanceof Uint8ClampedArray)s=e.UNSIGNED_BYTE;else throw Error(`THREE.WebGLAttributes: Unsupported buffer data format: `+r);return{buffer:o,type:s,bytesPerElement:r.BYTES_PER_ELEMENT,version:t.version,size:a}}function r(t,n,r){let i=n.array,a=n.updateRanges;if(e.bindBuffer(r,t),a.length===0)e.bufferSubData(r,0,i);else{a.sort((e,t)=>e.start-t.start);let t=0;for(let e=1;e<a.length;e++){let n=a[t],r=a[e];r.start<=n.start+n.count+1?n.count=Math.max(n.count,r.start+r.count-n.start):(++t,a[t]=r)}a.length=t+1;for(let t=0,n=a.length;t<n;t++){let n=a[t];e.bufferSubData(r,n.start*i.BYTES_PER_ELEMENT,i,n.start,n.count)}n.clearUpdateRanges()}n.onUploadCallback()}function i(e){return e.isInterleavedBufferAttribute&&(e=e.data),t.get(e)}function a(n){n.isInterleavedBufferAttribute&&(n=n.data);let r=t.get(n);r&&(e.deleteBuffer(r.buffer),t.delete(n))}function o(e,i){if(e.isInterleavedBufferAttribute&&(e=e.data),e.isGLBufferAttribute){let n=t.get(e);(!n||n.version<e.version)&&t.set(e,{buffer:e.buffer,type:e.type,bytesPerElement:e.elementSize,version:e.version});return}let a=t.get(e);if(a===void 0)t.set(e,n(e,i));else if(a.version<e.version){if(a.size!==e.array.byteLength)throw Error(`THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.`);r(a.buffer,e,i),a.version=e.version}}return{get:i,remove:a,update:o}}var q={alphahash_fragment:`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,alphahash_pars_fragment:`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,alphamap_fragment:`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,alphamap_pars_fragment:`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,alphatest_fragment:`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,alphatest_pars_fragment:`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,aomap_fragment:`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,aomap_pars_fragment:`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,batching_pars_vertex:`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,batching_vertex:`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,begin_vertex:`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,beginnormal_vertex:`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,bsdfs:`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,iridescence_fragment:`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,bumpmap_pars_fragment:`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,clipping_planes_fragment:`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,clipping_planes_pars_fragment:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,clipping_planes_pars_vertex:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,clipping_planes_vertex:`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,color_fragment:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,color_pars_fragment:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,color_pars_vertex:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,color_vertex:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,common:`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,defaultnormal_vertex:`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,displacementmap_pars_vertex:`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,displacementmap_vertex:`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,emissivemap_fragment:`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,emissivemap_pars_fragment:`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,colorspace_fragment:`gl_FragColor = linearToOutputTexel( gl_FragColor );`,colorspace_pars_fragment:`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,envmap_fragment:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,envmap_common_pars_fragment:`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,envmap_pars_fragment:`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,envmap_pars_vertex:`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,envmap_physical_pars_fragment:`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,envmap_vertex:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,fog_vertex:`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,fog_pars_vertex:`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,fog_fragment:`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,fog_pars_fragment:`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,gradientmap_pars_fragment:`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,lightmap_pars_fragment:`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,lights_lambert_fragment:`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,lights_lambert_pars_fragment:`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,lights_pars_begin:`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif
#include <lightprobes_pars_fragment>`,lights_toon_fragment:`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,lights_toon_pars_fragment:`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,lights_phong_fragment:`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,lights_phong_pars_fragment:`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,lights_physical_fragment:`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,lights_physical_pars_fragment:`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuse = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness ) * ( 1.0 - totalScatteringDielectric );
	#else
		vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	#endif
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,lights_fragment_begin:`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,lights_fragment_maps:`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,lights_fragment_end:`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,lightprobes_pars_fragment:`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5;
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,logdepthbuf_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,logdepthbuf_pars_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_pars_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,map_fragment:`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,map_pars_fragment:`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,map_particle_fragment:`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,map_particle_pars_fragment:`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,metalnessmap_fragment:`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,metalnessmap_pars_fragment:`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,morphinstance_vertex:`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,morphcolor_vertex:`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,morphnormal_vertex:`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,morphtarget_pars_vertex:`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,morphtarget_vertex:`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,normal_fragment_begin:`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,normal_fragment_maps:`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,normal_pars_fragment:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_pars_vertex:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_vertex:`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,normalmap_pars_fragment:`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,clearcoat_normal_fragment_begin:`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,clearcoat_normal_fragment_maps:`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,clearcoat_pars_fragment:`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,iridescence_pars_fragment:`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,opaque_fragment:`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,packing:`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,premultiplied_alpha_fragment:`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,project_vertex:`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,dithering_fragment:`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,dithering_pars_fragment:`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,roughnessmap_fragment:`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,roughnessmap_pars_fragment:`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,shadowmap_pars_fragment:`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,shadowmap_pars_vertex:`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,shadowmap_vertex:`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,shadowmask_pars_fragment:`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,skinbase_vertex:`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,skinning_pars_vertex:`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,skinning_vertex:`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,skinnormal_vertex:`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,specularmap_fragment:`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,specularmap_pars_fragment:`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,tonemapping_fragment:`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,tonemapping_pars_fragment:`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,transmission_fragment:`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,transmission_pars_fragment:`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,uv_pars_fragment:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_pars_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,worldpos_vertex:`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,background_vert:`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,background_frag:`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,backgroundCube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,backgroundCube_frag:`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,cube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,cube_frag:`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,depth_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,depth_frag:`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,distance_vert:`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,distance_frag:`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,equirect_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,equirect_frag:`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,linedashed_vert:`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,linedashed_frag:`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,meshbasic_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,meshbasic_frag:`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshlambert_vert:`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshlambert_frag:`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshmatcap_vert:`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,meshmatcap_frag:`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshnormal_vert:`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,meshnormal_frag:`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,meshphong_vert:`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshphong_frag:`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshphysical_vert:`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,meshphysical_frag:`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshtoon_vert:`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshtoon_frag:`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,points_vert:`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,points_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,shadow_vert:`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,shadow_frag:`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,sprite_vert:`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,sprite_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`},J={common:{diffuse:{value:new W(0xffffff)},opacity:{value:1},map:{value:null},mapTransform:{value:new H},alphaMap:{value:null},alphaMapTransform:{value:new H},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new H}},envmap:{envMap:{value:null},envMapRotation:{value:new H},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new H}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new H}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new H},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new H},normalScale:{value:new B(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new H},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new H}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new H}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new H}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new W(0xffffff)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]}},points:{diffuse:{value:new W(0xffffff)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new H},alphaTest:{value:0},uvTransform:{value:new H}},sprite:{diffuse:{value:new W(0xffffff)},opacity:{value:1},center:{value:new B(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new H},alphaMap:{value:null},alphaMapTransform:{value:new H},alphaTest:{value:0}}},qo={basic:{uniforms:Ea([J.common,J.specularmap,J.envmap,J.aomap,J.lightmap,J.fog]),vertexShader:q.meshbasic_vert,fragmentShader:q.meshbasic_frag},lambert:{uniforms:Ea([J.common,J.specularmap,J.envmap,J.aomap,J.lightmap,J.emissivemap,J.bumpmap,J.normalmap,J.displacementmap,J.fog,J.lights,{emissive:{value:new W(0)},envMapIntensity:{value:1}}]),vertexShader:q.meshlambert_vert,fragmentShader:q.meshlambert_frag},phong:{uniforms:Ea([J.common,J.specularmap,J.envmap,J.aomap,J.lightmap,J.emissivemap,J.bumpmap,J.normalmap,J.displacementmap,J.fog,J.lights,{emissive:{value:new W(0)},specular:{value:new W(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:q.meshphong_vert,fragmentShader:q.meshphong_frag},standard:{uniforms:Ea([J.common,J.envmap,J.aomap,J.lightmap,J.emissivemap,J.bumpmap,J.normalmap,J.displacementmap,J.roughnessmap,J.metalnessmap,J.fog,J.lights,{emissive:{value:new W(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:q.meshphysical_vert,fragmentShader:q.meshphysical_frag},toon:{uniforms:Ea([J.common,J.aomap,J.lightmap,J.emissivemap,J.bumpmap,J.normalmap,J.displacementmap,J.gradientmap,J.fog,J.lights,{emissive:{value:new W(0)}}]),vertexShader:q.meshtoon_vert,fragmentShader:q.meshtoon_frag},matcap:{uniforms:Ea([J.common,J.bumpmap,J.normalmap,J.displacementmap,J.fog,{matcap:{value:null}}]),vertexShader:q.meshmatcap_vert,fragmentShader:q.meshmatcap_frag},points:{uniforms:Ea([J.points,J.fog]),vertexShader:q.points_vert,fragmentShader:q.points_frag},dashed:{uniforms:Ea([J.common,J.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:q.linedashed_vert,fragmentShader:q.linedashed_frag},depth:{uniforms:Ea([J.common,J.displacementmap]),vertexShader:q.depth_vert,fragmentShader:q.depth_frag},normal:{uniforms:Ea([J.common,J.bumpmap,J.normalmap,J.displacementmap,{opacity:{value:1}}]),vertexShader:q.meshnormal_vert,fragmentShader:q.meshnormal_frag},sprite:{uniforms:Ea([J.sprite,J.fog]),vertexShader:q.sprite_vert,fragmentShader:q.sprite_frag},background:{uniforms:{uvTransform:{value:new H},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:q.background_vert,fragmentShader:q.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new H}},vertexShader:q.backgroundCube_vert,fragmentShader:q.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:q.cube_vert,fragmentShader:q.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:q.equirect_vert,fragmentShader:q.equirect_frag},distance:{uniforms:Ea([J.common,J.displacementmap,{referencePosition:{value:new V},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:q.distance_vert,fragmentShader:q.distance_frag},shadow:{uniforms:Ea([J.lights,J.fog,{color:{value:new W(0)},opacity:{value:1}}]),vertexShader:q.shadow_vert,fragmentShader:q.shadow_frag}};qo.physical={uniforms:Ea([qo.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new H},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new H},clearcoatNormalScale:{value:new B(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new H},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new H},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new H},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new H},sheen:{value:0},sheenColor:{value:new W(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new H},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new H},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new H},transmissionSamplerSize:{value:new B},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new H},attenuationDistance:{value:0},attenuationColor:{value:new W(0)},specularColor:{value:new W(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new H},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new H},anisotropyVector:{value:new B},anisotropyMap:{value:null},anisotropyMapTransform:{value:new H}}]),vertexShader:q.meshphysical_vert,fragmentShader:q.meshphysical_frag};var Jo={r:0,b:0,g:0},Yo=new on,Xo=new H;Xo.set(-1,0,0,0,1,0,0,0,1);function Zo(e,t,n,r,i,a){let o=new W(0),s=i===!0?0:1,c,l,u=null,d=0,f=null;function p(e){let n=e.isScene===!0?e.background:null;if(n&&n.isTexture){let r=e.backgroundBlurriness>0;n=t.get(n,r)}return n}function m(t){let r=!1,i=p(t);i===null?g(o,s):i&&i.isColor&&(g(i,1),r=!0);let c=e.xr.getEnvironmentBlendMode();c===`additive`?n.buffers.color.setClear(0,0,0,1,a):c===`alpha-blend`&&n.buffers.color.setClear(0,0,0,0,a),(e.autoClear||r)&&(n.buffers.depth.setTest(!0),n.buffers.depth.setMask(!0),n.buffers.color.setMask(!0),e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil))}function h(t,n){let i=p(n);i&&i.isCubeTexture?(l===void 0&&(l=new G(new K(1,1,1),new Na({name:`BackgroundCubeMaterial`,uniforms:Ta(qo.backgroundCube.uniforms),vertexShader:qo.backgroundCube.vertexShader,fragmentShader:qo.backgroundCube.fragmentShader,side:1,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute(`normal`),l.geometry.deleteAttribute(`uv`),l.onBeforeRender=function(e,t,n){this.matrixWorld.copyPosition(n.matrixWorld)},Object.defineProperty(l.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),r.update(l)),l.material.uniforms.envMap.value=i,l.material.uniforms.backgroundBlurriness.value=n.backgroundBlurriness,l.material.uniforms.backgroundIntensity.value=n.backgroundIntensity,l.material.uniforms.backgroundRotation.value.setFromMatrix4(Yo.makeRotationFromEuler(n.backgroundRotation)).transpose(),i.isRenderTargetTexture===!1&&l.material.uniforms.backgroundRotation.value.premultiply(Xo),l.material.toneMapped=Ut.getTransfer(i.colorSpace)!==lt,(u!==i||d!==i.version||f!==e.toneMapping)&&(l.material.needsUpdate=!0,u=i,d=i.version,f=e.toneMapping),l.layers.enableAll(),t.unshift(l,l.geometry,l.material,0,0,null)):i&&i.isTexture&&(c===void 0&&(c=new G(new xa(2,2),new Na({name:`BackgroundMaterial`,uniforms:Ta(qo.background.uniforms),vertexShader:qo.background.vertexShader,fragmentShader:qo.background.fragmentShader,side:0,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute(`normal`),Object.defineProperty(c.material,"map",{get:function(){return this.uniforms.t2D.value}}),r.update(c)),c.material.uniforms.t2D.value=i,c.material.uniforms.backgroundIntensity.value=n.backgroundIntensity,c.material.toneMapped=Ut.getTransfer(i.colorSpace)!==lt,i.matrixAutoUpdate===!0&&i.updateMatrix(),c.material.uniforms.uvTransform.value.copy(i.matrix),(u!==i||d!==i.version||f!==e.toneMapping)&&(c.material.needsUpdate=!0,u=i,d=i.version,f=e.toneMapping),c.layers.enableAll(),t.unshift(c,c.geometry,c.material,0,0,null))}function g(t,r){t.getRGB(Jo,ka(e)),n.buffers.color.setClear(Jo.r,Jo.g,Jo.b,r,a)}function _(){l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0)}return{getClearColor:function(){return o},setClearColor:function(e,t=1){o.set(e),s=t,g(o,s)},getClearAlpha:function(){return s},setClearAlpha:function(e){s=e,g(o,s)},render:m,addToRenderList:h,dispose:_}}function Qo(e,t){let n=e.getParameter(e.MAX_VERTEX_ATTRIBS),r={},i=f(null),a=i,o=!1;function s(n,r,i,s,c){let u=!1,f=d(n,s,i,r);a!==f&&(a=f,l(a.object)),u=p(n,s,i,c),u&&m(n,s,i,c),c!==null&&t.update(c,e.ELEMENT_ARRAY_BUFFER),(u||o)&&(o=!1,b(n,r,i,s),c!==null&&e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,t.get(c).buffer))}function c(){return e.createVertexArray()}function l(t){return e.bindVertexArray(t)}function u(t){return e.deleteVertexArray(t)}function d(e,t,n,i){let a=i.wireframe===!0,o=r[t.id];o===void 0&&(o={},r[t.id]=o);let s=e.isInstancedMesh===!0?e.id:0,l=o[s];l===void 0&&(l={},o[s]=l);let u=l[n.id];u===void 0&&(u={},l[n.id]=u);let d=u[a];return d===void 0&&(d=f(c()),u[a]=d),d}function f(e){let t=[],r=[],i=[];for(let e=0;e<n;e++)t[e]=0,r[e]=0,i[e]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:t,enabledAttributes:r,attributeDivisors:i,object:e,attributes:{},index:null}}function p(e,t,n,r){let i=a.attributes,o=t.attributes,s=0,c=n.getAttributes();for(let t in c)if(c[t].location>=0){let n=i[t],r=o[t];if(r===void 0&&(t===`instanceMatrix`&&e.instanceMatrix&&(r=e.instanceMatrix),t===`instanceColor`&&e.instanceColor&&(r=e.instanceColor)),n===void 0||n.attribute!==r||r&&n.data!==r.data)return!0;s++}return a.attributesNum!==s||a.index!==r}function m(e,t,n,r){let i={},o=t.attributes,s=0,c=n.getAttributes();for(let t in c)if(c[t].location>=0){let n=o[t];n===void 0&&(t===`instanceMatrix`&&e.instanceMatrix&&(n=e.instanceMatrix),t===`instanceColor`&&e.instanceColor&&(n=e.instanceColor));let r={};r.attribute=n,n&&n.data&&(r.data=n.data),i[t]=r,s++}a.attributes=i,a.attributesNum=s,a.index=r}function h(){let e=a.newAttributes;for(let t=0,n=e.length;t<n;t++)e[t]=0}function g(e){_(e,0)}function _(t,n){let r=a.newAttributes,i=a.enabledAttributes,o=a.attributeDivisors;r[t]=1,i[t]===0&&(e.enableVertexAttribArray(t),i[t]=1),o[t]!==n&&(e.vertexAttribDivisor(t,n),o[t]=n)}function v(){let t=a.newAttributes,n=a.enabledAttributes;for(let r=0,i=n.length;r<i;r++)n[r]!==t[r]&&(e.disableVertexAttribArray(r),n[r]=0)}function y(t,n,r,i,a,o,s){s===!0?e.vertexAttribIPointer(t,n,r,a,o):e.vertexAttribPointer(t,n,r,i,a,o)}function b(n,r,i,a){h();let o=a.attributes,s=i.getAttributes(),c=r.defaultAttributeValues;for(let r in s){let i=s[r];if(i.location>=0){let s=o[r];if(s===void 0&&(r===`instanceMatrix`&&n.instanceMatrix&&(s=n.instanceMatrix),r===`instanceColor`&&n.instanceColor&&(s=n.instanceColor)),s!==void 0){let r=s.normalized,o=s.itemSize,c=t.get(s);if(c===void 0)continue;let l=c.buffer,u=c.type,d=c.bytesPerElement,f=u===e.INT||u===e.UNSIGNED_INT||s.gpuType===1013;if(s.isInterleavedBufferAttribute){let t=s.data,c=t.isInterleavedBuffer===!0?t.stride:t.itemSize,p=s.offset;if(t.isInstancedInterleavedBuffer||t.isInstancedBufferAttribute){for(let e=0;e<i.locationSize;e++)_(i.location+e,t.meshPerAttribute);n.isInstancedMesh!==!0&&a._maxInstanceCount===void 0&&(a._maxInstanceCount=t.meshPerAttribute*t.count)}else for(let e=0;e<i.locationSize;e++)g(i.location+e);e.bindBuffer(e.ARRAY_BUFFER,l);for(let e=0;e<i.locationSize;e++)y(i.location+e,o/i.locationSize,u,r,c*d,(p+o/i.locationSize*e)*d,f)}else{if(s.isInstancedBufferAttribute){for(let e=0;e<i.locationSize;e++)_(i.location+e,s.meshPerAttribute);n.isInstancedMesh!==!0&&a._maxInstanceCount===void 0&&(a._maxInstanceCount=s.meshPerAttribute*s.count)}else for(let e=0;e<i.locationSize;e++)g(i.location+e);e.bindBuffer(e.ARRAY_BUFFER,l);for(let e=0;e<i.locationSize;e++)y(i.location+e,o/i.locationSize,u,r,o*d,o/i.locationSize*e*d,f)}}else if(c!==void 0){let t=c[r];if(t!==void 0)switch(t.length){case 2:e.vertexAttrib2fv(i.location,t);break;case 3:e.vertexAttrib3fv(i.location,t);break;case 4:e.vertexAttrib4fv(i.location,t);break;default:e.vertexAttrib1fv(i.location,t)}}}}v()}function x(){T();for(let e in r){let t=r[e];for(let e in t){let n=t[e];for(let e in n){let t=n[e];for(let e in t)u(t[e].object),delete t[e];delete n[e]}}delete r[e]}}function S(e){if(r[e.id]===void 0)return;let t=r[e.id];for(let e in t){let n=t[e];for(let e in n){let t=n[e];for(let e in t)u(t[e].object),delete t[e];delete n[e]}}delete r[e.id]}function C(e){for(let t in r){let n=r[t];for(let t in n){let r=n[t];if(r[e.id]===void 0)continue;let i=r[e.id];for(let e in i)u(i[e].object),delete i[e];delete r[e.id]}}}function w(e){for(let t in r){let n=r[t],i=e.isInstancedMesh===!0?e.id:0,a=n[i];if(a!==void 0){for(let e in a){let t=a[e];for(let e in t)u(t[e].object),delete t[e];delete a[e]}delete n[i],Object.keys(n).length===0&&delete r[t]}}}function T(){E(),o=!0,a!==i&&(a=i,l(a.object))}function E(){i.geometry=null,i.program=null,i.wireframe=!1}return{setup:s,reset:T,resetDefaultState:E,dispose:x,releaseStatesOfGeometry:S,releaseStatesOfObject:w,releaseStatesOfProgram:C,initAttributes:h,enableAttribute:g,disableUnusedAttributes:v}}function $o(e,t,n){let r;this.setMode=function(e){r=e},this.render=function(t,i){e.drawArrays(r,t,i),n.update(i,r,1)},this.renderInstances=function(t,i,a){a!==0&&(e.drawArraysInstanced(r,t,i,a),n.update(i,r,a))},this.renderMultiDraw=function(e,i,a){if(a===0)return;t.get(`WEBGL_multi_draw`).multiDrawArraysWEBGL(r,e,0,i,0,a);let o=0;for(let e=0;e<a;e++)o+=i[e];n.update(o,r,1)}}function es(e,t,n,r){let i;function a(){if(i!==void 0)return i;if(t.has(`EXT_texture_filter_anisotropic`)===!0){let n=t.get(`EXT_texture_filter_anisotropic`);i=e.getParameter(n.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else i=0;return i}function o(t){return t===1023||r.convert(t)===e.getParameter(e.IMPLEMENTATION_COLOR_READ_FORMAT)}function s(n){let i=n===1016&&(t.has(`EXT_color_buffer_half_float`)||t.has(`EXT_color_buffer_float`));return!(n!==1009&&n!==1015&&!i&&r.convert(n)!==e.getParameter(e.IMPLEMENTATION_COLOR_READ_TYPE))}function c(t){if(t===`highp`){if(e.getShaderPrecisionFormat(e.VERTEX_SHADER,e.HIGH_FLOAT).precision>0&&e.getShaderPrecisionFormat(e.FRAGMENT_SHADER,e.HIGH_FLOAT).precision>0)return`highp`;t=`mediump`}return t===`mediump`&&e.getShaderPrecisionFormat(e.VERTEX_SHADER,e.MEDIUM_FLOAT).precision>0&&e.getShaderPrecisionFormat(e.FRAGMENT_SHADER,e.MEDIUM_FLOAT).precision>0?`mediump`:`lowp`}let l=n.precision===void 0?`highp`:n.precision,u=c(l);u!==l&&(R(`WebGLRenderer:`,l,`not supported, using`,u,`instead.`),l=u);let d=n.reversedDepthBuffer===!0&&t.has(`EXT_clip_control`),f=n.logarithmicDepthBuffer===!0&&d===!1;n.reversedDepthBuffer===!0&&d===!1&&R(`WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer.`),n.logarithmicDepthBuffer===!0&&d===!0&&R(`WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.`);let p=e.getParameter(e.MAX_TEXTURE_IMAGE_UNITS),m=e.getParameter(e.MAX_VERTEX_TEXTURE_IMAGE_UNITS),h=e.getParameter(e.MAX_TEXTURE_SIZE),g=e.getParameter(e.MAX_CUBE_MAP_TEXTURE_SIZE),_=e.getParameter(e.MAX_VERTEX_ATTRIBS),v=e.getParameter(e.MAX_VERTEX_UNIFORM_VECTORS),y=e.getParameter(e.MAX_VARYING_VECTORS),b=e.getParameter(e.MAX_FRAGMENT_UNIFORM_VECTORS),x=e.getParameter(e.MAX_SAMPLES),S=e.getParameter(e.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:a,getMaxPrecision:c,textureFormatReadable:o,textureTypeReadable:s,precision:l,logarithmicDepthBuffer:f,reversedDepthBuffer:d,maxTextures:p,maxVertexTextures:m,maxTextureSize:h,maxCubemapSize:g,maxAttributes:_,maxVertexUniforms:v,maxVaryings:y,maxFragmentUniforms:b,maxSamples:x,samples:S}}function ts(e){let t=this,n=null,r=0,i=!1,a=!1,o=new Wr,s=new H,c={value:null,needsUpdate:!1};this.uniform=c,this.numPlanes=0,this.numIntersection=0,this.init=function(e,t){let n=e.length!==0||t||r!==0||i;return i=t,r=e.length,n},this.beginShadows=function(){a=!0,u(null)},this.endShadows=function(){a=!1},this.setGlobalState=function(e,t){n=u(e,t,0)},this.setState=function(t,o,s){let d=t.clippingPlanes,f=t.clipIntersection,p=t.clipShadows,m=e.get(t);if(!i||d===null||d.length===0||a&&!p)a?u(null):l();else{let e=a?0:r,t=e*4,i=m.clippingState||null;c.value=i,i=u(d,o,t,s);for(let e=0;e!==t;++e)i[e]=n[e];m.clippingState=i,this.numIntersection=f?this.numPlanes:0,this.numPlanes+=e}};function l(){c.value!==n&&(c.value=n,c.needsUpdate=r>0),t.numPlanes=r,t.numIntersection=0}function u(e,n,r,i){let a=e===null?0:e.length,l=null;if(a!==0){if(l=c.value,i!==!0||l===null){let t=r+a*4,i=n.matrixWorldInverse;s.getNormalMatrix(i),(l===null||l.length<t)&&(l=new Float32Array(t));for(let t=0,n=r;t!==a;++t,n+=4)o.copy(e[t]).applyMatrix4(i,s),o.normal.toArray(l,n),l[n+3]=o.constant}c.value=l,c.needsUpdate=!0}return t.numPlanes=a,t.numIntersection=0,l}}var ns=class extends nn{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let n={width:e,height:e,depth:1},r=[n,n,n,n,n,n];this.texture=new ua(r),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},r=new K(5,5,5),i=new Na({name:`CubemapFromEquirect`,uniforms:Ta(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:1,blending:0});i.uniforms.tEquirect.value=t;let a=new G(r,i),o=t.minFilter;return t.minFilter===1008&&(t.minFilter=O),new Do(1,10,this).update(e,a),t.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(e,t=!0,n=!0,r=!0){let i=e.getRenderTarget();for(let i=0;i<6;i++)e.setRenderTarget(this,i),e.clear(t,n,r);e.setRenderTarget(i)}},rs=256,is=3,as=20,os=256,ss=16,cs=3,ls=new V,us=new W,ds=class e{constructor(e){this._renderer=e,this._cubeSize=0,this._sourceTarget=null,this._cubeCamera=new Do(1,10,null),this._boxMesh=new G(new K(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(e,t=0,n=.1,r=100,i={}){let{size:a=256,position:o=ls}=i,s=this._renderer;this._setSize(a);let c=this._allocateTarget(),l=this._getSourceTarget(!0);t>0&&(l.texture.mipmapsAutoUpdate=!1);let u=s.autoClear,d=s.autoClearColor,f=s.autoClearDepth,p=s.autoClearStencil,m=e.background;s.autoClear=!0,s.autoClearColor=!0,s.autoClearDepth=!0,s.autoClearStencil=!0,m===null&&(e.background=s.getClearColor(us));let h=new Do(n,r,l);return h.position.copy(o),h.update(s,e),s.autoClear=u,s.autoClearColor=d,s.autoClearDepth=f,s.autoClearStencil=p,e.background=m,t>0&&(l.texture.mipmapsAutoUpdate=!0,this._blur(c,t)),this._applyPMREM(c),c}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=vs(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=_s(),this._compileMaterial(this._equirectMaterial))}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._boxMesh.geometry.dispose()}static lodToRoughness(e,t){return t>0?1-Math.sqrt(1-e/t):0}_setSize(e){this._cubeSize=Math.max(rs,Mt(e))}_fromTexture(e,t){e.mapping===301||e.mapping===302?this._setSize(e.image.length===0?rs:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4);let n=t||this._allocateTarget();return this._textureToCubemap(e),this._applyPMREM(n),n}_allocateTarget(){let e=this._cubeSize,t=fs(e,!1,!1),n=Math.log2(e)-is;for(let r=0;r<=n;r++)t.texture.mipmaps.push({width:e>>r,height:e>>r});return t.texture.name=`PMREM`,t.texture.isPMREMTexture=!0,t}_getSourceTarget(e=!1){let t=this._cubeSize,n=this._sourceTarget;return(n===null||n.width!==t||e&&n.depthBuffer===!1)&&(n!==null&&n.dispose(),this._sourceTarget=fs(t,!0,e)),this._sourceTarget}_compileMaterial(e){this._boxMesh.material=e,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}_renderCube(e,t,n){let r=this._boxMesh,i=this._cubeCamera;r.material=n,i.renderTarget=e,i.activeMipmapLevel=t;let a=e.width>>t;e.viewport.set(0,0,a,a),i.update(this._renderer,r),e.viewport.set(0,0,e.width,e.height)}_textureToCubemap(e){let t;e.mapping===301||e.mapping===302?(this._cubemapMaterial===null&&(this._cubemapMaterial=vs()),t=this._cubemapMaterial,t.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=_s()),t=this._equirectMaterial),t.uniforms.envMap.value=e,this._renderCube(this._getSourceTarget(),0,t)}_applyPMREM(t){this._ggxMaterial===null&&(this._ggxMaterial=ms(),this._integrationMaterial=hs());let n=this._cubeSize,r=t.texture.mipmaps.length-1,i=this._ggxMaterial.uniforms;i.envMap.value=this._sourceTarget.texture;let a=this._integrationMaterial.uniforms;a.envMap.value=this._sourceTarget.texture,a.sourceLod.value=Math.log2(n/ss);for(let o=0;o<=r;o++){let s=e.lodToRoughness(o,r);if(o>r-cs)a.roughness.value=s,this._renderCube(t,o,this._integrationMaterial);else{let e=s>0?Math.log2(n)+.5*Math.log2(6/(os*s**4))+.5:0;i.roughness.value=s,i.lodBias.value=e,this._renderCube(t,o,this._ggxMaterial)}}}_blur(e,t){this._blurMaterial===null&&(this._blurMaterial=gs());let n=this._blurMaterial,r=n.uniforms,i=this._sourceTarget;r.sigma.value=Math.min(t,Math.PI)/Math.SQRT2,r.envMap.value=i.texture,this._renderCube(e,0,n),r.envMap.value=e.texture,this._renderCube(i,0,n)}};function fs(e,t,n){return new ns(e,{minFilter:A,generateMipmaps:t,type:re,colorSpace:st,depthBuffer:n})}function ps(e,t,n){return new Na({name:e,uniforms:t,vertexShader:q.cube_vert,fragmentShader:n,side:1,blending:0,depthTest:!1,depthWrite:!1})}function ms(){return ps(`PMREMGGXConvolution`,{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${os}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function hs(){return ps(`PMREMGGXIntegration`,{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:ss}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function gs(){return ps(`PMREMSphericalGaussianBlur`,{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${as}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function _s(){return ps(`PMREMEquirectangularToCubemap`,{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function vs(){return ps(`PMREMCubemapToCubemap`,{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureCube( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) ).rgb, 1.0 );

		}
	`)}function ys(e){let t=new WeakMap,n=new WeakMap,r=null;function i(e,t=!1){return e==null?null:t?o(e):a(e)}function a(n){if(n&&n.isTexture){let r=n.mapping;if(r===303||r===304){if(t.has(n))return s(t.get(n).texture,n.mapping);{let r=n.image;if(r&&r.height>0){let i=new ns(r.height);return i.fromEquirectangularTexture(e,n),t.set(n,i),n.addEventListener(`dispose`,l),s(i.texture,n.mapping)}return null}}}return n}function o(t){if(t&&t.isTexture&&t.isPMREMTexture!==!0){let i=t.mapping,a=i===303||i===304,o=i===301||i===302;if(a||o){let i=n.get(t),s=i===void 0?0:i.texture.pmremVersion;if(t.isRenderTargetTexture&&t.pmremVersion!==s)return r===null&&(r=new ds(e)),i=a?r.fromEquirectangular(t,i):r.fromCubemap(t,i),i.texture.pmremVersion=t.pmremVersion,n.set(t,i),i.texture;if(i!==void 0)return i.texture;{let s=t.image;return a&&s&&s.height>0||o&&s&&c(s)?(r===null&&(r=new ds(e)),i=a?r.fromEquirectangular(t):r.fromCubemap(t),i.texture.pmremVersion=t.pmremVersion,n.set(t,i),t.addEventListener(`dispose`,u),i.texture):null}}}return t}function s(e,t){return t===303?e.mapping=301:t===304&&(e.mapping=302),e}function c(e){let t=0;for(let n=0;n<6;n++)e[n]!==void 0&&t++;return t===6}function l(e){let n=e.target;n.removeEventListener(`dispose`,l);let r=t.get(n);r!==void 0&&(t.delete(n),r.dispose())}function u(e){let t=e.target;t.removeEventListener(`dispose`,u);let r=n.get(t);r!==void 0&&(n.delete(t),r.dispose())}function d(){t=new WeakMap,n=new WeakMap,r!==null&&(r.dispose(),r=null)}return{get:i,dispose:d}}function bs(e){let t={};function n(n){if(t[n]!==void 0)return t[n];let r=e.getExtension(n);return t[n]=r,r}return{has:function(e){return n(e)!==null},init:function(){n(`EXT_color_buffer_float`),n(`WEBGL_clip_cull_distance`),n(`OES_texture_float_linear`),n(`EXT_color_buffer_half_float`),n(`WEBGL_multisampled_render_to_texture`),n(`WEBGL_render_shared_exponent`)},get:function(e){let t=n(e);return t===null&&xt(`WebGLRenderer: `+e+` extension not supported.`),t}}}function xs(e,t,n,r){let i={},a=new WeakMap,o=new FinalizationRegistry(e=>delete i[e]);function s(e){c(e.target)}function c(e){e.index!==null&&t.remove(e.index);for(let n in e.attributes)t.remove(e.attributes[n]);e.removeEventListener(`dispose`,s),delete i[e.id],o.unregister(e);let c=a.get(e);c&&(t.remove(c),a.delete(e)),r.releaseStatesOfGeometry(e),e.isInstancedBufferGeometry===!0&&delete e._maxInstanceCount,n.memory.geometries--}function l(e,t){return i[t.id]===void 0&&(t.addEventListener(`dispose`,s),i[t.id]=new WeakRef(t),o.register(t,t.id,t),n.memory.geometries++),t}function u(n){let r=n.attributes;for(let n in r)t.update(r[n],e.ARRAY_BUFFER)}function d(e){let n=e.index,r=e.attributes.position,i=0;if(r===void 0)return;let o=n===null?r.array.length/3-1:n.array.length,s=new(r.count>=65535?Cr:Sr)(Math.ceil(o/3)*6,1),c=s.array;if(n!==null){let e=n.array;i=n.version;for(let t=0,n=0;t<o;t+=3){let r=e[t+0],i=e[t+1],a=e[t+2];c[n++]=r,c[n++]=i,c[n++]=i,c[n++]=a,c[n++]=a,c[n++]=r}}else{i=r.version;for(let e=0,t=0;e<o;e+=3){let n=e+0,r=e+1,i=e+2;c[t++]=n,c[t++]=r,c[t++]=r,c[t++]=i,c[t++]=i,c[t++]=n}}s.version=i;let l=a.get(e);l&&t.remove(l),a.set(e,s)}function f(e){let t=a.get(e);if(t){let n=e.index;n!==null&&t.version<n.version&&d(e)}else d(e);return a.get(e)}function p(){for(let e in i){let t=i[e].deref();t!==void 0&&c(t)}}return{get:l,update:u,getWireframeAttribute:f,dispose:p}}function Ss(e,t,n){let r,i,a;this.setMode=function(e){r=e},this.setIndex=function(e){i=e.type,a=e.bytesPerElement},this.render=function(t,o){e.drawElements(r,o,i,t*a),n.update(o,r,1)},this.renderInstances=function(t,o,s){s!==0&&(e.drawElementsInstanced(r,o,i,t*a,s),n.update(o,r,s))},this.renderMultiDraw=function(e,a,o){if(o===0)return;t.get(`WEBGL_multi_draw`).multiDrawElementsWEBGL(r,a,0,i,e,0,o);let s=0;for(let e=0;e<o;e++)s+=a[e];n.update(s,r,1)}}function Cs(e){let t={geometries:0,textures:0},n={frame:0,calls:0,triangles:0,points:0,lines:0};function r(t,r,i){switch(n.calls++,r){case e.TRIANGLES:n.triangles+=t/3*i;break;case e.LINES:n.lines+=t/2*i;break;case e.LINE_STRIP:n.lines+=i*(t-1);break;case e.LINE_LOOP:n.lines+=i*t;break;case e.POINTS:n.points+=i*t;break;default:z(`WebGLInfo: Unknown draw mode:`,r)}}function i(){n.calls=0,n.triangles=0,n.points=0,n.lines=0}return{memory:t,render:n,programs:null,autoReset:!0,reset:i,update:r}}function ws(e,t,n){let r=new WeakMap,i=new en;function a(a,o,s){let c=a.morphTargetInfluences,l=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,u=l===void 0?0:l.length,d=r.get(o);if(d===void 0||d.count!==u){d!==void 0&&d.texture.dispose();let e=o.morphAttributes.position!==void 0,n=o.morphAttributes.normal!==void 0,a=o.morphAttributes.color!==void 0,s=o.morphAttributes.position||[],c=o.morphAttributes.normal||[],l=o.morphAttributes.color||[],f=0;e===!0&&(f=1),n===!0&&(f=2),a===!0&&(f=3);let p=o.attributes.position.count*f,m=1;p>t.maxTextureSize&&(m=Math.ceil(p/t.maxTextureSize),p=t.maxTextureSize);let h=new Float32Array(p*m*4*u),g=new rn(h,p,m,u);g.type=P,g.needsUpdate=!0;let _=f*4;for(let t=0;t<u;t++){let r=s[t],o=c[t],u=l[t],d=p*m*4*t;for(let t=0;t<r.count;t++){let s=t*_;e===!0&&(i.fromBufferAttribute(r,t),h[d+s+0]=i.x,h[d+s+1]=i.y,h[d+s+2]=i.z,h[d+s+3]=0),n===!0&&(i.fromBufferAttribute(o,t),h[d+s+4]=i.x,h[d+s+5]=i.y,h[d+s+6]=i.z,h[d+s+7]=0),a===!0&&(i.fromBufferAttribute(u,t),h[d+s+8]=i.x,h[d+s+9]=i.y,h[d+s+10]=i.z,h[d+s+11]=u.itemSize===4?i.w:1)}}d={count:u,texture:g,size:new B(p,m)},r.set(o,d);function v(){g.dispose(),r.delete(o),o.removeEventListener(`dispose`,v)}o.addEventListener(`dispose`,v)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)s.getUniforms().setValue(e,`morphTexture`,a.morphTexture,n);else{let t=0;for(let e=0;e<c.length;e++)t+=c[e];let n=o.morphTargetsRelative?1:1-t;s.getUniforms().setValue(e,`morphTargetBaseInfluence`,n),s.getUniforms().setValue(e,`morphTargetInfluences`,c)}s.getUniforms().setValue(e,`morphTargetsTexture`,d.texture,n),s.getUniforms().setValue(e,`morphTargetsTextureSize`,d.size)}return{update:a}}function Ts(e,t,n,r,i){let a=new WeakMap;function o(r){let o=i.render.frame,s=r.geometry,l=t.get(r,s);if(a.get(l)!==o&&(t.update(l),a.set(l,o)),r.isInstancedMesh&&(r.hasEventListener(`dispose`,c)===!1&&r.addEventListener(`dispose`,c),a.get(r)!==o&&(n.update(r.instanceMatrix,e.ARRAY_BUFFER),r.instanceColor!==null&&n.update(r.instanceColor,e.ARRAY_BUFFER),a.set(r,o))),r.isSkinnedMesh){let e=r.skeleton;a.get(e)!==o&&(e.update(),a.set(e,o))}return l}function s(){a=new WeakMap}function c(e){let t=e.target;t.removeEventListener(`dispose`,c),r.releaseStatesOfObject(t),n.remove(t.instanceMatrix),t.instanceColor!==null&&n.remove(t.instanceColor)}return{update:o,dispose:s}}var Es={1:`LINEAR_TONE_MAPPING`,2:`REINHARD_TONE_MAPPING`,3:`CINEON_TONE_MAPPING`,4:`ACES_FILMIC_TONE_MAPPING`,6:`AGX_TONE_MAPPING`,7:`NEUTRAL_TONE_MAPPING`,5:`CUSTOM_TONE_MAPPING`};function Ds(e,t,n,r,i,a){let o=new nn(t,n,{type:e,depthBuffer:i,stencilBuffer:a,samples:r?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),s=null,c=null,l=null,u=new Ir;u.setAttribute(`position`,new wr([-1,3,0,-1,-1,0,3,-1,0],3)),u.setAttribute(`uv`,new wr([0,2,0,0,2,0],2));let d=new Pa({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),f=new G(u,d),p=new Co(-1,1,1,-1,0,1),m=null,h=null,g=!1,_,v=null,y=[],b=!1;this.setSize=function(e,t){o.setSize(e,t),s!==null&&s.setSize(e,t),c!==null&&c.setSize(e,t);for(let n=0;n<y.length;n++){let r=y[n];r.setSize&&r.setSize(e,t)}},this.setEffects=function(e){y=e,b=y.length>0&&y[0].isRenderPass===!0;let t=o.width,n=o.height;y.length>0&&s===null&&(s=new nn(t,n,{type:re,depthBuffer:!1,stencilBuffer:!1}),c=new nn(t,n,{type:re,depthBuffer:!1,stencilBuffer:!1}));let r=i===!0&&y.some(e=>e.needsDepthTexture===!0);r!==(o.depthTexture!==null)&&(r===!0&&l===null&&(l=new fa(t,n),a===!0&&(l.format=pe,l.type=oe)),o.dispose(),o.depthTexture=r?l:null,o.resolveDepthBuffer=r,o.storeMultisampledDepthBuffer=r);for(let e=0;e<y.length;e++){let i=y[e];i.setSize&&i.setSize(t,n),r&&i.needsDepthTexture===!0&&i.setDepthTexture&&i.setDepthTexture(l)}},this.begin=function(e,t){if(g||e.toneMapping===0&&y.length===0)return!1;if(v=t,t!==null){let e=t.width,n=t.height;(o.width!==e||o.height!==n)&&this.setSize(e,n)}return b===!1&&e.setRenderTarget(o),_=e.toneMapping,e.toneMapping=0,!0},this.hasRenderPass=function(){return b},this.end=function(e,t){e.toneMapping=_,g=!0;let n=o,r=s;for(let i=0;i<y.length;i++){let a=y[i];a.enabled!==!1&&(a.render(e,r,n,t),a.needsSwap!==!1&&(n=r,r=r===s?c:s))}if(m!==e.outputColorSpace||h!==e.toneMapping){m=e.outputColorSpace,h=e.toneMapping,d.defines={},Ut.getTransfer(m)===`srgb`&&(d.defines.SRGB_TRANSFER=``);let t=Es[h];t&&(d.defines[t]=``),d.needsUpdate=!0}d.uniforms.tDiffuse.value=n.texture,e.setRenderTarget(v),e.render(f,p),v=null,g=!1},this.isCompositing=function(){return g},this.dispose=function(){o.dispose(),s!==null&&s.dispose(),c!==null&&c.dispose(),u.dispose(),d.dispose()}}var Os=new $t,ks=new fa(1,1),As=new pa(1),js=new rn,Ms=new an,Ns=new ua,Ps=[],Fs=[],Is=new Float32Array(16),Ls=new Float32Array(9),Rs=new Float32Array(4);function zs(e,t,n){let r=e[0];if(r<=0||r>0)return e;let i=t*n,a=Ps[i];if(a===void 0&&(a=new Float32Array(i),Ps[i]=a),t!==0){r.toArray(a,0);for(let r=1,i=0;r!==t;++r)i+=n,e[r].toArray(a,i)}return a}function Bs(e,t){if(e.length!==t.length)return!1;for(let n=0,r=e.length;n<r;n++)if(e[n]!==t[n])return!1;return!0}function Vs(e,t){for(let n=0,r=t.length;n<r;n++)e[n]=t[n]}function Hs(e,t){let n=Fs[t];n===void 0&&(n=new Int32Array(t),Fs[t]=n);for(let r=0;r!==t;++r)n[r]=e.allocateTextureUnit();return n}function Us(e,t){let n=this.cache;n[0]!==t&&(e.uniform1f(this.addr,t),n[0]=t)}function Ws(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2f(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(Bs(n,t))return;e.uniform2fv(this.addr,t),Vs(n,t)}}function Gs(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3f(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else if(t.r!==void 0)(n[0]!==t.r||n[1]!==t.g||n[2]!==t.b)&&(e.uniform3f(this.addr,t.r,t.g,t.b),n[0]=t.r,n[1]=t.g,n[2]=t.b);else{if(Bs(n,t))return;e.uniform3fv(this.addr,t),Vs(n,t)}}function Ks(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4f(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(Bs(n,t))return;e.uniform4fv(this.addr,t),Vs(n,t)}}function qs(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(Bs(n,t))return;e.uniformMatrix2fv(this.addr,!1,t),Vs(n,t)}else{if(Bs(n,r))return;Rs.set(r),e.uniformMatrix2fv(this.addr,!1,Rs),Vs(n,r)}}function Js(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(Bs(n,t))return;e.uniformMatrix3fv(this.addr,!1,t),Vs(n,t)}else{if(Bs(n,r))return;Ls.set(r),e.uniformMatrix3fv(this.addr,!1,Ls),Vs(n,r)}}function Ys(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(Bs(n,t))return;e.uniformMatrix4fv(this.addr,!1,t),Vs(n,t)}else{if(Bs(n,r))return;Is.set(r),e.uniformMatrix4fv(this.addr,!1,Is),Vs(n,r)}}function Xs(e,t){let n=this.cache;n[0]!==t&&(e.uniform1i(this.addr,t),n[0]=t)}function Zs(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2i(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(Bs(n,t))return;e.uniform2iv(this.addr,t),Vs(n,t)}}function Qs(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3i(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else{if(Bs(n,t))return;e.uniform3iv(this.addr,t),Vs(n,t)}}function $s(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4i(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(Bs(n,t))return;e.uniform4iv(this.addr,t),Vs(n,t)}}function ec(e,t){let n=this.cache;n[0]!==t&&(e.uniform1ui(this.addr,t),n[0]=t)}function tc(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2ui(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(Bs(n,t))return;e.uniform2uiv(this.addr,t),Vs(n,t)}}function nc(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3ui(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else{if(Bs(n,t))return;e.uniform3uiv(this.addr,t),Vs(n,t)}}function rc(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4ui(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(Bs(n,t))return;e.uniform4uiv(this.addr,t),Vs(n,t)}}function ic(e){return e.version===0&&(e.compareFunction=519,e.needsUpdate=!0),e}function ac(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i);let a;a=this.type===e.SAMPLER_2D_SHADOW?ic(ks):Os,n.setTexture2D(t||a,i)}function oc(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i),n.setTexture3D(t||Ms,i)}function sc(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i);let a;a=this.type===e.SAMPLER_CUBE_SHADOW?ic(As):Ns,n.setTextureCube(t||a,i)}function cc(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i),n.setTexture2DArray(t||js,i)}function lc(e){switch(e){case 5126:return Us;case 35664:return Ws;case 35665:return Gs;case 35666:return Ks;case 35674:return qs;case 35675:return Js;case 35676:return Ys;case 5124:case 35670:return Xs;case 35667:case 35671:return Zs;case 35668:case 35672:return Qs;case 35669:case 35673:return $s;case 5125:return ec;case 36294:return tc;case 36295:return nc;case 36296:return rc;case 35678:case 36198:case 36298:case 36306:case 35682:return ac;case 35679:case 36299:case 36307:return oc;case 35680:case 36300:case 36308:case 36293:return sc;case 36289:case 36303:case 36311:case 36292:return cc}}function uc(e,t){e.uniform1fv(this.addr,t)}function dc(e,t){let n=zs(t,this.size,2);e.uniform2fv(this.addr,n)}function fc(e,t){let n=zs(t,this.size,3);e.uniform3fv(this.addr,n)}function pc(e,t){let n=zs(t,this.size,4);e.uniform4fv(this.addr,n)}function mc(e,t){let n=zs(t,this.size,4);e.uniformMatrix2fv(this.addr,!1,n)}function hc(e,t){let n=zs(t,this.size,9);e.uniformMatrix3fv(this.addr,!1,n)}function gc(e,t){let n=zs(t,this.size,16);e.uniformMatrix4fv(this.addr,!1,n)}function _c(e,t){e.uniform1iv(this.addr,t)}function vc(e,t){e.uniform2iv(this.addr,t)}function yc(e,t){e.uniform3iv(this.addr,t)}function bc(e,t){e.uniform4iv(this.addr,t)}function xc(e,t){e.uniform1uiv(this.addr,t)}function Sc(e,t){e.uniform2uiv(this.addr,t)}function Cc(e,t){e.uniform3uiv(this.addr,t)}function wc(e,t){e.uniform4uiv(this.addr,t)}function Tc(e,t,n){let r=this.cache,i=t.length,a=Hs(n,i);Bs(r,a)||(e.uniform1iv(this.addr,a),Vs(r,a));let o;o=this.type===e.SAMPLER_2D_SHADOW?ic(ks):Os;for(let e=0;e!==i;++e)n.setTexture2D(t[e]||o,a[e])}function Ec(e,t,n){let r=this.cache,i=t.length,a=Hs(n,i);Bs(r,a)||(e.uniform1iv(this.addr,a),Vs(r,a));for(let e=0;e!==i;++e)n.setTexture3D(t[e]||Ms,a[e])}function Dc(e,t,n){let r=this.cache,i=t.length,a=Hs(n,i);Bs(r,a)||(e.uniform1iv(this.addr,a),Vs(r,a));let o;o=this.type===e.SAMPLER_CUBE_SHADOW?ic(As):Ns;for(let e=0;e!==i;++e)n.setTextureCube(t[e]||o,a[e])}function Oc(e,t,n){let r=this.cache,i=t.length,a=Hs(n,i);Bs(r,a)||(e.uniform1iv(this.addr,a),Vs(r,a));for(let e=0;e!==i;++e)n.setTexture2DArray(t[e]||js,a[e])}function kc(e){switch(e){case 5126:return uc;case 35664:return dc;case 35665:return fc;case 35666:return pc;case 35674:return mc;case 35675:return hc;case 35676:return gc;case 5124:case 35670:return _c;case 35667:case 35671:return vc;case 35668:case 35672:return yc;case 35669:case 35673:return bc;case 5125:return xc;case 36294:return Sc;case 36295:return Cc;case 36296:return wc;case 35678:case 36198:case 36298:case 36306:case 35682:return Tc;case 35679:case 36299:case 36307:return Ec;case 35680:case 36300:case 36308:case 36293:return Dc;case 36289:case 36303:case 36311:case 36292:return Oc}}var Ac=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=lc(t.type)}},jc=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=kc(t.type)}},Mc=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){let r=this.seq;for(let i=0,a=r.length;i!==a;++i){let a=r[i];a.setValue(e,t[a.id],n)}}},Nc=/(\w+)(\])?(\[|\.)?/g;function Pc(e,t){e.seq.push(t),e.map[t.id]=t}function Fc(e,t,n){let r=e.name,i=r.length;for(Nc.lastIndex=0;;){let a=Nc.exec(r),o=Nc.lastIndex,s=a[1],c=a[2]===`]`,l=a[3];if(c&&(s|=0),l===void 0||l===`[`&&o+2===i){Pc(n,l===void 0?new Ac(s,e,t):new jc(s,e,t));break}{let e=n.map[s];e===void 0&&(e=new Mc(s),Pc(n,e)),n=e}}}var Ic=class{constructor(e,t){this.seq=[],this.map={};let n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let r=0;r<n;++r){let n=e.getActiveUniform(t,r);Fc(n,e.getUniformLocation(t,n.name),this)}let r=[],i=[];for(let t of this.seq)t.type===e.SAMPLER_2D_SHADOW||t.type===e.SAMPLER_CUBE_SHADOW||t.type===e.SAMPLER_2D_ARRAY_SHADOW?r.push(t):i.push(t);r.length>0&&(this.seq=r.concat(i))}setValue(e,t,n,r){let i=this.map[t];i!==void 0&&i.setValue(e,n,r)}setOptional(e,t,n){let r=t[n];r!==void 0&&this.setValue(e,n,r)}static upload(e,t,n,r){for(let i=0,a=t.length;i!==a;++i){let a=t[i],o=n[a.id];o.needsUpdate!==!1&&a.setValue(e,o.value,r)}}static seqWithValue(e,t){let n=[];for(let r=0,i=e.length;r!==i;++r){let i=e[r];i.id in t&&n.push(i)}return n}};function Lc(e,t,n){let r=e.createShader(t);return e.shaderSource(r,n),e.compileShader(r),r}var Rc=37297,zc=0;function Bc(e,t){let n=e.split(`
`),r=[],i=Math.max(t-6,0),a=Math.min(t+6,n.length);for(let e=i;e<a;e++){let i=e+1;r.push(`${i===t?`>`:` `} ${i}: ${n[e]}`)}return r.join(`
`)}var Vc=new H;function Hc(e){Ut._getMatrix(Vc,Ut.workingColorSpace,e);let t=`mat3( ${Vc.elements.map(e=>e.toFixed(4))} )`;switch(Ut.getTransfer(e)){case ct:return[t,`LinearTransferOETF`];case lt:return[t,`sRGBTransferOETF`];default:return R(`WebGLProgram: Unsupported color space: `,e),[t,`LinearTransferOETF`]}}function Uc(e,t,n){let r=e.getShaderParameter(t,e.COMPILE_STATUS),i=(e.getShaderInfoLog(t)||``).trim();if(r&&i===``)return``;let a=/ERROR: 0:(\d+)/.exec(i);if(a){let r=parseInt(a[1]);return n.toUpperCase()+`

`+i+`

`+Bc(e.getShaderSource(t),r)}return i}function Wc(e,t){let n=Hc(t);return[`vec4 ${e}( vec4 value ) {`,`	return ${n[1]}( vec4( ${n[0]} * value.rgb, value.a ) );`,`}`].join(`
`)}var Gc={1:`Linear`,2:`Reinhard`,3:`Cineon`,4:`ACESFilmic`,6:`AgX`,7:`Neutral`,5:`Custom`};function Kc(e,t){let n=Gc[t];return n===void 0?(R(`WebGLProgram: Unsupported toneMapping:`,t),`vec3 `+e+`( vec3 color ) { return LinearToneMapping( color ); }`):`vec3 `+e+`( vec3 color ) { return `+n+`ToneMapping( color ); }`}var qc=new V;function Jc(){return Ut.getLuminanceCoefficients(qc),[`float luminance( const in vec3 rgb ) {`,`	const vec3 weights = vec3( ${qc.x.toFixed(4)}, ${qc.y.toFixed(4)}, ${qc.z.toFixed(4)} );`,`	return dot( weights, rgb );`,`}`].join(`
`)}function Yc(e){return[e.extensionClipCullDistance?`#extension GL_ANGLE_clip_cull_distance : require`:``,e.extensionMultiDraw?`#extension GL_ANGLE_multi_draw : require`:``].filter(Qc).join(`
`)}function Xc(e){let t=[];for(let n in e){let r=e[n];r!==!1&&t.push(`#define `+n+` `+r)}return t.join(`
`)}function Zc(e,t){let n={},r=e.getProgramParameter(t,e.ACTIVE_ATTRIBUTES);for(let i=0;i<r;i++){let r=e.getActiveAttrib(t,i),a=r.name,o=1;r.type===e.FLOAT_MAT2&&(o=2),r.type===e.FLOAT_MAT3&&(o=3),r.type===e.FLOAT_MAT4&&(o=4),n[a]={type:r.type,location:e.getAttribLocation(t,a),locationSize:o}}return n}function Qc(e){return e!==``}function $c(e,t){let n=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return e.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,n).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,t.numLightProbeGrids)}function el(e,t){return e.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var tl=/^[ \t]*#include +<([\w\d./]+)>/gm;function nl(e){return e.replace(tl,rl)}function rl(e,t){let n=q[t];if(n===void 0)throw Error(`THREE.WebGLProgram: Can not resolve #include <`+t+`>`);return nl(n)}var il=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function al(e){return e.replace(il,ol)}function ol(e,t,n,r){let i=``;for(let e=parseInt(t);e<parseInt(n);e++)i+=r.replace(/\[\s*i\s*\]/g,`[ `+e+` ]`).replace(/UNROLLED_LOOP_INDEX/g,e);return i}function sl(e){let t=`precision ${e.precision} float;
	precision ${e.precision} int;
	precision ${e.precision} sampler2D;
	precision ${e.precision} samplerCube;
	precision ${e.precision} sampler3D;
	precision ${e.precision} sampler2DArray;
	precision ${e.precision} sampler2DShadow;
	precision ${e.precision} samplerCubeShadow;
	precision ${e.precision} sampler2DArrayShadow;
	precision ${e.precision} isampler2D;
	precision ${e.precision} isampler3D;
	precision ${e.precision} isamplerCube;
	precision ${e.precision} isampler2DArray;
	precision ${e.precision} usampler2D;
	precision ${e.precision} usampler3D;
	precision ${e.precision} usamplerCube;
	precision ${e.precision} usampler2DArray;
	`;return e.precision===`highp`?t+=`
#define HIGH_PRECISION`:e.precision===`mediump`?t+=`
#define MEDIUM_PRECISION`:e.precision===`lowp`&&(t+=`
#define LOW_PRECISION`),t}var cl={1:`SHADOWMAP_TYPE_PCF`,3:`SHADOWMAP_TYPE_VSM`};function ll(e){return cl[e.shadowMapType]||`SHADOWMAP_TYPE_BASIC`}var ul={302:`ENVMAP_MODE_REFRACTION`};function dl(e){return e.envMap===!1?`ENVMAP_MODE_REFLECTION`:ul[e.envMapMode]||`ENVMAP_MODE_REFLECTION`}var fl={0:`ENVMAP_BLENDING_MULTIPLY`,1:`ENVMAP_BLENDING_MIX`,2:`ENVMAP_BLENDING_ADD`};function pl(e){return e.envMap===!1?`ENVMAP_BLENDING_NONE`:fl[e.combine]||`ENVMAP_BLENDING_NONE`}function ml(e,t,n,r){let i=e.getContext(),a=n.defines,o=n.vertexShader,s=n.fragmentShader,c=ll(n),l=n.envMapPMREM===!0?`ENVMAP_TYPE_PMREM`:`ENVMAP_TYPE_CUBE`,u=dl(n),d=pl(n),f=Yc(n),p=Xc(a),m=i.createProgram(),h,g,_=n.glslVersion?`#version `+n.glslVersion+`
`:``;n.isRawShaderMaterial?(h=[`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p].filter(Qc).join(`
`),h.length>0&&(h+=`
`),g=[`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p].filter(Qc).join(`
`),g.length>0&&(g+=`
`)):(h=[sl(n),`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p,n.extensionClipCullDistance?`#define USE_CLIP_DISTANCE`:``,n.batching?`#define USE_BATCHING`:``,n.batchingColor?`#define USE_BATCHING_COLOR`:``,n.instancing?`#define USE_INSTANCING`:``,n.instancingColor?`#define USE_INSTANCING_COLOR`:``,n.instancingMorph?`#define USE_INSTANCING_MORPH`:``,n.useFog&&n.fog?`#define USE_FOG`:``,n.useFog&&n.fogExp2?`#define FOG_EXP2`:``,n.map?`#define USE_MAP`:``,n.envMap?`#define USE_ENVMAP`:``,n.envMap?`#define `+u:``,n.lightMap?`#define USE_LIGHTMAP`:``,n.aoMap?`#define USE_AOMAP`:``,n.bumpMap?`#define USE_BUMPMAP`:``,n.normalMap?`#define USE_NORMALMAP`:``,n.normalMapObjectSpace?`#define USE_NORMALMAP_OBJECTSPACE`:``,n.normalMapTangentSpace?`#define USE_NORMALMAP_TANGENTSPACE`:``,n.displacementMap?`#define USE_DISPLACEMENTMAP`:``,n.emissiveMap?`#define USE_EMISSIVEMAP`:``,n.anisotropy?`#define USE_ANISOTROPY`:``,n.anisotropyMap?`#define USE_ANISOTROPYMAP`:``,n.clearcoatMap?`#define USE_CLEARCOATMAP`:``,n.clearcoatRoughnessMap?`#define USE_CLEARCOAT_ROUGHNESSMAP`:``,n.clearcoatNormalMap?`#define USE_CLEARCOAT_NORMALMAP`:``,n.diffuseRoughnessMap?`#define USE_DIFFUSE_ROUGHNESSMAP`:``,n.iridescenceMap?`#define USE_IRIDESCENCEMAP`:``,n.iridescenceThicknessMap?`#define USE_IRIDESCENCE_THICKNESSMAP`:``,n.specularMap?`#define USE_SPECULARMAP`:``,n.specularColorMap?`#define USE_SPECULAR_COLORMAP`:``,n.specularIntensityMap?`#define USE_SPECULAR_INTENSITYMAP`:``,n.roughnessMap?`#define USE_ROUGHNESSMAP`:``,n.metalnessMap?`#define USE_METALNESSMAP`:``,n.alphaMap?`#define USE_ALPHAMAP`:``,n.alphaHash?`#define USE_ALPHAHASH`:``,n.transmission?`#define USE_TRANSMISSION`:``,n.transmissionMap?`#define USE_TRANSMISSIONMAP`:``,n.thicknessMap?`#define USE_THICKNESSMAP`:``,n.sheenColorMap?`#define USE_SHEEN_COLORMAP`:``,n.sheenRoughnessMap?`#define USE_SHEEN_ROUGHNESSMAP`:``,n.mapUv?`#define MAP_UV `+n.mapUv:``,n.alphaMapUv?`#define ALPHAMAP_UV `+n.alphaMapUv:``,n.lightMapUv?`#define LIGHTMAP_UV `+n.lightMapUv:``,n.aoMapUv?`#define AOMAP_UV `+n.aoMapUv:``,n.emissiveMapUv?`#define EMISSIVEMAP_UV `+n.emissiveMapUv:``,n.bumpMapUv?`#define BUMPMAP_UV `+n.bumpMapUv:``,n.normalMapUv?`#define NORMALMAP_UV `+n.normalMapUv:``,n.displacementMapUv?`#define DISPLACEMENTMAP_UV `+n.displacementMapUv:``,n.metalnessMapUv?`#define METALNESSMAP_UV `+n.metalnessMapUv:``,n.roughnessMapUv?`#define ROUGHNESSMAP_UV `+n.roughnessMapUv:``,n.anisotropyMapUv?`#define ANISOTROPYMAP_UV `+n.anisotropyMapUv:``,n.clearcoatMapUv?`#define CLEARCOATMAP_UV `+n.clearcoatMapUv:``,n.clearcoatNormalMapUv?`#define CLEARCOAT_NORMALMAP_UV `+n.clearcoatNormalMapUv:``,n.clearcoatRoughnessMapUv?`#define CLEARCOAT_ROUGHNESSMAP_UV `+n.clearcoatRoughnessMapUv:``,n.diffuseRoughnessMapUv?`#define DIFFUSE_ROUGHNESSMAP_UV `+n.diffuseRoughnessMapUv:``,n.iridescenceMapUv?`#define IRIDESCENCEMAP_UV `+n.iridescenceMapUv:``,n.iridescenceThicknessMapUv?`#define IRIDESCENCE_THICKNESSMAP_UV `+n.iridescenceThicknessMapUv:``,n.sheenColorMapUv?`#define SHEEN_COLORMAP_UV `+n.sheenColorMapUv:``,n.sheenRoughnessMapUv?`#define SHEEN_ROUGHNESSMAP_UV `+n.sheenRoughnessMapUv:``,n.specularMapUv?`#define SPECULARMAP_UV `+n.specularMapUv:``,n.specularColorMapUv?`#define SPECULAR_COLORMAP_UV `+n.specularColorMapUv:``,n.specularIntensityMapUv?`#define SPECULAR_INTENSITYMAP_UV `+n.specularIntensityMapUv:``,n.transmissionMapUv?`#define TRANSMISSIONMAP_UV `+n.transmissionMapUv:``,n.thicknessMapUv?`#define THICKNESSMAP_UV `+n.thicknessMapUv:``,n.vertexTangents&&n.flatShading===!1?`#define USE_TANGENT`:``,n.vertexNormals?`#define HAS_NORMAL`:``,n.vertexColors?`#define USE_COLOR`:``,n.vertexAlphas?`#define USE_COLOR_ALPHA`:``,n.vertexUv1s?`#define USE_UV1`:``,n.vertexUv2s?`#define USE_UV2`:``,n.vertexUv3s?`#define USE_UV3`:``,n.pointsUvs?`#define USE_POINTS_UV`:``,n.flatShading?`#define FLAT_SHADED`:``,n.skinning?`#define USE_SKINNING`:``,n.morphTargets?`#define USE_MORPHTARGETS`:``,n.morphNormals&&n.flatShading===!1?`#define USE_MORPHNORMALS`:``,n.morphColors?`#define USE_MORPHCOLORS`:``,n.morphTargetsCount>0?`#define MORPHTARGETS_TEXTURE_STRIDE `+n.morphTextureStride:``,n.morphTargetsCount>0?`#define MORPHTARGETS_COUNT `+n.morphTargetsCount:``,n.doubleSided?`#define DOUBLE_SIDED`:``,n.flipSided?`#define FLIP_SIDED`:``,n.shadowMapEnabled?`#define USE_SHADOWMAP`:``,n.shadowMapEnabled?`#define `+c:``,n.sizeAttenuation?`#define USE_SIZEATTENUATION`:``,n.numLightProbes>0?`#define USE_LIGHT_PROBES`:``,n.logarithmicDepthBuffer?`#define USE_LOGARITHMIC_DEPTH_BUFFER`:``,n.reversedDepthBuffer?`#define USE_REVERSED_DEPTH_BUFFER`:``,`uniform mat4 modelMatrix;`,`uniform mat4 modelViewMatrix;`,`uniform mat4 projectionMatrix;`,`uniform mat4 viewMatrix;`,`uniform mat3 normalMatrix;`,`uniform vec3 cameraPosition;`,`uniform bool isOrthographic;`,`#ifdef USE_INSTANCING`,`	attribute mat4 instanceMatrix;`,`#endif`,`#ifdef USE_INSTANCING_COLOR`,`	attribute vec3 instanceColor;`,`#endif`,`#ifdef USE_INSTANCING_MORPH`,`	uniform sampler2D morphTexture;`,`#endif`,`attribute vec3 position;`,`attribute vec3 normal;`,`attribute vec2 uv;`,`#ifdef USE_UV1`,`	attribute vec2 uv1;`,`#endif`,`#ifdef USE_UV2`,`	attribute vec2 uv2;`,`#endif`,`#ifdef USE_UV3`,`	attribute vec2 uv3;`,`#endif`,`#ifdef USE_TANGENT`,`	attribute vec4 tangent;`,`#endif`,`#if defined( USE_COLOR_ALPHA )`,`	attribute vec4 color;`,`#elif defined( USE_COLOR )`,`	attribute vec3 color;`,`#endif`,`#ifdef USE_SKINNING`,`	attribute vec4 skinIndex;`,`	attribute vec4 skinWeight;`,`#endif`,`
`].filter(Qc).join(`
`),g=[sl(n),`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p,n.useFog&&n.fog?`#define USE_FOG`:``,n.useFog&&n.fogExp2?`#define FOG_EXP2`:``,n.alphaToCoverage?`#define ALPHA_TO_COVERAGE`:``,n.map?`#define USE_MAP`:``,n.matcap?`#define USE_MATCAP`:``,n.envMap?`#define USE_ENVMAP`:``,n.envMap?`#define `+l:``,n.envMap?`#define `+u:``,n.envMap?`#define `+d:``,n.envMapPMREM?`#define ENVMAP_MAX_LOD `+n.envMapMaxLod+`.0`:``,n.envMapPMREM?`#define ENVMAP_SIZE `+n.envMapSize+`.0`:``,n.lightMap?`#define USE_LIGHTMAP`:``,n.aoMap?`#define USE_AOMAP`:``,n.bumpMap?`#define USE_BUMPMAP`:``,n.normalMap?`#define USE_NORMALMAP`:``,n.normalMapObjectSpace?`#define USE_NORMALMAP_OBJECTSPACE`:``,n.normalMapTangentSpace?`#define USE_NORMALMAP_TANGENTSPACE`:``,n.packedNormalMap?`#define USE_PACKED_NORMALMAP`:``,n.emissiveMap?`#define USE_EMISSIVEMAP`:``,n.anisotropy?`#define USE_ANISOTROPY`:``,n.anisotropyMap?`#define USE_ANISOTROPYMAP`:``,n.clearcoat?`#define USE_CLEARCOAT`:``,n.clearcoatMap?`#define USE_CLEARCOATMAP`:``,n.clearcoatRoughnessMap?`#define USE_CLEARCOAT_ROUGHNESSMAP`:``,n.clearcoatNormalMap?`#define USE_CLEARCOAT_NORMALMAP`:``,n.diffuseRoughness?`#define USE_DIFFUSE_ROUGHNESS`:``,n.diffuseRoughnessMap?`#define USE_DIFFUSE_ROUGHNESSMAP`:``,n.dispersion?`#define USE_DISPERSION`:``,n.retroreflection?`#define USE_RETROREFLECTION`:``,n.iridescence?`#define USE_IRIDESCENCE`:``,n.iridescenceMap?`#define USE_IRIDESCENCEMAP`:``,n.iridescenceThicknessMap?`#define USE_IRIDESCENCE_THICKNESSMAP`:``,n.specularMap?`#define USE_SPECULARMAP`:``,n.specularColorMap?`#define USE_SPECULAR_COLORMAP`:``,n.specularIntensityMap?`#define USE_SPECULAR_INTENSITYMAP`:``,n.roughnessMap?`#define USE_ROUGHNESSMAP`:``,n.metalnessMap?`#define USE_METALNESSMAP`:``,n.alphaMap?`#define USE_ALPHAMAP`:``,n.alphaTest?`#define USE_ALPHATEST`:``,n.alphaHash?`#define USE_ALPHAHASH`:``,n.sheen?`#define USE_SHEEN`:``,n.sheenColorMap?`#define USE_SHEEN_COLORMAP`:``,n.sheenRoughnessMap?`#define USE_SHEEN_ROUGHNESSMAP`:``,n.transmission?`#define USE_TRANSMISSION`:``,n.transmissionMap?`#define USE_TRANSMISSIONMAP`:``,n.thicknessMap?`#define USE_THICKNESSMAP`:``,n.vertexTangents&&n.flatShading===!1?`#define USE_TANGENT`:``,n.vertexColors||n.instancingColor?`#define USE_COLOR`:``,n.vertexAlphas||n.batchingColor?`#define USE_COLOR_ALPHA`:``,n.vertexUv1s?`#define USE_UV1`:``,n.vertexUv2s?`#define USE_UV2`:``,n.vertexUv3s?`#define USE_UV3`:``,n.pointsUvs?`#define USE_POINTS_UV`:``,n.gradientMap?`#define USE_GRADIENTMAP`:``,n.flatShading?`#define FLAT_SHADED`:``,n.doubleSided?`#define DOUBLE_SIDED`:``,n.flipSided?`#define FLIP_SIDED`:``,n.shadowMapEnabled?`#define USE_SHADOWMAP`:``,n.shadowMapEnabled?`#define `+c:``,n.premultipliedAlpha?`#define PREMULTIPLIED_ALPHA`:``,n.numLightProbes>0?`#define USE_LIGHT_PROBES`:``,n.decodeVideoTexture?`#define DECODE_VIDEO_TEXTURE`:``,n.decodeVideoTextureEmissive?`#define DECODE_VIDEO_TEXTURE_EMISSIVE`:``,n.logarithmicDepthBuffer?`#define USE_LOGARITHMIC_DEPTH_BUFFER`:``,n.reversedDepthBuffer?`#define USE_REVERSED_DEPTH_BUFFER`:``,`uniform mat4 viewMatrix;`,`uniform vec3 cameraPosition;`,`uniform bool isOrthographic;`,n.toneMapping===0?``:`#define TONE_MAPPING`,n.toneMapping===0?``:q.tonemapping_pars_fragment,n.toneMapping===0?``:Kc(`toneMapping`,n.toneMapping),n.dithering?`#define DITHERING`:``,n.opaque?`#define OPAQUE`:``,q.colorspace_pars_fragment,Wc(`linearToOutputTexel`,n.outputColorSpace),Jc(),n.useDepthPacking?`#define DEPTH_PACKING `+n.depthPacking:``,`
`].filter(Qc).join(`
`)),o=nl(o),o=$c(o,n),o=el(o,n),s=nl(s),s=$c(s,n),s=el(s,n),o=al(o),s=al(s),n.isRawShaderMaterial!==!0&&(_=`#version 300 es
`,h=[f,`#define attribute in`,`#define varying out`,`#define texture2D texture`].join(`
`)+`
`+h,g=[`#define varying in`,n.glslVersion===`300 es`?``:`layout(location = 0) out highp vec4 pc_fragColor;`,n.glslVersion===`300 es`?``:`#define gl_FragColor pc_fragColor`,`#define gl_FragDepthEXT gl_FragDepth`,`#define texture2D texture`,`#define textureCube texture`,`#define texture2DProj textureProj`,`#define texture2DLodEXT textureLod`,`#define texture2DProjLodEXT textureProjLod`,`#define textureCubeLodEXT textureLod`,`#define texture2DGradEXT textureGrad`,`#define texture2DProjGradEXT textureProjGrad`,`#define textureCubeGradEXT textureGrad`].join(`
`)+`
`+g);let v=_+h+o,y=_+g+s,b=Lc(i,i.VERTEX_SHADER,v),x=Lc(i,i.FRAGMENT_SHADER,y);i.attachShader(m,b),i.attachShader(m,x),n.index0AttributeName===void 0?n.hasPositionAttribute===!0&&i.bindAttribLocation(m,0,`position`):i.bindAttribLocation(m,0,n.index0AttributeName),i.linkProgram(m);function S(t){if(e.debug.checkShaderErrors){let n=i.getProgramInfoLog(m)||``,r=i.getShaderInfoLog(b)||``,a=i.getShaderInfoLog(x)||``,o=n.trim(),s=r.trim(),c=a.trim(),l=!0,u=!0;if(i.getProgramParameter(m,i.LINK_STATUS)===!1){if(l=!1,typeof e.debug.onShaderError==`function`)e.debug.onShaderError(i,m,b,x);else{let e=Uc(i,b,`vertex`),n=Uc(i,x,`fragment`);z(`WebGLProgram: Shader Error `+i.getError()+` - VALIDATE_STATUS `+i.getProgramParameter(m,i.VALIDATE_STATUS)+`

Material Name: `+t.name+`
Material Type: `+t.type+`

Program Info Log: `+o+`
`+e+`
`+n)}}else o===``?(s===``||c===``)&&(u=!1):R(`WebGLProgram: Program Info Log:`,o);u&&(t.diagnostics={runnable:l,programLog:o,vertexShader:{log:s,prefix:h},fragmentShader:{log:c,prefix:g}})}i.deleteShader(b),i.deleteShader(x),C=new Ic(i,m),w=Zc(i,m)}let C;this.getUniforms=function(){return C===void 0&&S(this),C};let w;this.getAttributes=function(){return w===void 0&&S(this),w};let T=n.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return T===!1&&(T=i.getProgramParameter(m,Rc)),T},this.destroy=function(){r.releaseStatesOfProgram(this),i.deleteProgram(m),this.program=void 0},this.type=n.shaderType,this.name=n.shaderName,this.id=zc++,this.cacheKey=t,this.usedTimes=1,this.program=m,this.vertexShader=b,this.fragmentShader=x,this}var hl=0,gl=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e,t,n){let r=this._getShaderCacheForMaterial(e);return r.has(t)===!1&&(r.add(t),t.usedTimes++),r.has(n)===!1&&(r.add(n),n.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let e of t)e.usedTimes--,e.usedTimes===0&&this.shaderCache.delete(e.code);return this.materialCache.delete(e),this}getVertexShaderStage(e){return this._getShaderStage(e.vertexShader)}getFragmentShaderStage(e){return this._getShaderStage(e.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,n=t.get(e);return n===void 0&&(n=new Set,t.set(e,n)),n}_getShaderStage(e){let t=this.shaderCache,n=t.get(e);return n===void 0&&(n=new _l(e),t.set(e,n)),n}},_l=class{constructor(e){this.id=hl++,this.code=e,this.usedTimes=0}};function vl(e){return e===1030||e===37490||e===36285}function yl(e,t,n,r,i,a){let o=new _n,s=new gl,c=new Set,l=[],u=new Map,d=r.logarithmicDepthBuffer,f={MeshDepthMaterial:`depth`,MeshDistanceMaterial:`distance`,MeshNormalMaterial:`normal`,MeshBasicMaterial:`basic`,MeshLambertMaterial:`lambert`,MeshPhongMaterial:`phong`,MeshToonMaterial:`toon`,MeshStandardMaterial:`physical`,MeshPhysicalMaterial:`physical`,MeshMatcapMaterial:`matcap`,LineBasicMaterial:`basic`,LineDashedMaterial:`dashed`,PointsMaterial:`points`,ShadowMaterial:`shadow`,SpriteMaterial:`sprite`};function p(e){return c.add(e),e===0?`uv`:`uv${e}`}function m(i,o,l,u,m,h){let g=u.fog,_=m.geometry,v=i.isMeshStandardMaterial||i.isMeshLambertMaterial||i.isMeshPhongMaterial?u.environment:null,y=i.isMeshStandardMaterial||i.isMeshLambertMaterial&&!i.envMap||i.isMeshPhongMaterial&&!i.envMap,b=t.get(i.envMap||v,y),x=f[i.type],S=r.precision;i.precision!==null&&(S=r.getMaxPrecision(i.precision),S!==i.precision&&R(`WebGLProgram.getParameters:`,i.precision,`not supported, using`,S,`instead.`));let C=_.morphAttributes.position||_.morphAttributes.normal||_.morphAttributes.color,w=C===void 0?0:C.length,T=0;_.morphAttributes.position!==void 0&&(T=1),_.morphAttributes.normal!==void 0&&(T=2),_.morphAttributes.color!==void 0&&(T=3);let E,D,O,k;if(x){let e=qo[x];E=e.vertexShader,D=e.fragmentShader}else{E=i.vertexShader,D=i.fragmentShader;let e=s.getVertexShaderStage(i),t=s.getFragmentShaderStage(i);s.update(i,e,t),O=e.id,k=t.id}let A=e.getRenderTarget(),j=e.state.buffers.depth.getReversed(),M=m.isInstancedMesh===!0,ee=m.isBatchedMesh===!0,te=!!i.map,ne=!!i.matcap,N=!!b,P=N&&b.isPMREMTexture===!0,re=!!i.aoMap,ie=!!i.lightMap,ae=!!i.bumpMap&&i.wireframe===!1,oe=!!i.normalMap,se=!!i.displacementMap,ce=!!i.emissiveMap,le=!!i.metalnessMap,ue=!!i.roughnessMap,de=i.anisotropy>0,fe=i.clearcoat>0,pe=i.diffuseRoughness>0,me=i.dispersion>0,he=i.retroreflectivity>0,ge=i.iridescence>0,_e=i.sheen>0,ve=i.transmission>0,ye=de&&!!i.anisotropyMap,be=fe&&!!i.clearcoatMap,xe=fe&&!!i.clearcoatNormalMap,Se=fe&&!!i.clearcoatRoughnessMap,Ce=pe&&!!i.diffuseRoughnessMap,we=ge&&!!i.iridescenceMap,Te=ge&&!!i.iridescenceThicknessMap,Ee=_e&&!!i.sheenColorMap,De=_e&&!!i.sheenRoughnessMap,Oe=!!i.specularMap,ke=!!i.specularColorMap,Ae=!!i.specularIntensityMap,je=ve&&!!i.transmissionMap,Me=ve&&!!i.thicknessMap,Ne=!!i.gradientMap,Pe=!!i.alphaMap,F=i.alphaTest>0,Fe=!!i.alphaHash,Ie=!!i.extensions,Le=0;i.toneMapped&&(A===null||A.isXRRenderTarget===!0)&&(Le=e.toneMapping);let I=P?b.isCompressedCubeTexture?b.image[0].mipmaps:b.mipmaps:null,Re={shaderID:x,shaderType:i.type,shaderName:i.name,vertexShader:E,fragmentShader:D,defines:i.defines,customVertexShaderID:O,customFragmentShaderID:k,isRawShaderMaterial:i.isRawShaderMaterial===!0,glslVersion:i.glslVersion,precision:S,batching:ee,batchingColor:ee&&m._colorsTexture!==null,instancing:M,instancingColor:M&&m.instanceColor!==null,instancingMorph:M&&m.morphTexture!==null,outputColorSpace:A===null?e.outputColorSpace:A.isXRRenderTarget===!0?A.texture.colorSpace:Ut.workingColorSpace,alphaToCoverage:!!i.alphaToCoverage,map:te,matcap:ne,envMap:N,envMapMode:N&&b.mapping,envMapPMREM:P,envMapMaxLod:P?I.length-1:null,envMapSize:P?I[0].width:null,aoMap:re,lightMap:ie,bumpMap:ae,normalMap:oe,displacementMap:se,emissiveMap:ce,normalMapObjectSpace:oe&&i.normalMapType===1,normalMapTangentSpace:oe&&i.normalMapType===0,packedNormalMap:oe&&i.normalMapType===0&&vl(i.normalMap.format),metalnessMap:le,roughnessMap:ue,anisotropy:de,anisotropyMap:ye,clearcoat:fe,clearcoatMap:be,clearcoatNormalMap:xe,clearcoatRoughnessMap:Se,diffuseRoughness:pe,diffuseRoughnessMap:Ce,dispersion:me,retroreflection:he,iridescence:ge,iridescenceMap:we,iridescenceThicknessMap:Te,sheen:_e,sheenColorMap:Ee,sheenRoughnessMap:De,specularMap:Oe,specularColorMap:ke,specularIntensityMap:Ae,transmission:ve,transmissionMap:je,thicknessMap:Me,gradientMap:Ne,opaque:i.transparent===!1&&i.blending===1&&i.alphaToCoverage===!1,alphaMap:Pe,alphaTest:F,alphaHash:Fe,combine:i.combine,mapUv:te&&p(i.map.channel),aoMapUv:re&&p(i.aoMap.channel),lightMapUv:ie&&p(i.lightMap.channel),bumpMapUv:ae&&p(i.bumpMap.channel),normalMapUv:oe&&p(i.normalMap.channel),displacementMapUv:se&&p(i.displacementMap.channel),emissiveMapUv:ce&&p(i.emissiveMap.channel),metalnessMapUv:le&&p(i.metalnessMap.channel),roughnessMapUv:ue&&p(i.roughnessMap.channel),anisotropyMapUv:ye&&p(i.anisotropyMap.channel),clearcoatMapUv:be&&p(i.clearcoatMap.channel),clearcoatNormalMapUv:xe&&p(i.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:Se&&p(i.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:Ce&&p(i.diffuseRoughnessMap.channel),iridescenceMapUv:we&&p(i.iridescenceMap.channel),iridescenceThicknessMapUv:Te&&p(i.iridescenceThicknessMap.channel),sheenColorMapUv:Ee&&p(i.sheenColorMap.channel),sheenRoughnessMapUv:De&&p(i.sheenRoughnessMap.channel),specularMapUv:Oe&&p(i.specularMap.channel),specularColorMapUv:ke&&p(i.specularColorMap.channel),specularIntensityMapUv:Ae&&p(i.specularIntensityMap.channel),transmissionMapUv:je&&p(i.transmissionMap.channel),thicknessMapUv:Me&&p(i.thicknessMap.channel),alphaMapUv:Pe&&p(i.alphaMap.channel),vertexTangents:!!_.attributes.tangent&&(oe||de),vertexNormals:!!_.attributes.normal,vertexColors:i.vertexColors,vertexAlphas:i.vertexColors===!0&&!!_.attributes.color&&_.attributes.color.itemSize===4,pointsUvs:m.isPoints===!0&&!!_.attributes.uv&&(te||Pe),fog:!!g,useFog:i.fog===!0,fogExp2:!!g&&g.isFogExp2,flatShading:i.wireframe===!1&&(i.flatShading===!0||_.attributes.normal===void 0&&oe===!1&&(i.isMeshLambertMaterial||i.isMeshPhongMaterial||i.isMeshStandardMaterial||i.isMeshPhysicalMaterial)),sizeAttenuation:i.sizeAttenuation===!0,logarithmicDepthBuffer:d,reversedDepthBuffer:j,skinning:m.isSkinnedMesh===!0,hasPositionAttribute:_.attributes.position!==void 0,morphTargets:_.morphAttributes.position!==void 0,morphNormals:_.morphAttributes.normal!==void 0,morphColors:_.morphAttributes.color!==void 0,morphTargetsCount:w,morphTextureStride:T,numSunLights:o.sun.length,numDirLights:o.directional.length,numPointLights:o.point.length,numSpotLights:o.spot.length,numSpotLightMaps:o.spotLightMap.length,numRectAreaLights:o.rectArea.length,numHemiLights:o.hemi.length,numSunLightShadows:o.sunShadowMap.length,numDirLightShadows:o.directionalShadowMap.length,numPointLightShadows:o.pointShadowMap.length,numSpotLightShadows:o.spotShadowMap.length,numSpotLightShadowsWithMaps:o.numSpotLightShadowsWithMaps,numLightProbes:o.numLightProbes,numLightProbeGrids:h.filter(e=>e.texture!==null).length,numClippingPlanes:a.numPlanes,numClipIntersection:a.numIntersection,dithering:i.dithering,shadowMapEnabled:e.shadowMap.enabled&&l.length>0,shadowMapType:e.shadowMap.type,toneMapping:Le,decodeVideoTexture:te&&i.map.isVideoTexture===!0&&Ut.getTransfer(i.map.colorSpace)===`srgb`,decodeVideoTextureEmissive:ce&&i.emissiveMap.isVideoTexture===!0&&Ut.getTransfer(i.emissiveMap.colorSpace)===`srgb`,premultipliedAlpha:i.premultipliedAlpha,doubleSided:i.side===2,flipSided:i.side===1,useDepthPacking:i.depthPacking>=0,depthPacking:i.depthPacking||0,index0AttributeName:i.index0AttributeName,extensionClipCullDistance:Ie&&i.extensions.clipCullDistance===!0&&n.has(`WEBGL_clip_cull_distance`),extensionMultiDraw:(Ie&&i.extensions.multiDraw===!0||ee)&&n.has(`WEBGL_multi_draw`),rendererExtensionParallelShaderCompile:n.has(`KHR_parallel_shader_compile`),customProgramCacheKey:i.customProgramCacheKey()};return Re.vertexUv1s=c.has(1),Re.vertexUv2s=c.has(2),Re.vertexUv3s=c.has(3),c.clear(),Re}function h(t){let n=[];if(t.shaderID?n.push(t.shaderID):(n.push(t.customVertexShaderID),n.push(t.customFragmentShaderID)),t.defines!==void 0)for(let e in t.defines)n.push(e),n.push(t.defines[e]);return t.isRawShaderMaterial===!1&&(g(n,t),_(n,t),n.push(e.outputColorSpace)),n.push(t.customProgramCacheKey),n.join()}function g(e,t){e.push(t.precision),e.push(t.outputColorSpace),e.push(t.envMapMode),e.push(t.envMapPMREM),e.push(t.envMapMaxLod),e.push(t.envMapSize),e.push(t.mapUv),e.push(t.alphaMapUv),e.push(t.lightMapUv),e.push(t.aoMapUv),e.push(t.bumpMapUv),e.push(t.normalMapUv),e.push(t.displacementMapUv),e.push(t.emissiveMapUv),e.push(t.metalnessMapUv),e.push(t.roughnessMapUv),e.push(t.anisotropyMapUv),e.push(t.clearcoatMapUv),e.push(t.clearcoatNormalMapUv),e.push(t.clearcoatRoughnessMapUv),e.push(t.diffuseRoughnessMapUv),e.push(t.iridescenceMapUv),e.push(t.iridescenceThicknessMapUv),e.push(t.sheenColorMapUv),e.push(t.sheenRoughnessMapUv),e.push(t.specularMapUv),e.push(t.specularColorMapUv),e.push(t.specularIntensityMapUv),e.push(t.transmissionMapUv),e.push(t.thicknessMapUv),e.push(t.combine),e.push(t.fogExp2),e.push(t.sizeAttenuation),e.push(t.morphTargetsCount),e.push(t.numSunLights),e.push(t.numDirLights),e.push(t.numPointLights),e.push(t.numSpotLights),e.push(t.numSpotLightMaps),e.push(t.numHemiLights),e.push(t.numRectAreaLights),e.push(t.numSunLightShadows),e.push(t.numDirLightShadows),e.push(t.numPointLightShadows),e.push(t.numSpotLightShadows),e.push(t.numSpotLightShadowsWithMaps),e.push(t.numLightProbes),e.push(t.numLightProbeGrids),e.push(t.shadowMapType),e.push(t.toneMapping),e.push(t.numClippingPlanes),e.push(t.numClipIntersection),e.push(t.depthPacking)}function _(e,t){o.disableAll(),t.instancing&&o.enable(0),t.instancingColor&&o.enable(1),t.instancingMorph&&o.enable(2),t.matcap&&o.enable(3),t.envMap&&o.enable(4),t.normalMapObjectSpace&&o.enable(5),t.normalMapTangentSpace&&o.enable(6),t.clearcoat&&o.enable(7),t.iridescence&&o.enable(8),t.alphaTest&&o.enable(9),t.vertexColors&&o.enable(10),t.vertexAlphas&&o.enable(11),t.vertexUv1s&&o.enable(12),t.vertexUv2s&&o.enable(13),t.vertexUv3s&&o.enable(14),t.vertexTangents&&o.enable(15),t.anisotropy&&o.enable(16),t.alphaHash&&o.enable(17),t.batching&&o.enable(18),t.dispersion&&o.enable(19),t.retroreflection&&o.enable(24),t.diffuseRoughness&&o.enable(25),t.batchingColor&&o.enable(20),t.gradientMap&&o.enable(21),t.packedNormalMap&&o.enable(22),t.vertexNormals&&o.enable(23),e.push(o.mask),o.disableAll(),t.fog&&o.enable(0),t.useFog&&o.enable(1),t.flatShading&&o.enable(2),t.logarithmicDepthBuffer&&o.enable(3),t.reversedDepthBuffer&&o.enable(4),t.skinning&&o.enable(5),t.morphTargets&&o.enable(6),t.morphNormals&&o.enable(7),t.morphColors&&o.enable(8),t.premultipliedAlpha&&o.enable(9),t.shadowMapEnabled&&o.enable(10),t.doubleSided&&o.enable(11),t.flipSided&&o.enable(12),t.useDepthPacking&&o.enable(13),t.dithering&&o.enable(14),t.transmission&&o.enable(15),t.sheen&&o.enable(16),t.opaque&&o.enable(17),t.pointsUvs&&o.enable(18),t.decodeVideoTexture&&o.enable(19),t.decodeVideoTextureEmissive&&o.enable(20),t.alphaToCoverage&&o.enable(21),t.numLightProbeGrids>0&&o.enable(22),t.hasPositionAttribute&&o.enable(23),e.push(o.mask)}function v(e){let t=f[e.type],n;if(t){let e=qo[t];n=Aa.clone(e.uniforms)}else n=e.uniforms;return n}function y(t,n){let r=u.get(n);return r===void 0?(r=new ml(e,n,t,i),l.push(r),u.set(n,r)):++r.usedTimes,r}function b(e){if(--e.usedTimes===0){let t=l.indexOf(e);l[t]=l[l.length-1],l.pop(),u.delete(e.cacheKey),e.destroy()}}function x(e){s.remove(e)}function S(){s.dispose()}return{getParameters:m,getProgramCacheKey:h,getUniforms:v,acquireProgram:y,releaseProgram:b,releaseShaderCache:x,programs:l,dispose:S}}function bl(){let e=new WeakMap;function t(t){return e.has(t)}function n(t){let n=e.get(t);return n===void 0&&(n={},e.set(t,n)),n}function r(t){e.delete(t)}function i(t,n,r){e.get(t)[n]=r}function a(){e=new WeakMap}return{has:t,get:n,remove:r,update:i,dispose:a}}function xl(e,t){return e.groupOrder===t.groupOrder?e.renderOrder===t.renderOrder?e.material.id===t.material.id?e.materialVariant===t.materialVariant?e.z===t.z?e.id-t.id:e.z-t.z:e.materialVariant-t.materialVariant:e.material.id-t.material.id:e.renderOrder-t.renderOrder:e.groupOrder-t.groupOrder}function Sl(e,t){return e.groupOrder===t.groupOrder?e.renderOrder===t.renderOrder?e.z===t.z?e.id-t.id:t.z-e.z:e.renderOrder-t.renderOrder:e.groupOrder-t.groupOrder}function Cl(){let e=[],t=0,n=[],r=[],i=[];function a(){t=0,n.length=0,r.length=0,i.length=0}function o(e){let t=0;return e.isInstancedMesh&&(t+=2),e.isSkinnedMesh&&(t+=1),t}function s(n,r,i,a,s,c){let l=e[t];return l===void 0?(l={id:n.id,object:n,geometry:r,material:i,materialVariant:o(n),groupOrder:a,renderOrder:n.renderOrder,z:s,group:c},e[t]=l):(l.id=n.id,l.object=n,l.geometry=r,l.material=i,l.materialVariant=o(n),l.groupOrder=a,l.renderOrder=n.renderOrder,l.z=s,l.group=c),t++,l}function c(e,t,a,o,c,l,u){u.reversedDepth===!0&&(c=-c);let d=s(e,t,a,o,c,l);a.transmission>0?r.push(d):a.transparent===!0?i.push(d):n.push(d)}function l(e,t,a,o,c,l){let u=s(e,t,a,o,c,l);a.transmission>0?r.unshift(u):a.transparent===!0?i.unshift(u):n.unshift(u)}function u(e,t){n.length>1&&n.sort(e||xl),r.length>1&&r.sort(t||Sl),i.length>1&&i.sort(t||Sl)}function d(){for(let n=t,r=e.length;n<r;n++){let t=e[n];if(t.id===null)break;t.id=null,t.object=null,t.geometry=null,t.material=null,t.group=null}}return{opaque:n,transmissive:r,transparent:i,init:a,push:c,unshift:l,finish:d,sort:u}}function wl(){let e=new WeakMap;function t(t,n){let r=e.get(t),i;return r===void 0?(i=new Cl,e.set(t,[i])):n>=r.length?(i=new Cl,r.push(i)):i=r[n],i}function n(){e=new WeakMap}return{get:t,dispose:n}}function Tl(){let e={};return{get:function(t){if(e[t.id]!==void 0)return e[t.id];let n;switch(t.type){case`SunLight`:case`DirectionalLight`:n={direction:new V,color:new W};break;case`SpotLight`:n={position:new V,direction:new V,color:new W,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case`PointLight`:n={position:new V,color:new W,distance:0,decay:0};break;case`HemisphereLight`:n={direction:new V,skyColor:new W,groundColor:new W};break;case`RectAreaLight`:n={color:new W,position:new V,halfWidth:new V,halfHeight:new V}}return e[t.id]=n,n}}}function El(){let e={};return{get:function(t){if(e[t.id]!==void 0)return e[t.id];let n;switch(t.type){case`SunLight`:case`DirectionalLight`:case`SpotLight`:n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new B};break;case`PointLight`:n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new B,shadowCameraNear:1,shadowCameraFar:1e3}}return e[t.id]=n,n}}}var Dl=0;function Ol(e,t){return(t.castShadow?2:0)-(e.castShadow?2:0)+ +!!t.map-!!e.map}function kl(e){let t=new Tl,n=El(),r={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let e=0;e<9;e++)r.probe.push(new V);let i=new V,a=new on,o=new on;function s(i){let a=0,o=0,s=0;for(let e=0;e<9;e++)r.probe[e].set(0,0,0);let c=0,l=0,u=0,d=0,f=0,p=0,m=0,h=0,g=0,_=0,v=0,y=0,b=0,x=0;i.sort(Ol);for(let e=0,S=i.length;e<S;e++){let S=i[e],C=S.color,w=S.intensity,T=S.distance,E=null;if(S.shadow&&S.shadow.map&&(E=S.shadow.map.texture.format===1030?S.shadow.map.texture:S.shadow.map.depthTexture||S.shadow.map.texture),S.isAmbientLight)a+=C.r*w,o+=C.g*w,s+=C.b*w;else if(S.isLightProbe){for(let e=0;e<9;e++)r.probe[e].addScaledVector(S.sh.coefficients[e],w);x++}else if(S.isSunLight){let e=t.get(S);if(e.color.copy(S.color).multiplyScalar(S.intensity),S.castShadow){let e=S.shadow,t=n.get(S);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize.copy(e.mapSize).multiply(e.getFrameExtents()),r.sunShadow[l]=t,r.sunShadowMap[l]=E;let i=e.getViewportCount();for(let t=0;t<i;t++)r.sunShadowMatrix[u+t]=e.getMatrix(t),r.sunShadowCascade[u+t]=e._cascadeData[t];u+=i,l++}r.sun[c]=e,c++}else if(S.isDirectionalLight){let e=t.get(S);if(e.color.copy(S.color).multiplyScalar(S.intensity),S.castShadow){let e=S.shadow,t=n.get(S);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize=e.mapSize,r.directionalShadow[d]=t,r.directionalShadowMap[d]=E,r.directionalShadowMatrix[d]=S.shadow.matrix,g++}r.directional[d]=e,d++}else if(S.isSpotLight){let e=t.get(S);e.position.setFromMatrixPosition(S.matrixWorld),e.color.copy(C).multiplyScalar(w),e.distance=T,e.coneCos=Math.cos(S.angle),e.penumbraCos=Math.cos(S.angle*(1-S.penumbra)),e.decay=S.decay,r.spot[p]=e;let i=S.shadow;if(S.map&&(r.spotLightMap[y]=S.map,y++,i.updateMatrices(S),S.castShadow&&b++),r.spotLightMatrix[p]=i.matrix,S.castShadow){let e=n.get(S);e.shadowIntensity=i.intensity,e.shadowBias=i.bias,e.shadowNormalBias=i.normalBias,e.shadowRadius=i.radius,e.shadowMapSize=i.mapSize,r.spotShadow[p]=e,r.spotShadowMap[p]=E,v++}p++}else if(S.isRectAreaLight){let e=t.get(S);e.color.copy(C).multiplyScalar(w),e.halfWidth.set(S.width*.5,0,0),e.halfHeight.set(0,S.height*.5,0),r.rectArea[m]=e,m++}else if(S.isPointLight){let e=t.get(S);if(e.color.copy(S.color).multiplyScalar(S.intensity),e.distance=S.distance,e.decay=S.decay,S.castShadow){let e=S.shadow,t=n.get(S);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize=e.mapSize,t.shadowCameraNear=e.camera.near,t.shadowCameraFar=e.camera.far,r.pointShadow[f]=t,r.pointShadowMap[f]=E,r.pointShadowMatrix[f]=S.shadow.matrix,_++}r.point[f]=e,f++}else if(S.isHemisphereLight){let e=t.get(S);e.skyColor.copy(S.color).multiplyScalar(w),e.groundColor.copy(S.groundColor).multiplyScalar(w),r.hemi[h]=e,h++}}m>0&&(e.has(`OES_texture_float_linear`)===!0?(r.rectAreaLTC1=J.LTC_FLOAT_1,r.rectAreaLTC2=J.LTC_FLOAT_2):(r.rectAreaLTC1=J.LTC_HALF_1,r.rectAreaLTC2=J.LTC_HALF_2)),r.ambient[0]=a,r.ambient[1]=o,r.ambient[2]=s;let S=r.hash;(S.sunLength!==c||S.directionalLength!==d||S.pointLength!==f||S.spotLength!==p||S.rectAreaLength!==m||S.hemiLength!==h||S.numSunShadows!==l||S.numDirectionalShadows!==g||S.numPointShadows!==_||S.numSpotShadows!==v||S.numSpotMaps!==y||S.numLightProbes!==x)&&(r.sun.length=c,r.directional.length=d,r.spot.length=p,r.rectArea.length=m,r.point.length=f,r.hemi.length=h,r.sunShadow.length=l,r.sunShadowMap.length=l,r.sunShadowMatrix.length=u,r.sunShadowCascade.length=u,r.directionalShadow.length=g,r.directionalShadowMap.length=g,r.directionalShadowMatrix.length=g,r.pointShadow.length=_,r.pointShadowMap.length=_,r.pointShadowMatrix.length=_,r.spotShadow.length=v,r.spotShadowMap.length=v,r.spotLightMatrix.length=v+y-b,r.spotLightMap.length=y,r.numSpotLightShadowsWithMaps=b,r.numLightProbes=x,S.sunLength=c,S.directionalLength=d,S.pointLength=f,S.spotLength=p,S.rectAreaLength=m,S.hemiLength=h,S.numSunShadows=l,S.numDirectionalShadows=g,S.numPointShadows=_,S.numSpotShadows=v,S.numSpotMaps=y,S.numLightProbes=x,r.version=Dl++)}function c(e,t){let n=0,s=0,c=0,l=0,u=0,d=0,f=t.matrixWorldInverse;for(let t=0,p=e.length;t<p;t++){let p=e[t];if(p.isSunLight){let e=r.sun[n];e.direction.setFromMatrixPosition(p.matrixWorld),e.direction.transformDirection(f),n++}else if(p.isDirectionalLight){let e=r.directional[s];e.direction.setFromMatrixPosition(p.matrixWorld),i.setFromMatrixPosition(p.target.matrixWorld),e.direction.sub(i),e.direction.transformDirection(f),s++}else if(p.isSpotLight){let e=r.spot[l];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),e.direction.setFromMatrixPosition(p.matrixWorld),i.setFromMatrixPosition(p.target.matrixWorld),e.direction.sub(i),e.direction.transformDirection(f),l++}else if(p.isRectAreaLight){let e=r.rectArea[u];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),o.identity(),a.copy(p.matrixWorld),a.premultiply(f),o.extractRotation(a),e.halfWidth.set(p.width*.5,0,0),e.halfHeight.set(0,p.height*.5,0),e.halfWidth.applyMatrix4(o),e.halfHeight.applyMatrix4(o),u++}else if(p.isPointLight){let e=r.point[c];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),c++}else if(p.isHemisphereLight){let e=r.hemi[d];e.direction.setFromMatrixPosition(p.matrixWorld),e.direction.transformDirection(f),d++}}}return{setup:s,setupView:c,state:r}}function Al(e){let t=new kl(e),n=[],r=[],i=[];function a(e){u.camera=e,n.length=0,r.length=0,i.length=0}function o(e){e.isLightProbeGrid?i.push(e):n.push(e)}function s(e){r.push(e)}function c(){t.setup(n),i.sort((e,t)=>e.priority-t.priority||e.id-t.id)}function l(e){t.setupView(n,e)}let u={lightsArray:n,shadowsArray:r,lightProbeGridArray:i,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:a,state:u,setupLights:c,setupLightsView:l,pushLight:o,pushShadow:s}}function jl(e){let t=new WeakMap;function n(n,r=0){let i=t.get(n),a;return i===void 0?(a=new Al(e),t.set(n,[a])):r>=i.length?(a=new Al(e),i.push(a)):a=i[r],a}function r(){t=new WeakMap}return{get:n,dispose:r}}var Ml=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,Nl=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,Pl=[new V(1,0,0),new V(-1,0,0),new V(0,1,0),new V(0,-1,0),new V(0,0,1),new V(0,0,-1)],Fl=[new V(0,-1,0),new V(0,-1,0),new V(0,0,1),new V(0,0,-1),new V(0,-1,0),new V(0,-1,0)],Il=new on,Ll=new V,Rl=new V;function zl(e,t,n){let r=new Vi,i=new B,a=new B,o=new en,s=new Ia,c=new La,l={},u=n.maxTextureSize,d={0:1,1:0,2:2},f=new Na({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new B},radius:{value:4}},vertexShader:Ml,fragmentShader:Nl}),p=f.clone();p.defines.HORIZONTAL_PASS=1;let m=new Ir;m.setAttribute(`position`,new xr(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let h=new G(m,f),g=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=1;let _=this.type;this.render=function(t,n,s){if(g.enabled===!1||g.autoUpdate===!1&&g.needsUpdate===!1||t.length===0)return;this.type===2&&(R(`WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead.`),this.type=1);let c=e.getRenderTarget(),l=e.getActiveCubeFace(),d=e.getActiveMipmapLevel(),f=e.state;f.setBlending(0),f.buffers.depth.getReversed()===!0?f.buffers.color.setClear(0,0,0,0):f.buffers.color.setClear(1,1,1,1),f.buffers.depth.setTest(!0),f.setScissorTest(!1);let p=_!==this.type;p&&n.traverse(function(e){e.material&&(Array.isArray(e.material)?e.material.forEach(e=>e.needsUpdate=!0):e.material.needsUpdate=!0)});for(let c=0,l=t.length;c<l;c++){let l=t[c],d=l.shadow;if(d===void 0){R(`WebGLShadowMap:`,l,`has no shadow.`);continue}if(d.autoUpdate===!1&&d.needsUpdate===!1)continue;i.copy(d.mapSize);let m=d.getFrameExtents();i.multiply(m),a.copy(d.mapSize),(i.x>u||i.y>u)&&(i.x>u&&(a.x=Math.floor(u/m.x),i.x=a.x*m.x,d.mapSize.x=a.x),i.y>u&&(a.y=Math.floor(u/m.y),i.y=a.y*m.y,d.mapSize.y=a.y));let h=e.state.buffers.depth.getReversed();if(d.camera._reversedDepth=h,d.map===null||p===!0){if(d.map!==null&&(d.map.depthTexture!==null&&(d.map.depthTexture.dispose(),d.map.depthTexture=null),d.map.dispose()),this.type===3){if(l.isPointLight){R(`WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.`);continue}d.map=new nn(i.x,i.y,{format:ge,type:re,minFilter:O,magFilter:O,generateMipmaps:!1}),d.map.texture.name=l.name+`.shadowMap`,d.map.depthTexture=new fa(i.x,i.y,P),d.map.depthTexture.name=l.name+`.shadowMapDepth`,d.map.depthTexture.format=fe,d.map.depthTexture.compareFunction=null,d.map.depthTexture.minFilter=T,d.map.depthTexture.magFilter=T}else l.isPointLight?(d.map=new ns(i.x),d.map.depthTexture=new pa(i.x,N)):(d.map=new nn(i.x,i.y),d.map.depthTexture=new fa(i.x,i.y,N)),d.map.depthTexture.name=l.name+`.shadowMap`,d.map.depthTexture.format=fe,this.type===1?(d.map.depthTexture.compareFunction=h?518:515,d.map.depthTexture.minFilter=O,d.map.depthTexture.magFilter=O):(d.map.depthTexture.compareFunction=null,d.map.depthTexture.minFilter=T,d.map.depthTexture.magFilter=T);d.camera.updateProjectionMatrix()}d.map.isWebGLCubeRenderTarget!==!0&&(d.map.width!==i.x||d.map.height!==i.y)&&d.map.setSize(i.x,i.y);let g=d.map.isWebGLCubeRenderTarget?6:d.getViewportCount();l.isPointLight!==!0&&d.updateMatrices(l,s);let _=d.camera.layers.mask&0xfffffffe?d.camera.layers:s.layers;for(let t=0;t<g;t++){let i=d.getCamera(t);if(l.isPointLight){let e=d.camera,n=d.matrix,r=l.distance||e.far;r!==e.far&&(e.far=r,e.updateProjectionMatrix()),Ll.setFromMatrixPosition(l.matrixWorld),e.position.copy(Ll),Rl.copy(e.position),Rl.add(Pl[t]),e.up.copy(Fl[t]),e.lookAt(Rl),e.updateMatrixWorld(),n.makeTranslation(-Ll.x,-Ll.y,-Ll.z),Il.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),d._frustum.setFromProjectionMatrix(Il,e.coordinateSystem,e.reversedDepth)}if(d.map.isWebGLCubeRenderTarget)e.setRenderTarget(d.map,t),e.clear();else{t===0&&(e.setRenderTarget(d.map),e.clear());let n=d.getViewport(t);o.set(a.x*n.x,a.y*n.y,a.x*n.z,a.y*n.w),f.viewport(o)}r=d.getFrustum(t),b(n,s,i,l,_,this.type)}d.isPointLightShadow!==!0&&this.type===3&&v(d,s),d.needsUpdate=!1}_=this.type,g.needsUpdate=!1,e.setRenderTarget(c,l,d)};function v(n,r){let a=t.update(h);f.defines.VSM_SAMPLES!==n.blurSamples&&(f.defines.VSM_SAMPLES=n.blurSamples,p.defines.VSM_SAMPLES=n.blurSamples,f.needsUpdate=!0,p.needsUpdate=!0),n.mapPass===null?n.mapPass=new nn(i.x,i.y,{format:ge,type:re}):(n.mapPass.width!==n.map.width||n.mapPass.height!==n.map.height)&&n.mapPass.setSize(n.map.width,n.map.height),f.uniforms.shadow_pass.value=n.map.depthTexture,f.uniforms.resolution.value.set(n.map.width,n.map.height),f.uniforms.radius.value=n.radius,e.setRenderTarget(n.mapPass),e.clear(),e.renderBufferDirect(r,null,a,f,h,null),p.uniforms.shadow_pass.value=n.mapPass.texture,p.uniforms.resolution.value.set(n.map.width,n.map.height),p.uniforms.radius.value=n.radius,e.setRenderTarget(n.map),e.clear(),e.renderBufferDirect(r,null,a,p,h,null)}function y(t,n,r,i){let a=null,o=r.isPointLight===!0?t.customDistanceMaterial:t.customDepthMaterial;if(o!==void 0)a=o;else if(a=r.isPointLight===!0?c:s,e.localClippingEnabled&&n.clipShadows===!0&&Array.isArray(n.clippingPlanes)&&n.clippingPlanes.length!==0||n.displacementMap&&n.displacementScale!==0||n.alphaMap&&n.alphaTest>0||n.map&&n.alphaTest>0||n.alphaToCoverage===!0){let e=a.uuid,t=n.uuid,r=l[e];r===void 0&&(r={},l[e]=r);let i=r[t];i===void 0&&(i=a.clone(),r[t]=i,n.addEventListener(`dispose`,x)),a=i}if(a.visible=n.visible,a.wireframe=n.wireframe,i===3?a.side=n.shadowSide===null?n.side:n.shadowSide:a.side=n.shadowSide===null?d[n.side]:n.shadowSide,a.alphaMap=n.alphaMap,a.alphaTest=n.alphaToCoverage===!0?.5:n.alphaTest,a.map=n.map,a.clipShadows=n.clipShadows,a.clippingPlanes=n.clippingPlanes,a.clipIntersection=n.clipIntersection,a.displacementMap=n.displacementMap,a.displacementScale=n.displacementScale,a.displacementBias=n.displacementBias,a.wireframeLinewidth=n.wireframeLinewidth,a.linewidth=n.linewidth,r.isPointLight===!0&&a.isMeshDistanceMaterial===!0){let t=e.properties.get(a);t.light=r}return a}function b(n,i,a,o,s,c){if(n.visible===!1)return;if(n.layers.test(s)&&(n.isMesh||n.isLine||n.isPoints)&&(n.castShadow||n.receiveShadow&&c===3)&&(!n.frustumCulled||n.intersectsFrustum(r))){n.modelViewMatrix.multiplyMatrices(a.matrixWorldInverse,n.matrixWorld);let r=t.update(n),s=n.material;if(Array.isArray(s)){let t=r.groups;for(let l=0,u=t.length;l<u;l++){let u=t[l],d=s[u.materialIndex];if(d&&d.visible){let t=y(n,d,o,c);n.onBeforeShadow(e,n,i,a,r,t,u),e.renderBufferDirect(a,null,r,t,n,u),n.onAfterShadow(e,n,i,a,r,t,u)}}}else if(s.visible){let t=y(n,s,o,c);n.onBeforeShadow(e,n,i,a,r,t,null),e.renderBufferDirect(a,null,r,t,n,null),n.onAfterShadow(e,n,i,a,r,t,null)}}let l=n.children;for(let e=0,t=l.length;e<t;e++)b(l[e],i,a,o,s,c)}function x(e){e.target.removeEventListener(`dispose`,x);for(let t in l){let n=l[t],r=e.target.uuid;r in n&&(n[r].dispose(),delete n[r])}}}function Bl(e,t){function n(){let t=!1,n=new en,r=null,i=new en(0,0,0,0);return{setMask:function(n){r!==n&&!t&&(e.colorMask(n,n,n,n),r=n)},setLocked:function(e){t=e},setClear:function(t,r,a,o,s){s===!0&&(t*=o,r*=o,a*=o),n.set(t,r,a,o),i.equals(n)===!1&&(e.clearColor(t,r,a,o),i.copy(n))},reset:function(){t=!1,r=null,i.set(-1,0,0,0)}}}function r(){let n=!1,r=!1,i=null,a=null,o=null;return{setReversed:function(e){if(r!==e){let n=t.get(`EXT_clip_control`);e?n.clipControlEXT(n.LOWER_LEFT_EXT,n.ZERO_TO_ONE_EXT):n.clipControlEXT(n.LOWER_LEFT_EXT,n.NEGATIVE_ONE_TO_ONE_EXT),r=e;let i=o;o=null,this.setClear(i)}},getReversed:function(){return r},setTest:function(t){t?le(e.DEPTH_TEST):ue(e.DEPTH_TEST)},setMask:function(t){i!==t&&!n&&(e.depthMask(t),i=t)},setFunc:function(t){if(r&&(t=Ct[t]),a!==t){switch(t){case 0:e.depthFunc(e.NEVER);break;case 1:e.depthFunc(e.ALWAYS);break;case 2:e.depthFunc(e.LESS);break;case 3:e.depthFunc(e.LEQUAL);break;case 4:e.depthFunc(e.EQUAL);break;case 5:e.depthFunc(e.GEQUAL);break;case 6:e.depthFunc(e.GREATER);break;case 7:e.depthFunc(e.NOTEQUAL);break;default:e.depthFunc(e.LEQUAL)}a=t}},setLocked:function(e){n=e},setClear:function(t){o!==t&&(o=t,r&&(t=1-t),e.clearDepth(t))},reset:function(){n=!1,i=null,a=null,o=null,r=!1}}}function i(){let t=!1,n=null,r=null,i=null,a=null,o=null,s=null,c=null,l=null;return{setTest:function(n){t||(n?le(e.STENCIL_TEST):ue(e.STENCIL_TEST))},setMask:function(r){n!==r&&!t&&(e.stencilMask(r),n=r)},setFunc:function(t,n,o){(r!==t||i!==n||a!==o)&&(e.stencilFunc(t,n,o),r=t,i=n,a=o)},setOp:function(t,n,r){(o!==t||s!==n||c!==r)&&(e.stencilOp(t,n,r),o=t,s=n,c=r)},setLocked:function(e){t=e},setClear:function(t){l!==t&&(e.clearStencil(t),l=t)},reset:function(){t=!1,n=null,r=null,i=null,a=null,o=null,s=null,c=null,l=null}}}let a=new n,o=new r,s=new i,c={},l=new WeakMap,u={},d={},f={},p=new WeakMap,m=[],h=null,g=!1,_=null,v=null,y=null,b=null,x=null,S=null,C=null,w=new W(0,0,0),T=0,E=!1,D=null,O=null,k=null,A=null,j=null,M=e.getParameter(e.MAX_COMBINED_TEXTURE_IMAGE_UNITS),ee=!1,te=0,ne=e.getParameter(e.VERSION);ne.indexOf(`WebGL`)===-1?ne.indexOf(`OpenGL ES`)!==-1&&(te=parseFloat(/^OpenGL ES (\d)/.exec(ne)[1]),ee=te>=2):(te=parseFloat(/^WebGL (\d)/.exec(ne)[1]),ee=te>=1);let N=null,P={},re=e.getParameter(e.SCISSOR_BOX),ie=e.getParameter(e.VIEWPORT),ae=new en().fromArray(re),oe=new en().fromArray(ie);function se(t,n,r,i){let a=new Uint8Array(4),o=e.createTexture();e.bindTexture(t,o),e.texParameteri(t,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(t,e.TEXTURE_MAG_FILTER,e.NEAREST);for(let o=0;o<r;o++)t===e.TEXTURE_3D||t===e.TEXTURE_2D_ARRAY?e.texImage3D(n,0,e.RGBA,1,1,i,0,e.RGBA,e.UNSIGNED_BYTE,a):e.texImage2D(n+o,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,a);return o}let ce={};ce[e.TEXTURE_2D]=se(e.TEXTURE_2D,e.TEXTURE_2D,1),ce[e.TEXTURE_CUBE_MAP]=se(e.TEXTURE_CUBE_MAP,e.TEXTURE_CUBE_MAP_POSITIVE_X,6),ce[e.TEXTURE_2D_ARRAY]=se(e.TEXTURE_2D_ARRAY,e.TEXTURE_2D_ARRAY,1,1),ce[e.TEXTURE_3D]=se(e.TEXTURE_3D,e.TEXTURE_3D,1,1),a.setClear(0,0,0,1),o.setClear(1),s.setClear(0),le(e.DEPTH_TEST),o.setFunc(3),ve(!1),ye(1),le(e.CULL_FACE),ge(0);function le(t){u[t]!==!0&&(e.enable(t),u[t]=!0)}function ue(t){u[t]!==!1&&(e.disable(t),u[t]=!1)}function de(t,n){return f[t]!==n&&(e.bindFramebuffer(t,n),f[t]=n,t===e.DRAW_FRAMEBUFFER&&(f[e.FRAMEBUFFER]=n),t===e.FRAMEBUFFER&&(f[e.DRAW_FRAMEBUFFER]=n),!0)}function fe(t,n){let r=m,i=!1;if(t){r=p.get(n),r===void 0&&(r=[],p.set(n,r));let a=t.textures;if(r.length!==a.length||r[0]!==e.COLOR_ATTACHMENT0){for(let t=0,n=a.length;t<n;t++)r[t]=e.COLOR_ATTACHMENT0+t;r.length=a.length,i=!0}}else r[0]!==e.BACK&&(r[0]=e.BACK,i=!0);i&&e.drawBuffers(r)}function pe(t){return h!==t&&(e.useProgram(t),h=t,!0)}let me={100:e.FUNC_ADD,101:e.FUNC_SUBTRACT,102:e.FUNC_REVERSE_SUBTRACT};me[103]=e.MIN,me[104]=e.MAX;let he={200:e.ZERO,201:e.ONE,202:e.SRC_COLOR,204:e.SRC_ALPHA,210:e.SRC_ALPHA_SATURATE,208:e.DST_COLOR,206:e.DST_ALPHA,203:e.ONE_MINUS_SRC_COLOR,205:e.ONE_MINUS_SRC_ALPHA,209:e.ONE_MINUS_DST_COLOR,207:e.ONE_MINUS_DST_ALPHA,211:e.CONSTANT_COLOR,212:e.ONE_MINUS_CONSTANT_COLOR,213:e.CONSTANT_ALPHA,214:e.ONE_MINUS_CONSTANT_ALPHA};function ge(t,n,r,i,a,o,s,c,l,u){if(t===0)g===!0&&(ue(e.BLEND),g=!1);else if(g===!1&&(le(e.BLEND),g=!0),t!==5){if(t!==_||u!==E){if((v!==100||x!==100)&&(e.blendEquation(e.FUNC_ADD),v=100,x=100),u)switch(t){case 1:e.blendFuncSeparate(e.ONE,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA);break;case 2:e.blendFunc(e.ONE,e.ONE);break;case 3:e.blendFuncSeparate(e.ZERO,e.ONE_MINUS_SRC_COLOR,e.ZERO,e.ONE);break;case 4:e.blendFuncSeparate(e.DST_COLOR,e.ONE_MINUS_SRC_ALPHA,e.ZERO,e.ONE);break;default:z(`WebGLState: Invalid blending: `,t)}else switch(t){case 1:e.blendFuncSeparate(e.SRC_ALPHA,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA);break;case 2:e.blendFuncSeparate(e.SRC_ALPHA,e.ONE,e.ONE,e.ONE);break;case 3:z(`WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true`);break;case 4:z(`WebGLState: MultiplyBlending requires material.premultipliedAlpha = true`);break;default:z(`WebGLState: Invalid blending: `,t)}y=null,b=null,S=null,C=null,w.set(0,0,0),T=0,_=t,E=u}}else a||=n,o||=r,s||=i,(n!==v||a!==x)&&(e.blendEquationSeparate(me[n],me[a]),v=n,x=a),(r!==y||i!==b||o!==S||s!==C)&&(e.blendFuncSeparate(he[r],he[i],he[o],he[s]),y=r,b=i,S=o,C=s),(c.equals(w)===!1||l!==T)&&(e.blendColor(c.r,c.g,c.b,l),w.copy(c),T=l),_=t,E=!1}function _e(t,n){t.side===2?ue(e.CULL_FACE):le(e.CULL_FACE);let r=t.side===1;n&&(r=!r),ve(r),t.blending===1&&t.transparent===!1?ge(0):ge(t.blending,t.blendEquation,t.blendSrc,t.blendDst,t.blendEquationAlpha,t.blendSrcAlpha,t.blendDstAlpha,t.blendColor,t.blendAlpha,t.premultipliedAlpha),o.setFunc(t.depthFunc),o.setTest(t.depthTest),o.setMask(t.depthWrite),a.setMask(t.colorWrite);let i=t.stencilWrite;s.setTest(i),i&&(s.setMask(t.stencilWriteMask),s.setFunc(t.stencilFunc,t.stencilRef,t.stencilFuncMask),s.setOp(t.stencilFail,t.stencilZFail,t.stencilZPass)),xe(t.polygonOffset,t.polygonOffsetFactor,t.polygonOffsetUnits),t.alphaToCoverage===!0?le(e.SAMPLE_ALPHA_TO_COVERAGE):ue(e.SAMPLE_ALPHA_TO_COVERAGE)}function ve(t){D!==t&&(t?e.frontFace(e.CW):e.frontFace(e.CCW),D=t)}function ye(t){t===0?ue(e.CULL_FACE):(le(e.CULL_FACE),t!==O&&(t===1?e.cullFace(e.BACK):t===2?e.cullFace(e.FRONT):e.cullFace(e.FRONT_AND_BACK))),O=t}function be(t){t!==k&&(ee&&e.lineWidth(t),k=t)}function xe(t,n,r){t?(le(e.POLYGON_OFFSET_FILL),(A!==n||j!==r)&&(A=n,j=r,o.getReversed()&&(n=-n,r=-r),e.polygonOffset(n,r))):ue(e.POLYGON_OFFSET_FILL)}function Se(t){t?le(e.SCISSOR_TEST):ue(e.SCISSOR_TEST)}function Ce(t){t===void 0&&(t=e.TEXTURE0+M-1),N!==t&&(e.activeTexture(t),N=t)}function we(t,n,r){r===void 0&&(r=N===null?e.TEXTURE0+M-1:N);let i=P[r];i===void 0&&(i={type:void 0,texture:void 0},P[r]=i),(i.type!==t||i.texture!==n)&&(N!==r&&(e.activeTexture(r),N=r),e.bindTexture(t,n||ce[t]),i.type=t,i.texture=n)}function Te(){let t=P[N];t!==void 0&&t.type!==void 0&&(e.bindTexture(t.type,null),t.type=void 0,t.texture=void 0)}function Ee(){try{e.compressedTexImage2D(...arguments)}catch(e){z(`WebGLState:`,e)}}function De(){try{e.compressedTexImage3D(...arguments)}catch(e){z(`WebGLState:`,e)}}function Oe(){try{e.texSubImage2D(...arguments)}catch(e){z(`WebGLState:`,e)}}function ke(){try{e.texSubImage3D(...arguments)}catch(e){z(`WebGLState:`,e)}}function Ae(){try{e.compressedTexSubImage2D(...arguments)}catch(e){z(`WebGLState:`,e)}}function je(){try{e.compressedTexSubImage3D(...arguments)}catch(e){z(`WebGLState:`,e)}}function Me(){try{e.texStorage2D(...arguments)}catch(e){z(`WebGLState:`,e)}}function Ne(){try{e.texStorage3D(...arguments)}catch(e){z(`WebGLState:`,e)}}function Pe(){try{e.texImage2D(...arguments)}catch(e){z(`WebGLState:`,e)}}function F(){try{e.texImage3D(...arguments)}catch(e){z(`WebGLState:`,e)}}function Fe(t){return d[t]===void 0?e.getParameter(t):d[t]}function Ie(t,n){d[t]!==n&&(e.pixelStorei(t,n),d[t]=n)}function Le(t){ae.equals(t)===!1&&(e.scissor(t.x,t.y,t.z,t.w),ae.copy(t))}function I(t){oe.equals(t)===!1&&(e.viewport(t.x,t.y,t.z,t.w),oe.copy(t))}function Re(t,n){let r=l.get(n);r===void 0&&(r=new WeakMap,l.set(n,r));let i=r.get(t);i===void 0&&(i=e.getUniformBlockIndex(n,t.name),e.uniformBlockBinding(n,i,i),r.set(t,i))}function L(t,n,r){let i=l.get(n).get(t);c[i]!==r&&(e.bindBufferBase(e.UNIFORM_BUFFER,i,r),c[i]=r)}function ze(){e.disable(e.BLEND),e.disable(e.CULL_FACE),e.disable(e.DEPTH_TEST),e.disable(e.POLYGON_OFFSET_FILL),e.disable(e.SCISSOR_TEST),e.disable(e.STENCIL_TEST),e.disable(e.SAMPLE_ALPHA_TO_COVERAGE),e.blendEquation(e.FUNC_ADD),e.blendFunc(e.ONE,e.ZERO),e.blendFuncSeparate(e.ONE,e.ZERO,e.ONE,e.ZERO),e.blendColor(0,0,0,0),e.colorMask(!0,!0,!0,!0),e.clearColor(0,0,0,0),e.depthMask(!0),e.depthFunc(e.LESS),o.setReversed(!1),e.clearDepth(1),e.stencilMask(0xffffffff),e.stencilFunc(e.ALWAYS,0,0xffffffff),e.stencilOp(e.KEEP,e.KEEP,e.KEEP),e.clearStencil(0),e.cullFace(e.BACK),e.frontFace(e.CCW),e.polygonOffset(0,0),e.activeTexture(e.TEXTURE0),e.bindFramebuffer(e.FRAMEBUFFER,null),e.bindFramebuffer(e.DRAW_FRAMEBUFFER,null),e.bindFramebuffer(e.READ_FRAMEBUFFER,null),e.useProgram(null),e.lineWidth(1),e.scissor(0,0,e.canvas.width,e.canvas.height),e.viewport(0,0,e.canvas.width,e.canvas.height),e.pixelStorei(e.PACK_ALIGNMENT,4),e.pixelStorei(e.UNPACK_ALIGNMENT,4),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),e.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,e.BROWSER_DEFAULT_WEBGL),e.pixelStorei(e.PACK_ROW_LENGTH,0),e.pixelStorei(e.PACK_SKIP_PIXELS,0),e.pixelStorei(e.PACK_SKIP_ROWS,0),e.pixelStorei(e.UNPACK_ROW_LENGTH,0),e.pixelStorei(e.UNPACK_IMAGE_HEIGHT,0),e.pixelStorei(e.UNPACK_SKIP_PIXELS,0),e.pixelStorei(e.UNPACK_SKIP_ROWS,0),e.pixelStorei(e.UNPACK_SKIP_IMAGES,0),u={},d={},N=null,P={},f={},c={},p=new WeakMap,m=[],h=null,g=!1,_=null,v=null,y=null,b=null,x=null,S=null,C=null,w=new W(0,0,0),T=0,E=!1,D=null,O=null,k=null,A=null,j=null,ae.set(0,0,e.canvas.width,e.canvas.height),oe.set(0,0,e.canvas.width,e.canvas.height),a.reset(),o.reset(),s.reset()}return{buffers:{color:a,depth:o,stencil:s},enable:le,disable:ue,bindFramebuffer:de,drawBuffers:fe,useProgram:pe,setBlending:ge,setMaterial:_e,setFlipSided:ve,setCullFace:ye,setLineWidth:be,setPolygonOffset:xe,setScissorTest:Se,activeTexture:Ce,bindTexture:we,unbindTexture:Te,compressedTexImage2D:Ee,compressedTexImage3D:De,texImage2D:Pe,texImage3D:F,pixelStorei:Ie,getParameter:Fe,updateUBOMapping:Re,uniformBlockBinding:L,texStorage2D:Me,texStorage3D:Ne,texSubImage2D:Oe,texSubImage3D:ke,compressedTexSubImage2D:Ae,compressedTexSubImage3D:je,scissor:Le,viewport:I,reset:ze}}function Vl(e,t,n,r,i,a,o){let s=t.has(`WEBGL_multisampled_render_to_texture`)?t.get(`WEBGL_multisampled_render_to_texture`):null,c=typeof navigator>`u`?!1:/OculusBrowser/g.test(navigator.userAgent),l=new B,u=new WeakMap,d=new Set,f,p=new WeakMap,m=new Set,h=new FinalizationRegistry(e=>m.delete(e)),g=!1;try{g=typeof OffscreenCanvas<`u`&&new OffscreenCanvas(1,1).getContext(`2d`)!==null}catch{}function _(e,t){return g?new OffscreenCanvas(e,t):gt(`canvas`)}function v(e,t,n){let r=1,i=je(e);if((i.width>n||i.height>n)&&(r=n/Math.max(i.width,i.height)),r<1){if(typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap||typeof VideoFrame<`u`&&e instanceof VideoFrame){let n=Math.floor(r*i.width),a=Math.floor(r*i.height);f===void 0&&(f=_(n,a));let o=t?_(n,a):f;return o.width=n,o.height=a,o.getContext(`2d`).drawImage(e,0,0,n,a),R(`WebGLRenderer: Texture has been resized from (`+i.width+`x`+i.height+`) to (`+n+`x`+a+`).`),o}return`data`in e&&R(`WebGLRenderer: Image in DataTexture is too big (`+i.width+`x`+i.height+`).`),e}return e}function y(e){return e.generateMipmaps}function b(t){e.generateMipmap(t)}function x(t){return t.isWebGLCubeRenderTarget?e.TEXTURE_CUBE_MAP:t.isWebGL3DRenderTarget?e.TEXTURE_3D:t.isWebGLArrayRenderTarget||t.isCompressedArrayTexture?e.TEXTURE_2D_ARRAY:e.TEXTURE_2D}function j(n,r,i,a,o,s=!1){if(n!==null){if(e[n]!==void 0)return e[n];R(`WebGLRenderer: Attempt to use non-existing WebGL internal format '`+n+`'`)}let c;a&&(c=t.get(`EXT_texture_norm16`),c||R(`WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension`));let l=r;if(r===e.RED&&(i===e.FLOAT&&(l=e.R32F),i===e.HALF_FLOAT&&(l=e.R16F),i===e.UNSIGNED_BYTE&&(l=e.R8),i===e.UNSIGNED_SHORT&&c&&(l=c.R16_EXT),i===e.SHORT&&c&&(l=c.R16_SNORM_EXT)),r===e.RED_INTEGER&&(i===e.UNSIGNED_BYTE&&(l=e.R8UI),i===e.UNSIGNED_SHORT&&(l=e.R16UI),i===e.UNSIGNED_INT&&(l=e.R32UI),i===e.BYTE&&(l=e.R8I),i===e.SHORT&&(l=e.R16I),i===e.INT&&(l=e.R32I)),r===e.RG&&(i===e.FLOAT&&(l=e.RG32F),i===e.HALF_FLOAT&&(l=e.RG16F),i===e.UNSIGNED_BYTE&&(l=e.RG8),i===e.UNSIGNED_SHORT&&c&&(l=c.RG16_EXT),i===e.SHORT&&c&&(l=c.RG16_SNORM_EXT)),r===e.RG_INTEGER&&(i===e.UNSIGNED_BYTE&&(l=e.RG8UI),i===e.UNSIGNED_SHORT&&(l=e.RG16UI),i===e.UNSIGNED_INT&&(l=e.RG32UI),i===e.BYTE&&(l=e.RG8I),i===e.SHORT&&(l=e.RG16I),i===e.INT&&(l=e.RG32I)),r===e.RGB_INTEGER&&(i===e.UNSIGNED_BYTE&&(l=e.RGB8UI),i===e.UNSIGNED_SHORT&&(l=e.RGB16UI),i===e.UNSIGNED_INT&&(l=e.RGB32UI),i===e.BYTE&&(l=e.RGB8I),i===e.SHORT&&(l=e.RGB16I),i===e.INT&&(l=e.RGB32I)),r===e.RGBA_INTEGER&&(i===e.UNSIGNED_BYTE&&(l=e.RGBA8UI),i===e.UNSIGNED_SHORT&&(l=e.RGBA16UI),i===e.UNSIGNED_INT&&(l=e.RGBA32UI),i===e.BYTE&&(l=e.RGBA8I),i===e.SHORT&&(l=e.RGBA16I),i===e.INT&&(l=e.RGBA32I)),r===e.RGB&&(i===e.UNSIGNED_SHORT&&c&&(l=c.RGB16_EXT),i===e.SHORT&&c&&(l=c.RGB16_SNORM_EXT),i===e.UNSIGNED_INT_5_9_9_9_REV&&(l=e.RGB9_E5),i===e.UNSIGNED_INT_10F_11F_11F_REV&&(l=e.R11F_G11F_B10F)),r===e.RGBA){let t=s?ct:Ut.getTransfer(o);i===e.FLOAT&&(l=e.RGBA32F),i===e.HALF_FLOAT&&(l=e.RGBA16F),i===e.UNSIGNED_BYTE&&(l=t===`srgb`?e.SRGB8_ALPHA8:e.RGBA8),i===e.UNSIGNED_SHORT&&c&&(l=c.RGBA16_EXT),i===e.SHORT&&c&&(l=c.RGBA16_SNORM_EXT),i===e.UNSIGNED_SHORT_4_4_4_4&&(l=e.RGBA4),i===e.UNSIGNED_SHORT_5_5_5_1&&(l=e.RGB5_A1)}return(l===e.R16F||l===e.R32F||l===e.RG16F||l===e.RG32F||l===e.RGBA16F||l===e.RGBA32F)&&t.get(`EXT_color_buffer_float`),l}function M(t,n){let r;return t?n===null||n===1014||n===1020?r=e.DEPTH24_STENCIL8:n===1015?r=e.DEPTH32F_STENCIL8:n===1012&&(r=e.DEPTH24_STENCIL8,R(`DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.`)):n===null||n===1014||n===1020?r=e.DEPTH_COMPONENT24:n===1015?r=e.DEPTH_COMPONENT32F:n===1012&&(r=e.DEPTH_COMPONENT16),r}function ee(e,t){return y(e)===!0||e.isFramebufferTexture&&e.minFilter!==1003&&e.minFilter!==1006?Math.log2(Math.max(t.width,t.height))+1:e.mipmaps.length>0?e.mipmaps.length:e.isCompressedTexture&&Array.isArray(e.image)?t.mipmaps.length:1}function te(e){let t=new WeakRef(e);r.get(e).__ref=t,m.add(t),h.register(e,t,t)}function ne(e){let t=r.get(e).__ref;t!==void 0&&(m.delete(t),h.unregister(t))}function N(e){re(e.target)}function P(e){ie(e.target)}function re(e){e.removeEventListener(`dispose`,N),ne(e),ae(e),e.isVideoTexture&&u.delete(e),e.isHTMLTexture&&d.delete(e)}function ie(e){e.removeEventListener(`dispose`,P),ne(e),se(e)}function ae(e){let t=r.get(e);if(t.__webglInit===void 0)return;let n=e.source,i=p.get(n);if(i){let r=i[t.__cacheKey];r.usedTimes--,r.usedTimes===0&&oe(e),Object.keys(i).length===0&&p.delete(n)}r.remove(e)}function oe(t){let n=r.get(t);e.deleteTexture(n.__webglTexture);let i=t.source,a=p.get(i);delete a[n.__cacheKey],o.memory.textures--}function se(t){let n=r.get(t);n.__depthDisposeCallback&&n.__depthDisposeCallback();let i=t.depthTexture;if(i&&i.renderTarget===t&&re(i),t.isWebGLCubeRenderTarget)for(let t=0;t<6;t++){if(Array.isArray(n.__webglFramebuffer[t]))for(let r=0;r<n.__webglFramebuffer[t].length;r++)e.deleteFramebuffer(n.__webglFramebuffer[t][r]);else e.deleteFramebuffer(n.__webglFramebuffer[t]);n.__webglDepthbuffer&&e.deleteRenderbuffer(n.__webglDepthbuffer[t])}else{if(Array.isArray(n.__webglFramebuffer))for(let t=0;t<n.__webglFramebuffer.length;t++)e.deleteFramebuffer(n.__webglFramebuffer[t]);else e.deleteFramebuffer(n.__webglFramebuffer);if(n.__webglDepthbuffer&&e.deleteRenderbuffer(n.__webglDepthbuffer),n.__webglMultisampledFramebuffer&&e.deleteFramebuffer(n.__webglMultisampledFramebuffer),n.__webglColorRenderbuffer)for(let t=0;t<n.__webglColorRenderbuffer.length;t++)n.__webglColorRenderbuffer[t]&&e.deleteRenderbuffer(n.__webglColorRenderbuffer[t]);n.__webglDepthRenderbuffer&&e.deleteRenderbuffer(n.__webglDepthRenderbuffer)}let a=t.textures;for(let t=0,n=a.length;t<n;t++){let n=r.get(a[t]);n.__webglTexture&&(e.deleteTexture(n.__webglTexture),o.memory.textures--),r.remove(a[t])}r.remove(t)}let ce=0;function le(e){let t=[];return t.push(e.wrapS),t.push(e.wrapT),t.push(e.wrapR||0),t.push(e.magFilter),t.push(e.minFilter),t.push(e.anisotropy),t.push(e.internalFormat),t.push(e.format),t.push(e.type),t.push(e.generateMipmaps),t.push(e.mipmapsAutoUpdate),t.push(e.premultiplyAlpha),t.push(e.flipY),t.push(e.unpackAlignment),t.push(e.colorSpace),t.join()}function ue(t,i){let a=r.get(t);if(t.isVideoTexture&&ke(t),t.isRenderTargetTexture===!1&&t.isExternalTexture!==!0&&t.version>0&&a.__version!==t.version){let e=t.image;if(e===null)R(`WebGLRenderer: Texture marked for update but no image data found.`);else if(e.complete===!1)R(`WebGLRenderer: Texture marked for update but image is incomplete`);else{be(a,t,i);return}}else t.isExternalTexture&&(a.__webglTexture=t.sourceTexture?t.sourceTexture:null);n.bindTexture(e.TEXTURE_2D,a.__webglTexture,e.TEXTURE0+i)}function de(t,i){let a=r.get(t);t.version>0&&a.__version!==t.version?xe(a,t,i):n.bindTexture(e.TEXTURE_CUBE_MAP,a.__webglTexture,e.TEXTURE0+i)}let fe={[S]:e.REPEAT,[C]:e.CLAMP_TO_EDGE,[w]:e.MIRRORED_REPEAT},me={[T]:e.NEAREST,[E]:e.NEAREST_MIPMAP_NEAREST,[D]:e.NEAREST_MIPMAP_LINEAR,[O]:e.LINEAR,[k]:e.LINEAR_MIPMAP_NEAREST,[A]:e.LINEAR_MIPMAP_LINEAR},he={512:e.NEVER,519:e.ALWAYS,513:e.LESS,515:e.LEQUAL,514:e.EQUAL,518:e.GEQUAL,516:e.GREATER,517:e.NOTEQUAL};function ge(n,a){if(a.type===1015&&t.has(`OES_texture_float_linear`)===!1&&(a.magFilter===1006||a.magFilter===1007||a.magFilter===1005||a.magFilter===1008||a.minFilter===1006||a.minFilter===1007||a.minFilter===1005||a.minFilter===1008)&&R(`WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device.`),e.texParameteri(n,e.TEXTURE_WRAP_S,fe[a.wrapS]),e.texParameteri(n,e.TEXTURE_WRAP_T,fe[a.wrapT]),(n===e.TEXTURE_3D||n===e.TEXTURE_2D_ARRAY)&&e.texParameteri(n,e.TEXTURE_WRAP_R,fe[a.wrapR]),e.texParameteri(n,e.TEXTURE_MAG_FILTER,me[a.magFilter]),e.texParameteri(n,e.TEXTURE_MIN_FILTER,me[a.minFilter]),a.compareFunction&&(e.texParameteri(n,e.TEXTURE_COMPARE_MODE,e.COMPARE_REF_TO_TEXTURE),e.texParameteri(n,e.TEXTURE_COMPARE_FUNC,he[a.compareFunction])),t.has(`EXT_texture_filter_anisotropic`)===!0){if(a.magFilter===1003||a.minFilter!==1005&&a.minFilter!==1008||a.type===1015&&t.has(`OES_texture_float_linear`)===!1)return;if(a.anisotropy>1||r.get(a).__currentAnisotropy){let o=t.get(`EXT_texture_filter_anisotropic`);e.texParameterf(n,o.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(a.anisotropy,i.getMaxAnisotropy())),r.get(a).__currentAnisotropy=a.anisotropy}}}function _e(t,n){let r=!1;t.__webglInit===void 0&&(t.__webglInit=!0,n.addEventListener(`dispose`,N),te(n));let i=n.source,a=p.get(i);a===void 0&&(a={},p.set(i,a));let s=le(n);if(s!==t.__cacheKey){a[s]===void 0&&(a[s]={texture:e.createTexture(),usedTimes:0},o.memory.textures++,r=!0),a[s].usedTimes++;let i=a[t.__cacheKey];i!==void 0&&(a[t.__cacheKey].usedTimes--,i.usedTimes===0&&oe(n)),t.__cacheKey=s,t.__webglTexture=a[s].texture}return r}function ve(e,t,n){return Math.floor(Math.floor(e/n)/t)}function ye(t,r,i,a){let o=t.updateRanges;if(o.length===0)n.texSubImage2D(e.TEXTURE_2D,0,0,0,r.width,r.height,i,a,r.data);else{o.sort((e,t)=>e.start-t.start);let s=0;for(let e=1;e<o.length;e++){let t=o[s],n=o[e],i=t.start+t.count,a=ve(n.start,r.width,4),c=ve(t.start,r.width,4);n.start<=i+1&&a===c&&ve(n.start+n.count-1,r.width,4)===a?t.count=Math.max(t.count,n.start+n.count-t.start):(++s,o[s]=n)}o.length=s+1;let c=n.getParameter(e.UNPACK_ROW_LENGTH),l=n.getParameter(e.UNPACK_SKIP_PIXELS),u=n.getParameter(e.UNPACK_SKIP_ROWS);n.pixelStorei(e.UNPACK_ROW_LENGTH,r.width);for(let t=0,s=o.length;t<s;t++){let s=o[t],c=Math.floor(s.start/4),l=Math.ceil(s.count/4),u=c%r.width,d=Math.floor(c/r.width),f=l;n.pixelStorei(e.UNPACK_SKIP_PIXELS,u),n.pixelStorei(e.UNPACK_SKIP_ROWS,d),n.texSubImage2D(e.TEXTURE_2D,0,u,d,f,1,i,a,r.data)}t.clearUpdateRanges(),n.pixelStorei(e.UNPACK_ROW_LENGTH,c),n.pixelStorei(e.UNPACK_SKIP_PIXELS,l),n.pixelStorei(e.UNPACK_SKIP_ROWS,u)}}function be(t,o,s){let c=e.TEXTURE_2D;(o.isDataArrayTexture||o.isCompressedArrayTexture)&&(c=e.TEXTURE_2D_ARRAY),o.isData3DTexture&&(c=e.TEXTURE_3D);let l=_e(t,o),u=o.source;n.bindTexture(c,t.__webglTexture,e.TEXTURE0+s);let f=r.get(u);if(u.version!==f.__version||l===!0){if(n.activeTexture(e.TEXTURE0+s),!(typeof ImageBitmap<`u`&&o.image instanceof ImageBitmap)){let t=Ut.getPrimaries(Ut.workingColorSpace),r=o.colorSpace===``?null:Ut.getPrimaries(o.colorSpace),i=o.colorSpace===``||t===r?e.NONE:e.BROWSER_DEFAULT_WEBGL;n.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,o.flipY),n.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,o.premultiplyAlpha),n.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,i)}n.pixelStorei(e.UNPACK_ALIGNMENT,o.unpackAlignment);let t=v(o.image,!1,i.maxTextureSize);t=Ae(o,t);let r=a.convert(o.format,o.colorSpace),p=a.convert(o.type),m=j(o.internalFormat,r,p,o.normalized,o.colorSpace,o.isVideoTexture);ge(c,o);let h,g=o.mipmaps,_=o.isVideoTexture!==!0,x=f.__version===void 0||l===!0,S=u.dataReady,C=ee(o,t);if(o.isDepthTexture)m=M(o.format===pe,o.type),x&&(_?n.texStorage2D(e.TEXTURE_2D,1,m,t.width,t.height):n.texImage2D(e.TEXTURE_2D,0,m,t.width,t.height,0,r,p,null));else if(o.isDataTexture){if(g.length>0){_&&x&&n.texStorage2D(e.TEXTURE_2D,C,m,g[0].width,g[0].height);for(let t=0,i=g.length;t<i;t++)h=g[t],_?S&&n.texSubImage2D(e.TEXTURE_2D,t,0,0,h.width,h.height,r,p,h.data):n.texImage2D(e.TEXTURE_2D,t,m,h.width,h.height,0,r,p,h.data);o.generateMipmaps=!1}else _?(x&&n.texStorage2D(e.TEXTURE_2D,C,m,t.width,t.height),S&&ye(o,t,r,p)):n.texImage2D(e.TEXTURE_2D,0,m,t.width,t.height,0,r,p,t.data)}else if(o.isCompressedTexture){if(o.isCompressedArrayTexture){_&&x&&n.texStorage3D(e.TEXTURE_2D_ARRAY,C,m,g[0].width,g[0].height,t.depth);for(let i=0,a=g.length;i<a;i++)if(h=g[i],o.format!==1023){if(r!==null){if(_){if(S){if(o.layerUpdates.size>0){let t=Uo(h.width,h.height,o.format,o.type);for(let a of o.layerUpdates){let o=h.data.subarray(a*t/h.data.BYTES_PER_ELEMENT,(a+1)*t/h.data.BYTES_PER_ELEMENT);n.compressedTexSubImage3D(e.TEXTURE_2D_ARRAY,i,0,0,a,h.width,h.height,1,r,o)}}else n.compressedTexSubImage3D(e.TEXTURE_2D_ARRAY,i,0,0,0,h.width,h.height,t.depth,r,h.data)}}else n.compressedTexImage3D(e.TEXTURE_2D_ARRAY,i,m,h.width,h.height,t.depth,0,h.data,0,0)}else R(`WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()`)}else _?S&&n.texSubImage3D(e.TEXTURE_2D_ARRAY,i,0,0,0,h.width,h.height,t.depth,r,p,h.data):n.texImage3D(e.TEXTURE_2D_ARRAY,i,m,h.width,h.height,t.depth,0,r,p,h.data);o.layerUpdates.size>0&&o.clearLayerUpdates()}else{_&&x&&n.texStorage2D(e.TEXTURE_2D,C,m,g[0].width,g[0].height);for(let t=0,i=g.length;t<i;t++)h=g[t],o.format===1023?_?S&&n.texSubImage2D(e.TEXTURE_2D,t,0,0,h.width,h.height,r,p,h.data):n.texImage2D(e.TEXTURE_2D,t,m,h.width,h.height,0,r,p,h.data):r===null?R(`WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()`):_?S&&n.compressedTexSubImage2D(e.TEXTURE_2D,t,0,0,h.width,h.height,r,h.data):n.compressedTexImage2D(e.TEXTURE_2D,t,m,h.width,h.height,0,h.data)}}else if(o.isDataArrayTexture){if(_){if(x&&n.texStorage3D(e.TEXTURE_2D_ARRAY,C,m,t.width,t.height,t.depth),S){if(o.layerUpdates.size>0){let i=Uo(t.width,t.height,o.format,o.type);for(let a of o.layerUpdates){let o=t.data.subarray(a*i/t.data.BYTES_PER_ELEMENT,(a+1)*i/t.data.BYTES_PER_ELEMENT);n.texSubImage3D(e.TEXTURE_2D_ARRAY,0,0,0,a,t.width,t.height,1,r,p,o)}o.clearLayerUpdates()}else n.texSubImage3D(e.TEXTURE_2D_ARRAY,0,0,0,0,t.width,t.height,t.depth,r,p,t.data)}}else n.texImage3D(e.TEXTURE_2D_ARRAY,0,m,t.width,t.height,t.depth,0,r,p,t.data)}else if(o.isData3DTexture)_?(x&&n.texStorage3D(e.TEXTURE_3D,C,m,t.width,t.height,t.depth),S&&n.texSubImage3D(e.TEXTURE_3D,0,0,0,0,t.width,t.height,t.depth,r,p,t.data)):n.texImage3D(e.TEXTURE_3D,0,m,t.width,t.height,t.depth,0,r,p,t.data);else if(o.isFramebufferTexture){if(x){if(_)n.texStorage2D(e.TEXTURE_2D,C,m,t.width,t.height);else{let i=t.width,a=t.height;for(let t=0;t<C;t++)n.texImage2D(e.TEXTURE_2D,t,m,i,a,0,r,p,null),i>>=1,a>>=1}}}else if(o.isHTMLTexture){if(`texElementImage2D`in e){let n=e.canvas;if(n.hasAttribute(`layoutsubtree`)||n.setAttribute(`layoutsubtree`,`true`),t.parentNode!==n){n.appendChild(t),d.add(o),n.onpaint=e=>{let t=e.changedElements;for(let e of d)t.includes(e.image)&&(e.needsUpdate=!0)},n.requestPaint();return}if(e.texElementImage2D.length===3)e.texElementImage2D(e.TEXTURE_2D,e.RGBA8,t);else{let n=e.RGBA,r=e.RGBA,i=e.UNSIGNED_BYTE;e.texElementImage2D(e.TEXTURE_2D,0,n,r,i,t)}e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE)}}else if(g.length>0){if(_&&x){let t=je(g[0]);n.texStorage2D(e.TEXTURE_2D,C,m,t.width,t.height)}for(let t=0,i=g.length;t<i;t++)h=g[t],_?S&&n.texSubImage2D(e.TEXTURE_2D,t,0,0,r,p,h):n.texImage2D(e.TEXTURE_2D,t,m,r,p,h);o.generateMipmaps=!1}else if(_){if(x){let r=je(t);n.texStorage2D(e.TEXTURE_2D,C,m,r.width,r.height)}S&&n.texSubImage2D(e.TEXTURE_2D,0,0,0,r,p,t)}else n.texImage2D(e.TEXTURE_2D,0,m,r,p,t);y(o)&&o.mipmapsAutoUpdate===!0&&b(c),f.__version=u.version,o.onUpdate&&o.onUpdate(o)}t.__version=o.version}function xe(t,o,s){if(o.image.length!==6)return;let c=_e(t,o),l=o.source;n.bindTexture(e.TEXTURE_CUBE_MAP,t.__webglTexture,e.TEXTURE0+s);let u=r.get(l);if(l.version!==u.__version||c===!0){n.activeTexture(e.TEXTURE0+s);let t=Ut.getPrimaries(Ut.workingColorSpace),r=o.colorSpace===``?null:Ut.getPrimaries(o.colorSpace),d=o.colorSpace===``||t===r?e.NONE:e.BROWSER_DEFAULT_WEBGL;n.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,o.flipY),n.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,o.premultiplyAlpha),n.pixelStorei(e.UNPACK_ALIGNMENT,o.unpackAlignment),n.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,d);let f=o.isCompressedTexture||o.image[0].isCompressedTexture,p=o.image[0]&&o.image[0].isDataTexture,m=[];for(let e=0;e<6;e++)!f&&!p?m[e]=v(o.image[e],!0,i.maxCubemapSize):m[e]=p?o.image[e].image:o.image[e],m[e]=Ae(o,m[e]);let h=m[0],g=a.convert(o.format,o.colorSpace),_=a.convert(o.type),x=j(o.internalFormat,g,_,o.normalized,o.colorSpace),S=o.isVideoTexture!==!0,C=u.__version===void 0||c===!0,w=l.dataReady,T=ee(o,h);ge(e.TEXTURE_CUBE_MAP,o);let E;if(o.isDepthTexture){if(x=M(o.format===pe,o.type),C){if(S)n.texStorage2D(e.TEXTURE_CUBE_MAP,1,x,h.width,h.height);else for(let t=0;t<6;t++)n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,x,h.width,h.height,0,g,_,null)}}else if(f){S&&C&&n.texStorage2D(e.TEXTURE_CUBE_MAP,T,x,h.width,h.height);for(let t=0;t<6;t++){E=m[t].mipmaps;for(let r=0;r<E.length;r++){let i=E[r];o.format===1023?S?w&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,0,0,i.width,i.height,g,_,i.data):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,x,i.width,i.height,0,g,_,i.data):g===null?R(`WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()`):S?w&&n.compressedTexSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,0,0,i.width,i.height,g,i.data):n.compressedTexImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,x,i.width,i.height,0,i.data)}}}else{if(E=o.mipmaps,S&&C){E.length>0&&T++;let t=je(m[0]);n.texStorage2D(e.TEXTURE_CUBE_MAP,T,x,t.width,t.height)}for(let t=0;t<6;t++)if(p){S?w&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,0,0,m[t].width,m[t].height,g,_,m[t].data):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,x,m[t].width,m[t].height,0,g,_,m[t].data);for(let r=0;r<E.length;r++){let i=E[r].image[t].image;S?w&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r+1,0,0,i.width,i.height,g,_,i.data):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r+1,x,i.width,i.height,0,g,_,i.data)}}else{S?w&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,0,0,g,_,m[t]):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,x,g,_,m[t]);for(let r=0;r<E.length;r++){let i=E[r];S?w&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r+1,0,0,g,_,i.image[t]):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r+1,x,g,_,i.image[t])}}}y(o)&&o.mipmapsAutoUpdate===!0&&b(e.TEXTURE_CUBE_MAP),u.__version=l.version,o.onUpdate&&o.onUpdate(o)}t.__version=o.version}function Se(t,i,o,c,l,u){let d=a.convert(o.format,o.colorSpace),f=a.convert(o.type),p=j(o.internalFormat,d,f,o.normalized,o.colorSpace),m=r.get(i),h=r.get(o);if(h.__renderTarget=i,!m.__hasExternalTextures){let t=Math.max(1,i.width>>u),r=Math.max(1,i.height>>u);l===e.TEXTURE_3D||l===e.TEXTURE_2D_ARRAY?n.texImage3D(l,u,p,t,r,i.depth,0,d,f,null):n.texImage2D(l,u,p,t,r,0,d,f,null)}n.bindFramebuffer(e.FRAMEBUFFER,t),Oe(i)?s.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,c,l,h.__webglTexture,0,De(i)):(l===e.TEXTURE_2D||l>=e.TEXTURE_CUBE_MAP_POSITIVE_X&&l<=e.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&e.framebufferTexture2D(e.FRAMEBUFFER,c,l,h.__webglTexture,u),n.bindFramebuffer(e.FRAMEBUFFER,null)}function Ce(t,n,r){if(e.bindRenderbuffer(e.RENDERBUFFER,t),n.depthBuffer){let i=n.depthTexture,a=i&&i.isDepthTexture?i.type:null,o=M(n.stencilBuffer,a),c=n.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;Oe(n)?s.renderbufferStorageMultisampleEXT(e.RENDERBUFFER,De(n),o,n.width,n.height):r?e.renderbufferStorageMultisample(e.RENDERBUFFER,De(n),o,n.width,n.height):e.renderbufferStorage(e.RENDERBUFFER,o,n.width,n.height),e.framebufferRenderbuffer(e.FRAMEBUFFER,c,e.RENDERBUFFER,t)}else{let t=n.textures;for(let i=0;i<t.length;i++){let o=t[i],c=a.convert(o.format,o.colorSpace),l=a.convert(o.type),u=j(o.internalFormat,c,l,o.normalized,o.colorSpace);Oe(n)?s.renderbufferStorageMultisampleEXT(e.RENDERBUFFER,De(n),u,n.width,n.height):r?e.renderbufferStorageMultisample(e.RENDERBUFFER,De(n),u,n.width,n.height):e.renderbufferStorage(e.RENDERBUFFER,u,n.width,n.height)}}e.bindRenderbuffer(e.RENDERBUFFER,null)}function we(t,i,a){let o=i.isWebGLCubeRenderTarget===!0;if(n.bindFramebuffer(e.FRAMEBUFFER,t),!(i.depthTexture&&i.depthTexture.isDepthTexture))throw Error(`THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.`);let c=r.get(i.depthTexture);c.__renderTarget=i;let l=o?i.depthTexture.image[0]:i.depthTexture.image;c.__webglTexture&&l.width===i.width&&l.height===i.height||(l.width=i.width,l.height=i.height,i.depthTexture.needsUpdate=!0),o?de(i.depthTexture,0):ue(i.depthTexture,0);let u=c.__webglTexture,d=De(i),f=o?e.TEXTURE_CUBE_MAP_POSITIVE_X+a:e.TEXTURE_2D,p=i.depthTexture.format===1027?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;if(i.depthTexture.format===1026)Oe(i)?s.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,p,f,u,0,d):e.framebufferTexture2D(e.FRAMEBUFFER,p,f,u,0);else if(i.depthTexture.format===1027)Oe(i)?s.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,p,f,u,0,d):e.framebufferTexture2D(e.FRAMEBUFFER,p,f,u,0);else throw Error(`THREE.WebGLTextures: Unknown depthTexture format.`)}function Te(t){let i=r.get(t),a=t.isWebGLCubeRenderTarget===!0;if(i.__boundDepthTexture!==t.depthTexture){let e=t.depthTexture;if(i.__depthDisposeCallback&&i.__depthDisposeCallback(),e){let t=()=>{delete i.__boundDepthTexture,delete i.__depthDisposeCallback,e.removeEventListener(`dispose`,t)};e.addEventListener(`dispose`,t),i.__depthDisposeCallback=t}i.__boundDepthTexture=e}if(t.depthTexture&&!i.__autoAllocateDepthBuffer){if(a)for(let e=0;e<6;e++)we(i.__webglFramebuffer[e],t,e);else t.texture.mipmaps.length>0?we(i.__webglFramebuffer[0],t,0):we(i.__webglFramebuffer,t,0)}else if(a){i.__webglDepthbuffer=[];for(let r=0;r<6;r++)if(n.bindFramebuffer(e.FRAMEBUFFER,i.__webglFramebuffer[r]),i.__webglDepthbuffer[r]===void 0)i.__webglDepthbuffer[r]=e.createRenderbuffer(),Ce(i.__webglDepthbuffer[r],t,!1);else{let n=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,a=i.__webglDepthbuffer[r];e.bindRenderbuffer(e.RENDERBUFFER,a),e.framebufferRenderbuffer(e.FRAMEBUFFER,n,e.RENDERBUFFER,a)}}else if(t.texture.mipmaps.length>0?n.bindFramebuffer(e.FRAMEBUFFER,i.__webglFramebuffer[0]):n.bindFramebuffer(e.FRAMEBUFFER,i.__webglFramebuffer),i.__webglDepthbuffer===void 0)i.__webglDepthbuffer=e.createRenderbuffer(),Ce(i.__webglDepthbuffer,t,!1);else{let n=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,r=i.__webglDepthbuffer;e.bindRenderbuffer(e.RENDERBUFFER,r),e.framebufferRenderbuffer(e.FRAMEBUFFER,n,e.RENDERBUFFER,r)}n.bindFramebuffer(e.FRAMEBUFFER,null)}let Ee=[];function De(e){return Math.min(i.maxSamples,e.samples)}function Oe(e){let n=r.get(e);return e.samples>0&&t.has(`WEBGL_multisampled_render_to_texture`)===!0&&n.__useRenderToTexture!==!1}function ke(e){let t=o.render.frame;u.get(e)!==t&&(u.set(e,t),e.update())}function Ae(e,t){let n=e.colorSpace,r=e.format,i=e.type;return e.isCompressedTexture===!0||e.isVideoTexture===!0||n!==`srgb-linear`&&n!==``&&(Ut.getTransfer(n)===`srgb`?(r!==1023||i!==1009)&&R(`WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.`):z(`WebGLTextures: Unsupported texture color space:`,n)),t}function je(e){return typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement?(l.width=e.naturalWidth||e.width,l.height=e.naturalHeight||e.height):typeof VideoFrame<`u`&&e instanceof VideoFrame?(l.width=e.displayWidth,l.height=e.displayHeight):(l.width=e.width,l.height=e.height),l}this.allocateTextureUnit=function(){let e=ce;return e>=i.maxTextures&&R(`WebGLTextures: Trying to use `+(e+1)+` texture units while this GPU supports only `+i.maxTextures),ce+=1,e},this.resetTextureUnits=function(){ce=0},this.getTextureUnits=function(){return ce},this.setTextureUnits=function(e){ce=e},this.setTexture2D=ue,this.setTexture2DArray=function(t,i){let a=r.get(t);t.isRenderTargetTexture===!1&&t.version>0&&a.__version!==t.version?be(a,t,i):(t.isExternalTexture&&(a.__webglTexture=t.sourceTexture?t.sourceTexture:null),n.bindTexture(e.TEXTURE_2D_ARRAY,a.__webglTexture,e.TEXTURE0+i))},this.setTexture3D=function(t,i){let a=r.get(t);t.isRenderTargetTexture===!1&&t.version>0&&a.__version!==t.version?be(a,t,i):n.bindTexture(e.TEXTURE_3D,a.__webglTexture,e.TEXTURE0+i)},this.setTextureCube=de,this.rebindTextures=function(t,n,i){let a=r.get(t);n!==void 0&&Se(a.__webglFramebuffer,t,t.texture,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,0),i!==void 0&&Te(t)},this.setupRenderTarget=function(t){let i=t.texture,s=r.get(t),c=r.get(i);t.addEventListener(`dispose`,P),te(t);let l=t.textures,u=t.isWebGLCubeRenderTarget===!0,d=l.length>1;if(d||(c.__webglTexture===void 0&&(c.__webglTexture=e.createTexture()),c.__version=i.version,o.memory.textures++),u){s.__webglFramebuffer=[];for(let t=0;t<6;t++)if(i.mipmaps.length>0){s.__webglFramebuffer[t]=[];for(let n=0;n<i.mipmaps.length;n++)s.__webglFramebuffer[t][n]=e.createFramebuffer()}else s.__webglFramebuffer[t]=e.createFramebuffer()}else{if(i.mipmaps.length>0){s.__webglFramebuffer=[];for(let t=0;t<i.mipmaps.length;t++)s.__webglFramebuffer[t]=e.createFramebuffer()}else s.__webglFramebuffer=e.createFramebuffer();if(d)for(let t=0,n=l.length;t<n;t++){let n=r.get(l[t]);n.__webglTexture===void 0&&(n.__webglTexture=e.createTexture(),o.memory.textures++)}if(t.samples>0&&Oe(t)===!1){s.__webglMultisampledFramebuffer=e.createFramebuffer(),s.__webglColorRenderbuffer=[],n.bindFramebuffer(e.FRAMEBUFFER,s.__webglMultisampledFramebuffer);for(let n=0;n<l.length;n++){let r=l[n];s.__webglColorRenderbuffer[n]=e.createRenderbuffer(),e.bindRenderbuffer(e.RENDERBUFFER,s.__webglColorRenderbuffer[n]);let i=a.convert(r.format,r.colorSpace),o=a.convert(r.type),c=j(r.internalFormat,i,o,r.normalized,r.colorSpace,t.isXRRenderTarget===!0),u=De(t);e.renderbufferStorageMultisample(e.RENDERBUFFER,u,c,t.width,t.height),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+n,e.RENDERBUFFER,s.__webglColorRenderbuffer[n])}e.bindRenderbuffer(e.RENDERBUFFER,null),t.depthBuffer&&(s.__webglDepthRenderbuffer=e.createRenderbuffer(),Ce(s.__webglDepthRenderbuffer,t,!0)),n.bindFramebuffer(e.FRAMEBUFFER,null)}}if(u){n.bindTexture(e.TEXTURE_CUBE_MAP,c.__webglTexture),ge(e.TEXTURE_CUBE_MAP,i);for(let n=0;n<6;n++)if(i.mipmaps.length>0)for(let r=0;r<i.mipmaps.length;r++)Se(s.__webglFramebuffer[n][r],t,i,e.COLOR_ATTACHMENT0,e.TEXTURE_CUBE_MAP_POSITIVE_X+n,r);else Se(s.__webglFramebuffer[n],t,i,e.COLOR_ATTACHMENT0,e.TEXTURE_CUBE_MAP_POSITIVE_X+n,0);y(i)?b(e.TEXTURE_CUBE_MAP):i.mipmaps.length>0&&e.texParameteri(e.TEXTURE_CUBE_MAP,e.TEXTURE_MAX_LEVEL,i.mipmaps.length-1),n.unbindTexture()}else if(d){for(let i=0,a=l.length;i<a;i++){let a=l[i],o=r.get(a),c=e.TEXTURE_2D;(t.isWebGL3DRenderTarget||t.isWebGLArrayRenderTarget)&&(c=t.isWebGL3DRenderTarget?e.TEXTURE_3D:e.TEXTURE_2D_ARRAY),n.bindTexture(c,o.__webglTexture),ge(c,a),Se(s.__webglFramebuffer,t,a,e.COLOR_ATTACHMENT0+i,c,0),y(a)&&b(c)}n.unbindTexture()}else{let r=e.TEXTURE_2D;if((t.isWebGL3DRenderTarget||t.isWebGLArrayRenderTarget)&&(r=t.isWebGL3DRenderTarget?e.TEXTURE_3D:e.TEXTURE_2D_ARRAY),n.bindTexture(r,c.__webglTexture),ge(r,i),i.mipmaps.length>0)for(let n=0;n<i.mipmaps.length;n++)Se(s.__webglFramebuffer[n],t,i,e.COLOR_ATTACHMENT0,r,n);else Se(s.__webglFramebuffer,t,i,e.COLOR_ATTACHMENT0,r,0);y(i)?b(r):i.mipmaps.length>0&&e.texParameteri(r,e.TEXTURE_MAX_LEVEL,i.mipmaps.length-1),n.unbindTexture()}t.depthBuffer&&Te(t)},this.updateRenderTargetMipmap=function(e){let t=e.textures;for(let i=0,a=t.length;i<a;i++){let a=t[i];if(y(a)&&a.mipmapsAutoUpdate===!0){let t=x(e),i=r.get(a).__webglTexture;n.bindTexture(t,i),b(t),n.unbindTexture()}}},this.updateMultisampleRenderTarget=function(t){if(t.samples>0){if(Oe(t)===!1){let i=t.textures,a=t.width,o=t.height,s=e.COLOR_BUFFER_BIT,l=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,u=r.get(t),d=i.length>1;if(d)for(let t=0;t<i.length;t++)n.bindFramebuffer(e.FRAMEBUFFER,u.__webglMultisampledFramebuffer),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.RENDERBUFFER,null),n.bindFramebuffer(e.FRAMEBUFFER,u.__webglFramebuffer),e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.TEXTURE_2D,null,0);n.bindFramebuffer(e.READ_FRAMEBUFFER,u.__webglMultisampledFramebuffer),t.texture.mipmaps.length>0?n.bindFramebuffer(e.DRAW_FRAMEBUFFER,u.__webglFramebuffer[0]):n.bindFramebuffer(e.DRAW_FRAMEBUFFER,u.__webglFramebuffer);for(let n=0;n<i.length;n++){if(t.resolveDepthBuffer&&(t.depthBuffer&&(s|=e.DEPTH_BUFFER_BIT),t.stencilBuffer&&t.resolveStencilBuffer&&(s|=e.STENCIL_BUFFER_BIT)),d){e.framebufferRenderbuffer(e.READ_FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.RENDERBUFFER,u.__webglColorRenderbuffer[n]);let t=r.get(i[n]).__webglTexture;e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,t,0)}e.blitFramebuffer(0,0,a,o,0,0,a,o,s,e.NEAREST),c===!0&&(Ee.length=0,Ee.push(e.COLOR_ATTACHMENT0+n),t.depthBuffer&&t.storeMultisampledDepthBuffer===!1&&Ee.push(l),e.invalidateFramebuffer(e.READ_FRAMEBUFFER,Ee))}if(n.bindFramebuffer(e.READ_FRAMEBUFFER,null),n.bindFramebuffer(e.DRAW_FRAMEBUFFER,null),d)for(let t=0;t<i.length;t++){n.bindFramebuffer(e.FRAMEBUFFER,u.__webglMultisampledFramebuffer),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.RENDERBUFFER,u.__webglColorRenderbuffer[t]);let a=r.get(i[t]).__webglTexture;n.bindFramebuffer(e.FRAMEBUFFER,u.__webglFramebuffer),e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.TEXTURE_2D,a,0)}n.bindFramebuffer(e.DRAW_FRAMEBUFFER,u.__webglMultisampledFramebuffer)}else if(t.depthBuffer&&t.storeMultisampledDepthBuffer===!1&&c){let n=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;e.invalidateFramebuffer(e.DRAW_FRAMEBUFFER,[n])}}},this.setupDepthRenderbuffer=Te,this.setupFrameBufferTexture=Se,this.useMultisampledRTT=Oe,this.dispose=function(){for(let e of m){let t=e.deref();t!==void 0&&(t.isRenderTarget===!0?ie(t):re(t))}m.clear(),d.clear()}}function Hl(e,t){function n(n,r=``){let i,a=Ut.getTransfer(r);if(n===1009)return e.UNSIGNED_BYTE;if(n===1017)return e.UNSIGNED_SHORT_4_4_4_4;if(n===1018)return e.UNSIGNED_SHORT_5_5_5_1;if(n===35902)return e.UNSIGNED_INT_5_9_9_9_REV;if(n===35899)return e.UNSIGNED_INT_10F_11F_11F_REV;if(n===1010)return e.BYTE;if(n===1011)return e.SHORT;if(n===1012)return e.UNSIGNED_SHORT;if(n===1013)return e.INT;if(n===1014)return e.UNSIGNED_INT;if(n===1015)return e.FLOAT;if(n===1016)return e.HALF_FLOAT;if(n===1021)return e.ALPHA;if(n===1022)return e.RGB;if(n===1023)return e.RGBA;if(n===1026)return e.DEPTH_COMPONENT;if(n===1027)return e.DEPTH_STENCIL;if(n===1028)return e.RED;if(n===1029)return e.RED_INTEGER;if(n===1030)return e.RG;if(n===1031)return e.RG_INTEGER;if(n===1033)return e.RGBA_INTEGER;if(n===33776||n===33777||n===33778||n===33779){if(a===`srgb`){if(i=t.get(`WEBGL_compressed_texture_s3tc_srgb`),i!==null){if(n===33776)return i.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===33777)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===33778)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===33779)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null}else if(i=t.get(`WEBGL_compressed_texture_s3tc`),i!==null){if(n===33776)return i.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===33777)return i.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===33778)return i.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===33779)return i.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null}if(n===35840||n===35841||n===35842||n===35843){if(i=t.get(`WEBGL_compressed_texture_pvrtc`),i!==null){if(n===35840)return i.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===35841)return i.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===35842)return i.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===35843)return i.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null}if(n===36196||n===37492||n===37496||n===37488||n===37489||n===37490||n===37491){if(i=t.get(`WEBGL_compressed_texture_etc`),i!==null){if(n===36196||n===37492)return a===`srgb`?i.COMPRESSED_SRGB8_ETC2:i.COMPRESSED_RGB8_ETC2;if(n===37496)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:i.COMPRESSED_RGBA8_ETC2_EAC;if(n===37488)return i.COMPRESSED_R11_EAC;if(n===37489)return i.COMPRESSED_SIGNED_R11_EAC;if(n===37490)return i.COMPRESSED_RG11_EAC;if(n===37491)return i.COMPRESSED_SIGNED_RG11_EAC}else return null}if(n===37808||n===37809||n===37810||n===37811||n===37812||n===37813||n===37814||n===37815||n===37816||n===37817||n===37818||n===37819||n===37820||n===37821){if(i=t.get(`WEBGL_compressed_texture_astc`),i!==null){if(n===37808)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:i.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===37809)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:i.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===37810)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:i.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===37811)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:i.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===37812)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:i.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===37813)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:i.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===37814)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:i.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===37815)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:i.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===37816)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:i.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===37817)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:i.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===37818)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:i.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===37819)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:i.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===37820)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:i.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===37821)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:i.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null}if(n===36492||n===36494||n===36495){if(i=t.get(`EXT_texture_compression_bptc`),i!==null){if(n===36492)return a===`srgb`?i.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:i.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===36494)return i.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===36495)return i.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null}if(n===36283||n===36284||n===36285||n===36286){if(i=t.get(`EXT_texture_compression_rgtc`),i!==null){if(n===36283)return i.COMPRESSED_RED_RGTC1_EXT;if(n===36284)return i.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===36285)return i.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===36286)return i.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null}return n===1020?e.UNSIGNED_INT_24_8:e[n]===void 0?null:e[n]}return{convert:n}}var Ul=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,Wl=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,Gl=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let n=new ma(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=n}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,n=new Na({vertexShader:Ul,fragmentShader:Wl,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new G(new xa(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},Kl=class extends wt{constructor(e,t){super();let n=this,r=null,i=1,a=null,o=`local-floor`,s=1,c=null,l=null,u=null,d=null,f=null,p=null,m=typeof XRWebGLBinding<`u`,h=new Gl,g={},_=t.getContextAttributes(),v=null,y=null,b=[],x=[],S=new B,C=null,w=null,T=new vo;T.viewport=new en;let E=new vo;E.viewport=new en;let D=[T,E],O=new Oo,k=null,A=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(e){let t=b[e];return t===void 0&&(t=new Fn,b[e]=t),t.getTargetRaySpace()},this.getControllerGrip=function(e){let t=b[e];return t===void 0&&(t=new Fn,b[e]=t),t.getGripSpace()},this.getHand=function(e){let t=b[e];return t===void 0&&(t=new Fn,b[e]=t),t.getHandSpace()};function M(e){let t=x.indexOf(e.inputSource);if(t===-1)return;let n=b[t];n!==void 0&&(n.update(e.inputSource,e.frame,c||a),n.dispatchEvent({type:e.type,data:e.inputSource}))}function ee(){r.removeEventListener(`select`,M),r.removeEventListener(`selectstart`,M),r.removeEventListener(`selectend`,M),r.removeEventListener(`squeeze`,M),r.removeEventListener(`squeezestart`,M),r.removeEventListener(`squeezeend`,M),r.removeEventListener(`end`,ee),r.removeEventListener(`inputsourceschange`,te);for(let e=0;e<b.length;e++){let t=x[e];t!==null&&(x[e]=null,b[e].disconnect(t))}k=null,A=null,h.reset();for(let e in g)delete g[e];if(e.setRenderTarget(v),f=null,d=null,u=null,r=null,y=null,ae.stop(),n.isPresenting=!1,e.setPixelRatio(C),e.setSize(S.width,S.height,!1),w!==null){let e=w.camera;e.fov=w.fov,e.zoom=w.zoom,e.updateProjectionMatrix(),w=null}n.dispatchEvent({type:`sessionend`})}this.setFramebufferScaleFactor=function(e){i=e,n.isPresenting===!0&&R(`WebXRManager: Cannot change framebuffer scale while presenting.`)},this.setReferenceSpaceType=function(e){o=e,n.isPresenting===!0&&R(`WebXRManager: Cannot change reference space type while presenting.`)},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(e){c=e},this.getBaseLayer=function(){return d===null?f:d},this.getBinding=function(){return u===null&&m&&(u=new XRWebGLBinding(r,t)),u},this.getFrame=function(){return p},this.getSession=function(){return r},this.setSession=async function(l){if(r=l,r!==null){if(v=e.getRenderTarget(),r.addEventListener(`select`,M),r.addEventListener(`selectstart`,M),r.addEventListener(`selectend`,M),r.addEventListener(`squeeze`,M),r.addEventListener(`squeezestart`,M),r.addEventListener(`squeezeend`,M),r.addEventListener(`end`,ee),r.addEventListener(`inputsourceschange`,te),_.xrCompatible!==!0&&await t.makeXRCompatible(),C=e.getPixelRatio(),e.getSize(S),m&&`createProjectionLayer`in XRWebGLBinding.prototype){let n=null,a=null,o=null;_.depth&&(o=_.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,n=_.stencil?pe:fe,a=_.stencil?oe:N);let s={colorFormat:t.RGBA8,depthFormat:o,scaleFactor:i};u=this.getBinding(),d=u.createProjectionLayer(s),r.updateRenderState({layers:[d]}),e.setPixelRatio(1),e.setSize(d.textureWidth,d.textureHeight,!1),y=new nn(d.textureWidth,d.textureHeight,{format:de,type:j,depthTexture:new fa(d.textureWidth,d.textureHeight,a,void 0,void 0,void 0,void 0,void 0,void 0,n),stencilBuffer:_.stencil,colorSpace:e.outputColorSpace,samples:_.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}else{let n={antialias:_.antialias,alpha:!0,depth:_.depth,stencil:_.stencil,framebufferScaleFactor:i};f=new XRWebGLLayer(r,t,n),r.updateRenderState({baseLayer:f}),e.setPixelRatio(1),e.setSize(f.framebufferWidth,f.framebufferHeight,!1),y=new nn(f.framebufferWidth,f.framebufferHeight,{format:de,type:j,colorSpace:e.outputColorSpace,stencilBuffer:_.stencil,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}y.isXRRenderTarget=!0,this.setFoveation(s),c=null,a=await r.requestReferenceSpace(o),ae.setContext(r),ae.start(),n.isPresenting=!0,n.dispatchEvent({type:`sessionstart`})}},this.getEnvironmentBlendMode=function(){if(r!==null)return r.environmentBlendMode},this.getDepthTexture=function(){return h.getDepthTexture()};function te(e){for(let t=0;t<e.removed.length;t++){let n=e.removed[t],r=x.indexOf(n);r>=0&&(x[r]=null,b[r].disconnect(n))}for(let t=0;t<e.added.length;t++){let n=e.added[t],r=x.indexOf(n);if(r===-1){for(let e=0;e<b.length;e++)if(e>=x.length){x.push(n),r=e;break}else if(x[e]===null){x[e]=n,r=e;break}if(r===-1)break}let i=b[r];i&&i.connect(n)}}function ne(e,t){t===null?e.matrixWorld.copy(e.matrix):e.matrixWorld.multiplyMatrices(t.matrixWorld,e.matrix),e.matrixWorldInverse.copy(e.matrixWorld).invert()}this.updateCamera=function(e){if(r===null)return;let t=e.near,n=e.far;h.texture!==null&&(h.depthNear>0&&(t=h.depthNear),h.depthFar>0&&(n=h.depthFar)),O.near=E.near=T.near=t,O.far=E.far=T.far=n,(k!==O.near||A!==O.far)&&(r.updateRenderState({depthNear:O.near,depthFar:O.far}),k=O.near,A=O.far),O.layers.mask=e.layers.mask|6,T.layers.mask=O.layers.mask&-5,E.layers.mask=O.layers.mask&-3;let i=e.parent,a=O.cameras;ne(O,i);for(let e=0;e<a.length;e++)ne(a[e],i);O.projectionMatrix.copy(T.projectionMatrix),O.projectionMatrixInverse.copy(T.projectionMatrixInverse),w===null&&e.isPerspectiveCamera&&(w={camera:e,fov:e.fov,zoom:e.zoom}),P(e,O,i)};function P(e,t,n){n===null?e.matrix.copy(t.matrixWorld):(e.matrix.copy(n.matrixWorld),e.matrix.invert(),e.matrix.multiply(t.matrixWorld)),e.matrix.decompose(e.position,e.quaternion,e.scale),e.updateMatrixWorld(!0),e.projectionMatrix.copy(t.projectionMatrix),e.projectionMatrixInverse.copy(t.projectionMatrixInverse),e.isPerspectiveCamera&&(e.fov=Dt*2*Math.atan(1/e.projectionMatrix.elements[5]),e.zoom=1)}this.getCamera=function(){return O},this.getFoveation=function(){if(d!==null||f!==null)return s},this.setFoveation=function(e){s=e,d!==null&&(d.fixedFoveation=e),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=e)},this.hasDepthSensing=function(){return h.texture!==null},this.getDepthSensingMesh=function(){return h.getMesh(O)},this.getCameraTexture=function(e){return g[e]};let re=null;function ie(t,i){if(l=i.getViewerPose(c||a),p=i,l!==null){let t=l.views;f!==null&&(e.setRenderTargetFramebuffer(y,f.framebuffer),e.setRenderTarget(y));let i=!1;t.length!==O.cameras.length&&(O.cameras.length=0,i=!0);for(let n=0;n<t.length;n++){let r=t[n],a=null;if(f!==null)a=f.getViewport(r);else{let t=u.getViewSubImage(d,r);a=t.viewport,n===0&&(e.setRenderTargetTextures(y,t.colorTexture,t.depthStencilTexture),e.setRenderTarget(y))}let o=D[n];o===void 0&&(o=new vo,o.layers.enable(n),o.viewport=new en,D[n]=o),o.matrix.fromArray(r.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.projectionMatrix.fromArray(r.projectionMatrix),o.projectionMatrixInverse.copy(o.projectionMatrix).invert(),o.viewport.set(a.x,a.y,a.width,a.height),n===0&&(O.matrix.copy(o.matrix),O.matrix.decompose(O.position,O.quaternion,O.scale)),i===!0&&O.cameras.push(o)}let a=r.enabledFeatures;if(a&&a.includes(`depth-sensing`)&&r.depthUsage==`gpu-optimized`&&m){u=n.getBinding();let e=u.getDepthInformation(t[0]);e&&e.isValid&&e.texture&&h.init(e,r.renderState)}if(a&&a.includes(`camera-access`)&&m){e.state.unbindTexture(),u=n.getBinding();for(let e=0;e<t.length;e++){let n=t[e].camera;if(n){let e=g[n];e||(e=new ma,g[n]=e);let t=u.getCameraImage(n);e.sourceTexture=t}}}}for(let e=0;e<b.length;e++){let t=x[e],n=b[e];t!==null&&n!==void 0&&n.update(t,i,c||a)}re&&re(t,i),i.detectedPlanes&&n.dispatchEvent({type:`planesdetected`,data:i}),p=null}let ae=new Go;ae.setAnimationLoop(ie),this.setAnimationLoop=function(e){re=e},this.dispose=function(){}}},ql=new on,Jl=new H;Jl.set(-1,0,0,0,1,0,0,0,1);function Yl(e,t){function n(e,t){e.matrixAutoUpdate===!0&&e.updateMatrix(),t.value.copy(e.matrix)}function r(t,n){n.color.getRGB(t.fogColor.value,ka(e)),n.isFog?(t.fogNear.value=n.near,t.fogFar.value=n.far):n.isFogExp2&&(t.fogDensity.value=n.density)}function i(e,t,n,r,i){t.isNodeMaterial?t.uniformsNeedUpdate=!1:t.isMeshBasicMaterial?a(e,t):t.isMeshLambertMaterial?(a(e,t),t.envMap&&(e.envMapIntensity.value=t.envMapIntensity)):t.isMeshToonMaterial?(a(e,t),d(e,t)):t.isMeshPhongMaterial?(a(e,t),u(e,t),t.envMap&&(e.envMapIntensity.value=t.envMapIntensity)):t.isMeshStandardMaterial?(a(e,t),f(e,t),t.isMeshPhysicalMaterial&&p(e,t,i)):t.isMeshMatcapMaterial?(a(e,t),m(e,t)):t.isMeshDepthMaterial?a(e,t):t.isMeshDistanceMaterial?(a(e,t),h(e,t)):t.isMeshNormalMaterial?a(e,t):t.isLineBasicMaterial?(o(e,t),t.isLineDashedMaterial&&s(e,t)):t.isPointsMaterial?c(e,t,n,r):t.isSpriteMaterial?l(e,t):t.isShadowMaterial?(e.color.value.copy(t.color),e.opacity.value=t.opacity):t.isShaderMaterial&&(t.uniformsNeedUpdate=!1)}function a(e,r){e.opacity.value=r.opacity,r.color&&e.diffuse.value.copy(r.color),r.emissive&&e.emissive.value.copy(r.emissive).multiplyScalar(r.emissiveIntensity),r.map&&(e.map.value=r.map,n(r.map,e.mapTransform)),r.alphaMap&&(e.alphaMap.value=r.alphaMap,n(r.alphaMap,e.alphaMapTransform)),r.bumpMap&&(e.bumpMap.value=r.bumpMap,n(r.bumpMap,e.bumpMapTransform),e.bumpScale.value=r.bumpScale,r.side===1&&(e.bumpScale.value*=-1)),r.normalMap&&(e.normalMap.value=r.normalMap,n(r.normalMap,e.normalMapTransform),e.normalScale.value.copy(r.normalScale),r.side===1&&e.normalScale.value.negate()),r.displacementMap&&(e.displacementMap.value=r.displacementMap,n(r.displacementMap,e.displacementMapTransform),e.displacementScale.value=r.displacementScale,e.displacementBias.value=r.displacementBias),r.emissiveMap&&(e.emissiveMap.value=r.emissiveMap,n(r.emissiveMap,e.emissiveMapTransform)),r.specularMap&&(e.specularMap.value=r.specularMap,n(r.specularMap,e.specularMapTransform)),r.alphaTest>0&&(e.alphaTest.value=r.alphaTest);let i=t.get(r),a=i.envMap,o=i.envMapRotation;a&&(e.envMap.value=a,e.envMapRotation.value.setFromMatrix4(ql.makeRotationFromEuler(o)).transpose(),a.isCubeTexture&&a.isRenderTargetTexture===!1&&e.envMapRotation.value.premultiply(Jl),e.reflectivity.value=r.reflectivity,e.ior.value=r.ior,e.refractionRatio.value=r.refractionRatio),r.lightMap&&(e.lightMap.value=r.lightMap,e.lightMapIntensity.value=r.lightMapIntensity,n(r.lightMap,e.lightMapTransform)),r.aoMap&&(e.aoMap.value=r.aoMap,e.aoMapIntensity.value=r.aoMapIntensity,n(r.aoMap,e.aoMapTransform))}function o(e,t){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,t.map&&(e.map.value=t.map,n(t.map,e.mapTransform))}function s(e,t){e.dashSize.value=t.dashSize,e.totalSize.value=t.dashSize+t.gapSize,e.scale.value=t.scale}function c(e,t,r,i){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,e.size.value=t.size*r,e.scale.value=i*.5,t.map&&(e.map.value=t.map,n(t.map,e.uvTransform)),t.alphaMap&&(e.alphaMap.value=t.alphaMap,n(t.alphaMap,e.alphaMapTransform)),t.alphaTest>0&&(e.alphaTest.value=t.alphaTest)}function l(e,t){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,e.rotation.value=t.rotation,t.map&&(e.map.value=t.map,n(t.map,e.mapTransform)),t.alphaMap&&(e.alphaMap.value=t.alphaMap,n(t.alphaMap,e.alphaMapTransform)),t.alphaTest>0&&(e.alphaTest.value=t.alphaTest)}function u(e,t){e.specular.value.copy(t.specular),e.shininess.value=Math.max(t.shininess,1e-4)}function d(e,t){t.gradientMap&&(e.gradientMap.value=t.gradientMap)}function f(e,t){e.metalness.value=t.metalness,t.metalnessMap&&(e.metalnessMap.value=t.metalnessMap,n(t.metalnessMap,e.metalnessMapTransform)),e.roughness.value=t.roughness,t.roughnessMap&&(e.roughnessMap.value=t.roughnessMap,n(t.roughnessMap,e.roughnessMapTransform)),t.envMap&&(e.envMapIntensity.value=t.envMapIntensity)}function p(e,t,r){e.ior.value=t.ior,t.diffuseRoughness>0&&(e.diffuseRoughness.value=t.diffuseRoughness,t.diffuseRoughnessMap&&(e.diffuseRoughnessMap.value=t.diffuseRoughnessMap,n(t.diffuseRoughnessMap,e.diffuseRoughnessMapTransform))),t.sheen>0&&(e.sheenColor.value.copy(t.sheenColor).multiplyScalar(t.sheen),e.sheenRoughness.value=t.sheenRoughness,t.sheenColorMap&&(e.sheenColorMap.value=t.sheenColorMap,n(t.sheenColorMap,e.sheenColorMapTransform)),t.sheenRoughnessMap&&(e.sheenRoughnessMap.value=t.sheenRoughnessMap,n(t.sheenRoughnessMap,e.sheenRoughnessMapTransform))),t.clearcoat>0&&(e.clearcoat.value=t.clearcoat,e.clearcoatRoughness.value=t.clearcoatRoughness,t.clearcoatMap&&(e.clearcoatMap.value=t.clearcoatMap,n(t.clearcoatMap,e.clearcoatMapTransform)),t.clearcoatRoughnessMap&&(e.clearcoatRoughnessMap.value=t.clearcoatRoughnessMap,n(t.clearcoatRoughnessMap,e.clearcoatRoughnessMapTransform)),t.clearcoatNormalMap&&(e.clearcoatNormalMap.value=t.clearcoatNormalMap,n(t.clearcoatNormalMap,e.clearcoatNormalMapTransform),e.clearcoatNormalScale.value.copy(t.clearcoatNormalScale),t.side===1&&e.clearcoatNormalScale.value.negate())),t.dispersion>0&&(e.dispersion.value=t.dispersion),t.retroreflectivity>0&&(e.retroreflectivity.value=t.retroreflectivity),t.iridescence>0&&(e.iridescence.value=t.iridescence,e.iridescenceIOR.value=t.iridescenceIOR,e.iridescenceThicknessMinimum.value=t.iridescenceThicknessMinimum,e.iridescenceThicknessMaximum.value=t.iridescenceThicknessMaximum,t.iridescenceMap&&(e.iridescenceMap.value=t.iridescenceMap,n(t.iridescenceMap,e.iridescenceMapTransform)),t.iridescenceThicknessMap&&(e.iridescenceThicknessMap.value=t.iridescenceThicknessMap,n(t.iridescenceThicknessMap,e.iridescenceThicknessMapTransform))),t.transmission>0&&(e.transmission.value=t.transmission,e.transmissionSamplerMap.value=r.texture,e.transmissionSamplerSize.value.set(r.width,r.height),t.transmissionMap&&(e.transmissionMap.value=t.transmissionMap,n(t.transmissionMap,e.transmissionMapTransform)),e.thickness.value=t.thickness,t.thicknessMap&&(e.thicknessMap.value=t.thicknessMap,n(t.thicknessMap,e.thicknessMapTransform)),e.attenuationDistance.value=t.attenuationDistance,e.attenuationColor.value.copy(t.attenuationColor)),t.anisotropy>0&&(e.anisotropyVector.value.set(t.anisotropy*Math.cos(t.anisotropyRotation),t.anisotropy*Math.sin(t.anisotropyRotation)),t.anisotropyMap&&(e.anisotropyMap.value=t.anisotropyMap,n(t.anisotropyMap,e.anisotropyMapTransform))),e.specularIntensity.value=t.specularIntensity,e.specularColor.value.copy(t.specularColor),t.specularColorMap&&(e.specularColorMap.value=t.specularColorMap,n(t.specularColorMap,e.specularColorMapTransform)),t.specularIntensityMap&&(e.specularIntensityMap.value=t.specularIntensityMap,n(t.specularIntensityMap,e.specularIntensityMapTransform))}function m(e,t){t.matcap&&(e.matcap.value=t.matcap)}function h(e,n){let r=t.get(n).light;e.referencePosition.value.setFromMatrixPosition(r.matrixWorld),e.nearDistance.value=r.shadow.camera.near,e.farDistance.value=r.shadow.camera.far}return{refreshFogUniforms:r,refreshMaterialUniforms:i}}function Xl(e,t,n,r){let i={},a={};function o(e,t){let n=t.program;r.uniformBlockBinding(e,n,i[e.id])}function s(e,n){let o=i[e.id];o===void 0&&(m(e),o=c(e),i[e.id]=o,e.addEventListener(`dispose`,g));let s=n.program;r.updateUBOMapping(e,s);let u=t.render.frame;a[e.id]!==u&&(l(e),a[e.id]=u)}function c(t){let n=e.createBuffer(),r=t.__size,i=t.usage;return e.bindBuffer(e.UNIFORM_BUFFER,n),e.bufferData(e.UNIFORM_BUFFER,r,i),e.bindBuffer(e.UNIFORM_BUFFER,null),n}function l(t){let n=i[t.id],r=t.uniforms,a=t.__cache;e.bindBuffer(e.UNIFORM_BUFFER,n);for(let e=0,t=r.length;e<t;e++){let t=r[e];if(Array.isArray(t))for(let n=0,r=t.length;n<r;n++)u(t[n],e,n,a);else u(t,e,0,a)}e.bindBuffer(e.UNIFORM_BUFFER,null)}function u(t,n,r,i){if(f(t,n,r,i)===!0){let n=t.__offset,r=t.value;if(Array.isArray(r)){let e=0;for(let n=0;n<r.length;n++){let i=r[n],a=h(i,!0);d(i,t.__data,e),e+=a.storage/Float32Array.BYTES_PER_ELEMENT}}else d(r,t.__data,0);e.bufferSubData(e.UNIFORM_BUFFER,n,t.__data)}}function d(e,t,n){typeof e==`number`||typeof e==`boolean`?t[n]=e:e.isMatrix3?(t[n]=e.elements[0],t[n+1]=e.elements[1],t[n+2]=e.elements[2],t[n+3]=0,t[n+4]=e.elements[3],t[n+5]=e.elements[4],t[n+6]=e.elements[5],t[n+7]=0,t[n+8]=e.elements[6],t[n+9]=e.elements[7],t[n+10]=e.elements[8],t[n+11]=0):ArrayBuffer.isView(e)?t.set(e.subarray(0,t.length-n),n):e.toArray(t,n)}function f(e,t,n,r){let i=e.value,a=t+`_`+n;if(Array.isArray(i)){r[a]===void 0&&(r[a]=[]);let e=r[a],t=!1;for(let n=0;n<i.length;n++)p(i[n],e,n)===!0&&(t=!0);return t}return p(i,r,a)}function p(e,t,n){if(t[n]===void 0)return t[n]=typeof e==`number`||typeof e==`boolean`?e:ArrayBuffer.isView(e)?e.slice():e.clone(),!0;{let r=t[n];if(typeof e==`number`||typeof e==`boolean`){if(r!==e)return t[n]=e,!0}else if(ArrayBuffer.isView(e))return!0;else if(r.equals(e)===!1)return r.copy(e),!0}return!1}function m(e){let t=e.uniforms,n=0;for(let e=0,r=t.length;e<r;e++){let r=Array.isArray(t[e])?t[e]:[t[e]];for(let i=0,a=r.length;i<a;i++){let a=r[i],o=Array.isArray(a.value)?a.value:[a.value],s=Array.isArray(t[e])||Array.isArray(a.value),c=n;for(let e=0,t=o.length;e<t;e++){let t=h(o[e],s),r=n%16,i=r%t.boundary,a=r+i;n+=i,a!==0&&16-a<t.storage&&(n+=16-a),e===0&&(c=n),n+=t.storage}a.__data=new(a.type===`int`?Int32Array:a.type===`uint`?Uint32Array:Float32Array)((n-c)/Float32Array.BYTES_PER_ELEMENT),a.__offset=c}}let r=n%16;return r>0&&(n+=16-r),e.__size=n,e.__cache={},this}function h(e,t){let n={boundary:0,storage:0};return typeof e==`number`||typeof e==`boolean`?(n.boundary=4,n.storage=4):e.isVector2?(n.boundary=8,n.storage=8):e.isVector3||e.isColor?(n.boundary=16,n.storage=12):e.isVector4?(n.boundary=16,n.storage=16):e.isMatrix3?(n.boundary=16,n.storage=48):e.isMatrix4?(n.boundary=16,n.storage=64):e.isTexture?R(`WebGLRenderer: Texture samplers can not be part of an uniforms group.`):ArrayBuffer.isView(e)?(n.boundary=16,n.storage=e.byteLength):R(`WebGLRenderer: Unsupported uniform value type.`,e),t===!0&&(n.boundary=16,n.storage=Math.ceil(n.storage/16)*16),n}function g(t){let n=t.target;n.removeEventListener(`dispose`,g),e.deleteBuffer(i[n.id]),delete i[n.id],delete a[n.id]}function _(){for(let t in i)e.deleteBuffer(i[t]);i={},a={}}return{bind:o,update:s,dispose:_}}var Zl=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),Ql=null;function $l(){return Ql===null&&(Ql=new Oi(Zl,16,16,ge,re),Ql.name=`DFG_LUT`,Ql.minFilter=O,Ql.magFilter=O,Ql.wrapS=C,Ql.wrapT=C,Ql.generateMipmaps=!1,Ql.needsUpdate=!0),Ql}var eu=class{constructor(e={}){let{canvas:t=_t(),context:n=null,depth:r=!0,stencil:i=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:s=!0,preserveDrawingBuffer:c=!1,powerPreference:l=`default`,failIfMajorPerformanceCaveat:u=!1,reversedDepthBuffer:d=!1,outputBufferType:f=j}=e;this.isWebGLRenderer=!0;let p;if(n!==null){if(typeof WebGLRenderingContext<`u`&&n instanceof WebGLRenderingContext)throw Error(`THREE.WebGLRenderer: WebGL 1 is not supported since r163.`);p=n.getContextAttributes().alpha}else p=a;let m=f,h=new Set([ve,_e,he]),g=new Set([j,N,te,oe,ie,ae]),_=new Uint32Array(4),v=new Int32Array(4),y={textures:[],min:[],max:[],resolution:[]},b=null,x=null,S=[],C=[],w=null;this.domElement=t,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=0,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let T=this,E=!1,D=null,O=null,k=null,M=null;this._outputColorSpace=ot;let ee=0,ne=0,P=null,se=-1,ce=null,le=new en,ue=new en,de=null,fe=new W(0),pe=0,me=t.width,ge=t.height,ye=1,be=null,xe=null,Se=new en(0,0,me,ge),Ce=new en(0,0,me,ge),we=!1,Te=new Vi,Ee=new Ui,De=!1,Oe=!1,ke=new on,Ae=new V,je=new en,Me={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},Ne=!1;function Pe(){return P===null?ye:1}let F=n;function Fe(e,n){return t.getContext(e,n)}let Ie,Le,I,Re,L,ze,Be,Ve,He,Ue,We,Ge,Ke,qe,Je,Ye,Xe,Ze,Qe,$e,et,tt,nt;try{let e={alpha:!0,depth:r,stencil:i,antialias:o,premultipliedAlpha:s,preserveDrawingBuffer:c,powerPreference:l,failIfMajorPerformanceCaveat:u};if(`setAttribute`in t&&t.setAttribute(`data-engine`,`three.js r187`),t.addEventListener(`webglcontextlost`,at,!1),t.addEventListener(`webglcontextrestored`,st,!1),t.addEventListener(`webglcontextcreationerror`,ct,!1),F===null){let t=`webgl2`;if(F=Fe(t,e),F===null)throw Fe(t)?Error(`THREE.WebGLRenderer: Error creating WebGL context with your selected attributes.`):Error(`THREE.WebGLRenderer: Error creating WebGL context.`)}rt()}catch(e){throw t.removeEventListener(`webglcontextlost`,at,!1),t.removeEventListener(`webglcontextrestored`,st,!1),t.removeEventListener(`webglcontextcreationerror`,ct,!1),z(`WebGLRenderer: `+e.message),e}function rt(){Ie=new bs(F),Ie.init(),et=new Hl(F,Ie),Le=new es(F,Ie,e,et),I=new Bl(F,Ie),Le.reversedDepthBuffer&&d&&I.buffers.depth.setReversed(!0),O=F.createFramebuffer(),k=F.createFramebuffer(),M=F.createFramebuffer(),Re=new Cs(F),L=new bl,ze=new Vl(F,Ie,I,L,Le,et,Re),Be=new ys(T),Ve=new Ko(F),tt=new Qo(F,Ve),He=new xs(F,Ve,Re,tt),Ue=new Ts(F,He,Ve,tt,Re),Ze=new ws(F,Le,ze),Je=new ts(L),We=new yl(T,Be,Ie,Le,tt,Je),Ge=new Yl(T,L),Ke=new wl,qe=new jl(Ie),Xe=new Zo(T,Be,I,Ue,p,s),Ye=new zl(T,Ue,Le),nt=new Xl(F,Re,Le,I),Qe=new $o(F,Ie,Re),$e=new Ss(F,Ie,Re),Re.programs=We.programs,T.capabilities=Le,T.extensions=Ie,T.properties=L,T.renderLists=Ke,T.shadowMap=Ye,T.state=I,T.info=Re}m!==1009&&(w=new Ds(m,t.width,t.height,o,r,i));let it=new Kl(T,F);this.xr=it,this.getContext=function(){return F},this.getContextAttributes=function(){return F.getContextAttributes()},this.forceContextLoss=function(){let e=Ie.get(`WEBGL_lose_context`);e&&e.loseContext()},this.forceContextRestore=function(){let e=Ie.get(`WEBGL_lose_context`);e&&e.restoreContext()},this.getPixelRatio=function(){return ye},this.setPixelRatio=function(e){e!==void 0&&(ye=e,this.setSize(me,ge,!1))},this.getSize=function(e){return e.set(me,ge)},this.setSize=function(e,n,r=!0){it.isPresenting?R(`WebGLRenderer: Can't change size while VR device is presenting.`):(me=e,ge=n,t.width=Math.floor(e*ye),t.height=Math.floor(n*ye),r===!0&&(t.style.width=e+`px`,t.style.height=n+`px`),w!==null&&w.setSize(t.width,t.height),this.setViewport(0,0,e,n))},this.getDrawingBufferSize=function(e){return e.set(me*ye,ge*ye).floor()},this.setDrawingBufferSize=function(e,n,r){me=e,ge=n,ye=r,t.width=Math.floor(e*r),t.height=Math.floor(n*r),this.setViewport(0,0,e,n)},this.setEffects=function(e){if(m===1009)z(`WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.`);else{if(e){for(let t=0;t<e.length;t++)if(e[t].isOutputPass===!0){R(`WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.`);break}}w.setEffects(e||[])}},this.getCurrentViewport=function(e){return e.copy(le)},this.getViewport=function(e){return e.copy(Se)},this.setViewport=function(e,t,n,r){e.isVector4?Se.set(e.x,e.y,e.z,e.w):Se.set(e,t,n,r),I.viewport(le.copy(Se).multiplyScalar(Pe()).round())},this.getScissor=function(e){return e.copy(Ce)},this.setScissor=function(e,t,n,r){e.isVector4?Ce.set(e.x,e.y,e.z,e.w):Ce.set(e,t,n,r),I.scissor(ue.copy(Ce).multiplyScalar(Pe()).round())},this.getScissorTest=function(){return we},this.setScissorTest=function(e){I.setScissorTest(we=e)},this.setOpaqueSort=function(e){be=e},this.setTransparentSort=function(e){xe=e},this.getClearColor=function(e){return e.copy(Xe.getClearColor())},this.setClearColor=function(){Xe.setClearColor(...arguments)},this.getClearAlpha=function(){return Xe.getClearAlpha()},this.setClearAlpha=function(){Xe.setClearAlpha(...arguments)},this.clear=function(e=!0,t=!0,n=!0){let r=0;if(e){let e=!1;if(P!==null){let t=P.texture.format;e=h.has(t)}if(e){let e=P.texture.type,t=g.has(e),n=Xe.getClearColor(),r=Xe.getClearAlpha(),i=n.r,a=n.g,o=n.b;t?(_[0]=i,_[1]=a,_[2]=o,_[3]=r,F.clearBufferuiv(F.COLOR,0,_)):(v[0]=i,v[1]=a,v[2]=o,v[3]=r,F.clearBufferiv(F.COLOR,0,v))}else r|=F.COLOR_BUFFER_BIT}t&&(r|=F.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),n&&(r|=F.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(0xffffffff)),r!==0&&F.clear(r)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(e){e.setRenderer(this),D=e},this.dispose=function(){t.removeEventListener(`webglcontextlost`,at,!1),t.removeEventListener(`webglcontextrestored`,st,!1),t.removeEventListener(`webglcontextcreationerror`,ct,!1),Xe.dispose(),Ke.dispose(),qe.dispose(),ze.dispose(),L.dispose(),Be.dispose(),Ue.dispose(),He.dispose(),tt.dispose(),nt.dispose(),We.dispose(),it.dispose(),it.removeEventListener(`sessionstart`,gt),it.removeEventListener(`sessionend`,vt),bt.stop()};function at(e){e.preventDefault(),yt(`WebGLRenderer: Context Lost.`),E=!0}function st(){yt(`WebGLRenderer: Context Restored.`),E=!1;let e=Re.autoReset,t=Ye.enabled,n=Ye.autoUpdate,r=Ye.needsUpdate,i=Ye.type;rt(),Re.autoReset=e,Ye.enabled=t,Ye.autoUpdate=n,Ye.needsUpdate=r,Ye.type=i}function ct(e){z(`WebGLRenderer: A WebGL context could not be created. Reason: `,e.statusMessage)}function lt(e){let t=e.target;t.removeEventListener(`dispose`,lt),ut(t)}function ut(e){dt(e),L.remove(e)}function dt(e){let t=L.get(e).programs;t!==void 0&&(t.forEach(function(e){We.releaseProgram(e)}),e.isShaderMaterial&&We.releaseShaderCache(e))}this.renderBufferDirect=function(e,t,n,r,i,a){t===null&&(t=Me);let o=i.isMesh&&i.matrixWorld.determinantAffine()<0,s=Mt(e,t,n,r,i);I.setMaterial(r,o);let c=n.index,l=1;if(r.wireframe===!0){if(c=He.getWireframeAttribute(n),c===void 0)return;l=2}let u=n.drawRange,d=n.attributes.position,f=u.start*l,p=(u.start+u.count)*l;a!==null&&(f=Math.max(f,a.start*l),p=Math.min(p,(a.start+a.count)*l)),c===null?d!=null&&(f=Math.max(f,0),p=Math.min(p,d.count)):(f=Math.max(f,0),p=Math.min(p,c.count));let m=p-f;if(m<0||m===1/0)return;tt.setup(i,r,s,n,c);let h,g=Qe;if(c!==null&&(h=Ve.get(c),g=$e,g.setIndex(h)),i.isMesh)r.wireframe===!0?(I.setLineWidth(r.wireframeLinewidth*Pe()),g.setMode(F.LINES)):g.setMode(F.TRIANGLES);else if(i.isLine){let e=r.linewidth;e===void 0&&(e=1),I.setLineWidth(e*Pe()),i.isLineSegments?g.setMode(F.LINES):i.isLineLoop?g.setMode(F.LINE_LOOP):g.setMode(F.LINE_STRIP)}else i.isPoints?g.setMode(F.POINTS):i.isSprite&&g.setMode(F.TRIANGLES);if(i.isBatchedMesh){if(Ie.get(`WEBGL_multi_draw`))g.renderMultiDraw(i._multiDrawStarts,i._multiDrawCounts,i._multiDrawCount);else{let e=i._multiDrawStarts,t=i._multiDrawCounts,n=i._multiDrawCount,a=c?Ve.get(c).bytesPerElement:1,o=L.get(r).currentProgram.getUniforms();for(let r=0;r<n;r++)o.setValue(F,`_gl_DrawID`,r),g.render(e[r]/a,t[r])}}else if(i.isInstancedMesh)g.renderInstances(f,m,i.count);else if(n.isInstancedBufferGeometry){let e=n._maxInstanceCount===void 0?1/0:n._maxInstanceCount,t=Math.min(n.instanceCount,e);g.renderInstances(f,m,t)}else g.render(f,m)};function ft(e,t,n,r){D!==null&&e.isNodeMaterial&&D.setObject(r,e),De===!0&&Je.setState(e,n,!1),e.transparent===!0&&e.side===2&&e.forceSinglePass===!1?(e.side=1,e.needsUpdate=!0,Ot(e,t,r),e.side=0,e.needsUpdate=!0,Ot(e,t,r),e.side=2):Ot(e,t,r)}this.compile=function(e,t,n=null){n===null&&(n=e),D!==null&&D.renderStart(e,t,n),x=qe.get(n),x.init(t),C.push(x),n.traverseVisible(function(e){e.isLight&&e.layers.test(t.layers)&&(x.pushLight(e),e.castShadow&&x.pushShadow(e))}),e!==n&&e.traverseVisible(function(e){e.isLight&&e.layers.test(t.layers)&&(x.pushLight(e),e.castShadow&&x.pushShadow(e))}),x.setupLights(),D!==null&&D.updateLights(x.state.lightsArray),Oe=this.localClippingEnabled,De=Je.init(this.clippingPlanes,Oe),De===!0&&Je.setGlobalState(this.clippingPlanes,t),D!==null&&Ye.render(x.state.shadowsArray,n,t);let r=new Set;return e.traverse(function(e){if(!(e.isMesh||e.isPoints||e.isLine||e.isSprite))return;let i=e.material;if(i){if(Array.isArray(i))for(let a=0;a<i.length;a++){let o=i[a];ft(o,n,t,e),r.add(o)}else ft(i,n,t,e),r.add(i)}}),x=C.pop(),D!==null&&D.renderEnd(),r},this.compileAsync=function(e,t,n=null){let r=this.compile(e,t,n);return new Promise(t=>{function n(){r.forEach(function(e){let t=L.get(e).currentProgram;(t===void 0||t.isReady())&&r.delete(e)}),r.size===0?t(e):setTimeout(n,10)}Ie.get(`KHR_parallel_shader_compile`)===null?setTimeout(n,10):n()})};let mt=null;function ht(e){mt&&mt(e)}function gt(){bt.stop()}function vt(){bt.start()}let bt=new Go;bt.setAnimationLoop(ht),typeof self<`u`&&bt.setContext(self),this.setAnimationLoop=function(e){mt=e,it.setAnimationLoop(e),e===null?bt.stop():bt.start()},it.addEventListener(`sessionstart`,gt),it.addEventListener(`sessionend`,vt),this.render=function(e,t){if(t!==void 0&&t.isCamera!==!0){z(`WebGLRenderer.render: camera is not an instance of THREE.Camera.`);return}if(E===!0)return;D!==null&&D.renderStart(e,t);let n=it.enabled===!0&&it.isPresenting===!0,r=w!==null&&(P===null||n)&&w.begin(T,P);if(e.matrixWorldAutoUpdate===!0&&e.updateMatrixWorld(),t.parent===null&&t.matrixWorldAutoUpdate===!0&&t.updateMatrixWorld(),it.enabled===!0&&it.isPresenting===!0&&(w===null||w.isCompositing()===!1)&&(it.cameraAutoUpdate===!0&&it.updateCamera(t),t=it.getCamera()),e.isScene===!0&&e.onBeforeRender(T,e,t,P),x=qe.get(e,C.length),x.init(t),x.state.textureUnits=ze.getTextureUnits(),C.push(x),ke.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),t.isArrayCamera?Ee.setFromArrayCamera(t):Te.setFromProjectionMatrix(ke,pt,t.reversedDepth),Oe=this.localClippingEnabled,De=Je.init(this.clippingPlanes,Oe),b=Ke.get(e,S.length),b.init(),S.push(b),this.info.render.frame++,it.enabled===!0&&it.isPresenting===!0){let e=T.xr.getDepthSensingMesh();e!==null&&xt(e,t,-1/0,T.sortObjects)}xt(e,t,0,T.sortObjects),b.finish(),D!==null&&D.updateLights(x.state.lightsArray),T.sortObjects===!0&&b.sort(be,xe),Ne=it.enabled===!1||it.isPresenting===!1||it.hasDepthSensing()===!1,Ne&&Xe.addToRenderList(b,e),this.info.autoReset===!0&&this.info.reset(),De===!0&&Je.beginShadows();let i=x.state.shadowsArray;if(Ye.render(i,e,t),De===!0&&Je.endShadows(),(r&&w.hasRenderPass())===!1){let n=b.opaque,r=b.transmissive;if(x.setupLights(),t.isArrayCamera){let i=t.cameras;if(r.length>0)for(let t=0,a=i.length;t<a;t++)wt(n,r,e,i[t]);Ne&&Xe.render(e);for(let t=0,n=i.length;t<n;t++){let n=i[t];Ct(b,e,n,n.viewport)}}else r.length>0&&wt(n,r,e,t),Ne&&Xe.render(e),Ct(b,e,t)}P!==null&&ne===0&&(ze.updateMultisampleRenderTarget(P),ze.updateRenderTargetMipmap(P)),r&&w.end(T),e.isScene===!0&&e.onAfterRender(T,e,t),tt.resetDefaultState(),se=-1,ce=null,C.pop(),C.length>0?(x=C[C.length-1],ze.setTextureUnits(x.state.textureUnits),De===!0&&Je.setGlobalState(T.clippingPlanes,x.state.camera)):x=null,S.pop(),b=S.length>0?S[S.length-1]:null,D!==null&&D.renderEnd()};function xt(e,t,n,r){if(e.visible===!1)return;if(e.layers.test(t.layers)){if(e.isGroup)n=e.renderOrder;else if(e.isLOD)e.autoUpdate===!0&&e.update(t);else if(e.isLight)x.pushLight(e),e.castShadow&&x.pushShadow(e);else if(e.isSprite){let i=t.isArrayCamera?Ee:Te;if(!e.frustumCulled||e.intersectsFrustum(i)){r&&je.setFromMatrixPosition(e.matrixWorld).applyMatrix4(ke);let i=Ue.update(e),a=e.material;a.visible&&b.push(e,i,a,n,je.z,null,t)}}else if(e.isMesh||e.isLine||e.isPoints){let i=t.isArrayCamera?Ee:Te;if(!e.frustumCulled||e.intersectsFrustum(i)){let i=Ue.update(e),a=e.material;if(r&&(e.boundingSphere===void 0?(i.boundingSphere===null&&i.computeBoundingSphere(),je.copy(i.boundingSphere.center)):(e.boundingSphere===null&&e.computeBoundingSphere(),je.copy(e.boundingSphere.center)),je.applyMatrix4(e.matrixWorld).applyMatrix4(ke)),Array.isArray(a)){let r=i.groups;for(let o=0,s=r.length;o<s;o++){let s=r[o],c=a[s.materialIndex];c&&c.visible&&b.push(e,i,c,n,je.z,s,t)}}else a.visible&&b.push(e,i,a,n,je.z,null,t)}}}let i=e.children;for(let e=0,a=i.length;e<a;e++)xt(i[e],t,n,r)}function Ct(e,t,n,r){let{opaque:i,transmissive:a,transparent:o}=e;x.setupLightsView(n),De===!0&&Je.setGlobalState(T.clippingPlanes,n),r&&I.viewport(le.copy(r)),i.length>0&&Tt(i,t,n),a.length>0&&Tt(a,t,n),o.length>0&&Tt(o,t,n),I.buffers.depth.setTest(!0),I.buffers.depth.setMask(!0),I.buffers.color.setMask(!0),I.setPolygonOffset(!1)}function wt(e,t,n,r){if((n.isScene===!0?n.overrideMaterial:null)!==null)return;if(x.state.transmissionRenderTarget[r.id]===void 0){let e=Ie.has(`EXT_color_buffer_half_float`)||Ie.has(`EXT_color_buffer_float`);x.state.transmissionRenderTarget[r.id]=new nn(1,1,{generateMipmaps:!0,type:e?re:j,minFilter:A,samples:Math.max(4,Le.samples),stencilBuffer:i,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:Ut.workingColorSpace})}let a=x.state.transmissionRenderTarget[r.id],o=r.viewport||le;a.setSize(o.z*T.transmissionResolutionScale,o.w*T.transmissionResolutionScale);let s=T.getRenderTarget(),c=T.getActiveCubeFace(),l=T.getActiveMipmapLevel();T.setRenderTarget(a),T.getClearColor(fe),pe=T.getClearAlpha(),pe<1&&T.setClearColor(0xffffff,.5),T.clear(),Ne&&Xe.render(n);let u=T.toneMapping;T.toneMapping=0;let d=r.viewport;if(r.viewport!==void 0&&(r.viewport=void 0),x.setupLightsView(r),De===!0&&Je.setGlobalState(T.clippingPlanes,r),Tt(e,n,r),ze.updateMultisampleRenderTarget(a),ze.updateRenderTargetMipmap(a),Ie.has(`WEBGL_multisampled_render_to_texture`)===!1){let e=!1;for(let i=0,a=t.length;i<a;i++){let{object:a,geometry:o,material:s,group:c}=t[i];if(s.side===2&&a.layers.test(r.layers)){let t=s.side;s.side=1,s.needsUpdate=!0,Et(a,n,r,o,s,c),s.side=t,s.needsUpdate=!0,e=!0}}e===!0&&(ze.updateMultisampleRenderTarget(a),ze.updateRenderTargetMipmap(a))}T.setRenderTarget(s,c,l),T.setClearColor(fe,pe),d!==void 0&&(r.viewport=d),T.toneMapping=u}function Tt(e,t,n){let r=t.isScene===!0?t.overrideMaterial:null;for(let i=0,a=e.length;i<a;i++){let a=e[i],{object:o,geometry:s,group:c}=a,l=a.material;l.allowOverride===!0&&r!==null&&(l=r),o.layers.test(n.layers)&&Et(o,t,n,s,l,c)}}function Et(e,t,n,r,i,a){D!==null&&i.isNodeMaterial&&D.setObject(e,i),e.onBeforeRender(T,t,n,r,i,a),e.modelViewMatrix.multiplyMatrices(n.matrixWorldInverse,e.matrixWorld),e.normalMatrix.getNormalMatrix(e.modelViewMatrix),i.onBeforeRender(T,t,n,r,e,a),i.transparent===!0&&i.side===2&&i.forceSinglePass===!1?(i.side=1,i.needsUpdate=!0,T.renderBufferDirect(n,t,r,i,e,a),i.side=0,i.needsUpdate=!0,T.renderBufferDirect(n,t,r,i,e,a),i.side=2):T.renderBufferDirect(n,t,r,i,e,a),e.onAfterRender(T,t,n,r,i,a)}function Dt(e){let t=0;for(let n of e)n.texture!==null&&t++;return t}function Ot(e,t,n){t.isScene!==!0&&(t=Me);let r=L.get(e),i=x.state.lights,a=x.state.shadowsArray,o=i.state.version,s=We.getParameters(e,i.state,a,t,n,x.state.lightProbeGridArray),c=We.getProgramCacheKey(s),l=r.programs;r.environment=e.isMeshStandardMaterial||e.isMeshLambertMaterial||e.isMeshPhongMaterial?t.environment:null,r.fog=t.fog;let u=e.isMeshStandardMaterial||e.isMeshLambertMaterial&&!e.envMap||e.isMeshPhongMaterial&&!e.envMap;r.envMap=Be.get(e.envMap||r.environment,u),r.envMapRotation=r.environment!==null&&e.envMap===null?t.environmentRotation:e.envMapRotation,l===void 0&&(e.addEventListener(`dispose`,lt),l=new Map,r.programs=l,r.programVariants=new Map);let d=l.get(c);if(d!==void 0){if(r.currentProgram===d&&r.lightsStateVersion===o)return jt(e,s),d}else s.uniforms=We.getUniforms(e),D!==null&&e.isNodeMaterial&&D.build(e,n,s),e.onBeforeCompile(s,T),d=We.acquireProgram(s,c),l.set(c,d),r.uniforms=s.uniforms;let f=r.uniforms;return(!e.isShaderMaterial&&!e.isRawShaderMaterial||e.clipping===!0)&&(f.clippingPlanes=Je.uniform),jt(e,s),r.needsLights=Pt(e),r.lightsStateVersion=o,r.needsLights&&(f.ambientLightColor.value=i.state.ambient,f.lightProbe.value=i.state.probe,f.sunLights.value=i.state.sun,f.sunLightShadows.value=i.state.sunShadow,f.directionalLights.value=i.state.directional,f.directionalLightShadows.value=i.state.directionalShadow,f.spotLights.value=i.state.spot,f.spotLightShadows.value=i.state.spotShadow,f.rectAreaLights.value=i.state.rectArea,f.ltc_1.value=i.state.rectAreaLTC1,f.ltc_2.value=i.state.rectAreaLTC2,f.pointLights.value=i.state.point,f.pointLightShadows.value=i.state.pointShadow,f.hemisphereLights.value=i.state.hemi,f.sunShadowMatrix.value=i.state.sunShadowMatrix,f.sunShadowCascade.value=i.state.sunShadowCascade,f.directionalShadowMatrix.value=i.state.directionalShadowMatrix,f.spotLightMatrix.value=i.state.spotLightMatrix,f.spotLightMap.value=i.state.spotLightMap,f.pointShadowMatrix.value=i.state.pointShadowMatrix),r.numLightProbeGrids=Dt(x.state.lightProbeGridArray),r.currentProgram=d,r.uniformsList=null,d}function kt(e,t,n,r,i){let a=L.get(e),o=a.currentProgram.id+`,`+r+`,`+i,s=a.programVariants.get(o);return s===void 0?(s=Ot(e,t,n),a.programVariants.set(o,s)):(a.currentProgram=s,a.uniformsList=null,a.outputColorSpace=r,a.toneMapping=i),s}function At(e){if(e.uniformsList===null){let t=e.currentProgram.getUniforms();e.uniformsList=Ic.seqWithValue(t.seq,e.uniforms)}return e.uniformsList}function jt(e,t){let n=L.get(e);n.outputColorSpace=t.outputColorSpace,n.batching=t.batching,n.batchingColor=t.batchingColor,n.instancing=t.instancing,n.instancingColor=t.instancingColor,n.instancingMorph=t.instancingMorph,n.skinning=t.skinning,n.morphTargets=t.morphTargets,n.morphNormals=t.morphNormals,n.morphColors=t.morphColors,n.morphTargetsCount=t.morphTargetsCount,n.numClippingPlanes=t.numClippingPlanes,n.numIntersection=t.numClipIntersection,n.vertexAlphas=t.vertexAlphas,n.vertexTangents=t.vertexTangents,n.toneMapping=t.toneMapping}function Mt(e,t,n,r,i){t.isScene!==!0&&(t=Me),ze.resetTextureUnits();let a=t.fog,o=r.isMeshStandardMaterial||r.isMeshLambertMaterial||r.isMeshPhongMaterial?t.environment:null,s=P===null?T.outputColorSpace:P.isXRRenderTarget===!0?P.texture.colorSpace:Ut.workingColorSpace,c=r.isMeshStandardMaterial||r.isMeshLambertMaterial&&!r.envMap||r.isMeshPhongMaterial&&!r.envMap,l=Be.get(r.envMap||o,c),u=r.vertexColors===!0&&!!n.attributes.color&&n.attributes.color.itemSize===4,d=!!n.attributes.tangent&&(!!r.normalMap||r.anisotropy>0),f=!!n.morphAttributes.position,p=!!n.morphAttributes.normal,m=!!n.morphAttributes.color,h=0;r.toneMapped&&(P===null||P.isXRRenderTarget===!0)&&(h=T.toneMapping);let g=n.morphAttributes.position||n.morphAttributes.normal||n.morphAttributes.color,_=g===void 0?0:g.length,v=L.get(r),b=x.state.lights;if(De===!0&&(Oe===!0||e!==ce)){let t=e===ce&&r.id===se;Je.setState(r,e,t)}let S=!1,C=!1;r.version===v.__version?v.needsLights&&v.lightsStateVersion!==b.state.version||i.isBatchedMesh&&v.batching===!1||!i.isBatchedMesh&&v.batching===!0||i.isBatchedMesh&&v.batchingColor===!0&&i._colorsTexture===null||i.isBatchedMesh&&v.batchingColor===!1&&i._colorsTexture!==null||i.isInstancedMesh&&v.instancing===!1||!i.isInstancedMesh&&v.instancing===!0||i.isSkinnedMesh&&v.skinning===!1||!i.isSkinnedMesh&&v.skinning===!0||i.isInstancedMesh&&v.instancingColor===!0&&i.instanceColor===null||i.isInstancedMesh&&v.instancingColor===!1&&i.instanceColor!==null||i.isInstancedMesh&&v.instancingMorph===!0&&i.morphTexture===null||i.isInstancedMesh&&v.instancingMorph===!1&&i.morphTexture!==null?S=!0:v.envMap===l?r.fog===!0&&v.fog!==a||v.numClippingPlanes!==void 0&&(v.numClippingPlanes!==Je.numPlanes||v.numIntersection!==Je.numIntersection)?S=!0:v.vertexAlphas===u&&v.vertexTangents===d&&v.morphTargets===f&&v.morphNormals===p&&v.morphColors===m&&v.morphTargetsCount===_&&v.numLightProbeGrids===Dt(x.state.lightProbeGridArray)?(v.outputColorSpace!==s||v.toneMapping!==h)&&(C=!0):S=!0:S=!0:(S=!0,v.__version=r.version);let w=v.currentProgram;(S===!0||C===!0)&&(w=C===!0?kt(r,t,i,s,h):Ot(r,t,i),D&&r.isNodeMaterial&&D.onUpdateProgram(r,w,v));let E=!1,O=!1,k=!1,A=w.getUniforms(),j=v.uniforms;if(I.useProgram(w.program)&&(E=!0,O=!0,k=!0),r.id!==se&&(se=r.id,O=!0),E||ce!==e){I.buffers.depth.getReversed()&&e.reversedDepth!==!0&&(e._reversedDepth=!0,e.updateProjectionMatrix()),A.setValue(F,`projectionMatrix`,e.projectionMatrix),A.setValue(F,`viewMatrix`,e.matrixWorldInverse);let t=A.map.cameraPosition;t!==void 0&&t.setValue(F,Ae.setFromMatrixPosition(e.matrixWorld)),Le.logarithmicDepthBuffer&&A.setValue(F,`logDepthBufFC`,2/(Math.log(e.far+1)/Math.LN2)),(r.isMeshPhongMaterial||r.isMeshToonMaterial||r.isMeshLambertMaterial||r.isMeshBasicMaterial||r.isMeshStandardMaterial||r.isShaderMaterial)&&A.setValue(F,`isOrthographic`,e.isOrthographicCamera===!0),ce!==e&&(ce=e,O=!0,k=!0)}if(v.needsLights&&(b.state.sunShadowMap.length>0&&A.setValue(F,`sunShadowMap`,b.state.sunShadowMap,ze),b.state.directionalShadowMap.length>0&&A.setValue(F,`directionalShadowMap`,b.state.directionalShadowMap,ze),b.state.spotShadowMap.length>0&&A.setValue(F,`spotShadowMap`,b.state.spotShadowMap,ze),b.state.pointShadowMap.length>0&&A.setValue(F,`pointShadowMap`,b.state.pointShadowMap,ze)),i.isSkinnedMesh){A.setOptional(F,i,`bindMatrix`),A.setOptional(F,i,`bindMatrixInverse`);let e=i.skeleton;e&&(e.boneTexture===null&&e.computeBoneTexture(),A.setValue(F,`boneTexture`,e.boneTexture,ze))}i.isBatchedMesh&&(A.setOptional(F,i,`batchingTexture`),A.setValue(F,`batchingTexture`,i._matricesTexture,ze),A.setOptional(F,i,`batchingIdTexture`),A.setValue(F,`batchingIdTexture`,i._indirectTexture,ze),A.setOptional(F,i,`batchingColorTexture`),i._colorsTexture!==null&&A.setValue(F,`batchingColorTexture`,i._colorsTexture,ze));let M=n.morphAttributes;if((M.position!==void 0||M.normal!==void 0||M.color!==void 0)&&Ze.update(i,n,w),(O||v.receiveShadow!==i.receiveShadow)&&(v.receiveShadow=i.receiveShadow,A.setValue(F,`receiveShadow`,i.receiveShadow)),(r.isMeshStandardMaterial||r.isMeshLambertMaterial||r.isMeshPhongMaterial)&&r.envMap===null&&t.environment!==null&&(j.envMapIntensity.value=t.environmentIntensity),j.dfgLUT!==void 0&&(j.dfgLUT.value=$l()),O){if(A.setValue(F,`toneMappingExposure`,T.toneMappingExposure),v.needsLights&&Nt(j,k),a&&r.fog===!0&&Ge.refreshFogUniforms(j,a),Ge.refreshMaterialUniforms(j,r,ye,ge,x.state.transmissionRenderTarget[e.id]),v.needsLights&&v.numLightProbeGrids>0){let e=y,t=0;for(let n of x.state.lightProbeGridArray)n.texture!==null&&(e.textures[t]=n.texture,e.min[t]=n.boundingBox.min,e.max[t]=n.boundingBox.max,e.resolution[t]=n.resolution,t++);for(let n in e)e[n].length=t;j.probesSH.value=e.textures,j.probesMin.value=e.min,j.probesMax.value=e.max,j.probesResolution.value=e.resolution}Ic.upload(F,At(v),j,ze)}if(r.isShaderMaterial&&r.uniformsNeedUpdate===!0&&(Ic.upload(F,At(v),j,ze),r.uniformsNeedUpdate=!1),r.isSpriteMaterial&&A.setValue(F,`center`,i.center),A.setValue(F,`modelViewMatrix`,i.modelViewMatrix),A.setValue(F,`normalMatrix`,i.normalMatrix),A.setValue(F,`modelMatrix`,i.matrixWorld),r.uniformsGroups!==void 0){let e=r.uniformsGroups;for(let t=0,n=e.length;t<n;t++){let n=e[t];nt.update(n,w),nt.bind(n,w)}}return w}function Nt(e,t){e.ambientLightColor.needsUpdate=t,e.lightProbe.needsUpdate=t,e.sunLights.needsUpdate=t,e.sunLightShadows.needsUpdate=t,e.directionalLights.needsUpdate=t,e.directionalLightShadows.needsUpdate=t,e.pointLights.needsUpdate=t,e.pointLightShadows.needsUpdate=t,e.spotLights.needsUpdate=t,e.spotLightShadows.needsUpdate=t,e.rectAreaLights.needsUpdate=t,e.hemisphereLights.needsUpdate=t}function Pt(e){return e.isMeshLambertMaterial||e.isMeshToonMaterial||e.isMeshPhongMaterial||e.isMeshStandardMaterial||e.isShadowMaterial||e.isShaderMaterial&&e.lights===!0}this.getActiveCubeFace=function(){return ee},this.getActiveMipmapLevel=function(){return ne},this.getRenderTarget=function(){return P},this.setRenderTargetTextures=function(e,t,n){let r=L.get(e);r.__autoAllocateDepthBuffer=e.resolveDepthBuffer===!1,r.__autoAllocateDepthBuffer===!1&&(r.__useRenderToTexture=!1),L.get(e.texture).__webglTexture=t,L.get(e.depthTexture).__webglTexture=r.__autoAllocateDepthBuffer?void 0:n,r.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(e,t){let n=L.get(e);n.__webglFramebuffer=t,n.__useDefaultFramebuffer=t===void 0},this.setRenderTarget=function(e,t=0,n=0){P=e,ee=t,ne=n;let r=null,i=!1,a=!1;if(e){let o=L.get(e);if(o.__useDefaultFramebuffer!==void 0){I.bindFramebuffer(F.FRAMEBUFFER,o.__webglFramebuffer),le.copy(e.viewport),ue.copy(e.scissor),de=e.scissorTest,I.viewport(le),I.scissor(ue),I.setScissorTest(de),se=-1;return}if(o.__webglFramebuffer===void 0)ze.setupRenderTarget(e);else if(o.__hasExternalTextures)ze.rebindTextures(e,L.get(e.texture).__webglTexture,L.get(e.depthTexture).__webglTexture);else if(e.depthBuffer){let t=e.depthTexture;if(o.__boundDepthTexture!==t){if(t!==null&&L.has(t)&&(e.width!==t.image.width||e.height!==t.image.height))throw Error(`THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.`);ze.setupDepthRenderbuffer(e)}}let s=e.texture;(s.isData3DTexture||s.isDataArrayTexture||s.isCompressedArrayTexture)&&(a=!0);let c=L.get(e).__webglFramebuffer;e.isWebGLCubeRenderTarget?(r=Array.isArray(c[t])?c[t][n]:c[t],i=!0):r=e.samples>0&&ze.useMultisampledRTT(e)===!1?L.get(e).__webglMultisampledFramebuffer:Array.isArray(c)?c[n]:c,le.copy(e.viewport),ue.copy(e.scissor),de=e.scissorTest}else le.copy(Se).multiplyScalar(ye).floor(),ue.copy(Ce).multiplyScalar(ye).floor(),de=we;if(n!==0&&(r=O),I.bindFramebuffer(F.FRAMEBUFFER,r)&&I.drawBuffers(e,r),I.viewport(le),I.scissor(ue),I.setScissorTest(de),i){let r=L.get(e.texture);F.framebufferTexture2D(F.FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_CUBE_MAP_POSITIVE_X+t,r.__webglTexture,n)}else if(a){let r=t;for(let t=0;t<e.textures.length;t++){let i=L.get(e.textures[t]);F.framebufferTextureLayer(F.FRAMEBUFFER,F.COLOR_ATTACHMENT0+t,i.__webglTexture,n,r)}}else if(e!==null&&n!==0){let t=L.get(e.texture);F.framebufferTexture2D(F.FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_2D,t.__webglTexture,n)}se=-1};function Ft(e){let t=L.get(e);return(t.__readFormat!==e.format||t.__readType!==e.type)&&(t.__readFormat=e.format,t.__readType=e.type,t.__formatReadable=Le.textureFormatReadable(e.format),t.__typeReadable=Le.textureTypeReadable(e.type)),t}this.readRenderTargetPixels=function(e,t,n,r,i,a,o,s=0){if(!(e&&e.isWebGLRenderTarget)){z(`WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.`);return}let c=L.get(e).__webglFramebuffer;if(e.isWebGLCubeRenderTarget&&o!==void 0&&(c=c[o],Array.isArray(c)&&(c=c[0])),c){I.bindFramebuffer(F.FRAMEBUFFER,c);try{let o=e.textures[s],c=o.format,l=o.type;e.textures.length>1&&F.readBuffer(F.COLOR_ATTACHMENT0+s);let u=Ft(o);if(u.__formatReadable===!1){z(`WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.`);return}if(u.__typeReadable===!1){z(`WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.`);return}t>=0&&t<=e.width-r&&n>=0&&n<=e.height-i&&F.readPixels(t,n,r,i,et.convert(c),et.convert(l),a)}finally{let e=P===null?null:L.get(P).__webglFramebuffer;I.bindFramebuffer(F.FRAMEBUFFER,e)}}},this.readRenderTargetPixelsAsync=async function(e,t,n,r,i,a,o,s=0){if(!(e&&e.isWebGLRenderTarget))throw Error(`THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.`);let c=L.get(e).__webglFramebuffer;if(e.isWebGLCubeRenderTarget&&o!==void 0&&(c=c[o],Array.isArray(c)&&(c=c[0])),c){if(t>=0&&t<=e.width-r&&n>=0&&n<=e.height-i){I.bindFramebuffer(F.FRAMEBUFFER,c);let o=e.textures[s],l=o.format,u=o.type;e.textures.length>1&&F.readBuffer(F.COLOR_ATTACHMENT0+s);let d=Ft(o);if(d.__formatReadable===!1)throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.`);if(d.__typeReadable===!1)throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.`);let f=F.createBuffer();F.bindBuffer(F.PIXEL_PACK_BUFFER,f),F.bufferData(F.PIXEL_PACK_BUFFER,a.byteLength,F.STREAM_READ),F.readPixels(t,n,r,i,et.convert(l),et.convert(u),0),F.bindBuffer(F.PIXEL_PACK_BUFFER,null);let p=P===null?null:L.get(P).__webglFramebuffer;I.bindFramebuffer(F.FRAMEBUFFER,p);let m=F.fenceSync(F.SYNC_GPU_COMMANDS_COMPLETE,0);return F.flush(),await St(F,m,4),F.bindBuffer(F.PIXEL_PACK_BUFFER,f),F.getBufferSubData(F.PIXEL_PACK_BUFFER,0,a),F.bindBuffer(F.PIXEL_PACK_BUFFER,null),F.deleteBuffer(f),F.deleteSync(m),a}throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.`)}},this.copyFramebufferToTexture=function(e,t=null,n=0){let r=2**-n,i=Math.floor(e.image.width*r),a=Math.floor(e.image.height*r),o=t===null?0:t.x,s=t===null?0:t.y;ze.setTexture2D(e,0),F.copyTexSubImage2D(F.TEXTURE_2D,n,0,0,o,s,i,a),I.unbindTexture()},this.copyTextureToTexture=function(e,t,n=null,r=null,i=0,a=0){let o,s,c,l,u,d,f,p,m,h=e.isCompressedTexture?e.mipmaps[a]:e.image;if(n!==null)o=n.max.x-n.min.x,s=n.max.y-n.min.y,c=n.isBox3?n.max.z-n.min.z:1,l=n.min.x,u=n.min.y,d=n.isBox3?n.min.z:0;else{let t=2**-i;o=Math.floor(h.width*t),s=Math.floor(h.height*t),c=e.isDataArrayTexture?h.depth:e.isData3DTexture?Math.floor(h.depth*t):1,l=0,u=0,d=0}r===null?(f=0,p=0,m=0):(f=r.x,p=r.y,m=r.z);let g=et.convert(t.format),_=et.convert(t.type),v;t.isData3DTexture?(ze.setTexture3D(t,0),v=F.TEXTURE_3D):t.isDataArrayTexture||t.isCompressedArrayTexture?(ze.setTexture2DArray(t,0),v=F.TEXTURE_2D_ARRAY):(ze.setTexture2D(t,0),v=F.TEXTURE_2D),I.activeTexture(F.TEXTURE0),I.pixelStorei(F.UNPACK_FLIP_Y_WEBGL,t.flipY),I.pixelStorei(F.UNPACK_PREMULTIPLY_ALPHA_WEBGL,t.premultiplyAlpha),I.pixelStorei(F.UNPACK_ALIGNMENT,t.unpackAlignment);let y=I.getParameter(F.UNPACK_ROW_LENGTH),b=I.getParameter(F.UNPACK_IMAGE_HEIGHT),x=I.getParameter(F.UNPACK_SKIP_PIXELS),S=I.getParameter(F.UNPACK_SKIP_ROWS),C=I.getParameter(F.UNPACK_SKIP_IMAGES);I.pixelStorei(F.UNPACK_ROW_LENGTH,h.width),I.pixelStorei(F.UNPACK_IMAGE_HEIGHT,h.height),I.pixelStorei(F.UNPACK_SKIP_PIXELS,l),I.pixelStorei(F.UNPACK_SKIP_ROWS,u),I.pixelStorei(F.UNPACK_SKIP_IMAGES,d);let w=e.isDataArrayTexture||e.isData3DTexture,T=t.isDataArrayTexture||t.isData3DTexture;if(e.isDepthTexture){let n=L.get(e),r=L.get(t),h=L.get(n.__renderTarget),g=L.get(r.__renderTarget);I.bindFramebuffer(F.READ_FRAMEBUFFER,h.__webglFramebuffer),I.bindFramebuffer(F.DRAW_FRAMEBUFFER,g.__webglFramebuffer);for(let n=0;n<c;n++)w&&(F.framebufferTextureLayer(F.READ_FRAMEBUFFER,F.COLOR_ATTACHMENT0,L.get(e).__webglTexture,i,d+n),F.framebufferTextureLayer(F.DRAW_FRAMEBUFFER,F.COLOR_ATTACHMENT0,L.get(t).__webglTexture,a,m+n)),F.blitFramebuffer(l,u,l+o,u+s,f,p,f+o,p+s,F.DEPTH_BUFFER_BIT,F.NEAREST);I.bindFramebuffer(F.READ_FRAMEBUFFER,null),I.bindFramebuffer(F.DRAW_FRAMEBUFFER,null)}else if(i!==0||e.isRenderTargetTexture||L.has(e)){let n=L.get(e),r=L.get(t);I.bindFramebuffer(F.READ_FRAMEBUFFER,k),I.bindFramebuffer(F.DRAW_FRAMEBUFFER,M);for(let e=0;e<c;e++)w?F.framebufferTextureLayer(F.READ_FRAMEBUFFER,F.COLOR_ATTACHMENT0,n.__webglTexture,i,d+e):F.framebufferTexture2D(F.READ_FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_2D,n.__webglTexture,i),T?F.framebufferTextureLayer(F.DRAW_FRAMEBUFFER,F.COLOR_ATTACHMENT0,r.__webglTexture,a,m+e):F.framebufferTexture2D(F.DRAW_FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_2D,r.__webglTexture,a),i===0?T?F.copyTexSubImage3D(v,a,f,p,m+e,l,u,o,s):F.copyTexSubImage2D(v,a,f,p,l,u,o,s):F.blitFramebuffer(l,u,l+o,u+s,f,p,f+o,p+s,F.COLOR_BUFFER_BIT,F.NEAREST);I.bindFramebuffer(F.READ_FRAMEBUFFER,null),I.bindFramebuffer(F.DRAW_FRAMEBUFFER,null)}else T?e.isDataTexture||e.isData3DTexture?F.texSubImage3D(v,a,f,p,m,o,s,c,g,_,h.data):t.isCompressedArrayTexture?F.compressedTexSubImage3D(v,a,f,p,m,o,s,c,g,h.data):F.texSubImage3D(v,a,f,p,m,o,s,c,g,_,h):e.isDataTexture?F.texSubImage2D(F.TEXTURE_2D,a,f,p,o,s,g,_,h.data):e.isCompressedTexture?F.compressedTexSubImage2D(F.TEXTURE_2D,a,f,p,h.width,h.height,g,h.data):F.texSubImage2D(F.TEXTURE_2D,a,f,p,o,s,g,_,h);I.pixelStorei(F.UNPACK_ROW_LENGTH,y),I.pixelStorei(F.UNPACK_IMAGE_HEIGHT,b),I.pixelStorei(F.UNPACK_SKIP_PIXELS,x),I.pixelStorei(F.UNPACK_SKIP_ROWS,S),I.pixelStorei(F.UNPACK_SKIP_IMAGES,C),a===0&&t.generateMipmaps===!0&&t.mipmapsAutoUpdate===!0&&F.generateMipmap(v),I.unbindTexture()},this.initRenderTarget=function(e){L.get(e).__webglFramebuffer===void 0&&ze.setupRenderTarget(e)},this.initTexture=function(e){e.isCubeTexture?ze.setTextureCube(e,0):e.isData3DTexture?ze.setTexture3D(e,0):e.isDataArrayTexture||e.isCompressedArrayTexture?ze.setTexture2DArray(e,0):ze.setTexture2D(e,0),I.unbindTexture()},this.resetState=function(){ee=0,ne=0,P=null,I.reset(),tt.reset()},typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`observe`,{detail:this}))}get coordinateSystem(){return pt}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=Ut._getDrawingBufferColorSpace(e),t.unpackColorSpace=Ut._getUnpackColorSpace()}},tu={vitality:{id:`vitality`,name:`Veia de Ferro`,desc:`Vida máxima 100 → 250`,cost:2500,color:0xd8262b,css:`#d8262b`},swift:{id:`swift`,name:`Passo Ligeiro`,desc:`+15% de velocidade e corrida sem penalidade`,cost:2e3,color:3199610,css:`#30d27a`},quick:{id:`quick`,name:`Mãos Rápidas`,desc:`Recarga 50% mais rápida, reviver 2x mais rápido`,cost:3e3,color:3122943,css:`#2fa6ff`},steady:{id:`steady`,name:`Mira Firme`,desc:`-55% de recuo e dispersão`,cost:1500,color:0xf2e14c,css:`#f2e14c`},regen:{id:`regen`,name:`Sangue Novo`,desc:`Regeneração rápida de vida`,cost:2e3,color:0xff7ad9,css:`#ff7ad9`},overkill:{id:`overkill`,name:`Excesso`,desc:`+35% de dano com todas as armas`,cost:4e3,color:0xff8a1e,css:`#ff8a1e`}},nu=Object.keys(tu),ru=[[1,0],[0,1],[-1,0],[0,-1]],iu={start:{min:[6,6],max:[7,7],ceil:4.5,theme:`concrete`},corridor:{min:[6,2],max:[11,2],ceil:4,theme:`concrete`,elongated:!0},small:{min:[5,5],max:[7,7],ceil:4.2,theme:`concrete`},hall:{min:[9,9],max:[13,12],ceil:6.5,theme:`concrete`},depot:{min:[7,7],max:[10,10],ceil:5.5,theme:`depot`},lab:{min:[6,6],max:[9,8],ceil:4.2,theme:`lab`},garage:{min:[8,7],max:[11,10],ceil:4.6,theme:`garage`},yard:{min:[9,9],max:[13,12],ceil:0,theme:`yard`},tunnel:{min:[7,3],max:[12,3],ceil:4.2,theme:`tunnel`,elongated:!0},stairwell:{min:[8,8],max:[10,10],ceil:6.5,theme:`concrete`},secret:{min:[4,4],max:[4,5],ceil:4,theme:`emergency`}},au=[[`corridor`,18],[`small`,10],[`hall`,9],[`depot`,8],[`lab`,8],[`garage`,7],[`yard`,6],[`tunnel`,7],[`stairwell`,5]],ou={start:[`Câmara de Contenção`],corridor:[`Corredor de Serviço`,`Passagem Leste`,`Galeria`,`Corredor B`],small:[`Sala de Segurança`,`Escritório`,`Vestiário`,`Sala de Controle`],hall:[`Salão de Pilares`,`Átrio Central`,`Reservatório`,`Câmara Hipóstila`],depot:[`Depósito`,`Almoxarifado`,`Armazém Frio`],lab:[`Laboratório`,`Ala de Isolamento`,`Sala de Autópsia`],garage:[`Garagem`,`Pátio de Manutenção`,`Doca de Carga`],yard:[`Pátio Externo`,`Jardim Morto`,`Área de Quarentena`],tunnel:[`Túnel de Drenagem`,`Duto Principal`,`Túnel Técnico`],stairwell:[`Mezanino`,`Plataforma de Vigia`],secret:[`Sala Oculta`]},su=[`ranger`,`breacher`,`stinger`,`kestrel`,`deacon`,`wasp`],cu=68,lu=68;function uu(e){let t=v(e);for(let n=0;n<30;n++){let r=pu(e,t+n*7919>>>0);if(r){let e=_u(r);if(e.ok)return r;du.push(...e.errors)}}throw Error(`map generation failed for seed `+e)}var du=[];function fu(e){return du.push(e),null}function pu(e,t){let n=new _(t),r=cu,i=lu,a=4624,o=[],s=[],c=(e,t)=>t*r+e,l=(e,t,n,r)=>{if(e<2||t<2||e+n>66||t+r>66)return!1;for(let i of o)if(e-1<i.x+i.w&&e+n+1>i.x&&t-1<i.y+i.h&&t+r+1>i.y)return!1;return!0},u=(e,t,r,i,a,s,c)=>{let l=iu[e],u=l.theme;e!==`start`&&e!==`yard`&&e!==`secret`&&n.chance(.16)&&(u=`emergency`);let d={id:o.length,type:e,x:t,y:r,w:i,h:a,ceil:l.ceil,depth:c,parent:s,zone:o.length,theme:u,name:n.pick(ou[e])};return o.push(d),d};{let e=iu.start,t=n.int(e.min[0],e.max[0]),a=n.int(e.min[1],e.max[1]);u(`start`,Math.floor(r/2-t/2),Math.floor(i/2-a/2),t,a,-1,0)}let d=n.int(15,19),f=new Map,p=0;for(;o.length<d&&p++<4e3;){let e=o.length<3?o[0]:n.weighted(o,e=>e.type===`secret`?0:1/(1+(f.get(e.id)??0)*1.5)),t=n.weighted(au,t=>{let n=t[1];return e.type!==`corridor`&&e.type!==`tunnel`||t[0]!==`corridor`&&t[0]!==`tunnel`||(n*=.35),o.some(e=>e.type===t[0])&&(t[0]===`yard`||t[0]===`stairwell`)&&(n*=.4),n})[0],r=iu[t],i=n.int(0,3),a=n.int(r.min[0],r.max[0]),c=n.int(r.min[1],r.max[1]);if(r.elongated){let e=n.int(r.min[0],r.max[0]),t=r.min[1];if(i===0||i===2?(a=e,c=t):(a=t,c=e),n.chance(.3)){let e=a;a=c,c=e}}let d=0,p=0;if(i===0||i===2?(d=i===0?e.x+e.w+1:e.x-1-a,p=n.int(e.y-c+2,e.y+e.h-2)):(p=i===1?e.y+e.h+1:e.y-1-c,d=n.int(e.x-a+2,e.x+e.w-2)),!l(d,p,a,c))continue;let h=u(t,d,p,a,c,e.id,e.depth+1),g=m(e,h,i);if(!g){o.pop();continue}let _=e.type===`corridor`||e.type===`tunnel`||t===`corridor`||t===`tunnel`;g.open=e.type!==`start`&&_&&n.chance(.45),s.push(g),f.set(e.id,(f.get(e.id)??0)+1),f.set(h.id,1)}if(o.length<12)return fu(`rooms `+o.length);if((f.get(0)??0)<2)return fu(`startconn`);function m(e,t,r){let i=[],a;if(r===0||r===2){let o=r===0?e.x+e.w:e.x-1,s=Math.max(e.y,t.y),l=Math.min(e.y+e.h,t.y+t.h);if(l-s<2)return null;let u=Math.min(l-s,n.chance(.25)&&l-s>=3?3:2),d=n.int(s,l-u);for(let e=0;e<u;e++)i.push(c(o,d+e));a=`x`}else{let o=r===1?e.y+e.h:e.y-1,s=Math.max(e.x,t.x),l=Math.min(e.x+e.w,t.x+t.w);if(l-s<2)return null;let u=Math.min(l-s,n.chance(.25)&&l-s>=3?3:2),d=n.int(s,l-u);for(let e=0;e<u;e++)i.push(c(d+e,o));a=`z`}return{a:e.id,b:t.id,cells:i,open:!1,axis:a}}let h=new Set(s.map(e=>g(e.a,e.b)));function g(e,t){return e<t?e+`:`+t:t+`:`+e}for(let e of o)for(let t of o){if(e.id>=t.id||h.has(g(e.id,t.id)))continue;let r=-1;if(e.x+e.w+1===t.x?r=0:t.x+t.w+1===e.x?r=2:e.y+e.h+1===t.y?r=1:t.y+t.h+1===e.y&&(r=3),r<0)continue;let i=m(e,t,r);i&&n.chance(.6)&&(s.push(i),h.add(g(e.id,t.id)))}{let e=n.shuffle(o.filter(e=>e.depth>=1&&e.type!==`corridor`&&e.type!==`tunnel`));e:for(let t of e)for(let e of n.shuffle([0,1,2,3])){let r=iu.secret,i=n.int(r.min[0],r.max[0]),a=n.int(r.min[1],r.max[1]);for(let r=0;r<6;r++){let r,c;if(e===0||e===2?(r=e===0?t.x+t.w+1:t.x-1-i,c=n.int(t.y-a+2,t.y+t.h-2)):(c=e===1?t.y+t.h+1:t.y-1-a,r=n.int(t.x-i+2,t.x+t.w-2)),!l(r,c,i,a))continue;let d=m(t,u(`secret`,r,c,i,a,t.id,t.depth+1),e);if(!d)o.pop();else{d.cells=[d.cells[0]],d.secret=!0,s.push(d);break e}}}}let v=new Uint8Array(a),y=new Int16Array(a).fill(-1),b=new Float32Array(a),x=new Float32Array(a),S=new Int8Array(a).fill(-1),C=new Float32Array(a),w=new Float32Array(a),T=new Uint8Array(a),E=new Int16Array(a).fill(-1);for(let e of o)for(let t=e.y;t<e.y+e.h;t++)for(let n=e.x;n<e.x+e.w;n++){let r=c(n,t);v[r]=1,y[r]=e.id,x[r]=e.ceil}let D=o.map(e=>e.id),O=e=>D[e]===e?e:D[e]=O(D[e]),k=[],A=[],j=[];for(let e of s){let t=o[e.a],i=o[e.b],a=Math.min(t.ceil||4.5,i.ceil||4.5);if(e.secret){let t=e.cells[0];v[t]=3,y[t]=e.a,x[t]=a;let n=(t%r+.5)*2,i=(Math.floor(t/r)+.5)*2;j.push({id:j.length,cell:t,room:e.a,secretRoom:e.b,x:n,z:i,axis:e.axis});continue}if(e.open){D[O(e.b)]=O(e.a);for(let t of e.cells)v[t]=1,y[t]=e.a,x[t]=Math.min(a,4);A.push({cells:e.cells,a:e.a,b:e.b,axis:e.axis});continue}let s=k.length,c=0,l=0;for(let t of e.cells)v[t]=2,y[t]=e.a,x[t]=Math.min(a,4),E[t]=s,c+=(t%r+.5)*2,l+=(Math.floor(t/r)+.5)*2;let u=Math.max(t.depth,i.depth),d=Math.min(2750,750+(u-1)*250+(n.chance(.4)?250:0));k.push({id:s,cells:e.cells,cost:d,a:e.a,b:e.b,axis:e.axis,x:c/e.cells.length,z:l/e.cells.length,width:e.cells.length*2})}for(let e of o)e.zone=O(e.id);let M=o.map(e=>e.zone),ee=new Uint8Array(a),te=e=>{let t=e%r,n=Math.floor(e/r);for(let e=-1;e<=1;e++)for(let a=-1;a<=1;a++){let o=t+a,s=n+e;o>=0&&s>=0&&o<r&&s<i&&(ee[c(o,s)]=1)}};for(let e of k)e.cells.forEach(te);for(let e of A)e.cells.forEach(te);for(let e of j)te(e.cell);for(let e of o){if(e.type!==`stairwell`)continue;let t=e.x+2,r=e.y+2,i=e.w-4,a=e.h-4,o=1.8;for(let e=r;e<r+a;e++)for(let n=t;n<t+i;n++)b[c(n,e)]=o;let s=n.int(0,3),l=[];if(s===0||s===2){let e=n.int(r,r+a-2);for(let n=0;n<2;n++)for(let r=0;r<2;r++){let a=s===0?t+i+1-r:t-2+r,c=s===0?2:0;l.push({x:a,y:e+n,dir:c,h0:o*r/2,h1:o*(r+1)/2})}}else{let e=n.int(t,t+i-2);for(let t=0;t<2;t++)for(let n=0;n<2;n++){let i=s===1?r+a+1-n:r-2+n,c=s===1?3:1;l.push({x:e+t,y:i,dir:c,h0:o*n/2,h1:o*(n+1)/2})}}for(let e of l){let t=c(e.x,e.y);S[t]=e.dir,C[t]=e.h0,w[t]=e.h1,b[t]=(e.h0+e.h1)/2,te(t)}}let ne=[],N={seed:t,seedText:e,w:r,h:i,cells:v,room:y,floorH:b,ceilH:x,stairDir:S,stairH0:C,stairH1:w,navBlock:T,doorAt:E,rooms:o,doors:k,openings:A,props:ne,spawners:[],lights:[],wallbuys:[],perks:[],boxSpots:[],pap:null,relic:null,secrets:j,playerStarts:[],zoneOfRoom:M,startRoom:0};for(let e of o)if(e.type===`hall`)for(let t=e.y+2;t<e.y+e.h-2;t+=3)for(let n=e.x+2;n<e.x+e.w-2;n+=3){let e=c(n,t);ee[e]||(v[e]=0,mu(N)?ee[e]=1:v[e]=1)}let P=e=>[(e%r+.5)*2,(Math.floor(e/r)+.5)*2],re=e=>v[e]===1&&S[e]<0&&!T[e]&&!ee[e],ie=e=>{let t=[];for(let n=e.y;n<e.y+e.h;n++)for(let a=e.x;a<e.x+e.w;a++){let o=c(a,n);if(re(o)&&b[o]===0)for(let s=0;s<4;s++){let l=a+ru[s][0],u=n+ru[s][1];l<0||u<0||l>=r||u>=i||v[c(l,u)]===0&&(l<e.x||u<e.y||l>=e.x+e.w||u>=e.y+e.h)&&t.push([o,s])}}return t},ae=(e,t,n,r=.55)=>{let[i,a]=P(e),o=i+ru[t][0]*(1-r),s=a+ru[t][1]*(1-r),c=-ru[t][0],l=-ru[t][1];return{x:o,z:s,rot:Math.atan2(c,l),room:n.id,cell:e,useX:i+c*2*.85,useZ:a+l*2*.85}},oe=(e,t)=>{let n=e-ru[t][0]-ru[t][1]*r;return v[n]!==1||T[n]||S[n]>=0||b[n]!==b[e]||!se(e)?!1:(ee[n]=1,!0)},se=e=>(T[e]=1,mu(N)?(ee[e]=1,!0):(T[e]=0,!1)),ce=o.filter(e=>e.type!==`secret`&&e.type!==`corridor`);{let e=[...ce].sort((e,t)=>t.depth-e.depth||t.w*t.h-e.w*e.h),t=!1;for(let r of e)if(r.type!==`start`){for(let[e,i]of n.shuffle(ie(r)))if(oe(e,i)){N.pap=ae(e,i,r,.9),t=!0;break}if(t)break}if(!t)return fu(`pap`)}{let e=n.shuffle(ce.filter(e=>e.type!==`start`)),t=0,r=n.shuffle([...nu]);for(let i=0;i<3&&t<r.length;i++)for(let a of e){if(t>=r.length)break;if(i===0&&N.perks.some(e=>e.room===a.id))continue;let e=n.shuffle(ie(a));for(let[n,i]of e)if(oe(n,i)){N.perks.push({...ae(n,i,a,.6),perk:r[t++]});break}}if(t<r.length)return fu(`perks`)}{let e=n.shuffle(ce.filter(e=>e.type!==`start`));for(let t of e){if(N.boxSpots.length>=4)break;for(let[e,r]of n.shuffle(ie(t)))if(oe(e,r)){N.boxSpots.push(ae(e,r,t,.55));break}}if(N.boxSpots.length<2)return fu(`box`)}for(let e of o){if(e.type!==`secret`)continue;let t=c(e.x+Math.floor(e.w/2),e.y+Math.floor(e.h/2)),n=j.find(t=>t.secretRoom===e.id),[r,i]=P(t),a=n.x-r,o=n.z-i,s=Math.atan2(a,o),l=Math.hypot(a,o)||1;se(t)&&(N.relic={x:r,z:i,rot:s,room:e.id,cell:t,useX:r+a/l*2,useZ:i+o/l*2})}{let e=new Set,t=o[0],r=n.shuffle(ie(t)),i=[`deacon`,`wasp`];for(let n of i){let i=r.find(([t])=>!e.has(t));if(!i)break;e.add(i[0]),l(n,i[0],i[1],t)}let a=n.shuffle([...su.filter(e=>!i.includes(e)),`ranger`,`breacher`]),s=n.shuffle(ce.filter(e=>e.type!==`start`)),c=0;for(let t of s){if(c>=a.length)break;let r=n.shuffle(ie(t)).find(([t])=>!e.has(t));r&&(e.add(r[0]),l(a[c++],r[0],r[1],t))}function l(e,t,n,r){let[i,a]=P(t);N.wallbuys.push({id:N.wallbuys.length,weapon:e,room:r.id,cell:t,x:i+ru[n][0]*.98,y:1.55,z:a+ru[n][1]*.98,nx:-ru[n][0],nz:-ru[n][1]}),ee[t]=1}}for(let e of o){if(e.type===`secret`)continue;let t=e.type===`start`?2:e.type===`corridor`?1:Math.min(4,2+Math.floor(e.w*e.h/60)),i=e.type===`yard`?`hole`:e.type===`lab`||e.type===`tunnel`?`vent`:`window`,a=n.shuffle(ie(e)),o=[];for(let[s,c]of a){if(o.length>=t)break;if(o.some(e=>Math.abs(e%r-s%r)+Math.abs(Math.floor(e/r)-Math.floor(s/r))<3))continue;o.push(s);let[a,l]=P(s),u=i===`window`&&n.chance(.3)?`vent`:i;N.spawners.push({id:N.spawners.length,room:e.id,cell:s,kind:u,x:a+ru[c][0]*1,z:l+ru[c][1]*1,nx:-ru[c][0],nz:-ru[c][1]}),ee[s]=1}}for(let e of o)ue(e);function le(e,t,r){let[i,a]=P(t);ne.push({id:ne.length,kind:e,x:i+(r.ox??0),z:a+(r.oz??0),y:r.y??b[t],rot:r.rot??0,hx:r.hx,hz:r.hz,h:r.h,solid:r.solid,room:y[t],cell:t,breakable:!!r.breakable,variant:n.int(0,3)})}function ue(e){let t=[];for(let n=e.y;n<e.y+e.h;n++)for(let r=e.x;r<e.x+e.w;r++){let e=c(r,n);re(e)&&t.push(e)}n.shuffle(t);let r=e.w*e.h,i={start:[`crates`,`barrels`,`table`],corridor:[],tunnel:[],small:[`table`,`lockers`,`crates`,`cabinet`],hall:[`barricade`,`crates`,`rubble_big`,`barrels`],depot:[`shelf`,`shelf`,`crates`,`pallet_stack`,`barrels`],lab:[`labtable`,`tube`,`gurney`,`cabinet`,`labtable`],garage:[`car`,`car`,`tires`,`barrels`,`toolbench`],yard:[`deadtree`,`deadtree`,`barrier`,`rubble_big`,`burnedcar`],stairwell:[`crates`,`barrels`],secret:[]}[e.type],a=i.length?Math.floor(r/(e.type===`depot`?7:10)):0,o=0;for(let r of t){if(o>=a)break;if(b[r]!==0&&e.type!==`stairwell`)continue;let t=n.pick(i);if(!se(r))continue;o++;let s=n.pick([0,Math.PI/2,Math.PI,-Math.PI/2])+(t===`car`||t===`burnedcar`||t===`deadtree`||t===`rubble_big`?n.range(-.2,.2):0),c=Math.abs(Math.sin(s))>.7,[l,u,d]={crates:[.75,.75,1.5],barrels:[.7,.7,1],table:[.9,.55,.85],lockers:[.9,.35,2],cabinet:[.6,.4,1.6],barricade:[.95,.4,1.1],rubble_big:[.95,.95,.9],shelf:[.95,.45,2.6],pallet_stack:[.7,.7,1],labtable:[.95,.55,.95],tube:[.55,.55,2.4],gurney:[.95,.45,.9],car:[.98,.85,1.4],tires:[.6,.6,1],toolbench:[.95,.45,1],deadtree:[.4,.4,5.5],barrier:[.95,.35,1],burnedcar:[.98,.85,1.3]}[t]??[.8,.8,1];le(t,r,{hx:c?u:l,hz:c?l:u,h:d,solid:!0,rot:s,breakable:t===`crates`||t===`barricade`||t===`pallet_stack`})}let s={start:[`debris`,`papers`,`blood`],corridor:[`debris`,`papers`,`puddle`,`blood`],tunnel:[`puddle`,`debris`,`puddle`],small:[`papers`,`chair`,`debris`],hall:[`debris`,`puddle`,`blood`,`papers`],depot:[`debris`,`box_small`,`pallet`],lab:[`papers`,`chair`,`blood`,`box_small`],garage:[`oil`,`tire`,`debris`],yard:[`deadgrass`,`deadgrass`,`debris`,`puddle`,`deadgrass`],stairwell:[`debris`,`papers`],secret:[`papers`,`blood`]}[e.type],l=Math.floor(r/6);for(let t=0;t<l;t++){let t=c(n.int(e.x,e.x+e.w-1),n.int(e.y,e.y+e.h-1));v[t]!==1||T[t]||le(n.pick(s),t,{hx:.4,hz:.4,h:.1,solid:!1,rot:n.range(0,Math.PI*2),ox:n.range(-.6,.6),oz:n.range(-.6,.6)})}}let de={concrete:0xbfd4ea,lab:0xc8fff2,garage:0xffb36b,yard:9414345,tunnel:0xffd9a0,depot:0xd8e6ff,emergency:0xff2a1a};for(let e of o){let t=de[e.theme];if(e.type===`yard`){let t=[[e.x,e.y],[e.x+e.w-1,e.y+e.h-1],[e.x+e.w-1,e.y]];for(let[r,i]of t.slice(0,n.int(2,3))){let t=c(r,i);if(v[t]!==1||T[t])continue;let[a,o]=P(t);le(`lamppost`,t,{hx:.15,hz:.15,h:5,solid:!1}),N.lights.push({x:a,y:4.8,z:o,color:0xffc27a,intensity:1,flicker:n.chance(.3)?n.range(.3,1):0,room:e.id,kind:`lamp`})}continue}let r=e.type===`secret`?2:3,i=Math.floor(e.w%r/2)+ +(r>2),a=Math.floor(e.h%r/2)+ +(r>2);for(let o=e.y+Math.min(a,e.h-1);o<e.y+e.h;o+=r)for(let a=e.x+Math.min(i,e.w-1);a<e.x+e.w;a+=r){let r=c(a,o);if(v[r]===0)continue;let[i,s]=P(r),l=e.theme===`emergency`?`emergency`:e.type===`tunnel`||e.type===`corridor`?`tube`:`panel`,u=n.chance(.12);N.lights.push({x:i,y:e.ceil-.08,z:s,color:t,intensity:+!u,room:e.id,kind:l,flicker:n.chance(e.theme===`emergency`?.4:.2)?n.range(.25,1):0})}}{let e=o[0],t=(e.x+e.w/2)*2,n=(e.y+e.h/2)*2;for(let[r,i]of[[-1.4,-1.4],[1.4,-1.4],[-1.4,1.4],[1.4,1.4]]){let a=t+r,o=n+i,s=c(Math.floor(a/2),Math.floor(o/2));if(v[s]!==1||T[s]){let t=-1,n=1e9;for(let r=e.y;r<e.y+e.h;r++)for(let i=e.x;i<e.x+e.w;i++){let e=c(i,r);if(v[e]!==1||T[e])continue;let[s,l]=P(e),u=(s-a)**2+(l-o)**2;u<n&&(n=u,t=e)}[a,o]=P(t)}N.playerStarts.push([a,o])}}return N}function mu(e){let t=gu(e,!0);for(let n=0;n<e.cells.length;n++)if(e.cells[n]!==0&&!e.navBlock[n]&&!t[n])return!1;return!0}function hu(e,t,n,r){let i=e.stairDir[t];if(i<0)return e.floorH[t];let[a,o]=[[1,0],[0,1],[-1,0],[0,-1]][i],s=a*n+o*r;return s>0?e.stairH1[t]:s<0?e.stairH0[t]:(e.stairH0[t]+e.stairH1[t])/2}function gu(e,t,n){let r=e.w,i=e.cells.length,a=new Uint8Array(i),o=n??(()=>{if(e.playerStarts.length){let[t,n]=e.playerStarts[0];return Math.floor(n/2)*r+Math.floor(t/2)}let t=e.rooms[0];for(let n=t.y;n<t.y+t.h;n++)for(let i=t.x;i<t.x+t.w;i++){let t=n*r+i;if(e.cells[t]===1&&!e.navBlock[t])return t}return 0})();if(e.cells[o]===0||e.navBlock[o])return a;let s=[o];for(a[o]=1;s.length;){let n=s.pop(),i=n%r,o=n/r|0;for(let[c,l]of ru){let u=i+c,d=o+l;if(u<0||d<0||u>=r||d>=e.h)continue;let f=d*r+u;if(a[f])continue;let p=e.cells[f];p===0||e.navBlock[f]||(t||p!==2&&p!==3)&&(Math.abs(hu(e,n,c,l)-hu(e,f,-c,-l))>.6||(a[f]=1,s.push(f)))}}return a}function _u(e){let t=[],n=gu(e,!0),r=e.w;for(let i=0;i<e.cells.length;i++)if(e.cells[i]!==0&&!e.navBlock[i]&&!n[i]){t.push(`unreachable cell ${i%r},${i/r|0}`);break}let i=(i,a,o)=>{let s=Math.floor(a/2)*r+Math.floor(i/2);(s<0||s>=e.cells.length||!n[s])&&t.push(`${o} use point not reachable`)};for(let t of e.perks)i(t.useX,t.useZ,`perk `+t.perk);for(let t of e.boxSpots)i(t.useX,t.useZ,`box`);e.pap?i(e.pap.useX,e.pap.useZ,`pap`):t.push(`missing pap`),e.relic&&i(e.relic.useX,e.relic.useZ,`relic`);for(let r of e.wallbuys)n[r.cell]||t.push(`wallbuy unreachable`);for(let r of e.spawners)n[r.cell]||t.push(`spawner unreachable`);for(let[t,n]of e.playerStarts)i(t,n,`player start`);return e.perks.length<nu.length&&t.push(`missing perks`),e.spawners.filter(t=>e.zoneOfRoom[t.room]===e.zoneOfRoom[e.startRoom]).length<2&&t.push(`start zone needs spawners`),e.doors.some(t=>e.zoneOfRoom[t.a]===e.zoneOfRoom[0]||e.zoneOfRoom[t.b]===e.zoneOfRoom[0])||t.push(`start zone has no door`),{ok:t.length===0,errors:t}}var vu=[`ammo`,`double`,`insta`,`nuke`,`cash`],yu=[`plasma`,`grenade`,`frag`,`rock`],bu={dmg:{id:`dmg`,name:`Munição Perfurante`,desc:`+25% de dano`,rarity:`common`,max:6},reload:{id:`reload`,name:`Dedos Leves`,desc:`+20% de velocidade de recarga`,rarity:`common`,max:4},ammo:{id:`ammo`,name:`Bolsos Fundos`,desc:`+30% de munição (carregador e reserva)`,rarity:`common`,max:4},blast:{id:`blast`,name:`Carne Volátil`,desc:`20% de chance de inimigos explodirem ao morrer`,rarity:`rare`,max:4},regen:{id:`regen`,name:`Metabolismo`,desc:`Regenera 4 de vida por segundo, sempre`,rarity:`common`,max:5},crit:{id:`crit`,name:`Ponto Fraco`,desc:`+10% de chance de crítico (dano x2)`,rarity:`rare`,max:5},speed:{id:`speed`,name:`Adrenalina`,desc:`+8% de velocidade de movimento`,rarity:`common`,max:4},vamp:{id:`vamp`,name:`Sanguessuga`,desc:`Cura 6 de vida por eliminação`,rarity:`rare`,max:4},greed:{id:`greed`,name:`Ganância`,desc:`+20% de pontos recebidos`,rarity:`common`,max:5},armor:{id:`armor`,name:`Couraça`,desc:`-12% de dano recebido`,rarity:`rare`,max:4},static:{id:`static`,name:`Descarga Estática`,desc:`12% de chance por acerto de eletrocutar 2 inimigos próximos`,rarity:`epic`,max:3},mule:{id:`mule`,name:`Mula de Carga`,desc:`Carregue uma terceira arma`,rarity:`epic`,max:1},laststand:{id:`laststand`,name:`Último Suspiro`,desc:`Levante-se sozinho uma vez ao ser incapacitado`,rarity:`legendary`,max:1},firerate:{id:`firerate`,name:`Gatilho Nervoso`,desc:`+10% de cadência de tiro`,rarity:`rare`,max:4}},xu=Object.keys(bu),Su={common:10,rare:6,epic:3,legendary:1.2},Cu={common:`#c9c4b8`,rare:`#4aa3ff`,epic:`#b05cff`,legendary:`#ffb02e`},wu={common:`Comum`,rare:`Rara`,epic:`Épica`,legendary:`Lendária`},Tu={warden:{id:`warden`,name:`Warden M9`,category:`pistol`,rarity:`common`,boxWeight:0,damage:34,pellets:1,rpm:420,auto:!1,spread:.014,adsSpread:.003,recoil:1.6,recoilH:.4,mag:8,reserve:64,reload:1.45,range:18,maxRange:60,headMult:3,pierce:0,moveMult:1,adsFov:.85,tierNames:[`Warden Mk I`,`Warden Mk II`,`Duas Viúvas`]},revenant:{id:`revenant`,name:`Revenant .50`,category:`pistol`,rarity:`rare`,boxWeight:9,damage:115,pellets:1,rpm:170,auto:!1,spread:.02,adsSpread:.004,recoil:5.5,recoilH:1.2,mag:7,reserve:49,reload:1.9,range:22,maxRange:70,headMult:3,pierce:1,moveMult:1,adsFov:.8,tierNames:[`Revenant Mk I`,`Revenant Mk II`,`Juízo Final`]},wasp:{id:`wasp`,name:`Wasp SMG`,category:`smg`,rarity:`common`,boxWeight:10,damage:30,pellets:1,rpm:860,auto:!0,spread:.034,adsSpread:.012,recoil:.85,recoilH:.55,mag:32,reserve:192,reload:1.9,range:14,maxRange:45,headMult:2.2,pierce:0,moveMult:1,adsFov:.85,wallCost:1e3,tierNames:[`Wasp Mk I`,`Wasp Mk II`,`Enxame Rubro`]},stinger:{id:`stinger`,name:`Stinger MP`,category:`smg`,rarity:`rare`,boxWeight:10,damage:38,pellets:1,rpm:720,auto:!0,spread:.03,adsSpread:.01,recoil:.95,recoilH:.45,mag:40,reserve:240,reload:2.1,range:16,maxRange:50,headMult:2.3,pierce:0,moveMult:1,adsFov:.85,wallCost:1250,tierNames:[`Stinger Mk I`,`Stinger Mk II`,`Ferrão do Abismo`]},deacon:{id:`deacon`,name:`Deacon DMR`,category:`ar`,rarity:`common`,boxWeight:6,damage:92,pellets:1,rpm:300,auto:!1,spread:.02,adsSpread:.002,recoil:2.6,recoilH:.5,mag:10,reserve:80,reload:2,range:35,maxRange:90,headMult:2.6,pierce:1,moveMult:.95,adsFov:.7,wallCost:600,tierNames:[`Deacon Mk I`,`Deacon Mk II`,`Arcebispo`]},ranger:{id:`ranger`,name:`AR-7 Ranger`,category:`ar`,rarity:`common`,boxWeight:11,damage:48,pellets:1,rpm:620,auto:!0,spread:.028,adsSpread:.006,recoil:1.15,recoilH:.5,mag:30,reserve:180,reload:2.25,range:30,maxRange:80,headMult:2.5,pierce:0,moveMult:.93,adsFov:.78,wallCost:1400,tierNames:[`Ranger Mk I`,`Ranger Mk II`,`Patrulheiro Fantasma`]},kestrel:{id:`kestrel`,name:`Kestrel BR`,category:`ar`,rarity:`rare`,boxWeight:9,damage:72,pellets:1,rpm:900,auto:!1,burst:3,spread:.022,adsSpread:.004,recoil:1.3,recoilH:.35,mag:30,reserve:150,reload:2.4,range:35,maxRange:90,headMult:2.6,pierce:1,moveMult:.93,adsFov:.75,wallCost:1800,tierNames:[`Kestrel Mk I`,`Kestrel Mk II`,`Falcão de Cinzas`]},breacher:{id:`breacher`,name:`Breacher 12`,category:`shotgun`,rarity:`common`,boxWeight:10,damage:34,pellets:8,rpm:75,auto:!1,spread:.085,adsSpread:.065,recoil:6,recoilH:1.5,mag:6,reserve:48,reload:.45,shellReload:.45,range:7,maxRange:25,headMult:1.6,pierce:0,moveMult:.95,adsFov:.9,wallCost:1500,tierNames:[`Breacher Mk I`,`Breacher Mk II`,`Rompe-Túmulos`]},hellhound:{id:`hellhound`,name:`Hellhound Auto`,category:`shotgun`,rarity:`epic`,boxWeight:7,damage:30,pellets:8,rpm:260,auto:!0,spread:.09,adsSpread:.07,recoil:3.5,recoilH:1.4,mag:12,reserve:72,reload:2.6,range:8,maxRange:25,headMult:1.6,pierce:0,moveMult:.94,adsFov:.9,tierNames:[`Hellhound Mk I`,`Hellhound Mk II`,`Cão do Inferno`]},longshot:{id:`longshot`,name:`Longshot .338`,category:`sniper`,rarity:`epic`,boxWeight:7,damage:390,pellets:1,rpm:52,auto:!1,spread:.06,adsSpread:0,recoil:7,recoilH:1,mag:5,reserve:30,reload:3,range:80,maxRange:150,headMult:4,pierce:4,moveMult:.85,adsFov:.32,scope:!0,tierNames:[`Longshot Mk I`,`Longshot Mk II`,`Olho do Ceifador`]},grinder:{id:`grinder`,name:`Grinder LMG`,category:`lmg`,rarity:`epic`,boxWeight:7,damage:56,pellets:1,rpm:700,auto:!0,spread:.04,adsSpread:.012,recoil:1.1,recoilH:.8,mag:100,reserve:400,reload:5,range:30,maxRange:80,headMult:2.2,pierce:2,moveMult:.82,adsFov:.8,tierNames:[`Grinder Mk I`,`Grinder Mk II`,`Moedor de Ossos`]},thumper:{id:`thumper`,name:`Thumper GL`,category:`special`,rarity:`epic`,boxWeight:5,damage:120,pellets:1,rpm:70,auto:!1,spread:.01,adsSpread:.004,recoil:5,recoilH:1,mag:6,reserve:30,reload:3,range:60,maxRange:60,headMult:1,pierce:0,moveMult:.9,adsFov:.85,projectile:{speed:30,gravity:9,radius:4.5,splash:650,kind:`grenade`},tierNames:[`Thumper Mk I`,`Thumper Mk II`,`Trovão Sepulcral`]},plasma:{id:`plasma`,name:`Plasma Caster`,category:`special`,rarity:`legendary`,boxWeight:3,damage:260,pellets:1,rpm:190,auto:!1,spread:.008,adsSpread:.002,recoil:2.4,recoilH:.6,mag:20,reserve:140,reload:2.4,range:80,maxRange:80,headMult:1.5,pierce:0,moveMult:.95,adsFov:.85,projectile:{speed:48,gravity:0,radius:3,splash:520,kind:`plasma`},tierNames:[`Plasma Mk I`,`Plasma Mk II`,`Núcleo Estelar`]},arc:{id:`arc`,name:`Arc Thrower`,category:`special`,rarity:`legendary`,boxWeight:2.5,damage:1100,pellets:1,rpm:95,auto:!1,spread:.01,adsSpread:.004,recoil:3,recoilH:.6,mag:6,reserve:42,reload:3.2,range:35,maxRange:40,headMult:1.2,pierce:0,moveMult:.92,adsFov:.85,chain:{targets:5,radius:7,falloff:.7},tierNames:[`Arc Mk I`,`Arc Mk II`,`Fúria de Tesla`]}},Eu=Object.keys(Tu),Du=[{damage:1,mag:1,reserve:1,rpm:1,pierce:0},{damage:2,mag:1.5,reserve:1.5,rpm:1.08,pierce:0},{damage:3.2,mag:1.75,reserve:1.75,rpm:1.15,pierce:1},{damage:5,mag:2,reserve:2,rpm:1.22,pierce:2}],Ou=[5e3,7500,1e4],ku=[0xffffff,4175871,0xc44dff,0xff5a1f];function Au(e,t){let n=Tu[e];return n?t>0?n.tierNames[t-1]:n.name:e}function ju(e,t,n=1){return Math.max(1,Math.round(e.mag*Du[t].mag*n))}function Mu(e,t,n=1){return Math.round(e.reserve*Du[t].reserve*n)}function Nu(e,t){return 60/(e.rpm*Du[t].rpm)}function Pu(e,t){return t>0?4500:Math.round((e.wallCost??1500)/2/50)*50}var Fu=.7,Iu=5.5,Lu=2.2,Ru=class{map;W;H;blocked;doorOpen;secretOpen;propsByCell;propAlive;version=0;constructor(e){this.map=e,this.W=e.w,this.H=e.h;let t=e.cells.length;this.blocked=new Uint8Array(t);for(let n=0;n<t;n++){let t=e.cells[n];this.blocked[n]=+(t===0||t===2||t===3)}this.doorOpen=new Uint8Array(e.doors.length),this.secretOpen=new Uint8Array(e.secrets.length),this.propsByCell=Array.from({length:t},()=>[]),this.propAlive=new Uint8Array(e.props.length).fill(1);for(let t of e.props)t.solid&&this.propsByCell[t.cell].push(t)}cellAt(e,t){let n=Math.floor(e/2),r=Math.floor(t/2);return n<0||r<0||n>=this.W||r>=this.H?-1:r*this.W+n}openDoor(e){if(!this.doorOpen[e]){this.doorOpen[e]=1;for(let t of this.map.doors[e].cells)this.blocked[t]=0;this.version++}}breakSecret(e){this.secretOpen[e]||(this.secretOpen[e]=1,this.blocked[this.map.secrets[e].cell]=0,this.version++)}destroyProp(e){if(!this.propAlive[e])return;this.propAlive[e]=0;let t=this.map.props[e],n=this.propsByCell[t.cell],r=n.indexOf(t);r>=0&&n.splice(r,1)}floorAt(e,t){let n=this.cellAt(e,t);if(n<0)return 0;let r=this.map,i=r.stairDir[n];if(i<0)return r.floorH[n];let a=e/2-Math.floor(e/2),o=t/2-Math.floor(t/2),s=i===0?a:i===1?o:i===2?1-a:1-o;return r.stairH0[n]+(r.stairH1[n]-r.stairH0[n])*s}groundAt(e,t,n,r,i=.6){let a=this.floorAt(e,t),o=this.cellAt(e,t);if(o<0)return a;let s=o%this.W,c=o/this.W|0;for(let o=-1;o<=1;o++)for(let l=-1;l<=1;l++){let u=s+l,d=c+o;if(!(u<0||d<0||u>=this.W||d>=this.H))for(let o of this.propsByCell[d*this.W+u]){let s=o.y+o.h;if(s>n+i)continue;let c=r*.7;e+c>o.x-o.hx&&e-c<o.x+o.hx&&t+c>o.z-o.hz&&t-c<o.z+o.hz&&(a=Math.max(a,s))}}return a}ceilAt(e,t){let n=this.cellAt(e,t);return n<0?0:this.map.ceilH[n]}collide(e,t,n,r=.55){let i=!1;for(let a=0;a<3;a++){let a=this.cellAt(e.x,e.z);if(a<0)return e.x=Math.max(.5,Math.min(e.x,this.W*2-.5)),e.z=Math.max(.5,Math.min(e.z,this.H*2-.5)),!0;let o=a%this.W,s=a/this.W|0,c=!1;for(let a=-1;a<=1;a++)for(let l=-1;l<=1;l++){let u=o+l,d=s+a;if(u<0||d<0||u>=this.W||d>=this.H)continue;let f=d*this.W+u,p=!1;l!==0||a!==0?(this.blocked[f]||(l!==0&&a!==0?Math.max(this.map.floorH[f],this.map.stairH1[f]):hu(this.map,f,-l,-a))>e.y+r)&&(p=!0):this.blocked[f]&&(p=!0),p&&this.pushOut(e,t,u*2,d*2,u*2+2,d*2+2)&&(c=i=!0);for(let a of this.propsByCell[f])a.y+a.h<=e.y+r||a.y>=e.y+n||this.pushOut(e,t,a.x-a.hx,a.z-a.hz,a.x+a.hx,a.z+a.hz)&&(c=i=!0)}if(!c)break}return i}pushOut(e,t,n,r,i,a){let o=Math.max(n,Math.min(e.x,i)),s=Math.max(r,Math.min(e.z,a)),c=e.x-o,l=e.z-s,u=c*c+l*l;if(u>=t*t)return!1;if(u>1e-8){let n=Math.sqrt(u),r=(t-n)/n;return e.x+=c*r,e.z+=l*r,!0}let d=e.x-n,f=i-e.x,p=e.z-r,m=a-e.z,h=Math.min(d,f,p,m);return h===d?e.x=n-t:h===f?e.x=i+t:e.z=h===p?r-t:a+t,c=l=0,!0}raycast(e,t,n,r,i,a,o,s){let c=s??{t:o,x:0,y:0,z:0,nx:0,ny:0,nz:0,kind:-1,id:-1};c.t=o,c.kind=-1,c.id=-1,c.nx=c.ny=c.nz=0;let l=this.W,u=this.map,d=Math.floor(e/2),f=Math.floor(n/2),p=r>0?1:-1,m=a>0?1:-1,h=r===0?1/0:Math.abs(2/r),g=a===0?1/0:Math.abs(2/a),_=r===0?1/0:(r>0?(d+1)*2-e:e-d*2)/Math.abs(r),v=a===0?1/0:(a>0?(f+1)*2-n:n-f*2)/Math.abs(a),y=0,b=-1;for(let s=0;s<400&&!(d<0||f<0||d>=l||f>=this.H);s++){let s=f*l+d,x=Math.min(_,v,o);if(this.blocked[s]){let o=u.cells[s];return c.kind=o===2?4:o===3?5:0,c.id=o===2?u.doorAt[s]:o===3?u.secrets.findIndex(e=>e.cell===s):-1,this.finish(c,e,t,n,r,i,a,y,b===0?-p:0,0,b===1?-m:0)}let S=u.stairDir[s]>=0?(u.stairH0[s]+u.stairH1[s])/2:u.floorH[s];if(t+i*y<S-.001&&y>0)return c.kind=0,this.finish(c,e,t,n,r,i,a,y,b===0?-p:0,0,b===1?-m:0);let C=x,w=-1,T=-1,E=0,D=0,O=0;if(i<0){let e=(S-t)/i;e>=y&&e<C&&(C=e,w=1,D=1)}let k=u.ceilH[s];if(k>0&&i>0){let e=(k-t)/i;e>=y&&e<C&&(C=e,w=2,D=-1,E=0,O=0)}for(let o of this.propsByCell[s]){let s=zu(e,t,n,r,i,a,o.x-o.hx,o.y,o.z-o.hz,o.x+o.hx,o.y+o.h,o.z+o.hz);s&&s[0]<C&&s[0]>=0&&(C=s[0],w=3,T=o.id,E=s[1],D=s[2],O=s[3])}if(w!==-1&&C<=o)return c.kind=w,c.id=T,this.finish(c,e,t,n,r,i,a,C,E,D,O);if(x>=o)break;_<v?(d+=p,y=_,_+=h,b=0):(f+=m,y=v,v+=g,b=1)}return c.t=o,c.x=e+r*o,c.y=t+i*o,c.z=n+a*o,c}finish(e,t,n,r,i,a,o,s,c,l,u){return e.t=s,e.x=t+i*s,e.y=n+a*s,e.z=r+o*s,e.nx=c,e.ny=l,e.nz=u,e}lineOfSight(e,t,n,r,i,a){let o=r-e,s=i-t,c=a-n,l=Math.hypot(o,s,c);return l<1e-4||this.raycast(e,t,n,o/l,s/l,c/l,l).kind===-1}};function zu(e,t,n,r,i,a,o,s,c,l,u,d){let f=-1/0,p=1/0,m=0,h=0,g=0,_=[[e,r,o,l,0],[t,i,s,u,1],[n,a,c,d,2]];for(let[e,t,n,r,i]of _){if(Math.abs(t)<1e-9){if(e<n||e>r)return null;continue}let a=(n-e)/t,o=(r-e)/t,s=-1;if(a>o){let e=a;a=o,o=e,s=1}if(a>f&&(f=a,m=h=g=0,i===0?m=s:i===1?h=s:g=s),o<p&&(p=o),f>p)return null}return p<0?null:[Math.max(0,f),m,h,g]}var Bu=2400,Vu=class{world;mesh;parts=[];aPos;aCol;aVel;constructor(e,t,n,r=Bu){this.world=n;let i=new wo,a=new xa(1,1);i.index=a.index,i.setAttribute(`position`,a.getAttribute(`position`)),i.setAttribute(`uv`,a.getAttribute(`uv`)),this.aPos=new ki(new Float32Array(r*4),4),this.aCol=new ki(new Float32Array(r*4),4),this.aVel=new ki(new Float32Array(r*4),4),this.aPos.setUsage(ft),this.aCol.setUsage(ft),this.aVel.setUsage(ft),i.setAttribute(`aPos`,this.aPos),i.setAttribute(`aCol`,this.aCol),i.setAttribute(`aVel`,this.aVel);let o=new Na({transparent:!0,depthWrite:!1,blending:t?2:1,uniforms:{map:{value:e},fogColor:{value:new W},fogDensity:{value:.04}},vertexShader:`
        attribute vec4 aPos; attribute vec4 aCol; attribute vec4 aVel;
        varying vec2 vUv; varying vec4 vCol; varying float vFog;
        uniform float fogDensity;
        void main() {
          vUv = uv; vCol = aCol;
          vec4 mv = viewMatrix * vec4(aPos.xyz, 1.0);
          vec2 p = position.xy * aPos.w;
          float c = cos(aVel.w), s = sin(aVel.w);
          // velocity stretch (sparks): align to screen-space velocity
          vec3 vv = (viewMatrix * vec4(aVel.xyz, 0.0)).xyz;
          float sp = length(vv.xy);
          if (sp > 0.01) {
            vec2 dir = vv.xy / sp;
            vec2 nrm = vec2(-dir.y, dir.x);
            p = dir * position.y * (aPos.w + sp * 0.03) + nrm * position.x * aPos.w * 0.35;
          } else {
            p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
          }
          mv.xy += p;
          vFog = 1.0 - exp(-fogDensity * fogDensity * mv.z * mv.z);
          gl_Position = projectionMatrix * mv;
        }`,fragmentShader:`
        uniform sampler2D map; uniform vec3 fogColor;
        varying vec2 vUv; varying vec4 vCol; varying float vFog;
        void main() {
          vec4 t = texture2D(map, vUv);
          vec4 c = t * vCol;
          ${t?`c.rgb *= c.a * (1.0 - vFog); gl_FragColor = vec4(c.rgb, 1.0);`:`c.rgb = mix(c.rgb, fogColor, vFog); gl_FragColor = c;`}
        }`});this.mesh=new Li(i,o,r),this.mesh.frustumCulled=!1,this.mesh.count=0,this.mesh.renderOrder=t?20:15}get material(){return this.mesh.material}spawn(e){this.parts.length>=this.aPos.count&&this.parts.shift(),this.parts.push({vx:0,vy:0,vz:0,life:0,max:1,size:.2,grow:0,r:1,g:1,b:1,a:1,grav:0,drag:0,rot:Math.random()*6.28,spin:0,stretch:0,collide:!1,...e})}update(e){let t=this.parts,n=0;for(let r=0;r<t.length;r++){let i=t[r];if(i.life+=e,i.life>=i.max)continue;i.vy-=i.grav*e;let a=Math.exp(-i.drag*e);if(i.vx*=a,i.vy*=a,i.vz*=a,i.x+=i.vx*e,i.y+=i.vy*e,i.z+=i.vz*e,i.collide){let e=this.world.floorAt(i.x,i.z);i.y<e+.02&&(i.y=e+.02,i.vy*=-.3,i.vx*=.5,i.vz*=.5)}i.size+=i.grow*e,i.rot+=i.spin*e,t[n++]=i}t.length=n;let r=this.aPos.array,i=this.aCol.array,a=this.aVel.array;for(let e=0;e<n;e++){let n=t[e],o=n.life/n.max,s=o<.1?o/.1:1-(o-.1)/.9;r[e*4]=n.x,r[e*4+1]=n.y,r[e*4+2]=n.z,r[e*4+3]=Math.max(.001,n.size),i[e*4]=n.r,i[e*4+1]=n.g,i[e*4+2]=n.b,i[e*4+3]=n.a*Math.max(0,s),a[e*4]=n.vx*n.stretch,a[e*4+1]=n.vy*n.stretch,a[e*4+2]=n.vz*n.stretch,a[e*4+3]=n.rot}this.mesh.count=n,this.aPos.needsUpdate=!0,this.aCol.needsUpdate=!0,this.aVel.needsUpdate=!0}},Hu=class{world;max;mesh;chunks=[];next=0;m4=new on;q=new It;e=new gn;v=new V;s=new V;constructor(e,t,n=300){this.world=t,this.max=n,this.mesh=new Li(new ya(.5,0),e,n),this.mesh.instanceMatrix.setUsage(ft),this.mesh.castShadow=!1,this.mesh.frustumCulled=!1;let r=new on().makeScale(0,0,0);for(let e=0;e<n;e++)this.mesh.setMatrixAt(e,r),this.mesh.setColorAt(e,new W(1,1,1))}spawn(e,t,n,r,i,a,o,s,c=6){let l=this.next;this.next=(this.next+1)%this.max;let u=this.chunks.findIndex(e=>e.idx===l);u>=0&&this.chunks.splice(u,1),this.chunks.push({idx:l,x:e,y:t,z:n,vx:r,vy:i,vz:a,rx:Math.random()*6,ry:Math.random()*6,rz:0,sx:o,life:0,max:c,rest:!1}),this.mesh.setColorAt(l,s),this.mesh.instanceColor&&(this.mesh.instanceColor.needsUpdate=!0)}update(e){let t=!1;for(let n=this.chunks.length-1;n>=0;n--){let r=this.chunks[n];if(r.life+=e,r.life>r.max){this.mesh.setMatrixAt(r.idx,this.m4.makeScale(0,0,0)),this.chunks.splice(n,1),t=!0;continue}if(!r.rest){r.vy-=20*e,r.x+=r.vx*e,r.y+=r.vy*e,r.z+=r.vz*e;let t=this.world.floorAt(r.x,r.z)+r.sx*.35;r.y<t&&(r.y=t,r.vy*=-.35,r.vx*=.6,r.vz*=.6,Math.abs(r.vy)<.5&&(r.vy=0,Math.hypot(r.vx,r.vz)<.2&&(r.rest=!0)));let n={x:r.x,y:r.y,z:r.z};this.world.collide(n,.05,.1,.1)&&(r.vx*=-.4,r.vz*=-.4,r.x=n.x,r.z=n.z),r.rx+=r.vx*e*3,r.rz+=r.vz*e*3}let i=r.life>r.max-1?r.life-(r.max-1):0;this.q.setFromEuler(this.e.set(r.rx,r.ry,r.rz)),this.s.setScalar(r.sx*(1-i)),this.mesh.setMatrixAt(r.idx,this.m4.compose(this.v.set(r.x,r.y,r.z),this.q,this.s)),t=!0}t&&(this.mesh.instanceMatrix.needsUpdate=!0)}},Uu=class{max;mesh;next=0;uvOff=null;m4=new on;q=new It;constructor(e,t,n){this.max=t;let r=new xa(1,1);if(n){this.uvOff=new ki(new Float32Array(t*2),2),r.setAttribute(`aUvOff`,this.uvOff);let n=e;n.onBeforeCompile=e=>{e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
attribute vec2 aUvOff;`).replace(`#include <uv_vertex>`,`#include <uv_vertex>
#ifdef USE_MAP
vMapUv = uv * 0.5 + aUvOff;
#endif`)}}this.mesh=new Li(r,e,t),this.mesh.frustumCulled=!1,this.mesh.renderOrder=5;let i=new on().makeScale(0,0,0);for(let e=0;e<t;e++)this.mesh.setMatrixAt(e,i)}add(e,t,n,r=0){let i=this.next;this.next=(this.next+1)%this.max,this.q.setFromUnitVectors(new V(0,0,1),t);let a=new It().setFromAxisAngle(new V(0,0,1),Math.random()*Math.PI*2);this.q.multiply(a),this.m4.compose(e.clone().addScaledVector(t,.012),this.q,new V(n,n,n)),this.mesh.setMatrixAt(i,this.m4),this.mesh.instanceMatrix.needsUpdate=!0,this.uvOff&&(this.uvOff.setXY(i,r%2*.5,Math.floor(r/2)%2*.5),this.uvOff.needsUpdate=!0)}},Wu=class{group=new U;add;alpha;debris;gore;blood;holes;scorch;lines;linePos;lineCol;lineItems=[];rings=[];ringGeo=new Sa(.85,1,48);world;constructor(e,t){this.world=t,this.add=new Vu(e.sprites.glow,!0,t),this.alpha=new Vu(e.sprites.smoke,!1,t,1200);let n=new Fa({map:e.sets.concrete.map,roughness:.9});this.debris=new Hu(n,t,300),this.gore=new Hu(new Fa({color:0xffffff,roughness:.35}),t,200),this.blood=new Uu(e.blood.clone(),300,!0),this.holes=new Uu(e.bulletHole,220,!1);let r=e.bulletHole.clone();r.opacity=.85,this.scorch=new Uu(r,40,!1);let i=4e3;this.linePos=new Float32Array(i*3),this.lineCol=new Float32Array(i*3);let a=new Ir;a.setAttribute(`position`,new xr(this.linePos,3).setUsage(ft)),a.setAttribute(`color`,new xr(this.lineCol,3).setUsage(ft)),this.lines=new na(a,new Wi({vertexColors:!0,blending:2,transparent:!0,depthWrite:!1,toneMapped:!1})),this.lines.frustumCulled=!1,this.group.add(this.add.mesh,this.alpha.mesh,this.debris.mesh,this.gore.mesh,this.blood.mesh,this.holes.mesh,this.scorch.mesh,this.lines)}setFog(e,t){for(let n of[this.add,this.alpha])n.material.uniforms.fogColor.value.copy(e),n.material.uniforms.fogDensity.value=t}update(e){this.add.update(e),this.alpha.update(e),this.debris.update(e),this.gore.update(e);let t=0,n=this.linePos,r=this.lineCol;for(let i=this.lineItems.length-1;i>=0;i--){let a=this.lineItems[i];if(a.life+=e,a.life>=a.max){this.lineItems.splice(i,1);continue}let o=1-a.life/a.max;for(let e=0;e+5<a.pts.length+0&&t<n.length/3-2&&!(e+5>=a.pts.length);e+=3)n.set([a.pts[e],a.pts[e+1],a.pts[e+2],a.pts[e+3],a.pts[e+4],a.pts[e+5]],t*3),r.set([a.r*o,a.g*o,a.b*o,a.r*o,a.g*o,a.b*o],t*3),t+=2}this.lines.geometry.setDrawRange(0,t),this.lines.geometry.attributes.position.needsUpdate=!0,this.lines.geometry.attributes.color.needsUpdate=!0;for(let t=this.rings.length-1;t>=0;t--){let n=this.rings[t];n.life+=e;let r=n.life/n.max;r>=1?(n.mesh.removeFromParent(),this.rings.splice(t,1)):(n.mesh.scale.setScalar(.3+r*n.r),n.mesh.material.opacity=(1-r)*.8)}}tracer(e,t,n,r,i,a,o=[1,.8,.5],s=.06){let c=r-e,l=i-t,u=a-n,d=Math.hypot(c,l,u);if(d<.5)return;let f=Math.max(0,1-6/d);this.lineItems.push({pts:[e+c*f*.4,t+l*f*.4,n+u*f*.4,r,i,a],life:0,max:s,r:o[0]*1.5,g:o[1]*1.5,b:o[2]*1.5})}arc(e,t=[.5,.75,1.6],n=.22){for(let r=0;r<2;r++){let i=[];for(let n=0;n+5<e.length+0&&!(n+5>=e.length);n+=3){let r=e[n],a=e[n+1],o=e[n+2],s=e[n+3],c=e[n+4],l=e[n+5],u=r,d=a,f=o;for(let e=1;e<=8;e++){let t=e/8,n=e===8?0:.35,p=r+(s-r)*t+(Math.random()-.5)*n,m=a+(c-a)*t+(Math.random()-.5)*n,h=o+(l-o)*t+(Math.random()-.5)*n;i.push(u,d,f,p,m,h),u=p,d=m,f=h}this.sparks(s,c,l,6,t)}for(let e=0;e<i.length;e+=6)this.lineItems.push({pts:i.slice(e,e+6),life:r*.05,max:n,r:t[0]*2,g:t[1]*2,b:t[2]*2})}}sparks(e,t,n,r,i=[1,.7,.3],a=6){for(let o=0;o<r;o++)this.add.spawn({x:e,y:t,z:n,vx:(Math.random()-.5)*a,vy:Math.random()*a*.8,vz:(Math.random()-.5)*a,max:.25+Math.random()*.35,size:.03,r:i[0]*3,g:i[1]*3,b:i[2]*3,grav:14,drag:2,stretch:1,collide:!0})}impact(e,t,n){for(let n=0;n<4;n++)this.alpha.spawn({x:e.x+t.x*.05,y:e.y+t.y*.05,z:e.z+t.z*.05,vx:t.x*1.2+(Math.random()-.5)*.8,vy:t.y*1.2+Math.random()*.5,vz:t.z*1.2+(Math.random()-.5)*.8,max:.6+Math.random()*.5,size:.12,grow:.7,r:.55,g:.55,b:.55,a:.45,drag:3,spin:(Math.random()-.5)*2});(n===3||n===4||Math.random()<.5)&&this.sparks(e.x,e.y,e.z,3+Math.floor(Math.random()*3),[1,.75,.4],5),this.debris.spawn(e.x+t.x*.05,e.y+t.y*.05,e.z+t.z*.05,t.x*2+(Math.random()-.5)*2,1.5+Math.random()*2,t.z*2+(Math.random()-.5)*2,.04+Math.random()*.04,new W(.6,.6,.62),3),this.holes.add(e,t,.09+Math.random()*.04)}bloodHit(e,t,n,r,i,a,o){let s=Math.min(14,3+Math.floor(o));for(let o=0;o<s;o++)this.alpha.spawn({x:e,y:t,z:n,vx:r*2+(Math.random()-.5)*2.5,vy:i*2+Math.random()*2,vz:a*2+(Math.random()-.5)*2.5,max:.4+Math.random()*.5,size:.08+Math.random()*.1,grow:.5,r:.35,g:.02,b:.02,a:.9,grav:6,drag:2});for(let i=0;i<s/2;i++)this.add.spawn({x:e,y:t,z:n,vx:r*4+(Math.random()-.5)*4,vy:Math.random()*3,vz:a*4+(Math.random()-.5)*4,max:.5,size:.025,r:.3,g:0,b:0,grav:18,stretch:1,collide:!0});Math.random()<.6&&this.splat(e+r*.8,n+a*.8,.5+Math.random()*.6);let c=this.world.raycast(e,t,n,r,i*.3,a,2.5);c.kind>=0&&c.kind!==1&&c.kind!==2&&this.blood.add(new V(c.x,c.y,c.z),new V(c.nx,c.ny,c.nz),.6+Math.random()*.8,Math.floor(Math.random()*4))}splat(e,t,n){let r=this.world.floorAt(e,t);this.blood.add(new V(e,r,t),new V(0,1,0),n,Math.floor(Math.random()*4))}gibs(e,t,n,r,i,a=0,o=0){let s=new W;for(let c=0;c<r;c++)s.setRGB(.25+Math.random()*.2,.02,.02+Math.random()*.03),this.gore.spawn(e,t,n,a*i+(Math.random()-.5)*i,Math.random()*i,o*i+(Math.random()-.5)*i,.06+Math.random()*.1,s,8);this.bloodHit(e,t,n,a,.3,o,10);for(let t=0;t<3;t++)this.splat(e+(Math.random()-.5)*2,n+(Math.random()-.5)*2,.8+Math.random()*.8)}explosion(e,t,n,r,i){let a=i===`plasma`?[.3,.9,1.5]:i===`boss`||i===`rock`?[.8,.55,.35]:[1.6,.75,.25];for(let i=0;i<28;i++){let i=Math.random()*Math.PI*2,o=Math.random()*Math.PI-.3,s=(2+Math.random()*5)*Math.min(1.5,r/3);this.add.spawn({x:e,y:t,z:n,vx:Math.cos(i)*Math.cos(o)*s,vy:Math.sin(o)*s,vz:Math.sin(i)*Math.cos(o)*s,max:.35+Math.random()*.4,size:.5+Math.random()*.6,grow:2,r:a[0],g:a[1],b:a[2],drag:3.5})}for(let r=0;r<16;r++)this.alpha.spawn({x:e+(Math.random()-.5),y:t+Math.random()*.5,z:n+(Math.random()-.5),vx:(Math.random()-.5)*3,vy:.8+Math.random()*1.5,vz:(Math.random()-.5)*3,max:1.6+Math.random()*1.6,size:.8,grow:1.6,r:.12,g:.11,b:.1,a:.7,drag:1.2,spin:Math.random()-.5});this.sparks(e,t,n,24,a,12);let o=new W(.35,.35,.36);for(let r=0;r<10;r++)this.debris.spawn(e,t,n,(Math.random()-.5)*10,3+Math.random()*6,(Math.random()-.5)*10,.06+Math.random()*.1,o,5);this.scorch.add(new V(e,this.world.floorAt(e,n),n),new V(0,1,0),r*.9);let s=new G(this.ringGeo,new mi({color:new W(a[0],a[1],a[2]).multiplyScalar(.5),transparent:!0,blending:2,depthWrite:!1,side:2}));s.rotation.x=-Math.PI/2,s.position.set(e,this.world.floorAt(e,n)+.08,n),this.group.add(s),this.rings.push({mesh:s,life:0,max:.45,r})}shockwave(e,t,n,r=[.7,.55,.4]){let i=new G(this.ringGeo,new mi({color:new W(r[0],r[1],r[2]),transparent:!0,blending:2,depthWrite:!1,side:2}));i.rotation.x=-Math.PI/2,i.position.set(e,this.world.floorAt(e,t)+.06,t),this.group.add(i),this.rings.push({mesh:i,life:0,max:.5,r:n});for(let r=0;r<20;r++){let i=r/20*Math.PI*2;this.alpha.spawn({x:e+Math.cos(i)*.5,y:this.world.floorAt(e,t)+.2,z:t+Math.sin(i)*.5,vx:Math.cos(i)*n*1.5,vy:.5,vz:Math.sin(i)*n*1.5,max:.9,size:.6,grow:1.5,r:.3,g:.28,b:.25,a:.5,drag:3})}}muzzle(e,t,n,r=[1.6,1,.45],i=.35){this.add.spawn({x:e,y:t,z:n,max:.05,size:i,r:r[0],g:r[1],b:r[2]}),this.alpha.spawn({x:e,y:t,z:n,vy:.5,max:.5,size:.1,grow:.6,r:.6,g:.6,b:.6,a:.25,drag:2})}energy(e,t,n,r,i=.18,a=.25){this.add.spawn({x:e,y:t,z:n,vx:(Math.random()-.5)*.4,vy:(Math.random()-.5)*.4,vz:(Math.random()-.5)*.4,max:a,size:i,grow:-i/a*.8,r:r[0],g:r[1],b:r[2]})}},Y=function(e){return e[e.Common=0]=`Common`,e[e.Brute=1]=`Brute`,e[e.Leaper=2]=`Leaper`,e[e.Crawler=3]=`Crawler`,e[e.Hunter=4]=`Hunter`,e[e.Boss=5]=`Boss`,e}({}),Gu={0:{type:0,name:`Infectado`,radius:.38,height:1.8,headY:1.62,headR:.2,hpMult:1,walkSpeed:1.25,runSpeed:4.6,damage:45,reach:1.35,windup:.42,attackCooldown:1,pointsMult:1,introRound:1,weight:100,knockbackResist:0},1:{type:1,name:`Brutamontes`,radius:.75,height:2.6,headY:2.35,headR:.28,hpMult:9,walkSpeed:1.9,runSpeed:3,damage:85,reach:2.1,windup:.8,attackCooldown:1.8,pointsMult:6,introRound:10,weight:2.5,knockbackResist:.9},2:{type:2,name:`Saltador`,radius:.36,height:1.7,headY:1.5,headR:.19,hpMult:.7,walkSpeed:3.2,runSpeed:6.4,damage:30,reach:1.3,windup:.25,attackCooldown:.8,pointsMult:1.4,introRound:7,weight:12,knockbackResist:0},3:{type:3,name:`Rastejante`,radius:.4,height:.75,headY:.55,headR:.2,hpMult:.55,walkSpeed:3,runSpeed:5.4,damage:28,reach:1.2,windup:.22,attackCooldown:.75,pointsMult:1.2,introRound:4,weight:14,knockbackResist:0},4:{type:4,name:`Caçador`,radius:.36,height:1.85,headY:1.66,headR:.19,hpMult:1.15,walkSpeed:4,runSpeed:6.8,damage:40,reach:1.4,windup:.3,attackCooldown:.9,pointsMult:1.5,introRound:6,weight:12,knockbackResist:.3},5:{type:5,name:`O Colosso`,radius:1.15,height:3.4,headY:3.05,headR:.42,hpMult:1,walkSpeed:2.2,runSpeed:3.2,damage:70,reach:3,windup:1.1,attackCooldown:2.2,pointsMult:20,introRound:15,weight:0,knockbackResist:1}};function Ku(e){let t=Math.min(e,70);return t<10?150+100*(t-1):950*1.1**(t-9)}function qu(e,t){let n=4+2*e+.1*e*e,r=[1,1,1.5,2,2.5][Math.max(1,Math.min(4,t))],i=e<=3?.8:1;return Math.max(6,Math.round(n*r*i))}function Ju(e){return e===15||e>15&&(e-15)%10==0}function Yu(e){return e<=2?0:Math.min(.95,(e-2)*.13)}function Xu(e){return Math.max(.25,2-e*.09)}var Zu=new V;function Qu(e,t,n,r,i,a){let o=2*Math.PI*i/4,s=Math.max(a-2*i,0),c=Math.PI/4;Zu.copy(t),Zu[r]=0,Zu.normalize();let l=.5*o/(o+s),u=1-Zu.angleTo(e)/c;return Math.sign(Zu[n])===1?u*l:s/(o+s)+l+l*(1-u)}var $u=class e extends K{constructor(e=1,t=1,n=1,r=2,i=.1){let a=r*2+1;if(i=Math.min(e/2,t/2,n/2,i),super(1,1,1,a,a,a),this.type=`RoundedBoxGeometry`,this.parameters={width:e,height:t,depth:n,segments:r,radius:i},a===1)return;let o=this.toNonIndexed();this.index=null,this.attributes.position=o.attributes.position,this.attributes.normal=o.attributes.normal,this.attributes.uv=o.attributes.uv;let s=new V,c=new V,l=new V(e,t,n).divideScalar(2).subScalar(i),u=this.attributes.position.array,d=this.attributes.normal.array,f=this.attributes.uv.array,p=u.length/6,m=new V,h=.5/a;for(let r=0,a=0;r<u.length;r+=3,a+=2)switch(s.fromArray(u,r),c.copy(s),c.x-=Math.sign(c.x)*h,c.y-=Math.sign(c.y)*h,c.z-=Math.sign(c.z)*h,c.normalize(),u[r+0]=l.x*Math.sign(s.x)+c.x*i,u[r+1]=l.y*Math.sign(s.y)+c.y*i,u[r+2]=l.z*Math.sign(s.z)+c.z*i,d[r+0]=c.x,d[r+1]=c.y,d[r+2]=c.z,Math.floor(r/p)){case 0:m.set(1,0,0),f[a+0]=Qu(m,c,`z`,`y`,i,n),f[a+1]=1-Qu(m,c,`y`,`z`,i,t);break;case 1:m.set(-1,0,0),f[a+0]=1-Qu(m,c,`z`,`y`,i,n),f[a+1]=1-Qu(m,c,`y`,`z`,i,t);break;case 2:m.set(0,1,0),f[a+0]=1-Qu(m,c,`x`,`z`,i,e),f[a+1]=Qu(m,c,`z`,`x`,i,n);break;case 3:m.set(0,-1,0),f[a+0]=1-Qu(m,c,`x`,`z`,i,e),f[a+1]=1-Qu(m,c,`z`,`x`,i,n);break;case 4:m.set(0,0,1),f[a+0]=1-Qu(m,c,`x`,`y`,i,e),f[a+1]=1-Qu(m,c,`y`,`x`,i,t);break;case 5:m.set(0,0,-1),f[a+0]=Qu(m,c,`x`,`y`,i,e),f[a+1]=1-Qu(m,c,`y`,`x`,i,t)}}static fromJSON(t){return new e(t.width,t.height,t.depth,t.segments,t.radius)}},ed=new Map;function td(e,t,n,r=.03){let i=[e,t,n,r].map(e=>e.toFixed(3)).join(`,`),a=ed.get(i);return a||(a=new $u(e,t,n,2,Math.min(r,e/2.1,t/2.1,n/2.1)),ed.set(i,a)),a}function nd(e,t,n,r,i,a){let o=new G(e,t);return o.position.set(n,r,i),o.castShadow=!0,a.add(o),o}function rd(e,t,n,r,i){let a=new U;return a.name=e,a.position.set(n,r,i),t.add(a),a}var id={thigh:.45,shin:.45,torso:.56,neck:.08,head:.26,upperArm:.3,foreArm:.3,shoulderW:.42,hipW:.2,torsoW:.4,torsoD:.22,limbW:.15,armW:.11,headW:.24};function ad(e,t,n={}){let r=new U,i=rd(`hips`,r,0,e.thigh+e.shin,0);nd(td(e.torsoW*.95,.18,e.torsoD*1.05),t.pants,0,0,0,i);let a=rd(`spine`,i,0,.06,0);nd(td(e.torsoW*.88,e.torso*.45,e.torsoD*.95),t.shirt,0,e.torso*.25,0,a),nd(td(e.torsoW,e.torso*.58,e.torsoD*1.08),t.shirt,0,e.torso*.68,0,a),n.torn&&(nd(td(e.torsoW*.35,e.torso*.3,.02,.005),t.skin,e.torsoW*.18,e.torso*.55,e.torsoD*.55,a),nd(td(e.torsoW*.4,.06,.03,.01),t.shirt,-e.torsoW*.2,e.torso*.08,e.torsoD*.52,a).rotation.z=.4);let o=rd(`neck`,a,0,e.torso+e.neck*.3,.01);nd(td(e.armW*.9,e.neck*1.6,e.armW*.9),t.skin,0,e.neck*.5,0,o),nd(td(e.headW,e.head*.82,e.headW*1.02,.04),t.skin,0,e.neck+e.head*.45,.01,o),t.hair&&nd(td(e.headW*1.04,e.head*.2,e.headW*1.06,.03),t.hair,0,e.neck+e.head*.82,0,o);let s=rd(`jaw`,o,0,e.neck+e.head*.12,.03);nd(td(e.headW*.85,e.head*.22,e.headW*.8,.02),t.skin,0,-.02,.02,s);let c=[];for(let n of[-1,1]){let r=nd(new K(e.headW*.18,e.head*.08,.02),t.eyes,n*e.headW*.22,e.neck+e.head*.52,e.headW*.52,o);r.castShadow=!1,c.push(r)}let l={head:[],armL:[],armR:[],legL:[],legR:[]};l.head.push(o);let u=r=>{let i=rd(r>0?`shoulderL`:`shoulderR`,a,r*(e.shoulderW/2+e.armW*.15),e.torso*.88,0);nd(td(e.armW*1.25,e.upperArm*.55,e.armW*1.25),t.shirt,0,-e.upperArm*.25,0,i),nd(td(e.armW,e.upperArm,e.armW),n.torn?t.skin:t.shirt,0,-e.upperArm*.5,0,i);let o=rd(r>0?`elbowL`:`elbowR`,i,0,-e.upperArm,0);return nd(td(e.armW*.9,e.foreArm,e.armW*.9),t.skin,0,-e.foreArm*.5,0,o),nd(td(e.armW*.95,e.foreArm*.32,e.armW*.55,.02),t.skin,0,-e.foreArm-.05,.01,o),(r>0?l.armL:l.armR).push(o),i};u(1),u(-1);let d=n=>{let r=rd(n>0?`thighL`:`thighR`,i,n*e.hipW/2*1.05,-.02,0);nd(td(e.limbW,e.thigh,e.limbW*1.05),t.pants,0,-e.thigh*.5,0,r);let a=rd(n>0?`kneeL`:`kneeR`,r,0,-e.thigh,0);nd(td(e.limbW*.9,e.shin,e.limbW*.95),t.pants,0,-e.shin*.5,0,a),nd(td(+e.limbW,.09,e.limbW*1.7,.03),t.shoes,0,-e.shin+.02,e.limbW*.3,a),(n>0?l.legL:l.legR).push(a)};d(1),d(-1);let f={};return r.traverse(e=>{e instanceof U&&e.name&&(f[e.name]=e)}),n.hunch,{root:r,joints:f,dims:e,scale:1,eyes:c,limbs:l}}function od(e){for(let t of Object.values(e.joints))t.rotation.set(0,0,0);e.joints.hips.position.y=e.dims.thigh+e.dims.shin,e.joints.hips.position.z=0}var X={pelvis:0,chest:1,head:2,shL:3,elL:4,hL:5,shR:6,elR:7,hR:8,hipL:9,knL:10,ftL:11,hipR:12,knR:13,ftR:14},sd=[[X.pelvis,X.chest],[X.chest,X.head],[X.chest,X.shL],[X.chest,X.shR],[X.shL,X.shR],[X.shL,X.pelvis],[X.shR,X.pelvis],[X.shL,X.elL],[X.elL,X.hL],[X.shR,X.elR],[X.elR,X.hR],[X.pelvis,X.hipL],[X.pelvis,X.hipR],[X.hipL,X.hipR],[X.hipL,X.chest],[X.hipR,X.chest],[X.hipL,X.shL],[X.hipR,X.shR],[X.hipL,X.knL],[X.knL,X.ftL],[X.hipR,X.knR],[X.knR,X.ftR],[X.head,X.pelvis]],cd=new V,ld=new V,ud=new V,dd=new on,fd=class{pos;prev;rest=[];cons=[];segs=[];group;age=0;settled=!1;world;sleepT=0;constructor(e,t,n,r,i){this.world=t,this.group=new U,n.add(this.group),e.root.updateMatrixWorld(!0);let a=e.joints,o=(e,t=0,n=0,r=0)=>e.localToWorld(new V(t,n,r)),s=e.dims,c=[];c[X.pelvis]=o(a.spine),c[X.chest]=o(a.neck),c[X.head]=o(a.neck,0,s.neck+s.head*.8,0),c[X.shL]=o(a.shoulderL),c[X.elL]=o(a.elbowL),c[X.hL]=o(a.elbowL,0,-s.foreArm,0),c[X.shR]=o(a.shoulderR),c[X.elR]=o(a.elbowR),c[X.hR]=o(a.elbowR,0,-s.foreArm,0),c[X.hipL]=o(a.thighL),c[X.knL]=o(a.kneeL),c[X.ftL]=o(a.kneeL,0,-s.shin,0),c[X.hipR]=o(a.thighR),c[X.knR]=o(a.kneeR),c[X.ftR]=o(a.kneeR,0,-s.shin,0);let l=c.length+5;this.pos=new Float32Array(l*3),this.prev=new Float32Array(l*3);let u=c.length;c.forEach((e,t)=>{this.pos.set([e.x,e.y,e.z],t*3)}),this.cons=sd.map(e=>[e[0],e[1]]);let d=[{obj:a.hips,a:X.pelvis,b:X.chest,up:!0,refL:X.hipL,refR:X.hipR},{obj:a.spine,a:X.pelvis,b:X.chest,up:!0,refL:X.shL,refR:X.shR},{obj:a.neck,a:X.chest,b:X.head,up:!0,refL:X.shL,refR:X.shR},{obj:a.shoulderL,a:X.shL,b:X.elL,up:!1,refL:X.shL,refR:X.shR},{obj:a.elbowL,a:X.elL,b:X.hL,up:!1,refL:X.shL,refR:X.shR},{obj:a.shoulderR,a:X.shR,b:X.elR,up:!1,refL:X.shL,refR:X.shR},{obj:a.elbowR,a:X.elR,b:X.hR,up:!1,refL:X.shL,refR:X.shR},{obj:a.thighL,a:X.hipL,b:X.knL,up:!1,refL:X.hipL,refR:X.hipR},{obj:a.kneeL,a:X.knL,b:X.ftL,up:!1,refL:X.hipL,refR:X.hipR},{obj:a.thighR,a:X.hipR,b:X.knR,up:!1,refL:X.hipL,refR:X.hipR},{obj:a.kneeR,a:X.knR,b:X.ftR,up:!1,refL:X.hipL,refR:X.hipR}],f=(e,t,n)=>{let r=u++;this.pos.set([this.pos[e*3],this.pos[e*3+1],this.pos[e*3+2]],r*3),this.cons=this.cons.filter(([n,r])=>!(n===e&&r===t||n===t&&r===e)),this.cons.push([r,t]);for(let t of n)d[t].a===e&&(d[t].a=r)};i.head&&(f(X.chest,X.head,[2]),this.cons=this.cons.filter(([e,t])=>e!==X.head||t!==X.pelvis)),i.armL&&f(X.shL,X.elL,[3]),i.armR&&f(X.shR,X.elR,[5]),i.legL&&f(X.hipL,X.knL,[7]),i.legR&&f(X.hipR,X.knR,[9]),this.pos=this.pos.slice(0,u*3),this.prev=new Float32Array(this.pos);for(let[e,t]of this.cons)this.rest.push(Math.hypot(this.pos[e*3]-this.pos[t*3],this.pos[e*3+1]-this.pos[t*3+1],this.pos[e*3+2]-this.pos[t*3+2]));let p=1/60;for(let e=0;e<u;e++){let t=e===X.head||e===X.chest?1.2:e>=X.hipL?.5:.9,n=.4;this.prev[e*3]-=(r.x*t+(Math.random()-.5)*n)*p,this.prev[e*3+1]-=(r.y*t+Math.random()*n)*p,this.prev[e*3+2]-=(r.z*t+(Math.random()-.5)*n)*p}for(let e of d)this.group.attach(e.obj),this.segs.push(e);e.root.removeFromParent()}update(e){if(this.age+=e,this.settled)return;let t=Math.min(e,1/30),n=this.pos.length/3,r=-20*t*t,i=0;for(let e=0;e<n;e++){let t=e*3,n=this.pos[t],a=this.pos[t+1],o=this.pos[t+2],s=(n-this.prev[t])*.985,c=(a-this.prev[t+1])*.985,l=(o-this.prev[t+2])*.985;this.prev[t]=n,this.prev[t+1]=a,this.prev[t+2]=o,this.pos[t]=n+s,this.pos[t+1]=a+c+r,this.pos[t+2]=o+l,i+=Math.abs(s)+Math.abs(c)+Math.abs(l)}for(let e=0;e<6;e++){for(let e=0;e<this.cons.length;e++){let[t,n]=this.cons[e],r=t*3,i=n*3,a=this.pos[i]-this.pos[r],o=this.pos[i+1]-this.pos[r+1],s=this.pos[i+2]-this.pos[r+2],c=Math.hypot(a,o,s)||1e-6,l=(c-this.rest[e])/c*.5;this.pos[r]+=a*l,this.pos[r+1]+=o*l,this.pos[r+2]+=s*l,this.pos[i]-=a*l,this.pos[i+1]-=o*l,this.pos[i+2]-=s*l}for(let t=0;t<n;t++){let n=t*3,r={x:this.pos[n],y:this.pos[n+1],z:this.pos[n+2]},i=this.world.floorAt(r.x,r.z)+.07;r.y<i&&(r.y=i,this.prev[n]+=(r.x-this.prev[n])*.35,this.prev[n+2]+=(r.z-this.prev[n+2])*.35),e===5&&this.world.collide(r,.1,.2,.2),this.pos[n]=r.x,this.pos[n+1]=r.y,this.pos[n+2]=r.z}}i<.004*n&&this.age>.6?(this.sleepT+=e,this.sleepT>.6&&(this.settled=!0)):this.sleepT=0,this.apply()}pt(e,t){return t.set(this.pos[e*3],this.pos[e*3+1],this.pos[e*3+2])}apply(){for(let e of this.segs){let t=this.pt(e.a,cd),n=this.pt(e.b,ld),r=ud.subVectors(n,t).normalize();e.up||r.negate();let i=this.pt(e.refL,new V),a=this.pt(e.refR,new V),o=i.sub(a);o.addScaledVector(r,-o.dot(r)),o.lengthSq()<1e-6&&o.set(1,0,0).addScaledVector(r,-r.x),o.normalize();let s=new V().crossVectors(o,r);dd.makeBasis(o,r,s),e.obj.quaternion.setFromRotationMatrix(dd),e.obj.position.copy(this.pt(e.a,cd)),e.obj.scale.setScalar(e.obj.scale.x)}}dispose(){this.group.removeFromParent()}},pd={[Y.Common]:id,[Y.Brute]:{thigh:.6,shin:.6,torso:.95,neck:.1,head:.3,upperArm:.55,foreArm:.58,shoulderW:.95,hipW:.45,torsoW:.92,torsoD:.58,limbW:.3,armW:.27,headW:.3},[Y.Leaper]:{thigh:.46,shin:.5,torso:.5,neck:.12,head:.24,upperArm:.38,foreArm:.42,shoulderW:.36,hipW:.18,torsoW:.3,torsoD:.18,limbW:.1,armW:.08,headW:.2},[Y.Crawler]:{thigh:.38,shin:.38,torso:.58,neck:.1,head:.25,upperArm:.42,foreArm:.45,shoulderW:.42,hipW:.22,torsoW:.38,torsoD:.24,limbW:.12,armW:.1,headW:.23},[Y.Hunter]:{thigh:.47,shin:.48,torso:.58,neck:.08,head:.25,upperArm:.32,foreArm:.33,shoulderW:.4,hipW:.2,torsoW:.36,torsoD:.2,limbW:.13,armW:.1,headW:.22},[Y.Boss]:{thigh:.8,shin:.8,torso:1.25,neck:.12,head:.42,upperArm:.75,foreArm:.82,shoulderW:1.45,hipW:.62,torsoW:1.25,torsoD:.78,limbW:.44,armW:.42,headW:.42}},md=[2831426,4868658,5582896,3815994,7037264,2042406,9079428],hd=[2303534,4012590,1710618,3095885],gd=[0x9aa392,9214598,0xa8a088,8292992],_d=class{M;world;fx;map;group=new U;views=new Map;ragdolls=[];matCache=new Map;eyeMats;shadowGeo;shadowMat;onGrowl=null;constructor(e,t,n,r){this.M=e,this.world=t,this.fx=n,this.map=r,this.eyeMats={[Y.Common]:new mi({color:new W(2.5,2.4,2),toneMapped:!1}),[Y.Brute]:new mi({color:new W(2.6,2.6,2.6),toneMapped:!1}),[Y.Leaper]:new mi({color:new W(.8,3,.6),toneMapped:!1}),[Y.Crawler]:new mi({color:new W(3,1.4,.2),toneMapped:!1}),[Y.Hunter]:new mi({color:new W(3.5,.25,.15),toneMapped:!1}),[Y.Boss]:new mi({color:new W(3.5,1.6,.3),toneMapped:!1})},this.shadowGeo=new xa(1,1).rotateX(-Math.PI/2),this.shadowMat=new mi({map:e.sprites.glow,color:0,transparent:!0,opacity:.55,depthWrite:!1,blending:1}),this.shadowMat.onBeforeCompile=e=>{e.fragmentShader=e.fragmentShader.replace(`#include <map_fragment>`,`vec4 sampledDiffuseColor = texture2D( map, vMapUv ); diffuseColor = vec4(0.0, 0.0, 0.0, sampledDiffuseColor.r * opacity);`)}}tinted(e,t,n){let r=n+t,i=this.matCache.get(r);return i||(i=e.clone(),i.color=new W(t),this.matCache.set(r,i)),i}build(e,t){let n=this.M,r=pd[e],i=gd[t%gd.length],a={skin:this.tinted(n.skin,i,`skin`),shirt:this.tinted(n.fabric,md[t%md.length],`shirt`),pants:this.tinted(n.fabric,hd[(t>>2)%hd.length],`pants`),shoes:n.rubber,eyes:this.eyeMats[e],hair:t%3==0?void 0:this.tinted(n.fabric,1709586,`hair`)},o=[],s;switch(e){case Y.Brute:{a.skin=this.tinted(n.skin,6120794,`skin`),a.shirt=this.tinted(n.skin,4869960,`skin`),a.pants=this.tinted(n.fabric,2500130,`pants`),s=ad(r,a,{torn:!0});let e=s.joints,t=n.darkMetal,i=(e,n,r,i,a,o,s,c=0)=>{let l=new G(td(n,r,i,.03),t);l.position.set(a,o,s),l.rotation.x=c,l.castShadow=!0,e.add(l)};for(let t=0;t<3;t++)i(e.spine,r.torsoW*.9,.18,.06,0,r.torso*(.35+t*.22),r.torsoD*.56,-.05);i(e.spine,r.torsoW*1.05,.12,r.torsoD*1.2,0,+r.torso,0),i(e.shoulderL,r.armW*1.7,.18,r.armW*1.7,0,.02,0),i(e.shoulderR,r.armW*1.7,.18,r.armW*1.7,0,.02,0),i(e.elbowL,r.armW*1.25,r.foreArm*.6,r.armW*1.25,0,-r.foreArm*.45,0),i(e.elbowR,r.armW*1.25,r.foreArm*.6,r.armW*1.25,0,-r.foreArm*.45,0),i(e.neck,r.headW*1.1,r.head*.45,.05,0,r.neck+r.head*.3,r.headW*.53);let o=new G(td(.06,r.torso*1.1,r.torsoD*1.15,.02),n.rust);o.position.set(r.torsoW*.2,r.torso*.55,0),o.rotation.z=.5,e.spine.add(o);break}case Y.Leaper:{a.shirt=a.skin,s=ad(r,a,{torn:!0});let e=s.joints;for(let t of[e.elbowL,e.elbowR])for(let e=-1;e<=1;e++){let i=new G(new _a(.018,.2,5),n.bark);i.position.set(e*.03,-r.foreArm-.18,.02),i.rotation.x=Math.PI,t.add(i)}for(let t=0;t<5;t++){let i=new G(td(.05,.06,.08,.02),n.bark);i.position.set(0,r.torso*(.2+t*.17),-r.torsoD*.55),e.spine.add(i)}break}case Y.Crawler:{a.shirt=this.tinted(n.skin,7236188,`skin`),s=ad(r,a,{torn:!0});let e=s.joints;for(let t=0;t<6;t++){let i=new G(new _a(.04,.22,5),n.bark);i.position.set(0,r.torso*(.15+t*.15),-r.torsoD*.6),i.rotation.x=-Math.PI/2-.4,e.spine.add(i)}break}case Y.Hunter:{a.shirt=this.tinted(n.fabric,1776927,`cloak`),a.pants=this.tinted(n.fabric,1381914,`pants`),a.hair=void 0,s=ad(r,a);let e=s.joints,t=new G(td(r.headW*1.35,r.head*1.1,r.headW*1.35,.06),a.shirt);t.position.set(0,r.neck+r.head*.55,-.03),e.neck.add(t);let i=new G(td(r.torsoW*1.1,r.torso*1.2,.04,.01),a.shirt);i.position.set(0,r.torso*.3,-r.torsoD*.6),i.rotation.x=.12,e.spine.add(i);for(let t of[e.elbowL,e.elbowR]){let e=new G(td(.02,.6,.07,.005),n.gunMetal);e.position.set(0,-r.foreArm-.25,.04),t.add(e)}break}case Y.Boss:{a.skin=this.tinted(n.skin,5065284,`skin`),a.shirt=a.skin,a.pants=this.tinted(n.skin,3815475,`skin`),a.hair=void 0,s=ad(r,a,{torn:!0});let e=s.joints,t=n.darkMetal,i=(e,t,n,r,i,a,o=0,s=0)=>{let c=new G(t,n);return c.position.set(r,i,a),c.rotation.set(o,0,s),c.castShadow=!0,e.add(c),c};for(let n=0;n<4;n++)i(e.spine,td(r.torsoW*1.05,.2,r.torsoD*1.15,.04),t,0,r.torso*(.2+n*.24),0);i(e.shoulderL,td(r.armW*2,.3,r.armW*2,.05),t,0,.05,0),i(e.shoulderR,td(r.armW*2,.3,r.armW*2,.05),t,0,.05,0);for(let t of[-1,1]){i(e.neck,new _a(.08,.55,6),n.bark,t*r.headW*.45,r.neck+r.head*.95,0,-.3,t*.6);for(let r=0;r<3;r++)i(t>0?e.shoulderL:e.shoulderR,new _a(.07,.4,5),n.bark,(r-1)*.15,.3,0,0,0)}for(let t=0;t<7;t++)i(e.spine,new _a(.08,.5,5),n.bark,0,r.torso*(.15+t*.13),-r.torsoD*.62,-Math.PI/2-.5,0);let c=new mi({color:new W(3.5,1.4,.25),toneMapped:!1}),l=i(e.spine,new Ca(.32,16,12),c,0,2.05-(r.thigh+r.shin)-.06,r.torsoD*.52),u=i(e.spine,new Ca(.32,16,12),c,0,2.35-(r.thigh+r.shin)-.06,-r.torsoD*.55);o.push(l,u);break}default:if(s=ad(r,a,{torn:t%2==0}),t%5==1){let e=new G(td(r.torsoW*1.08,r.torso*.9,r.torsoD*1.15,.02),this.tinted(n.fabric,0xb8b6ad,`coat`));e.position.set(0,r.torso*.35,0),s.joints.spine.add(e)}}return s.root.traverse(e=>{e.frustumCulled=!0}),{rig:s,cores:o}}sync(e,t,n){for(let e of this.views.values())e.seen=!1;for(let r of e){let[e,i,a,o,s,c,l,u,d,f]=r,p=this.views.get(e);p||=this.create(e,i,a,s,u,f<0?-1-f:f),p.seen=!0,p.hpFrac=l/1e3,u!==p.state&&(p.state=u,p.stateT=0),p.flags=d,p.root.position.set(a,o,s),p.root.rotation.y=c;let m=Math.hypot(a-n.x,s-n.z),h=Math.hypot(a-p.lastX,s-p.lastZ)/Math.max(t,1e-4);p.speed+=(Math.min(h,12)-p.speed)*Math.min(1,t*8),p.lastX=a,p.lastZ=s,p.stateT+=t,p.root.visible=u!==5||p.stateT<.3,m<60&&this.animate(p,t),p.shadow.position.set(a,this.world.floorAt(a,s)+.02,s),p.shadow.visible=p.root.visible,p.growl-=t,p.growl<=0&&(p.growl=2.5+Math.random()*5,m<25&&this.onGrowl?.({id:e,type:i,x:a,y:o+1.5,z:s}))}for(let[e,t]of this.views)t.seen||(this.disposeView(t),this.views.delete(e));for(let e=this.ragdolls.length-1;e>=0;e--){let n=this.ragdolls[e];n.update(t),n.age>9&&(n.group.position.y-=t*.25),(n.age>12||this.ragdolls.length>14&&e===0)&&(n.dispose(),this.ragdolls.splice(e,1))}}create(e,t,n,r,i,a){let{rig:o,cores:s}=this.build(t,a),c=new U;c.add(o.root),this.group.add(c);let l=Gu[t],u=new G(this.shadowGeo,this.shadowMat);u.scale.setScalar(l.radius*4.2),this.group.add(u);let d=`none`,f=0,p=0;if(i===0){let e=3;for(let t of this.map.spawners){let i=Math.hypot(t.x-n,t.z-r);i<e&&(e=i,d=t.kind,f=t.nx,p=t.nz)}}let m={id:e,type:t,rig:o,root:c,shadow:u,phase:Math.random()*6,speed:0,lastX:n,lastZ:r,state:i,stateT:0,flags:0,variant:a,flinch:0,flinchHead:0,flinchSide:0,seen:!0,spawnKind:d,spawnNx:f,spawnNz:p,lostArm:0,cores:s,hpFrac:1,growl:Math.random()*3};return this.views.set(e,m),m}disposeView(e){e.root.removeFromParent(),e.shadow.removeFromParent()}animate(e,t){let n=e.rig,r=n.joints,i=n.dims;od(n);let a=i.thigh+i.shin,o=!!(e.flags&1),s=!!(e.flags&2),c=e.speed,l=e.type===Y.Boss?.9:e.type===Y.Brute?1.1:1.6;e.phase+=c/l*t*Math.PI*(e.type===Y.Boss?.8:1);let u=e.phase,d=Math.min(1,c/2.5),f=e.stateT,p=Math.sin(performance.now()*.013+e.id)>.97?.3:0,m=()=>{let t=(o?.85:.5)*d;r.thighL.rotation.x=-Math.sin(u)*t,r.thighR.rotation.x=Math.sin(u)*t,r.kneeL.rotation.x=Math.max(0,Math.sin(u-1.2))*t*1.6+.05,r.kneeR.rotation.x=Math.max(0,-Math.sin(u-1.2))*t*1.6+.05,r.hips.position.y=a-Math.abs(Math.cos(u))*.05*d-(o?.05:0),r.hips.rotation.y=Math.sin(u)*.12*d,r.hips.rotation.z=Math.sin(u)*.05*d+(e.variant%3==1?.08:0),r.spine.rotation.y=-Math.sin(u)*.15*d,r.neck.rotation.z=Math.sin(u*.5+e.id)*.15+p,r.neck.rotation.x=.1+Math.sin(u)*.05,r.jaw.rotation.x=.15+Math.max(0,Math.sin(performance.now()*.004+e.id))*.3,o||e.type===Y.Hunter||e.type===Y.Leaper?(r.spine.rotation.x=.35*d+.1,r.shoulderL.rotation.x=Math.sin(u)*.9*d-.3,r.shoulderR.rotation.x=-Math.sin(u)*.9*d-.3,r.elbowL.rotation.x=-1.1,r.elbowR.rotation.x=-1.1,e.type===Y.Hunter&&(r.shoulderL.rotation.x+=.6,r.shoulderR.rotation.x+=.6,r.spine.rotation.x+=.15)):(r.spine.rotation.x=.18,r.shoulderL.rotation.x=-1.35+Math.sin(u+.5)*.18,r.shoulderR.rotation.x=-1.25+Math.sin(u+2.2)*.18,r.shoulderL.rotation.z=.12,r.shoulderR.rotation.z=-.12,r.elbowL.rotation.x=-.25,r.elbowR.rotation.x=-.35)};if(e.type===Y.Crawler||s){let t=e.type===Y.Crawler?.62:.28;r.hips.position.y=t,r.spine.rotation.x=1.45,r.neck.rotation.x=-1.2+Math.sin(u)*.1,r.jaw.rotation.x=.3+Math.sin(performance.now()*.01)*.1,r.shoulderL.rotation.x=-1.45+Math.sin(u)*.7*d,r.shoulderR.rotation.x=-1.45-Math.sin(u)*.7*d,r.elbowL.rotation.x=.5+Math.max(0,Math.sin(u))*.6,r.elbowR.rotation.x=.5+Math.max(0,-Math.sin(u))*.6,e.type===Y.Crawler?(r.thighL.rotation.x=-1-Math.sin(u)*.5*d,r.thighR.rotation.x=-1+Math.sin(u)*.5*d,r.kneeL.rotation.x=1.9,r.kneeR.rotation.x=1.9):r.thighL.visible=r.thighR.visible=!1,e.state===2&&(r.shoulderL.rotation.x=-2.2+Math.sin(f*20)*.4,r.neck.rotation.x=-1.4,r.jaw.rotation.x=.6),e.state===5&&(r.hips.position.y=t-f*2)}else r.thighL.visible=r.thighR.visible=!0,m();let h=Gu[e.type];switch(e.state){case 0:{let t=e.type===Y.Boss?3:1.5,n=Math.min(1,f/t);e.type===Y.Boss?(r.hips.position.y=a*(.2+.8*n),r.spine.rotation.x=-.4*(1-n),r.shoulderL.rotation.z=1.2,r.shoulderR.rotation.z=-1.2,r.neck.rotation.x=-.5,r.jaw.rotation.x=.7):e.spawnKind===`hole`?(e.root.position.y-=(1-n)*(a+i.torso),r.shoulderL.rotation.x=-2.6+n,r.shoulderR.rotation.x=-2.4+n):e.spawnKind===`vent`?(r.hips.position.y=a*(.3+.7*n),r.spine.rotation.x=1.2*(1-n),r.shoulderL.rotation.x=-1.6,r.shoulderR.rotation.x=-1.6):(r.spine.rotation.x=.8*(1-n),r.thighL.rotation.x=-1.2*(1-n),r.kneeL.rotation.x=1.4*(1-n),r.shoulderL.rotation.x=-2,r.shoulderR.rotation.x=-1.8,e.root.position.y+=Math.sin(n*Math.PI)*.5);break}case 2:{let t=h.windup;if(e.type===Y.Brute){let e=Math.min(1,f/t),n=f>t?Math.min(1,(f-t)/.25):0;r.shoulderL.rotation.x=r.shoulderR.rotation.x=-2.8*e+n*2.6,r.elbowL.rotation.x=r.elbowR.rotation.x=-.5,r.spine.rotation.x=-.2*e+n*.7,r.hips.position.y=a-n*.25}else if(e.type===Y.Hunter){let e=Math.min(1,f/(t+.2));r.shoulderR.rotation.x=-2.4+e*2.4,r.shoulderL.rotation.x=-.6-e*1.5,r.spine.rotation.y=.6-e*1.2}else{let n=Math.min(1,f/t),i=f>t?Math.min(1,(f-t)/.2):0,a=e.id%2?r.shoulderL:r.shoulderR;a.rotation.x=-1.4-n*1.4+i*2.4,(a===r.shoulderL?r.shoulderR:r.shoulderL).rotation.x=-1.2-n*.6+i*.6,r.spine.rotation.x=.1+i*.45,r.jaw.rotation.x=.2+n*.5,r.neck.rotation.x=-.2+i*.4}break}case 4:r.spine.rotation.x-=.35*Math.max(0,1-f*3),r.neck.rotation.x-=.4*Math.max(0,1-f*3);break;case 3:f<.35?(r.hips.position.y=a*.65,r.thighL.rotation.x=r.thighR.rotation.x=-1.1,r.kneeL.rotation.x=r.kneeR.rotation.x=1.9,r.spine.rotation.x=.7,r.shoulderL.rotation.x=r.shoulderR.rotation.x=.6):(r.shoulderL.rotation.x=r.shoulderR.rotation.x=-2.5,r.thighL.rotation.x=.4,r.thighR.rotation.x=-.3,r.kneeL.rotation.x=r.kneeR.rotation.x=.9,r.spine.rotation.x=.3,r.jaw.rotation.x=.7);break;case 6:f<(e.type===Y.Boss?.9:.7)?(r.spine.rotation.x=-.35,r.neck.rotation.x=-.6,r.jaw.rotation.x=.8,r.shoulderL.rotation.z=1,r.shoulderR.rotation.z=-1):(e.phase+=t*10,r.spine.rotation.x=.65,r.shoulderL.rotation.x=r.shoulderR.rotation.x=.7,r.neck.rotation.x=-.5);break;case 9:{let e=1.1,t=Math.min(1,f/e),n=f>e?Math.min(1,(f-e)/.2):0;r.shoulderL.rotation.x=r.shoulderR.rotation.x=-3*t+n*3,r.spine.rotation.x=-.3*t+n*.8,r.hips.position.y=a-n*.4,r.jaw.rotation.x=.3+t*.5;break}case 8:{let e=Math.min(1,f/.9),t=f>.9?Math.min(1,(f-.9)/.2):0;r.shoulderR.rotation.x=-2.8*e+t*2.2,r.spine.rotation.y=-.6*e+t*1;break}case 7:r.spine.rotation.x=-.35,r.neck.rotation.x=-.7,r.jaw.rotation.x=.9,r.shoulderL.rotation.z=1.3,r.shoulderR.rotation.z=-1.3,r.shoulderL.rotation.x=r.shoulderR.rotation.x=-.3;break;case 11:r.spine.rotation.x=-.1}if(e.flinch*=Math.exp(-t*9),e.flinchHead*=Math.exp(-t*8),r.spine.rotation.x-=e.flinch,r.spine.rotation.z+=e.flinch*e.flinchSide*.5,r.neck.rotation.x-=e.flinchHead,e.lostArm===1&&r.elbowL.scale.setScalar(.001),e.lostArm===2&&r.elbowR.scale.setScalar(.001),e.cores.length){let t=!!(e.flags&32),n=!!(e.flags&16),r=1+Math.sin(performance.now()*(t?.02:.006))*.25,i=t?[4,.4,.2]:n?[4,1,.25]:[3.2,1.5,.3];for(let t of e.cores)t.material.color.setRGB(i[0]*r,i[1]*r,i[2]*r),t.scale.setScalar(r)}}getView(e){return this.views.get(e)}headPos(e){let t=this.views.get(e);return t?t.rig.joints.neck.localToWorld(new V(0,t.rig.dims.neck+t.rig.dims.head*.5,0)):null}onHit(e,t,n,r,i,a,o,s){let c=this.views.get(e),l=r-o,u=a-s,d=Math.hypot(l,u)||1;if(this.fx.bloodHit(r,i,a,l/d,.1,u/d,Math.min(10,n/30)),!c)return;let f=n>60;if(t===1?c.flinchHead=Math.min(.8,c.flinchHead+(f?.6:.3)):c.flinch=Math.min(.6,c.flinch+(f?.35:.15)),c.flinchSide=Math.random()<.5?-1:1,c.lostArm===0&&c.type===Y.Common&&n>140&&t===0&&Math.random()<.25){c.lostArm=Math.random()<.5?1:2;let e=(c.lostArm===1?c.rig.joints.elbowL:c.rig.joints.elbowR).localToWorld(new V(0,-.15,0));this.fx.gibs(e.x,e.y,e.z,4,3,l/d,u/d)}}onKill(e,t,n,r,i,a,o){let s=this.views.get(e);if(!s)return;this.views.delete(e),s.shadow.removeFromParent();let c=Math.hypot(n,r,i)||1,l=a?9:o,u=new V(n/c*l,(a?6:1.5)+r/c*l*.3,i/c*l),d=this.headPos(e)??s.root.position.clone().add(new V(0,1.6,0)),f={},p=!1;if(t===1&&(Math.random()<.65||l>6?p=!0:f.head=!0),a&&(f.armL=Math.random()<.5,f.armR=Math.random()<.5,f.legL=Math.random()<.4,f.legR=Math.random()<.4,Math.random()<.3&&(f.head=!0)),s.lostArm===1&&s.rig.joints.elbowL.scale.setScalar(.001),s.lostArm===2&&s.rig.joints.elbowR.scale.setScalar(.001),p&&(s.rig.joints.neck.scale.setScalar(.001),this.fx.gibs(d.x,d.y,d.z,10,4,n/c,i/c)),a&&this.fx.gibs(s.root.position.x,s.root.position.y+1,s.root.position.z,14,6),s.type===Y.Boss)for(let e=0;e<4;e++)this.fx.gibs(s.root.position.x,s.root.position.y+1+e*.6,s.root.position.z,14,7);if(s.state===5&&!s.root.visible){s.root.removeFromParent();return}let m=new fd(s.rig,this.world,this.group,u,f);s.root.removeFromParent(),this.ragdolls.push(m),setTimeout(()=>this.fx.splat(m.pos[0],m.pos[2],1.2+Math.random()*.8),700)}count(){return this.views.size}positions(){return[...this.views.values()].map(e=>e.root.position)}},vd=class{fixtures;fixtureMesh;lights=[];flashes=[];time=0;dynamic=[];fixtureBrightness;constructor(e,t,n,r){this.fixtures=n,this.fixtureMesh=r;for(let n=0;n<t;n++){let t=new So(0xffffff,0,12,2);t.layers.enableAll(),e.add(t),this.lights.push(t)}this.fixtureBrightness=new Float32Array(n.length).fill(1)}flash(e,t,n,r,i,a,o){this.flashes.push({x:e,y:t,z:n,color:new W(r),intensity:i,range:a,life:0,max:o}),this.flashes.length>12&&this.flashes.shift()}update(e,t){this.time+=e;let n=t.position,r=new V(0,0,-1).applyQuaternion(t.quaternion),i=[];for(let t=this.flashes.length-1;t>=0;t--){let n=this.flashes[t];if(n.life+=e,n.life>=n.max){this.flashes.splice(t,1);continue}let r=1-n.life/n.max;i.push({score:-1e3+t,x:n.x,y:n.y,z:n.z,color:n.color,intensity:n.intensity*r*r,range:n.range})}for(let e of this.dynamic){let t=Math.hypot(e.x-n.x,e.y-n.y,e.z-n.z);t<30&&i.push({score:t*.5-500,...e})}let a=!1,o=new W;for(let e of this.fixtures){let t=e.intensity;if(e.flicker>0&&t>0&&(t=Math.sin(this.time*23+e.index*7.1)+Math.sin(this.time*37.3+e.index)*.6+Math.sin(this.time*3.1+e.index*2.3)*1.4>1.1*e.flicker+.3?.05:1),Math.abs(t-this.fixtureBrightness[e.index])>.01&&(this.fixtureBrightness[e.index]=t,o.copy(e.color).multiplyScalar(t>.1?4*t:.03),this.fixtureMesh.setColorAt(e.index,o),a=!0),t<.1)continue;let s=e.x-n.x,c=e.y-n.y,l=e.z-n.z,u=Math.hypot(s,c,l);if(u>32)continue;let d=u*((s*r.x+c*r.y+l*r.z)/(u||1)<-.3&&u>8?1.8:1),f=e.kind===`lamp`?16:e.kind===`emergency`?11:12,p=(e.kind===`emergency`?14:e.kind===`lamp`?30:22)*t;i.push({score:d,x:e.x,y:e.y,z:e.z,color:e.color,intensity:p,range:f})}a&&this.fixtureMesh.instanceColor&&(this.fixtureMesh.instanceColor.needsUpdate=!0),i.sort((e,t)=>e.score-t.score);for(let e=0;e<this.lights.length;e++){let t=this.lights[e],r=i[e];if(!r){t.intensity=0;continue}t.position.set(r.x,r.y,r.z),t.color.copy(r.color);let a=Math.hypot(r.x-n.x,r.y-n.y,r.z-n.z),o=r.score<-100?1:1-Math.max(0,(a-22)/10);t.intensity=r.intensity*o,t.distance=r.range}}};function yd(e,t=!1){let n=e[0].index!==null,r=new Set(Object.keys(e[0].attributes)),i=new Set(Object.keys(e[0].morphAttributes)),a={},o={},s=e[0].morphTargetsRelative,c=new Ir;c.morphTargetsRelative=s;let l=0;for(let u=0;u<e.length;++u){let d=e[u],f=0,p=0;if(n!==(d.index!==null))return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them.`),null;for(let e in d.attributes){if(!r.has(e))return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. All geometries must have compatible attributes; make sure "`+e+`" attribute exists among all geometries, or in none of them.`),null;a[e]===void 0&&(a[e]=[]),a[e].push(d.attributes[e]),f++}if(f!==r.size)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. Make sure all geometries have the same number of attributes.`),null;if(s!==d.morphTargetsRelative)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. .morphTargetsRelative must be consistent throughout all geometries.`),null;for(let t in d.morphAttributes){if(!i.has(t))return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`.  .morphAttributes must be consistent throughout all geometries.`),null;if(d.morphAttributes[t].length!==e[0].morphAttributes[t].length)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. All geometries must have the same number of morph targets for the "`+t+`" morph attribute.`),null;o[t]===void 0&&(o[t]=[]),o[t].push(d.morphAttributes[t]),p++}if(p!==i.size)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. Make sure all geometries have the same number of morph attributes.`),null;if(t){let e;if(n)e=d.index.count;else if(d.attributes.position!==void 0)e=d.attributes.position.count;else return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. The geometry must have either an index or a position attribute`),null;c.addGroup(l,e,u),l+=e}}if(n){let t=0,n=[];for(let r=0;r<e.length;++r){let i=e[r].index;for(let e=0;e<i.count;++e)n.push(i.getX(e)+t);t+=e[r].attributes.position.count}c.setIndex(n)}for(let e in a){let t=bd(a[e]);if(!t)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the `+e+` attribute.`),null;c.setAttribute(e,t)}for(let e in o){let t=o[e][0].length;if(t!==0){c.morphAttributes=c.morphAttributes||{},c.morphAttributes[e]=[];for(let n=0;n<t;++n){let t=[];for(let r=0;r<o[e].length;++r)t.push(o[e][r][n]);let r=bd(t);if(!r)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the `+e+` morphAttribute.`),null;c.morphAttributes[e].push(r)}}}return c}function bd(e){let t,n,r,i=-1,a=0;for(let o=0;o<e.length;++o){let s=e[o];if(t===void 0&&(t=s.array.constructor),t!==s.array.constructor)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes.`),null;if(n===void 0&&(n=s.itemSize),n!==s.itemSize)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes.`),null;if(r===void 0&&(r=s.normalized),r!==s.normalized)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes.`),null;if(i===-1&&(i=s.gpuType),i!==s.gpuType)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes.`),null;a+=s.count*n}let o=new t(a),s=new xr(o,n,r),c=0;for(let t=0;t<e.length;++t){let r=e[t];if(r.isInterleavedBufferAttribute){let e=c/n;for(let t=0,i=r.count;t<i;t++)for(let i=0;i<n;i++){let n=r.getComponent(t,i);s.setComponent(t+e,i,n)}}else o.set(r.array,c);c+=r.count*n}return i!==void 0&&(s.gpuType=i),s}var xd=[[1,0],[0,1],[-1,0],[0,-1]],Sd=7.5,Cd=class{pos=[];nor=[];uv=[];col=[];idx=[];vert(e,t,n,r,i,a,o,s,c){return this.pos.push(e,t,n),this.nor.push(r,i,a),this.uv.push(o,s),this.col.push(c,c,c),this.pos.length/3-1}tri(e,t,n){this.idx.push(e,t,n)}geometry(){let e=new Ir;return e.setAttribute(`position`,new wr(this.pos,3)),e.setAttribute(`normal`,new wr(this.nor,3)),e.setAttribute(`uv`,new wr(this.uv,2)),e.setAttribute(`color`,new wr(this.col,3)),e.setIndex(this.idx),e.computeBoundingSphere(),e}};function wd(e,t){switch(e){case`lab`:return{wall:`wall_lab`,floor:`floor_lab`,ceil:`ceil`,scale:2};case`garage`:return{wall:`wall_brick`,floor:`floor_concrete`,ceil:`ceil_metal`,scale:3};case`yard`:return{wall:`wall_concrete`,floor:`floor_dirt`,ceil:`ceil`,scale:3.6};case`tunnel`:return{wall:`wall_metal`,floor:`floor_asphalt`,ceil:`ceil_metal`,scale:3};case`depot`:return{wall:`wall_depot`,floor:`floor_concrete`,ceil:`ceil_metal`,scale:3.6};default:return{wall:`wall_concrete`,floor:t===`garage`?`floor_concrete`:`floor_terrazzo`,ceil:`ceil`,scale:3.6}}}function Td(e,t,n){let r=e.w,i=new Map,a=e=>{let t=i.get(e);return t||i.set(e,t=new Cd),t},o=t=>e.room[t]>=0?e.rooms[e.room[t]]:e.rooms[0],s=(t,n)=>t<0||n<0||t>=r||n>=e.h||e.cells[n*r+t]===0,c=t=>e.ceilH[t]>0?e.ceilH[t]:Sd,l=t=>e.stairDir[t]>=0,u=(e,t,n,r,i,a,o,s,c=!0)=>{let l=i,u=-r,d=t-+l,f=n-+u,p=t+l*1,m=n+u*1,h=(d*l+f*u)/s,g=(p*l+m*u)/s,_=o-a>1.6&&c,v=_?[a,a+.55,o-.7,o]:[a,o],y=_?[.42,.95,1,.62]:[c?.6:1,1],b=null;for(let t=0;t<v.length;t++){let n=e.vert(d,v[t],f,r,0,i,h,v[t]/s,y[t]),a=e.vert(p,v[t],m,r,0,i,g,v[t]/s,y[t]);b&&(e.tri(b[0],b[1],a),e.tri(b[0],a,n)),b=[n,a]}},d=(t,n,i)=>{if(s(t,n))return!0;let a=n*r+t;return e.floorH[a]>i+.3},f=(e,t,n,r,i,a,o)=>{let s=(e,r)=>{if(e===1&&r===1)return 1;let i=e-1,a=r-1;return i===0||a===0?d(t+i,n+a,o)?.62:1:[1,.74,.55,.45][+!!d(t+i,n,o)+ +!!d(t,n+a,o)+ +!!d(t+i,n+a,o)]},c=[];for(let o=0;o<=2;o++)for(let l=0;l<=2;l++){let u=(t+l/2)*2,d=(n+o/2)*2;c.push(e.vert(u,r,d,0,i?1:-1,0,u/a,d/a,s(l,o)*(i?1:.9)))}for(let t=0;t<2;t++)for(let n=0;n<2;n++){let r=c[t*3+n],a=c[t*3+n+1],o=c[(t+1)*3+n+1],s=c[(t+1)*3+n];i?(e.tri(r,o,a),e.tri(r,s,o)):(e.tri(r,a,o),e.tri(r,o,s))}},p=[];for(let t=0;t<e.h;t++)for(let n=0;n<r;n++){let i=t*r+n;if(e.cells[i]===0)continue;let d=o(i),m=wd(d.theme,d.type),h=e.floorH[i];if(!l(i))f(a(m.floor),n,t,h,!0,m.floor===`floor_dirt`?4:2,h);else{let[r,a]=xd[e.stairDir[i]];for(let o=0;o<4;o++){let s=e.stairH0[i]+(e.stairH1[i]-e.stairH0[i])*(o+1)/4,c=(o*.5+(o+1)*.5)/2,l=(n+.5)*2+r*(c-1),u=(t+.5)*2+a*(c-1),d=new K(r===0?2:.5,s,a===0?2:.5);d.translate(l,s/2,u),p.push(d)}}e.ceilH[i]>0&&f(a(m.ceil),n,t,e.ceilH[i],!1,2,99);for(let d=0;d<4;d++){let[f,p]=xd[d],g=n+f,_=t+p,v=(n+.5)*2+f*2/2,y=(t+.5)*2+p*2/2;if(s(g,_)){u(a(m.wall),v,y,-f,-p,l(i)?0:h,c(i),m.scale);continue}let b=_*r+g,x=c(i),S=c(b);if(S<x-.01&&u(a(m.wall),v,y,-f,-p,S,x,m.scale,!1),!l(i)&&!l(b)&&e.floorH[b]>h+.01){let t=o(b);u(a(wd(t.theme,t.type).wall),v,y,-f,-p,h,e.floorH[b],3.6,!1)}}}let m=new U;m.name=`map`;for(let[e,n]of i){let r=new G(n.geometry(),t.world.get(e));r.receiveShadow=!0,r.matrixAutoUpdate=!1,m.add(r)}if(p.length){let e=new G(yd(p.map(e=>e.toNonIndexed())),t.concreteProp);e.receiveShadow=!0,e.castShadow=!0,m.add(e)}{let n=[];for(let t=0;t<e.h;t++)for(let i=0;i<r;i++){let a=t*r+i;if(!(e.cells[a]===0||e.floorH[a]<1||l(a)))for(let o=0;o<4;o++){let[s,c]=xd[o],u=(t+c)*r+i+s;if(e.cells[u]===0||l(u)||e.floorH[u]>=e.floorH[a]-.5)continue;let d=(i+.5)*2+s*.92,f=(t+.5)*2+c*.92,p=new K(s?.06:2,.06,c?.06:2);p.translate(d,e.floorH[a]+1.05,f);let m=new K(s?.04:2,.04,c?.04:2);m.translate(d,e.floorH[a]+.55,f),n.push(p,m);for(let t of[-.95,0]){let r=new K(.07,1.05,.07);r.translate(d+(c?t:0)*1,e.floorH[a]+.525,f+(s?t:0)),n.push(r)}}}n.length&&m.add(new G(yd(n.map(e=>e.toNonIndexed())),t.hazard))}{let n=[];for(let t of e.rooms){if(t.type===`yard`||t.type===`secret`||t.type===`start`||t.type!==`corridor`&&t.type!==`tunnel`&&t.type!==`depot`&&t.type!==`hall`&&t.type!==`garage`)continue;let e=t.w>=t.h,r=(e?t.w:t.h)*2,i=t.id%2?0:1;for(let a=0;a<(t.type===`tunnel`?3:2);a++){let o=.09+.05*((a+t.id)%2),s=new ga(o,o,r,10,1,!0);s.rotateZ(Math.PI/2),e||s.rotateY(Math.PI/2);let c=t.ceil-.35-a*.32,l=.25+a*.05;e?s.translate((t.x+t.w/2)*2,c,i?t.y*2+l:(t.y+t.h)*2-l):s.translate(i?t.x*2+l:(t.x+t.w)*2-l,c,(t.y+t.h/2)*2),n.push(s)}}if(n.length){let e=new G(yd(n),t.rust);m.add(e)}}let h=[],g=new Li(new K(1.3,.05,.32),t.lightPanel,Math.max(1,e.lights.length)),_=new Li(new K(1.42,.1,.44),t.darkMetal,Math.max(1,e.lights.length)),v=new on,y=new It,b=new V,x=new V;e.lights.forEach((e,t)=>{let n=new W(e.color),r=Math.floor(e.x+e.z)%2*Math.PI/2;y.setFromAxisAngle(new V(0,1,0),r),e.kind===`tube`?b.set(1.4,1,.35):e.kind===`emergency`?b.set(.35,2.5,.8):e.kind===`lamp`?b.set(.5,2,1.2):b.set(1,1,1),x.set(e.x,e.y-(e.kind===`emergency`?.06:0),e.z),v.compose(x,y,b),g.setMatrixAt(t,v),x.y+=.06,v.compose(x,y,b),_.setMatrixAt(t,v);let i={index:t,x:e.x,y:e.y-.25,z:e.z,color:n,intensity:e.intensity,flicker:e.flicker,room:e.room,kind:e.kind};h.push(i),g.setColorAt(t,n.clone().multiplyScalar(e.intensity>0?4:.03))}),g.instanceMatrix.needsUpdate=!0,g.instanceColor&&(g.instanceColor.needsUpdate=!0),m.add(g,_);let S=null;if(n>=1){let t=e.lights.filter(e=>e.intensity>0&&e.kind!==`lamp`),n=new ga(.45,2.6,1,20,1,!0);n.translate(0,-.5,0),S=new Li(n,Ed(),Math.max(1,t.length)),t.forEach((t,n)=>{let i=e.floorH[Math.floor(t.z/2)*r+Math.floor(t.x/2)]??0,a=t.y-i;v.compose(new V(t.x,t.y,t.z),new It,new V(1+a*.06,a,1+a*.06)),S.setMatrixAt(n,v),S.setColorAt(n,new W(t.color).multiplyScalar(t.kind===`emergency`?.11:.055))}),S.instanceMatrix.needsUpdate=!0,S.instanceColor&&(S.instanceColor.needsUpdate=!0),S.frustumCulled=!1,S.renderOrder=10,m.add(S)}let C=new U;for(let n of e.spawners)C.add(Dd(n.kind,t,n.x,n.z,n.nx,n.nz,e.floorH[n.cell]));m.add(C);let w=e.rooms.map(e=>{switch(e.theme){case`emergency`:return{color:new W(2754311),density:.05};case`lab`:return{color:new W(924186),density:.042};case`garage`:return{color:new W(1708812),density:.045};case`yard`:return{color:new W(1054498),density:.06};case`tunnel`:return{color:new W(1315084),density:.055};default:return{color:new W(1120289),density:.045}}});return{group:m,fixtures:h,fixtureMesh:g,coneMesh:S,roomFog:w}}function Ed(){return new Na({transparent:!0,depthWrite:!1,blending:2,side:2,uniforms:{time:{value:0}},vertexShader:`
      varying float vY;
      varying vec3 vColor;
      varying float vFres;
      varying float vDepth;
      void main() {
        vY = -position.y;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.05);
        #endif
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 wn = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        vec3 vd = normalize(cameraPosition - wp.xyz);
        vFres = abs(dot(wn, vd));
        vec4 mv = viewMatrix * wp;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,fragmentShader:`
      varying float vY;
      varying vec3 vColor;
      varying float vFres;
      varying float vDepth;
      void main() {
        float fall = pow(1.0 - clamp(vY, 0.0, 1.0), 1.6);
        float edge = pow(vFres, 2.2);
        float near = smoothstep(0.6, 3.0, vDepth);
        float far = 1.0 - smoothstep(18.0, 34.0, vDepth);
        gl_FragColor = vec4(vColor * fall * edge * near * far, 1.0);
      }`})}function Dd(e,t,n,r,i,a,o){let s=new U;if(s.position.set(n+i*.01,o,r+a*.01),s.rotation.y=Math.atan2(i,a),e===`window`){let e=new G(new xa(1.3,1.5),t.black);e.position.set(0,1.45,.005);let n=t.darkMetal,r=new G(new K(1.5,.12,.14),n);r.position.set(0,2.25,.05);let i=new G(new K(1.5,.12,.2),n);i.position.set(0,.65,.07);let a=new G(new K(.12,1.6,.14),n);a.position.set(-.7,1.45,.05);let o=a.clone();o.position.x=.7,s.add(e,r,i,a,o);for(let e=0;e<3;e++){let n=new G(new K(1.5-e*.3,.16,.04),t.wood);n.position.set((e-1)*.1,1+e*.42,.1),n.rotation.z=(e%2?.25:-.18)+e*.05,s.add(n)}}else if(e===`vent`){let e=new G(new xa(1.1,.7),t.black);e.position.set(0,.42,.005),s.add(e);let n=new G(new K(1.25,.85,.06),t.metal);n.position.set(0,.42,-.02),s.add(n);for(let e=0;e<5;e++){let n=new G(new K(1.05,.05,.05),t.metal);n.position.set(0,.18+e*.12,.06),n.rotation.x=.6,e===2&&(n.rotation.z=.5,n.position.y-=.08),s.add(n)}}else{let e=new G(new Ca(1,12,6,0,Math.PI*2,0,Math.PI/2),t.world.get(`floor_dirt`));e.scale.set(1.1,.25,.8),e.position.set(0,0,.9);let n=new G(new ha(.55,14),t.black);n.rotation.x=-Math.PI/2,n.position.set(0,.26,.9),s.add(e,n)}return s}function Od(e,t,n){let r=e*374761393+t*668265263+n*0x55fdc781|0;return r=Math.imul(r^r>>>13,0x4bf19f61),((r^r>>>16)>>>0)/4294967296}function kd(e,t,n,r){let i=Math.floor(e),a=Math.floor(t),o=e-i,s=t-a,c=o*o*(3-2*o),l=s*s*(3-2*s),u=(i%n+n)%n,d=(a%n+n)%n,f=(u+1)%n,p=(d+1)%n,m=Od(u,d,r),h=Od(f,d,r),g=Od(u,p,r),_=Od(f,p,r);return m+(h-m)*c+(g-m)*l+(m-h-g+_)*c*l}function Ad(e,t,n,r,i,a=.5){let o=1,s=n,c=0,l=0;for(let n=0;n<r;n++)c+=kd(e*s,t*s,s,i+n*17)*o,l+=o,o*=a,s*=2;return c/l}var jd=class{size;color;height;rough;constructor(e){this.size=e,this.color=new Float32Array(e*e*3),this.height=new Float32Array(e*e),this.rough=new Float32Array(e*e).fill(.85)}each(e){let t=this.size;for(let n=0;n<t;n++)for(let r=0;r<t;r++)e(r/t,n/t,n*t+r,r,n)}set(e,t,n,r){this.color[e*3]=t,this.color[e*3+1]=n,this.color[e*3+2]=r}mul(e,t){this.color[e*3]*=t,this.color[e*3+1]*=t,this.color[e*3+2]*=t}mix(e,t,n,r,i){let a=this.color;a[e*3]+=(t-a[e*3])*i,a[e*3+1]+=(n-a[e*3+1])*i,a[e*3+2]+=(r-a[e*3+2])*i}build(e=!0,t=2.5,n=!0){let r=this.size,i=new Uint8ClampedArray(r*r*4),a=new Uint8ClampedArray(r*r*4),o=new Uint8ClampedArray(r*r*4);for(let e=0;e<r*r;e++){i[e*4]=Math.min(255,Math.max(0,this.color[e*3]*255)),i[e*4+1]=Math.min(255,Math.max(0,this.color[e*3+1]*255)),i[e*4+2]=Math.min(255,Math.max(0,this.color[e*3+2]*255)),i[e*4+3]=255;let n=e%r,s=e/r|0,c=this.height[s*r+(n-1+r)%r],l=this.height[s*r+(n+1)%r],u=this.height[(s-1+r)%r*r+n],d=this.height[(s+1)%r*r+n],f=(c-l)*t,p=(u-d)*t,m=Math.hypot(f,p,1);f/=m,p/=m,a[e*4]=(f*.5+.5)*255,a[e*4+1]=(-p*.5+.5)*255,a[e*4+2]=(1/m*.5+.5)*255,a[e*4+3]=255;let h=Math.min(1,Math.max(0,this.rough[e]))*255;o[e*4]=h,o[e*4+1]=h,o[e*4+2]=h,o[e*4+3]=255}let s=(t,i)=>{let a=new Oi(new Uint8Array(t.buffer),r,r,de);return a.wrapS=a.wrapT=e?S:C,a.magFilter=O,a.minFilter=A,a.generateMipmaps=!0,a.anisotropy=8,i&&n&&(a.colorSpace=ot),a.needsUpdate=!0,a};return{map:s(i,!0),normalMap:s(a,!1),roughnessMap:s(o,!1)}}},Md=512;function Nd(e=1,t=[.46,.49,.52]){let n=new jd(Md);return n.each((r,i,a,o,s)=>{let c=Ad(r,i,4,5,e),l=Ad(r,i,64,2,e+3),u=Ad(r,i,3,4,e+9),d=Ad(+r,i*.08+r*.02,24,3,e+21),f=.78+c*.32+(l-.5)*.12;f-=Math.max(0,u-.55)*.9,f-=Math.max(0,d-.62)*.6,n.set(a,t[0]*f,t[1]*f,t[2]*f*1.02);let p=c*.5+l*.25,m=i*3%1,h=r*2%1,g=Math.min(m,1-m)*Md/3,_=Math.min(h,1-h)*Md/2;g<1.6?(p-=.6,n.mul(a,.72)):g<3.2&&n.mul(a,.9),_<1.2&&(p-=.4,n.mul(a,.82));let v=(r*2+.25)%.5-.25,y=(i*3+.5)%1-.5,b=Math.hypot(v*Md/2,y*Md/3);b<5&&(p-=(5-b)*.25,n.mul(a,.45+b*.09)),Od(o,s,e)>.9965&&(p-=.8,n.mul(a,.6)),n.height[a]=p,n.rough[a]=.82+u*.15}),n.build(!0,3)}function Pd(e=2,t=[.62,.64,.66]){let n=new jd(Md);return n.each((r,i,a,o,s)=>{let c=Ad(r,i,6,4,e),l=Ad(r,i,3,5,e+5),u=.86+c*.18;u-=Math.max(0,l-.5)*.7,n.set(a,t[0]*u,t[1]*u,t[2]*u);let d=Od(o>>1,s>>1,e+1);d>.93?n.mul(a,.35+Od(o,s,7)*.3):d<.03&&n.mix(a,.85,.83,.78,.6);let f=c*.2,p=r*2%1,m=i*2%1,h=Math.min(p,1-p,m,1-m)*Md/2;h<2&&(f-=.7,n.mul(a,.55)),n.height[a]=f,n.rough[a]=.35+l*.5+(h<2?.3:0)}),n.build(!0,2)}function Fd(e=3){let t=new jd(256);return t.each((n,r,i)=>{let a=Ad(n,r,4,4,e),o=Ad(n,r,2,4,e+4),s=.5+a*.12;s-=Math.max(0,o-.58)*1.2,t.set(i,s*.9,s*.92,s*.95);let c=n*2%1,l=r*2%1,u=Math.min(c,1-c,l,1-l)*128,d=a*.3;u<2.5&&(--d,t.mul(i,.4)),t.height[i]=d,t.rough[i]=.95}),t.build(!0,2)}function Id(e=4){let t=new jd(Md);return t.each((n,r,i,a,o)=>{let s=Math.floor(n*8),c=Math.floor(r*8),l=Od(s,c,e),u=Ad(n,r,3,5,e+2),d=Ad(n,r,16,3,e+1),f=.72,p=.78,m=.76;c<2&&(f=.32,p=.52,m=.5);let h=.9+l*.1-Math.max(0,u-.45)*.9+(d-.5)*.05;t.set(i,f*h,p*h,m*h);let g=n*8%1,_=r*8%1,v=Math.min(g,1-g,_,1-_)*64,y=.5;v<2.2?(y=0,t.mul(i,.45)):y=.5+Math.min(1,v/6)*.2,l>.93&&Od(a>>3,o>>3,5)>.5&&(t.mul(i,.6),y-=.3),t.height[i]=y,t.rough[i]=v<2.2?.9:.25+u*.5}),t.build(!0,2.5)}function Ld(e=5){let t=new jd(Md);return t.each((n,r,i,a,o)=>{let s=Math.floor(r*16),c=s%2?.5:0,l=Math.floor(n*8+c),u=(n*8+c)%1,d=r*16%1,f=Od(l,s,e),p=Ad(n,r,3,5,e+3),m=Ad(n,r,32,3,e+1);if(Math.min(u*8*4,(1-u)*8*4,d*16*2.2,(1-d)*16*2.2)<.9)t.set(i,.34,.32,.3),t.height[i]=0;else{let e=.75+f*.3+(m-.5)*.25;t.set(i,.42*e,.2*e,.15*e),t.height[i]=.7+m*.3}t.mul(i,1-Math.max(0,p-.45)*1.1),t.rough[i]=.9}),t.build(!0,3)}function Rd(e=6,t=[.3,.33,.33],n=2){let r=new jd(Md);return r.each((i,a,o)=>{let s=Ad(i,a,4,5,e),c=Ad(i,a,24,3,e+2),l=Ad(i,a*.1,30,3,e+7),u=.85+(c-.5)*.2;r.set(o,t[0]*u,t[1]*u,t[2]*u);let d=Math.max(0,s-.5)*2.2+Math.max(0,l-.6)*1.5;r.mix(o,.36,.17,.07,Math.min(1,d));let f=c*.15-d*.2,p=i*n%1,m=a*n%1,h=Math.min(p,1-p,m,1-m)*Md/n;h<2&&(f-=.8,r.mul(o,.5));let g=i*n*8%1-.5,_=a*n*8%1-.5;h<16&&h>5&&Math.hypot(g,_)<.22&&(f+=.7,r.mul(o,1.1)),r.height[o]=f,r.rough[o]=.45+d*.5}),r.build(!0,3)}function zd(e=7){let t=new jd(Md);return t.each((n,r,i,a,o)=>{let s=Ad(n,r,8,5,e),c=Ad(n,r,2,4,e+3),l=Math.abs(Ad(n,r,5,4,e+9)-.5),u=.18+s*.12+(Od(a,o,e)-.5)*.06;c>.62&&(u*=.6),t.set(i,u,u*1.02,u*1.05);let d=s*.4+Od(a,o,3)*.15;l<.012&&(t.mul(i,.4),d-=.6),t.height[i]=d,t.rough[i]=c>.62?.3:.9}),t.build(!0,2.5)}function Bd(e=8){let t=new jd(Md);return t.each((n,r,i,a,o)=>{let s=Ad(n,r,6,6,e),c=Ad(n,r,2,4,e+2),l=Od(a>>2,o>>2,e),u=.25,d=.22,f=.18,p=.7+s*.5;l>.95&&(u=d=f=.38),t.set(i,u*p,d*p,f*p),c>.6&&t.mul(i,.6),t.height[i]=s*.8+(l>.95?.4:0),t.rough[i]=c>.6?.35:.95}),t.build(!0,3)}function Vd(e=9){let t=new jd(256);return t.each((n,r,i)=>{let a=Math.floor(r*4),o=Ad(n*.15+a*.3,r*4,16,4,e+a),s=.6+o*.5+Od(a,0,e)*.15;t.set(i,.42*s,.3*s,.18*s);let c=r*4%1,l=o*.3;(c<.03||c>.97)&&(l-=.8,t.mul(i,.4)),t.height[i]=l,t.rough[i]=.85}),t.build(!0,2)}function Hd(e=10){let t=new jd(256);return t.each((n,r,i,a,o)=>{let s=(a+o)%2*.04+(a>>1)%2*.02,c=Ad(n,r,6,4,e),l=Ad(n,r,3,5,e+4),u=Ad(n,r,8,3,e+8),d=.7+c*.35+s;t.set(i,d,d,d),l>.6&&t.mix(i,.25,.02,.02,Math.min(1,(l-.6)*5)),u>.72&&t.mul(i,.35),t.height[i]=c*.4+s*3,t.rough[i]=.95}),t.build(!0,2)}function Ud(e=11){let t=new jd(256);return t.each((n,r,i)=>{let a=Ad(n,r,5,5,e),o=Math.abs(Ad(n,r,6,4,e+3)-.5),s=Ad(n,r,3,4,e+6),c=.75+a*.35;t.set(i,.62*c,.64*c,.55*c),o<.02&&t.mix(i,.25,.2,.35,.6),s>.6&&t.mix(i,.35,.05,.04,Math.min(1,(s-.6)*4)),t.height[i]=a*.5-(s>.65?.4:0),t.rough[i]=s>.6?.35:.75}),t.build(!0,2)}function Wd(e=12,t=[.25,.27,.26]){let n=new jd(256);return n.each((r,i,a)=>{let o=Ad(r,i,10,4,e),s=Ad(r,i,12,4,e+1),c=.85+o*.25;n.set(a,t[0]*c,t[1]*c,t[2]*c);let l=.55;s>.68&&(n.set(a,.45,.45,.47),l=.3),n.height[a]=s>.68?-.3:o*.1,n.rough[a]=l+o*.2}),n.build(!0,2)}function Gd(){let e=new jd(256);return e.each((t,n,r)=>{let i=(t+n)*4%1<.5,a=Ad(t,n,8,4,77),o=.75+a*.3;i?e.set(r,.75*o,.58*o,.08*o):e.set(r,.06*o,.06*o,.06*o),a>.65&&e.mix(r,.3,.28,.25,.7),e.height[r]=a*.2,e.rough[r]=.7}),e.build(!0,1)}function Kd(e,t){let n=document.createElement(`canvas`);return n.width=e,n.height=t,[n,n.getContext(`2d`)]}function qd(e,t=!0){let n=new da(e);return t&&(n.colorSpace=ot),n.anisotropy=4,n}function Jd(){let[e,t]=Kd(512,512),n=99,r=()=>(n=n*16807%0x7fffffff)/0x7fffffff;for(let e=0;e<4;e++){let n=e%2*256+128,i=Math.floor(e/2)*256+128;t.fillStyle=`rgba(70,3,4,1)`,t.beginPath();let a=40+r()*20;for(let e=0;e<=Math.PI*2+.01;e+=.2){let o=a*(.75+r()*.45),s=n+Math.cos(e)*o,c=i+Math.sin(e)*o;e===0?t.moveTo(s,c):t.lineTo(s,c)}t.fill();for(let e=0;e<26;e++){let e=r()*Math.PI*2,o=a+r()*70,s=2+r()*9;t.beginPath(),t.arc(n+Math.cos(e)*o,i+Math.sin(e)*o,s,0,Math.PI*2),t.fill(),t.lineWidth=s*.8,t.strokeStyle=`rgba(70,3,4,1)`,t.beginPath(),t.moveTo(n+Math.cos(e)*a*.8,i+Math.sin(e)*a*.8),t.lineTo(n+Math.cos(e)*o,i+Math.sin(e)*o),t.stroke()}let o=t.createRadialGradient(n,i,0,n,i,a);o.addColorStop(0,`rgba(25,0,0,0.9)`),o.addColorStop(1,`rgba(25,0,0,0)`),t.fillStyle=o,t.beginPath(),t.arc(n,i,a,0,Math.PI*2),t.fill(),t.fillStyle=`rgba(70,3,4,1)`}return qd(e)}function Yd(){let[e,t]=Kd(64,64),n=t.createRadialGradient(32,32,0,32,32,30);return n.addColorStop(0,`rgba(0,0,0,1)`),n.addColorStop(.18,`rgba(10,10,10,1)`),n.addColorStop(.3,`rgba(40,40,40,0.8)`),n.addColorStop(1,`rgba(60,60,60,0)`),t.fillStyle=n,t.fillRect(0,0,64,64),qd(e)}function Xd(){let[e,t]=Kd(128,128),n=t.createRadialGradient(64,64,0,64,64,64);return n.addColorStop(0,`rgba(255,255,255,1)`),n.addColorStop(.25,`rgba(255,255,255,0.55)`),n.addColorStop(.6,`rgba(255,255,255,0.12)`),n.addColorStop(1,`rgba(255,255,255,0)`),t.fillStyle=n,t.fillRect(0,0,128,128),qd(e)}function Zd(){let[e,t]=Kd(128,128);t.translate(64,64);for(let e=0;e<7;e++){t.rotate(Math.PI*2/7+Math.random()*.2);let e=t.createLinearGradient(0,0,60,0);e.addColorStop(0,`rgba(255,240,200,1)`),e.addColorStop(1,`rgba(255,140,40,0)`),t.fillStyle=e,t.beginPath(),t.moveTo(0,-7),t.lineTo(58*(.6+Math.random()*.4),0),t.lineTo(0,7),t.fill()}let n=t.createRadialGradient(0,0,0,0,0,30);return n.addColorStop(0,`rgba(255,255,240,1)`),n.addColorStop(1,`rgba(255,180,80,0)`),t.fillStyle=n,t.fillRect(-64,-64,128,128),qd(e)}function Qd(){let[e,t]=Kd(128,128),n=t.createImageData(128,128);for(let e=0;e<128;e++)for(let t=0;t<128;t++){let r=Math.hypot(t-64,e-64)/64,i=Ad(t/128,e/128,4,4,31),a=Math.max(0,1-r)**1.5*(.4+i*.9),o=(e*128+t)*4;n.data[o]=n.data[o+1]=n.data[o+2]=200+i*55,n.data[o+3]=Math.min(255,a*255)}return t.putImageData(n,0,0),qd(e)}function $d(){let[e,t]=Kd(256,256);t.strokeStyle=`rgba(0,0,0,0.9)`;let n=5,r=()=>(n=n*16807%0x7fffffff)/0x7fffffff,i=(e,n,a,o,s)=>{if(o<6||s<.4)return;t.lineWidth=s,t.beginPath(),t.moveTo(e,n);let c=e+Math.cos(a)*o,l=n+Math.sin(a)*o;t.lineTo(c,l),t.stroke(),i(c,l,a+(r()-.5)*.9,o*.75,s*.75),r()<.5&&i(c,l,a+(r()-.5)*2,o*.6,s*.6)};for(let e=0;e<8;e++)i(128,128,e/8*Math.PI*2+r(),30+r()*20,4);return qd(e)}function ef(e,t,n){let[r,i]=Kd(512,256);i.strokeStyle=`rgba(235,235,225,0.9)`,i.fillStyle=`rgba(235,235,225,0.92)`,i.lineWidth=5,i.lineJoin=`round`,i.shadowColor=`rgba(255,255,255,0.4)`,i.shadowBlur=6;let a=n===`sniper`?420:n===`pistol`?200:n===`smg`?300:n===`shotgun`?380:360,o=256-a/2;i.beginPath(),i.moveTo(o,95),i.lineTo(o+a*.72,95),i.lineTo(o+a*.72,87),i.lineTo(o+a,87),i.lineTo(o+a,103),i.lineTo(o+a*.7,109),i.lineTo(o+a*.7,121),i.lineTo(o+a*.42,121),n!==`pistol`&&n!==`shotgun`&&(i.lineTo(o+a*.42,165),i.lineTo(o+a*.34,165),i.lineTo(o+a*.36,121)),i.lineTo(o+a*.28,121),i.lineTo(o+a*.22,167),i.lineTo(o+a*.13,167),i.lineTo(o+a*.17,121),n!==`pistol`&&(i.lineTo(o+a*.08,121),i.lineTo(o,141),i.lineTo(o-6,141),i.lineTo(o-6,95)),i.closePath(),i.stroke(),n===`sniper`&&i.strokeRect(o+a*.35,65,a*.25,20),i.font=`bold 38px "Arial Narrow", Impact, sans-serif`,i.textAlign=`center`,i.fillText(e.toUpperCase(),256,220),i.font=`bold 30px "Arial Narrow", Impact, sans-serif`,i.fillText(String(t),256,32),i.globalCompositeOperation=`destination-out`;for(let e=0;e<2500;e++)i.fillRect(Math.random()*512,Math.random()*256,2,2);return qd(r)}function tf(e,t,n){let[r,i]=Kd(256,512);return i.fillStyle=`#0b0b0c`,i.fillRect(0,0,256,512),i.strokeStyle=t,i.lineWidth=6,i.shadowColor=t,i.shadowBlur=18,i.strokeRect(14,14,228,484),i.save(),i.translate(128,170),nf(i,n,t,70),i.restore(),i.fillStyle=t,i.font=`bold 34px "Arial Narrow", Impact, sans-serif`,i.textAlign=`center`,e.toUpperCase().split(` `).forEach((e,t)=>i.fillText(e,128,330+t*40)),qd(r)}function nf(e,t,n,r){switch(e.strokeStyle=n,e.fillStyle=n,e.lineWidth=r*.12,e.beginPath(),t){case 0:e.moveTo(0,r*.7),e.bezierCurveTo(-r*1.2,-r*.1,-r*.5,-r*.9,0,-r*.35),e.bezierCurveTo(r*.5,-r*.9,r*1.2,-r*.1,0,r*.7),e.fill();break;case 1:for(let t=-1;t<=1;t++)e.moveTo(-r*.5+t*r*.45,-r*.6),e.lineTo(t*r*.45,0),e.lineTo(-r*.5+t*r*.45,r*.6);e.stroke();break;case 2:e.arc(0,0,r*.6,.3,Math.PI*1.8),e.stroke(),e.beginPath(),e.moveTo(r*.75,-r*.1),e.lineTo(r*.55,r*.3),e.lineTo(r*.3,-r*.05),e.fill();break;case 3:e.arc(0,0,r*.55,0,Math.PI*2),e.moveTo(-r*.9,0),e.lineTo(-r*.25,0),e.moveTo(r*.9,0),e.lineTo(r*.25,0),e.moveTo(0,-r*.9),e.lineTo(0,-r*.25),e.moveTo(0,r*.9),e.lineTo(0,r*.25),e.stroke();break;case 4:e.moveTo(0,-r*.8),e.bezierCurveTo(r*.7,0,r*.6,r*.7,0,r*.7),e.bezierCurveTo(-r*.6,r*.7,-r*.7,0,0,-r*.8),e.fill();break;default:for(let t=0;t<8;t++){let n=t/8*Math.PI*2;e.moveTo(Math.cos(n)*r*.3,Math.sin(n)*r*.3),e.lineTo(Math.cos(n)*r*.85,Math.sin(n)*r*.85)}e.stroke(),e.beginPath(),e.arc(0,0,r*.28,0,Math.PI*2),e.fill()}}function rf(e,t=`#e8e2d0`,n=`rgba(0,0,0,0)`,r=512,i=128){let[a,o]=Kd(r,i);o.fillStyle=n,o.fillRect(0,0,r,i),o.fillStyle=t,o.textAlign=`center`,o.textBaseline=`middle`;let s=i/(e.length+.3);return e.forEach((e,t)=>{o.font=`bold ${Math.floor(s*(t===0?.72:.55))}px "Arial Narrow", Impact, sans-serif`,o.fillText(e,r/2,s*(t+.65))}),qd(a)}function af(){let[e,t]=Kd(512,256),n=t.createLinearGradient(0,0,0,256);n.addColorStop(0,`#05070b`),n.addColorStop(.6,`#0d1420`),n.addColorStop(1,`#1b2433`),t.fillStyle=n,t.fillRect(0,0,512,256);for(let e=0;e<220;e++)t.fillStyle=`rgba(220,230,255,${Math.random()*.6})`,t.fillRect(Math.random()*512,Math.random()*150,1,1);return qd(e)}var of=new Map,sf={value:0};function cf(e,t){let n=e.uuid+`:`+t,r=of.get(n);if(r)return r;let i=e.clone(),a=new W(ku[t]);return i.color=new W(1710623).lerp(a,.18),i.metalness=.8,i.roughness=.35,i.onBeforeCompile=e=>{e.uniforms.camoTime=sf,e.uniforms.camoColor={value:a},e.uniforms.camoTier={value:t},e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying vec3 vCamo;`).replace(`#include <begin_vertex>`,`#include <begin_vertex>
vCamo = position;`),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
varying vec3 vCamo;
uniform float camoTime;
uniform vec3 camoColor;
uniform float camoTier;`).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
        vec3 cp = vCamo * 28.0;
        float w = sin(cp.x + sin(cp.z * 0.7 + camoTime * 2.0) * 2.0 + camoTime * 1.5) * sin(cp.z * 1.3 - camoTime * 2.2 + cp.y * 2.0);
        float lines = smoothstep(0.75, 0.98, abs(w));
        float pulse = 0.6 + 0.4 * sin(camoTime * 4.0 + cp.z * 0.5);
        totalEmissiveRadiance += camoColor * lines * pulse * (0.6 + camoTier * 0.7);`)},i.customProgramCacheKey=()=>`camo`+t,of.set(n,i),i}var lf=(e,t,n,r=.008)=>new $u(e,t,n,2,Math.min(r,e/2.2,t/2.2,n/2.2)),uf=(e,t,n=12)=>new ga(e,e,t,n).rotateX(Math.PI/2);function df(e,t,n=0){let r=new U;r.name=`weapon:`+e;let i=n>0?cf(t.gunMetal,n):t.gunMetal,a=n>0?cf(t.polymer,n):t.polymer,o=t.darkMetal,s=[],c=(e,t,n,i,a,o=r,s=0,c=0,l=0)=>{let u=new G(e,t);return u.position.set(n,i,a),u.rotation.set(s,c,l),u.castShadow=!1,o.add(u),u},l=new Nn,u=null,d=null,f=null,p=new V(0,-.06,.02),m=new V(0,-.05,-.25),h=.055,g=.6,_=(e,t)=>{c(lf(.045,.07,.22),t,0,-.005,e),c(lf(.05,.13,.04),t,0,-.03,e+.11)},v=(e,t)=>c(lf(.04,.12,.055,.01),t,0,-.075,e,r,-.32,0,0),y=(e,t,n)=>{c(new K(.03,.012,t),o,0,n,e);for(let r=0;r<t/.02;r++)c(new K(.034,.008,.008),o,0,n+.008,e-t/2+r*.02+.01)},b=(e,t)=>(c(lf(.035,.035,.06),o,0,t+.02,e),c(new xa(.022,.022),new mi({color:3802373,transparent:!0,opacity:.6}),0,t+.022,e+.031),c(new ha(.0022,8),new mi({color:0xff2020,toneMapped:!1}),0,t+.022,e-.028),t+.022);switch(e){case`warden`:case`revenant`:{let t=e===`revenant`,n=t?.26:.2;d=new U,r.add(d),c(lf(.036,.042,n,.006),i,0,.03,-n/2+.03,d);for(let e=0;e<6;e++)c(new K(.038,.03,.004),o,0,.03,.015-e*.008,d);c(lf(.03,.03,n*.9),a,0,0,-n/2+.035),c(uf(.008,.02),o,0,.032,-n+.025),c(lf(.034,.1,.05,.01),a,0,-.05,.01).rotation.x=-.25,c(new K(.006,.012,.006),o,0,.056,-n+.04),c(new K(.02,.01,.006),o,0,.056,.02),u=c(lf(.026,.09,.034,.004),o,0,-.075,.015),u.rotation.x=-.25,c(new wa(.018,.004,6,12,Math.PI),o,0,-.02,-.02,r,0,Math.PI/2,Math.PI),t&&c(uf(.014,.05),o,0,.012,-n+.02),l.position.set(0,.03,-n+.01),p.set(0,-.045,.012),m.set(-.02,-.06,0),h=.058,g=n;break}case`wasp`:case`stinger`:{let t=e===`stinger`;c(lf(.05,.07,.34),i,0,0,-.12),c(lf(.044,.04,.2),a,0,.045,-.1),c(uf(.012,.1),o,0,.012,-.34),t&&c(uf(.022,.12),o,0,.012,-.36),v(.02,a),u=c(lf(.03,t?.2:.16,.04),o,0,t?-.13:-.11,-.12),t&&(u.rotation.x=.2),c(lf(.03,.08,.035),a,0,-.07,-.25).rotation.x=.1,c(new K(.012,.012,.18),o,.02,-.005,.12),c(new K(.012,.012,.18),o,-.02,-.005,.12),c(lf(.05,.06,.015),o,0,-.01,.21),y(-.1,.16,.068),h=b(-.06,.07),l.position.set(0,.012,t?-.43:-.4),p.set(0,-.06,.03),m.set(0,-.08,-.25),g=.45;break}case`deacon`:case`ranger`:case`kestrel`:{let n=e===`deacon`,r=e===`kestrel`,s=n?t.wood:a;c(lf(.05,.075,.38),i,0,0,r?-.02:-.08),c(lf(.052,.06,n?.34:.28),s,0,-.005,r?-.35:-.36),c(uf(.011,n?.38:.26),o,0,.012,n?-.66:-.6),c(uf(.017,.06),o,0,.012,n?-.83:-.74),r?(v(-.15,a),c(lf(.05,.09,.14),a,0,-.02,.2)):(v(.06,a),_(.26,s)),u=c(lf(.032,.16,.06),o,0,-.11,r?.06:-.06),u.rotation.x=n?0:.22,n||y(-.1,.24,.045),n?(c(uf(.022,.22),o,0,.075,-.08),c(uf(.026,.04),o,0,.075,-.2),c(uf(.026,.04),o,0,.075,.03),c(new ha(.02,12),new Fa({color:2241348,metalness:.9,roughness:.05}),0,.075,.051),h=.075):r?(c(lf(.04,.05,.16),o,0,.065,-.08),h=.08):h=b(-.02,.05),l.position.set(0,.012,n?-.87:-.78),p.set(0,-.06,r?-.13:.07),m.set(0,-.045,-.38),g=.8;break}case`breacher`:case`hellhound`:{let n=e===`hellhound`;c(lf(.055,.08,.3),i,0,0,-.05),c(uf(.016,.5),o,0,.02,-.45),c(uf(.014,.42),o,0,-.018,-.4),f=new U,r.add(f),c(lf(.05,.045,.16,.012),n?a:t.wood,0,-.02,-.38,f),v(.08,a),_(.26,n?a:t.wood),n?(u=c(uf(.07,.07,18),o,0,-.1,-.08,r,0,Math.PI/2,0),u.rotation.set(0,Math.PI/2,0)):u=null,c(new K(.008,.012,.008),o,0,.042,-.68),l.position.set(0,.02,-.71),p.set(0,-.06,.09),m.set(0,-.06,-.38),h=.048,g=.75;break}case`longshot`:c(lf(.05,.07,.36),i,0,0,-.05),c(lf(.06,.07,.36),a,0,-.012,-.36),c(uf(.013,.6),o,0,.015,-.7),c(uf(.02,.07),o,0,.015,-1.02),v(.12,a),_(.32,a),c(uf(.032,.34,16),o,0,.085,-.08),c(uf(.042,.08,16),o,0,.085,-.27),c(uf(.038,.06,16),o,0,.085,.1),c(new ha(.036,16),new Fa({color:1127253,metalness:1,roughness:.02}),0,.085,.131),c(new K(.03,.03,.03),o,0,.05,-.15),c(new K(.03,.03,.03),o,0,.05,0),d=c(uf(.008,.06),o,.04,.02,.05,r,0,Math.PI/2,0),u=c(lf(.032,.07,.07),o,0,-.07,-.08),c(uf(.008,.2),o,.03,-.1,-.55,r,.5,0,0),c(uf(.008,.2),o,-.03,-.1,-.55,r,.5,0,0),l.position.set(0,.015,-1.06),p.set(0,-.06,.13),m.set(0,-.05,-.4),h=.085,g=1.1;break;case`grinder`:c(lf(.08,.1,.42),i,0,0,-.05),c(uf(.036,.36,10),o,0,.01,-.45);for(let e=0;e<6;e++)c(new K(.075,.01,.02),i,0,.04,-.33-e*.04);c(uf(.014,.12),o,0,.01,-.68),c(new wa(.04,.008,6,12,Math.PI),o,0,.07,-.15,r,0,Math.PI/2,0),v(.12,a),_(.3,a),u=c(lf(.12,.13,.12,.01),t.metal,-.05,-.12,-.05),c(lf(.03,.05,.06),a,0,-.07,-.42),y(-.05,.2,.06),h=b(.02,.065),l.position.set(0,.01,-.75),p.set(0,-.065,.13),m.set(0,-.085,-.42),g=.85;break;case`thumper`:c(lf(.07,.08,.25),i,0,0,-.02),c(uf(.035,.32,14),o,0,.02,-.3),u=c(uf(.07,.12,6),t.metal,0,-.01,-.07);for(let e=0;e<6;e++){let t=e/6*Math.PI*2;c(uf(.014,.125,8),o,Math.cos(t)*.045,Math.sin(t)*.045,0,u)}v(.1,a),_(.26,a),c(lf(.04,.07,.04),a,0,-.06,-.3),c(new K(.008,.03,.008),o,0,.065,-.2),l.position.set(0,.02,-.47),p.set(0,-.06,.11),m.set(0,-.08,-.3),h=.07,g=.6;break;case`plasma`:{let e=new Fa({color:8240,emissive:n>0?ku[n]:2285055,emissiveIntensity:3,toneMapped:!1});c(lf(.07,.09,.4,.02),i,0,0,-.1),c(lf(.05,.05,.25,.015),a,0,.06,-.12);for(let e=0;e<4;e++)c(new wa(.045,.01,8,18),o,0,0,-.32-e*.06);s.push(c(uf(.025,.28,10),e,0,0,-.38)),s.push(c(lf(.02,.02,.22,.005),e,.036,0,-.1)),s.push(c(lf(.02,.02,.22,.005),e,-.036,0,-.1)),v(.1,a),u=c(lf(.05,.06,.08,.01),e,0,-.065,-.12),s.push(u),l.position.set(0,0,-.56),p.set(0,-.065,.11),m.set(0,-.06,-.32),h=.09,g=.6;break}case`arc`:{let e=new Fa({color:0xb06030,metalness:.9,roughness:.35}),t=new Fa({color:1060928,emissive:n>0?ku[n]:6728447,emissiveIntensity:2.5,transparent:!0,opacity:.9,toneMapped:!1});c(lf(.07,.08,.36,.015),i,0,0,-.08);for(let t=0;t<8;t++)c(new wa(.04,.008,6,14),e,0,0,-.26-t*.025);c(uf(.02,.3),o,0,0,-.35),s.push(c(new Ca(.045,14,10),t,0,.075,-.06)),c(uf(.03,.03),o,0,.04,-.06,r,Math.PI/2);for(let t of[-1,1])c(uf(.006,.12),e,t*.03,.01,-.56,r,0,t*.25,0);v(.08,a),_(.24,a),u=c(lf(.05,.08,.08,.01),e,0,-.07,-.12),l.position.set(0,.01,-.62),p.set(0,-.06,.09),m.set(0,-.05,-.33),h=.08,g=.65;break}default:c(lf(.05,.07,.4),i,0,0,-.1),l.position.set(0,0,-.32)}if(r.add(l),n>=3){let e=new mi({color:new W(ku[n]).multiplyScalar(3),toneMapped:!1});s.push(c(new K(.004,.03,g*.5),e,.03,0,-g*.4)),s.push(c(new K(.004,.03,g*.5),e,-.03,0,-g*.4));let t=c(new _a(.015,.06,4),e,0,0,l.position.z-.02,r,-Math.PI/2,0,0);s.push(t)}return r.traverse(e=>{e.layers.mask=r.layers.mask}),{group:r,muzzle:l,mag:u,slide:d,pump:f,grip:p,fore:m,sightY:h,length:g,glow:s}}var ff=class{map;M;world;fx;group=new U;lights=[];doors=[];secrets=[];boxes=[];boxDisplay=new U;boxDisplayId=``;boxCycleT=0;weaponCache=new Map;pap;relic=null;time=0;lastBoxState=-1;boxMoveT=0;constructor(e,t,n,r){this.map=e,this.M=t,this.world=n,this.fx=r,this.buildDoors(),this.buildSecrets(),this.buildWallbuys(),this.buildPerks(),this.buildBoxes(),this.buildPap(),this.buildRelic(),this.group.add(this.boxDisplay)}weaponModel(e,t=0){let n=e+`:`+t,r=this.weaponCache.get(n);return r||(r=df(e,this.M,t).group,this.weaponCache.set(n,r)),r.clone()}buildDoors(){for(let e of this.map.doors){let t=new U;t.position.set(e.x,0,e.z),e.axis===`z`?t.rotation.y=0:t.rotation.y=Math.PI/2;let n=e.cells[0],r=Math.min(4,this.map.ceilH[n]||4),i=e.id%3,a=new U;t.add(a);let o=e.width;if(i===2){for(let e=0;e<7;e++){let t=new G(new K(o*(.9+Math.random()*.15),.22,.08),this.M.wood);t.position.set((Math.random()-.5)*.3,.3+e*.5,e%2*.1-.05),t.rotation.z=(Math.random()-.5)*.35,t.castShadow=!0,a.add(t)}let e=new G(new xa(o,r),this.M.black);e.position.set(0,r/2,-.25),a.add(e);let t=e.clone();t.rotation.y=Math.PI,t.position.z=.25,a.add(t)}else{let e=Math.ceil(r/.25);for(let t=0;t<e;t++){let e=new G(td(o,.24,.12,.02),i===0?this.M.metal:this.M.rust);e.position.set(0,.12+t*.25,0),e.castShadow=!0,a.add(e)}let t=new G(new K(o,.3,.14),this.M.hazard);t.position.set(0,.15,0),a.add(t)}let s=new mi({map:rf([`${e.cost}`,`ABRIR`],`#e8d8b0`,`rgba(10,10,10,0.85)`,256,128),transparent:!0});for(let e of[1,-1]){let t=new G(new xa(.9,.45),s);t.position.set(0,1.7,e*.2),e<0&&(t.rotation.y=Math.PI),a.add(t)}this.group.add(t),this.doors.push({group:t,panel:a,open:!1,t:0,style:i,height:r})}}buildSecrets(){for(let e of this.map.secrets){let t=new U;t.position.set(e.x,0,e.z);let n=this.map.ceilH[e.cell]||4,r=Math.max(n,this.map.ceilH[this.map.rooms[e.room].y*this.map.w+this.map.rooms[e.room].x]||7.5),i=new G(new K(2,r,2),this.M.world.get(`wall_concrete`).clone());i.material.vertexColors=!1,i.position.y=r/2,t.add(i);for(let n of[-1,1]){let r=new G(new xa(1.8,1.8),this.M.crack);e.axis===`x`?(r.position.set(n*1.01,1.3,0),r.rotation.y=n*Math.PI/2):(r.position.set(0,1.3,n*1.01),n<0&&(r.rotation.y=Math.PI)),t.add(r)}this.group.add(t);let a={x:e.x,y:1.3,z:e.z,color:new W(16724e3),intensity:1.2,range:3};this.lights.push(a),this.secrets.push({mesh:t,broken:!1,light:a})}}buildWallbuys(){for(let e of this.map.wallbuys){let t=Tu[e.weapon],n=new U;n.position.set(e.x+e.nx*.01,e.y,e.z+e.nz*.01),n.rotation.y=Math.atan2(e.nx,e.nz);let r=new G(new xa(1.6,.8),new mi({map:ef(t.name,t.wallCost??0,t.category),transparent:!0,depthWrite:!1}));n.add(r);let i=this.weaponModel(e.weapon);i.rotation.y=Math.PI/2,i.position.set(.1,.02,.06),i.scale.setScalar(1.15),n.add(i),this.group.add(n)}}buildPerks(){for(let e of this.map.perks){let t=tu[e.perk],n=new U;n.position.set(e.x,this.world.floorAt(e.useX,e.useZ),e.z),n.rotation.y=e.rot;let r=new W(t.color),i=this.M.metal.clone();i.color=r.clone().multiplyScalar(.55);let a=new G(td(.95,2.25,.75,.05),i);a.position.y=1.125,a.castShadow=!0,n.add(a);let o=new G(new xa(.62,1.24),new mi({map:tf(t.name,t.css,nu.indexOf(e.perk)),toneMapped:!1}));o.position.set(0,1.42,.381),o.material.color.setScalar(1.6),n.add(o);let s=new mi({color:r.clone().multiplyScalar(3),toneMapped:!1});for(let e of[-.46,.46]){let t=new G(new K(.04,2.1,.04),s);t.position.set(e,1.1,.36),n.add(t)}let c=new G(new K(.9,.08,.6),s);c.position.set(0,2.3,0),n.add(c);let l=new G(new K(.4,.15,.05),this.M.black);l.position.set(0,.55,.38),n.add(l);let u=new G(new K(1.05,.12,.85),this.M.darkMetal);u.position.y=.06,n.add(u),this.group.add(n);let d=Math.sin(e.rot),f=Math.cos(e.rot);this.lights.push({x:e.x+d*.9,y:1.8,z:e.z+f*.9,color:r,intensity:6,range:6})}}buildBoxes(){for(let e of this.map.boxSpots){let t=new U;t.position.set(e.x,this.world.floorAt(e.useX,e.useZ),e.z),t.rotation.y=e.rot+Math.PI/2;let n=new U;t.add(n);let r=new G(td(1.5,.75,.75,.03),this.M.wood);r.position.y=.375,r.castShadow=!0,n.add(r);let i=new mi({color:new W(.2,1.4,2.2),toneMapped:!1});for(let e of[-1,1]){let t=new G(new xa(.35,.35),new mi({map:rf([`?`],`#7fe8ff`,`rgba(0,0,0,0)`,128,128),transparent:!0,toneMapped:!1}));t.position.set(0,.4,e*.38),e<0&&(t.rotation.y=Math.PI),n.add(t)}for(let e of[-.72,.72])for(let t of[-.35,.35]){let r=new G(new K(.08,.78,.08),this.M.darkMetal);r.position.set(e,.39,t),n.add(r)}let a=new U;a.position.set(0,.75,-.375);let o=new G(td(1.52,.1,.77,.03),this.M.wood);o.position.set(0,.05,.375),a.add(o);let s=new G(new K(1.4,.02,.65),i);s.position.set(0,.74,0),n.add(s,a);let c=new G(new ga(.5,.7,14,20,1,!0),new mi({color:new W(.15,.5,.8),transparent:!0,opacity:.12,blending:2,depthWrite:!1,side:2}));c.position.y=7,t.add(c);let l=new G(new ha(.6,6),new mi({map:rf([`?`],`rgba(220,220,210,0.5)`,`rgba(0,0,0,0)`,128,128),transparent:!0,depthWrite:!1}));l.rotation.x=-Math.PI/2,l.position.y=.02,t.add(l),this.group.add(t);let u={x:e.x,y:1.4,z:e.z,color:new W(4901119),intensity:0,range:7};this.lights.push(u),this.boxes.push({group:t,box:n,lid:a,beam:c,marker:l,light:u})}}buildPap(){let e=this.map.pap,t=new U;t.position.set(e.x,this.world.floorAt(e.useX,e.useZ),e.z),t.rotation.y=e.rot;let n=new G(td(1.6,.9,1.1,.05),this.M.darkMetal);n.position.y=.45,n.castShadow=!0;let r=new G(new K(1.62,.14,1.12),this.M.hazard);r.position.y=.1;let i=new G(td(1.2,.25,.7,.04),this.M.gunMetal);i.position.y=1;let a=new mi({color:new W(1.5,.4,2.8),toneMapped:!1}),o=new G(new Ca(.18,18,14),a);o.position.y=1.75,t.add(n,r,i,o);let s=[];for(let e=0;e<3;e++){let n=new G(new wa(.42+e*.12,.025,8,32),new Fa({color:5583718,emissive:9055202,emissiveIntensity:1.5,metalness:.8,roughness:.3}));n.position.y=1.75,t.add(n),s.push(n)}for(let e of[-.65,.65]){let n=new G(new ga(.07,.1,1.4,10),this.M.rust);n.position.set(e,1.6,-.3),t.add(n);for(let n=0;n<6;n++){let r=new G(new wa(.1,.02,6,12),new Fa({color:0xb06030,metalness:.9,roughness:.3}));r.rotation.x=Math.PI/2,r.position.set(e,1.1+n*.18,-.3),t.add(r)}let r=new G(new Ca(.12,12,10),a);r.position.set(e,2.35,-.3),t.add(r)}let c=new G(new xa(1.2,.3),new mi({map:rf([`ALTAR DE REFORJA`],`#d9a6ff`,`rgba(10,0,15,0.9)`,512,128),toneMapped:!1}));c.position.set(0,.6,.56),t.add(c);let l=new U;l.position.y=1.25,t.add(l),this.group.add(t);let u=Math.sin(e.rot),d=Math.cos(e.rot),f={x:e.x+u*.8,y:2,z:e.z+d*.8,color:new W(0xa040ff),intensity:8,range:8};this.lights.push(f),this.pap={group:t,rings:s,core:o,display:l,displayKey:``,light:f}}buildRelic(){let e=this.map.relic;if(!e)return;let t=new U;t.position.set(e.x,this.world.floorAt(e.x,e.z),e.z);let n=new G(new ga(.35,.5,1,8),this.M.concreteProp);n.position.y=.5;let r=new G(new ba(.22,0),new mi({color:new W(3,.4,.3),toneMapped:!1}));r.position.y=1.4,t.add(n,r);for(let e=0;e<5;e++){let n=new G(new ga(.04,.04,.2+e*.03,6),this.M.paper),r=e/5*Math.PI*2;n.position.set(Math.cos(r)*.8,.1,Math.sin(r)*.8),t.add(n)}this.group.add(t);let i={x:e.x,y:1.5,z:e.z,color:new W(0xff4030),intensity:5,range:6};this.lights.push(i),this.relic={group:t,gem:r,light:i}}update(e,t,n){this.time+=e;let r=this.time,i=new Set(t?.doors??[]);for(let t=0;t<this.doors.length;t++){let n=this.doors[t];if(!n.open&&i.has(t)){n.open=!0;let e=this.map.doors[t];for(let t=0;t<12;t++)this.fx.alpha.spawn({x:e.x+(Math.random()-.5)*e.width,y:Math.random()*2,z:e.z+(Math.random()-.5)*.5,vy:.5,vx:Math.random()-.5,max:2,size:.6,grow:1,r:.4,g:.38,b:.35,a:.5,drag:1})}n.open&&n.t<1&&(n.t=Math.min(1,n.t+e*.8),n.style===2?(n.panel.rotation.x=n.t*1.4,n.panel.position.y=-n.t*2):n.panel.position.y=n.t*n.height,n.t>=1&&(n.group.visible=!1))}let a=new Set(t?.secrets??[]);if(this.secrets.forEach((e,t)=>{if(e.light.intensity=e.broken?0:1+Math.sin(r*3+t)*.5,!e.broken&&a.has(t)){e.broken=!0,e.mesh.visible=!1;let n=this.map.secrets[t],r=new W(.45,.47,.5);for(let e=0;e<30;e++)this.fx.debris.spawn(n.x+(Math.random()-.5)*2,Math.random()*3,n.z+(Math.random()-.5)*2,(Math.random()-.5)*6,Math.random()*4,(Math.random()-.5)*6,.1+Math.random()*.2,r,10);for(let e=0;e<20;e++)this.fx.alpha.spawn({x:n.x,y:1+Math.random()*2,z:n.z,vx:(Math.random()-.5)*3,vy:Math.random(),vz:(Math.random()-.5)*3,max:2.5,size:.8,grow:1.2,r:.5,g:.48,b:.45,a:.6,drag:1.5})}}),t){let i=t.box;this.boxes.forEach((t,n)=>{let a=n===i.spot&&i.state!==3;t.box.visible=a||n===i.spot&&i.state===3&&this.boxMoveT<3,t.beam.visible=a,t.marker.visible=!a,t.light.intensity=a?3+Math.sin(r*2)*.6+(i.state===1?6:0):0;let o=a&&(i.state===1||i.state===2);t.lid.rotation.x+=((o?-1.7:0)-t.lid.rotation.x)*Math.min(1,e*6),t.beam.material.opacity=.08+Math.sin(r*1.5)*.03+(i.state===1?.1:0)}),i.state!==this.lastBoxState&&(this.boxCycleT=0,this.boxMoveT=0,this.lastBoxState=i.state),this.boxCycleT+=e;let a=this.map.boxSpots[i.spot],o=this.boxes[i.spot];if(i.state===1||i.state===2){let e=i.state===1,t=4.2-i.t,n=i.weapon;if(e){let e=Eu.filter(e=>Tu[e].boxWeight>0),r=.06+(t/4.2)**3*.4;n=e[Math.floor(this.boxCycleT/r)%e.length],t>3.6&&(n=i.weapon)}n!==this.boxDisplayId&&this.setDisplay(this.boxDisplay,n),this.boxDisplayId=n,this.boxDisplay.visible=!0;let s=e?Math.min(1,t/3):1;this.boxDisplay.position.set(o.group.position.x,o.group.position.y+.8+s*.7-(i.state===2?(1-i.t/10)*.6:0),o.group.position.z),this.boxDisplay.rotation.y=a.rot+Math.PI/2+(e?Math.sin(r*3)*.3:Math.sin(r)*.2),e&&Math.random()<.5&&this.fx.energy(a.x+(Math.random()-.5),o.group.position.y+.8,a.z+(Math.random()-.5),[.3,1.2,2])}else if(i.state===3)this.boxMoveT+=e,this.boxDisplay.visible=this.boxMoveT<1.5,this.boxDisplayId!==`skull`&&(this.setDisplay(this.boxDisplay,`skull`),this.boxDisplayId=`skull`),o.box.position.y=Math.max(0,this.boxMoveT-1.2)*3,o.box.rotation.y=Math.max(0,this.boxMoveT-1.2)*6,this.boxMoveT>1.2&&Math.random()<.6&&this.fx.energy(a.x,o.group.position.y+o.box.position.y+.5,a.z,[1.5,.3,.2],.4,.6);else{this.boxDisplay.visible=!1,this.boxDisplayId=``;for(let e of this.boxes)e.box.position.y=0,e.box.rotation.y=0}let s=t.pap,c=s.state===1,l=s.state===2;this.pap.rings.forEach((e,t)=>{e.rotation.x=r*(.6+t*.4)*(c?6:1),e.rotation.y=r*(.4+t*.3)*(c?6:1)}),this.pap.core.scale.setScalar(1+Math.sin(r*(c?20:3))*.15),this.pap.light.intensity=c?16+Math.random()*10:8;let u=c||l?s.weapon+`:`+s.tier:``;if(u!==this.pap.displayKey&&(this.pap.displayKey=u,this.pap.display.clear(),u)){let e=this.weaponModel(s.weapon,s.tier);e.rotation.y=Math.PI/2,e.scale.setScalar(1.3),this.pap.display.add(e)}if(this.pap.display.position.y=l?1.55+Math.sin(r*2)*.05:1.15,this.pap.display.rotation.y=l?r:0,c){let e=this.map.pap,t=this.pap.group.position;Math.random()<.3&&this.fx.arc([e.x+(Math.random()-.5)*1.3,t.y+2.35,e.z-.3*Math.cos(e.rot),e.x,t.y+1.2,e.z],[1.2,.5,2.2],.12),Math.random()<.5&&this.fx.sparks(e.x,t.y+1.1,e.z,2,[1.5,.6,2.5],3)}if(l&&this.fx.energy(this.map.pap.x,this.pap.group.position.y+1.55,this.map.pap.z,[(ku[s.tier]>>16&255)/120,(ku[s.tier]>>8&255)/120,(ku[s.tier]&255)/120],.12,.4),this.relic){let e=t.players.find(e=>e.id===n);this.relic.gem.visible=!(e&&e.relic),this.relic.gem.rotation.y=r*1.5,this.relic.gem.position.y=1.4+Math.sin(r*2)*.08,this.relic.light.intensity=this.relic.gem.visible?5+Math.sin(r*5):.5}}}setDisplay(e,t){if(e.clear(),t===`skull`){let t=new U,n=new G(new Ca(.25,14,12),new Fa({color:0xd8d0b8,roughness:.6})),r=new G(new K(.28,.1,.22),n.material);r.position.set(0,-.22,.05);let i=new mi({color:new W(3,.3,.1),toneMapped:!1});for(let e of[-.09,.09]){let n=new G(new Ca(.05,8,6),i);n.position.set(e,.03,.21),t.add(n)}t.add(n,r),t.rotation.y=-Math.PI/2,e.add(t);return}if(!Tu[t])return;let n=this.weaponModel(t);n.scale.setScalar(1.25),e.add(n)}};function pf(e,t={},n=1){let r=new Fa({map:e.map,normalMap:e.normalMap,roughnessMap:e.roughnessMap,roughness:1,metalness:0,...t});return r.normalScale.set(n,n),r}var mf=class{world=new Map;metal;rust;darkMetal;gunMetal;polymer;wood;hazard;concreteProp;rubber;glass;greenGlow;fabric;skin;bark;paper;lightPanel;black;blood;bulletHole;puddle;crack;carPaint;burnt;sprites;sets={};constructor(){let e=Nd(1),t=Nd(4,[.42,.43,.42]),n=Pd(2),r=Pd(12,[.7,.72,.7]),i=zd(7),a=Bd(8),o=Nd(21,[.36,.37,.38]),s=Fd(3),c=Id(4),l=Ld(5),u=Rd(6,[.26,.3,.3],2),d=Rd(16,[.2,.21,.22],1);this.sets.concrete=e,this.world.set(`wall_concrete`,pf(e,{vertexColors:!0},1)),this.world.set(`wall_depot`,pf(t,{vertexColors:!0},1)),this.world.set(`wall_lab`,pf(c,{vertexColors:!0},.8)),this.world.set(`wall_brick`,pf(l,{vertexColors:!0},1)),this.world.set(`wall_metal`,pf(u,{vertexColors:!0,metalness:.35},1)),this.world.set(`floor_terrazzo`,pf(n,{vertexColors:!0},.6)),this.world.set(`floor_lab`,pf(r,{vertexColors:!0},.5)),this.world.set(`floor_asphalt`,pf(i,{vertexColors:!0},1)),this.world.set(`floor_dirt`,pf(a,{vertexColors:!0},1.2)),this.world.set(`floor_concrete`,pf(o,{vertexColors:!0},.8)),this.world.set(`ceil`,pf(s,{vertexColors:!0},.8)),this.world.set(`ceil_metal`,pf(d,{vertexColors:!0,metalness:.3},1));let f=Wd(12,[.24,.27,.25]);this.metal=pf(f,{metalness:.55}),this.rust=pf(Rd(26,[.35,.2,.1],1),{metalness:.4}),this.darkMetal=pf(Wd(13,[.09,.095,.1]),{metalness:.7}),this.gunMetal=pf(Wd(14,[.13,.135,.14]),{metalness:.75}),this.polymer=pf(Wd(15,[.11,.11,.1]),{metalness:.05}),this.wood=pf(Vd(9)),this.hazard=pf(Gd()),this.concreteProp=pf(e),this.rubber=new Fa({color:1315860,roughness:.95}),this.glass=new Fa({color:0x9fd8d0,roughness:.1,metalness:.1,transparent:!0,opacity:.28,depthWrite:!1}),this.greenGlow=new Fa({color:666138,emissive:3014554,emissiveIntensity:1.4,roughness:.4});let p=Hd(10);this.fabric=pf(p),this.skin=pf(Ud(11)),this.bark=new Fa({color:1840914,roughness:1}),this.paper=new Fa({color:0xbdb6a2,roughness:1,side:2}),this.lightPanel=new mi({color:0xffffff,toneMapped:!1}),this.black=new mi({color:131586}),this.carPaint=pf(Wd(17,[.18,.22,.27]),{metalness:.6}),this.burnt=pf(Rd(18,[.08,.07,.06],1),{metalness:.3});let m=Jd();this.blood=new Fa({map:m,transparent:!0,depthWrite:!1,roughness:.25,metalness:0,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),this.bulletHole=new mi({map:Yd(),transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),this.puddle=new Fa({color:329223,roughness:.05,metalness:.2,transparent:!0,opacity:.75,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-1}),this.crack=new mi({map:$d(),transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-2}),this.sprites={glow:Xd(),flash:Zd(),smoke:Qd(),blood:m,sky:af()}}},hf={ammo:7143258,double:0xffd23a,insta:0xff4a3a,nuke:0xff8a2a,cash:7143322},gf=class{M;fx;group=new U;lights=[];power=new Map;proj=new Map;time=0;glowMat;constructor(e,t){this.M=e,this.fx=t;let n=new Map;this.glowMat=e=>{let t=n.get(e);return t||(t=new mi({color:new W(e).multiplyScalar(2.2),toneMapped:!1}),n.set(e,t)),t}}buildPower(e){let t=new U,n=hf[e]??0xffffff,r=this.glowMat(n),i=new Fa({color:0xd9a830,metalness:1,roughness:.3,emissive:3811840}),a=new U;switch(e){case`ammo`:{let e=new G(td(.42,.22,.26,.02),this.M.darkMetal);a.add(e);for(let e=0;e<5;e++){let t=new G(new ga(.025,.025,.2,8),i);t.position.set(-.16+e*.08,.2,0);let n=new G(new _a(.025,.05,8),i);n.position.y=.125,t.add(n),a.add(t)}break}case`double`:for(let e=0;e<2;e++){let t=new G(new ga(.2,.2,.05,24),i);t.rotation.x=Math.PI/2,t.position.set(e*.16-.08,e*.1,e*.06);let n=new G(new wa(.2,.02,6,24),r);n.position.copy(t.position),a.add(t,n)}break;case`insta`:{let e=new Fa({color:0xe8e0cc,roughness:.6}),t=new G(new Ca(.2,16,12),e);t.scale.set(1,.95,1.1);let n=new G(td(.22,.1,.2,.03),e);n.position.set(0,-.17,.04),a.add(t,n);for(let e of[-1,1]){let t=new G(new Ca(.05,8,6),r);t.position.set(e*.08,0,.17),a.add(t)}break}case`nuke`:{let e=new G(new Ca(.17,16,12),this.M.darkMetal);e.scale.set(1,1,1.6),a.add(e);for(let e=0;e<4;e++){let t=new G(new K(.02,.22,.14),this.M.hazard);t.rotation.z=e*Math.PI/2,t.position.z=-.28,t.translateY(.1),a.add(t)}let t=new G(new wa(.17,.025,6,20),r);a.add(t),a.rotation.x=-.6;break}default:{let e=new Fa({color:6261330,roughness:.8});for(let t=0;t<4;t++){let n=new G(new K(.34,.03,.16),e);n.position.y=t*.04-.06,n.rotation.y=(Math.random()-.5)*.3,a.add(n)}let t=new G(new K(.06,.17,.17),r);a.add(t)}}t.add(a);let o=new G(new wa(.42,.018,6,40),r);return o.rotation.x=Math.PI/2,o.position.y=-.45,t.add(o),t.userData.inner=a,t.userData.ring=o,t}buildProj(e){if(e===`plasma`)return{g:new G(new Ca(.12,12,8),this.glowMat(4652954)),light:{x:0,y:0,z:0,color:new W(4652954),intensity:6,range:6}};if(e===`rock`)return{g:new G(new ya(.45,0),this.M.concreteProp),light:null};let t=new U,n=new G(new Ca(.07,10,8),e===`grenade`?this.M.darkMetal:this.M.rust);n.scale.y=1.25;let r=new G(new wa(.025,.006,4,10),this.M.metal);r.position.y=.09;let i=new G(new Ca(.018,6,4),this.glowMat(16724e3));return i.position.set(0,.06,.05),t.add(n,r,i),{g:t,light:{x:0,y:0,z:0,color:new W(16724e3),intensity:0,range:3}}}sync(e,t){let n=new Set;for(let[t,r,i,a,o,s]of e){n.add(t);let e=this.power.get(t);if(!e){let n=vu[r]??`ammo`,s=this.buildPower(n),c={x:i,y:a+.6,z:o,color:new W(hf[n]??0xffffff),intensity:8,range:5};this.group.add(s),e={g:s,light:c,kind:n,born:this.time},this.power.set(t,e);for(let e=0;e<14;e++)this.fx.add.spawn({x:i,y:a+.6,z:o,vx:(Math.random()-.5)*3,vy:Math.random()*3,vz:(Math.random()-.5)*3,max:.7,size:.12,r:c.color.r*2,g:c.color.g*2,b:c.color.b*2,a:1,drag:2})}e.g.position.set(i,a+.75,o),e.g.visible=s>6||Math.sin(this.time*(s>3?12:24))>-.2,e.light.x=i,e.light.y=a+.9,e.light.z=o,e.light.intensity=e.g.visible?8:0}for(let[e,t]of this.power)n.has(e)||(t.g.removeFromParent(),this.power.delete(e));let r=new Set;for(let[e,n,i,a,o]of t){r.add(e);let t=this.proj.get(e);if(!t){let r=yu[n]??`grenade`,s=this.buildProj(r);s.g.position.set(i,a,o),this.group.add(s.g),t={g:s.g,kind:r,light:s.light,px:i,py:a,pz:o,tx:i,ty:a,tz:o},this.proj.set(e,t)}t.px=t.g.position.x,t.py=t.g.position.y,t.pz=t.g.position.z,t.tx=i,t.ty=a,t.tz=o}for(let[e,t]of this.proj)r.has(e)||(t.g.removeFromParent(),this.proj.delete(e))}update(e){this.time+=e,this.lights.length=0;for(let t of this.power.values()){let n=t.g.userData.inner;n.rotation.y+=e*2,n.position.y=Math.sin(this.time*2.5)*.08,t.g.userData.ring.scale.setScalar(1+Math.sin(this.time*4)*.08),this.lights.push(t.light),Math.random()<e*8&&this.fx.add.spawn({x:t.g.position.x+(Math.random()-.5)*.6,y:t.g.position.y-.4,z:t.g.position.z+(Math.random()-.5)*.6,vy:1.2,max:.8,size:.05,r:t.light.color.r*1.5,g:t.light.color.g*1.5,b:t.light.color.b*1.5,a:1})}for(let t of this.proj.values()){let n=Math.min(1,e*18);t.g.position.x+=(t.tx-t.g.position.x)*n,t.g.position.y+=(t.ty-t.g.position.y)*n,t.g.position.z+=(t.tz-t.g.position.z)*n,t.g.rotation.x+=e*8,t.g.rotation.z+=e*5;let r=t.g.position;t.light&&(t.light.x=r.x,t.light.y=r.y,t.light.z=r.z,t.kind!==`plasma`&&(t.light.intensity=Math.sin(this.time*18)>.3?3:0),this.lights.push(t.light)),t.kind===`plasma`?this.fx.add.spawn({x:r.x,y:r.y,z:r.z,max:.25,size:.2,grow:-.6,r:.3,g:2,b:.9,a:1}):t.kind===`rock`&&Math.random()<.5?this.fx.alpha.spawn({x:r.x,y:r.y,z:r.z,max:.8,size:.4,grow:1,r:.35,g:.32,b:.3,a:.4}):Math.random()<.3&&this.fx.alpha.spawn({x:r.x,y:r.y,z:r.z,max:.5,size:.1,grow:.5,r:.5,g:.5,b:.5,a:.3})}}},_f=class{M;group=new U;views=new Map;constructor(e){this.M=e}create(e){let t=h.find(t=>t.id===e.ch)??h[0],n=this.M.fabric.clone();n.color=new W(t.color);let r=this.M.fabric.clone();r.color=new W(t.accent);let i=ad(id,{skin:new Fa({color:0xc69c7a,roughness:.7}),shirt:n,pants:r,shoes:this.M.rubber,eyes:new mi({color:1118481}),hair:this.M.rubber}),a=new G(new K(.44,.38,.28),this.M.polymer);a.position.set(0,.38,0),i.joints.spine.add(a);let o=new G(new K(.34,.42,.18),r);o.position.set(0,.36,-.2),i.joints.spine.add(o);let s=new U;s.add(i.root);let c=new si(new qr({map:rf([e.name],`#ffffff`,`rgba(0,0,0,0.5)`,256,64),depthTest:!1,transparent:!0}));c.scale.set(.9,.22,1),c.position.y=2.15,c.renderOrder=50,s.add(c);let l=new si(new qr({color:0xff3333,depthTest:!1}));l.scale.set(.8,.06,1),l.position.y=1.95,l.visible=!1,l.renderOrder=51,s.add(l),this.group.add(s);let u={rig:i,root:s,weapon:null,weaponKey:``,tag:c,bar:l,phase:0,lx:e.x,lz:e.z,speed:0};return this.views.set(e.id,u),u}update(e,t,n,r){let i=new Set;for(let a of e){if(a.id===t)continue;i.add(a.id);let e=this.views.get(a.id)??this.create(a);e.root.visible=a.st!==2&&a.id!==r,e.root.position.set(a.x,a.y,a.z),e.root.rotation.y=a.yaw+Math.PI;let o=Math.hypot(a.x-e.lx,a.z-e.lz)/Math.max(n,1e-4);e.speed+=(Math.min(o,9)-e.speed)*Math.min(1,n*8),e.lx=a.x,e.lz=a.z,e.phase+=n*e.speed*2.2;let s=e.rig.joints;od(e.rig);let c=Math.min(1,e.speed/4)*.7;s.thighL.rotation.x=-Math.sin(e.phase)*c,s.thighR.rotation.x=Math.sin(e.phase)*c,s.kneeL.rotation.x=Math.max(0,Math.sin(e.phase-1))*c*1.4,s.kneeR.rotation.x=Math.max(0,-Math.sin(e.phase-1))*c*1.4,s.shoulderR.rotation.x=-1.35-a.pitch*.8,s.elbowR.rotation.x=-.3,s.shoulderL.rotation.x=-1.2-a.pitch*.8,s.shoulderL.rotation.z=-.5,s.elbowL.rotation.x=-.6,s.neck.rotation.x=-a.pitch*.6,a.crouch&&(s.hips.position.y-=.35,--s.thighL.rotation.x,--s.thighR.rotation.x,s.kneeL.rotation.x+=1.6,s.kneeR.rotation.x+=1.6),a.st===1?(s.hips.position.y=.25,s.spine.rotation.x=-1.2,s.neck.rotation.x=.9,s.thighL.rotation.x=-.2,s.thighR.rotation.x=.1,s.shoulderR.rotation.x=-2.5,e.bar.visible=!0,e.bar.scale.x=.8*Math.max(.02,a.rv>0?a.rv:a.bleed/30),e.bar.material.color.set(a.rv>0?4521830:0xff3333)):e.bar.visible=!1;let l=a.w[a.slot],u=l?l.id+`:`+l.tier:``;if(u!==e.weaponKey&&(e.weaponKey=u,e.weapon&&e.weapon.removeFromParent(),e.weapon=null,l)){let t=df(l.id,this.M,l.tier).group;t.rotation.set(Math.PI/2,Math.PI,0),t.position.set(0,-.32,.05),s.elbowR.add(t),e.weapon=t}}for(let[e,t]of this.views)i.has(e)||(t.root.removeFromParent(),this.views.delete(e))}},vf=new gn;function yf(e,t,n,r,i=0,a=0,o=0){let s=new on().compose(new V(t,n,r),new It().setFromEuler(vf.set(i,a,o)),new V(1,1,1));return e.applyMatrix4(s),e}var Z=(e,t,n,r,i,a,o=0,s=0,c=0)=>yf(new K(e,t,n),r,i,a,o,s,c),bf=(e,t,n,r,i,a,o,s=0,c=0,l=0)=>yf(new $u(e,t,n,2,r),i,a,o,s,c,l),xf=(e,t,n,r,i,a,o,s=0,c=0,l=0)=>yf(new ga(e,t,n,r),i,a,o,s,c,l);function Sf(e,t){let n=[],r=(e,...t)=>t.forEach(t=>n.push({g:t,m:e}));switch(e){case`crates`:r(t.wood,bf(1.3,1,1.3,.03,0,.5,0),bf(.85,.55,.85,.03,.1,1.275,-.05,0,.4,0)),r(t.darkMetal,Z(1.34,.08,1.34,0,.04,0),Z(1.34,.08,1.34,0,.96,0),Z(.08,1,1.34,.63,.5,0),Z(.08,1,1.34,-.63,.5,0));break;case`barrels`:r(t.rust,xf(.3,.3,.92,16,-.3,.46,-.2),xf(.3,.3,.92,16,.32,.46,.05),xf(.3,.3,.92,16,-.05,.46,.42)),r(t.darkMetal,...[-.3,.32,-.05].flatMap((e,t)=>[xf(.31,.31,.04,16,e,.3,[-.2,.05,.42][t]),xf(.31,.31,.04,16,e,.65,[-.2,.05,.42][t])]));break;case`table`:r(t.metal,Z(1.7,.06,.95,0,.78,0),...[[-.78,-.4],[.78,-.4],[-.78,.4],[.78,.4]].map(([e,t])=>Z(.06,.78,.06,e,.39,t))),r(t.polymer,Z(.5,.36,.06,-.3,1,-.2,0,.3,0),Z(.4,.03,.15,-.3,.82,.05)),r(t.paper,Z(.3,.01,.42,.4,.815,.1,0,.4,0));break;case`lockers`:for(let e=-1;e<=1;e++)r(t.metal,bf(.58,1.95,.55,.02,e*.6,.975,0)),r(t.darkMetal,Z(.4,.03,.02,e*.6,1.75,.28),Z(.4,.03,.02,e*.6,1.68,.28),Z(.03,.12,.03,e*.6+.2,1.1,.29));break;case`cabinet`:r(t.metal,bf(.9,1.5,.62,.02,0,.75,0));for(let e=0;e<4;e++)r(t.darkMetal,Z(.8,.02,.02,0,.36*e+.2,.32),Z(.2,.04,.04,0,.36*e+.32,.33));break;case`barricade`:for(let e=0;e<7;e++){let n=e<4?0:1,i=n===0?-.72+e*.48:-.48+(e-4)*.48;r(t.fabric,bf(.5,.25,.5,.1,i,.13+n*.24,0,0,e*.3%.4,0))}r(t.wood,Z(1.9,.2,.05,0,.75,-.2,0,0,.12),Z(1.7,.2,.05,0,.95,-.22,0,0,-.1));break;case`rubble_big`:r(t.concreteProp,Z(1.2,.6,.9,-.2,.3,0,.1,.4,.15),Z(.8,.5,.7,.45,.25,.3,-.2,.9,.1),Z(.6,.35,.6,.1,.75,-.1,.4,.2,.3)),r(t.rust,xf(.02,.02,1.2,4,.3,.8,0,.6,0,.4),xf(.02,.02,1,4,-.4,.7,.2,-.5,0,.8));break;case`shelf`:r(t.hazard,...[[-.93,-.38],[.93,-.38],[-.93,.38],[.93,.38]].map(([e,t])=>Z(.07,2.6,.07,e,1.3,t)));for(let e=0;e<4;e++)r(t.metal,Z(1.95,.05,.85,0,.15+e*.78,0));for(let e=0;e<4;e++)for(let n=0;n<3;n++)(e*3+n)%4!=3&&r(n%2?t.wood:t.paper,bf(.5,.45,.6,.02,-.6+n*.6,.4+e*.78,0,0,(n-1)*.1,0));break;case`pallet_stack`:for(let e=0;e<3;e++)r(t.wood,Z(1.3,.12,1.2,0,.06+e*.14,0,0,e*.08,0));r(t.glass,bf(1.2,.55,1.1,.05,0,.7,0)),r(t.paper,bf(1.12,.5,1.02,.05,0,.7,0));break;case`labtable`:r(t.metal,Z(1.8,.08,.95,0,.9,0),Z(1.7,.75,.85,0,.45,0)),r(t.glass,xf(.07,.07,.25,10,-.5,1.07,.1),xf(.1,.05,.22,10,-.2,1.05,-.15),xf(.06,.06,.3,10,.55,1.09,.2)),r(t.greenGlow,xf(.065,.065,.12,10,-.5,1,.1),xf(.055,.055,.16,10,.55,1.02,.2)),r(t.polymer,Z(.45,.32,.05,.25,1.12,-.3,0,-.2,0));break;case`tube`:r(t.darkMetal,xf(.6,.65,.3,20,0,.15,0),xf(.6,.6,.25,20,0,2.3,0)),r(t.greenGlow,xf(.47,.47,1.6,20,0,1.15,0)),r(t.black,bf(.3,1,.25,.12,0,1.15,0,.1,0,.05),yf(new Ca(.14,10,8),0,1.78,.02)),r(t.glass,xf(.52,.52,1.9,20,0,1.25,0));break;case`gurney`:r(t.metal,Z(1.9,.05,.7,0,.7,0),...[[-.85,-.3],[.85,-.3],[-.85,.3],[.85,.3]].map(([e,t])=>Z(.04,.6,.04,e,.4,t))),r(t.fabric,bf(1.8,.14,.66,.05,0,.8,0),bf(.4,.12,.5,.05,-.7,.92,0)),r(t.rubber,...[[-.85,-.3],[.85,-.3],[-.85,.3],[.85,.3]].map(([e,t])=>xf(.07,.07,.04,10,e,.08,t,Math.PI/2)));break;case`car`:case`burnedcar`:r(e===`car`?t.carPaint:t.burnt,bf(1.9,1.25,1.6,.08,0,.63,0,.03,0,.02),bf(1.6,.5,1.3,.08,.05,1.45,-.05,-.05,.1,.04)),r(t.darkMetal,Z(1.95,.08,1.65,0,.35,0,.04),Z(1.95,.08,1.65,0,.95,0,-.03)),r(t.rubber,xf(.32,.32,.2,14,-.6,.35,.82,Math.PI/2),xf(.32,.32,.2,14,.65,.4,.82,Math.PI/2,0,.3)),r(t.glass,Z(.9,.35,.02,.1,1.45,.61));break;case`tires`:for(let e=0;e<4;e++)r(t.rubber,yf(new wa(.34,.14,8,16),e%2*.04,.14+e*.26,0,Math.PI/2));break;case`toolbench`:r(t.wood,Z(1.9,.08,.8,0,.92,0)),r(t.metal,Z(1.85,.85,.75,0,.45,0),Z(1.9,1,.05,0,1.45,-.38)),r(t.darkMetal,Z(.25,.2,.2,-.6,1.06,.15),Z(.5,.04,.04,.3,1.5,-.33,0,0,.3),Z(.04,.4,.04,.1,1.5,-.33)),r(t.hazard,Z(1.9,.12,.06,0,.8,.38));break;case`deadtree`:r(t.bark,xf(.12,.3,4.8,9,0,2.4,0,.04,0,.03));for(let[e,n,i,a]of[[1.8,.7,.9,1.6],[2.6,-.8,.3,1.3],[3.3,.5,-1.2,1.2],[3.9,-.4,2.2,1],[2.2,.9,-2.4,1]]){let o=new ga(.03,.08,a,6);o.translate(0,a/2,0),yf(o,0,e,0,0,i,n),r(t.bark,o)}break;case`barrier`:r(t.concreteProp,Z(1.9,.25,.62,0,.125,0),Z(1.9,.75,.24,0,.62,0),yf(new ga(.3,.3,1.9,4,1),0,.42,0,0,0,Math.PI/2)),r(t.hazard,Z(1.92,.12,.26,0,.9,0));break;case`lamppost`:r(t.darkMetal,xf(.07,.1,5,8,0,2.5,0),Z(.06,.06,1,0,4.9,.45),Z(.4,.12,.25,0,4.85,.9));break;case`debris`:r(t.concreteProp,Z(.25,.12,.2,0,.06,0,.2,.5,0),Z(.18,.1,.15,.25,.05,.12,0,1,.3),Z(.12,.08,.1,-.2,.04,.2,.5,.2,0)),r(t.paper,Z(.3,.005,.22,.05,.005,-.25,0,.7,0));break;case`papers`:for(let e=0;e<5;e++)r(t.paper,Z(.22,.003,.3,Math.cos(e*2.1)*.35,.003+e*.001,Math.sin(e*2.1)*.3,0,e*1.3,0));break;case`puddle`:case`oil`:r(t.puddle,yf(new ha(e===`oil`?.5:.9,18),0,.012,0,-Math.PI/2).scale(1,1,.7));break;case`chair`:r(t.polymer,Z(.48,.06,.48,0,.48,0),Z(.48,.5,.05,0,.75,-.22,-.1)),r(t.darkMetal,xf(.03,.03,.45,6,0,.23,0),Z(.6,.03,.06,0,.03,0),Z(.06,.03,.6,0,.03,0));break;case`box_small`:r(t.paper,bf(.5,.38,.4,.02,0,.19,0),bf(.35,.3,.3,.02,.05,.53,0,0,.5,0));break;case`pallet`:r(t.wood,Z(1.2,.12,1,0,.06,0));break;case`tire`:r(t.rubber,yf(new wa(.34,.14,8,16),0,.14,0,Math.PI/2));break;case`deadgrass`:for(let e=0;e<6;e++){let t=new xa(.06,.5+e%3*.15);t.translate(0,.25,0),yf(t,Math.cos(e)*.2,0,Math.sin(e*1.7)*.2,.2*Math.sin(e),e*.9,.25*Math.cos(e)),r(wf(),t)}break;default:return[]}return n}var Cf=null;function wf(){return Cf??=new Fa({color:4866600,roughness:1,side:2})}function Tf(e,t){let n=new U;n.name=`props`;let r=new Map;for(let t of e.props)r.has(t.kind)||r.set(t.kind,[]),r.get(t.kind).push(t.id);let i=new Map,a=new on,o=new It,s=new V,c=new V,l=new V(0,1,0),u=new W;for(let[d,f]of r){let r=Sf(d,t);if(!r.length)continue;let p=new Map;for(let e of r)p.has(e.m)||p.set(e.m,[]),p.get(e.m).push(e.g.index?e.g.toNonIndexed():e.g);let m=[];for(let[t,r]of p){r.forEach(e=>{e.attributes.uv||e.setAttribute(`uv`,new wr(new Float32Array(e.attributes.position.count*2),2))});let p=new Li(yd(r.map(e=>{let t=e.clone();for(let e of Object.keys(t.attributes))[`position`,`normal`,`uv`].includes(e)||t.deleteAttribute(e);return t})),t,f.length);p.castShadow=e.props[f[0]].solid,p.receiveShadow=!0,f.forEach((t,n)=>{let r=e.props[t];o.setFromAxisAngle(l,r.rot);let f=d===`deadtree`?.85+r.variant%3*.12:1;s.set(f,f,f),c.set(r.x,r.y,r.z),a.compose(c,o,s),p.setMatrixAt(n,a);let h=.8+r.variant*37%10/25;d===`barrels`?u.setRGB([1,.5,.35,.8][r.variant]*h,[.4,.55,.4,.2][r.variant]*h,[.2,.6,.3,.15][r.variant]*h):d===`car`?u.setRGB([.9,.3,.8,.2][r.variant],[.25,.4,.7,.5][r.variant],[.2,.8,.4,.3][r.variant]):u.setRGB(h,h,h),p.setColorAt(n,u),i.set(t,{meshes:m,index:n})}),p.instanceMatrix.needsUpdate=!0,m.push(p),n.add(p)}}let d=new on().makeScale(0,0,0);return{group:n,hide(t){let n=i.get(t);if(!n)return null;for(let e of n.meshes)e.setMatrixAt(n.index,d),e.instanceMatrix.needsUpdate=!0;let r=e.props[t];return new V(r.x,r.y+r.h/2,r.z)}}}var Ef={name:`CopyShader`,uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`},Df=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error(`THREE.Pass: .render() must be implemented in derived pass.`)}dispose(){}},Of=new Co(-1,1,1,-1,0,1),kf=new class extends Ir{constructor(){super(),this.setAttribute(`position`,new wr([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute(`uv`,new wr([0,2,0,0,2,0],2))}},Af=class{constructor(e){this._mesh=new G(kf,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,Of)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}},jf=class extends Df{constructor(e,t=`tDiffuse`){super(),this.textureID=t,this.uniforms=null,this.material=null,e instanceof Na?(this.uniforms=e.uniforms,this.material=e):e&&(this.uniforms=Aa.clone(e.uniforms),this.material=new Na({name:e.name===void 0?`unspecified`:e.name,defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this._fsQuad=new Af(this.material)}render(e,t,n){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=n.texture),this._fsQuad.material=this.material,this.renderToScreen?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}},Mf=class extends Df{constructor(e,t){super(),this.scene=e,this.camera=t,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,t,n){let r=e.getContext(),i=e.state;i.buffers.color.setMask(!1),i.buffers.depth.setMask(!1),i.buffers.color.setLocked(!0),i.buffers.depth.setLocked(!0);let a,o;this.inverse?(a=0,o=1):(a=1,o=0),i.buffers.stencil.setTest(!0),i.buffers.stencil.setOp(r.REPLACE,r.REPLACE,r.REPLACE),i.buffers.stencil.setFunc(r.ALWAYS,a,0xffffffff),i.buffers.stencil.setClear(o),i.buffers.stencil.setLocked(!0),e.setRenderTarget(n),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(t),this.clear&&e.clear(),e.render(this.scene,this.camera),i.buffers.color.setLocked(!1),i.buffers.depth.setLocked(!1),i.buffers.color.setMask(!0),i.buffers.depth.setMask(!0),i.buffers.stencil.setLocked(!1),i.buffers.stencil.setFunc(r.EQUAL,1,0xffffffff),i.buffers.stencil.setOp(r.KEEP,r.KEEP,r.KEEP),i.buffers.stencil.setLocked(!0)}},Nf=class extends Df{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}},Pf=class{constructor(e,t){if(this.renderer=e,this._pixelRatio=e.getPixelRatio(),t===void 0){let n=e.getSize(new B);this._width=n.width,this._height=n.height,t=new nn(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:re}),t.texture.name=`EffectComposer.rt1`}else this._width=t.width,this._height=t.height;this.renderTarget1=t,this.renderTarget2=t.clone(),this.renderTarget2.texture.name=`EffectComposer.rt2`,this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new jf(Ef),this.copyPass.material.blending=0,this.timer=new ko}swapBuffers(){let e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,t){this.passes.splice(t,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){let t=this.passes.indexOf(e);t!==-1&&this.passes.splice(t,1)}isLastEnabledPass(e){for(let t=e+1;t<this.passes.length;t++)if(this.passes[t].enabled)return!1;return!0}render(e){this.timer.update(),e===void 0&&(e=this.timer.getDelta());let t=this.renderer.getRenderTarget(),n=!1;for(let t=0,r=this.passes.length;t<r;t++){let r=this.passes[t];if(r.enabled!==!1){if(r.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(t),r.render(this.renderer,this.writeBuffer,this.readBuffer,e,n),r.needsSwap){if(n){let t=this.renderer.getContext(),n=this.renderer.state.buffers.stencil;n.setFunc(t.NOTEQUAL,1,0xffffffff),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),n.setFunc(t.EQUAL,1,0xffffffff)}this.swapBuffers()}Mf!==void 0&&(r instanceof Mf?n=!0:r instanceof Nf&&(n=!1))}}this.renderer.setRenderTarget(t)}reset(e){if(e===void 0){let t=this.renderer.getSize(new B);this._pixelRatio=this.renderer.getPixelRatio(),this._width=t.width,this._height=t.height,e=this.renderTarget1.clone(),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,t){this._width=e,this._height=t;let n=this._width*this._pixelRatio,r=this._height*this._pixelRatio;this.renderTarget1.setSize(n,r),this.renderTarget2.setSize(n,r);for(let e=0;e<this.passes.length;e++)this.passes[e].setSize(n,r)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}},Ff=class extends Df{constructor(e,t,n=null,r=null,i=null){super(),this.scene=e,this.camera=t,this.overrideMaterial=n,this.clearColor=r,this.clearAlpha=i,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this.isRenderPass=!0,this._oldClearColor=new W}render(e,t,n){let r=e.autoClear;e.autoClear=!1;let i,a;this.overrideMaterial!==null&&(a=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor,e.getClearAlpha())),this.clearAlpha!==null&&(i=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),this.clearDepth==1&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:n),this.clear===!0&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),this.clearColor!==null&&e.setClearColor(this._oldClearColor),this.clearAlpha!==null&&e.setClearAlpha(i),this.overrideMaterial!==null&&(this.scene.overrideMaterial=a),e.autoClear=r}},If={name:`LuminosityHighPassShader`,uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new W(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`},Lf=class e extends Df{constructor(e,t=1,n,r){super(),this.strength=t,this.radius=n,this.threshold=r,this.resolution=e===void 0?new B(256,256):new B(e.x,e.y),this.clearColor=new W(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let i=Math.round(this.resolution.x/2),a=Math.round(this.resolution.y/2);this.renderTargetBright=new nn(i,a,{type:re,depthBuffer:!1}),this.renderTargetBright.texture.name=`UnrealBloomPass.bright`,this.renderTargetBright.texture.generateMipmaps=!1;for(let e=0;e<this.nMips;e++){let t=new nn(i,a,{type:re,depthBuffer:!1});t.texture.name=`UnrealBloomPass.h`+e,t.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(t);let n=new nn(i,a,{type:re,depthBuffer:!1});n.texture.name=`UnrealBloomPass.v`+e,n.texture.generateMipmaps=!1,this.renderTargetsVertical.push(n),i=Math.round(i/2),a=Math.round(a/2)}let o=If;this.highPassUniforms=Aa.clone(o.uniforms),this.highPassUniforms.luminosityThreshold.value=r,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new Na({uniforms:this.highPassUniforms,vertexShader:o.vertexShader,fragmentShader:o.fragmentShader}),this.separableBlurMaterials=[];let s=[6,10,14,18,22];i=Math.round(this.resolution.x/2),a=Math.round(this.resolution.y/2);for(let e=0;e<this.nMips;e++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(s[e])),this.separableBlurMaterials[e].uniforms.invSize.value=new B(1/i,1/a),i=Math.round(i/2),a=Math.round(a/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=t,this.compositeMaterial.uniforms.bloomRadius.value=.1;let c=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=c,this.bloomTintColors=[new V(1,1,1),new V(1,1,1),new V(1,1,1),new V(1,1,1),new V(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=Aa.clone(Ef.uniforms),this.blendMaterial=new Na({uniforms:this.copyUniforms,vertexShader:Ef.vertexShader,fragmentShader:Ef.fragmentShader,premultipliedAlpha:!0,blending:2,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new W,this._oldClearAlpha=1,this._basic=new mi,this._fsQuad=new Af(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(e,t){let n=Math.round(e/2),r=Math.round(t/2);this.renderTargetBright.setSize(n,r);for(let e=0;e<this.nMips;e++)this.renderTargetsHorizontal[e].setSize(n,r),this.renderTargetsVertical[e].setSize(n,r),this.separableBlurMaterials[e].uniforms.invSize.value=new B(1/n,1/r),n=Math.round(n/2),r=Math.round(r/2)}render(t,n,r,i,a){t.getClearColor(this._oldClearColor),this._oldClearAlpha=t.getClearAlpha();let o=t.autoClear;t.autoClear=!1,t.setClearColor(this.clearColor,0),a&&t.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this._fsQuad.material=this._basic,this._basic.map=r.texture,t.setRenderTarget(null),t.clear(),this._fsQuad.render(t)),this.highPassUniforms.tDiffuse.value=r.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,t.setRenderTarget(this.renderTargetBright),t.clear(),this._fsQuad.render(t);let s=this.renderTargetBright;for(let n=0;n<this.nMips;n++)this._fsQuad.material=this.separableBlurMaterials[n],this.separableBlurMaterials[n].uniforms.colorTexture.value=s.texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionX,t.setRenderTarget(this.renderTargetsHorizontal[n]),t.clear(),this._fsQuad.render(t),this.separableBlurMaterials[n].uniforms.colorTexture.value=this.renderTargetsHorizontal[n].texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionY,t.setRenderTarget(this.renderTargetsVertical[n]),t.clear(),this._fsQuad.render(t),s=this.renderTargetsVertical[n];this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,t.setRenderTarget(this.renderTargetsHorizontal[0]),t.clear(),this._fsQuad.render(t),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,a&&t.state.buffers.stencil.setTest(!0),this.renderToScreen?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(r),this._fsQuad.render(t)),t.setClearColor(this._oldClearColor,this._oldClearAlpha),t.autoClear=o}_getSeparableBlurMaterial(e){let t=[],n=e/3;for(let r=0;r<e;r++)t.push(.39894*Math.exp(-.5*r*r/(n*n))/n);let r=[],i=[];for(let n=1;n<e;n+=2){let a=t[n],o=n+1<e?t[n+1]:0,s=a+o;r.push((n*a+(n+1)*o)/s),i.push(s)}return new Na({defines:{KERNEL_PAIRS:r.length},uniforms:{colorTexture:{value:null},invSize:{value:new B(.5,.5)},direction:{value:new B(.5,.5)},centerWeight:{value:t[0]},gaussianOffsets:{value:r},gaussianWeights:{value:i}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				#include <common>

				varying vec2 vUv;

				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float centerWeight;
				uniform float gaussianOffsets[KERNEL_PAIRS];
				uniform float gaussianWeights[KERNEL_PAIRS];

				void main() {

					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * centerWeight;

					for ( int i = 0; i < KERNEL_PAIRS; i ++ ) {

						vec2 uvOffset = direction * invSize * gaussianOffsets[ i ];
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += ( sample1 + sample2 ) * gaussianWeights[ i ];

					}

					gl_FragColor = vec4( diffuseSum, 1.0 );

				}`})}_getCompositeMaterial(e){return new Na({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				varying vec2 vUv;

				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor( const in float factor ) {

					float mirrorFactor = 1.2 - factor;
					return mix( factor, mirrorFactor, bloomRadius );

				}

				void main() {

					// 3.0 for backwards compatibility with previous alpha-based intensity
					vec3 bloom = 3.0 * bloomStrength * (
						lerpBloomFactor( bloomFactors[ 0 ] ) * bloomTintColors[ 0 ] * texture2D( blurTexture1, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 1 ] ) * bloomTintColors[ 1 ] * texture2D( blurTexture2, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 2 ] ) * bloomTintColors[ 2 ] * texture2D( blurTexture3, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 3 ] ) * bloomTintColors[ 3 ] * texture2D( blurTexture4, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 4 ] ) * bloomTintColors[ 4 ] * texture2D( blurTexture5, vUv ).rgb
					);

					float bloomAlpha = max( bloom.r, max( bloom.g, bloom.b ) );
					gl_FragColor = vec4( bloom, bloomAlpha );

				}`})}};Lf.BlurDirectionX=new B(1,0),Lf.BlurDirectionY=new B(0,1);var Rf={name:`OutputShader`,uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`},zf=class extends Df{constructor(){super(),this.isOutputPass=!0,this.uniforms=Aa.clone(Rf.uniforms),this.material=new Pa({name:Rf.name,uniforms:this.uniforms,vertexShader:Rf.vertexShader,fragmentShader:Rf.fragmentShader}),this._fsQuad=new Af(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,t,n){this.uniforms.tDiffuse.value=n.texture,this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},Ut.getTransfer(this._outputColorSpace)===`srgb`&&(this.material.defines.SRGB_TRANSFER=``),this._toneMapping===1?this.material.defines.LINEAR_TONE_MAPPING=``:this._toneMapping===2?this.material.defines.REINHARD_TONE_MAPPING=``:this._toneMapping===3?this.material.defines.CINEON_TONE_MAPPING=``:this._toneMapping===4?this.material.defines.ACES_FILMIC_TONE_MAPPING=``:this._toneMapping===6?this.material.defines.AGX_TONE_MAPPING=``:this._toneMapping===7?this.material.defines.NEUTRAL_TONE_MAPPING=``:this._toneMapping===5&&(this.material.defines.CUSTOM_TONE_MAPPING=``),this.material.needsUpdate=!0),this.renderToScreen===!0?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}},Bf=new V(0,0,1),Vf=class{M;root=new U;pivot=new U;model=null;modelKey=``;handR;handL;armR;armL;knife;grenade;time=0;bob=0;sway=new B;recoil={z:0,rx:0,rz:0,vz:0,vrx:0};reloadT=-1;reloadDur=1;reloadShell=!1;switchT=1;pendingModel=null;meleeT=-1;throwT=-1;inspectFlash=0;landKick=0;muzzleWorld=new V;sleeveMat;tierLight;constructor(e,t,n){this.M=e,t.add(this.root),this.root.add(this.pivot);let r=h.find(e=>e.id===n)??h[0];this.sleeveMat=e.fabric.clone(),this.sleeveMat.color=new W(r.color);let i=e.polymer,a=()=>{let e=new U,t=new G(td(.07,.09,.1,.02),i),n=new G(td(.065,.05,.06,.015),i);n.position.set(0,-.02,-.06);let r=new G(td(.025,.025,.06,.01),i);return r.position.set(.035,.015,-.03),e.add(t,n,r),e};this.handR=a(),this.handL=a();let o=new K(.085,.085,1);o.translate(0,0,.5),this.armR=new G(o,this.sleeveMat),this.armL=new G(o,this.sleeveMat),this.root.add(this.handR,this.handL,this.armR,this.armL),this.knife=new U;let s=new G(new K(.012,.035,.24),new Fa({color:0xbfc4c8,metalness:1,roughness:.25}));s.position.z=-.15;let c=new G(td(.025,.035,.1,.01),e.polymer);this.knife.add(s,c),this.knife.visible=!1,this.root.add(this.knife),this.grenade=new G(new Ca(.045,12,10),e.darkMetal),this.grenade.visible=!1,this.root.add(this.grenade),this.tierLight=new So(0xffffff,0,1.2,2),this.tierLight.layers.set(1),this.root.add(this.tierLight),this.root.traverse(e=>e.layers.set(1))}setLayers(e){e.traverse(e=>{e.layers.set(1),e.frustumCulled=!1,e.isMesh&&(e.castShadow=!1)})}setWeapon(e,t){let n=e?e+`:`+t:``;n!==this.modelKey&&(this.modelKey=n,this.model&&this.pivot.remove(this.model.group),this.model=null,e&&(this.model=df(e,this.M,t),this.setLayers(this.model.group),this.pivot.add(this.model.group),this.tierLight.color.setHex(ku[t]),this.tierLight.intensity=t>=2?.6+t*.4:0))}switchTo(e,t){((e?e+`:`+t:``)!==this.modelKey||this.pendingModel)&&(this.pendingModel={id:e??``,tier:t},this.switchT=0,this.reloadT=-1)}get currentKey(){return this.pendingModel?this.pendingModel.id+`:`+this.pendingModel.tier:this.modelKey}fire(e){let t=e*.012;this.recoil.vz+=1.4+t*30,this.recoil.vrx+=2+e*.9,this.recoil.rz+=(Math.random()-.5)*.04*e,this.model?.slide&&(this.model.slide.position.z=.04),this.model?.pump&&(this.model.pump.userData.kick=1)}reload(e,t){this.reloadT=0,this.reloadDur=e,this.reloadShell=t}cancelReload(){this.reloadT=-1}melee(){this.meleeT=0}throwGrenade(){this.throwT=0}land(e){this.landKick=Math.min(.08,e*.008)}get busy(){return this.switchT<1||this.meleeT>=0||this.throwT>=0}update(e,t){this.time+=e;let n=t.ads;this.switchT<1&&(this.switchT=Math.min(1,this.switchT+e/.5),this.switchT>=.5&&this.pendingModel&&(this.setWeapon(this.pendingModel.id||null,this.pendingModel.tier),this.pendingModel=null));let r=this.switchT<1?Math.sin(this.switchT*Math.PI):0,i=t.grounded?Math.min(1,t.speed/4.5):0;this.bob+=e*(t.sprint?13:9)*i;let a=(1-n*.85)*i,o=Math.sin(this.bob)*.012*a*(t.sprint?2:1),s=-Math.abs(Math.cos(this.bob))*.01*a*(t.sprint?2:1);this.sway.x+=(-t.lookDX*6e-4-this.sway.x)*Math.min(1,e*10),this.sway.y+=(t.lookDY*6e-4-this.sway.y)*Math.min(1,e*10),this.sway.clampLength(0,.05);let c=this.recoil;if(c.vz+=(-c.z*160-c.vz*18)*e,c.z+=c.vz*e,c.vrx+=(-c.rx*140-c.vrx*16)*e,c.rx+=c.vrx*e*.02,c.rz*=Math.exp(-e*10),this.landKick*=Math.exp(-e*8),this.model?.slide&&(this.model.slide.position.z*=Math.exp(-e*30)),this.model?.pump){let t=this.model.pump.userData.kick??0;this.model.pump.userData.kick=Math.max(0,t-e*3),this.model.pump.position.z=Math.sin(Math.min(1,(1-t)*1.2)*Math.PI)*.08*(t>0)}let l=this.model,u=l?l.sightY:.05,d=new V(.17,-.19,-.38),f=new V(0,-u,-.3+(l&&Tu[this.modelKey.split(`:`)[0]]?.scope?.05:0)),p=d.clone().lerp(f,n),m=0,h=0,g=0;t.sprint&&n<.1&&(p.add(new V(-.06,-.04,.02)),m=-.35,h=.75,g=.25),t.downed&&(p.add(new V(-.02,-.03,.04)),g=.35),p.x+=o+this.sway.x,p.y+=s+this.sway.y-this.landKick-r*.35,p.z+=c.z*.6,m+=c.rx*(1-n*.6)-r*1.2,g+=c.rz;let _=0,v=0;if(this.reloadT>=0){this.reloadT+=e/this.reloadDur;let t=this.reloadT;if(t>=1)this.reloadT=-1;else if(this.reloadShell){let e=Math.sin(t*Math.PI);g+=e*.4,m+=e*.2,p.y-=e*.04,v=Math.abs(Math.sin(t*Math.PI*Math.max(1,this.reloadDur/.45)))*e}else{let e=Math.sin(Math.min(1,t*1.25)*Math.PI);g+=e*.55,m+=e*.25,p.y-=e*.05,p.x-=e*.03,t>.18&&t<.42?_=-((t-.18)/.24)*.35:t>=.42&&t<.72&&(_=-.35+(t-.42)/.3*.35),v=+(t>.15&&t<.78),t>.82&&t<.95&&(m-=Math.sin((t-.82)/.13*Math.PI)*.15)}}let y=0;this.meleeT>=0&&(this.meleeT+=e/.45,y=Math.sin(Math.min(1,this.meleeT)*Math.PI),this.meleeT>=1&&(this.meleeT=-1),p.x+=y*.12,p.y-=y*.12,g-=y*.6);let b=0;this.throwT>=0&&(this.throwT+=e/.6,b=Math.sin(Math.min(1,this.throwT)*Math.PI),this.throwT>=1&&(this.throwT=-1),p.y-=b*.15,m-=b*.4),this.pivot.position.copy(p),this.pivot.rotation.set(m,h,g),l&&l.mag&&(l.mag.userData.base===void 0&&(l.mag.userData.base=l.mag.position.y),l.mag.position.y=l.mag.userData.base+_);for(let e of l?.glow??[])e.scale.setScalar(1+Math.sin(this.time*8)*.06);this.pivot.updateMatrix();let x=l?l.grip.clone().applyMatrix4(this.pivot.matrix):p.clone(),S=l?l.fore.clone().applyMatrix4(this.pivot.matrix):p.clone();if(v>0&&l){let e=(l.mag?l.mag.position.clone():l.fore.clone()).add(new V(0,-.06,0)).applyMatrix4(this.pivot.matrix);S=S.lerp(e,Math.min(1,v))}(t.downed||l&&Tu[this.modelKey.split(`:`)[0]]?.category===`pistol`)&&(S=x.clone().add(new V(-.035,-.01,.02))),this.handR.position.copy(x),this.handR.rotation.copy(this.pivot.rotation),this.handL.position.copy(S),this.handL.rotation.set(this.pivot.rotation.x+.3,this.pivot.rotation.y,this.pivot.rotation.z-.6),this.placeArm(this.armR,x.clone().add(new V(0,-.02,.04)),new V(.32,-.42,.28)),this.placeArm(this.armL,S.clone().add(new V(0,-.02,.03)),new V(-.28,-.45,.25));let C=n>.95&&!!(l&&Tu[this.modelKey.split(`:`)[0]]?.scope);if(this.pivot.visible=!C,this.handR.visible=this.handL.visible=this.armR.visible=this.armL.visible=!C,this.knife.visible=this.meleeT>=0,this.knife.visible){let e=Math.min(1,this.meleeT);this.knife.position.set(.25-e*.4,-.12+Math.sin(e*Math.PI)*.05,-.35-Math.sin(e*Math.PI)*.1),this.knife.rotation.set(0,.8-e*1.6,-.5),this.handL.position.copy(this.knife.position).add(new V(0,-.01,.05)),this.placeArm(this.armL,this.handL.position.clone(),new V(.1,-.45,.25))}if(this.grenade.visible=this.throwT>=0&&this.throwT<.55,this.grenade.visible){let e=this.throwT;this.grenade.position.set(-.15,-.15+e*.3,-.3-e*.2),this.handL.position.copy(this.grenade.position).add(new V(0,-.04,.02)),this.placeArm(this.armL,this.handL.position.clone(),new V(-.28,-.45,.25))}l&&(l.muzzle.updateWorldMatrix(!0,!1),l.muzzle.getWorldPosition(this.muzzleWorld),this.tierLight.position.copy(l.muzzle.position).applyMatrix4(this.pivot.matrix).add(new V(0,.05,.15))),this.inspectFlash}placeArm(e,t,n){e.position.copy(t);let r=n.clone().sub(t),i=r.length();e.scale.set(1,1,i),e.quaternion.setFromUnitVectors(Bf,r.divideScalar(i||1))}},Hf=class extends Df{scene;camera;constructor(e,t){super(),this.scene=e,this.camera=t,this.needsSwap=!1}render(e,t,n){let r=this.scene.fog,i=this.scene.background;this.scene.fog=null,this.scene.background=null;let a=e.autoClear;e.autoClear=!1,e.setRenderTarget(this.renderToScreen?null:n),e.clearDepth(),e.render(this.scene,this.camera),e.autoClear=a,this.scene.fog=r,this.scene.background=i}},Uf={uniforms:{tDiffuse:{value:null},time:{value:0},damage:{value:0},downed:{value:0},flash:{value:0},tint:{value:new W(1,1,1)},vignette:{value:.9},grain:{value:.05},aberration:{value:.0015}},vertexShader:`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,fragmentShader:`
    uniform sampler2D tDiffuse; uniform float time, damage, downed, flash, vignette, grain, aberration; uniform vec3 tint;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*7.31) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5;
      float r2 = dot(c,c);
      float ab = aberration * (1.0 + damage * 4.0 + downed * 3.0);
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + c * ab * 4.0).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - c * ab * 4.0).b;
      // gentle filmic contrast + cool shadows / warm highlights split toning
      float l = dot(col, vec3(0.2126,0.7152,0.0722));
      col = mix(col, col * vec3(0.92,1.0,1.1), smoothstep(0.25,0.0,l) * 0.5);
      col *= tint;
      // desaturate when downed
      col = mix(col, vec3(l) * vec3(1.0,0.75,0.7), downed * 0.75);
      // damage: red pulsing vignette
      float edge = smoothstep(0.15, 0.55, r2 * 2.0);
      col = mix(col, col * vec3(1.4,0.25,0.2) + vec3(0.12,0.0,0.0), edge * damage);
      col *= 1.0 - vignette * smoothstep(0.1, 0.65, r2 * 1.6) * 0.75;
      col += flash;
      col += (hash(vUv * 913.0) - 0.5) * grain * (0.6 + l);
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }`},Wf=class{renderer;scene=new Hn;camera;vmCamera;fog;flashlight;ambient;composer;bloom;grade;dust;dustPos;fogTarget={color:new W(1053722),density:.04};sky=null;baseFov=80;quality;constructor(e,t){this.quality=t.quality;let n=new eu({canvas:e,antialias:!1,powerPreference:`high-performance`,stencil:!1});n.outputColorSpace=ot,n.toneMapping=4,n.toneMappingExposure=1.15,n.shadowMap.enabled=t.quality>=2,n.shadowMap.type=2,n.shadowMap.autoUpdate=!1,this.renderer=n,this.baseFov=t.fov,this.camera=new vo(t.fov,1,.05,220),this.camera.layers.set(0),this.vmCamera=new vo(58,1,.01,10),this.vmCamera.layers.set(1),this.scene.add(this.camera,this.vmCamera),this.fog=new Vn(1053722,.04),this.scene.fog=this.fog,this.scene.background=new W(658448),this.ambient=new ao(8029846,3024932,.85),this.ambient.layers.enableAll(),this.scene.add(this.ambient);let r=new bo(0xfff1dc,0,32,.62,.6,1.5);r.layers.set(0),r.castShadow=t.quality>=2,r.shadow.mapSize.set(1024,1024),r.shadow.camera.near=.3,r.shadow.camera.far=30,r.shadow.bias=-5e-4,r.shadow.normalBias=.03,this.scene.add(r,r.target),this.flashlight=r;let i=t.quality===0?250:700;this.dustPos=new Float32Array(i*3);for(let e=0;e<i*3;e++)this.dustPos[e]=(Math.random()-.5)*16;let a=new Ir;a.setAttribute(`position`,new xr(this.dustPos,3).setUsage(ft));let o=document.createElement(`canvas`);o.width=o.height=32;let s=o.getContext(`2d`),c=s.createRadialGradient(16,16,0,16,16,16);c.addColorStop(0,`rgba(255,255,255,1)`),c.addColorStop(1,`rgba(255,255,255,0)`),s.fillStyle=c,s.fillRect(0,0,32,32),this.dust=new ca(a,new ra({size:.035,map:new da(o),transparent:!0,opacity:.45,depthWrite:!1,blending:2,color:0xd8cdb8,sizeAttenuation:!0})),this.dust.frustumCulled=!1,this.scene.add(this.dust);let l=new nn(1,1,{type:re,samples:t.quality>=2?4:0});this.composer=new Pf(n,l),this.composer.addPass(new Ff(this.scene,this.camera)),this.composer.addPass(new Hf(this.scene,this.vmCamera)),this.bloom=new Lf(new B(256,256),.6,.55,.82),this.bloom.enabled=t.quality>=1,this.composer.addPass(this.bloom),this.grade=new jf(Uf),this.composer.addPass(this.grade),this.composer.addPass(new zf),this.resize(),window.addEventListener(`resize`,this.resize)}resize=()=>{let e=window.innerWidth,t=window.innerHeight,n=window.devicePixelRatio||1,r=this.quality===0?Math.min(n,1)*.7:this.quality===1?Math.min(n,1.25):Math.min(n,1.75);this.renderer.setPixelRatio(r),this.renderer.setSize(e,t,!1),this.composer.setPixelRatio(r),this.composer.setSize(e,t),this.camera.aspect=this.vmCamera.aspect=e/t,this.camera.updateProjectionMatrix(),this.vmCamera.updateProjectionMatrix(),this.bloom.resolution.set(e/2,t/2)};addSky(e,t){let n=new G(new Ca(160,32,16),new mi({map:e,side:1,fog:!1,depthWrite:!1}));n.position.copy(t),n.renderOrder=-10,this.scene.add(n),this.sky=n}setFogTarget(e,t){this.fogTarget.color.copy(e),this.fogTarget.density=t}updateAtmosphere(e,t){let n=Math.min(1,e*1.5);this.fog.color.lerp(this.fogTarget.color,n),this.fog.density+=(this.fogTarget.density-this.fog.density)*n,this.scene.background.copy(this.fog.color);let r=this.camera.position,i=this.dustPos;for(let e=0;e<i.length;e+=3){i[e]+=Math.sin(t*.3+e)*.002,i[e+1]-=.004+e%7*4e-4,i[e+2]+=Math.cos(t*.25+e*.7)*.002;for(let t=0;t<3;t++){let n=t===0?r.x:t===1?r.y:r.z,a=i[e+t]-n;a>8?a-=16:a<-8&&(a+=16),i[e+t]=n+a}}this.dust.geometry.attributes.position.needsUpdate=!0,this.sky&&this.sky.position.set(r.x,0,r.z)}setFov(e){this.baseFov=e}syncViewmodelCamera(){this.vmCamera.position.copy(this.camera.position),this.vmCamera.quaternion.copy(this.camera.quaternion),this.vmCamera.updateMatrixWorld()}render(e){this.syncViewmodelCamera();let t=this.flashlight;t.position.copy(this.camera.position).add(new V(.25,-.2,0).applyQuaternion(this.camera.quaternion)),t.target.position.copy(this.camera.position).add(new V(0,0,-10).applyQuaternion(this.camera.quaternion)),t.target.updateMatrixWorld(),this.renderer.shadowMap.enabled&&(this.renderer.shadowMap.needsUpdate=!0),this.grade.uniforms.time.value=e%100,this.composer.render()}dispose(){window.removeEventListener(`resize`,this.resize),this.composer.dispose(),this.renderer.dispose()}};function Q(e,t=``,n,r){let i=document.createElement(e);return t&&(i.className=t),r!==void 0&&(i.textContent=r),n?.appendChild(i),i}var Gf=e=>`#`+e.toString(16).padStart(6,`0`);function Kf(e,t=34){let n=document.createElement(`canvas`);n.width=n.height=t*2,n.style.width=n.style.height=t+`px`;let r=n.getContext(`2d`),i=tu[e];return r.translate(t,t),r.fillStyle=`rgba(10,10,12,0.85)`,r.strokeStyle=i.css,r.lineWidth=4,r.beginPath(),r.roundRect(-t+3,-t+3,t*2-6,t*2-6,10),r.fill(),r.stroke(),r.shadowColor=i.css,r.shadowBlur=10,nf(r,nu.indexOf(e),i.css,t*.62),n}var qf=class{root;roundEl;leftEl;pointsEl;popups;hpFill;hpGhost;hpText;perksEl;upsEl;grenEl;weaponEl;ammoEl;reserveEl;reloadEl;reloadFill;slotsEl;teamEl;cross;hit;prompt;hold;holdFill;dmgDirs;banner;feed;buffs;center;choices;scope;fpsEl;bossBar;bossFill;hitT=0;bannerT=0;lastPerks=``;lastUps=``;lastTeam=``;lastRound=-1;lastPts=-1;ghostHp=1;choiceKey=``;onPick=null;constructor(e){this.root=Q(`div`,`hud`,e);let t=Q(`div`,`hud-tl`,this.root);this.roundEl=Q(`div`,`hud-round`,t,``),this.leftEl=Q(`div`,`hud-left`,t,``),this.teamEl=Q(`div`,`hud-team`,this.root);let n=Q(`div`,`hud-tr`,this.root);this.pointsEl=Q(`div`,`hud-points`,n,`0`),this.popups=Q(`div`,`hud-popups`,n),this.buffs=Q(`div`,`hud-buffs`,n),this.fpsEl=Q(`div`,`hud-fps`,this.root);let r=Q(`div`,`hud-bl`,this.root);this.perksEl=Q(`div`,`hud-perks`,r);let i=Q(`div`,`hud-hp`,r);this.hpGhost=Q(`div`,`hud-hp-ghost`,i),this.hpFill=Q(`div`,`hud-hp-fill`,i),this.hpText=Q(`div`,`hud-hp-text`,i),this.upsEl=Q(`div`,`hud-ups`,r);let a=Q(`div`,`hud-br`,this.root);this.slotsEl=Q(`div`,`hud-slots`,a),this.weaponEl=Q(`div`,`hud-weapon`,a);let o=Q(`div`,`hud-ammo`,a);this.ammoEl=Q(`span`,`hud-mag`,o,`0`),this.reserveEl=Q(`span`,`hud-reserve`,o,`/ 0`),this.grenEl=Q(`div`,`hud-gren`,a),this.reloadEl=Q(`div`,`hud-reload`,this.root),Q(`span`,``,this.reloadEl,`RECARREGANDO`);let s=Q(`div`,`hud-reload-bar`,this.reloadEl);this.reloadFill=Q(`div`,``,s),this.cross=Q(`div`,`hud-cross`,this.root);for(let e of[`t`,`b`,`l`,`r`])Q(`i`,`c-`+e,this.cross);Q(`b`,`c-dot`,this.cross),this.hit=Q(`div`,`hud-hit`,this.root);for(let e=0;e<4;e++)Q(`i`,``,this.hit);this.prompt=Q(`div`,`hud-prompt`,this.root),this.hold=Q(`div`,`hud-hold`,this.root),this.holdFill=Q(`div`,``,this.hold),this.dmgDirs=Q(`div`,`hud-dmg`,this.root),this.banner=Q(`div`,`hud-banner`,this.root),this.feed=Q(`div`,`hud-feed`,this.root),this.center=Q(`div`,`hud-center`,this.root),this.choices=Q(`div`,`hud-choices`,this.root),this.scope=Q(`div`,`hud-scope`,this.root),this.bossBar=Q(`div`,`hud-boss`,this.root),Q(`div`,`hud-boss-name`,this.bossBar,`COLOSSO DA CARNE`);let c=Q(`div`,`hud-boss-track`,this.bossBar);this.bossFill=Q(`div`,``,c)}show(e){this.root.style.display=e?``:`none`}hitmarker(e,t){this.hitT=.22,this.hit.className=`hud-hit on`+(e?` head`:``)+(t?` kill`:``)}addPoints(e){let t=Q(`div`,`pop`+(e<0?` neg`:``),this.popups,(e>0?`+`:``)+e);for(t.style.setProperty(`--dx`,(Math.random()*30-10).toFixed(0)+`px`),setTimeout(()=>t.remove(),1100);this.popups.childElementCount>8;)this.popups.firstElementChild?.remove()}damageFrom(e){let t=Q(`div`,`dir`,this.dmgDirs);t.style.transform=`translate(-50%,-50%) rotate(${e}rad)`,setTimeout(()=>t.remove(),900)}showBanner(e,t=``,n=`#c22b22`,r=3.2){this.banner.innerHTML=``,Q(`div`,`b-main`,this.banner,e).style.color=n,t&&Q(`div`,`b-sub`,this.banner,t),this.banner.classList.remove(`on`),this.banner.offsetWidth,this.banner.classList.add(`on`),this.bannerT=r}message(e,t=`#e8e2d0`){let n=Q(`div`,`msg`,this.feed,e);for(n.style.color=t,setTimeout(()=>n.remove(),4500);this.feed.childElementCount>5;)this.feed.firstElementChild?.remove()}renderTeam(e,t){let n=e.players.filter(e=>e.id!==t),r=n.map(e=>`${e.id}:${e.hp}:${e.maxHp}:${e.st}:${e.pts}:${e.conn}:${Math.ceil(e.bleed)}:${e.kills}`).join(`|`)+e.eco;if(r!==this.lastTeam){this.lastTeam=r,this.teamEl.innerHTML=``;for(let t of n){let n=h.find(e=>e.id===t.ch)??h[0],r=Q(`div`,`tm`+(t.st===1?` downed`:t.st===2?` dead`:``)+(t.conn?``:` dc`),this.teamEl),i=Q(`div`,`tm-badge`,r,n.name[0]);i.style.background=Gf(n.color);let a=Q(`div`,`tm-info`,r),o=Q(`div`,`tm-top`,a);Q(`span`,`tm-name`,o,t.name),Q(`span`,`tm-pts`,o,e.eco===`shared`?`${t.kills} abates`:`${t.pts}`);let s=Q(`div`,``,Q(`div`,`tm-bar`,a));s.style.width=(t.st===Jf?t.hp/t.maxHp*100:t.st===1?t.bleed/30*100:0)+`%`,t.st===1?Q(`div`,`tm-state`,a,`CAÍDO — ${Math.ceil(t.bleed)}s`):t.st===2?Q(`div`,`tm-state`,a,`MORTO — volta na próxima rodada`):t.conn||Q(`div`,`tm-state`,a,`desconectado`)}}}renderChoices(e){let t=e.choice?e.choice.join(`,`):``;if(t===this.choiceKey||(this.choiceKey=t,this.choices.innerHTML=``,this.choices.classList.toggle(`on`,!!e.choice),!e.choice))return;Q(`div`,`ch-title`,this.choices,`ESCOLHA UMA MUTAÇÃO`),Q(`div`,`ch-sub`,this.choices,`Pressione 1, 2 ou 3 (ou clique) — efeitos acumulam`);let n=Q(`div`,`ch-row`,this.choices);e.choice.forEach((t,r)=>{let i=bu[t];if(!i)return;let a=Q(`button`,`ch-card`,n);a.style.setProperty(`--rc`,Cu[i.rarity]),Q(`div`,`ch-key`,a,String(r+1)),Q(`div`,`ch-rarity`,a,wu[i.rarity]),Q(`div`,`ch-name`,a,i.name),Q(`div`,`ch-desc`,a,i.desc);let o=e.up[t]??0;Q(`div`,`ch-stack`,a,`Nível ${o} → ${o+1} (máx. ${i.max})`),a.onclick=()=>this.onPick?.(r)})}update(e,t,n,r,i){t.round!==this.lastRound&&(this.lastRound=t.round,this.roundEl.textContent=t.round>0?String(t.round):``,this.roundEl.classList.remove(`pulse`),this.roundEl.offsetWidth,this.roundEl.classList.add(`pulse`)),this.leftEl.textContent=t.phase===1?`${t.left} restantes`:t.phase===0?`Preparar`:t.phase===2?`Intervalo`:``,this.renderTeam(t,r);let a=t.enemies.find(e=>e[1]===5);this.bossBar.classList.toggle(`on`,!!a),a&&(this.bossFill.style.width=a[6]/10+`%`);let o=``;t.phase===0?o=`A infecção chega em ${Math.ceil(t.phaseT)}`:t.phase===2&&(o=`Próxima rodada em ${Math.ceil(t.phaseT)}`),i.spectating&&(o=`Espectando ${i.spectating} — você volta na próxima rodada`),n&&n.st===1&&(o=n.rv>0?`SENDO REANIMADO...`:`INCAPACITADO — sangrando: ${Math.ceil(n.bleed)}s`),this.center.textContent=o,this.center.classList.toggle(`on`,!!o),this.center.classList.toggle(`red`,!!n&&n.st===1);let s=[];t.buffs.double>0&&s.push(`<span class="buff dbl">PONTOS 2X <b>${Math.ceil(t.buffs.double)}</b></span>`),t.buffs.insta>0&&s.push(`<span class="buff insta">MORTE INSTANTÂNEA <b>${Math.ceil(t.buffs.insta)}</b></span>`);let c=s.join(``);if(this.buffs.innerHTML!==c&&(this.buffs.innerHTML=c),this.fpsEl.style.display=i.showFps?``:`none`,i.showFps&&(this.fpsEl.textContent=`${i.fps.toFixed(0)} FPS${i.ping?` · ${i.ping.toFixed(0)} ms`:``}`),this.bannerT>0&&(this.bannerT-=e,this.bannerT<=0&&this.banner.classList.remove(`on`)),this.hitT>0&&(this.hitT-=e,this.hitT<=0&&(this.hit.className=`hud-hit`)),!n)return;n.pts!==this.lastPts&&(this.lastPts=n.pts,this.pointsEl.textContent=n.pts.toLocaleString(`pt-BR`));let l=Math.max(0,n.hp/n.maxHp);this.hpFill.style.width=l*100+`%`,this.ghostHp=Math.max(l,this.ghostHp-e*.4),this.hpGhost.style.width=this.ghostHp*100+`%`,this.hpFill.classList.toggle(`low`,l<.35),this.hpText.textContent=`${Math.max(0,n.hp)}`;let u=n.perks.join(`,`);if(u!==this.lastPerks){this.lastPerks=u,this.perksEl.innerHTML=``;for(let e of n.perks)if(tu[e]){let t=Kf(e,30);t.title=tu[e].name,this.perksEl.appendChild(t)}}let d=JSON.stringify(n.up)+n.picks;if(d!==this.lastUps){this.lastUps=d,this.upsEl.innerHTML=``;for(let[e,t]of Object.entries(n.up)){let n=bu[e];if(!n||!t)continue;let r=Q(`span`,`up`,this.upsEl,`${n.name}${t>1?` ×`+t:``}`);r.style.borderColor=Cu[n.rarity]}}let f=n.w[n.slot];if(f){let e=Tu[f.id];this.weaponEl.textContent=Au(f.id,f.tier),this.weaponEl.style.color=f.tier>0?Gf(ku[f.tier]):Cu[e?.rarity??`common`],this.ammoEl.textContent=String(i.ammoMag),this.ammoEl.classList.toggle(`low`,i.ammoMag<=Math.ceil((e?.mag??10)*.25)),this.reserveEl.textContent=`/ `+i.reserve}else this.weaponEl.textContent=``,this.ammoEl.textContent=``,this.reserveEl.textContent=``;let p=n.w.map((e,t)=>`<span class="${t===n.slot?`on`:``}">${t+1} ${Au(e.id,e.tier)}</span>`).join(``);this.slotsEl.innerHTML!==p&&(this.slotsEl.innerHTML=p);let m=`◆ ${n.gren}  <small>G</small>`;this.grenEl.innerHTML!==m&&(this.grenEl.innerHTML=m),this.reloadEl.classList.toggle(`on`,i.reloading>=0),i.reloading>=0&&(this.reloadFill.style.width=i.reloading*100+`%`),f&&i.ammoMag===0&&i.reserve===0&&i.reloading<0&&this.reloadEl.classList.add(`on`);let h=6+i.spread;this.cross.style.setProperty(`--gap`,h.toFixed(1)+`px`),this.cross.style.opacity=String(Math.max(0,1-i.ads*1.6)),this.cross.style.display=n.st===2?`none`:``,this.scope.classList.toggle(`on`,i.scoped),i.prompt?(this.prompt.innerHTML=i.prompt,this.prompt.classList.add(`on`),this.prompt.classList.toggle(`poor`,!i.canAfford)):this.prompt.classList.remove(`on`),this.hold.classList.toggle(`on`,i.holdProgress>0),this.holdFill.style.width=i.holdProgress*100+`%`,this.renderChoices(n)}},Jf=0,Yf=class{el;down=new Set;pressed=new Set;mouseDX=0;mouseDY=0;lmb=!1;rmb=!1;lmbPressed=!1;rmbPressed=!1;wheel=0;locked=!1;onLockChange=null;constructor(e){this.el=e,window.addEventListener(`keydown`,this.kd),window.addEventListener(`keyup`,this.ku),window.addEventListener(`mousedown`,this.md),window.addEventListener(`mouseup`,this.mu),window.addEventListener(`mousemove`,this.mm),window.addEventListener(`wheel`,this.wh,{passive:!0}),window.addEventListener(`blur`,this.blur),document.addEventListener(`pointerlockchange`,this.plc),window.addEventListener(`contextmenu`,this.cm)}kd=e=>{e.target?.tagName!==`INPUT`&&(e.repeat||this.pressed.add(e.code),this.down.add(e.code),this.locked&&(e.code===`Space`||e.code.startsWith(`Control`)||e.code===`Tab`||e.code.startsWith(`Alt`))&&e.preventDefault())};ku=e=>{this.down.delete(e.code)};md=e=>{this.locked&&(e.button===0&&(this.lmb=!0,this.lmbPressed=!0),e.button===2&&(this.rmb=!0,this.rmbPressed=!0))};mu=e=>{e.button===0&&(this.lmb=!1),e.button===2&&(this.rmb=!1)};mm=e=>{this.locked&&(Math.abs(e.movementX)>400||Math.abs(e.movementY)>400||(this.mouseDX+=e.movementX,this.mouseDY+=e.movementY))};wh=e=>{this.locked&&(this.wheel+=Math.sign(e.deltaY))};blur=()=>{this.down.clear(),this.lmb=this.rmb=!1};cm=e=>{this.locked&&e.preventDefault()};plc=()=>{this.locked=document.pointerLockElement===this.el,this.locked||(this.lmb=this.rmb=!1,this.down.clear()),this.onLockChange?.(this.locked)};lock(){let e=this.el.requestPointerLock?.();e&&typeof e.catch==`function`&&e.catch(()=>{})}unlock(){document.pointerLockElement&&document.exitPointerLock()}wasPressed(e){return this.pressed.has(e)}get firePressed(){return this.lmbPressed}get adsPressed(){return this.rmbPressed}endFrame(){this.pressed.clear(),this.lmbPressed=this.rmbPressed=!1,this.mouseDX=this.mouseDY=0,this.wheel=0}dispose(){window.removeEventListener(`keydown`,this.kd),window.removeEventListener(`keyup`,this.ku),window.removeEventListener(`mousedown`,this.md),window.removeEventListener(`mouseup`,this.mu),window.removeEventListener(`mousemove`,this.mm),window.removeEventListener(`wheel`,this.wh),window.removeEventListener(`blur`,this.blur),document.removeEventListener(`pointerlockchange`,this.plc),window.removeEventListener(`contextmenu`,this.cm)}},Xf=class{world;x=0;y=0;z=0;vx=0;vz=0;vy=0;yaw=0;pitch=0;grounded=!0;crouching=!1;sprinting=!1;eye=i;stepSmooth=0;bobPhase=0;bobAmount=0;stepDist=0;onFootstep=null;onLand=null;constructor(e){this.world=e}teleport(e,t,n){this.x=e,this.y=t,this.z=n,this.vx=this.vz=this.vy=0,this.stepSmooth=0}get speed(){return Math.hypot(this.vx,this.vz)}update(e,p){let m=this.world;if(p.crouch||p.downed)this.crouching=!0;else if(this.crouching){let e=m.ceilAt(this.x,this.z);(e<=0||e-this.y>1.8)&&(this.crouching=!1)}let h=Math.abs(p.fwd)+Math.abs(p.right)>.01;this.sprinting=p.sprint&&h&&p.fwd>.2&&!this.crouching&&!p.ads&&!p.downed&&!p.frozen;let g=p.downed?d:this.crouching?u:this.sprinting?7:l;p.ads&&!p.downed&&(g*=f),g*=p.speedMult*p.weaponMoveMult,p.frozen&&(g=0);let _=p.fwd,v=p.right,y=Math.hypot(_,v);y>1&&(_/=y,v/=y);let b=Math.sin(this.yaw),x=Math.cos(this.yaw),S=(-b*_+x*v)*g,C=(-x*_-b*v)*g,w=this.grounded?14:2.5,T=Math.min(1,w*e);this.vx+=(S-this.vx)*T,this.vz+=(C-this.vz)*T,p.jump&&this.grounded&&!this.crouching&&!p.downed&&!p.frozen&&(this.vy=c,this.grounded=!1),this.vy-=22*e;let E=this.crouching?r:n,D=this.y,O=Math.max(1,Math.ceil(Math.hypot(this.vx,this.vz)*e/.25)),k={x:this.x,y:this.y,z:this.z};for(let n=0;n<O;n++)k.x+=this.vx*e/O,k.z+=this.vz*e/O,m.collide(k,t,E,s);k.y+=this.vy*e;let A=m.groundAt(k.x,k.z,D,t,s),j=this.grounded;k.y<=A?(!j&&this.vy<-4&&this.onLand?.(-this.vy),j&&A>D+.02&&(this.stepSmooth-=A-D),k.y=A,this.vy=0,this.grounded=!0):j&&this.vy<=0&&k.y-A<.55&&k.y-A>.001?(this.stepSmooth+=k.y-A,k.y=A,this.vy=0,this.grounded=!0):this.grounded=!1;let M=m.ceilAt(k.x,k.z);M>0&&k.y+E>M&&(k.y=Math.max(A,M-E),this.vy>0&&(this.vy=0)),e>0&&(this.vx=(k.x-this.x)/e,this.vz=(k.z-this.z)/e),this.x=k.x,this.y=k.y,this.z=k.z,this.stepSmooth*=Math.max(0,1-e*12);let ee=p.downed?o:this.crouching?a:i;this.eye+=(ee-this.eye)*Math.min(1,e*10);let te=this.speed;if(this.grounded&&te>.5){this.bobPhase+=e*(this.sprinting?11.5:8.4)*Math.min(1,te/3),this.stepDist+=te*e;let t=this.sprinting?2.3:this.crouching?1.2:1.8;this.stepDist>t&&(this.stepDist=0,this.onFootstep?.(this.sprinting))}let ne=this.grounded?Math.min(1,te/l)*(p.ads?.25:1):0;this.bobAmount+=(ne-this.bobAmount)*Math.min(1,e*8)}bob(){let e=this.bobAmount*(this.sprinting?1.4:1);return{x:Math.sin(this.bobPhase)*.035*e,y:-Math.abs(Math.cos(this.bobPhase))*.05*e+.025*e,roll:Math.sin(this.bobPhase)*.006*e}}},Zf=new V,Qf=new V,$f=class{map;world;renderer;M;built;props;fx;enemyViews;machines;playerViews;pickups;lights;vm;hud;input;ctrl;t;o;myId;prefs;snaps=[];latest=null;serverClock=0;time=0;raf=0;last=0;running=!1;paused=!1;inputSeq=0;inputTimer=0;lastCorr=-1;appliedDoors=new Set;appliedSecrets=new Set;appliedDestroyed=0;zoneOpen=new Set;nextFire=0;burstLeft=0;localMag=0;localMagKey=``;lastFireTime=-10;pendingSlot=-1;pendingSlotT=0;prevRl=0;reloadDur=0;recoilPitch=0;recoilYaw=0;ads=0;adsToggled=!1;spreadKick=0;sprintBlock=0;flashlightOn=!0;shake=0;hurtFlash=0;screenFlash=0;lookDX=0;lookDY=0;reviving=-1;spectate=-1;wasState=0;overSent=!1;fpsAcc=0;fpsFrames=0;fps=60;fovKick=0;constructor(e){this.o=e,this.t=e.transport,this.myId=e.you,this.prefs=e.prefs,this.map=uu(e.settings.seed),this.world=new Ru(this.map),this.zoneOpen.add(this.map.zoneOfRoom[this.map.startRoom]);let t=document.createElement(`canvas`);t.className=`game-canvas`,e.container.appendChild(t),this.renderer=new Wf(t,{quality:e.prefs.quality,fov:e.prefs.fov});let n=this.renderer.scene;this.M=new mf,this.built=Td(this.map,this.M,e.prefs.quality),n.add(this.built.group),this.props=Tf(this.map,this.M),n.add(this.props.group),this.fx=new Wu(this.M,this.world),n.add(this.fx.group),this.enemyViews=new _d(this.M,this.world,this.fx,this.map),n.add(this.enemyViews.group),this.enemyViews.onGrowl=e=>x.growl(e.type,e),this.machines=new ff(this.map,this.M,this.world,this.fx),n.add(this.machines.group),this.playerViews=new _f(this.M),n.add(this.playerViews.group),this.pickups=new gf(this.M,this.fx),n.add(this.pickups.group),this.lights=new vd(n,[4,7,10][e.prefs.quality]??7,this.built.fixtures,this.built.fixtureMesh),this.map.rooms.some(e=>e.ceil===0)&&this.renderer.addSky(this.M.sprites.sky,new V(this.map.w,0,this.map.h));let r=e.players.find(t=>t.id===e.you);this.vm=new Vf(this.M,this.renderer.vmCamera,r?.character??e.prefs.character),this.hud=new qf(e.container),this.hud.onPick=e=>this.t.send({t:`pick`,index:e}),this.input=new Yf(t),this.input.onLockChange=e=>{!e&&this.running&&!this.overSent&&this.o.onPauseRequest()},t.addEventListener(`click`,()=>{!this.paused&&!this.input.locked&&this.input.lock()}),this.ctrl=new Xf(this.world);let i=this.map.playerStarts[Math.max(0,e.players.findIndex(t=>t.id===e.you))%this.map.playerStarts.length];this.ctrl.teleport(i[0],this.world.floorAt(i[0],i[1]),i[1]),this.ctrl.yaw=Math.random()*Math.PI*2,this.ctrl.onFootstep=e=>x.footstep(e,this.surface()),this.ctrl.onLand=e=>{x.land(e),this.vm.land(e)},x.init(),x.setVolume(e.prefs.volume,e.prefs.music),x.startAmbient()}start(){this.t.send({t:`loaded`}),this.running=!0,this.last=performance.now(),this.raf=requestAnimationFrame(this.frame),this.input.lock()}setPaused(e){this.paused=e,e||this.input.lock()}applyPrefs(e){this.prefs=e,this.renderer.setFov(e.fov),x.setVolume(e.volume,e.music)}dispose(){this.running=!1,cancelAnimationFrame(this.raf),this.input.unlock(),this.input.dispose(),this.renderer.dispose(),this.hud.root.remove(),this.renderer.renderer.domElement.remove()}surface(){let e=this.world.cellAt(this.ctrl.x,this.ctrl.z),t=e>=0&&this.map.room[e]>=0?this.map.rooms[this.map.room[e]]:null;return t?this.map.stairDir[e]>=0||this.map.floorH[e]>.5?`metal`:t.theme===`yard`?`dirt`:`concrete`:`concrete`}get me(){return this.latest?.players.find(e=>e.id===this.myId)}receive(e){e.t===`snap`?this.onSnapshot(e.s):e.t===`error`?this.hud.message(e.msg,`#ff6a5a`):e.t===`left`&&this.o.onDisconnect(e.reason)}onSnapshot(e){let t=performance.now()/1e3;this.snaps.push({s:e,at:t}),this.snaps.length>30&&this.snaps.shift();let n=e.time;!this.latest||Math.abs(this.serverClock-n)>.5?this.serverClock=n:this.serverClock+=(n-this.serverClock)*.1,this.latest=e;for(let t of e.doors)if(!this.appliedDoors.has(t)){this.appliedDoors.add(t),this.world.openDoor(t);let e=this.map.doors[t];this.zoneOpen.add(this.map.zoneOfRoom[e.a]),this.zoneOpen.add(this.map.zoneOfRoom[e.b])}for(let t of e.secrets)this.appliedSecrets.has(t)||(this.appliedSecrets.add(t),this.world.breakSecret(t));for(let t=this.appliedDestroyed;t<e.destroyed.length;t++)this.destroyProp(e.destroyed[t]);this.appliedDestroyed=e.destroyed.length;let r=e.players.find(e=>e.id===this.myId);if(r){if((this.lastCorr<0||r.corr!==this.lastCorr)&&(this.lastCorr=r.corr,this.ctrl.teleport(r.x,r.y,r.z)),r.st!==this.wasState&&(r.st===0&&this.wasState===2&&this.ctrl.teleport(r.x,r.y,r.z),this.wasState=r.st),r.rl>0&&this.prevRl<=0){let e=r.w[r.slot],t=e?Tu[e.id]:null;this.reloadDur=r.rl,this.vm.reload(r.rl,!!t?.shellReload),x.reloadSound(r.rl,!!t?.shellReload)}else r.rl<=0&&this.prevRl>0&&this.vm.cancelReload();this.prevRl=r.rl}if(this.handleEvents(e.ev,e),this.pickups.sync(e.powerups,e.proj),e.stats&&e.phase===3&&!this.overSent){this.overSent=!0,x.gameOver(),this.hud.showBanner(`FIM DE JOGO`,`Vocês sobreviveram até a rodada ${e.round}`,`#c22b22`,6);let t=e.stats;setTimeout(()=>{this.input.unlock(),this.o.onOver({stats:t,you:this.myId,solo:this.t.local})},3500)}}destroyProp(e){this.world.destroyProp(e);let t=this.props.hide(e);if(t){let n=new W(this.map.props[e].kind.includes(`barrel`)?6961698:7035456);for(let e=0;e<14;e++)this.fx.debris.spawn(t.x,t.y+.5,t.z,(Math.random()-.5)*6,Math.random()*5+1,(Math.random()-.5)*6,.06+Math.random()*.12,n,8);for(let e=0;e<6;e++)this.fx.alpha.spawn({x:t.x,y:t.y+.5,z:t.z,vx:(Math.random()-.5)*2,vy:Math.random(),vz:(Math.random()-.5)*2,max:2,size:.8,grow:1.5,r:.4,g:.37,b:.33,a:.5,drag:1.5})}}playerPos(e){let t=this.latest?.players.find(t=>t.id===e);return t?new V(t.x,t.y+1.4,t.z):null}enemyPos(e){let t=this.latest?.enemies.find(t=>t[0]===e);return t?new V(t[2],t[3]+1.2,t[4]):this.enemyViews.headPos(e)}addShake(e,t,n){t!==void 0&&n!==void 0&&(e*=Math.max(0,1-Math.hypot(t-this.ctrl.x,n-this.ctrl.z)/25)),this.shake=Math.min(1,this.shake+e)}handleEvents(e,t){let n=this.myId;for(let r of e)switch(r.e){case`shot`:{let e=Tu[r.w],i=r.p===n,a=r.tier>0?new W(ku[r.tier]):null,o=e?.chain?[.5,.8,2]:a?[a.r*1.6,a.g*1.6,a.b*1.6]:[1.3,.95,.55],s=r.o[0],c=r.o[1],l=r.o[2];if(i)s=this.vm.muzzleWorld.x,c=this.vm.muzzleWorld.y,l=this.vm.muzzleWorld.z;else{let e=t.players.find(e=>e.id===r.p);e&&(s+=-Math.sin(e.yaw)*.6,l+=-Math.cos(e.yaw)*.6,c-=.15),x.shot(r.w,r.tier,{x:s,y:c,z:l}),this.fx.muzzle(s,c,l),this.lights.flash(s,c,l,0xffb060,6,7,.06)}for(let t=0;t+3<r.ends.length+1&&!(t+2>=r.ends.length);t+=4)Math.random()<(e&&e.pellets>1?.45:.9)&&this.fx.tracer(s,c,l,r.ends[t],r.ends[t+1],r.ends[t+2],o,.05);break}case`impact`:Zf.set(r.x,r.y,r.z),Qf.set(r.nx,r.ny,r.nz),this.fx.impact(Zf,Qf,r.k);break;case`hit`:{let e=r.p>=0?t.players.find(e=>e.id===r.p):null;this.enemyViews.onHit(r.id,r.r,r.dmg,r.x,r.y,r.z,e?e.x:r.x,e?e.z:r.z),r.p===n&&(this.hud.hitmarker(r.r===1||r.crit,!1),x.hitmarker(r.r===1,!1)),x.flesh({x:r.x,y:r.y,z:r.z},r.dmg>600);break}case`kill`:{let e=r.ex?14:5;this.enemyViews.onKill(r.id,r.r,r.ix,r.iy,r.iz,r.ex,e),r.p===n&&(this.hud.hitmarker(r.r===1,!0),x.hitmarker(r.r===1,!0)),r.t===5&&(this.addShake(.8),this.hud.showBanner(`COLOSSO ABATIDO`,`Recompensa liberada`,`#ffb02e`,4));break}case`pts`:(r.p===n||t.eco===`shared`&&r.p<0)&&this.hud.addPoints(r.n);break;case`hurt`:if(r.p===n){let e=-(Math.atan2(r.fx-this.ctrl.x,r.fz-this.ctrl.z)-Math.atan2(-Math.sin(this.ctrl.yaw),-Math.cos(this.ctrl.yaw)));this.hud.damageFrom(e),x.hurt(),this.hurtFlash=Math.min(1,this.hurtFlash+.35+r.dmg/120),this.addShake(.25+r.dmg/200)}break;case`attack`:{let e=this.enemyPos(r.id),n=t.enemies.find(e=>e[0]===r.id);e&&n&&Math.random()<.6&&x.growl(n[1],e);break}case`door`:{let e=this.map.doors[r.id];x.door({x:e.x,y:1.5,z:e.z}),r.p===n&&x.buy();break}case`secret`:{let e=this.map.secrets[r.id];x.explosion({x:e.x,y:1.5,z:e.z},2),this.hud.showBanner(`PASSAGEM SECRETA`,`Algo antigo aguarda lá dentro`,`#ff5a3a`,3.5);break}case`buy`:if(r.p===n){if(r.what===`perk`||r.what===`relic`){x.perkJingle(r.item);let e=tu[r.item];e&&this.hud.showBanner(e.name.toUpperCase(),e.desc,e.css,3),r.what===`relic`&&this.hud.message(`A relíquia concedeu uma vantagem e uma mutação!`,`#ff7a5a`)}else x.buy();(r.what===`weapon`||r.what===`box`||r.what===`pap`)&&this.hud.message(`Você pegou: ${Au(r.item,r.what===`pap`?this.me?.w.find(e=>e.id===r.item)?.tier??0:0)}`),r.what===`ammo`&&this.hud.message(`Munição reabastecida`)}break;case`deny`:r.p===n&&(x.deny(),this.hud.message(r.why,`#ff6a5a`));break;case`boxroll`:{let e=this.map.boxSpots[r.spot];x.boxJingle({x:e.x,y:1.2,z:e.z});break}case`boxmove`:this.hud.message(`A caixa misteriosa fugiu para outro lugar...`,`#9ad0ff`),x.roar({x:this.map.boxSpots[r.from].x,y:1,z:this.map.boxSpots[r.from].z},!1);break;case`pap`:x.papSound({x:this.map.pap.x,y:1.4,z:this.map.pap.z});break;case`explode`:this.fx.explosion(r.x,r.y,r.z,r.r,r.k),x.explosion({x:r.x,y:r.y,z:r.z},r.r),this.lights.flash(r.x,r.y+.5,r.z,r.k===`plasma`?4259728:0xff8a3a,30,r.r*3,.35),this.addShake(.15+r.r*.06,r.x,r.z);break;case`arc`:this.fx.arc(r.pts),r.pts.length>=3&&x.zap({x:r.pts[0],y:r.pts[1],z:r.pts[2]},.7),r.pts.length>=6&&this.lights.flash(r.pts[3],r.pts[4],r.pts[5],8433919,10,6,.15);break;case`round`:x.roundStart(r.boss),this.hud.showBanner(`RODADA ${r.n}`,r.boss?`O COLOSSO DESPERTOU`:r.n===1?`Sobreviva`:``,`#c22b22`,4);break;case`roundEnd`:x.roundEnd(),this.hud.showBanner(`RODADA ${r.n} SOBREVIVIDA`,``,`#e8e2d0`,3);break;case`power`:{x.powerup(r.k);let e={ammo:[`MUNIÇÃO MÁXIMA`,`Reservas reabastecidas para todos`],double:[`PONTOS EM DOBRO`,`30 segundos`],insta:[`MORTE INSTANTÂNEA`,`30 segundos`],nuke:[`DETONAÇÃO`,`Todos os infectados próximos eliminados`],cash:[`SUPRIMENTOS`,`Pontos extras para a equipe`]}[r.k];e&&this.hud.showBanner(e[0],e[1],`#6cff5a`,3),r.k===`nuke`&&(this.screenFlash=1.2,this.addShake(.7));break}case`down`:{let e=t.players.find(e=>e.id===r.p);r.p===n?(x.downed(),this.input.lmb=!1):this.hud.message(`${e?.name??`Aliado`} caiu! Segure E perto dele para reanimar`,`#ff6a5a`);break}case`revived`:{let e=t.players.find(e=>e.id===r.p);r.p===n&&x.revived(),this.hud.message(`${e?.name??`Aliado`} foi reanimado`,`#6cff8a`);break}case`dead`:{let e=t.players.find(e=>e.id===r.p);this.hud.message(r.p===n?`Você sangrou até a morte`:`${e?.name??`Aliado`} morreu`,`#ff4a3a`);break}case`respawn`:if(r.p===n){let e=this.playerPos(n);e&&this.ctrl.teleport(e.x,e.y-1.4,e.z),this.hud.message(`Você voltou à luta`)}break;case`boss`:this.hud.showBanner(r.phase===2?`O COLOSSO ENFURECE`:`FÚRIA FINAL`,`Mire nos núcleos brilhantes`,`#ff4a2a`,3),this.addShake(.6);break;case`slam`:this.fx.shockwave(r.x,r.z,r.r*1.5),x.slam({x:r.x,y:.5,z:r.z}),this.addShake(.3+r.r*.08,r.x,r.z);for(let e=0;e<10;e++)this.fx.debris.spawn(r.x,this.world.floorAt(r.x,r.z)+.1,r.z,(Math.random()-.5)*6,Math.random()*5,(Math.random()-.5)*6,.05+Math.random()*.1,new W(5920080),5);break;case`warn`:this.fx.shockwave(r.x,r.z,r.r*1.3,[1.6,.25,.1]);break;case`destroy`:break;case`leap`:{let e=this.enemyPos(r.id);e&&x.screech(e);break}case`roar`:{let e=this.enemyPos(r.id),n=t.enemies.find(e=>e[0]===r.id);e&&x.roar(e,n?n[1]===5:!1),n&&n[1]===5&&this.addShake(.4,e?.x,e?.z);break}case`vent`:x.mech(0,{x:r.x,y:2,z:r.z});for(let e=0;e<8;e++)this.fx.alpha.spawn({x:r.x,y:2.2,z:r.z,vx:(Math.random()-.5)*2,vy:-.5,vz:(Math.random()-.5)*2,max:1.5,size:.5,grow:1,r:.35,g:.33,b:.3,a:.4});break;case`melee`:r.p===n&&x.melee(r.hit);break;case`throw`:if(r.p<0){let e=this.enemyPos(-r.p);e&&x.roar(e,!1)}break;case`pick`:if(r.p===n){x.pick();let e=bu[r.up];e&&this.hud.message(`Mutação: ${e.name}`,`#b05cff`)}break;case`msg`:this.hud.message(r.text)}}interpolated(){if(!this.snaps.length)return null;let e=this.t.local?.05:.1,t=this.serverClock-e,n=this.snaps[0],r=this.snaps[this.snaps.length-1];for(let e=this.snaps.length-1;e>0;e--)if(this.snaps[e-1].s.time<=t){n=this.snaps[e-1],r=this.snaps[e];break}let i=r.s.time-n.s.time,a=i>0?Math.max(0,Math.min(1,(t-n.s.time)/i)):1,o=new Map;for(let e of n.s.enemies)o.set(e[0],e);let s=r.s.enemies.map(e=>{let t=o.get(e[0]);if(!t)return e;let n=e.slice();n[2]=t[2]+(e[2]-t[2])*a,n[3]=t[3]+(e[3]-t[3])*a,n[4]=t[4]+(e[4]-t[4])*a;let r=e[5]-t[5];for(;r>Math.PI;)r-=Math.PI*2;for(;r<-Math.PI;)r+=Math.PI*2;return n[5]=t[5]+r*a,n}),c=new Map;for(let e of n.s.players)c.set(e.id,e);return{enemies:s,players:r.s.players.map(e=>{let t=c.get(e.id);if(!t)return e;let n=e.yaw-t.yaw;for(;n>Math.PI;)n-=Math.PI*2;for(;n<-Math.PI;)n+=Math.PI*2;return{...e,x:t.x+(e.x-t.x)*a,y:t.y+(e.y-t.y)*a,z:t.z+(e.z-t.z)*a,yaw:t.yaw+n*a,pitch:t.pitch+(e.pitch-t.pitch)*a}})}}findInteract(e,t){let n=this.map,r=this.ctrl.x,i=this.ctrl.z,a=e.pts,o=null,s=e=>{(!o||e.dist<o.dist)&&(o=e)},c=`<b class="key">E</b>`;if(e.st!==0)return null;for(let e of t.players){if(e.id===this.myId||e.st!==1)continue;let t=Math.hypot(e.x-r,e.z-i);t<=2.2&&s({text:`Segure ${c} para reanimar <b>${e.name}</b>`,cost:0,afford:!0,send:null,dist:t-1,revive:e.id})}for(let e of n.doors){if(this.world.doorOpen[e.id])continue;let t=Math.hypot(e.x-r,e.z-i);t<=2.6+e.width/2&&s({text:`${c} Liberar passagem — <b>${e.cost}</b>`,cost:e.cost,afford:a>=e.cost,send:{t:`use`,kind:`door`,id:e.id},dist:t-e.width/2})}for(let t of n.wallbuys){let o=Math.hypot(t.x-r,t.z-i);if(o>2.6||!this.zoneOpen.has(n.zoneOfRoom[t.room]))continue;let l=Tu[t.weapon],u=e.w.find(e=>e.id===t.weapon);if(u){let n=Mu(l,u.tier,1+.3*(e.up.ammo??0)),r=Pu(l,u.tier);s({text:u.reserve>=n?`Munição cheia — ${l.name}`:`${c} Munição ${u.tier>0?`(aprimorada) `:``}— <b>${r}</b>`,cost:r,afford:a>=r&&u.reserve<n,send:u.reserve>=n?null:{t:`use`,kind:`wall`,id:t.id},dist:o})}else{let e=l.wallCost??1500;s({text:`${c} Comprar <b>${l.name}</b> — <b>${e}</b>`,cost:e,afford:a>=e,send:{t:`use`,kind:`wall`,id:t.id},dist:o})}}for(let t=0;t<n.perks.length;t++){let o=n.perks[t],l=Math.hypot(o.useX-r,o.useZ-i);if(l>3.1||!this.zoneOpen.has(n.zoneOfRoom[o.room]))continue;let u=tu[o.perk];e.perks.includes(o.perk)?s({text:`${u.name} — já adquirida`,cost:0,afford:!0,send:null,dist:l}):s({text:`${c} <b style="color:${u.css}">${u.name}</b> — <b>${u.cost}</b><br><small>${u.desc}</small>`,cost:u.cost,afford:a>=u.cost,send:{t:`use`,kind:`perk`,id:t},dist:l})}{let o=t.box,l=n.boxSpots[o.spot],u=Math.hypot(l.useX-r,l.useZ-i);u<=3.1&&this.zoneOpen.has(n.zoneOfRoom[l.room])&&(o.state===0?s({text:`${c} Caixa Misteriosa — <b>950</b>`,cost:950,afford:a>=950,send:{t:`use`,kind:`box`,id:o.spot},dist:u}):o.state===2&&o.owner===this.myId&&o.weapon!==`skull`?s({text:`${c} Pegar <b style="color:">${Tu[o.weapon]?.name??o.weapon}</b>${e.w.length>=2+ +!!e.up.mule?` <small>(substitui a arma atual)</small>`:``}`,cost:0,afford:!0,send:{t:`use`,kind:`box`,id:o.spot},dist:u}):o.state===1&&s({text:`A caixa está girando...`,cost:0,afford:!0,send:null,dist:u}))}{let o=n.pap,l=Math.hypot(o.useX-r,o.useZ-i);if(l<=3.1&&this.zoneOpen.has(n.zoneOfRoom[o.room])){let n=t.pap,r=e.w[e.slot];if(n.state===0&&r){if(r.tier>=3)s({text:`Arma já está no nível máximo`,cost:0,afford:!1,send:null,dist:l});else{let e=Ou[r.tier];s({text:`${c} Reforjar <b>${Au(r.id,r.tier)}</b> → <b style="color:#${ku[r.tier+1].toString(16).padStart(6,`0`)}">${Au(r.id,r.tier+1)}</b> — <b>${e}</b>`,cost:e,afford:a>=e,send:{t:`use`,kind:`pap`,id:0},dist:l})}}else n.state===2&&n.owner===this.myId?s({text:`${c} Pegar <b>${Au(n.weapon,n.tier)}</b>`,cost:0,afford:!0,send:{t:`use`,kind:`pap`,id:0},dist:l}):n.state!==0&&s({text:`O altar está em uso...`,cost:0,afford:!0,send:null,dist:l})}}if(n.relic&&!e.relic){let e=n.relic,t=n.secrets.find(t=>t.secretRoom===e.room),a=Math.hypot(e.useX-r,e.useZ-i);t&&this.world.secretOpen[t.id]&&a<=3.1&&s({text:`${c} Tocar a <b style="color:#ff5a3a">Relíquia Pulsante</b>`,cost:0,afford:!0,send:{t:`use`,kind:`relic`,id:0},dist:a})}return o}frame=e=>{if(!this.running)return;this.raf=requestAnimationFrame(this.frame);let t=Math.min(.1,(e-this.last)/1e3);this.last=e,this.time+=t,this.fpsAcc+=t,this.fpsFrames++,this.fpsAcc>.5&&(this.fps=this.fpsFrames/this.fpsAcc,this.fpsAcc=0,this.fpsFrames=0),this.t.update(t,this.paused),this.paused&&this.t.local||(this.serverClock+=t);try{this.step(t)}catch(e){console.error(e)}this.input.endFrame()};step(e){let t=this.latest,n=this.me,r=this.input,i=r.locked&&!this.paused,a=n&&n.w[n.slot]?Tu[n.w[n.slot].id]:null,o=n?n.w[n.slot]:void 0,s=!!n&&n.st===0,c=!!n&&n.st===1,l=!!n&&n.st===2,u=!!t&&t.phase===3,d=.0022*this.prefs.sensitivity*(1-this.ads*.45*(a?.scope?1.4:1));if(i?(this.ctrl.yaw-=r.mouseDX*d,this.ctrl.pitch-=r.mouseDY*d*(this.prefs.invertY?-1:1),this.ctrl.pitch=Math.max(-1.5,Math.min(1.5,this.ctrl.pitch)),this.lookDX=r.mouseDX,this.lookDY=r.mouseDY):this.lookDX=this.lookDY=0,n?.choice&&i)for(let e=0;e<3;e++)r.wasPressed(`Digit`+(e+1))&&this.t.send({t:`pick`,index:e});let f=e=>i&&r.down.has(e),p=(f(`KeyW`)||f(`ArrowUp`)?1:0)-(f(`KeyS`)||f(`ArrowDown`)?1:0),m=(f(`KeyD`)||f(`ArrowRight`)?1:0)-(f(`KeyA`)||f(`ArrowLeft`)?1:0);i&&r.wasPressed(`KeyC`)&&(this.crouchToggle=!this.crouchToggle),(p<0||f(`ShiftLeft`))&&f(`ShiftLeft`)&&(this.crouchToggle=!1),this.prefs.toggleAds&&i&&r.adsPressed&&(this.adsToggled=!this.adsToggled);let h=(this.prefs.toggleAds?this.adsToggled:i&&r.rmb)&&!!o&&(s||c)&&this.vm.currentKey!==``&&this.prevRl<=0||!1,g=n?(n.perks.includes(`swift`)?1.15:1)*(1+.08*(n.up.speed??0)):1;this.sprintBlock=Math.max(0,this.sprintBlock-e),l||this.ctrl.update(e,{fwd:p,right:m,jump:i&&r.wasPressed(`Space`),crouch:f(`ControlLeft`)||f(`ControlRight`)||this.crouchToggle,sprint:f(`ShiftLeft`)&&this.sprintBlock<=0,ads:h,downed:c,speedMult:g,weaponMoveMult:a?.moveMult??1,frozen:u}),this.ads+=((h&&!this.ctrl.sprinting?1:0)-this.ads)*Math.min(1,e*(a?.scope?9:12)),n&&t&&!u&&this.weapons(e,n,t,i,s,c);let _=null;if(n&&t&&!u){if(_=this.findInteract(n,t),_?.revive!==void 0){let e=f(`KeyE`);e&&this.reviving!==_.revive&&(this.reviving=_.revive,this.t.send({t:`revive`,target:_.revive})),!e&&this.reviving>=0&&(this.reviving=-1,this.t.send({t:`revive`,target:-1}))}else this.reviving>=0&&(this.reviving=-1,this.t.send({t:`revive`,target:-1})),_?.send&&i&&r.wasPressed(`KeyE`)&&(!_.afford&&_.cost>0?(x.deny(),this.hud.message(`Pontos insuficientes`,`#ff6a5a`)):this.t.send(_.send))}this.inputTimer-=e,this.inputTimer<=0&&n&&!l&&(this.inputTimer=.05,this.t.send({t:`input`,seq:++this.inputSeq,x:+this.ctrl.x.toFixed(3),y:+this.ctrl.y.toFixed(3),z:+this.ctrl.z.toFixed(3),yaw:+this.ctrl.yaw.toFixed(3),pitch:+this.ctrl.pitch.toFixed(3),crouch:this.ctrl.crouching,sprint:this.ctrl.sprinting,ads:this.ads>.5}));let v=this.renderer.camera,y=null;if(l&&t){let e=t.players.filter(e=>e.id!==this.myId&&e.st!==2);if(e.length){if(!e.some(e=>e.id===this.spectate)||i&&(r.firePressed||r.wasPressed(`Space`))){let t=e.findIndex(e=>e.id===this.spectate);this.spectate=e[(t+1)%e.length].id}}else this.spectate=-1}else this.spectate=-1;let b=this.interpolated();b&&(this.enemyViews.sync(b.enemies,e,v.position),this.playerViews.update(b.players,this.myId,e,this.spectate)),this.machines.update(e,t,this.myId),this.pickups.update(e),this.fx.update(e),sf.value=this.time;let S=this.ctrl.bob();this.shake=Math.max(0,this.shake-e*1.6);let C=this.shake*this.shake;if(this.recoilPitch*=Math.max(0,1-e*9),this.recoilYaw*=Math.max(0,1-e*9),this.spectate>=0&&b){let e=b.players.find(e=>e.id===this.spectate);e&&(v.position.set(e.x,e.y+(e.st===1?.55:e.crouch?1.05:1.62),e.z),v.rotation.set(e.pitch,e.yaw,0,`YXZ`),y=e.name)}else v.position.set(this.ctrl.x+S.x*Math.cos(this.ctrl.yaw),this.ctrl.y+this.ctrl.eye+S.y+this.ctrl.stepSmooth,this.ctrl.z-S.x*Math.sin(this.ctrl.yaw)),v.rotation.set(this.ctrl.pitch+this.recoilPitch+(Math.random()-.5)*C*.05,this.ctrl.yaw+this.recoilYaw+(Math.random()-.5)*C*.05,S.roll+(c?.25:0)+(Math.random()-.5)*C*.03,`YXZ`);let w=a?a.adsFov:1,T=this.ctrl.sprinting?6:0;this.fovKick+=(T-this.fovKick)*Math.min(1,e*6);let E=(this.renderer.baseFov+this.fovKick)*(1+(w-1)*this.ads);Math.abs(v.fov-E)>.01&&(v.fov=E,v.updateProjectionMatrix()),v.updateMatrixWorld();let D=Zf.set(0,0,-1).applyQuaternion(v.quaternion);x.setListener(v.position,D.x,D.y,D.z),this.renderer.syncViewmodelCamera(),this.vm.root.visible=!l&&!u&&this.spectate<0,this.vm.update(e,{ads:this.ads,sprint:this.ctrl.sprinting,speed:this.ctrl.speed,grounded:this.ctrl.grounded,crouch:this.ctrl.crouching,downed:c,lookDX:this.lookDX,lookDY:this.lookDY});let O=!!a?.scope&&this.ads>.92&&!l;O&&(this.vm.root.visible=!1);let k=this.world.cellAt(v.position.x,v.position.z),A=k>=0?this.map.room[k]:-1,j=A>=0?this.built.roomFog[A]:null;j&&this.renderer.setFogTarget(j.color,j.density),this.renderer.updateAtmosphere(e,this.time),this.fx.setFog(this.renderer.fog.color,this.renderer.fog.density);{let t=this.world.raycast(v.position.x,v.position.y,v.position.z,D.x,D.y,D.z,4),n=t.kind===-1?4:t.t,r=Math.min(1,(Math.max(.05,n)/4)**1.6);this.flashNear+=(r-this.flashNear)*Math.min(1,e*10),this.renderer.flashlight.intensity=this.flashlightOn&&this.spectate<0?24*Math.max(.06,this.flashNear):0}i&&r.wasPressed(`KeyF`)&&(this.flashlightOn=!this.flashlightOn,x.mech(0,null)),this.lights.dynamic=[...this.machines.lights,...this.pickups.lights],this.lights.update(e,v);let M=n&&n.st===0?Math.max(0,1-n.hp/n.maxHp-.45)*1.6:0;this.hurtFlash=Math.max(0,this.hurtFlash-e*1.8),this.screenFlash=Math.max(0,this.screenFlash-e*1.5);let ee=this.renderer.grade.uniforms;if(ee.damage.value=Math.min(1,this.hurtFlash*.8+M*(.7+Math.sin(this.time*6)*.3)),ee.downed.value+=(+!!c-ee.downed.value)*Math.min(1,e*3),ee.flash.value=this.screenFlash*.8,s&&M>.2&&x.heartbeat(e,Math.min(1,M)),t){let r=this.prevRl>0&&this.reloadDur>0?Math.max(0,Math.min(1,1-(n?.rl??0)/this.reloadDur)):-1,i=0;this.reviving>=0&&(i=t.players.find(e=>e.id===this.reviving)?.rv??0),c&&n&&n.rv>0&&(i=n.rv);let s={ammoMag:this.displayMag(n),reserve:o?.reserve??0,reloading:r,prompt:_?_.text:null,promptCost:_?.cost??0,canAfford:!_||_.afford,holdProgress:i,spread:a?(this.ads>.5?a.adsSpread:a.spread)*(this.ctrl.sprinting?1.6:1)*(n?.perks.includes(`steady`)?.45:1)*900+this.spreadKick*14+this.ctrl.speed*1.2:4,ads:this.ads,scoped:O,spectating:y,fps:this.fps,showFps:this.prefs.showFps,ping:`rtt`in this.t?this.t.rtt:0};this.hud.update(e,t,n,this.myId,s)}this.spreadKick=Math.max(0,this.spreadKick-e*4),this.renderer.render(this.time)}crouchToggle=!1;flashNear=1;displayMag(e){let t=e?.w[e.slot];if(!t)return 0;let n=t.id+`:`+t.tier+`:`+e.slot;return(n!==this.localMagKey||this.time-this.lastFireTime>.4||t.mag>this.localMag+0&&this.time-this.lastFireTime>.4)&&(this.localMagKey=n,this.localMag=t.mag),t.mag<this.localMag&&(this.localMag=t.mag),this.localMag}weapons(e,t,n,r,i,a){let o=this.input;this.pendingSlotT-=e,this.pendingSlot>=0&&(t.slot===this.pendingSlot||this.pendingSlotT<=0)&&(this.pendingSlot=-1);let s=this.pendingSlot>=0?this.pendingSlot:t.slot,c=t.w[s],l=c?c.id+`:`+c.tier:``;if(this.vm.currentKey!==l&&(this.vm.currentKey===``?this.vm.setWeapon(c?.id??null,c?.tier??0):this.vm.switchTo(c?.id??null,c?.tier??0),c&&x.switchWeapon()),!r||!i&&!a){this.burstLeft=0;return}let u=!!t.choice,d=-1;if(!u)for(let e=0;e<t.w.length;e++)o.wasPressed(`Digit`+(e+1))&&(d=e);if(o.wheel!==0&&t.w.length>1&&(d=(s+(o.wheel>0?1:t.w.length-1))%t.w.length),o.wasPressed(`KeyQ`)&&t.w.length>1&&(d=(s+1)%t.w.length),d>=0&&d!==s&&!a){this.pendingSlot=d,this.pendingSlotT=.8,this.t.send({t:`switch`,slot:d});let e=t.w[d];this.vm.switchTo(e.id,e.tier),x.switchWeapon(),this.burstLeft=0,this.localMagKey=``}if(o.wasPressed(`KeyV`)&&i&&!this.vm.busy){let e=this.ctrl.yaw;this.t.send({t:`melee`,dx:-Math.sin(e),dz:-Math.cos(e)}),this.vm.melee(),this.sprintBlock=.4}if(o.wasPressed(`KeyG`)&&i&&t.gren>0&&!this.vm.busy){let e=this.renderer.camera,t=Zf.set(0,0,-1).applyQuaternion(e.quaternion);this.t.send({t:`grenade`,ox:this.ctrl.x,oy:this.ctrl.y+this.ctrl.eye,oz:this.ctrl.z,dx:t.x,dy:t.y,dz:t.z}),this.vm.throwGrenade()}let f=t.w[s];if(!f||this.pendingSlot>=0)return;let p=Tu[f.id];if(!p)return;let m=this.displayMag(t);o.wasPressed(`KeyR`)&&this.prevRl<=0&&f.reserve>0&&this.t.send({t:`reload`});let h=this.prevRl>0,g=!1;if(p.burst?(o.firePressed&&this.burstLeft<=0&&(this.burstLeft=p.burst),g=this.burstLeft>0):g=p.auto?o.lmb:o.firePressed,!g||a&&p.category!==`pistol`||this.vm.busy||h&&!p.shellReload)return;if(this.ctrl.sprinting){this.sprintBlock=.25;return}if(this.time<this.nextFire)return;if(m<=0){this.burstLeft=0,f.reserve>0&&!h?this.t.send({t:`reload`}):o.firePressed&&x.empty();return}let _=Nu(p,f.tier)/(1+.1*(t.up.firerate??0));this.nextFire=this.time+_,p.burst&&(this.burstLeft--,this.burstLeft<=0&&(this.nextFire=this.time+_*3)),this.localMag=m-1,this.lastFireTime=this.time,this.sprintBlock=.3;let v=this.renderer.camera,y=Zf.set(0,0,-1).applyQuaternion(v.quaternion);this.t.send({t:`fire`,slot:s,ox:+v.position.x.toFixed(3),oy:+(this.ctrl.y+this.ctrl.eye).toFixed(3),oz:+v.position.z.toFixed(3),dx:+y.x.toFixed(4),dy:+y.y.toFixed(4),dz:+y.z.toFixed(4)});let b=t.perks.includes(`steady`)?.45:1,S=this.ads>.5?.6:1,C=p.recoil*Math.PI/180*b*S;this.ctrl.pitch+=C*.55,this.recoilPitch+=C*.45;let w=(Math.random()-.35)*p.recoilH*Math.PI/180*b*S;this.ctrl.yaw-=w*.5,this.recoilYaw-=w*.5,this.spreadKick=Math.min(3,this.spreadKick+p.recoil*.25),this.vm.fire(p.recoil),x.shot(f.id,f.tier,null);let T=this.vm.muzzleWorld,E=f.tier>0?new W(ku[f.tier]):null;!p.chain&&!p.projectile?this.fx.muzzle(T.x,T.y,T.z,E?[E.r*2,E.g*2,E.b*2]:void 0,p.pellets>1?.5:.35):this.fx.energy(T.x,T.y,T.z,p.chain?[.6,.9,2.2]:[.4,2,.9],.3,.2),this.lights.flash(T.x,T.y,T.z,p.chain?8433919:p.projectile?5308304:E?ku[f.tier]:0xffb060,8,8,.05)}},ep=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]],tp=class{idx;pri;size=0;constructor(e){this.idx=new Int32Array(e),this.pri=new Float32Array(e)}push(e,t){if(this.size>=this.idx.length){let e=new Int32Array(this.idx.length*2);e.set(this.idx),this.idx=e;let t=new Float32Array(this.pri.length*2);t.set(this.pri),this.pri=t}let n=this.size++;for(;n>0;){let e=n-1>>1;if(this.pri[e]<=t)break;this.idx[n]=this.idx[e],this.pri[n]=this.pri[e],n=e}this.idx[n]=e,this.pri[n]=t}pop(){let e=this.idx[0],t=this.idx[--this.size],n=this.pri[this.size],r=0;for(;;){let e=2*r+1;if(e>=this.size||(e+1<this.size&&this.pri[e+1]<this.pri[e]&&e++,this.pri[e]>=n))break;this.idx[r]=this.idx[e],this.pri[r]=this.pri[e],r=e}return this.idx[r]=t,this.pri[r]=n,e}topPri(){return this.pri[0]}};function np(e,t,n,r,i){return Math.abs(hu(e.map,t,r,i)-hu(e.map,n,-r,-i))<=.6}function rp(e,t,n,r,i){return e.blocked[n]||e.map.navBlock[n]?!1:Math.abs(hu(e.map,t,r,i)-hu(e.map,n,-r,-i))<=.6}var ip=class{world;dist;heap;goal=-1;version=-1;constructor(e){this.world=e,this.dist=new Float32Array(e.W*e.H),this.heap=new tp(1024)}compute(e){let t=this.world,n=t.W,r=t.H,i=this.dist;if(i.fill(1/0),this.goal=e,this.version=t.version,e<0)return;let a=this.heap;for(a.size=0,i[e]=0,a.push(e,0);a.size;){let e=a.topPri(),o=a.pop();if(e>i[o])continue;let s=o%n,c=o/n|0;for(let[l,u,d]of ep){let f=s+l,p=c+u;if(f<0||p<0||f>=n||p>=r)continue;let m=p*n+f;if(t.blocked[m]||t.map.navBlock[m])continue;if(l!==0&&u!==0){let e=c*n+f,r=p*n+s;if(!rp(t,m,e,0,-u)||!rp(t,m,r,-l,0)||!np(t,e,o,-l,0)||!np(t,r,o,0,-u))continue}else if(!np(t,m,o,-l,-u))continue;let h=e+d;h<i[m]&&(i[m]=h,a.push(m,h))}}}next(e,t){let n=this.world,r=n.W,i=n.cellAt(e,t);if(i<0)return null;let a=i%r,o=i/r|0,s=this.dist[i],c=-1;for(let[e,t,i]of ep){let l=a+e,u=o+t;if(l<0||u<0||l>=r||u>=n.H)continue;let d=u*r+l,f=this.dist[d]+(i-1)*.01;f<s&&(s=f,c=d)}return c<0?isFinite(this.dist[i])?[(a+.5)*2,(o+.5)*2]:null:[(c%r+.5)*2,((c/r|0)+.5)*2]}at(e,t){let n=this.world.cellAt(e,t);return n<0?1/0:this.dist[n]}},ap={t:0,x:0,y:0,z:0,nx:0,ny:0,nz:0,kind:-1,id:-1};function op(e,t,n,r,i,a,o,s,c,l){let u=e-o,d=t-s,f=n-c,p=u*r+d*i+f*a,m=u*u+d*d+f*f-l*l,h=p*p-m;if(h<0)return-1;let g=-p-Math.sqrt(h);return g>=0?g:m<0?0:-1}function sp(e,t,n,r,i,a,o,s,c,l,u){let d=e-o,f=n-s,p=r*r+a*a;if(p<1e-9)return d*d+f*f>c*c?-1:i>0&&t<l?(l-t)/i:i<0&&t>u?(u-t)/i:t>=l&&t<=u?0:-1;let m=d*r+f*a,h=d*d+f*f-c*c,g=m*m-p*h;if(g<0)return-1;let _=Math.sqrt(g);for(let e of[(-m-_)/p,(-m+_)/p]){if(e<0)continue;let n=t+i*e;if(n>=l&&n<=u)return e}if(i<0){let l=(u-t)/i;if(l>=0){let t=e+r*l-o,i=n+a*l-s;if(t*t+i*i<=c*c)return l}}return-1}function cp(e){let t=Gu[e.type],n=Math.sin(e.yaw),r=Math.cos(e.yaw),i=t.headY,a=0,o=t.headY-t.headR;return e.crawling&&(i=.45,a=.5,o=.55),e.type===Y.Crawler&&(a=.55),e.type===Y.Boss&&(a=.25),{head:{x:e.x+n*a,y:e.y+i,z:e.z+r*a,r:t.headR*1.15},body:{r:t.radius*.95,y0:e.y,y1:e.y+o},cores:e.type===Y.Boss?[{x:e.x+n*.5,y:e.y+2.05,z:e.z+r*.5,r:.42},{x:e.x-n*.52,y:e.y+2.35,z:e.z-r*.52,r:.42}]:[]}}function lp(e,t,n,r,i,a,o,s){let c=[];for(let l of e.enemies){if(l.dead)continue;Gu[l.type];let e=l.x-t,u=l.z-r,d=e*i+u*o;if(d<-2||d>s+2)continue;let f=cp(l),p=1/0,m=-1;for(let e of f.cores){let s=op(t,n,r,i,a,o,e.x,e.y,e.z,e.r);s>=0&&s<p&&(p=s,m=4)}let h=op(t,n,r,i,a,o,f.head.x,f.head.y,f.head.z,f.head.r);h>=0&&h<p&&(p=h,m=1);let g=sp(t,n,r,i,a,o,l.x,l.z,f.body.r,f.body.y0,f.body.y1);g>=0&&g<p-.05&&(p=g,m=n+a*g<l.y+(f.body.y1-f.body.y0)*.42&&!l.crawling&&l.type!==Y.Crawler?2:0),m>=0&&p<=s&&c.push({t:p,e:l,region:m})}return c.sort((e,t)=>e.t-t.t),c}function up(e){return e?(1+.25*(e.upgrades.dmg??0))*(e.perks.has(`overkill`)?1.35:1):1}function dp(e,t,n){return e.type===Y.Boss?t===4?3:t===1?1.5:.6:e.type===Y.Brute?t===1?Math.min(n,2):.8:t===1?n:t===2?.8:1}function fp(e,t,n,r,i,a,o,s,c,l,u,d,f=!0){if(t.dead)return!1;if(t.invuln>0)return e.events.push({e:`hit`,id:t.id,p:r?r.id:-1,dmg:0,r:i,x:l,y:u,z:d,crit:!1}),!1;let p=n,h=!1;r&&(a===`bullet`||a===`melee`)&&e.rng.chance(.1*(r.upgrades.crit??0))&&(p*=2,h=!0),e.buffs.insta>0&&t.type!==Y.Boss&&t.type!==Y.Brute&&(p=Math.max(p,t.hp+1));let g=t.hp;if(t.hp-=p,r&&(r.stats.damage+=Math.round(Math.min(g,p))),e.events.push({e:`hit`,id:t.id,p:r?r.id:-1,dmg:Math.round(p),r:i,x:l,y:u,z:d,crit:h}),t.hp<=0)return e.killEnemyBy(t,r,i,o,s,c,a),!0;r&&f&&e.give(r,m.hit,!1);let _=Gu[t.type];if(p>t.maxHp*.22&&_.knockbackResist<.5&&e.rng.chance(.6)&&(t.stagger=.3),a===`explosive`&&t.type===Y.Common&&!t.crawling&&e.rng.chance(.35)&&(t.crawling=!0,t.speed*=.4),t.type===Y.Boss){let n=t.hp/t.maxHp,r=n<.33?3:n<.66?2:1;r>t.phase&&(t.phase=r,t.flags|=r===2?16:32,t.invuln=1.6,t.state=7,t.stateT=0,e.events.push({e:`boss`,phase:r,id:t.id}),e.events.push({e:`roar`,id:t.id}))}return!1}function pp(e,t,n,r,i,a,o,s){if(t.dead)return;t.dead=!0,t.hp=0;let c=e.enemies.indexOf(t);c>=0&&e.enemies.splice(c,1);let l=Gu[t.type],u=0;if(n){let i=s===`melee`?m.meleeKill:r===1?m.headKill:m.kill;u=e.give(n,Math.round(i*(t.type===Y.Common?1:Math.min(l.pointsMult,6))),!0),n.stats.kills++,r===1&&n.stats.headshots++,n.upgrades.vamp&&n.state===0&&(n.hp=Math.min(n.maxHp,n.hp+6*n.upgrades.vamp))}let d=s===`explosive`||s===`nuke`;if(e.events.push({e:`kill`,id:t.id,p:n?n.id:-1,r,ix:i,iy:a,iz:o,t:t.type,ex:d,pts:u}),t.type===Y.Boss){e.bossAlive=!1;for(let t of e.players.values())e.give(t,m.bossKill),t.pendingPicks++,e.offerChoices(t);e.dropPowerup(t.x,t.y,t.z,0),e.events.push({e:`msg`,text:`O COLOSSO CAIU — Recompensa especial concedida`});return}n&&n.upgrades.blast&&s!==`blast`&&e.rng.chance(Math.min(.8,.2*n.upgrades.blast))&&bp(e,t.x,t.y+.9,t.z,3.5,Ku(e.round)*.7+100,n,`blast`,!1);let f=t.type===Y.Brute?1:.022;s!==`nuke`&&e.powerupsThisRound<4&&e.rng.chance(f)&&(e.powerupsThisRound++,e.dropPowerup(t.x,t.y,t.z))}function mp(e,t,n,r,i){if(i<=0)return[t,n,r];let a=e.rng.next()*Math.PI*2,o=Math.sqrt(e.rng.next())*i,s=0,c=1;Math.abs(n)>.95&&(s=1,c=0);let l=n*0-r*c,u=r*s-t*0,d=t*c-n*s,f=Math.hypot(l,u,d);l/=f,u/=f,d/=f;let p=u*r-d*n,m=d*t-l*r,h=l*n-u*t,g=Math.cos(a)*o,_=Math.sin(a)*o,v=t+l*g+p*_,y=n+u*g+m*_,b=r+d*g+h*_,x=Math.hypot(v,y,b);return[v/x,y/x,b/x]}function hp(e,t,n){if(t.state!==0&&t.state!==1||n.slot!==t.slot)return;let r=t.weapons[t.slot];if(!r)return;let i=Tu[r.id];if(!i||![n.ox,n.oy,n.oz,n.dx,n.dy,n.dz].every(Number.isFinite)||t.state===1&&i.category!==`pistol`)return;let a=e.eyeHeight(t);if(Math.hypot(n.ox-t.x,n.oy-(t.y+a),n.oz-t.z)>1.6)return;let o=Math.hypot(n.dx,n.dy,n.dz);if(o<.5)return;let s=n.dx/o,c=n.dy/o,l=n.dz/o;if(t.reloadUntil>0){if(i.shellReload)e.cancelReload(t);else return}if(r.mag<=0)return;let u=Nu(i,r.tier)/(1+.1*(t.upgrades.firerate??0))*(i.burst?1:.9);if(t.fireClock=Math.max(t.fireClock,e.time-.3),t.fireClock>e.time+.12)return;t.fireClock+=u,r.mag--,t.stats.shots++;let d=Du[r.tier],f=d.damage*up(t),p=t.ads?i.adsSpread:i.spread;if(t.sprint&&(p*=1.6),t.crouch&&(p*=.8),t.perks.has(`steady`)&&(p*=.45),t.state===1&&(p*=1.3),i.pellets>1&&(p=Math.max(p,i.adsSpread)),i.projectile){let a=i.projectile,o=yu.indexOf(a.kind);e.projectiles.push({id:e.nextId++,kind:o,owner:t.id,x:n.ox+s*.6,y:n.oy+c*.6-.1,z:n.oz+l*.6,vx:s*a.speed,vy:c*a.speed,vz:l*a.speed,fuse:a.fuse??6,damage:i.damage*f,splash:a.splash*f,radius:a.radius*(1+.12*r.tier),gravity:a.gravity,age:0,weapon:r.id}),e.events.push({e:`shot`,p:t.id,w:r.id,tier:r.tier,o:[n.ox,n.oy,n.oz],ends:[]});return}let m=[],h=new Map,g=!1;for(let r=0;r<i.pellets;r++){let[a,o,u]=mp(e,s,c,l,p),_=e.world.raycast(n.ox,n.oy,n.oz,a,o,u,i.maxRange,ap),v=_.t,y=lp(e,n.ox,n.oy,n.oz,a,o,u,v),b=i.pierce+d.pierce,x=1,S=v,C=_.kind===-1?2:0;for(let e of y){let t=e.t,r=t<=i.range?1:Math.max(.55,1-(t-i.range)/Math.max(1,i.maxRange-i.range)*.45),s=i.damage*f*dp(e.e,e.region,i.headMult)*r*x,c=n.ox+a*e.t,l=n.oy+o*e.t,d=n.oz+u*e.t,p=h.get(e.e);if(p?(p.dmg+=s,e.region===1&&(p.region=1)):h.set(e.e,{dmg:s,region:e.region,x:c,y:l,z:d}),g=!0,b--<=0){S=e.t,C=1;break}x*=.75}m.push(+(n.ox+a*S).toFixed(2),+(n.oy+o*S).toFixed(2),+(n.oz+u*S).toFixed(2),C),C===0&&(r<3&&e.events.push({e:`impact`,x:+_.x.toFixed(2),y:+_.y.toFixed(2),z:+_.z.toFixed(2),nx:_.nx,ny:_.ny,nz:_.nz,k:_.kind}),_.kind===5&&_.id>=0&&_p(e,_.id,i.damage*f,t))}g&&t.stats.hits++,e.events.push({e:`shot`,p:t.id,w:r.id,tier:r.tier,o:[+n.ox.toFixed(2),+n.oy.toFixed(2),+n.oz.toFixed(2)],ends:m});for(let[a,o]of h){let u=fp(e,a,o.dmg,t,o.region,`bullet`,s,c,l,o.x,o.y,o.z,!0);i.chain?gp(e,t,a,o.x,o.y,o.z,i.chain.targets+r.tier,i.chain.radius,o.dmg*i.chain.falloff,i.chain.falloff,[n.ox,n.oy-.15,n.oz]):!u&&t.upgrades.static&&e.rng.chance(.12*t.upgrades.static)?gp(e,t,a,o.x,o.y,o.z,2,6,Math.max(120,o.dmg*.3),1,null):u&&r.tier===3&&e.rng.chance(.15)&&gp(e,t,a,o.x,o.y,o.z,2,6,Math.max(150,o.dmg*.4),1,null)}}function gp(e,t,n,r,i,a,o,s,c,l,u){let d=u?[...u.map(e=>+e.toFixed(2)),+r.toFixed(2),+i.toFixed(2),+a.toFixed(2)]:[+r.toFixed(2),+i.toFixed(2),+a.toFixed(2)],f=new Set([n]),p=r,m=i,h=a,g=c;for(let n=0;n<o;n++){let n=null,r=s;for(let t of e.enemies){if(f.has(t)||t.dead)continue;let i=Math.hypot(t.x-p,t.y+1-m,t.z-h);i<r&&e.world.lineOfSight(p,m,h,t.x,t.y+1,t.z)&&(r=i,n=t)}if(!n)break;f.add(n);let i=n.y+Math.min(1.2,Gu[n.type].height*.6);d.push(+n.x.toFixed(2),+i.toFixed(2),+n.z.toFixed(2)),fp(e,n,g,t,0,`electric`,n.x-p,0,n.z-h,n.x,i,n.z,!0),p=n.x,m=i,h=n.z,g*=l}d.length>3&&e.events.push({e:`arc`,pts:d})}function _p(e,t,n,r){if(!e.world.secretOpen[t]&&(e.secretHp[t]-=n,e.secretHp[t]<=0)){e.world.breakSecret(t);let n=e.map.secrets[t];e.zoneOpen.add(e.map.zoneOfRoom[n.secretRoom]),e.events.push({e:`secret`,id:t,p:r?r.id:-1}),e.events.push({e:`msg`,text:`Uma passagem secreta foi revelada!`})}}function vp(e,t,n,r){if(t.state!==0||e.time<t.nextMelee||!Number.isFinite(n)||!Number.isFinite(r))return;t.nextMelee=e.time+Fu,e.cancelReload(t);let i=Math.hypot(n,r)||1,a=n/i,o=r/i,s=null,c=1/0;for(let n of e.enemies){if(n.dead)continue;let e=Gu[n.type],r=n.x-t.x,i=n.z-t.z,l=Math.hypot(r,i);l>1.9+e.radius||Math.abs(n.y-t.y)>1.6||(r*a+i*o)/(l||1)<.4&&l>e.radius+.3||l<c&&(c=l,s=n)}if(e.events.push({e:`melee`,p:t.id,hit:!!s}),s){let n=Gu[s.type];fp(e,s,150*up(t),t,0,`melee`,a,.2,o,s.x,s.y+n.height*.6,s.z,!0)}else for(let n of e.map.secrets)e.world.secretOpen[n.id]||Math.hypot(n.x-t.x,n.z-t.z)<2.9&&_p(e,n.id,150,t)}function yp(e,t,n){if(t.state!==0||t.grenades<=0||e.time<t.nextGrenade||![n.ox,n.oy,n.oz,n.dx,n.dy,n.dz].every(Number.isFinite)||Math.hypot(n.ox-t.x,n.oy-(t.y+e.eyeHeight(t)),n.oz-t.z)>1.6)return;let r=Math.hypot(n.dx,n.dy,n.dz)||1;t.grenades--,t.nextGrenade=e.time+.9,e.projectiles.push({id:e.nextId++,kind:yu.indexOf(`frag`),owner:t.id,x:n.ox+n.dx/r*.5,y:n.oy,z:n.oz+n.dz/r*.5,vx:n.dx/r*17,vy:n.dy/r*17+3,vz:n.dz/r*17,fuse:Lu,damage:0,splash:260+45*e.round,radius:Iu,gravity:20,age:0,weapon:`frag`}),e.events.push({e:`throw`,p:t.id})}function bp(e,t,n,r,i,a,o,s,c){if(e.events.push({e:`explode`,x:+t.toFixed(2),y:+n.toFixed(2),z:+r.toFixed(2),r:i,k:s}),s===`rock`||s===`boss`)for(let o of e.players.values()){let s=Math.hypot(o.x-t,o.y+.9-n,o.z-r);s<i&&e.world.lineOfSight(t,n+.2,r,o.x,o.y+1,o.z)&&e.damagePlayer(o,a*(1-s/i*.5),t,r)}else{for(let c of[...e.enemies]){let l=Gu[c.type],u=c.y+Math.min(1,l.height*.5),d=Math.hypot(c.x-t,u-n,c.z-r)-l.radius;if(d>i||!e.world.lineOfSight(t,n+.15,r,c.x,u,c.z))continue;let f=1-Math.max(0,d/i)*.6,p=c.type===Y.Boss?.6:1;fp(e,c,a*f*p,o,0,s===`blast`?`blast`:`explosive`,c.x-t,.6,c.z-r,c.x,u,c.z,!0)}if(c&&o&&o.state===0){let a=Math.hypot(o.x-t,o.y+.9-n,o.z-r);a<i*.8&&e.damagePlayer(o,Math.min(35,50*(1-a/i)),t,r)}}for(let n of e.map.props)n.breakable&&e.world.propAlive[n.id]&&Math.hypot(n.x-t,n.z-r)<i*.8&&xp(e,n.id);for(let n of e.map.secrets)!e.world.secretOpen[n.id]&&Math.hypot(n.x-t,n.z-r)<i+1&&_p(e,n.id,a,o)}function xp(e,t){if(!e.world.propAlive[t])return;e.world.destroyProp(t);let n=e.map.props[t];!e.world.propsByCell[n.cell].length&&e.map.navBlock[n.cell]&&(e.map.navBlock[n.cell]=0,e.world.version++),e.destroyed.push(t),e.events.push({e:`destroy`,id:t})}function Sp(e,t){for(let n=e.projectiles.length-1;n>=0;n--){let r=e.projectiles[n];r.age+=t;let i=yu[r.kind],a=e.players.get(r.owner)??null,o=!1,s=Math.max(1,Math.ceil(Math.hypot(r.vx,r.vy,r.vz)*t/.35)),c=t/s;for(let t=0;t<s&&!o;t++){r.vy-=r.gravity*c;let t=Math.hypot(r.vx,r.vy,r.vz);if(t<1e-4)break;let n=t*c,s=r.vx/t,l=r.vy/t,u=r.vz/t,d=e.world.raycast(r.x,r.y,r.z,s,l,u,n+.05,ap);if(i===`rock`){for(let t of e.players.values())if(t.state===0&&Math.hypot(t.x-r.x,t.y+1-r.y,t.z-r.z)<1){bp(e,r.x,r.y,r.z,r.radius,r.splash,null,`rock`,!1),o=!0;break}}else if(i!==`frag`){let t=lp(e,r.x,r.y,r.z,s,l,u,Math.min(n+.2,d.t));if(t.length){let n=t[0],c=r.x+s*n.t,d=r.y+l*n.t,f=r.z+u*n.t;fp(e,n.e,r.damage*(n.region===1?1.5:1),a,n.region,`bullet`,s,l,u,c,d,f,!0),bp(e,c,d,f,r.radius,r.splash,a,`explosive`,i===`grenade`),o=!0;break}}if(o)break;if(d.kind!==-1){if(i===`frag`){r.x=d.x+d.nx*.06,r.y=d.y+d.ny*.06,r.z=d.z+d.nz*.06;let e=r.vx*d.nx+r.vy*d.ny+r.vz*d.nz;r.vx-=1.4*e*d.nx,r.vy-=1.4*e*d.ny,r.vz-=1.4*e*d.nz,r.vx*=.6,r.vz*=.6,r.vy*=.5,d.kind===1&&Math.abs(r.vy)<1.2&&(r.vy=0,r.gravity=0,r.vx*=.7,r.vz*=.7)}else bp(e,d.x+d.nx*.15,d.y+d.ny*.15,d.z+d.nz*.15,r.radius,r.splash,a,i===`rock`?`rock`:`explosive`,i===`grenade`),o=!0}else r.x+=s*n,r.y+=l*n,r.z+=u*n}i===`frag`&&!o&&(r.gravity===0&&(r.vx*=.05**t,r.vz*=.05**t,r.y=Math.max(r.y,e.world.floorAt(r.x,r.z)+.06)),r.fuse-=t,r.fuse<=0&&(bp(e,r.x,r.y+.2,r.z,r.radius,r.splash,a,`explosive`,!0),o=!0)),(o||r.age>8)&&e.projectiles.splice(n,1)}}var Cp=22;function wp(e,t){e.state=t,e.stateT=0}function Tp(e,t,n){let r=t-e;for(;r>Math.PI;)r-=Math.PI*2;for(;r<-Math.PI;)r+=Math.PI*2;return e+Math.max(-n,Math.min(n,r))}function Ep(e,t){let n=null,r=1/0,i=new Map;if(t.type===Y.Hunter)for(let t of e.enemies)i.set(t.target,(i.get(t.target)??0)+1);for(let a of e.players.values()){if(a.state!==0)continue;let o=e.fields.get(a.id),s=o?o.at(t.x,t.z)*2:1/0;isFinite(s)||(s=Math.hypot(a.x-t.x,a.z-t.z)+200),t.type===Y.Hunter&&(s+=(i.get(a.id)??0)*3),a.id===t.target&&(s*=.85),s<r&&(r=s,n=a)}return n}function Dp(e,n){let r=e.round,i=Math.max(.55,1-r*.015),a=Math.max(.7,1-r*.01),o=new Map;for(let t of e.enemies){let n=e.world.cellAt(t.x,t.z),r=o.get(n);r||o.set(n,r=[]),r.push(t)}let s=e.world.W;for(let r of[...e.enemies]){if(r.dead)continue;let c=Gu[r.type];if(r.stateT+=n,r.attackCd-=n,r.specialCd-=n,r.invuln>0&&(r.invuln-=n),r.target<0||(e.tick+r.id)%20==0){let t=Ep(e,r);r.target=t?t.id:-1}let l=e.players.get(r.target),u=l&&l.state===0?l:null,d=0,f=0,p=0,m=!1;switch(r.stagger>0&&r.state!==0&&r.state!==3&&r.state!==5&&(r.stagger-=n,r.state!==4&&wp(r,4),r.stagger<=0&&wp(r,1)),r.state){case 0:{let t=r.type===Y.Boss?3:1.5,i=Math.min(1,r.stateT/t),a=i*i*(3-2*i);r.type!==Y.Boss&&(r.x=r.ox+(r.spawnX-r.ox)*a,r.z=r.oz+(r.spawnZ-r.oz)*a),r.stateT===n&&r.type===Y.Boss&&e.events.push({e:`roar`,id:r.id}),i>=1&&wp(r,1),r.y=e.world.floorAt(r.x,r.z);continue}case 5:if(r.stateT>2.2){let t=u?e.pickSpawner({x:u.x,z:u.z},`vent`):null;t&&(r.ox=t.x,r.oz=t.z,r.spawnX=(t.cell%s+.5)*2,r.spawnZ=(Math.floor(t.cell/s)+.5)*2,r.x=r.ox,r.z=r.oz,e.events.push({e:`vent`,id:r.id,x:t.x,z:t.z,out:!0})),r.lastProgress=e.time,r.bestDist=1/0,wp(r,0),r.stateT=.6}continue;case 4:p=0;break;case 7:p=0,m=!0,(r.type===Y.Boss&&r.stateT>=1.5||r.type!==Y.Boss&&r.stateT>1)&&wp(r,1);break;case 2:{m=!0;let t=c.windup*a;if(r.stateT>=t&&r.anim>=0&&(r.anim=-1-r.anim,u&&Math.hypot(u.x-r.x,u.z-r.z)<=c.reach+.35+.35&&Math.abs(u.y-r.y)<2.2&&e.damagePlayer(u,c.damage,r.x,r.z),r.type===Y.Brute)){e.events.push({e:`slam`,x:r.x+Math.sin(r.yaw)*1.2,z:r.z+Math.cos(r.yaw)*1.2,r:2.6});for(let t of e.players.values())t!==u&&t.state===0&&Math.hypot(t.x-r.x,t.z-r.z)<2.8&&e.damagePlayer(t,c.damage*.6,r.x,r.z)}r.stateT>=t+.45&&(r.anim<0&&(r.anim=-1-r.anim),r.attackCd=c.attackCooldown*i,wp(r,r.type===Y.Hunter?11:1)),p=r.type===Y.Hunter?r.speed*.3:0,u&&p>0&&(d=u.x-r.x,f=u.z-r.z);break}case 11:u&&(d=r.x-u.x,f=r.z-u.z),p=r.speed*.75,r.stateT>.9&&wp(r,1);break;case 3:{if(r.stateT<.35){m=!0,p=0;break}if(r.grounded){let t=r.leapTx,n=r.leapTz,i=Math.hypot(t-r.x,n-r.z),a=Math.max(.45,Math.min(.85,i/11)),o=e.world.floorAt(t,n);r.vx=(t-r.x)/a,r.vz=(n-r.z)/a,r.vy=(o-r.y+.5*Cp*a*a)/a,r.grounded=!1,e.events.push({e:`leap`,id:r.id})}r.vy-=Cp*n,r.x+=r.vx*n,r.y+=r.vy*n,r.z+=r.vz*n,e.world.collide(r,c.radius,c.height*.6)&&(r.vx*=.3,r.vz*=.3);let t=e.world.ceilAt(r.x,r.z);t>0&&r.y+c.height>t&&(r.y=t-c.height,r.vy=Math.min(0,r.vy));let i=e.world.floorAt(r.x,r.z);if(r.y<=i&&r.vy<=0){r.y=i,r.vy=0,r.grounded=!0;for(let t of e.players.values())if(t.state===0&&Math.hypot(t.x-r.x,t.z-r.z)<c.reach+.6){e.damagePlayer(t,c.damage*1.3,r.x,r.z);break}r.specialCd=3.5+e.rng.next()*3,r.attackCd=.6,wp(r,1)}r.stateT>3&&(r.grounded=!0,wp(r,1));continue}case 6:{let t=r.type===Y.Boss?.9:.7;if(r.stateT<t){m=!0,p=0;break}let i=Math.sin(r.yaw),a=Math.cos(r.yaw),o=r.type===Y.Boss?10.5:9;r.x+=i*o*n,r.z+=a*o*n;let s=e.world.collide(r,Math.min(c.radius,.8),c.height);for(let t of e.players.values())t.state!==0||r.anim<0||Math.hypot(t.x-r.x,t.z-r.z)<c.radius+.7&&(e.damagePlayer(t,r.type===Y.Boss?60:55,r.x,r.z),r.anim=-1-r.anim);for(let t of e.map.props)t.solid&&e.world.propAlive[t.id]&&t.kind!==`deadtree`&&Math.hypot(t.x-r.x,t.z-r.z)<c.radius+1.1&&xp(e,t.id);r.y=e.world.floorAt(r.x,r.z),(s||r.stateT>t+(r.type===Y.Boss?1.8:1.3))&&(r.anim<0&&(r.anim=-1-r.anim),r.specialCd=5+e.rng.next()*3,s?(r.stagger=r.type===Y.Boss?1.2:.9,wp(r,4),e.events.push({e:`slam`,x:r.x,z:r.z,r:1.5})):wp(r,1));continue}case 9:{m=!0;let t=1.1*Math.max(.75,a);if(r.stateT>=t&&r.anim>=0){r.anim=-1-r.anim;let t=r.x+Math.sin(r.yaw)*1.6,n=r.z+Math.cos(r.yaw)*1.6;e.events.push({e:`slam`,x:t,z:n,r:4.5});for(let r of e.players.values()){if(r.state!==0)continue;let i=Math.hypot(r.x-t,r.z-n);i<4.5&&e.damagePlayer(r,c.damage*(1-i/9),t,n)}for(let r of e.map.props)r.solid&&e.world.propAlive[r.id]&&r.kind!==`deadtree`&&Math.hypot(r.x-t,r.z-n)<4&&xp(e,r.id)}r.stateT>=t+.8&&(r.anim<0&&(r.anim=-1-r.anim),r.attackCd=c.attackCooldown*(r.phase===3?.7:1),wp(r,1));break}case 8:if(m=!0,r.stateT>=.9&&r.anim>=0&&(r.anim=-1-r.anim,u)){let t=r.x+Math.sin(r.yaw)*.6,n=r.y+3.3,i=r.z+Math.cos(r.yaw)*.6,a=u.x,o=u.y+.6,s=u.z,c=Math.hypot(a-t,s-i),l=Math.max(.5,c/17);e.projectiles.push({id:e.nextId++,kind:yu.indexOf(`rock`),owner:-1,x:t,y:n,z:i,vx:(a-t)/l,vy:(o-n+7*l*l)/l,vz:(s-i)/l,fuse:6,damage:0,splash:48,radius:2.8,gravity:14,age:0,weapon:`rock`})}r.stateT>=1.5&&(r.anim<0&&(r.anim=-1-r.anim),wp(r,1));break;default:{if(!u){r.state!==10&&wp(r,10),d=Math.sin(e.time*.3+r.id),f=Math.cos(e.time*.27+r.id*1.7),p=.6;break}r.state===10&&wp(r,1);let t=u.x-r.x,n=u.z-r.z,i=Math.hypot(t,n),a=u.y-r.y;if(p=r.speed,r.crawling&&(p=Math.min(p,1.4)),i<c.reach+.35&&Math.abs(a)<2&&r.attackCd<=0){r.type===Y.Boss?wp(r,9):(wp(r,2),e.events.push({e:`attack`,id:r.id})),p=0;break}let o=(e.tick+r.id)%6==0;if(r.type===Y.Leaper&&r.specialCd<=0&&i>3.5&&i<11&&Math.abs(a)<2&&o&&e.world.lineOfSight(r.x,r.y+1.2,r.z,u.x,u.y+1.2,u.z)){r.leapTx=u.x-t/i*.8,r.leapTz=u.z-n/i*.8,wp(r,3);break}if(r.type===Y.Brute&&r.specialCd<=0&&i>5&&i<15&&o&&e.world.lineOfSight(r.x,r.y+1.5,r.z,u.x,u.y+1.2,u.z)){wp(r,6),e.events.push({e:`roar`,id:r.id});break}if(r.type===Y.Crawler&&r.specialCd<=0){let t=e.fields.get(u.id);if((t?t.at(r.x,r.z):1/0)>14&&e.map.spawners.some(t=>t.kind===`vent`&&e.zoneOpen.has(e.map.zoneOfRoom[t.room]))){e.events.push({e:`vent`,id:r.id,x:r.x,z:r.z,out:!1}),wp(r,5),r.specialCd=12;continue}r.specialCd=3}if(r.type===Y.Boss&&r.specialCd<=0&&(Op(e,r,u,i),r.state!==1))break;let l=u.x,m=u.z;if(i<3.2&&Math.abs(a)<1)r.lastProgress=e.time;else{let t=e.fields.get(u.id),n=t?t.next(r.x,r.z):null;n&&(l=n[0],m=n[1]);let i=t?t.at(r.x,r.z):1/0;i<r.bestDist-.5&&(r.bestDist=i,r.lastProgress=e.time)}if(r.type===Y.Hunter&&i>3.5&&i<16){let a=-n/i,s=t/i,c=u.x+a*r.side*3.5,d=u.z+s*r.side*3.5,f=e.world.cellAt(c,d);f>=0&&!e.world.blocked[f]&&!e.map.navBlock[f]&&o!==void 0&&e.world.lineOfSight(r.x,r.y+1,r.z,c,r.y+1,d)&&(l=c*.7+l*.3,m=d*.7+m*.3),i<6&&(p*=1.2)}if(d=l-r.x,f=m-r.z,e.time-r.lastProgress>9&&i>14&&r.type!==Y.Boss){let t=e.pickSpawner({x:u.x,z:u.z});if(t){r.ox=t.x,r.oz=t.z,r.x=t.x,r.z=t.z,r.spawnX=(t.cell%s+.5)*2,r.spawnZ=(Math.floor(t.cell/s)+.5)*2,r.lastProgress=e.time,r.bestDist=1/0,wp(r,0);continue}}break}}let h=Math.hypot(d,f),g=0,_=0;h>.001&&p>0&&(g=d/h*p,_=f/h*p);let v=e.world.cellAt(r.x,r.z),y=v%s,b=v/s|0,x=0,S=0;for(let e=-1;e<=1;e++)for(let t=-1;t<=1;t++){let n=o.get((b+e)*s+y+t);if(n)for(let e of n){if(e===r||e.dead||e.state===5)continue;let t=r.x-e.x,n=r.z-e.z,i=c.radius+Gu[e.type].radius,a=t*t+n*n;if(a<i*i&&a>1e-6){let r=Math.sqrt(a),o=(i-r)/i,s=e.type===Y.Boss||e.type===Y.Brute?2:1;x+=t/r*o*s,S+=n/r*o*s}}}let C=r.type===Y.Boss?.5:3.5;g+=x*C,_+=S*C;let w=r.type===Y.Boss?3:9,T=Math.min(1,w*n);r.vx+=(g-r.vx)*T,r.vz+=(_-r.vz)*T,r.x+=r.vx*n,r.z+=r.vz*n,e.world.collide(r,r.type===Y.Boss?.85:Math.min(c.radius,.6),c.height);for(let n of e.players.values()){if(n.state===2)continue;let e=r.x-n.x,i=r.z-n.z,a=c.radius*.8+t,o=e*e+i*i;if(o<a*a&&o>1e-6&&Math.abs(n.y-r.y)<1.5){let t=Math.sqrt(o);r.x+=e/t*(a-t),r.z+=i/t*(a-t)}}e.world.collide(r,r.type===Y.Boss?.85:Math.min(c.radius,.6),c.height);let E=e.world.floorAt(r.x,r.z);r.y>E+.05?(r.vy-=Cp*n,r.y=Math.max(E,r.y+r.vy*n)):(r.y=E,r.vy=0);let D=(r.type===Y.Boss?2.2:7)*n;m&&u?r.yaw=Tp(r.yaw,Math.atan2(u.x-r.x,u.z-r.z),D):Math.hypot(r.vx,r.vz)>.3&&(r.yaw=Tp(r.yaw,Math.atan2(r.vx,r.vz),D))}for(let t=e.hazards.length-1;t>=0;t--){let r=e.hazards[t];r.t-=n,r.t<=0&&(bp(e,r.x,e.world.floorAt(r.x,r.z)+.3,r.z,r.r,r.dmg,null,`boss`,!1),e.hazards.splice(t,1))}}function Op(e,t,n,r){let i=t.phase,a=[],o=e.world.lineOfSight(t.x,t.y+2.5,t.z,n.x,n.y+1.2,n.z);if(r>5&&o&&a.push(`throw`,`throw`),i>=2&&r>6&&r<20&&o&&a.push(`charge`,`charge`),i>=2&&e.enemies.length<24&&a.push(`summon`),i>=3&&a.push(`debris`,`debris`),!a.length){t.specialCd=1.5;return}let s=e.rng.pick(a);switch(t.specialCd=(i===3?3.5:i===2?4.5:5.5)+e.rng.next()*2,s){case`throw`:wp(t,8),e.events.push({e:`throw`,p:-t.id});break;case`charge`:wp(t,6),e.events.push({e:`roar`,id:t.id});break;case`summon`:{wp(t,7),e.events.push({e:`roar`,id:t.id});let n=3+e.players.size;for(let r=0;r<n;r++){let n=e.spawnEnemy(Y.Common,{x:t.x,z:t.z});n&&(n.runner=!0,n.speed=Gu[Y.Common].runSpeed)}break}case`debris`:wp(t,7),e.events.push({e:`roar`,id:t.id});for(let t of e.players.values())if(t.state===0)for(let n=0;n<4;n++){let r=e.rng.next()*Math.PI*2,i=n===0?.3:e.rng.range(1.5,6),a=t.x+Math.cos(r)*i,o=t.z+Math.sin(r)*i,s=e.world.cellAt(a,o);if(s<0||e.world.blocked[s])continue;let c=1.6+n*.25;e.hazards.push({x:a,z:o,r:2,t:c,dmg:45}),e.events.push({e:`warn`,x:+a.toFixed(2),z:+o.toFixed(2),r:2,t:c})}}}var kp=8,Ap=12,jp=4.2,Mp=10,Np=6,Pp=4,Fp=20,Ip=class{map;world;settings;rng;time=0;tick=0;players=new Map;enemies=[];projectiles=[];powerups=[];fields=new Map;fieldTimer=0;nextId=1;round=0;phase=0;phaseT=kp;toSpawn=0;spawnTimer=0;powerupsThisRound=0;bossAlive=!1;bossCount=0;teamPoints=m.startPoints;zoneOpen=new Set;destroyed=[];secretHp;buffs={double:0,insta:0};box;boxRolls=0;pap={state:0,t:0,owner:-1,weapon:``,tier:0};events=[];hazards=[];startTime=0;endTime=0;over=!1;roundStallTimer=0;forceBruteAt=-1;constructor(e,t){this.settings=e,this.map=uu(e.seed),this.world=new Ru(this.map),this.rng=new _(v(e.seed+`:sim`)),this.zoneOpen.add(this.map.zoneOfRoom[this.map.startRoom]),this.secretHp=this.map.secrets.map(()=>500),this.box={spot:this.rng.int(0,this.map.boxSpots.length-1),state:0,t:0,weapon:``,owner:-1,uses:0},t.forEach((e,t)=>this.addPlayer(e,t))}get shared(){return this.settings.economy===`shared`}addPlayer(e,t=this.players.size){let[n,r]=this.map.playerStarts[t%this.map.playerStarts.length],i={id:e.id,name:e.name,character:g.includes(e.character)?e.character:`vega`,connected:!0,x:n,y:this.world.floorAt(n,r),z:r,yaw:0,pitch:0,crouch:!1,sprint:!1,ads:!1,lastInputTime:0,seq:0,corr:0,hp:100,maxHp:100,state:0,bleed:0,reviveProgress:0,reviver:-1,reviveTarget:-1,selfRevive:0,points:m.startPoints,weapons:[this.makeWeapon(`warden`,0,{})],slot:0,reloadUntil:0,reloadStart:0,fireClock:0,lastDamage:-99,perks:new Set,upgrades:{},grenades:2,nextMelee:0,nextGrenade:0,choices:null,pendingPicks:0,relicClaimed:!1,lastStandUsed:!1,stats:{kills:0,headshots:0,damage:0,earned:0,downs:0,revives:0,shots:0,hits:0}};this.players.set(i.id,i)}removePlayer(e){let t=this.players.get(e);t&&(t.connected=!1,t.state=2,this.events.push({e:`msg`,text:`${t.name} desconectou`}),this.players.delete(e),this.fields.delete(e),this.checkGameOver())}makeWeapon(e,t,n){let r=Tu[e],i=1+.3*(n.ammo??0);return{id:e,tier:t,mag:ju(r,t,i),reserve:Mu(r,t,i)}}pointsOf(e){return this.shared?this.teamPoints:e.points}spend(e,t){return this.pointsOf(e)<t?(this.events.push({e:`deny`,p:e.id,why:`Pontos insuficientes`}),!1):(this.shared?this.teamPoints-=t:e.points-=t,!0)}give(e,t,n=!0){let r=t;return this.buffs.double>0&&(r*=2),r=Math.round(r*(1+.2*(e.upgrades.greed??0))),this.shared?this.teamPoints+=r:e.points+=r,e.stats.earned+=r,n&&this.events.push({e:`pts`,p:e.id,n:r}),r}handle(e,t){let n=this.players.get(e);if(n&&!this.over&&t&&typeof t==`object`)switch(t.t){case`input`:return this.onInput(n,t);case`fire`:return hp(this,n,t);case`reload`:return this.startReload(n);case`switch`:return this.switchWeapon(n,t.slot);case`use`:return this.onUse(n,t.kind,t.id);case`melee`:return vp(this,n,t.dx,t.dz);case`grenade`:return yp(this,n,t);case`revive`:n.reviveTarget=typeof t.target==`number`?t.target:-1;return;case`pick`:return this.pickUpgrade(n,t.index)}}onInput(e,t){if(![t.x,t.y,t.z,t.yaw,t.pitch].every(Number.isFinite)||(e.seq=t.seq|0,e.yaw=t.yaw,e.pitch=Math.max(-1.55,Math.min(1.55,t.pitch)),e.crouch=!!t.crouch,e.sprint=!!t.sprint,e.ads=!!t.ads,e.state===2))return;let n=Math.max(.05,Math.min(1,this.time-e.lastInputTime));e.lastInputTime=this.time;let r=(e.perks.has(`swift`)?1.15:1)*(1+.08*(e.upgrades.speed??0)),i=(e.state===1?d+.5:7*r*1.3)+1,a=t.x-e.x,o=t.z-e.z,s=Math.hypot(a,o),c=i*n+.35,l={x:t.x,y:t.y,z:t.z};this.world.collide(l,.3,1);let u=Math.hypot(l.x-t.x,l.z-t.z)>.2,f=this.world.floorAt(t.x,t.z),p=t.y<f-.6||t.y>f+6;s>c||u||p?e.corr++:(e.x=t.x,e.y=t.y,e.z=t.z)}startReload(e){let t=e.weapons[e.slot];if(!t||e.state===2||this.time<e.reloadUntil)return;let n=Tu[t.id],r=ju(n,t.tier,1+.3*(e.upgrades.ammo??0));if(t.mag>=r||t.reserve<=0)return;let i=this.reloadTime(e,n,t.mag);e.reloadStart=this.time,e.reloadUntil=this.time+i}reloadTime(e,t,n){let r=t.reload;if(t.shellReload){let i=e.weapons[e.slot],a=ju(t,i.tier,1+.3*(e.upgrades.ammo??0));r=.35+t.shellReload*Math.min(a-n,i.reserve)}return e.perks.has(`quick`)&&(r*=.5),r/=1+.2*(e.upgrades.reload??0),r}finishReload(e){let t=e.weapons[e.slot];if(!t)return;let n=ju(Tu[t.id],t.tier,1+.3*(e.upgrades.ammo??0)),r=Math.min(n-t.mag,t.reserve);t.mag+=r,t.reserve-=r,e.reloadUntil=0}cancelReload(e){if(e.reloadUntil<=0)return;let t=e.weapons[e.slot];if(t){let n=Tu[t.id];if(n.shellReload){let r=(e.perks.has(`quick`)?.5:1)/(1+.2*(e.upgrades.reload??0)),i=Math.floor(((this.time-e.reloadStart)/r-.35)/n.shellReload),a=ju(n,t.tier,1+.3*(e.upgrades.ammo??0)),o=Math.max(0,Math.min(i,a-t.mag,t.reserve));t.mag+=o,t.reserve-=o}}e.reloadUntil=0}switchWeapon(e,t){!Number.isInteger(t)||t<0||t>=e.weapons.length||t===e.slot||(this.cancelReload(e),e.slot=t,e.fireClock=Math.max(e.fireClock,this.time+.3))}maxWeapons(e){return 2+ +!!e.upgrades.mule}giveWeapon(e,t,n=0){let r=this.makeWeapon(t,n,e.upgrades);this.cancelReload(e);let i=e.weapons.findIndex(e=>e.id===t);i>=0?(e.weapons[i]=r,e.slot=i):(e.weapons.length<this.maxWeapons(e)?(e.weapons.push(r),e.slot=e.weapons.length-1):e.weapons[e.slot]=r,e.fireClock=Math.max(e.fireClock,this.time+.4))}near(e,t,n,r=0){return Math.hypot(e.x-t,e.z-n)<=p+r}onUse(e,t,n){if(e.state!==0||!Number.isInteger(n))return;let r=this.map;switch(t){case`door`:{let t=r.doors[n];if(!t||this.world.doorOpen[n]||!this.near(e,t.x,t.z,t.width/2)||!this.spend(e,t.cost))return;this.world.openDoor(n),this.zoneOpen.add(r.zoneOfRoom[t.a]),this.zoneOpen.add(r.zoneOfRoom[t.b]),this.events.push({e:`door`,id:n,p:e.id});return}case`wall`:{let t=r.wallbuys[n];if(!t||!this.near(e,t.x,t.z)||!this.zoneOpen.has(r.zoneOfRoom[t.room]))return;let i=Tu[t.weapon],a=e.weapons.find(e=>e.id===t.weapon);if(a){let n=Mu(i,a.tier,1+.3*(e.upgrades.ammo??0));if(a.reserve>=n){this.events.push({e:`deny`,p:e.id,why:`Munição cheia`});return}if(!this.spend(e,Pu(i,a.tier)))return;a.reserve=n,this.events.push({e:`buy`,p:e.id,what:`ammo`,item:t.weapon})}else{if(!this.spend(e,i.wallCost??1500))return;this.giveWeapon(e,t.weapon),this.events.push({e:`buy`,p:e.id,what:`weapon`,item:t.weapon})}return}case`perk`:{let t=r.perks[n];if(!t||!this.near(e,t.useX,t.useZ,.5)||!this.zoneOpen.has(r.zoneOfRoom[t.room]))return;if(e.perks.has(t.perk)){this.events.push({e:`deny`,p:e.id,why:`Você já possui esta vantagem`});return}if(!this.spend(e,tu[t.perk].cost))return;this.grantPerk(e,t.perk),this.events.push({e:`buy`,p:e.id,what:`perk`,item:t.perk});return}case`relic`:{let t=r.relic;if(!t||n!==0||!this.near(e,t.useX,t.useZ,.5)||e.relicClaimed)return;let i=r.secrets.find(e=>e.secretRoom===t.room);if(!i||!this.world.secretOpen[i.id])return;e.relicClaimed=!0;let a=Object.keys(tu).filter(t=>!e.perks.has(t));if(a.length){let t=this.rng.pick(a);this.grantPerk(e,t),this.events.push({e:`buy`,p:e.id,what:`relic`,item:t})}else this.give(e,3e3);e.pendingPicks++,this.offerChoices(e);return}case`box`:return this.useBox(e,n);case`pap`:return this.usePap(e)}}grantPerk(e,t){e.perks.add(t),t===`vitality`&&(e.maxHp=250,e.hp=250)}useBox(e,t){let n=this.box;if(t!==n.spot)return;let r=this.map.boxSpots[t];if(this.near(e,r.useX,r.useZ,.5)&&this.zoneOpen.has(this.map.zoneOfRoom[r.room])){if(n.state===0){if(!this.spend(e,950))return;if(n.state=1,n.t=jp,n.owner=e.id,n.uses++,this.boxRolls++,this.boxRolls>=5&&this.map.boxSpots.length>1&&this.rng.chance(.16))n.weapon=`skull`,this.boxRolls=0;else{let t=Object.values(Tu).filter(t=>t.boxWeight>0&&!e.weapons.some(e=>e.id===t.id));n.weapon=this.rng.weighted(t,e=>e.boxWeight).id}this.events.push({e:`boxroll`,spot:t,p:e.id})}else n.state===2&&n.owner===e.id&&n.weapon!==`skull`&&(this.giveWeapon(e,n.weapon),this.events.push({e:`buy`,p:e.id,what:`box`,item:n.weapon}),n.state=0,n.owner=-1,n.weapon=``)}}usePap(e){let t=this.map.pap;if(!this.near(e,t.useX,t.useZ,.5)||!this.zoneOpen.has(this.map.zoneOfRoom[t.room]))return;let n=this.pap;if(n.state===0){let t=e.weapons[e.slot];if(!t)return;if(t.tier>=3){this.events.push({e:`deny`,p:e.id,why:`Arma no nível máximo`});return}if(!this.spend(e,Ou[t.tier]))return;this.cancelReload(e),e.weapons.splice(e.slot,1),e.slot=Math.max(0,Math.min(e.slot,e.weapons.length-1)),n.state=1,n.t=Pp,n.owner=e.id,n.weapon=t.id,n.tier=t.tier+1,this.events.push({e:`pap`,p:e.id,tier:n.tier})}else n.state===2&&n.owner===e.id&&(this.giveWeapon(e,n.weapon,n.tier),this.events.push({e:`buy`,p:e.id,what:`pap`,item:n.weapon}),n.state=0,n.owner=-1,n.weapon=``)}offerChoices(e){if(e.choices||e.pendingPicks<=0)return;let t=xu.filter(t=>(e.upgrades[t]??0)<bu[t].max),n=[];for(;n.length<3&&n.length<t.length;){let e=this.rng.weighted(t.filter(e=>!n.includes(e)),e=>Su[bu[e].rarity]);n.push(e)}e.choices=n.length?n:null}pickUpgrade(e,t){if(!e.choices||!Number.isInteger(t)||t<0||t>=e.choices.length)return;let n=e.choices[t];if(e.upgrades[n]=(e.upgrades[n]??0)+1,e.choices=null,e.pendingPicks=Math.max(0,e.pendingPicks-1),n===`ammo`)for(let t of e.weapons){let n=Tu[t.id];t.reserve=Math.max(t.reserve,Mu(n,t.tier,1+.3*e.upgrades.ammo))}this.events.push({e:`pick`,p:e.id,up:n}),this.offerChoices(e)}damagePlayer(e,t,n,r){if(e.state!==0||this.over)return;let i=t*.88**(e.upgrades.armor??0);this.settings.difficulty===`hard`&&(i*=1.3),e.hp-=i,e.lastDamage=this.time,this.events.push({e:`hurt`,p:e.id,dmg:Math.round(i),fx:n,fz:r}),e.hp<=0&&this.downPlayer(e)}downPlayer(e){e.hp=0,e.stats.downs++,e.state=1,e.bleed=30,e.reviveProgress=0,e.reviver=-1,this.cancelReload(e),e.perks.clear(),e.maxHp=100;let t=e.weapons.findIndex(e=>Tu[e.id].category===`pistol`);t>=0&&(e.slot=t),e.upgrades.laststand&&!e.lastStandUsed&&(e.lastStandUsed=!0,e.selfRevive=4),this.events.push({e:`down`,p:e.id}),this.checkGameOver()}revive(e,t){e.state=0,e.hp=Math.round(e.maxHp*.6),e.bleed=0,e.reviveProgress=0,e.reviver=-1,e.selfRevive=0,e.lastDamage=this.time,this.events.push({e:`revived`,p:e.id,by:t?t.id:e.id}),t&&t!==e&&(t.stats.revives++,this.give(t,m.revive))}checkGameOver(){if(this.over)return;let e=[...this.players.values()];e.length===0?this.endGame():e.some(e=>e.state===0||e.state===1&&e.selfRevive>0)||this.endGame()}endGame(){this.over||(this.over=!0,this.phase=3,this.endTime=this.time,this.events.push({e:`over`}))}step(e){this.over?(this.time+=e,this.tick++):(this.time+=e,this.tick++,this.updatePhase(e),this.updatePlayers(e),this.updateFields(e),Dp(this,e),Sp(this,e),this.updatePowerups(e),this.updateMachines(e),this.buffs.double>0&&(this.buffs.double=Math.max(0,this.buffs.double-e)),this.buffs.insta>0&&(this.buffs.insta=Math.max(0,this.buffs.insta-e)))}updatePhase(e){if(this.phaseT-=e,this.phase===0||this.phase===2){this.phaseT<=0&&this.startRound(this.round+1);return}if(this.phase!==1)return;let t=this.enemies.length,n=Math.min(28,20+this.players.size*2);if(this.spawnTimer-=e,this.toSpawn>0&&t<n&&this.spawnTimer<=0&&(this.spawnEnemy(this.pickSpawnType())?(this.toSpawn--,this.spawnTimer=Xu(this.round)*(.6+this.rng.next()*.8)/Math.sqrt(Math.max(1,this.players.size))):this.spawnTimer=.5),this.toSpawn<=0&&this.enemies.length===0&&this.endRound(),this.toSpawn<=0&&this.enemies.length<=3){if(this.roundStallTimer+=e,this.roundStallTimer>45)for(let e of this.enemies)e.runner=!0,e.speed=Math.max(e.speed,5)}else this.roundStallTimer=0}startRound(e){this.round=e,e===1&&(this.startTime=this.time),this.phase=1,this.phaseT=0,this.powerupsThisRound=0;let t=Math.max(1,this.players.size);this.toSpawn=qu(e,t);let n=Ju(e);n&&(this.toSpawn=Math.round(this.toSpawn*.4)),this.spawnTimer=2,this.forceBruteAt=!n&&e>=10&&e%5==0?Math.floor(this.toSpawn/2):-1;for(let e of this.players.values()){if(e.state===2){let t=[...this.players.values()].find(e=>e.state===0),[n,r]=t?[t.x,t.z]:this.map.playerStarts[0];e.x=n,e.z=r,e.y=this.world.floorAt(n,r),e.corr++,e.state=0,e.hp=100,e.maxHp=100,e.weapons=[this.makeWeapon(`warden`,0,e.upgrades)],e.slot=0,e.grenades=2,this.events.push({e:`respawn`,p:e.id})}e.state===0&&(e.grenades=Math.min(4,e.grenades+2))}this.events.push({e:`round`,n:e,boss:n}),n&&this.spawnEnemy(Y.Boss)&&(this.bossAlive=!0)}endRound(){if(this.phase=2,this.phaseT=Ap,this.events.push({e:`roundEnd`,n:this.round}),this.round%3==0)for(let e of this.players.values())e.pendingPicks++,this.offerChoices(e)}pickSpawnType(){let e=this.round,t=[Y.Common,Y.Crawler,Y.Hunter,Y.Leaper,Y.Brute],n=e=>this.enemies.filter(t=>t.type===e).length;return this.forceBruteAt>=0&&this.toSpawn<=this.forceBruteAt?(this.forceBruteAt=-1,Y.Brute):this.rng.weighted(t,t=>{let r=Gu[t];return e<r.introRound||t===Y.Brute&&n(Y.Brute)>=1+Math.floor((e-10)/8)?0:t===Y.Common?r.weight:r.weight*Math.min(1.6,.6+(e-r.introRound)*.08)})}spawnEnemy(e,t){let n=this.pickSpawner(t);if(!n)return null;let r=Gu[e],i=this.round,a=Ku(i)*r.hpMult;e===Y.Brute&&(a=Ku(i)*4+1500),e===Y.Boss&&(a=26e3*(1+.6*(this.players.size-1))*(1+.5*this.bossCount),this.bossCount++),this.settings.difficulty===`hard`&&(a*=1.35);let o=e!==Y.Common||this.rng.chance(Yu(i)),s=e===Y.Common?o?r.runSpeed*this.rng.range(.85,1.12):r.walkSpeed*this.rng.range(.85,1.3):r.runSpeed*this.rng.range(.92,1.08),c=(n.cell%this.map.w+.5)*2,l=(Math.floor(n.cell/this.map.w)+.5)*2,u={id:this.nextId++,type:e,x:n.x+n.nx*.2,y:this.world.floorAt(c,l),z:n.z+n.nz*.2,vx:0,vy:0,vz:0,yaw:Math.atan2(n.nx,n.nz),hp:a,maxHp:a,state:0,stateT:0,target:-1,speed:Math.min(s*(1+Math.max(0,i-20)*.01),r.runSpeed*1.25),runner:o,crawling:!1,flags:0,attackCd:0,specialCd:2+this.rng.next()*3,grounded:!0,spawnX:c,spawnZ:l,lastProgress:this.time,bestDist:1/0,side:this.rng.chance(.5)?1:-1,phase:1,ox:n.x,oz:n.z,leapTx:0,leapTz:0,invuln:0,stagger:0,dead:!1,anim:this.rng.int(0,255)};if(e===Y.Boss){let e=this.map.rooms.filter(e=>this.zoneOpen.has(this.map.zoneOfRoom[e.id])&&e.type!==`corridor`&&e.type!==`tunnel`&&e.type!==`secret`).sort((e,t)=>t.w*t.h-e.w*e.h)[0];if(e)for(let t=0;t<40;t++){let t=(e.x+this.rng.int(1,e.w-2)+.5)*2,n=(e.y+this.rng.int(1,e.h-2)+.5)*2,r=this.world.cellAt(t,n);if(r>=0&&!this.world.blocked[r]&&!this.map.navBlock[r]){u.x=t,u.z=n,u.y=this.world.floorAt(t,n),u.spawnX=t,u.spawnZ=n;break}}u.invuln=3}return this.enemies.push(u),u}pickSpawner(e,t){let n=[...this.players.values()].filter(e=>e.state!==2),r=this.map.spawners.filter(e=>this.zoneOpen.has(this.map.zoneOfRoom[e.room])&&(!t||e.kind===t));if(!r.length)return null;let i=r.map(t=>{let r=1/0,i=e?[e]:n;for(let e of i)r=Math.min(r,Math.hypot(e.x-t.x,e.z-t.z));let a=r<5?.05:r<30?1.5:r<50?.5:.12;return i.length||(a=1),{s:t,w:a}});return this.rng.weighted(i,e=>e.w).s}updatePlayers(e){for(let t of this.players.values())if(t.state===0){t.reloadUntil>0&&this.time>=t.reloadUntil&&this.finishReload(t);let n=t.perks.has(`regen`),r=n?1.5:4.5;this.time-t.lastDamage>r&&t.hp<t.maxHp&&(t.hp=Math.min(t.maxHp,t.hp+(n?45:22)*e));let i=t.upgrades.regen??0;i&&t.hp<t.maxHp&&(t.hp=Math.min(t.maxHp,t.hp+4*i*e));let a=this.players.get(t.reviveTarget);a&&a.state===1&&Math.hypot(a.x-t.x,a.z-t.z)<=2.2&&(a.reviver===-1||a.reviver===t.id)&&(a.reviver=t.id,a.reviveProgress+=e/(3*(t.perks.has(`quick`)?.5:1)),a.reviveProgress>=1&&(this.revive(a,t),t.reviveTarget=-1))}else if(t.state===1){if(t.reloadUntil>0&&this.time>=t.reloadUntil&&this.finishReload(t),t.selfRevive>0&&(t.selfRevive-=e,t.reviveProgress=1-t.selfRevive/4,t.selfRevive<=0)){this.revive(t,null);continue}let n=this.players.get(t.reviver);!(n&&n.state===0&&n.reviveTarget===t.id&&Math.hypot(n.x-t.x,n.z-t.z)<=2.2)&&t.selfRevive<=0&&(t.reviver=-1,t.reviveProgress=0,t.bleed-=e,t.bleed<=0&&(t.state=2,t.weapons=[],this.events.push({e:`dead`,p:t.id}),this.checkGameOver()))}}updateFields(e){this.fieldTimer-=e;let t=[...this.fields.values()].some(e=>e.version!==this.world.version);if(!(this.fieldTimer>0&&!t)){this.fieldTimer=.25;for(let e of this.players.values()){let t=this.fields.get(e.id);t||(t=new ip(this.world),this.fields.set(e.id,t));let n=this.world.cellAt(e.x,e.z);(n!==t.goal||t.version!==this.world.version)&&t.compute(n)}}}updatePowerups(e){for(let t=this.powerups.length-1;t>=0;t--){let n=this.powerups[t];if(n.ttl-=e,n.ttl<=0)this.powerups.splice(t,1);else for(let e of this.players.values())if(e.state===0&&Math.hypot(e.x-n.x,e.z-n.z)<1.4&&Math.abs(e.y-n.y)<2){this.applyPowerup(n.kind,e),this.powerups.splice(t,1);break}}}dropPowerup(e,t,n,r){let i=r??this.rng.int(0,vu.length-1);this.powerups.push({id:this.nextId++,kind:i,x:e,y:t+.9,z:n,ttl:26})}applyPowerup(e,t){let n=vu[e];switch(this.events.push({e:`power`,k:n,p:t.id}),n){case`ammo`:for(let e of this.players.values()){for(let t of e.weapons)t.reserve=Mu(Tu[t.id],t.tier,1+.3*(e.upgrades.ammo??0));e.grenades=4}break;case`double`:this.buffs.double=30;break;case`insta`:this.buffs.insta=30;break;case`nuke`:for(let e of[...this.enemies])e.type!==Y.Boss&&e.type!==Y.Brute&&this.killEnemyBy(e,null,0,0,1,0,`nuke`);for(let e of this.players.values())this.give(e,m.nuke);break;case`cash`:for(let e of this.players.values())this.give(e,m.cash)}}killEnemyBy(e,t,n,r,i,a,o){pp(this,e,t,n,r,i,a,o)}updateMachines(e){let t=this.box;if(t.state!==0&&(t.t-=e,t.t<=0)){if(t.state===1){if(t.weapon===`skull`){let e=this.players.get(t.owner);e&&(this.shared?this.teamPoints+=950:e.points+=950),t.state=3,t.t=Np}else t.state=2,t.t=Mp}else if(t.state===2)t.state=0,t.owner=-1,t.weapon=``;else if(t.state===3){let e=t.spot,n=e;for(;n===e;)n=this.rng.int(0,this.map.boxSpots.length-1);t.spot=n,t.state=0,t.owner=-1,t.weapon=``,this.events.push({e:`boxmove`,from:e,to:n})}}let n=this.pap;n.state!==0&&(n.t-=e,n.t<=0&&(n.state===1?(n.state=2,n.t=Fp):(n.state=0,n.owner=-1,n.weapon=``)))}eyeHeight(e){return e.state===1?o:e.crouch?a:i}snapshot(){let e=[];for(let t of this.players.values())e.push({id:t.id,name:t.name,ch:t.character,x:Lp(t.x),y:Lp(t.y),z:Lp(t.z),yaw:Lp(t.yaw),pitch:Lp(t.pitch),crouch:t.crouch,ads:t.ads,sprint:t.sprint,hp:Math.ceil(t.hp),maxHp:t.maxHp,st:t.state,bleed:Lp(t.bleed),rv:Lp(t.reviveProgress),pts:this.shared?this.teamPoints:t.points,slot:t.slot,w:t.weapons.map(e=>({...e})),rl:t.reloadUntil>0?Lp(t.reloadUntil-this.time):0,perks:[...t.perks],up:{...t.upgrades},gren:t.grenades,choice:t.choices,picks:t.pendingPicks,kills:t.stats.kills,relic:t.relicClaimed,corr:t.corr,ack:t.seq,conn:t.connected});let t=this.enemies.map(e=>[e.id,e.type,Lp(e.x),Lp(e.y),Lp(e.z),Lp(e.yaw),Math.ceil(e.hp/e.maxHp*1e3),e.state,e.flags|+!!e.runner|(e.crawling?2:0),e.anim]),n={tick:this.tick,time:Lp(this.time),round:this.round,phase:this.phase,phaseT:Lp(Math.max(0,this.phaseT)),left:this.toSpawn+this.enemies.length,team:this.teamPoints,eco:this.settings.economy,players:e,enemies:t,proj:this.projectiles.map(e=>[e.id,e.kind,Lp(e.x),Lp(e.y),Lp(e.z)]),doors:[...this.world.doorOpen].flatMap((e,t)=>e?[t]:[]),secrets:[...this.world.secretOpen].flatMap((e,t)=>e?[t]:[]),destroyed:this.destroyed,box:{...this.box,t:Lp(this.box.t)},pap:{...this.pap,t:Lp(this.pap.t)},powerups:this.powerups.map(e=>[e.id,e.kind,Lp(e.x),Lp(e.y),Lp(e.z),Lp(e.ttl)]),buffs:{double:Lp(this.buffs.double),insta:Lp(this.buffs.insta)},ev:this.events};return this.over&&(n.stats=this.stats()),this.events=[],n}stats(){return{round:this.round,duration:Math.max(0,(this.endTime||this.time)-this.startTime),seed:this.settings.seed,players:[...this.players.values()].map(e=>({id:e.id,name:e.name,ch:e.character,...e.stats}))}}};function Lp(e){return Math.round(e*1e3)/1e3}var Rp=class{local=!0;onMessage=null;onClose=null;sim;acc=0;queue=[];constructor(e,t){this.sim=new Ip(e,[t])}start(){this.onMessage?.({t:`start`,settings:this.sim.settings,you:[...this.sim.players.keys()][0],players:[...this.sim.players.values()].map(e=>({id:e.id,name:e.name,character:e.character}))}),this.onMessage?.({t:`snap`,s:this.sim.snapshot()})}send(e){this.queue.push(e)}update(t,n){let r=[...this.sim.players.keys()][0];if(n){this.queue=this.queue.filter(e=>e.t===`pick`);for(let e of this.queue)this.sim.handle(r,e);this.queue=[];return}for(let e of this.queue)this.sim.handle(r,e);this.queue=[],this.acc+=Math.min(t,.25);let i=!1;for(;this.acc>=e;)this.acc-=e,this.sim.step(e),i=!0;i&&this.onMessage?.({t:`snap`,s:this.sim.snapshot()})}close(){}},zp=class{local=!1;onMessage=null;onClose=null;onOpen=null;ws;outbox=[];rtt=0;pingTimer;constructor(e){let t=e??void 0??`${location.protocol===`https:`?`wss`:`ws`}://${location.host}/ws`;this.ws=new WebSocket(t),this.ws.onopen=()=>{for(let e of this.outbox)this.ws.send(e);this.outbox=[],this.onOpen?.()},this.ws.onmessage=e=>{let t;try{t=JSON.parse(e.data)}catch{return}t.t===`pong`?this.rtt=performance.now()-t.time:this.onMessage?.(t)},this.ws.onclose=()=>{clearInterval(this.pingTimer),this.onClose?.(`Conexão com o servidor encerrada`)},this.ws.onerror=()=>{},this.pingTimer=setInterval(()=>this.send({t:`ping`,time:performance.now()}),2e3)}get open(){return this.ws.readyState===WebSocket.OPEN}send(e){let t=JSON.stringify(e);this.ws.readyState===WebSocket.OPEN?this.ws.send(t):this.ws.readyState===WebSocket.CONNECTING&&this.outbox.push(t)}update(){}close(){clearInterval(this.pingTimer),this.onClose=null;try{this.ws.close()}catch{}}},Bp=`apocalypse-protocol.prefs.v1`,Vp=`apocalypse-protocol.records.v1`,Hp={name:`Sobrevivente`,character:`vega`,sensitivity:1,fov:80,volume:.8,music:.6,quality:1,invertY:!1,toggleAds:!1,showFps:!1};function Up(e,t,n,r){return typeof e==`number`&&Number.isFinite(e)?Math.max(t,Math.min(n,e)):r}function Wp(e){let t=e??{};return{name:typeof t.name==`string`&&t.name.trim()?t.name.trim().slice(0,16):Hp.name,character:g.includes(t.character)?t.character:Hp.character,sensitivity:Up(t.sensitivity,.2,3,1),fov:Up(t.fov,65,105,80),volume:Up(t.volume,0,1,.8),music:Up(t.music,0,1,.6),quality:Math.round(Up(t.quality,0,2,1)),invertY:!!t.invertY,toggleAds:!!t.toggleAds,showFps:!!t.showFps}}function Gp(){try{return Wp(JSON.parse(localStorage.getItem(Bp)??`null`))}catch{return{...Hp}}}function Kp(e){try{localStorage.setItem(Bp,JSON.stringify(e))}catch{}}function qp(){try{let e=JSON.parse(localStorage.getItem(Vp)??`null`)??{};return{bestRound:e.bestRound|0,bestKills:e.bestKills|0,games:e.games|0}}catch{return{bestRound:0,bestKills:0,games:0}}}function Jp(e,t){let n=qp(),r=e>n.bestRound;n.bestRound=Math.max(n.bestRound,e),n.bestKills=Math.max(n.bestKills,t),n.games++;try{localStorage.setItem(Vp,JSON.stringify(n))}catch{}return{newBest:r,rec:n}}var $=(e,t=document)=>t.querySelector(e),Yp=e=>e.replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`})[e]),Xp=e=>`#`+e.toString(16).padStart(6,`0`);new class{prefs=Gp();ui=$(`#ui`);gameRoot=$(`#game`);screen=`main`;prevScreen=`main`;game=null;transport=null;lobby=null;soloSettings={seed:y(),economy:`individual`,difficulty:`normal`};lastStats=null;pendingJoin=``;constructor(){let e=new URLSearchParams(location.search),t=e.get(`room`);t&&(this.pendingJoin=t.toUpperCase().slice(0,8)),document.addEventListener(`pointerlockchange`,()=>{document.pointerLockElement&&this.screen===`none`&&(this.ui.innerHTML=``,this.ui.className=`ui hidden`)}),window.addEventListener(`keydown`,e=>{e.code===`Escape`&&this.screen===`pause`&&this.game&&(e.preventDefault(),this.resume())}),this.show(this.pendingJoin?`join`:`main`);let n=e.get(`autostart`);n&&(this.soloSettings.seed=n,this.startSolo()),window.__app=this}get currentGame(){return this.game}show(e){switch(e!==`settings`&&e!==`controls`&&(this.prevScreen=e),this.screen=e,this.ui.className=`ui `+(e===`none`?`hidden`:e===`pause`||e===`over`||e===`loading`?`overlay`:`menu`),e){case`main`:return this.renderMain();case`solo`:return this.renderSolo();case`join`:return this.renderJoin();case`lobby`:return this.renderLobby();case`settings`:return this.renderSettings();case`controls`:return this.renderControls();case`loading`:this.ui.innerHTML=`<div class="panel center"><div class="loader"></div><h2>Gerando instalação</h2><p class="muted">Construindo mapa procedural, texturas e criaturas...</p></div>`;return;case`pause`:return this.renderPause();case`over`:return this.renderOver();case`none`:this.ui.innerHTML=``;return}}toast(e,t=!0){let n=document.createElement(`div`);n.className=`toast`+(t?` bad`:``),n.textContent=e,document.body.appendChild(n),setTimeout(()=>n.remove(),3500)}charPicker(e,t=[]){return`<div class="chars">${h.map(n=>`
      <button class="char ${n.id===e?`sel`:``}" data-char="${n.id}" ${t.includes(n.id)&&n.id!==e?`data-taken="1"`:``}>
        <span class="char-swatch" style="background:linear-gradient(160deg, ${Xp(n.color)}, ${Xp(n.accent)})"><b>${n.name[0]}</b></span>
        <span class="char-name">${n.name}</span><span class="char-role">${n.role}</span>
      </button>`).join(``)}</div>`}bindChars(e){this.ui.querySelectorAll(`[data-char]`).forEach(t=>t.onclick=()=>e(t.dataset.char))}renderMain(){let e=qp();this.ui.innerHTML=`
      <div class="title-wrap">
        <h1 class="title">APOCALYPSE<span>PROTOCOL</span></h1>
        <p class="tag">Sobrevivência cooperativa em rodadas infinitas</p>
      </div>
      <div class="panel main-panel">
        <label class="field"><span>Nome</span><input id="name" maxlength="16" value="${Yp(this.prefs.name)}"></label>
        <div class="field"><span>Sobrevivente</span>${this.charPicker(this.prefs.character)}</div>
        <div class="btns">
          <button class="btn primary" id="b-solo">Jogar Solo</button>
          <button class="btn" id="b-create">Criar Sala Online</button>
          <button class="btn" id="b-join">Entrar com Código</button>
          <div class="row"><button class="btn small" id="b-settings">Configurações</button><button class="btn small" id="b-controls">Controles</button></div>
        </div>
        <p class="muted rec">${e.games?`Recorde: rodada <b>${e.bestRound}</b> · ${e.bestKills} abates · ${e.games} partidas`:`Nenhuma partida registrada ainda`}</p>
      </div>`;let t=$(`#name`,this.ui);t.oninput=()=>{this.prefs.name=t.value.trim().slice(0,16)||`Sobrevivente`,Kp(this.prefs)},this.bindChars(e=>{this.prefs.character=e,Kp(this.prefs),this.renderMain()}),$(`#b-solo`,this.ui).onclick=()=>this.show(`solo`),$(`#b-create`,this.ui).onclick=()=>this.connect({t:`create`}),$(`#b-join`,this.ui).onclick=()=>this.show(`join`),$(`#b-settings`,this.ui).onclick=()=>this.show(`settings`),$(`#b-controls`,this.ui).onclick=()=>this.show(`controls`)}renderSolo(){let e=this.soloSettings;this.ui.innerHTML=`
      <div class="panel">
        <h2>Partida Solo</h2>
        <label class="field"><span>Semente do mapa</span><div class="row"><input id="seed" maxlength="24" value="${Yp(e.seed)}"><button class="btn small" id="rnd">Aleatória</button></div></label>
        <label class="field"><span>Dificuldade</span><select id="diff"><option value="normal">Normal</option><option value="hard" ${e.difficulty===`hard`?`selected`:``}>Difícil (+30% dano recebido, inimigos mais rápidos)</option></select></label>
        <p class="muted">A mesma semente sempre gera o mesmo mapa. Compartilhe para desafiar amigos.</p>
        <div class="row"><button class="btn" id="back">Voltar</button><button class="btn primary" id="go">Começar</button></div>
      </div>`;let t=$(`#seed`,this.ui);$(`#rnd`,this.ui).onclick=()=>{t.value=y()},$(`#back`,this.ui).onclick=()=>this.show(`main`),$(`#go`,this.ui).onclick=()=>{let e=t.value.replace(/[^A-Za-z0-9_-]/g,``).slice(0,24)||y();this.soloSettings={seed:e,economy:`individual`,difficulty:$(`#diff`,this.ui).value===`hard`?`hard`:`normal`},this.startSolo()}}renderJoin(){this.ui.innerHTML=`
      <div class="panel">
        <h2>Entrar em Sala</h2>
        <label class="field"><span>Código da sala</span><input id="code" class="code-input" maxlength="8" value="${Yp(this.pendingJoin)}" placeholder="ABCDE"></label>
        <label class="field"><span>Nome</span><input id="name" maxlength="16" value="${Yp(this.prefs.name)}"></label>
        <div class="row"><button class="btn" id="back">Voltar</button><button class="btn primary" id="go">Entrar</button></div>
      </div>`,$(`#back`,this.ui).onclick=()=>{this.pendingJoin=``,history.replaceState(null,``,location.pathname),this.show(`main`)},$(`#go`,this.ui).onclick=()=>{let e=$(`#code`,this.ui).value.trim().toUpperCase(),t=$(`#name`,this.ui).value.trim().slice(0,16);if(t&&(this.prefs.name=t,Kp(this.prefs)),!/^[A-Z0-9]{4,8}$/.test(e))return this.toast(`Código inválido`);this.connect({t:`join`,code:e})}}renderLobby(){let e=this.lobby;if(!e)return this.show(`main`);let t=e.you===e.host,n=e.players.find(t=>t.id===e.you),r=e.players.every(t=>t.id===e.host||t.ready),i=`${location.origin}${location.pathname}?room=${e.code}`,a=Array.from({length:4},(t,n)=>e.players[n]);this.ui.innerHTML=`
      <div class="panel wide">
        <div class="lobby-head">
          <div><span class="muted">SALA</span><div class="code">${e.code}</div></div>
          <div class="row"><button class="btn small" id="copy">Copiar convite</button><button class="btn small" id="copycode">Copiar código</button></div>
        </div>
        <div class="lobby-grid">
          <div>
            <h3>Equipe (${e.players.length}/4)</h3>
            <ul class="plist">${a.map(t=>{if(!t)return`<li class="empty">Aguardando jogador...</li>`;let n=h.find(e=>e.id===t.character);return`<li><span class="char-swatch sm" style="background:${Xp(n.color)}"><b>${n.name[0]}</b></span>
                <span class="pname">${Yp(t.name)}${t.id===e.you?` <small>(você)</small>`:``}</span>
                <span class="prole">${n.name} · ${n.role}</span>
                <span class="pstate ${t.id===e.host?`host`:t.ready?`ready`:``}">${t.id===e.host?`ANFITRIÃO`:t.ready?`PRONTO`:`NÃO PRONTO`}</span></li>`}).join(``)}</ul>
            <h3>Seu sobrevivente</h3>
            ${this.charPicker(n?.character??this.prefs.character)}
          </div>
          <div>
            <h3>Configurações da partida</h3>
            <label class="field"><span>Semente do mapa</span><div class="row"><input id="seed" maxlength="24" value="${Yp(e.settings.seed)}" ${t?``:`disabled`}>${t?`<button class="btn small" id="rnd">Aleatória</button>`:``}</div></label>
            <label class="field"><span>Economia</span><select id="eco" ${t?``:`disabled`}><option value="individual">Pontos individuais</option><option value="shared" ${e.settings.economy===`shared`?`selected`:``}>Pontos compartilhados</option></select></label>
            <label class="field"><span>Dificuldade</span><select id="diff" ${t?``:`disabled`}><option value="normal">Normal</option><option value="hard" ${e.settings.difficulty===`hard`?`selected`:``}>Difícil</option></select></label>
            <p class="muted">${t?`Você é o anfitrião. Inicie quando todos estiverem prontos.`:`Somente o anfitrião altera as configurações.`}</p>
          </div>
        </div>
        <div class="row end">
          <button class="btn" id="leave">Sair da sala</button>
          ${t?`<button class="btn primary" id="start" ${r?``:`disabled`}>${r?`Iniciar partida`:`Aguardando prontos...`}</button>`:`<button class="btn primary" id="ready">${n?.ready?`Cancelar pronto`:`Estou pronto`}</button>`}
        </div>
      </div>`;let o=(e,t)=>{navigator.clipboard?.writeText(e).then(()=>this.toast(t,!1),()=>this.toast(e,!1))};if($(`#copy`,this.ui).onclick=()=>o(i,`Link de convite copiado`),$(`#copycode`,this.ui).onclick=()=>o(e.code,`Código copiado`),this.bindChars(e=>{this.prefs.character=e,Kp(this.prefs),this.transport?.send({t:`lobby`,character:e})}),$(`#leave`,this.ui).onclick=()=>this.leaveOnline(),t){let e=()=>this.transport?.send({t:`settings`,settings:{seed:$(`#seed`,this.ui).value.replace(/[^A-Za-z0-9_-]/g,``).slice(0,24),economy:$(`#eco`,this.ui).value===`shared`?`shared`:`individual`,difficulty:$(`#diff`,this.ui).value===`hard`?`hard`:`normal`}});$(`#seed`,this.ui).onchange=e,$(`#eco`,this.ui).onchange=e,$(`#diff`,this.ui).onchange=e,$(`#rnd`,this.ui).onclick=()=>{$(`#seed`,this.ui).value=y(),e()},$(`#start`,this.ui).onclick=()=>this.transport?.send({t:`start`})}else $(`#ready`,this.ui).onclick=()=>this.transport?.send({t:`lobby`,ready:!n?.ready})}renderSettings(){let e=this.prefs;this.ui.innerHTML=`
      <div class="panel">
        <h2>Configurações</h2>
        <label class="field"><span>Sensibilidade do mouse <b id="v-sens">${e.sensitivity.toFixed(2)}</b></span><input type="range" id="sens" min="0.2" max="3" step="0.05" value="${e.sensitivity}"></label>
        <label class="field"><span>Campo de visão <b id="v-fov">${e.fov}°</b></span><input type="range" id="fov" min="65" max="105" step="1" value="${e.fov}"></label>
        <label class="field"><span>Volume geral <b id="v-vol">${Math.round(e.volume*100)}%</b></span><input type="range" id="vol" min="0" max="1" step="0.05" value="${e.volume}"></label>
        <label class="field"><span>Música e ambiente <b id="v-mus">${Math.round(e.music*100)}%</b></span><input type="range" id="mus" min="0" max="1" step="0.05" value="${e.music}"></label>
        <label class="field"><span>Qualidade gráfica ${this.game?`<small>(aplica na próxima partida)</small>`:``}</span><select id="q">
          <option value="0" ${e.quality===0?`selected`:``}>Baixa — máximo desempenho</option>
          <option value="1" ${e.quality===1?`selected`:``}>Média — bloom e volumétricos</option>
          <option value="2" ${e.quality===2?`selected`:``}>Alta — sombras, MSAA, mais luzes</option></select></label>
        <label class="check"><input type="checkbox" id="inv" ${e.invertY?`checked`:``}> Inverter eixo Y</label>
        <label class="check"><input type="checkbox" id="tads" ${e.toggleAds?`checked`:``}> Mirar alterna (em vez de segurar)</label>
        <label class="check"><input type="checkbox" id="fps" ${e.showFps?`checked`:``}> Mostrar FPS e latência</label>
        <div class="row end"><button class="btn primary" id="back">Salvar e voltar</button></div>
      </div>`;let t=(e,t,n,r)=>{let i=$(`#`+e,this.ui);i.oninput=()=>{let e=parseFloat(i.value);r(e),$(`#`+t,this.ui).textContent=n(e),this.applyPrefs()}};t(`sens`,`v-sens`,e=>e.toFixed(2),t=>e.sensitivity=t),t(`fov`,`v-fov`,e=>e+`°`,t=>e.fov=t),t(`vol`,`v-vol`,e=>Math.round(e*100)+`%`,t=>e.volume=t),t(`mus`,`v-mus`,e=>Math.round(e*100)+`%`,t=>e.music=t),$(`#q`,this.ui).onchange=t=>{e.quality=parseInt(t.target.value,10),this.applyPrefs()},$(`#inv`,this.ui).onchange=t=>{e.invertY=t.target.checked,this.applyPrefs()},$(`#tads`,this.ui).onchange=t=>{e.toggleAds=t.target.checked,this.applyPrefs()},$(`#fps`,this.ui).onchange=t=>{e.showFps=t.target.checked,this.applyPrefs()},$(`#back`,this.ui).onclick=()=>this.show(this.prevScreen)}applyPrefs(){Kp(this.prefs),this.game?.applyPrefs(this.prefs),x.setVolume(this.prefs.volume,this.prefs.music)}renderControls(){let e=[[`W A S D`,`Mover`],[`Mouse`,`Olhar`],[`Botão esquerdo`,`Atirar`],[`Botão direito`,`Mirar`],[`Shift`,`Correr`],[`Ctrl / C`,`Agachar`],[`Espaço`,`Pular`],[`R`,`Recarregar`],[`1 2 3 / Roda / Q`,`Trocar arma`],[`E`,`Interagir / comprar (segure para reanimar)`],[`V`,`Ataque corpo a corpo`],[`G`,`Granada`],[`F`,`Lanterna`],[`1 2 3`,`Escolher mutação (quando oferecida)`],[`Esc`,`Pausar / menu`]];this.ui.innerHTML=`
      <div class="panel">
        <h2>Controles</h2>
        <table class="controls">${e.map(([e,t])=>`<tr><td><kbd>${e}</kbd></td><td>${t}</td></tr>`).join(``)}</table>
        <h3>Dicas</h3>
        <ul class="tips">
          <li>Gaste pontos para abrir passagens, comprar armas da parede e vantagens.</li>
          <li>A Caixa Misteriosa oferece armas raras. Após várias rodadas ela pode fugir.</li>
          <li>O Altar de Reforja aprimora a arma em 3 níveis.</li>
          <li>A cada 3 rodadas, escolha uma mutação. Elas acumulam.</li>
          <li>Paredes rachadas escondem uma sala secreta: atire ou exploda-as.</li>
          <li>Tiros na cabeça causam mais dano. Chefes têm núcleos fracos brilhantes.</li>
        </ul>
        <div class="row end"><button class="btn primary" id="back">Voltar</button></div>
      </div>`,$(`#back`,this.ui).onclick=()=>this.show(this.prevScreen)}renderPause(){let e=this.transport?.local,t=this.game?.latest;this.ui.innerHTML=`
      <div class="panel center">
        <h2>${e?`Pausado`:`Menu`}</h2>
        ${t?`<p class="muted">Rodada ${t.round} · Semente <b>${Yp(this.game.map.seedText)}</b>${e?``:` · a partida continua online`}</p>`:``}
        <div class="btns">
          <button class="btn primary" id="resume">Continuar</button>
          <button class="btn" id="settings">Configurações</button>
          <button class="btn" id="controls">Controles</button>
          <button class="btn danger" id="quit">${e?`Abandonar partida`:`Sair da sala`}</button>
        </div>
      </div>`,$(`#resume`,this.ui).onclick=()=>this.resume(),$(`#settings`,this.ui).onclick=()=>this.show(`settings`),$(`#controls`,this.ui).onclick=()=>this.show(`controls`),$(`#quit`,this.ui).onclick=()=>{this.endGame(),this.transport&&!this.transport.local?this.leaveOnline():this.show(`main`)}}renderOver(){let e=this.lastStats;if(!e)return this.show(`main`);let t=e.stats,n=t.players.find(t=>t.id===e.you),r=Jp(t.round,n?.kills??0),i=Math.floor(t.duration/60),a=Math.floor(t.duration%60),o=t.players.reduce((e,t)=>({kills:e.kills+t.kills,damage:e.damage+t.damage,earned:e.earned+t.earned,headshots:e.headshots+t.headshots}),{kills:0,damage:0,earned:0,headshots:0});this.ui.innerHTML=`
      <div class="panel wide">
        <h1 class="over-title">VOCÊS SUCUMBIRAM</h1>
        <div class="over-round"><span>RODADA ALCANÇADA</span><b>${t.round}</b>${r.newBest?`<em>NOVO RECORDE!</em>`:``}</div>
        <div class="over-sum">
          <div><b>${o.kills}</b><span>Abates da equipe</span></div>
          <div><b>${Math.round(o.damage).toLocaleString(`pt-BR`)}</b><span>Dano total</span></div>
          <div><b>${o.earned.toLocaleString(`pt-BR`)}</b><span>Pontos ganhos</span></div>
          <div><b>${i}:${String(a).padStart(2,`0`)}</b><span>Tempo sobrevivido</span></div>
        </div>
        <table class="stats">
          <tr><th>Jogador</th><th>Abates</th><th>Na cabeça</th><th>Dano</th><th>Pontos</th><th>Precisão</th><th>Quedas</th><th>Reanimações</th></tr>
          ${t.players.map(t=>`<tr class="${t.id===e.you?`me`:``}"><td>${Yp(t.name)}</td><td>${t.kills}</td><td>${t.headshots}</td><td>${Math.round(t.damage).toLocaleString(`pt-BR`)}</td><td>${t.earned.toLocaleString(`pt-BR`)}</td><td>${t.shots?Math.round(t.hits/t.shots*100):0}%</td><td>${t.downs}</td><td>${t.revives}</td></tr>`).join(``)}
        </table>
        <p class="muted">Semente: <b>${Yp(t.seed)}</b> · Recorde pessoal: rodada ${r.rec.bestRound}</p>
        <div class="row end">
          <button class="btn" id="menu">Menu principal</button>
          ${e.solo?`<button class="btn" id="same">Mesma semente</button><button class="btn primary" id="again">Novo mapa</button>`:`<button class="btn primary" id="lobby">Voltar ao lobby</button>`}
        </div>
      </div>`,$(`#menu`,this.ui).onclick=()=>{e.solo?this.show(`main`):this.leaveOnline()},e.solo?($(`#same`,this.ui).onclick=()=>this.startSolo(),$(`#again`,this.ui).onclick=()=>{this.soloSettings.seed=y(),this.startSolo()}):$(`#lobby`,this.ui).onclick=()=>this.show(this.lobby?`lobby`:`main`)}route=e=>{switch(e.t){case`lobby`:this.lobby={code:e.code,host:e.host,you:e.you,players:e.players,settings:e.settings},this.pendingJoin=``,location.search&&history.replaceState(null,``,location.pathname),!this.game&&this.screen!==`over`&&this.screen!==`settings`&&this.screen!==`controls`&&this.show(`lobby`);return;case`start`:this.beginMatch(e.settings,e.you,e.players.map(e=>({...e})));return;case`error`:this.game?this.game.receive(e):this.toast(e.msg);return;case`left`:this.endGame(),this.toast(e.reason),this.show(`main`);return;default:this.game?.receive(e)}};connect(e){this.closeTransport(),x.init();let t=new zp;this.transport=t,t.onMessage=this.route;let n=!1;t.onOpen=()=>{n=!0},t.onClose=e=>{this.transport===t&&(this.endGame(),this.transport=null,this.lobby=null,this.toast(n?e:`Servidor multiplayer indisponível. Inicie-o com "npm start" para jogar online.`),this.show(`main`))},e.t===`create`?t.send({t:`create`,name:this.prefs.name,character:this.prefs.character}):t.send({t:`join`,code:e.code,name:this.prefs.name,character:this.prefs.character}),this.ui.innerHTML=`<div class="panel center"><div class="loader"></div><h2>Conectando...</h2></div>`}leaveOnline(){this.endGame(),this.transport&&!this.transport.local&&this.transport.send({t:`leave`}),this.closeTransport(),this.lobby=null,this.show(`main`)}closeTransport(){let e=this.transport;this.transport=null,e&&(e.onClose=null,e.close())}startSolo(){this.endGame(),this.closeTransport(),x.init();let e=new Rp(this.soloSettings,{id:1,name:this.prefs.name,character:this.prefs.character});this.transport=e,e.onMessage=this.route,e.start()}beginMatch(e,t,n){this.endGame(),this.show(`loading`),setTimeout(()=>{if(this.transport)try{this.game=new $f({transport:this.transport,settings:e,you:t,players:n,prefs:this.prefs,container:this.gameRoot,onPauseRequest:()=>this.pause(),onOver:e=>{this.lastStats=e,this.endGame(),this.show(`over`)},onDisconnect:e=>{this.endGame(),this.toast(e),this.show(`main`)}}),this.show(`none`),this.ui.innerHTML=`<div class="click-to-play">Clique para jogar</div>`,this.ui.className=`ui hint`,this.game.start()}catch(e){console.error(e),this.toast(`Falha ao iniciar a partida: `+e.message),this.endGame(),this.show(`main`)}},50)}pause(){this.game&&this.screen!==`over`&&(this.game.paused=!0,this.show(`pause`))}resume(){this.game&&(this.show(`none`),this.game.setPaused(!1))}endGame(){this.game&&=(this.game.dispose(),null)}};