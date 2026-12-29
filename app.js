'use strict';
const $=q=>document.querySelector(q),FPS=30,cv=$('#stage'),g=cv.getContext('2d');
const S={img:null,logo:null,audio:null,an:null,style:'tiles',len:30,shape:'tall',file:null,busy:false,ac:null,src:null,t0:0};
const say=m=>$('#msg').textContent=m,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mmss=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const rr=(c,x,y,w,h,r)=>{c.beginPath();c.roundRect(x,y,w,h,r)};

/* ---- sound analysis: 24 bands plus a bass-hit envelope for every frame ---- */
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
 for(let l=2;l<=n;l<<=1){const a=-2*Math.PI/l,wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=l){let cr=1,ci=0;for(let k=0;k<l/2;k++){const p=i+k,q=p+l/2,xr=re[q]*cr-im[q]*ci,xi=re[q]*ci+im[q]*cr;re[q]=re[p]-xr;im[q]=im[p]-xi;re[p]+=xr;im[p]+=xi;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t}}}}
function analyse(buf){const N=2048,d=buf.getChannelData(0),sr=buf.sampleRate,frames=Math.ceil(buf.duration*FPS),bands=[],hit=new Float32Array(frames);
 const edge=Array.from({length:25},(_,i)=>Math.round(40*Math.pow(200,i/24)*N/sr));let max=1e-6;
 for(let f=0;f<frames;f++){const re=new Float32Array(N),im=new Float32Array(N),o=Math.floor(f/FPS*sr);for(let i=0;i<N;i++)re[i]=(d[o+i]||0)*(.5-.5*Math.cos(2*Math.PI*i/N));fft(re,im);
  const b=new Float32Array(24);for(let k=0;k<24;k++){let s=0,c=0;for(let i=edge[k];i<=Math.max(edge[k],edge[k+1]-1);i++){s+=Math.hypot(re[i],im[i]);c++}b[k]=Math.sqrt(s/c);max=Math.max(max,b[k])}bands.push(b)}
 let prev=0,env=0,sm=new Float32Array(24);
 for(let f=0;f<frames;f++){const b=bands[f];for(let k=0;k<24;k++){sm[k]=Math.max(b[k]/max,sm[k]*.82);b[k]=sm[k]}const low=(b[0]+b[1]+b[2]+b[3]+b[4])/5;env=Math.max(env*.86,clamp((low-prev)*5,0,1));prev=low;hit[f]=env}
 return{bands,hit}}

/* ---- picture helpers ---- */
function cover(c,img,x,y,w,h){const s=Math.max(w/img.width,h/img.height),sw=w/s,sh=h/s;c.drawImage(img,(img.width-sw)/2,(img.height-sh)/2,sw,sh,x,y,w,h)}
let card=null,back=null;
function prepare(){const W=cv.width,H=cv.height;back=document.createElement('canvas');back.width=W;back.height=H;const b=back.getContext('2d');b.filter='blur(34px) brightness(.34) saturate(1.5)';if(S.img)cover(b,S.img,-60,-60,W+120,H+120);
 const r=S.img?S.img.width/S.img.height:.8,mw=W*.82,mh=H*(S.shape==='tall'?.66:.76);let w=mw,h=w/r;if(h>mh){h=mh;w=h*r}card=document.createElement('canvas');card.width=Math.round(w);card.height=Math.round(h);if(S.img)cover(card.getContext('2d'),S.img,0,0,card.width,card.height)}

/* ---- the mark: four tiles, two lit and two outlined ---- */
function mark(c,x,y,s,lift){const t=s*.46,gap=s*.08;[[0,0,'#7B2FFF',1],[1,0,'#00D4AA',0],[0,1,'#7B2FFF',0],[1,1,'#00D4AA',1]].forEach(([i,j,col,fill],n)=>{const py=y+j*(t+gap)-(lift?lift[n]:0),px=x+i*(t+gap);rr(c,px,py,t,t,t*.19);if(fill){c.fillStyle=col;c.fill()}else{c.fillStyle='#0F0F18';c.fill();c.lineWidth=Math.max(2,t*.05);c.strokeStyle=col;c.stroke();c.beginPath();c.arc(px+t*.76,py+t*.76,t*.055,0,7);c.fillStyle='#00D4AA';c.fill()}})}

