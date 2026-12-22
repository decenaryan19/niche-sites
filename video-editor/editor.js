/* Hero mini editor. State is three tracks; everything on screen is drawn from it.
   v: footage, magnetic (always back to back). t: captions. f: effects. Times are in seconds. */
(function(){
var root=document.getElementById('ed');if(!root)return;
var $=function(q){return root.querySelector(q)};
var SRC={juice:'Juice',soda:'Soda',serum:'Serum',perfume:'Perfume',coffee:'Coffee'},SLEN=5,MIN=.4;
var STYLES={box:'Box',pop:'Yellow',karaoke:'Karaoke',plain:'Plain'},POS={top:'Top',middle:'Middle',bottom:'Bottom'};
var FX={punch:'Punch-in',shake:'Shake',flash:'Flash',bw:'Black & white'};
var uid=0;function id(o){o.id=++uid;return o}
function initial(){return{
 v:[['juice',.2,2.6],['soda',.4,2.6],['serum',.5,2.8],['perfume',.5,2.6],['juice',2,2.2],['coffee',1,2.4]].map(function(a){return id({src:a[0],in:a[1],len:a[2],sp:1})}),
 t:[["Hi, I'm Ryan Decena",.1,2.4,'box','middle'],['I edit short-form & AI videos',2.7,2.4,'karaoke','middle'],['Ads, reels, TikToks & Shorts',5.3,2.6,'pop','bottom'],['AI UGC & product ads',8.1,2.4,'karaoke','top'],['5–8 finished videos a day',10.7,2,'pop','middle'],['Send me your footage',12.9,2.2,'box','middle']].map(function(a){return id({text:a[0],at:a[1],len:a[2],style:a[3],pos:a[4]})}),
 f:[['punch',0,1.4],['flash',2.6,.6],['shake',5.2,.7],['punch',8,1.6],['bw',10.6,1]].map(function(a){return id({fx:a[0],at:a[1],len:a[2]})})
}}
var S=initial(),sel=null,now=0,playing=false,undo=[],redo=[],pps=60,drag=null,touched=false;
var still=matchMedia('(prefers-reduced-motion: reduce)').matches;
var stage=$('.stage'),pic=$('.pic'),flash=$('.flash'),cap=$('.cap'),tl=$('.ed-tl'),inn=$('.tl-in'),ruler=$('.ruler'),ph=$('.phead'),insp=$('.ed-insp'),clock=$('time'),say=$('.sr');
var trk={v:$('.trk.v'),t:$('.trk.t'),f:$('.trk.f')},vid={},els={};
Object.keys(SRC).forEach(function(k){var e=document.createElement('video');e.muted=true;e.playsInline=true;e.preload='none';e.setAttribute('playsinline','');e.setAttribute('aria-hidden','true');e.tabIndex=-1;e.dataset.src='hero/'+k+'.mp4';e.poster='hero/'+k+'-poster.jpg';vid[k]=e;pic.appendChild(e)});
function loadAll(){Object.keys(vid).forEach(function(k){var e=vid[k];if(!e.getAttribute('src')){e.src=e.dataset.src;e.preload='auto'}})}

/* ---------- model ---------- */
function clamp(x,a,b){return Math.max(a,Math.min(b,x))}
function find(i){var r=null;['v','t','f'].forEach(function(k){S[k].forEach(function(c,n){if(c.id===i)r={k:k,c:c,n:n}})});return r}
function layout(){var x=0;S.v.forEach(function(c){c.at=x;x+=c.len})}
function total(){var m=0;['v','t','f'].forEach(function(k){S[k].forEach(function(c){m=Math.max(m,c.at+c.len)})});return m}
function under(k,t){for(var i=S[k].length-1;i>=0;i--){var c=S[k][i];if(t>=c.at&&t<c.at+c.len)return c}return null}
/* captions and effects never overlap on their own track: whoever sits further right moves over */
function settle(k){if(k==='v')return;S[k].sort(function(a,b){return(a.at+a.len/2)-(b.at+b.len/2)});var e=0;S[k].forEach(function(c){if(c.at<e)c.at=e;e=c.at+c.len})}
function snap(){return JSON.stringify(S)}
function commit(before){if(before===snap())return;undo.push(before);if(undo.length>60)undo.shift();redo=[]}
function edit(fn){var b=snap();pause();fn();layout();settle('t');settle('f');commit(b);touched=true;now=Math.min(now,total());draw();panel()}
function travel(from,to){if(!from.length)return;to.push(snap());S=JSON.parse(from.pop());if(sel&&!find(sel))sel=null;pause();layout();now=Math.min(now,total());draw();panel()}

/* ---------- actions ---------- */
function canSplit(){var r=sel&&find(sel),c=r?r.c:under('v',now);return c&&now>c.at+.15&&now<c.at+c.len-.15?(r||find(c.id)):null}
function split(){var r=canSplit();if(!r)return;edit(function(){var c=r.c,cut=now-c.at,b=JSON.parse(JSON.stringify(c));id(b);b.len=c.len-cut;b.at=now;c.len=cut;if(r.k==='v')b.in=c.in+cut*c.sp;S[r.k].splice(r.n+1,0,b);sel=b.id});say.textContent='Clip split'}
function remove(){var r=sel&&find(sel);if(!r)return;edit(function(){S[r.k].splice(r.n,1);sel=null});say.textContent='Clip deleted'}
function addText(){edit(function(){var c=id({text:'Your caption here',at:now,len:1.6,style:'pop',pos:'middle'});
  var u=under('t',now);if(u)c.at=u.at+u.len;S.t.push(c);sel=c.id;now=c.at+.3});var a=insp.querySelector('textarea');if(a&&matchMedia('(hover:hover)').matches){a.focus({preventScroll:true});a.select()}}
function addFx(){edit(function(){var c=id({fx:'punch',at:now,len:1});var u=under('f',now);if(u)c.at=u.at+u.len;S.f.push(c);sel=c.id;now=c.at+.2})}
function addClip(k){edit(function(){var c=id({src:k,in:.5,len:2,sp:1}),u=under('v',now),i=u?find(u.id).n+1:S.v.length;S.v.splice(i,0,c);layout();sel=c.id;now=c.at+.05});say.textContent=SRC[k]+' added to the timeline'}
function reset(){edit(function(){S=initial();sel=null});now=0;draw()}
function play(){if(!total())return;loadAll();if(now>=total()-.05)now=0;playing=true;last=0;btn();requestAnimationFrame(tick)}
function pause(){if(!playing)return;playing=false;Object.keys(vid).forEach(function(k){vid[k].pause()});btn()}
function seek(t){now=clamp(t,0,total());frame();btn()}

/* ---------- preview ---------- */
var last=0,want=null;
function frame(){var c=under('v',now);
  Object.keys(vid).forEach(function(k){var e=vid[k],on=!!c&&c.src===k;e.classList.toggle('on',on);if(!on&&!e.paused)e.pause()});
  if(c){var e=vid[c.src],t=clamp(c.in+(now-c.at)*c.sp,0,SLEN-.05);if(e.readyState>0){var off=Math.abs(e.currentTime-t);
      if(playing){e.playbackRate=c.sp;if(off>.25&&!e.seeking)e.currentTime=t;if(e.paused){var p=e.play();if(p&&p.catch)p.catch(function(){})}}
      else if(off>.02&&!e.seeking)e.currentTime=t}}
  var x=under('f',now),tr='',fl='',wh=0;
  if(x){var u=(now-x.at)/x.len;if(x.fx==='punch')tr='scale('+(1+.28*(1-Math.pow(1-u,3)))+')';
    else if(x.fx==='shake'&&!still)tr='scale(1.08) translate('+Math.sin(now*61)*2.2+'%,'+Math.cos(now*47)*1.4+'%)';
    else if(x.fx==='flash')wh=still?0:.85*Math.pow(1-u,2);else if(x.fx==='bw')fl='grayscale(1) contrast(1.15)'}
  pic.style.transform=tr;pic.style.filter=fl;flash.style.opacity=wh;
  var q=under('t',now);cap.hidden=!q;
  if(q){var key=q.id+q.text+q.style+q.pos;if(key!==want){want=key;cap.dataset.style=q.style;cap.className='cap '+q.pos;cap.textContent='';var b=document.createElement('span');b.className='in';cap.appendChild(b);
      q.text.split(/\s+/).filter(Boolean).forEach(function(w,i){if(i)b.appendChild(document.createTextNode(' '));var s=document.createElement('span');s.className='w';s.textContent=w;b.appendChild(s)})}
    var a=(now-q.at)/q.len,ws=cap.querySelectorAll('.w');if(q.style==='karaoke')ws.forEach(function(w,i){w.classList.toggle('hit',a>=i/ws.length*.8)});
    var g=still||!playing?1:clamp((now-q.at)/.16,0,1);cap.style.transform='translateY(-50%) scale('+(.75+.25*g+(g<1?.12*Math.sin(g*Math.PI):0))+')'}
  ph.style.left=now*pps+'px';
  clock.firstChild.nodeValue=fmt(now)}
function fmt(t){var s=Math.floor(t+.001),d=Math.floor((t-s)*10+.01);return'0'+Math.floor(s/60)+':'+('0'+s%60).slice(-2)+'.'+Math.max(0,d)}
function tick(t){if(!playing)return;if(last)now+=Math.min(.1,(t-last)/1000);last=t;
  if(now>=total()){now=0}
  frame();if(tl.scrollWidth>tl.clientWidth+4){var x=now*pps-tl.scrollLeft;if(x>tl.clientWidth*.8||x<0)tl.scrollLeft=now*pps-tl.clientWidth*.2}
  requestAnimationFrame(tick)}

/* ---------- timeline ---------- */
function scale(){var w=tl.clientWidth-32;if(!w)return;pps=Math.max(44,(w-10)/Math.max(total()+.6,15))}
function draw(){if(!drag)scale();var T=total(),span=Math.ceil(T+.5);inn.style.width=Math.max(T*pps+10,0)+'px';
  if(ruler.dataset.k!==span+'|'+pps){ruler.dataset.k=span+'|'+pps;ruler.textContent='';for(var i=0;i<=T;i+=(pps<50?2:1)){var m=document.createElement('span');m.style.left=i*pps+'px';m.textContent=i+'s';ruler.appendChild(m)}}
  var live={};['v','t','f'].forEach(function(k){S[k].forEach(function(c){live[c.id]=1;var e=els[c.id];
    if(!e){e=els[c.id]=document.createElement('div');e.className='clip '+k;e.tabIndex=0;e.setAttribute('role','button');e.dataset.id=c.id;e.innerHTML='<span class="h l"></span><span class="nm"></span><span class="h r"></span>'}
    if(e.parentNode!==trk[k])trk[k].appendChild(e);
    var name=k==='v'?SRC[c.src]+(c.sp!==1?' '+c.sp+'x':''):k==='t'?(c.text||'Empty caption'):FX[c.fx];
    e.querySelector('.nm').textContent=name;e.setAttribute('aria-label',{v:'Footage',t:'Caption',f:'Effect'}[k]+': '+name+', '+c.len.toFixed(1)+' seconds');e.setAttribute('aria-pressed',sel===c.id);
    var held=drag&&drag.id===c.id;e.classList.toggle('sel',sel===c.id);e.classList.toggle('drag',!!drag&&(held||drag.mode!=='move'));
    e.style.left=(held&&drag.x!=null?drag.x:c.at)*pps+'px';e.style.width=c.len*pps+'px';
    if(k==='v'){var fw=SLEN/c.sp*pps;e.style.backgroundImage='url(hero/'+c.src+'.jpg)';e.style.backgroundSize=fw+'px auto';e.style.backgroundPosition=-c.in/c.sp*pps+'px 40%'}})});
  Object.keys(els).forEach(function(i){if(!live[i]){els[i].remove();delete els[i]}});
  clock.lastChild.textContent=' / '+fmt(T);want=null;frame();btn()}
var ICON={play:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z"/></svg>',pause:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>'};
var shown=null;
function btn(){var p=$('[data-a=play]');if(shown!==playing){shown=playing;p.innerHTML=playing?ICON.pause:ICON.play;p.setAttribute('aria-label',playing?'Pause':'Play')}
  $('[data-a=split]').disabled=!playing&&!canSplit();$('[data-a=del]').disabled=!sel;$('[data-a=undo]').disabled=!undo.length;$('[data-a=redo]').disabled=!redo.length}

/* ---------- pointer: select, move, trim, scrub ---------- */
function tAt(e){return(e.clientX-inn.getBoundingClientRect().left)/pps}
function scrub(e){pause();var mv=function(v){seek(tAt(v))},up=function(){removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up)};
  addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up);mv(e)}
ruler.addEventListener('pointerdown',function(e){if(e.button===0)scrub(e)});
tl.addEventListener('pointerdown',function(e){if(e.button!==0||e.target.closest('.ruler'))return;loadAll();
  var el=e.target.closest('.clip');
  if(!el){if(e.target===tl)return;if(e.pointerType==='mouse'){sel=null;panel();draw();scrub(e)}return}
  var i=+el.dataset.id,r=find(i);if(!r)return;var was=sel===i,h=e.target.closest('.h');
  if(e.pointerType!=='mouse'&&!was)return; /* touch: first tap selects (see click), a second touch drags */
  pause();sel=i;var c=r.c,k=r.k,before=snap(),t0=tAt(e),o={at:c.at,len:c.len,in:c.in},x0=e.clientX,moved=false,mode=h?(h.classList.contains('l')?'l':'r'):'move';
  panel();draw();
  var row=S[k],pre=row[r.n-1],nxt=row[r.n+1];
  var mv=function(v){if(!moved&&Math.abs(v.clientX-x0)<4)return;if(!moved){moved=true;drag={id:i,mode:mode,x:null}}var d=tAt(v)-t0;
    if(mode==='move'){if(k==='v'){drag.x=Math.max(0,o.at+d);var n=S.v.indexOf(c),mid=drag.x+c.len/2,L=S.v[n-1],R=S.v[n+1];
        if(L&&mid<L.at+L.len/2){S.v[n]=L;S.v[n-1]=c}else if(R&&mid>R.at+R.len/2){S.v[n]=R;S.v[n+1]=c}layout()}
      else c.at=Math.max(0,near(o.at+d,c,k))}
    else if(k==='v'){if(mode==='l'){d=clamp(d,-o.in/c.sp,o.len-MIN);c.in=o.in+d*c.sp;c.len=o.len-d}else c.len=clamp(o.len+d,MIN,(SLEN-c.in)/c.sp);layout();now=mode==='l'?c.at:c.at+c.len-.03}
    else if(mode==='l'){var a=clamp(o.at+d,pre?pre.at+pre.len:0,o.at+o.len-MIN);c.len=o.at+o.len-a;c.at=a;now=a}
    else{c.len=clamp(o.len+d,MIN,nxt?nxt.at-c.at:30);now=c.at+c.len-.03}
    draw()};
  var up=function(v){removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);
    drag=null;if(moved){touched=true;layout();settle(k);now=Math.min(now,total());commit(before);draw();panel();swallow=true;setTimeout(function(){swallow=false},0)}else if(mode==='move')seek(tAt(v))};
  addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up)});
