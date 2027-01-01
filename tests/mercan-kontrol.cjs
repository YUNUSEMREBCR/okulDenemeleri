#!/usr/bin/env node
// Mercan Arena. Kendi güvenilir index.html dosyanızdaki oyun mantığını sınar.
// Kullanım  node tests/mercan-kontrol.cjs mercan-arena/index.html [A1|A2|A3|A4|temel|soru|guc|dolap]
// Dosya yazmaz. DOM, zamanlayıcılar ve çizimler taklittir. Mobil testin yerini tutmaz.
'use strict';
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const file = process.argv[2] || 'mercan-arena/index.html';
const filter = process.argv[3];
const html = readFileSync(file, 'utf8');
const code = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/ig)]
  .map(match => match[1]).find(text => text.includes('function newQ('));
if (!code) throw Error('Oyun betiği bulunamadı. Oyun dosyasını ve betik yapısını kontrol et.');
const scripts = code.replace('icon();size();menu();requestAnimationFrame(loop);', 'icon();size();');
function prepare() {
  // Tekrarlanabilir başlangıçlar, kayıt yazmayan sahte tarayıcı.
  let seed = 1977;
  Math.random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const noop = () => {};
  const drawing = new Proxy({}, { get(o, k) {
    if (k === 'measureText') return t => ({width: String(t).length * 10});
    if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({addColorStop: noop});
    return o[k] ?? noop;
  }});
  let bottom = 125;
  function element() {
    const listeners = {};
    return {
      hidden:false, style:{setProperty:noop}, dataset:{}, firstChild:{style:{}}, children:[],
      classList:{add:noop, remove:noop, toggle:noop, contains:()=>false},
      getBoundingClientRect:()=>({height:bottom-35,bottom,top:35,left:0,right:390,width:390}),
      addEventListener(key, cb) { (listeners[key] ??= []).push(cb); },
      emit(key, props) { for (const f of listeners[key] || []) f({type:key, preventDefault:noop, ...props}); },
      setPointerCapture:noop, setAttribute:noop, removeAttribute:noop, appendChild:noop,
      remove:noop, focus:noop, blur:noop, querySelectorAll:()=>[],querySelector:element,
      getContext:()=>drawing, scrollIntoView:noop, width:390, height:844,
      innerHTML:'', textContent:'', value:'', content:''
    };
  }
  const els = new Map();
  const visualViewport = {scale:1,width:390,height:844,addEventListener:noop};
  Object.assign(globalThis, {
    innerWidth:390, innerHeight:844, devicePixelRatio:1, visualViewport, window:globalThis,
    changeBottom: n => {bottom=n;}, location:{hash:'#oyun',search:''},
    matchMedia:()=>({matches:false}), localStorage:{getItem:()=>null,setItem:noop},
    requestAnimationFrame:noop, setTimeout:noop, clearTimeout:noop, setInterval:noop,
    addEventListener:noop, performance:{now:()=>1000}, ResizeObserver:class{observe(){}},
    Image:class{constructor(){this.naturalWidth=0;this.complete=false}}, Path2D:class{addPath(){}},
    document:{getElementById(id){if(!els.has(id)) els.set(id,element());return els.get(id);},
      querySelector:element,querySelectorAll:()=>[],createElement:element,documentElement:element(),
      body:element(),addEventListener:noop,fonts:null}
  });
}
function simulate(test) {
  save.mute=true;
  save.tut=1;
  save.grade=2;
  save.ders='mat';
  save.hero=0;
  function begin(kind) { start(false,LV.find(l=>l.k===kind)); }
  function advance(frames, until=()=>false) {
    for(let i=0;i<frames && G.mode==='play' && !until();i++) step(1/60);
  }
  const out = [];
  function result(name, pass, note) {out.push({name, pass:!!pass, note});}
  test({begin,advance,result});
  return out;
}
const tests = {
  soru({result}) {
    // Aynı başlangıçla her sınıf ve ders için seçenekleri, sayıları ve ilk 100 soruyu denetle.
    for (const ders of ['mat','tr','en']) for (const grade of [1,2,3]) {
      save.grade=grade;
      save.ders=ders;
      recent=[];
      sepet={};
      const first=new Set(), topics=new Set();
      let invalid=0, bonus=0;
      for(let i=0;i<400;i++) {
        const q=arenaQ(grade), choices=[q.a,...wr(q,4)];
        if(i<100) first.add(q.t+'|'+q.a);
        topics.add(q.topic);
        if(!q.t||!q.topic||choices.some(x=>x==null||x===''||typeof x==='number'&&!Number.isFinite(x))||
          new Set(choices.map(String)).size!==5) invalid++;
        if(ders==='mat'&&choices.some(x=>typeof x==='number'&&(x<0||x>[0,20,100,999][grade])))invalid++;
        if(grade===1&&ders==='mat'&&/[×÷]|kesir|çevre|çarpma/i.test(q.t+q.topic))invalid++;
        if(grade===1&&ders==='tr'&&/Noktalama|Benzetme|Kısaltma|Yazım/.test(q.topic))invalid++;
        if(grade===2&&ders==='mat'&&/Yüzlükler|Çevre|İki adımlı problem/.test(q.topic))invalid++;
      }
      for(let i=0;i<100;i++) {
        const q=kristalQ();
        if(q.t&&q.o.length>=3&&q.o[q.a]!=null&&new Set(q.o.map(String)).size===q.o.length)bonus++;
      }
      result(grade+'. sınıf '+ders,!invalid&&bonus===100&&first.size===100&&topics.size>=7,
        first.size+'/100 farklı soru ve yanıt, '+topics.size+' başlık, '+invalid+' hata, '+bonus+'/100 bonus');
    }
  },
  guc({begin,advance,result}){
    let count=0;
    for(let i=0;i<HERO.length;i++) for(const kind of Object.keys(abilities)){
      save.hero=i;
      begin(kind);
      advance(43);
      G.sup=1;
      useSup();
      advance(8);
      draw();
      if(G.sup<.98&&!G.got&&!G.err)count++;
    }
    result('Özel güçler',count===72,count+'/72 kullanım');
  },
  dolap({result}){
    const sheet=premiumArt.heroes;
    sheet.complete=true;
    sheet.naturalWidth=900;
    sheet.naturalHeight=600;
    const ctx=document.createElement('canvas').getContext('2d');
    let ready=0,classic=0;
    for(let i=0;i<HERO.length;i++) {
      premiumClassic[i]=()=>{classic++};
      for(const k of Object.keys(KOS)){
        let heroDraws=0;
        ctx.drawImage=im=>{if(im===sheet)heroDraws++};
        giydir(ctx,i,.4,0,-1,{[PARCA[k].y]:k});
        if(heroDraws===1)ready++;
      }
    }
    result('Giyince yeni görseli koru',ready===96&&classic===0,ready+'/96 kombinasyon, '+classic+' eski görsel');
  },
  temel({advance,result}) {
    let total=0;
    for(const [w,h,b] of [[390,844,125],[320,568,107],[844,390,76]]) {
      innerWidth=visualViewport.width=w;
      innerHeight=visualViewport.height=h;
      changeBottom(b);
      size();
      for(const lv of LV) {
        start(false,lv);
        advance(60);
        draw();
        if(G.mode==='play' && G.q?.t && Number.isFinite(G.me.x+G.me.y) && G.kind===lv.k) total++;
      }
    }
    result('28 bölüm, 3 boyut',LV.length===28 && total===84 && new Set(LV.map(l=>l.k)).size===12,
      total+'/84 açılış. Yalnız ilk saniye ve çizim çağrısı.');
  },
  A1({begin,advance,result}) {
    let good=0,bad=0,logged=0;
    for(let i=0;i<100;i++){
      begin('kos');
      advance(600,()=>G.got||G.err);
      if(G.got) good++;
      if(G.err) bad++;
      if(Object.values(G.rep).some(r=>r[1]>0)) logged++;
    }
    let wins=0;
    for(let i=0;i<20;i++){
      begin('kos');
      advance(36);
      const j=G.kapi.v.findIndex(o=>o.v===G.q.a);
      dokun(W*(j+.5)/3,G.kapi.y+24);
      advance(600,()=>G.got||G.err);
      if(G.got===1 && !G.err) wins++;
    }
    result('Koşu, bilinçli şerit seçimi',wins===20,wins+'/20 doğru kapı');
    result('Koşu, ilk 10 saniye girişsiz',good+bad+logged===0,
      good+' doğru, '+bad+' yanlış, '+logged+'/100 rapor kaydı');
  },
  A2({begin,advance,result}) {
    for(const k of ['av','dev','balon','koru','kostebek']){
      let transitions=0, repeats=0, extra=0, earliest=Infinity;
      for(let i=0;i<20;i++){
        begin(k);
        advance(36);
        const b=aimCandidates().find(o=>o.v===G.q.a);
        if(!b) continue;
        const dx=aimX(b)-G.me.x,dy=b.y-G.me.y,m=Math.hypot(dx,dy);
        const button=document.getElementById('fire');
        const finger={pointerId:7,pointerType:'touch',clientX:320,clientY:790};
        button.emit('pointerdown',finger);
        button.emit('pointermove',{...finger,clientX:320+46*dx/m,clientY:790+46*dy/m});
        button.emit('pointerup',{...finger,clientX:320+46*dx/m,clientY:790+46*dy/m});
        advance(300,()=>G.asked>=2);
        // Yeni soruda hedef seçmeden Ateş: hiçbir şey vurulmamalı
        button.emit('pointerdown',finger);
        let fired=false, transitioned=G.asked===2;
        if(transitioned){
          transitions++;
          const t=G.t,initial=G.got,errors=G.err;
          for(let n=0;n<120 && G.mode==='play';n++){
            advance(1);
            if(G.shots.some(s=>s.l>0)){fired=true;earliest=Math.min(earliest,G.t-t);}
            if(G.err!==errors || G.got!==initial){extra++;break;}
          }
        }
        button.emit('pointerup',finger);
        advance(1);
        if(transitioned && (fired || G.shots.some(s=>s.l>0))) repeats++;
      }
      result('Hedef seçmeden ateş, '+k, transitions===20 && repeats===0 && extra===0,
        transitions+'/20 geçiş, '+repeats+' yeni atış görülen deneme, '+extra+' ek sonuç'+
        (Number.isFinite(earliest)?', en erken '+earliest.toFixed(3)+' sn':''));
    }
  },
  A3({begin,advance,result}) {
    function choose(){
      const i=G.doors[G.got].findIndex(d=>d.v===G.q.a);
      const y=gy(G.got);
      if(i<0 || y-G.cam.y<top0 || y-G.cam.y>VH-bottomDock/S) return false;
      dokun(W*(2*i+1)/6,y);
      return true;
    }
    let reached=0,shown=0,first=0;
    for(let i=0;i<50;i++){
      begin('lab');
      advance(30);
      if(!choose()) continue;
      advance(192);
      if(G.got!==1 || G.mode!=='play') continue;
      first++;
      if(!choose()) continue;
      shown++;
      advance(780,()=>G.got===2);
      if(G.got===2 && !G.err) reached++;
    }
    result('Labirent, art arda iki doğru dokunuş',reached===50,
      'İlk kapı '+first+'/50, ikinci görünür '+shown+'/50, geçilen ikinci '+reached+'/50');
  },
  A4({begin,advance,result}) {
    let interrupted=0,failed=0;
    for(let i=0;i<100;i++){
      begin('topla');
      advance(36);
      const b=G.nums.find(o=>o.v===G.q.a);
      dokun(b.x,b.y);
      advance(420,()=>G.got || G.err);
      if(!G.got && G.mode==='quiz') interrupted++;
      if(G.got!==1||G.err) failed++;
    }
    result('Toplayıcı, seçilen inciye kadar',failed===0,
      interrupted+'/100 araya soru girdi, toplam '+failed+' tamamlanamadı');
  }
};
let errors=0, selected=0;
for(const [id,fn] of Object.entries(tests)) {
  if(filter && filter!==id) continue;
  selected++;
  try {
    const source='('+prepare.toString()+')();\n'+scripts+'\n('+simulate.toString()+')(function '+fn.toString()+');';
    for(const r of runInNewContext(source,{}, {timeout:30000})){
      if(!r.pass) errors++;
      console.log(id, r.pass?'GEÇTİ':'İNCELE', r.name,'—',r.note);
    }
  } catch(e) {
    console.error(id,'TEST ÇALIŞMADI',e.message);
    errors++;
  }
}
if(!selected) throw Error('Test kimliği geçersiz.');
process.exitCode=errors?1:0;