/* ---- one frame, same code for preview and export ---- */
function frame(t){const W=cv.width,H=cv.height,f=S.an?clamp(Math.floor(t*FPS),0,S.an.hit.length-1):0,E=$('#energy').value/100;
 const b=S.an?S.an.bands[f]:new Float32Array(24),k=S.an?S.an.hit[f]*E:0;
 g.fillStyle='#0A0A0F';g.fillRect(0,0,W,H);g.drawImage(back,0,0);
 for(let i=0;i<34;i++){const z=((i*.137+t*(.03+(i%5)*.008))%1),a=i*2.4+t*.18,rad=W*(.12+z*.85),x=W/2+Math.cos(a)*rad,y=H/2+Math.sin(a)*rad*1.45,s=6+z*z*46*(1+b[i%24]*E);
  g.save();g.translate(x,y);g.rotate(a+t*(i%2?1:-1));g.scale(Math.cos(t*1.7+i),1);g.globalAlpha=.12+z*.5;rr(g,-s/2,-s/2,s,s,s*.22);if(i%2){g.strokeStyle=i%4===1?'#00D4AA':'#7B2FFF';g.lineWidth=2;g.stroke()}else{g.fillStyle=i%4?'#00D4AA':'#7B2FFF';g.fill()}g.restore()}
 const cw=card.width,ch=card.height,cx=W/2,cy=H*(S.shape==='tall'?.46:.47);
 g.save();g.translate(cx,cy);
 if(S.style==='tiles'){g.scale(1+k*.045,1+k*.045);const C=4,R=Math.max(3,Math.round(4*ch/cw)),tw=cw/C,th=ch/R;
  for(let j=0;j<R;j++)for(let i=0;i<C;i++){const v=b[(i*5+j*3)%20]*E,ph=Math.sin(t*5+i*1.3+j*.9),dx=(i-(C-1)/2)*v*13,dy=(j-(R-1)/2)*v*13-k*ph*18;
   g.save();g.translate(-cw/2+i*tw+tw/2+dx,-ch/2+j*th+th/2+dy);g.rotate(ph*k*.09);const s=1+v*.07;g.scale(s,s);g.shadowColor=(i+j)%2?'#00D4AA':'#7B2FFF';g.shadowBlur=8+v*36;
   g.fillStyle='#111';rr(g,-tw/2+2,-th/2+2,tw-4,th-4,10*k+1);g.fill();g.shadowBlur=0;g.clip();g.drawImage(card,i*tw,j*th,tw,th,-tw/2,-th/2,tw,th);g.restore()}}
 else if(S.style==='ribbon'){g.rotate(Math.sin(t*2.1)*.015*E);g.scale(1+k*.025,1-k*.012);const sh=2,n=Math.ceil(ch/sh),low=(b[0]+b[1]+b[2]+b[3]+b[4])/5,amp=(7+low*16+k*9)*E;
  for(let i=0;i<n;i++){const y=i*sh,h=Math.min(sh,ch-y),x=Math.sin(y/ch*Math.PI*3+t*5)*amp;g.drawImage(card,0,y,cw,h,-cw/2+x,-ch/2+y,cw,h+.6)}}
 else{const hop=-k*52+Math.sin(t*2.6)*10*E,turn=Math.sin(t*1.25)*E;g.translate(0,hop);g.rotate(Math.sin(t*2.6)*.04*E);
  const n=48,sw=cw/n;for(let i=0;i<n;i++){const u=i/n-.5,depth=1+u*turn*.16,x=u*cw*(1-Math.abs(turn)*.07);g.drawImage(card,i*sw,0,sw,ch,x,-ch/2*depth,sw*(1-Math.abs(turn)*.07)+1.2,ch*depth*(1+k*.03))}
  for(let i=0;i<96;i++){const a=i/96*Math.PI*2+t*.35,v=b[i%24]*E,rx=cw*.6,ry=ch*.6,x=Math.cos(a)*rx,y=Math.sin(a)*ry;g.strokeStyle=i%2?'#00D4AA':'#7B2FFF';g.lineWidth=4;g.beginPath();g.moveTo(x,y);g.lineTo(x*(1+v*.16),y*(1+v*.16));g.stroke()}}
 g.restore();
 const bw=W*.82/24;for(let i=0;i<24;i++){const h=5+b[i]*H*.075*E,x=W*.09+i*bw,y=H*.93;g.fillStyle=i%2?'#00D4AA':'#7B2FFF';rr(g,x+2,y-h/2,bw-4,h,4);g.fill()}
 const ls=W*.13,lx=W-ls-W*.045,ly=W*.05;
 g.save();g.globalAlpha=.95;g.shadowColor='#000';g.shadowBlur=14;
 if(S.logo){const r=Math.min(ls/S.logo.width,ls/S.logo.height);g.drawImage(S.logo,lx+ls-S.logo.width*r,ly,S.logo.width*r,S.logo.height*r)}else mark(g,lx,ly,ls,[0,1,2,3].map(n=>b[n*5]*ls*.09));
 g.restore()}