var swallow=false;
tl.addEventListener('click',function(e){if(swallow)return;var el=e.target.closest('.clip');if(!el)return;var i=+el.dataset.id;if(sel!==i){pause();sel=i;var c=find(i).c;now=clamp(tAt(e),c.at,c.at+c.len-.02);panel();draw()}});
/* snap captions and effects to the cuts between shots */
function near(at,c,k){var best=at,gap=7/pps;S.v.forEach(function(v){[v.at,v.at+v.len].forEach(function(p){if(Math.abs(at-p)<gap){gap=Math.abs(at-p);best=p}if(Math.abs(at+c.len-p)<gap){gap=Math.abs(at+c.len-p);best=p-c.len}})});return best}

/* ---------- inspector ---------- */
function chips(label,map,val,set){var w=document.createElement('div');w.innerHTML='<span class="lab">'+label+'</span>';var g=document.createElement('div');g.className='chips';g.setAttribute('role','group');g.setAttribute('aria-label',label);
  Object.keys(map).forEach(function(k){var b=document.createElement('button');b.type='button';b.textContent=map[k];b.setAttribute('aria-pressed',String(val)===k);b.dataset.f=label+k;b.onclick=function(){edit(function(){set(k)});var n=insp.querySelector('[data-f="'+label+k+'"]');if(n)n.focus({preventScroll:true})};g.appendChild(b)});w.appendChild(g);insp.appendChild(w)}