/* ---- preview ---- */
function stop(){if(S.src){S.src.onended=null;S.src.stop();S.src=null}$('#play').textContent='▶ Preview'}
const dur=()=>Math.min(S.len,S.audio?S.audio.duration:S.len);
async function play(){if(S.src){stop();return}S.ac=S.ac||new AudioContext();await S.ac.resume();const s=S.ac.createBufferSource();s.buffer=S.audio;s.connect(S.ac.destination);s.onended=stop;s.start();s.stop(S.ac.currentTime+dur());S.src=s;S.t0=S.ac.currentTime;$('#play').textContent='■ Stop'}
function loop(ms){if(!S.busy)frame(S.src?S.ac.currentTime-S.t0:ms/1000%dur());requestAnimationFrame(loop)}

/* ---- cut the chosen part of the song, 48 kHz stereo, short fade out ---- */
let full=null;
async function cut(){stop();if(!full)return;const sr=48000,from=+$('#start').value,len=Math.min(S.len-.1,full.duration-from);
 const oc=new OfflineAudioContext(2,Math.ceil(len*sr),sr),s=oc.createBufferSource(),gn=oc.createGain();s.buffer=full;s.connect(gn).connect(oc.destination);gn.gain.setValueAtTime(1,Math.max(0,len-1.2));gn.gain.linearRampToValueAtTime(0,len);s.start(0,from);
 S.audio=await oc.startRendering();S.an=analyse(S.audio);ready()}
function reset(){S.file=null;$('#share').hidden=$('#save').hidden=true}
function ready(){const ok=!!(S.img&&S.audio);$('#make').disabled=!ok||S.busy;$('#play').disabled=!ok;$('#s1').classList.toggle('ok',!!S.img);$('#s2').classList.toggle('ok',!!S.audio);if(ok)say('Ready. Preview it, then make your video. '+Math.round(dur())+' seconds.')}

/* ---- standard (limited range) BT.709 frame, the form phone players expect ---- */
function yuv(ts){const W=cv.width,H=cv.height,p=g.getImageData(0,0,W,H).data,o=new Uint8Array(W*H*3/2);let u=W*H,v=u+u/4;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,r=p[i],gr=p[i+1],b=p[i+2];o[y*W+x]=16.5+.1826*r+.6142*gr+.062*b;
  if(!(x&1)&&!(y&1)){o[u++]=128.5-.1006*r-.3386*gr+.4392*b;o[v++]=128.5+.4392*r-.3989*gr-.0403*b}}
 return new VideoFrame(o,{format:'I420',codedWidth:W,codedHeight:H,timestamp:Math.round(ts*1e6),duration:Math.round(1e6/FPS),colorSpace:{primaries:'bt709',transfer:'bt709',matrix:'bt709',fullRange:false}})}

/* ---- export: real MP4, H.264 + AAC ---- */
async function make(){stop();reset();S.busy=true;ready();const bar=$('#bar');bar.hidden=false;bar.value=0;let out;
 const lock=document.querySelectorAll('input,[data-g] button,#play');lock.forEach(e=>e.disabled=true);
 try{
  if(!window.VideoEncoder||!await PX.canEncodeVideo('avc',{width:cv.width,height:cv.height}))throw new Error('This browser cannot write MP4 video. Open the app in Google Chrome or Edge, up to date.');
  if(!await PX.canEncodeAudio('aac'))PX.registerAacEncoder();
  const secs=S.audio.duration,N=Math.floor(secs*FPS),vbit=Math.floor(Math.min(2500000,14.5e6*8/secs-160000)); /* keeps the file under 16 MB */
  out=new PX.Output({format:new PX.Mp4OutputFormat({fastStart:'in-memory'}),target:new PX.BufferTarget()});
  const v=new PX.VideoSampleSource({codec:'avc',bitrate:vbit,keyFrameInterval:2,fullCodecString:'avc1.42001f'}),a=new PX.AudioBufferSource({codec:'aac',bitrate:128000});
  out.addVideoTrack(v,{frameRate:FPS});out.addAudioTrack(a);await out.start();await a.add(S.audio);a.close();
  for(let i=0;i<N;i++){frame(i/FPS);const smp=new PX.VideoSample(yuv(i/FPS));await v.add(smp);smp.close();if(i%10===0){bar.value=i/N;say('Making your video '+Math.round(i/N*100)+'%. Keep this window open.');await new Promise(r=>setTimeout(r))}}
  v.close();await out.finalize();
  S.file=new File([out.target.buffer],'PIXORA-pulse-'+Math.round(secs)+'s.mp4',{type:'video/mp4'});
  say('Done: '+Math.round(secs)+' seconds, '+(S.file.size/1e6).toFixed(1)+' MB MP4.');$('#save').hidden=false;
  if(navigator.canShare&&navigator.canShare({files:[S.file]}))$('#share').hidden=false}
 catch(e){console.error(e);say('Could not make the video: '+e.message);if(out)out.cancel().catch(()=>{})}
 finally{S.busy=false;bar.hidden=true;lock.forEach(e=>e.disabled=false);$('#make').disabled=!(S.img&&S.audio)}}

/* ---- controls ---- */
async function pick(file){return createImageBitmap(file,{imageOrientation:'from-image'})}
$('#photo').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{S.img=await pick(f);reset();prepare();ready()}catch{say('That picture could not be opened. Try a JPG or PNG.')}};
$('#logo').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{S.logo=await pick(f);reset()}catch{say('That logo could not be opened. Use a PNG.')}};
$('#song').onchange=async e=>{const f=e.target.files[0];if(!f)return;say('Listening to your song…');try{S.ac=S.ac||new AudioContext();full=await S.ac.decodeAudioData(await f.arrayBuffer());const r=$('#start');r.max=Math.max(0,Math.floor(full.duration-5));r.value=0;$('#startTxt').textContent='0:00';reset();await cut()}catch{say('That song could not be opened. Try an MP3, M4A or WAV.')}};
$('#start').oninput=e=>$('#startTxt').textContent=mmss(e.target.value);
$('#start').onchange=()=>{reset();cut()};
$('#energy').onchange=reset;
document.querySelectorAll('[data-g]').forEach(gr=>gr.onclick=e=>{const b=e.target.closest('button');if(!b)return;gr.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));const k=gr.dataset.g;S[k]=k==='len'?+b.dataset.v:b.dataset.v;reset();
 if(k==='shape'){stop();cv.height=S.shape==='tall'?1280:720;prepare()}if(k==='len')cut()});
$('#play').onclick=play;$('#make').onclick=make;
$('#save').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(S.file);a.download=S.file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)};
$('#share').onclick=()=>navigator.share({files:[S.file]}).catch(e=>{if(e.name!=='AbortError')say('Sharing failed. Use Download, then attach the file.')});

/* ---- page backdrop: slow turning tiles ---- */
const sky=$('#sky'),s2=sky.getContext('2d'),still=matchMedia('(prefers-reduced-motion: reduce)').matches;
function heavens(ms){const W=sky.width=innerWidth,H=sky.height=innerHeight,t=still?0:ms/1000;if(!S.busy)for(let i=0;i<26;i++){const x=(i*233)%W,y=((i*149+t*(8+i%7*4))%(H+80))-40,s=10+i%6*7;s2.save();s2.translate(x,y);s2.rotate(t*.3+i);s2.scale(Math.cos(t*.8+i),1);s2.globalAlpha=.22;rr(s2,-s,-s,s*2,s*2,s*.4);s2.strokeStyle=i%2?'#00D4AA':'#7B2FFF';s2.lineWidth=1.5;s2.stroke();s2.restore()}if(!still)setTimeout(()=>requestAnimationFrame(heavens),50)}
prepare();requestAnimationFrame(loop);requestAnimationFrame(heavens);
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