function head(t,n){insp.innerHTML='<h2></h2><p class="note"></p>';insp.firstChild.textContent=t;insp.lastChild.textContent=n}
function panel(){var r=sel&&find(sel);
  if(!r){head('Try editing this intro','Drag a clip to move it, pull its edges to trim, or click a caption to retype it. Pick footage to add it:');
    var g=document.createElement('div');g.className='bin';Object.keys(SRC).forEach(function(k){var b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Add '+SRC[k]+' to the timeline');b.innerHTML='<i style="background-image:url(hero/'+k+'.jpg)"></i>'+SRC[k];b.onclick=function(){addClip(k)};g.appendChild(b)});insp.appendChild(g);return}
  var c=r.c;
  if(r.k==='t'){head('Caption','Type to change what the video says.');var a=document.createElement('textarea');a.rows=2;a.maxLength=60;a.value=c.text;a.setAttribute('aria-label','Caption text');var b=null;
    a.onfocus=function(){b=snap();pause();if(now<c.at||now>=c.at+c.len)seek(c.at+c.len/2)};a.oninput=function(){if(b===null)b=snap();c.text=a.value.replace(/\n/g,' ');draw()};a.onblur=function(){if(b!==null)commit(b);b=null;btn()};insp.appendChild(a);
    chips('Style',STYLES,c.style,function(k){c.style=k});chips('Position',POS,c.pos,function(k){c.pos=k})}
  else if(r.k==='f'){head('Effect','Changes the footage while the playhead is on this clip.');chips('Type',FX,c.fx,function(k){c.fx=k})}
  else{head(SRC[c.src]+' footage','Drag it to reorder. Pull the edges to trim.');
    chips('Speed',{'0.5':'0.5x','1':'1x','2':'2x'},c.sp,function(k){var used=c.len*c.sp;c.sp=+k;c.len=Math.max(MIN,used/c.sp)});
    chips('Swap footage',SRC,c.src,function(k){c.src=k})}}

/* ---------- buttons and keys ---------- */
var ACT={play:function(){playing?pause():play()},split:function(){pause();split()},del:remove,text:addText,fx:addFx,undo:function(){travel(undo,redo)},redo:function(){travel(redo,undo)},reset:reset};
$('.ed-bar').addEventListener('click',function(e){var b=e.target.closest('[data-a]');if(b)ACT[b.dataset.a]()});
stage.addEventListener('click',ACT.play);
root.addEventListener('keydown',function(e){if(e.target.closest('textarea,a'))return;var k=e.key.toLowerCase(),clip=e.target.closest('.clip');
  if(e.ctrlKey||e.metaKey){if(k==='z'){e.preventDefault();ACT[e.shiftKey?'redo':'undo']()}else if(k==='y'){e.preventDefault();ACT.redo()}return}
  if(clip){var i=+clip.dataset.id,r=find(i);if(!r)return;
    if(k==='enter'){e.preventDefault();pause();sel=i;now=r.c.at+.02;panel();draw();return}
    if(k==='arrowleft'||k==='arrowright'){e.preventDefault();var d=k==='arrowleft'?-1:1,c=r.c;edit(function(){sel=i;
        if(e.shiftKey){var n=S[r.k][r.n+1],mx=r.k==='v'?(SLEN-c.in)/c.sp:n?n.at-c.at:30;c.len=clamp(c.len+d*.2,MIN,mx)}
        else if(r.k==='v'){var j=r.n+d;if(S.v[j]){S.v[r.n]=S.v[j];S.v[j]=c}}else c.at=Math.max(0,c.at+d*.2)});if(els[i])els[i].focus();return}}
  if(k===' '&&(clip||!e.target.closest('button'))){e.preventDefault();ACT.play()}
  else if(k==='s')ACT.split();else if(k==='delete'||k==='backspace'){e.preventDefault();remove()}});

layout();draw();panel();
if('ResizeObserver' in window)new ResizeObserver(function(){draw()}).observe(tl);
Object.keys(vid).forEach(function(k){['loadeddata','seeked'].forEach(function(n){vid[k].addEventListener(n,function(){if(!playing)frame()})})});
/* plays by itself until the visitor starts editing; rests when off screen */
var auto=false;
if('IntersectionObserver' in window)new IntersectionObserver(function(en){if(en[0].isIntersecting){loadAll();if(!still&&!touched&&!sel&&!playing&&(!auto||auto==='rest')){auto=true;play()}}else if(playing){pause();auto='rest'}},{threshold:.25}).observe(stage);
document.addEventListener('visibilitychange',function(){if(document.hidden)pause()});
})();
