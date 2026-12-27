
(function(){
"use strict";
/* ============ helpers ============ */
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const shuffle=a=>{const r=a.slice();for(let i=r.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[r[i],r[j]]=[r[j],r[i]];}return r;};
const esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const STORE="sot12a-screens-v1";
const NAMES={warmup:"Warm-up",story:"Story",grammar:"Grammar",verbs:"Verb lab",practice:"Practice",listening:"Listening lab",sounds:"Sound studio",speak:"Speaking",quiz:"Ticket check",cooldown:"Last stop"};
let state={done:{},best:0,sound:true,name:"",hw:[false,false,false]};
let cur=null;
try{const raw=localStorage.getItem(STORE);if(raw){const p=JSON.parse(raw);state=Object.assign(state,p);state.done=p.done||{};state.hw=p.hw||[false,false,false];}}catch(e){}
function save(){try{localStorage.setItem(STORE,JSON.stringify(state));}catch(e){}}
const storyFlags={mc:false,ord:false}, grammarFlags={machine:false,drill:false}, verbFlags={sort:false,mem:false},
      practiceFlags={gap:false,builder:false,mist:false,dlg:false,ask:false}, soundFlags={plat:false,odd:false},
      speakFlags={story:false,cards:false};
function checkStory(){if(storyFlags.mc&&storyFlags.ord)complete("story");}
function checkGrammar(){if(grammarFlags.machine&&grammarFlags.drill)complete("grammar");}
function checkVerbs(){if(verbFlags.sort&&verbFlags.mem)complete("verbs");}
function checkPractice(){if(practiceFlags.gap&&practiceFlags.builder)complete("practice");}
function checkSounds(){if(soundFlags.plat&&soundFlags.odd)complete("sounds");}
function checkSpeak(){if(speakFlags.cards)complete("speak");}
/* ============ toasts ============ */
function toast(msg,type){
  const box=$("#toasts");
  while(box.children.length>=3)box.removeChild(box.firstChild);
  const t=document.createElement("div");t.className="toast"+(type?" "+type:"");t.textContent=msg;
  box.appendChild(t);
  setTimeout(()=>{t.classList.add("out");setTimeout(()=>t.remove(),350);},2800);
}
/* ============ audio fx ============ */
let AC=null;
function ensureAC(){try{if(!AC)AC=new (window.AudioContext||window.webkitAudioContext)();if(AC&&AC.state==="suspended")AC.resume();}catch(e){}}
function tone(f,d,type,g,when){
  const o=AC.createOscillator(),v=AC.createGain();o.type=type;o.frequency.value=f;
  const t=AC.currentTime+when;
  v.gain.setValueAtTime(0.0001,t);v.gain.exponentialRampToValueAtTime(g,t+0.015);v.gain.exponentialRampToValueAtTime(0.0001,t+d);
  o.connect(v);v.connect(AC.destination);o.start(t);o.stop(t+d+0.05);
}
function fx(kind){
  if(!state.sound)return;ensureAC();if(!AC)return;
  try{
    if(kind==="good"){tone(659,.1,"sine",.06,0);tone(880,.16,"sine",.06,.09);}
    else if(kind==="bad"){tone(196,.16,"triangle",.07,0);tone(147,.2,"triangle",.055,.09);}
    else if(kind==="stamp"){tone(220,.09,"square",.045,0);tone(440,.12,"sine",.05,.07);}
    else if(kind==="bell"){tone(880,.14,"sine",.07,0);tone(880,.14,"sine",.07,.22);tone(1174,.3,"sine",.07,.44);}
    else{tone(1150,.04,"square",.02,0);}
  }catch(e){}
}
/* ============ speech ============ */
const GROUPS=[
 {words:["saw","wore","bought","thought"]},
 {words:["met","left","said","went"]},
 {words:["got","lost","cost","forgot"]}
];

const recordedWords=new Set(GROUPS.flatMap(g=>g.words));
let wordSession=null;
function stopWords(){
  const s=wordSession;
  if(!s)return;
  wordSession=null;
  clearTimeout(s.timer);
  s.audio.pause();
  s.nodes.forEach(n=>n.classList.remove("word-now"));
  if(s.btn)s.btn.textContent=s.label;
  if(s.repeat)$("#repeatCue").textContent="";
}
function playWords(words,btn=null,nodes=[],repeat=false){
  if(btn&&wordSession?.btn===btn){stopWords();return;}
  if(!state.sound){toast("Sound is off — switch it on in the top bar.","warn");return;}
  stopStory();stopSpeech();
  const s=wordSession={audio:new Audio(),nodes,btn,repeat,label:btn?.textContent};
  if(btn)btn.textContent="■ Stop";
  let i=0;
  function next(){
    if(wordSession!==s)return;
    nodes.forEach((el,k)=>el.classList.toggle("word-now",k===i));
    if(i===words.length){stopWords();return;}
    s.audio.src="assets/audio/"+words[i]+".mp3";
    if(repeat)$("#repeatCue").textContent="Listen · "+words[i];
    s.audio.onended=()=>{
      if(wordSession!==s)return;
      if(repeat)$("#repeatCue").textContent="Your turn · "+words[i];
      i++;
      if(!repeat&&i===words.length){stopWords();return;}
      s.timer=setTimeout(next,repeat?1600:250);
    };
    s.audio.play().catch(()=>{
      if(wordSession===s){stopWords();toast("Could not play the word. Check the audio file.","warn");}
    });
  }
  next();
}
window.addEventListener("pagehide",stopWords);
const synth=window.speechSynthesis||null;
let voice=null;
function pickVoice(){
  if(!synth)return;
  const vs=synth.getVoices();
  voice=vs.find(v=>/en[-_]GB/i.test(v.lang)&&/female|libby|sonia|kate|serena|google uk/i.test(v.name))
      ||vs.find(v=>/en[-_]GB/i.test(v.lang))
      ||vs.find(v=>/^en/i.test(v.lang))||null;
}
if(synth){pickVoice();synth.onvoiceschanged=pickVoice;}
let runId=0;
function stopSpeech(){stopWords();stopDictation();runId++;if(synth)synth.cancel();}
function speak(text,rate){
  if(recordedWords.has(text))return playWords([text]);
  if(!state.sound){toast("Sound is off — switch it on in the top bar.","warn");return;}
  if(!synth||!text){toast("Audio is not supported in this browser.","warn");return;}
  stopStory();stopSpeech();
  const u=new SpeechSynthesisUtterance(text);u.lang="en-GB";if(voice)u.voice=voice;u.rate=rate||.92;u.pitch=1;
  try{synth.speak(u);}catch(e){}
}
function speakQueue(texts,onStep,onDone){
  if(!state.sound){toast("Sound is off — switch it on in the top bar.","warn");return false;}
  if(!synth){toast("Audio is not supported in this browser.","warn");return false;}
  stopStory();stopSpeech();const id=runId;let i=0;
  const next=()=>{
    if(id!==runId)return;
    if(i>=texts.length){onDone&&onDone();return;}
    onStep&&onStep(i);
    const u=new SpeechSynthesisUtterance(texts[i]);u.lang="en-GB";if(voice)u.voice=voice;u.rate=.9;
    u.onend=()=>{i++;next();};u.onerror=()=>{onDone&&onDone();};
    try{synth.speak(u);}catch(e){onDone&&onDone();}
  };
  next();return true;
}
const SPK='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18 6a8.5 8.5 0 0 1 0 12"/></svg>';
const MUTE='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" stroke="none"/><line x1="15" y1="9" x2="21" y2="15"/><line x1="21" y1="9" x2="15" y2="15"/></svg>';
function setSound(on,silent){
  state.sound=on;save();
  const b=$("#soundToggle");b.classList.toggle("off",!on);b.setAttribute("aria-pressed",String(on));
  $("#soundIco").innerHTML=on?SPK:MUTE;$("#soundLbl").textContent=on?"Sound on":"Sound off";
  if(!on){stopStory();stopSpeech();}
  if(!silent)toast(on?"Sound on 🔊":"Sound off 🔇");
}
$("#soundToggle").addEventListener("click",()=>{setSound(!state.sound);if(state.sound)fx("tick");});
document.addEventListener("click",e=>{
  const b=e.target.closest(".say");
  if(b&&!b.disabled){const txt=b.getAttribute("data-say");if(txt)speak(txt);}
});
function paintSayIcons(){$$(".say").forEach(b=>{if(!b.querySelector("svg"))b.insertAdjacentHTML("afterbegin",SPK);});}
/* ============ progress ============ */
function updateResults(){
  const n=Object.keys(state.done).length;
  $("#resStations").textContent=n+"/10";
  $("#resQuiz").textContent=(state.best?state.best:"–")+"/12";
  $("#resHw").textContent=state.hw.filter(Boolean).length+"/3";
  const first=["warmup","story","grammar","verbs","practice","listening","sounds","speak","quiz","cooldown"].find(k=>!state.done[k]);
  const btn=$("#resResume");
  if(first){btn.dataset.goto=first;btn.textContent="→ Resume: Station "+(Object.keys(NAMES).indexOf(first)+1)+" · "+NAMES[first];}
  else{btn.dataset.goto="home";btn.textContent="🎉 All 10 stamped — back to the hall";}
}
function stampUI(){
  const n=Object.keys(state.done).length;
  $("#progressChip").textContent=n+"/10 stations";
  $$(".stop").forEach(s=>s.classList.toggle("done",!!state.done[s.dataset.goto]));
  $$(".screen.station").forEach(sc=>sc.classList.toggle("stamped",!!state.done[sc.id]));
  $$("#candoList li").forEach(li=>li.classList.toggle("got",!!state.done[li.dataset.station]));
  $$(".tt-row").forEach(r=>r.classList.toggle("done",!!state.done[r.dataset.station]));
  $("#pagerBarFill").style.width=(n/10*100)+"%";
  updateResults();
  if(cur&&state.done[cur])$("#pagerNext").classList.add("ready");
}
function complete(key){
  if(state.done[key])return;
  state.done[key]=true;save();stampUI();fx("stamp");
  toast("Practice completed: "+NAMES[key]+" ✓","success");
  if(Object.keys(state.done).length===10){setTimeout(()=>{confetti(44);toast("🎉 Journey complete! All 10 stations stamped.","success");},600);}
}
/* ============ confetti ============ */
function confetti(n){
  if(reduced)return;
  const box=$("#confetti"),cols=["#0E7CC2","#00A8C6","#F2A614","#E51A82","#159A52","#F4EFE4"];
  for(let i=0;i<(n||26);i++){
    const s=document.createElement("span");s.className="cf";
    s.style.background=cols[i%cols.length];
    s.style.setProperty("--dx",(Math.random()*520-260)+"px");
    s.style.setProperty("--up",(-(60+Math.random()*220))+"px");
    s.style.setProperty("--down",(240+Math.random()*320)+"px");
    s.style.setProperty("--rr",(Math.random()*720-360)+"deg");
    s.style.width=s.style.height=(6+Math.random()*6)+"px";
    if(Math.random()<.4)s.style.borderRadius="50%";
    s.style.animationDelay=(Math.random()*.12)+"s";
    box.appendChild(s);s.addEventListener("animationend",()=>s.remove());
  }
}
/* ============ verb data ============ */
const VERBS=[
 {b:"go",p:"went",t:"irr",card:1,sort:1},{b:"see",p:"saw",t:"irr",card:1,sort:1},
 {b:"have",p:"had",t:"irr",card:1,sort:1},{b:"get",p:"got",t:"irr",card:1,sort:1},
 {b:"take",p:"took",t:"irr",card:1,sort:1},{b:"sit",p:"sat",t:"irr",card:1,sort:1},
 {b:"give",p:"gave",t:"irr",card:1,sort:1},{b:"write",p:"wrote",t:"irr",card:1},
 {b:"read",p:"read",t:"irr",card:1,note:"same spelling — past sounds /red/"},
 {b:"meet",p:"met",t:"irr",card:1},{b:"buy",p:"bought",t:"irr",card:1,sort:1},
 {b:"say",p:"said",t:"irr",card:1,note:"said sounds /sed/"},{b:"leave",p:"left",t:"irr",card:1},
 {b:"find",p:"found",t:"irr",card:1},{b:"is / am",p:"was",t:"irr",card:1},{b:"are",p:"were",t:"irr",card:1},
 {b:"wear",p:"wore",t:"irr"},{b:"think",p:"thought",t:"irr"},{b:"cost",p:"cost",t:"irr",note:"no change: cost → cost"},
 {b:"forget",p:"forgot",t:"irr"},{b:"lose",p:"lost",t:"irr"},
 {b:"talk",p:"talked",t:"reg",card:1,sort:1,rule:"+ ed"},{b:"ask",p:"asked",t:"reg",card:1,sort:1,rule:"+ ed"},
 {b:"smile",p:"smiled",t:"reg",card:1,sort:1,rule:"+ d"},{b:"travel",p:"travelled",t:"reg",card:1,rule:"UK: double l + ed"},
 {b:"arrive",p:"arrived",t:"reg",card:1,sort:1,rule:"+ d"},{b:"call",p:"called",t:"reg",card:1,rule:"+ ed"},
 {b:"visit",p:"visited",t:"reg",card:1,rule:"+ ed"},{b:"watch",p:"watched",t:"reg",card:1,rule:"+ ed"},
 {b:"study",p:"studied",t:"reg",card:1,rule:"y → ied"},{b:"stop",p:"stopped",t:"reg",card:1,rule:"double p + ed"},
 {b:"like",p:"liked",t:"reg",card:1,rule:"+ d"},{b:"plan",p:"planned",t:"reg",rule:"double n + ed"},
 {b:"change",p:"changed",t:"reg",rule:"+ d"},{b:"walk",p:"walked",t:"reg",rule:"+ ed"},
 {b:"miss",p:"missed",t:"reg",rule:"+ ed"},{b:"work",p:"worked",t:"reg",rule:"+ ed"},{b:"carry",p:"carried",t:"reg",rule:"y → ied"}
];
const byPast=p=>VERBS.find(v=>v.p===p);
/* ============ MC engine ============ */
function mcEngine(root,items,onAll){
  let resolved=0;
  items.forEach((it,i)=>{
    const wrap=document.createElement("div");wrap.className="mc-item";
    const q=document.createElement("p");q.className="mc-q";
    q.innerHTML='<span class="mc-n">'+(i+1)+'</span><span>'+it.q+'</span>';
    const opts=document.createElement("div");opts.className="mc-opts";
    shuffle(it.o).forEach(op=>{
      const b=document.createElement("button");b.type="button";b.className="mc-opt";b.textContent=op.t;
      b.addEventListener("click",()=>{
        if(wrap.classList.contains("done"))return;
        wrap.classList.add("done");
        Array.from(opts.children).forEach((x,xi)=>{x.disabled=true;if(x.textContent===it.o.find(o=>o.ok).t)x.classList.add("good");});
        if(op.ok){wrap.dataset.result="independent";fx("good");}else{wrap.dataset.result="reviewed";b.classList.add("bad");fx("bad");}
        wrap.querySelector(".mc-why").hidden=false;
        resolved++;if(resolved===items.length&&onAll)onAll();
      });
      opts.appendChild(b);
    });
    const why=document.createElement("p");why.className="mc-why";why.hidden=true;why.textContent=it.why;
    wrap.append(q,opts,why);root.appendChild(wrap);
  });
}
mcEngine($("#warmupMC"),[
 {q:"There ___ a small café on the train in 1972.",o:[{t:"was",ok:1},{t:"were"},{t:"is"}],why:"One thing in the past → there was. (You know this from last unit!)"},
 {q:"There ___ many people on the platform.",o:[{t:"were",ok:1},{t:"was"},{t:"are"}],why:"Plural + past → there were."},
 {q:"There ___ two ticket machines at the station.",o:[{t:"were",ok:1},{t:"was"},{t:"is"}],why:"Two things + past → there were."},
 {q:"Yesterday I ___ a woman the way to the museum.",o:[{t:"asked",ok:1},{t:"ask"},{t:"asking"}],why:"Regular verb: ask + ed → asked. Your directions vocabulary, in the past!"},
 {q:"New step: Yesterday I ___ a woman on the train.",o:[{t:"saw",ok:1},{t:"seeed"},{t:"seed"}],why:"see is irregular: see → saw. Welcome to the past simple!"}
],()=>complete("warmup"));
mcEngine($("#storyMC"),[
 {q:"Where did Alan meet Rosa?",o:[{t:"On a train",ok:1},{t:"At a bus stop"},{t:"In Rome"}],why:"“Alan took a train from London to York. He sat next to a young woman.”"},
 {q:"What did they have in the café?",o:[{t:"Coffee and sandwiches",ok:1},{t:"Tea and cake"},{t:"Pizza"}],why:"“They had coffee and sandwiches there, and they talked for three hours.”"},
 {q:"When did they get married?",o:[{t:"A year later",ok:1},{t:"Two days later"},{t:"Last summer"}],why:"“A year later, they got married.” Two days later she called him."}
],()=>{storyFlags.mc=true;checkStory();});
mcEngine($("#drillMC"),[
 {q:"Make it negative: “They talked for three hours.”",o:[{t:"They didn't talk for three hours.",ok:1},{t:"They didn't talked for three hours."},{t:"They not talked for three hours."}],why:"didn't + base form: didn't talk."},
 {q:"Ask a question: “She smiled at Alan.”",o:[{t:"Did she smile at Alan?",ok:1},{t:"Did she smiled at Alan?"},{t:"Does she smile at Alan?"}],why:"Did + subject + base form. “Does” is present — we need the past."},
 {q:"Make it negative: “He took a taxi.”",o:[{t:"He didn't take a taxi.",ok:1},{t:"He didn't took a taxi."},{t:"He didn't taked a taxi."}],why:"take is irregular (took), but after didn't we use the base: take."},
 {q:"Ask a question: “They arrived at nine.”",o:[{t:"Did they arrive at nine?",ok:1},{t:"Did they arrived at nine?"},{t:"Were they arrive at nine?"}],why:"Past questions use Did, not Were: Did they arrive…?"},
 {q:"Make it negative: “I bought a ticket.”",o:[{t:"I didn't buy a ticket.",ok:1},{t:"I didn't bought a ticket."},{t:"I not bought a ticket."}],why:"bought → base form buy after didn't."},
 {q:"Ask a question: “He gave her his number.”",o:[{t:"Did he give her his number?",ok:1},{t:"Did he gave her his number?"},{t:"Did he gives her his number?"}],why:"Did + base form give. The past form gave stays in affirmative sentences."}
],()=>{grammarFlags.drill=true;checkGrammar();});
mcEngine($("#mistMC"),[
 {q:"Choose the correct sentence.",o:[{t:"She didn't go to Rome.",ok:1},{t:"She didn't went to Rome."},{t:"She not went to Rome."}],why:"didn't + base form: didn't go."},
 {q:"Choose the correct question.",o:[{t:"Did you like the film?",ok:1},{t:"Did you liked the film?"},{t:"Liked you the film?"}],why:"Did + subject + base form: Did you like…?"},
 {q:"Choose the correct sentence.",o:[{t:"They travelled by train.",ok:1},{t:"They travelld by train."},{t:"They did travelled by train."}],why:"travel → travelled (UK spelling). No did in affirmative sentences."},
 {q:"Choose the correct question.",o:[{t:"Where did they meet?",ok:1},{t:"Where did they met?"},{t:"Where they met?"}],why:"Wh- + did + subject + base form: Where did they meet?"}
],()=>{practiceFlags.mist=true;checkPractice();});
mcEngine($("#askMC"),[
 {q:"He saw her <b>on the train</b>.",o:[{t:"Where did he see her?",ok:1},{t:"Where did he saw her?"},{t:"Where he saw her?"}],why:"Ask about a place → Where + did + subject + base form."},
 {q:"They got married <b>a year later</b>.",o:[{t:"When did they get married?",ok:1},{t:"When did they got married?"},{t:"When they got married?"}],why:"Ask about time → When + did + base form get."},
 {q:"<b>Yes, she did.</b> She called him two days later.",o:[{t:"Did she call him?",ok:1},{t:"Did she called him?"},{t:"Does she call him?"}],why:"“Yes, she did” answers a Did…? question in the past."},
 {q:"Alan gave Rosa <b>his phone number</b>.",o:[{t:"What did Alan give Rosa?",ok:1},{t:"What did Alan gave Rosa?"},{t:"What gave Alan Rosa?"}],why:"Ask about a thing → What + did + subject + base form give."}
],()=>{practiceFlags.ask=true;checkPractice();});
mcEngine($("#exitMC"),[
 {q:"Yesterday I ___ tired after the journey.",o:[{t:"was",ok:1},{t:"were"},{t:"am"}],why:"I + past of be → was. You knew this one already!"},
 {q:"___ she like the film about Italy?",o:[{t:"Did",ok:1},{t:"Does"},{t:"Was"}],why:"Past simple question → Did + subject + base form."},
 {q:"One last verb: go → ___",o:[{t:"went",ok:1},{t:"goed"},{t:"gone"}],why:"go → went. See you at 12B! 🚆"}
],()=>complete("cooldown"));
/* ============ story ============ */
function vb(p,label){
  const v=byPast(p);const cls=v?v.t:"irr";
  return '<button type="button" class="vrb '+cls+'" data-p="'+p+'">'+(label||p)+'</button>';
}
const STORY=[
 {h:"In 1972, my grandfather Alan "+vb("took")+" a train from London to York.",s:"In 1972, my grandfather Alan took a train from London to York."},
 {h:"He "+vb("sat")+" next to a young woman.",s:"He sat next to a young woman."},
 {h:"Her name "+vb("was")+" Rosa.",s:"Her name was Rosa."},
 {h:"Rosa "+vb("read")+" a book about Italy.",s:"Rosa read a book about Italy."},
 {h:"Alan "+vb("asked")+" her, “Is Italy beautiful?”",s:"Alan asked her: Is Italy beautiful?"},
 {h:"She "+vb("smiled")+" and "+vb("said")+" yes.",s:"She smiled and said yes."},
 {h:"There "+vb("was")+" a small café on the train.",s:"There was a small café on the train."},
 {h:"They "+vb("had")+" coffee and sandwiches, and they "+vb("talked")+" for three hours.",s:"They had coffee and sandwiches, and they talked for three hours."},
 {h:"At York, Alan "+vb("gave")+" Rosa his phone number.",s:"At York, Alan gave Rosa his phone number."},
 {h:"Two days later, she "+vb("called")+" him.",s:"Two days later, she called him."},
 {h:"A year later, they "+vb("got")+" married.",s:"A year later, they got married."},
 {h:"Last summer, they "+vb("travelled")+" to Italy and "+vb("visited")+" Rome and Florence.",s:"Last summer, they travelled to Italy and visited Rome and Florence."},
 {h:'Alan says: “I <button type="button" class="vrb neg" data-neg="1">didn&#39;t plan</button> that journey — but it '+vb("changed")+' my life!”',s:"Alan says: I didn't plan that journey, but it changed my life!"}
];
$("#storyText").innerHTML=STORY.map((x,i)=>'<span class="sline" data-i="'+i+'">'+x.h+'</span>').join(" ");
$("#storyText").addEventListener("click",e=>{
  const b=e.target.closest(".vrb");if(!b)return;
  const card=$("#inspCard");
  if(b.dataset.neg){
    $("#inspBase").textContent="plan";$("#inspPast").textContent="didn't plan";
    const t=$("#inspType");t.hidden=false;t.className="badge neg";t.textContent="negative";
    $("#inspNote").textContent="didn't + base form. After didn't, the main verb never changes: didn't plan, didn't go, didn't see.";
    const s=$("#inspSay");s.hidden=false;s.setAttribute("data-say","He didn't plan that journey.");
  }else{
    const v=byPast(b.dataset.p);if(!v)return;
    $("#inspBase").textContent=v.b;$("#inspPast").textContent=v.p;
    const t=$("#inspType");t.hidden=false;t.className="badge "+v.t;t.textContent=v.t==="irr"?"irregular":"regular";
    $("#inspNote").textContent=v.note?v.note:(v.t==="irr"?"No rules — learn this one by heart.":"Rule: "+(v.rule||"+ ed")+".");
    const s=$("#inspSay");s.hidden=false;s.setAttribute("data-say",v.b==="is / am"?"was":(v.b+" … "+v.p));
  }
  card.classList.remove("insp-pulse");void card.offsetWidth;card.classList.add("insp-pulse");fx("tick");
});
$("#verbToggle").addEventListener("click",()=>{
  const off=$("#storyText").classList.toggle("verbs-off");
  $("#verbToggle").textContent=off?"Show verbs":"Hide verbs";fx("tick");
});
// Sentence starts in the edited Story 4 recording, in seconds.
const storyCues=[0,7.19,9.78,12.17,15.26,18.75,21.43,24.47,29.38,33.48,36.73,39.97,45.34];
const recording=$("#storyAudio"),seekStory=$("#storySeek"),storyLines=$$("#storyText .sline");
let activeLine=-1,storyFrame=0;
function storyTime(t){
  const n=Math.round(t);
  return Math.floor(n/60)+":"+String(n%60).padStart(2,"0");
}
function syncStory(){
  const t=recording.currentTime, duration=recording.duration||50.85;
  if(Number(seekStory.max)!==duration)seekStory.max=duration;
  seekStory.value=t;
  const clockText=storyTime(t)+" / "+storyTime(duration); if($("#storyClock").textContent!==clockText)$("#storyClock").textContent=clockText;
  const i=recording.ended||(recording.paused&&t===0)?-1:storyCues.reduce((n,start,k)=>t>=start?k:n,-1);
  if(activeLine===i)return;
  activeLine=i;
  storyLines.forEach((line,k)=>line.classList.toggle("reading",k===i));
  if(i<0||recording.paused)return;
  const r=storyLines[i].getBoundingClientRect();
  const top=parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--navh"))+$(".story-tools").offsetHeight+22;
  const bottom=innerHeight-parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--pagerh"))-20;
  if(r.top<top||r.bottom>bottom)window.scrollBy({top:r.top-top-12,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
}
function storyTick(){
  syncStory();
  if(!recording.paused)storyFrame=requestAnimationFrame(storyTick);
}
function storyControls(){
  const playing=!recording.paused;
  $("#storyListen").classList.toggle("playing",playing);
  $("#storyListenLbl").textContent=playing?"Pause":recording.currentTime&&!recording.ended?"Resume":"Listen to the story";
  $("#storyListen").firstChild.textContent=playing?"Ⅱ ":"▶ ";
  cancelAnimationFrame(storyFrame);
  storyTick();
}
function stopStory(){
  recording.pause();
  if(recording.currentTime)recording.currentTime=0;
  storyControls();
}
async function playStory(){
  if(!state.sound){toast("Sound is off — switch it on in the top bar.","warn");return;}
  stopSpeech();
  try{await recording.play();}
  catch(e){if(e.name!=="AbortError"){stopStory();toast("Cannot play the story. Check the audio file.","warn");}}
}
recording.addEventListener("play",()=>{activeLine=-1;storyControls();});
recording.addEventListener("pause",storyControls);
recording.addEventListener("ended",stopStory);
for(const event of ["loadedmetadata","seeked","timeupdate"])recording.addEventListener(event,syncStory);
$("#storyListen").addEventListener("click",()=>recording.paused?playStory():recording.pause());
$("#storyStop").addEventListener("click",stopStory);
seekStory.addEventListener("input",()=>{recording.currentTime=Number(seekStory.value);storyControls();});
$("#ordHear").addEventListener("click",()=>{stopStory();playStory();});
window.addEventListener("pagehide",stopStory);
/* ============ story ordering ============ */
const EVENTS=[
 "Alan took a train from London to York.",
 "He sat next to a young woman called Rosa.",
 "They had coffee and talked for three hours.",
 "Alan gave Rosa his phone number.",
 "Two days later, she called him.",
 "A year later, they got married."
];
let ordPlaced=[],ordBank=[],ordLock=false;
function ordLoad(){
  ordPlaced=[];ordBank=shuffle(EVENTS);ordLock=false;
  $("#ordMsg").textContent="";$("#ordMsg").className="";
  $("#ordHear").disabled=true;$("#ordCheck").disabled=false;
  ordRender();
}
function ordRender(){
  const list=$("#ordList"),bank=$("#ordBank");list.innerHTML="";bank.innerHTML="";
  if(!ordPlaced.length)list.innerHTML='<li class="hintline">your timeline appears here…</li>';
  ordPlaced.forEach((w,i)=>{
    const li=document.createElement("li");
    li.innerHTML='<span class="on">'+(i+1)+'</span><span>'+esc(w)+'</span>';
    li.tabIndex=0;li.setAttribute("role","button");li.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();li.click();}});li.addEventListener("click",()=>{if(ordLock)return;ordPlaced.splice(i,1);ordBank.push(w);ordRender();fx("tick");});
    list.appendChild(li);
  });
  ordBank.forEach((w,i)=>{
    const b=document.createElement("button");b.type="button";b.className="ord-chip";b.textContent=w;
    b.addEventListener("click",()=>{if(ordLock)return;ordBank.splice(i,1);ordPlaced.push(w);ordRender();fx("tick");});
    bank.appendChild(b);
  });
}
$("#ordCheck").addEventListener("click",()=>{
  if(ordLock)return;
  if(ordPlaced.length<EVENTS.length){$("#ordMsg").textContent="Place all six events first — tap them in order.";$("#ordMsg").className="no";fx("bad");return;}
  let n=0;
  Array.from($("#ordList").children).forEach((li,i)=>{
    const ok=ordPlaced[i]===EVENTS[i];li.classList.add(ok?"good":"bad");if(ok)n++;
  });
  if(n===EVENTS.length){
    ordLock=true;$("#ordCheck").disabled=true;
    $("#ordMsg").textContent="✓ Perfect timeline! Now retell the story to your partner in your own words.";
    $("#ordMsg").className="ok";fx("good");confetti(16);
    $("#ordHear").disabled=false;
    storyFlags.ord=true;checkStory();
  }else{
    $("#ordMsg").textContent=n+"/6 in the right place — tap the red lines to send them back and try again.";
    $("#ordMsg").className="no";fx("bad");
    setTimeout(()=>{$$("#ordList li").forEach(li=>li.classList.remove("bad"));},900);
  }
});
$("#ordReset").addEventListener("click",()=>{ordLoad();fx("tick");});
ordLoad();
/* ============ grammar machine ============ */
const ACT=[
 {base:"see",past:"saw",rest:"her on the train"},
 {base:"take",past:"took",rest:"a taxi to the station"},
 {base:"have",past:"had",rest:"coffee on the train"},
 {base:"buy",past:"bought",rest:"two tickets"},
 {base:"miss",past:"missed",rest:"the last train"},
 {base:"talk",past:"talked",rest:"for three hours"},
 {base:"arrive",past:"arrived",rest:"at the station"},
 {base:"watch",past:"watched",rest:"the city from the window"}
];
const PRON={"He":"he","She":"she","They":"they","I":"I","We":"we","Alan and Rosa":"they"};
ACT.forEach((a,i)=>{const o=document.createElement("option");o.value=i;o.textContent=a.base+" — "+a.rest;$("#mAction").appendChild(o);});
let mForm="aff";const formsSeen=new Set();
const TIPS={aff:"Affirmative: use the past form — regular (+ed) or irregular. Same for every person!",
 neg:"Negative: didn't + BASE form. The verb goes back to its dictionary form.",
 que:"Question: Did + subject + BASE form. Answer: Yes, … did. / No, … didn't."};
function renderMachine(){
  const s=$("#mSubject").value,a=ACT[+$("#mAction").value],p=PRON[s];
  const S='<span class="g-sub">'+s+'</span>',R='<span class="g-rest">'+a.rest+'</span>';
  let html="",plain="",short="";
  if(mForm==="aff"){html=S+' <span class="g-vp">'+a.past+'</span> '+R+'.';plain=s+" "+a.past+" "+a.rest+".";}
  else if(mForm==="neg"){html=S+' <span class="g-aux">didn&#39;t</span> <span class="g-vb">'+a.base+'</span> '+R+'.';plain=s+" didn't "+a.base+" "+a.rest+".";}
  else{html='<span class="g-aux">Did</span> <span class="g-sub">'+(s==="I"?"I":s==="Alan and Rosa"?s:s.toLowerCase())+'</span> <span class="g-vb">'+a.base+'</span> '+R+'?';
    plain="Did "+s.toLowerCase()+" "+a.base+" "+a.rest+"?";
    short="Short answers: Yes, "+p+" did. / No, "+p+" didn't.";}
  $("#mOutput").innerHTML=html;$("#mShort").textContent=short;$("#mTip").textContent="💡 "+TIPS[mForm];
  $("#mSay").setAttribute("data-say",plain+(short?" "+short.replace("Short answers: ","").replace(" / "," "):""));
  formsSeen.add(mForm);if(formsSeen.size===3){grammarFlags.machine=true;checkGrammar();}
}
$("#mSubject").addEventListener("change",()=>{renderMachine();fx("tick");});
$("#mAction").addEventListener("change",()=>{renderMachine();fx("tick");});
$$(".mform").forEach(b=>b.addEventListener("click",()=>{
  mForm=b.dataset.form;$$(".mform").forEach(x=>x.classList.toggle("on",x===b));renderMachine();fx("tick");
}));
/* ============ verb cards ============ */
const grid=$("#verbGrid");
VERBS.filter(v=>v.card||recordedWords.has(v.p)).forEach(v=>{
  const c=document.createElement("div");c.className="flipcard";c.dataset.t=v.t;c.tabIndex=0;
  c.setAttribute("role","button");c.setAttribute("aria-label","Flip card: "+v.b);
  c.innerHTML='<div class="fc-in"><div class="fc-face fc-front"><b>'+v.b+'</b><span>tap to flip ↻</span></div>'+
   '<div class="fc-face fc-back '+v.t+'"><b>'+v.p+'</b><small>'+(v.t==="irr"?"IRREGULAR":"REGULAR · "+(v.rule||"+ed"))+(v.note?" · "+v.note:"")+'</small>'+
   '<button type="button" class="say" data-say="'+v.p+'" aria-label="Hear '+v.p+'"></button></div></div>';
  const flip=e=>{if(e.target.closest(".say"))return;c.classList.toggle("flipped");fx("tick");};
  c.addEventListener("click",flip);
  c.addEventListener("keydown",e=>{if(e.target.closest(".say"))return;if(e.key==="Enter"||e.key===" "){e.preventDefault();c.classList.toggle("flipped");fx("tick");}});
  grid.appendChild(c);
});
function applyFilter(f){
  let n=0;
  $$(".flipcard").forEach(c=>{const show=f==="all"||c.dataset.t===f;c.classList.toggle("hidden",!show);if(show)n++;});
  $("#verbCount").textContent=n+" verbs";
}
$$(".vf").forEach(b=>b.addEventListener("click",()=>{
  $$(".vf").forEach(x=>x.classList.toggle("on",x===b));applyFilter(b.dataset.filter);fx("tick");
}));
applyFilter("all");
/* ============ sorter ============ */
const POOL=VERBS.filter(v=>v.sort);
let sItems=[],sIdx=0,sScore=0,sStreak=0,sLock=false;
function sortStart(){
  sItems=shuffle(POOL).slice(0,10);sIdx=0;sScore=0;sStreak=0;sLock=false;
  $("#sortGame").hidden=false;$("#sortEnd").hidden=true;sortWord();
}
function sortWord(){
  const it=sItems[sIdx];
  $("#sortWord").textContent=it.p;$("#sortBase").textContent="";
  $("#sortHint").hidden=false;
  $("#sortProg").textContent=(sIdx+1)+" / 10";
  $("#sortScore").textContent="score "+sScore;
  $("#sortStreak").textContent="streak ×"+sStreak;
  $("#sortCard").classList.remove("fly-good","fly-bad");
}
$("#sortHint").addEventListener("click",()=>{
  $("#sortBase").textContent="base form: "+sItems[sIdx].b;$("#sortHint").hidden=true;fx("tick");
});
function sortAnswer(t){
  if(sLock||$("#sortGame").hidden)return;sLock=true;
  const it=sItems[sIdx],ok=it.t===t,bin=t==="reg"?$("#binReg"):$("#binIrr");
  if(ok){sScore++;sStreak++;bin.classList.add("flash-good");$("#sortCard").classList.add("fly-good");fx("good");}
  else{sStreak=0;bin.classList.add("flash-bad");$("#sortCard").classList.add("fly-bad");fx("bad");
    $("#sortBase").textContent=it.b+" → "+it.p+" is "+(it.t==="irr"?"IRREGULAR":"REGULAR");}
  $("#sortScore").textContent="score "+sScore;$("#sortStreak").textContent="streak ×"+sStreak;
  setTimeout(()=>{
    bin.classList.remove("flash-good","flash-bad");
    sIdx++;
    if(sIdx>=10){
      $("#sortGame").hidden=true;$("#sortEnd").hidden=false;
      $("#sortEndScore").textContent=sScore+" / 10";
      verbFlags.sort=true;checkVerbs();if(sScore===10)confetti(30);
    }else sortWord();
    sLock=false;
  },700);
}
$("#binReg").addEventListener("click",()=>sortAnswer("reg"));
$("#binIrr").addEventListener("click",()=>sortAnswer("irr"));
$("#sortRetry").addEventListener("click",()=>{sortStart();fx("tick");});
sortStart();
/* ============ memory pairs ============ */
const MEM=[{b:"go",p:"went"},{b:"see",p:"saw"},{b:"have",p:"had"},{b:"buy",p:"bought"},{b:"take",p:"took"},{b:"give",p:"gave"}];
let memUp=[],memLock=false,memMoves=0,memFound=0;
function memBuild(){
  memUp=[];memLock=false;memMoves=0;memFound=0;
  $("#memMoves").textContent="moves 0";$("#memPairs").textContent="pairs 0 / 6";$("#memMsg").textContent="";
  const g=$("#memGrid");g.innerHTML="";
  const cards=shuffle(MEM.flatMap((m,i)=>[{w:m.b,pair:i,kind:"b"},{w:m.p,pair:i,kind:"p"}]));
  cards.forEach(cd=>{
    const b=document.createElement("button");b.type="button";b.className="mem-card";
    b.dataset.pair=cd.pair;b.dataset.kind=cd.kind;b.dataset.word=cd.w;
    b.setAttribute("aria-label","Memory card");
    b.innerHTML='<span class="mem-face mem-front">🚆</span><span class="mem-face mem-back">'+cd.w+'</span>';
    b.addEventListener("click",()=>{
      if(memLock||b.classList.contains("matched")||b.classList.contains("up"))return;
      b.classList.add("up");fx("tick");memUp.push(b);
      if(memUp.length===2){
        memMoves++;$("#memMoves").textContent="moves "+memMoves;
        const [x,y]=memUp;
        if(x.dataset.pair===y.dataset.pair&&x.dataset.kind!==y.dataset.kind){
          x.classList.add("matched");y.classList.add("matched");memUp=[];memFound++;
          $("#memPairs").textContent="pairs "+memFound+" / 6";fx("good");
          speak(MEM[+x.dataset.pair].p);
          if(memFound===6){
            $("#memMsg").textContent="✓ All six pairs in "+memMoves+" moves — the irregulars are sticking!";
            verbFlags.mem=true;checkVerbs();confetti(18);
          }
        }else{
          memLock=true;x.classList.add("miss");y.classList.add("miss");
          setTimeout(()=>{x.classList.remove("up","miss");y.classList.remove("up","miss");memUp=[];memLock=false;},850);
        }
      }
    });
    g.appendChild(b);
  });
}
$("#memNew").addEventListener("click",()=>{memBuild();fx("tick");});
memBuild();
/* ============ gap fill (A + D) ============ */
function markGap(li,inp){
  const val=inp.value.trim().toLowerCase(),a=inp.dataset.a;
  const ok=val===a||(inp.dataset.acc||"").split("|").includes(val);
  li.classList.remove("good","bad");li.classList.add(ok?"good":"bad");
  li.querySelector(".gap-fb").textContent=ok?"✓":"Check the past form. Use the verb cards for help.";
  return ok;
}
function wireGap(listSel,checkSel,resetSel,scoreSel,total,passScore,flagKey){
  $(listSel).addEventListener("keydown",e=>{
    if(e.key==="Enter"&&e.target.classList.contains("gap-in")){
      const ok=markGap(e.target.closest("li"),e.target);fx(ok?"good":"bad");
    }
  });
  $(checkSel).addEventListener("click",()=>{
    let n=0;
    $$(listSel+" li").forEach(li=>{if(markGap(li,li.querySelector(".gap-in")))n++;});
    $(scoreSel).textContent=n+" / "+total;
    if(n>=passScore){fx("good");toast(n+"/"+total+" — well done!","success");practiceFlags[flagKey]=true;checkPractice();}
    else{fx("bad");toast(n+"/"+total+" — check the red answers and try again.","warn");}
  });
  $(resetSel).addEventListener("click",()=>{
    $$(listSel+" li").forEach(li=>{li.classList.remove("good","bad");li.querySelector(".gap-in").value="";li.querySelector(".gap-fb").textContent="";});
    $(scoreSel).textContent="– / "+total;fx("tick");
  });
}
wireGap("#gapList","#gapCheck","#gapReset","#gapScore",8,6,"gap");
wireGap("#dlgList","#dlgCheck","#dlgReset","#dlgScore",6,5,"dlg");
/* ============ builder ============ */
const ROUNDS=[
 {prompt:"Ask about the place.",src:"He saw her on the train. → ask “Where…?”",target:"Where did he see her ?",
  tokens:["Where","did","he","see","her","?","saw","does"]},
 {prompt:"Make it negative.",src:"He saw her at the station.",target:"He didn't see her at the station .",
  tokens:["He","didn't","see","her","at","the","station",".","saw","did"]},
 {prompt:"Ask a yes/no question.",src:"They talked on the train.",target:"Did they talk on the train ?",
  tokens:["Did","they","talk","on","the","train","?","talked","do"]}
];
let bR=0,bPlaced=[],bBank=[],bLocked=false;
function bLoad(){
  const r=ROUNDS[bR];bPlaced=[];bBank=shuffle(r.tokens);bLocked=false;
  $("#bRound").textContent="SENTENCE "+(bR+1)+" / 3";
  $("#bPrompt").textContent=r.prompt;$("#bSrc").textContent=r.src;
  $("#bMsg").textContent="";$("#bMsg").className="";
  $("#bNext").hidden=true;$("#bHear").disabled=true;$("#bCheck").disabled=false;$("#bClear").disabled=false;
  $("#bAnswer").classList.remove("good");
  bRender();
}
function bRender(){
  const ans=$("#bAnswer"),bank=$("#bBank");ans.innerHTML="";bank.innerHTML="";
  if(!bPlaced.length)ans.innerHTML='<span class="hintline">tap the words below in the right order…</span>';
  bPlaced.forEach((w,i)=>{
    const t=document.createElement("button");t.type="button";t.className="tok";t.textContent=w;
    t.addEventListener("click",()=>{if(bLocked)return;bPlaced.splice(i,1);bBank.push(w);bRender();fx("tick");});
    ans.appendChild(t);
  });
  bBank.forEach((w,i)=>{
    const t=document.createElement("button");t.type="button";t.className="tok";t.textContent=w;
    t.addEventListener("click",()=>{if(bLocked)return;bBank.splice(i,1);bPlaced.push(w);bRender();fx("tick");});
    bank.appendChild(t);
  });
}
$("#bCheck").addEventListener("click",()=>{
  if(bLocked)return;
  const r=ROUNDS[bR];
  if(bPlaced.join(" ")===r.target){
    bLocked=true;$("#bAnswer").classList.add("good");
    $("#bMsg").textContent="✓ Perfect! "+r.target.replace(" ?","?").replace(" .",".");
    $("#bMsg").className="ok";fx("good");
    $("#bHear").disabled=false;$("#bHear").setAttribute("data-say",r.target.replace(" ?","?").replace(" .","."));
    $("#bCheck").disabled=true;$("#bClear").disabled=true;
    $("#bNext").hidden=false;$("#bNext").textContent=bR<2?"Next sentence →":"Finish ✓";
  }else{
    $("#bAnswer").classList.remove("shake");void $("#bAnswer").offsetWidth;$("#bAnswer").classList.add("shake");
    $("#bMsg").textContent=bPlaced.length?"Not yet — remember: did / didn't + base form. Tap a word to send it back.":"Build the sentence first — tap the words.";
    $("#bMsg").className="no";fx("bad");
  }
});
$("#bClear").addEventListener("click",()=>{if(bLocked)return;bBank=bBank.concat(bPlaced);bPlaced=[];bRender();fx("tick");});
$("#bNext").addEventListener("click",()=>{
  if(bR<2){bR++;bLoad();fx("tick");}
  else{$("#bWrap").hidden=true;$("#bDone").hidden=false;practiceFlags.builder=true;checkPractice();confetti(18);}
});
$("#bAgain").addEventListener("click",()=>{bR=0;$("#bDone").hidden=true;$("#bWrap").hidden=false;bLoad();fx("tick");});
bLoad();
/* ============ dictation ============ */
const dicClips=["young-woman","coffee","called","italy","married"];
let dicAudio=null;
function stopDictation(){
  if(!dicAudio)return;
  dicAudio.pause();
  dicAudio=null;
}
function playDictation(i,slow){
  if(!state.sound){toast("Sound is off — switch it on in the top bar.","warn");return;}
  stopStory();stopSpeech();
  const clip=new Audio("assets/audio/dict-"+dicClips[i]+".mp3");
  dicAudio=clip;
  clip.preservesPitch=true;
  clip.playbackRate=slow?0.75:1;
  clip.play().catch(e=>{if(e.name!=="AbortError"&&dicAudio===clip)toast("Cannot play the recording.","warn");});
}
window.addEventListener("pagehide",stopDictation);
const DIC=[
  "He sat next to a young woman.",
  "They had coffee and sandwiches.",
  "Two days later, she called him.",
  "Is Italy beautiful?",
  "A year later, they got married."
];
const dicHelp=[false,false,false,false,false];
const dicChecked=[false,false,false,false,false],dicPerfect=[false,false,false,false,false];
const normTxt=s=>s.toLowerCase().replace(/’/g,"'").replace(/[.,!?;:"“”]/g,"").replace(/\s+/g," ").trim();
function dicUpdate(){
  const perfect=dicPerfect.filter(Boolean).length,checked=dicChecked.filter(Boolean).length;
  $("#dicScore").textContent=(checked?perfect:"–")+" / 5";
  if(checked===5){
    if(perfect>=3)complete("listening");
    else toast(perfect+"/5 perfect — replay the tricky ones and try again.","warn");
  }
}
function dicBuild(){
  const root=$("#dicList");root.innerHTML="";
  DIC.forEach((t,i)=>{
    const item=document.createElement("div");item.className="dic-item";
    const top=document.createElement("div");top.className="dic-top";
    top.innerHTML='<span class="dic-n">'+(i+1)+'</span>';
    const play=document.createElement("button");play.type="button";play.className="say";play.addEventListener("click",()=>playDictation(i,false));play.append("Play");
    const slow=document.createElement("button");slow.type="button";slow.className="btn btn-ghost btn-sm";slow.textContent="🐢 Slow";
    slow.addEventListener("click",()=>playDictation(i,true));
    const rev=document.createElement("button");rev.type="button";rev.className="ex-btn";rev.textContent="Show text";
    top.append(play,slow,rev);
    const row=document.createElement("div");row.className="dic-row";
    const inp=document.createElement("input");inp.className="dic-in";if(i!==1)inp.dataset.draft="dict-"+dicClips[i];inp.placeholder="Type what you hear…";
    inp.autocomplete="off";inp.autocapitalize="off";inp.spellcheck=false;inp.setAttribute("aria-label","Dictation sentence "+(i+1));
    const chk=document.createElement("button");chk.type="button";chk.className="btn btn-blue btn-sm";chk.textContent="Check";
    const st=document.createElement("span");st.className="dic-state";
    row.append(inp,chk,st);
    const fb=document.createElement("div");fb.className="dic-fb";
    const txt=document.createElement("p");txt.className="dic-text";txt.hidden=true;txt.textContent=t;
    rev.addEventListener("click",()=>{txt.hidden=!txt.hidden;if(!txt.hidden)dicHelp[i]=true;rev.textContent=txt.hidden?"Show text":"Hide text";fx("tick");});
    const doCheck=()=>{
      const exp=normTxt(t).split(" "),got=normTxt(inp.value).split(" ").filter(Boolean);
      if(!got.length){st.textContent="Listen first, then type ✍";fx("bad");return;}
      fb.innerHTML="";let allOk=got.length===exp.length;
      exp.forEach((w,wi)=>{
        const ok=got[wi]===w;if(!ok)allOk=false;
        const c=document.createElement("span");c.className="dic-w "+(ok?"ok":"no");c.textContent=ok?w:"…";
        if(!ok)c.title="you wrote: "+(got[wi]||"—");
        fb.appendChild(c);
      });
      item.classList.remove("good","bad");item.classList.add(allOk?"good":"bad");
      st.textContent=allOk?"✓ Perfect!":"✗ Compare the words — amber ones need another listen.";
      dicChecked[i]=true;dicPerfect[i]=allOk&&!dicHelp[i];if(allOk&&dicHelp[i])st.textContent="✓ Correct after support — hide the model and say it aloud.";
      fx(allOk?"good":"bad");dicUpdate();
    };
    chk.addEventListener("click",doCheck);
    inp.addEventListener("keydown",e=>{if(e.key==="Enter")doCheck();});
    item.append(top,row,fb,txt);root.appendChild(item);
  });
}
$("#dicReset").addEventListener("click",()=>{
  stopDictation();dicHelp.fill(false);dicChecked.fill(false);dicPerfect.fill(false);
  document.querySelectorAll("#dicList .dic-item").forEach(item=>{
    const input=item.querySelector(".dic-in");
    input.value="";
    if(state.drafts)delete state.drafts[input.dataset.draftKey];
    item.classList.remove("good","bad");
    item.querySelector(".dic-state").textContent="";
    item.querySelector(".dic-fb").replaceChildren();
    item.querySelector(".dic-text").hidden=true;
    item.querySelector(".ex-btn").textContent="Show text";
  });
  save();
  $("#dicScore").textContent="– / 5";fx("tick");
});
dicBuild();
/* ============ sounds: platforms ============ */
let selChip=null;
const conc=$("#concourse");
function sndHint(){
  $$(".plat-drop").forEach(d=>{
    const h=d.querySelector(".hintline");
    if(!d.querySelector(".wchip")){if(!h)d.insertAdjacentHTML("beforeend",'<span class="hintline">drop words here…</span>');}
    else if(h)h.remove();
  });
  const left=conc.querySelectorAll(".wchip").length;
  $("#sndCheck").disabled=left>0;
  const h=conc.querySelector(".hintline");
  if(left===0){if(!h)conc.insertAdjacentHTML("beforeend",'<span class="hintline">All words placed — check your ticket! 🎫</span>');}
  else if(h)h.remove();
}
function makeChip(w){
  const c=document.createElement("button");c.type="button";c.className="wchip";c.textContent=w;c.dataset.w=w;
  c.addEventListener("click",e=>{
    e.stopPropagation();
    if(c.parentElement!==conc){c.classList.remove("good","bad");conc.appendChild(c);sndHint();fx("tick");return;}
    if(selChip===c){c.classList.remove("sel");selChip=null;return;}
    if(selChip)selChip.classList.remove("sel");
    selChip=c;c.classList.add("sel");speak(w);
  });
  return c;
}
function sndReset(){
  stopWords();
  selChip=null;
  GROUPS.forEach(g=>g.words.forEach(w=>{
    const old=document.querySelector('.wchip[data-w="'+w+'"]');if(old)old.remove();
  }));
  conc.innerHTML="";
  shuffle(GROUPS.flatMap(g=>g.words)).forEach(w=>conc.appendChild(makeChip(w)));
  $("#sndMsg").textContent="";$("#sndMsg").className="";
  sndHint();
}
$$(".plat").forEach(p=>p.addEventListener("click",e=>{
  if(e.target.closest(".say")||e.target.closest(".wchip"))return;
  if(!selChip){toast("Tap a word first to hear it, then tap a platform.","warn");return;}
  const drop=p.querySelector(".plat-drop");
  selChip.classList.remove("sel");drop.appendChild(selChip);selChip=null;fx("tick");sndHint();
}));
$("#sndCheck").addEventListener("click",()=>{
  let ok=0,wrong=[];
  $$(".plat").forEach(p=>{
    const g=+p.dataset.g;
    p.querySelectorAll(".wchip").forEach(c=>{
      if(GROUPS[g].words.includes(c.dataset.w)){c.classList.add("good");ok++;}
      else{c.classList.add("bad");wrong.push(c);}
    });
  });
  const msg=$("#sndMsg");
  if(ok===12){msg.textContent="12/12 — perfect ear! Different spelling, same sound. 🎉";msg.className="ok";fx("good");soundFlags.plat=true;checkSounds();confetti(26);}
  else{
    msg.textContent=ok+"/12 — listen again to the red words, they return to the concourse.";msg.className="no";fx("bad");
    setTimeout(()=>{wrong.forEach(c=>{c.classList.remove("bad");conc.appendChild(c);});sndHint();},900);
  }
});
$("#sndReset").addEventListener("click",()=>{sndReset();fx("tick");});
sndReset();
/* ============ sounds: odd one out ============ */
const ODD=[
 {w:["saw","wore","met"],a:"met",why:"met = /e/ · saw and wore = /ɔː/."},
 {w:["met","left","bought"],a:"bought",why:"bought = /ɔː/ · met and left = /e/."},
 {w:["got","lost","said"],a:"said",why:"said = /e/ (it sounds “sed”) · got and lost = /ɒ/."},
 {w:["bought","thought","went"],a:"went",why:"went = /e/ · bought and thought = /ɔː/."},
 {w:["left","said","saw"],a:"saw",why:"saw = /ɔː/ · left and said = /e/."},
 {w:["cost","forgot","wore"],a:"wore",why:"wore = /ɔː/ · cost and forgot = /ɒ/."}
];
let oddDone=0;
function oddBuild(){
  oddDone=0;$("#oddScore").textContent="0 / 6";
  const root=$("#oddWrap");root.innerHTML="";
  ODD.forEach((row,ri)=>{
    const wrap=document.createElement("div");wrap.className="odd-row";
    let sel=null,locked=false;
    const n=document.createElement("span");n.className="odd-n";n.textContent=ri+1;wrap.appendChild(n);
    const chips=[];
    const listen=document.createElement("button");
    listen.type="button";listen.className="btn btn-ghost btn-sm";listen.textContent="▶ Play row";
    listen.addEventListener("click",()=>playWords(row.w,listen,chips));
    wrap.appendChild(listen);
    row.w.forEach(w=>{
      const c=document.createElement("button");c.type="button";c.className="odd-chip";c.textContent=w;
      c.addEventListener("click",()=>{
        if(locked)return;
        chips.forEach(x=>x.classList.remove("sel"));
        c.classList.add("sel");sel=w;speak(w);chk.disabled=false;
      });
      chips.push(c);wrap.appendChild(c);
    });
    const chk=document.createElement("button");chk.type="button";chk.className="btn btn-blue btn-sm";chk.textContent="Check";chk.disabled=true;
    const why=document.createElement("p");why.className="odd-why";why.hidden=true;why.textContent="💡 "+row.why;
    chk.addEventListener("click",()=>{
      if(locked||!sel)return;locked=true;wrap.classList.add("done");
      chips.forEach(c=>{c.disabled=true;c.classList.remove("sel");if(c.textContent===row.a)c.classList.add("good");});
      const ok=sel===row.a;
      if(!ok)chips.find(c=>c.textContent===sel).classList.add("bad");
      fx(ok?"good":"bad");why.hidden=false;chk.disabled=true;
      oddDone++;$("#oddScore").textContent=oddDone+" / 6";
      if(oddDone===6){soundFlags.odd=true;checkSounds();}
    });
    wrap.append(chk,why);root.appendChild(wrap);
  });
}
oddBuild();
GROUPS.forEach((group,i)=>{
  const row=document.createElement("div");row.className="repeat-line";
  const sound=document.createElement("strong");sound.textContent=["/ɔː/","/e/","/ɒ/"][i];
  const btn=document.createElement("button");btn.type="button";btn.className="btn btn-blue btn-sm";btn.textContent="▶ Play";
  btn.setAttribute("aria-describedby","sound-label-"+i);sound.id="sound-label-"+i;
  const words=document.createElement("div");words.className="repeat-words";
  const nodes=group.words.map(w=>{
    const item=document.createElement("button");item.type="button";item.className="odd-chip";item.textContent=w;
    item.addEventListener("click",()=>playWords([w],null,[item]));
    words.appendChild(item);return item;
  });
  btn.addEventListener("click",()=>playWords(group.words,btn,nodes,true));
  row.append(sound,btn,words);$("#repeatGroups").appendChild(row);
});
/* ============ speaking: story ============ */
$$(".ex-btn").forEach(b=>{
  if(b.nextElementSibling&&b.nextElementSibling.classList.contains("ex-text")){
    b.addEventListener("click",()=>{
      const t=b.nextElementSibling;t.hidden=!t.hidden;b.textContent=t.hidden?"Need an example?":"Hide example";fx("tick");
    });
  }
});
const CONV=[
 {q:"Where did you go on your last holiday?",fu:"How did you travel?",ex:"I went to the coast. We travelled by train."},
 {q:"What did you do last weekend?",fu:"Did you enjoy it?",ex:"I visited my sister. Yes, I did — it was lovely."},
 {q:"What did you have for breakfast today?",fu:"Who made it?",ex:"I had toast and coffee. I made it myself."},
 {q:"When did you last take a train?",fu:"Where did you go?",ex:"I took a train last month. I went to London."},
 {q:"Who did you see yesterday?",fu:"What did you talk about?",ex:"I saw my neighbour. We talked about the weather."},
 {q:"What time did you get up this morning?",fu:"Were you tired?",ex:"I got up at seven. Yes, I was a little tired."},
 {q:"Did you watch TV last night?",fu:"What did you watch?",ex:"Yes, I did. I watched a film about Italy."},
 {q:"What did you buy last week?",fu:"How much did it cost?",ex:"I bought a new jacket. It cost forty pounds."}
];
const fmtT=s=>Math.floor(s/60).toString().padStart(2,"0")+":"+String(Math.floor(s%60)).padStart(2,"0");
const eightTopics=["Holidays","Weekend","Breakfast","Travel","Friends","Morning","TV","Shopping"];
const eightHelp=["I went to… / We travelled by…","I stayed at home. / I visited…","I had… / I made it.","I took a train… / I went to…","I saw… / We talked about…","I got up at… / Yes, I was.","Yes, I did. / No, I didn’t. I…","I bought… / It cost…"];
const eightPictures=[0,6,1,4,2,5,3,7];
const focusBox=$("#eightFocus"),pair=$("#eightPair"),routeEight=$("#eightRoute");
let question=0, step8=0, mode8=0;
const clockHome=document.createElement("div");
$("#pairClock").before(clockHome);
clockHome.append($("#pairClock"));
function eightTimer(selector,seconds,end){
  const el=$(selector);
  el.innerHTML='<strong></strong><button>Start</button><button>Reset</button><span role="status"></span>';
  const [start,reset]=el.querySelectorAll("button"),label=el.querySelector("strong"),status=el.querySelector("span");
  let left=seconds,until=0,timer;
  const draw=()=>label.textContent=fmtT(Math.ceil(left));
  function pause(){
    if(!timer)return;
    clearInterval(timer);timer=null;
    left=Math.max(0,(until-Date.now())/1000);draw();
    start.textContent=left?"Resume":"Start";
  }
  start.onclick=()=>{
    if(timer)return pause();
    if(!left)left=seconds;
    status.textContent="";until=Date.now()+left*1000;start.textContent="Pause";draw();
    timer=setInterval(()=>{
      left=Math.max(0,(until-Date.now())/1000);draw();
      if(!left){pause();fx("bell");status.textContent=end;}
    },150);
  };
  reset.onclick=()=>{pause();left=seconds;draw();start.textContent="Start";status.textContent="";};
  draw();return pause;
}
const pausePair=eightTimer("#pairClock",120,"Swap roles!"),pauseSolo=eightTimer("#soloClock",60,"Time for feedback!");
function leaveEight(){pausePair();pauseSolo();if(focusBox.open)focusBox.close();}
function planEight(){
  const teacher=pair.selectedIndex===1;$("#speak .timechip").textContent=routeEight.selectedIndex?"⏱ 20 MIN":"⏱ 10 MIN";
  $("#eightPlan").textContent=routeEight.selectedIndex?"Talk 6 min · Write 7 min · Retell 4 min · Feedback 3 min · adds 10 min to the lesson":"Talk 4 min · Write 4 min · Retell 2 min";
  $("#eightTask").textContent=(teacher?"Take turns with your teacher.":"Work in pairs. Swap roles after two minutes.")+" Choose three cards. Ask, answer and ask one more question.";
  $("#eightReport").textContent=teacher?"Tell your teacher two things you remember. “You went to York. You travelled by train.”":"Tell the class two things. “Maria went to York. She travelled by train.”";
  $("#eightFacts").textContent=teacher?"I told my teacher two things I remembered.":"I reported two facts about my partner.";
}
routeEight.selectedIndex=state.longEight?1:0;pair.selectedIndex=state.teacherEight?1:0;routeEight.onchange=pair.onchange=()=>{state.longEight=!!routeEight.selectedIndex;state.teacherEight=!!pair.selectedIndex;save();planEight();};
planEight();
const checks8=$$(".eightCheck input");
checks8.forEach((c,i)=>{
  c.checked=state.eightChecks?.[i]??!!state.spoken;
  c.onchange=()=>{
    state.eightChecks=checks8.map(x=>x.checked);
    state.spoken=state.eightChecks.every(Boolean);speakFlags.cards=state.spoken;
    save();checkSpeak();
  };
});
function picture8(i){return '<img alt="" src="assets/photos/topic'+eightPictures[i]+'.webp">';}
function openEight(i){
  stopSpeech();question=(i+CONV.length)%CONV.length;
  const c=CONV[question];
  $("#eightNumber").textContent=(question+1)+" / 8";
  $("#eightCard").innerHTML=picture8(question)+'<h2 id="eightQuestion">'+esc(c.q)+'</h2><button class="say" data-say="'+esc(c.q)+'">'+SPK+' Listen</button>'+
    '<details><summary>Follow-up</summary>'+esc(c.fu)+' <button class="say" data-say="'+esc(c.fu)+'">'+SPK+' Listen</button></details>'+
    '<details><summary>Useful language</summary>'+esc(eightHelp[question])+'</details><details><summary>Example answer</summary>'+esc(c.ex)+'</details>';
  if(!focusBox.open){$("#clockSlot").append($("#pairClock"));focusBox.showModal();$("#eightClose").focus();}
  focusBox.scrollTop=0;
}
focusBox.onclose=()=>{stopSpeech();clockHome.append($("#pairClock"));};
$("#eightClose").onclick=()=>focusBox.close();
$("#eightPrev").onclick=()=>openEight(question-1);
$("#eightNext").onclick=()=>openEight(question+1);
focusBox.onkeydown=e=>{
  e.stopPropagation();
  if(e.key==="ArrowLeft")openEight(question-1);
  if(e.key==="ArrowRight")openEight(question+1);
};
CONV.forEach((c,i)=>{
  const card=document.createElement("article");
  card.innerHTML='<button class="eightPhoto">'+picture8(i)+'<small>0'+(i+1)+' · '+eightTopics[i]+' ↗</small><b>'+esc(c.q)+'</b></button><button class="say" data-say="'+esc(c.q)+'">Listen</button>';
  card.firstChild.onclick=()=>openEight(i);$("#convGrid").append(card);
});
let remaining8=[];
$("#convRandom").onclick=()=>{
  if(!remaining8.length)remaining8=shuffle(CONV.map((_,i)=>i));
  openEight(remaining8.pop());speak(CONV[question].q);
};
const fields8=$$("#spForm textarea"),symbols8=["📍","👥","☕","🎬","❤️"];
const answers8=()=>fields8.map(f=>f.value.trim());
const types8=new Map(VERBS.map(v=>[v.p,v.t]));
for(const w of "stayed played listened relaxed enjoyed cooked walked visited watched called worked".split(" "))types8.set(w,"reg");
for(const w of "ate drank was were made slept did".split(" "))types8.set(w,"irr");
let spPlain="";
function liveEight(){
  const answers=answers8().filter(Boolean);
  spPlain=answers.map(a=>/[.!?]$/.test(a)?a:a+".").join(" ");
  $("#spTicketName").textContent=$("#spName").value.trim()||"A traveller";
  $("#spDate").textContent=new Date().toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
  const para=$("#spPara");para.replaceChildren();
  for(const token of spPlain.split(/(\b[a-z]+(?:['’]t)?\b)/i)){
    const word=token.toLowerCase().replace(/’/g,"'");
    const t=["didn't","wasn't","weren't"].includes(word)?"aux":types8.get(word);
    if(!t){para.append(token);continue;}
    const tag=document.createElement("span");tag.className="sp-"+t;tag.textContent=token;para.append(tag);
  }
  if(!spPlain)para.textContent="Your weekend story will appear here as you write.";
  const n=spPlain?spPlain.split(/\s+/).length:0;
  $("#spMeta").textContent=n+(n===1?" word":" words")+" · "+answers.length+" / 5 answers";
  $$("#spTicket button:not(#spEdit)").forEach(b=>b.disabled=!spPlain);
  fields8.forEach(f=>f.closest(".sp-q").classList.toggle("filled",!!f.value.trim()));
}
$("#spForm").addEventListener("input",()=>{stopSpeech();state.name=$("#spName").value.trim();liveEight();});
$("#spEdit").onclick=()=>fields8[0].focus();
$("#eightPrint").onclick=()=>window.print();
$("#spAssemble").onclick=()=>{liveEight();$("#spTicket").scrollIntoView({block:"center"});};
function retell8(){
  const box=$("#eightStory");box.replaceChildren();
  $$("#eightModes button").forEach((b,i)=>b.setAttribute("aria-pressed",i===mode8));
  if(!mode8){box.textContent=spPlain||"Write your story in 8b first, or choose No text to speak freely.";return;}
  answers8().forEach((a,i)=>{
    if(mode8===1&&!a)return;
    const line=document.createElement("div");
    const keys=a.replace(/[.,!?;:]/g," ").split(/\s+/).filter(w=>w&&!/^(I|we|my|the|to|a|an|in|on|at|it|and|with|for|then|they|he|she)$/i.test(w)).slice(0,5);
    line.textContent=symbols8[i]+(mode8===1?" "+keys.join(" · "):"");box.append(line);
  });
  if(!box.childElementCount)box.textContent="Write a few sentences in 8b to see your key words.";
  box.classList.toggle("iconsOnly",mode8===2);
}
$$("#eightModes button").forEach((b,i)=>b.onclick=()=>{mode8=i;$("#eightStory").classList.remove("iconsOnly");retell8();});
function showEight(i){
  leaveEight();stopSpeech();step8=i;liveEight();retell8();
  $$(".eightPane").forEach((p,k)=>p.hidden=k!==i);
  $$("#eightSteps button").forEach((b,k)=>b.setAttribute("aria-pressed",i===k));
  $("#eightMenu").scrollIntoView({block:"start"});
}
$$("#speak [data-step]").forEach(b=>b.onclick=()=>showEight(+b.dataset.step));


$("#spRead").addEventListener("click",()=>{
  if(!spPlain)return;
  const parts=spPlain.match(/[^.!?]+[.!?]*/g)||[spPlain];
  speakQueue(parts.map(s=>s.trim()));
});
$("#spCopy").addEventListener("click",()=>{
  const done=()=>toast("Story copied to clipboard ✓","success");
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(spPlain).then(done).catch(()=>fallbackCopy(done));}
  else fallbackCopy(done);
});
function fallbackCopy(done){
  const ta=document.createElement("textarea");ta.value=spPlain;document.body.appendChild(ta);ta.select();
  try{document.execCommand("copy");done();}catch(e){toast("Copy not available — select the text manually.","warn");}
  ta.remove();
}
function download(name,text){
  const blob=new Blob([text],{type:"text/plain;charset=utf-8"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
$("#spDown").addEventListener("click",()=>{
  download("my-weekend-story-12A.txt","MY WEEKEND — Unit 12A\nPassenger: "+($("#spName").value.trim()||"A traveller")+"\n\n"+spPlain+"\n");
  toast("Story downloaded ✓","success");
});
/* ============ quiz (12) ============ */
const QS=[
 {q:"Choose the past simple of “go”.",o:["went","goed","gone"],a:"went",why:"go is irregular: go → went."},
 {q:"Choose the past simple of “buy”.",o:["bought","buyed","brought"],a:"bought",why:"buy → bought. Careful: “brought” is the past of bring!"},
 {q:"She ___ TV last night.",o:["watched","watch","watches"],a:"watched",why:"Regular verb: watch + ed → watched."},
 {q:"Make it negative: “He saw her.”",o:["He didn't see her.","He didn't saw her.","He not saw her."],a:"He didn't see her.",why:"didn't + base form: didn't see."},
 {q:"___ they like the coffee?",o:["Did","Do","Were"],a:"Did",why:"Past simple questions start with Did."},
 {q:"Where ___ he meet her?",o:["did","does","was"],a:"did",why:"Wh- + did + subject + base form."},
 {q:"“Did she call him?” — “Yes, she ___.”",o:["did","called","was"],a:"did",why:"Short answer: Yes, she did."},
 {q:"Choose the correct spelling.",o:["stopped","stoped","stoppd"],a:"stopped",why:"stop → stopped: double the p, then + ed."},
 {q:"Which verb is irregular?",o:["take","talk","arrive"],a:"take",why:"take → took. talk → talked and arrive → arrived are regular."},
 {q:"The past form “read” sounds like…",o:["red","reed","ride"],a:"red",why:"Same spelling, new sound: read (past) = /red/."},
 {q:"I ___ my keys yesterday!",o:["lost","losed","losted"],a:"lost",why:"lose is irregular: lose → lost."},
 {q:"___ you sleep well last night?",o:["Did","Do","Were"],a:"Did",why:"Did + subject + base form: Did you sleep…?"}
];
let qOrder=[],qIdx=0,qScore=0,qMissed=[],qLock=false;
function qDotsInit(){
  const d=$("#qDots");d.innerHTML="";
  for(let i=0;i<qOrder.length;i++){const s=document.createElement("span");s.className="qdot";d.appendChild(s);}
}
function qRender(){
  const it=qOrder[qIdx];qLock=false;
  $("#qCount").textContent="QUESTION "+(qIdx+1)+" OF "+qOrder.length;
  $$("#qDots .qdot").forEach((s,i)=>s.classList.toggle("cur",i===qIdx));
  $("#qText").textContent=it.q;
  $("#qWhy").hidden=true;$("#qNext").hidden=true;
  const box=$("#qOpts");box.innerHTML="";
  it.opts.forEach(t=>{
    const b=document.createElement("button");b.type="button";b.className="q-opt";b.textContent=t;
    b.addEventListener("click",()=>{
      if(qLock)return;qLock=true;
      const ok=t===it.a;
      Array.from(box.children).forEach(x=>{x.disabled=true;if(x.textContent===it.a)x.classList.add("good");});
      if(ok){qScore++;fx("good");$$("#qDots .qdot")[qIdx].classList.add("g");}
      else{b.classList.add("bad");fx("bad");$$("#qDots .qdot")[qIdx].classList.add("b");qMissed.push({q:it.q,a:it.a});}
      $("#qWhy").textContent="💡 "+it.why;$("#qWhy").hidden=false;
      $("#qNext").hidden=false;$("#qNext").textContent=qIdx<qOrder.length-1?"Next question →":"See my boarding pass 🎫";
    });
    box.appendChild(b);
  });
}
function qStart(){
  qOrder=shuffle(QS).map(x=>({q:x.q,a:x.a,why:x.why,opts:shuffle(x.o)}));
  qIdx=0;qScore=0;qMissed=[];
  $("#quizStart").hidden=true;$("#quizEnd").hidden=true;$("#quizPlay").hidden=false;
  qDotsInit();qRender();
}
$("#qStartBtn").addEventListener("click",()=>{qStart();fx("tick");});
$("#qNext").addEventListener("click",()=>{
  if(qIdx<qOrder.length-1){qIdx++;qRender();fx("tick");return;}
  $("#quizPlay").hidden=true;$("#quizEnd").hidden=false;
  $("#endScore").textContent=qScore+"/"+qOrder.length;
  const cls=qScore>=11?"FIRST CLASS ⭐":qScore>=8?"STANDARD CLASS":"STANDBY — ONE MORE TRY";
  $("#endClass").textContent=cls;
  const st=$("#endStamp");st.textContent=qScore>=8?"PASSED":"RETRY";
  st.className="stamp "+(qScore>=8?"pass":"retry");void st.offsetWidth;st.classList.add("show");
  const ul=$("#endMissed");ul.innerHTML="";
  if(qMissed.length===0){ul.innerHTML="<li>Perfect journey — no mistakes! 🎉</li>";}
  else qMissed.forEach(m=>{const li=document.createElement("li");li.innerHTML=esc(m.q)+" → <b>"+esc(m.a)+"</b>";ul.appendChild(li);});
  if(qScore>state.best){state.best=qScore;save();}
  $("#endBest").textContent="PERSONAL BEST: "+state.best+"/12";
  $("#qBestNote").textContent=state.best?("Personal best: "+state.best+"/12"):"";
  complete("quiz");fx("stamp");updateResults();
  if(qScore>=8)confetti(34);
});
$("#endRetry").addEventListener("click",()=>{qStart();fx("tick");});
if(state.best)$("#qBestNote").textContent="Personal best: "+state.best+"/12";
/* ============ homework ============ */
$$(".hw-check").forEach((cb,i)=>{
  cb.checked=!!state.hw[i];
  cb.closest(".hw-item").classList.toggle("done",cb.checked);
  cb.addEventListener("change",()=>{
    state.hw[i]=cb.checked;save();
    cb.closest(".hw-item").classList.toggle("done",cb.checked);fx("tick");updateResults();
  });
});
$("#hwDown").addEventListener("click",()=>{
  let txt="HOMEWORK TICKET — UNIT 12A · STRANGERS ON A TRAIN\n\n";
  txt+="1. Learn 10 irregular verbs from the list. Tomorrow: cover the past column and test yourself.\n";
  txt+="2. Write 6 sentences about your last holiday: 3 affirmative (+), 2 negative (−), 1 question (?).\n   Use: went, saw, had, didn't, did.\n";
  txt+="3. Listen to the story again (Station 02) and read it aloud once, copying the rhythm.\n\n";
  txt+="REMEMBER\n+ He saw her on the train.\n− He didn't see her. (didn't + base form)\n? Where did he see her? (did + base form)\n\nNEXT STOP: 12B — bring your verb list!\n";
  download("homework-ticket-12A.txt",txt);
  toast("Homework ticket downloaded ✓","success");
});
/* ============ downloads + restart ============ */
$("#dlVerbs").addEventListener("click",()=>{
  let txt="UNIT 12A — STRANGERS ON A TRAIN\nPast simple verb list\n\nREGULAR VERBS (+ed)\n";
  VERBS.filter(v=>v.t==="reg").forEach(v=>{txt+=v.b+" → "+v.p+(v.rule?"  ("+v.rule+")":"")+"\n";});
  txt+="\nIRREGULAR VERBS (no rules — learn them!)\n";
  VERBS.filter(v=>v.t==="irr").forEach(v=>{txt+=v.b+" → "+v.p+(v.note?"  ("+v.note+")":"")+"\n";});
  txt+="\nREMEMBER\n+ He saw her on the train.\n− He didn't see her. (didn't + base form)\n? Where did he see her? (did + base form)\n";
  download("past-simple-verbs-12A.txt",txt);
  toast("Verb list downloaded ✓","success");
});
let armRestart=false,armTimer=null;
$("#restartBtn").addEventListener("click",()=>{
  if(!armRestart){
    armRestart=true;$("#restartBtn").textContent="⚠ Click again to erase all progress";
    armTimer=setTimeout(()=>{armRestart=false;$("#restartBtn").textContent="↺ Restart the whole lesson";},3500);
    return;
  }
  clearTimeout(armTimer);
  try{localStorage.removeItem(STORE);}catch(e){}
  location.hash="home";location.reload();
});
/* ============ timetable + class clock ============ */
const SCHED=[["warmup","Warm-up",5],["story","Story",10],["grammar","Grammar",10],["verbs","Verb lab",10],
 ["practice","Practice",15],["listening","Listening lab",8],["sounds","Sound studio",7],["speak","Speaking",10],
 ["quiz","Ticket check",10],["cooldown","Last stop",5]];
const TOTAL_S=90*60;
function ttBuild(){
  const body=$("#ttBody");body.innerHTML="";let acc=0;
  SCHED.forEach(s=>{
    const start=acc,end=acc+s[2];acc=end;
    const a=document.createElement("a");a.className="tt-row";a.href="#"+s[0];a.dataset.station=s[0];
    a.dataset.start=start*60;a.dataset.end=end*60;
    a.innerHTML='<span class="tt-time">'+fmtT(start*60)+'–'+fmtT(end*60)+'</span><span class="tt-name">'+s[1]+'</span><span class="tt-min">'+s[2]+' min</span><span class="tt-st"></span>';
    body.appendChild(a);
  });
}
ttBuild();
let clockAcc=0,clockRun=false,clockBase=0,clockInt=null;
function clockElapsed(){return Math.min(TOTAL_S,clockAcc+(clockRun?(Date.now()-clockBase)/1000:0));}
function clockCurrentId(){
  const e=clockElapsed();
  const row=$$(".tt-row").find(r=>e>=+r.dataset.start&&e<+r.dataset.end);
  return row?row.dataset.station:"warmup";
}
function clockRender(){
  const e=clockElapsed();
  $("#clockDisplay").innerHTML=fmtT(e)+' <small>/ 90:00</small>';
  $("#clockBarFill").style.width=(e/TOTAL_S*100)+"%";
  let now=null;const active=clockRun||clockAcc>0;
  $$(".tt-row").forEach(r=>{
    const isNow=active&&e>=+r.dataset.start&&e<+r.dataset.end;
    r.classList.toggle("now",isNow);
    if(isNow)now=r;
  });
  if(e>=TOTAL_S){$("#clockNow").textContent="🎉 Service complete — 90 minutes. Well done!";}
  else if(active){
    $("#clockNow").textContent=now?("Now: "+now.querySelector(".tt-name").textContent+" · until "+fmtT(+now.dataset.end)):"Press start to begin the service.";
  }else $("#clockNow").textContent="Press start to begin the service.";
  const target=clockCurrentId();
  const sj=$("#clockJump");sj.dataset.goto=target;
  sj.textContent="→ Go to: "+(NAMES[target]||"Warm-up");
}
function clockTick(){
  if(clockElapsed()>=TOTAL_S){
    clockAcc=TOTAL_S;clockRun=false;if(clockInt){clearInterval(clockInt);clockInt=null;}
    $("#clockStart").textContent="▶ Start class";clockRender();
    fx("bell");toast("🎉 90 minutes — the service is complete!","success");
    return;
  }
  clockRender();
}
$("#clockStart").addEventListener("click",()=>{
  if(clockRun){
    clockAcc=clockElapsed();clockRun=false;if(clockInt){clearInterval(clockInt);clockInt=null;}
    $("#clockStart").textContent="▶ Resume class";clockRender();fx("tick");return;
  }
  if(clockAcc>=TOTAL_S)clockAcc=0;
  clockRun=true;clockBase=Date.now();clockInt=setInterval(clockTick,500);
  $("#clockStart").textContent="⏸ Pause class";clockTick();fx("tick");
});
$("#clockReset").addEventListener("click",()=>{
  clockRun=false;if(clockInt){clearInterval(clockInt);clockInt=null;}
  clockAcc=0;$("#clockStart").textContent="▶ Start class";clockRender();fx("tick");
});
$("#clockJump").addEventListener("click",()=>{navigate($("#clockJump").dataset.goto||"warmup");});
clockRender();
/* ============ screen router ============ */
const ORDER=["home","warmup","story","grammar","verbs","practice","listening","sounds","speak","quiz","cooldown","results"];
const STATION_IDS=ORDER.slice(1,11);
const RAIL_META=[
 {id:"home",label:"Hall",title:"Departure hall",dot:"train"},
 {id:"warmup",label:"Warm",title:"Station 1 · Warm-up",dot:"1"},
 {id:"story",label:"Story",title:"Station 2 · Story",dot:"2"},
 {id:"grammar",label:"Gram",title:"Station 3 · Grammar",dot:"3"},
 {id:"verbs",label:"Verbs",title:"Station 4 · Verb lab",dot:"4"},
 {id:"practice",label:"Prac",title:"Station 5 · Practice",dot:"5"},
 {id:"listening",label:"Listen",title:"Station 6 · Listening",dot:"6"},
 {id:"sounds",label:"Sound",title:"Station 7 · Sounds",dot:"7"},
 {id:"speak",label:"Speak",title:"Station 8 · Speaking",dot:"8"},
 {id:"quiz",label:"Check",title:"Station 9 · Ticket check",dot:"9"},
 {id:"cooldown",label:"Last",title:"Station 10 · Last stop",dot:"10"},
 {id:"results",label:"Arrive",title:"Arrivals · Journey log",dot:"★"}
];
const TINY_TRAIN='<svg viewBox="0 0 34 22" aria-hidden="true"><rect x="1" y="4" width="26" height="12" rx="4" fill="#0E7CC2"/><rect x="4" y="7" width="6" height="5" rx="1" fill="#F2A614"/><rect x="12" y="7" width="6" height="5" rx="1" fill="#F2A614"/><path d="M27 8h4l2 4v4h-6z" fill="#00A8C6"/><circle cx="8" cy="18" r="3" fill="#12233B"/><circle cx="20" cy="18" r="3" fill="#12233B"/><circle cx="29" cy="18" r="3" fill="#12233B"/></svg>';
function railBuild(){
  const rail=$("#rail");rail.innerHTML="";
  RAIL_META.forEach(m=>{
    const b=document.createElement("button");b.type="button";b.className="stop";b.dataset.goto=m.id;
    b.title=m.title;b.setAttribute("aria-label",m.title);
    b.innerHTML='<span class="sd">'+(m.dot==="train"?TINY_TRAIN:'<span class="sn">'+m.dot+'</span>')+'</span><span class="sl">'+m.label+'</span>';
    b.addEventListener("click",()=>navigate(m.id));
    rail.appendChild(b);
  });
}
function positionTrain(){
  const stop=$("#rail .stop[data-goto='"+cur+"']");
  if(!stop)return;
  const nav=$("#navbar").getBoundingClientRect(),r=stop.getBoundingClientRect();
  let x=r.left-nav.left+r.width/2;
  x=Math.max(24,Math.min(nav.width-24,x));
  $("#navTrain").style.left=x+"px";
}
function pagerUpdate(){
  const idx=ORDER.indexOf(cur);
  const back=$("#pagerBack"),next=$("#pagerNext");
  back.disabled=idx<=0;
  let kicker,name,time,nextLabel;
  if(cur==="home"){kicker="Departure hall";name="Strangers on a Train";time="90 MIN · 10 SCREENS";nextLabel="All aboard →";}
  else if(cur==="results"){kicker="Arrivals · End of service";name="Your journey log";time="WELL DONE";nextLabel="🏠 Departure hall";}
  else{
    const n=STATION_IDS.indexOf(cur)+1,s=SCHED[n-1];
    let acc=0;for(let i=0;i<n-1;i++)acc+=SCHED[i][2];
    kicker="Station "+String(n).padStart(2,"0")+" · "+NAMES[cur];
    name=document.querySelector(".screen#"+cur+" .st-title").textContent;
    time="⏱ "+s[2]+" MIN · "+fmtT(acc*60)+"–"+fmtT((acc+s[2])*60);
    nextLabel=cur==="cooldown"?"🏁 Arrivals →":"Next station →";
  }
  $("#pagerKicker").textContent=kicker;
  $("#pagerName").textContent=name;
  $("#pagerTime").textContent=time;
  next.textContent=nextLabel;
  next.classList.toggle("ready",!!state.done[cur]&&cur!=="results"&&cur!=="home");
}
function render(id,first){
  if(!ORDER.includes(id))id="home";
  if(id===cur&&!first)return;
  const oldIdx=cur?ORDER.indexOf(cur):0,newIdx=ORDER.indexOf(id);
  const fwd=newIdx>=oldIdx;
  if(cur==="speak")leaveEight();
  if(!first){stopStory();stopSpeech();fx("tick");}
  if(cur){
    const old=document.getElementById(cur);
    old.classList.remove("active","enter-fwd","enter-back");
    old.querySelectorAll(".reveal").forEach(el=>el.classList.remove("in"));
  }
  cur=id;
  const scr=document.getElementById(id);
  scr.classList.add("active",fwd?"enter-fwd":"enter-back");
  window.scrollTo(0,0);
  $$("#rail .stop").forEach(s=>{
    const on=s.dataset.goto===id;
    s.classList.toggle("active",on);
    if(on){s.setAttribute("aria-current","true");
      const rail=$("#rail");rail.scrollTo({left:s.offsetLeft-rail.clientWidth/2+s.offsetWidth/2,behavior:reduced?"auto":"smooth"});
    }else s.removeAttribute("aria-current");
  });
  pagerUpdate();stampUI();positionTrain();
  document.title=(id==="home"?"12A · Strangers on a Train":id==="results"?"12A · Arrivals":"12A · "+NAMES[id])+" — Interactive Lesson";
  requestAnimationFrame(()=>{requestAnimationFrame(()=>{
    scr.querySelectorAll(".reveal").forEach(el=>el.classList.add("in"));
  });});
}
function parseHash(){const h=location.hash.replace("#","");return ORDER.includes(h)?h:"home";}
function navigate(id){
  if(!ORDER.includes(id))id="home";
  if(location.hash==="#"+id){render(id);}else{location.hash=id;}
}
window.addEventListener("hashchange",()=>render(parseHash()));
$("#pagerBack").addEventListener("click",()=>{const i=ORDER.indexOf(cur);if(i>0)navigate(ORDER[i-1]);});
$("#pagerNext").addEventListener("click",()=>{const i=ORDER.indexOf(cur);navigate(i<ORDER.length-1?ORDER[i+1]:"home");});
$("#brandHome").addEventListener("click",()=>navigate("home"));
$("#resResume").addEventListener("click",()=>navigate($("#resResume").dataset.goto||"warmup"));
document.addEventListener("click",e=>{
  const a=e.target.closest('a[href^="#"]');
  if(a){const id=a.getAttribute("href").slice(1);if(ORDER.includes(id)){e.preventDefault();navigate(id);return;}}
  const sc=e.target.closest("[data-scroll]");
  if(sc){const t=document.getElementById(sc.dataset.scroll);if(t)t.scrollIntoView({behavior:reduced?"auto":"smooth"});}
});
document.addEventListener("keydown",e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  const t=e.target;
  if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable))return;
  const i=ORDER.indexOf(cur);
  if(e.key==="ArrowRight"&&i<ORDER.length-1){e.preventDefault();navigate(ORDER[i+1]);}
  else if(e.key==="ArrowLeft"&&i>0){e.preventDefault();navigate(ORDER[i-1]);}
});
window.addEventListener("resize",positionTrain);
$("#rail").addEventListener("scroll",positionTrain,{passive:true});
window.addEventListener("load",positionTrain);
/* ============ init ============ */

const route=document.createElement('div');route.innerHTML="<div class=\"route-note\"><h3>Your route</h3><p><strong>Core lesson:</strong> Warm-up → story → grammar → 10 key verbs → practice A–B → three conversation questions → exit ticket. Use the final quiz if time allows.</p><p><strong>Extra / second lesson:</strong> memory pairs, practice C–E, dictation, sound studio and your written weekend story. The clock is a guide, not a deadline.</p><p><strong>Today’s key verbs:</strong> go/went · see/saw · take/took · sit/sat · have/had · give/gave · get/got · ask/asked · talk/talked · call/called.</p></div>";document.querySelector('#home .wrap')?.append(route.firstChild);
const effects=document.createElement('button');effects.type='button';effects.className='btn btn-sm';effects.textContent=state.effects===false?'Effects off':'Effects on';effects.addEventListener('click',()=>{state.effects=state.effects===false;effects.textContent=state.effects?'Effects on':'Effects off';save();});document.querySelector('#soundToggle').after(effects);
document.querySelectorAll('#spForm textarea,#spName,.gap-in,.dic-in,[data-draft]').forEach((el,i)=>{const key=el.id||el.dataset.draft||'response-'+i;el.dataset.draftKey=key;if(state.drafts&&Object.hasOwn(state.drafts,key))el.value=state.drafts[key];el.addEventListener('input',()=>{state.drafts=state.drafts||{};state.drafts[key]=el.value;save();});});
liveEight();$("#eightSteps button").setAttribute("aria-pressed","true");$("#eightModes button").setAttribute("aria-pressed","true");
document.querySelectorAll('.say[data-say="read"]').forEach(el=>el.dataset.say='Yesterday I read a book.');

const glossary=document.createElement('p');glossary.className='note blue';glossary.textContent='Story phrases: stranger = a person you don’t know; journey = a trip; get married = become husband and wife; a year later = one year after that.';document.querySelector(".story-tools").before(glossary);
const phon=document.createElement('p');phon.className='note green';phon.textContent='Regular endings: talked /t/ · called /d/ · visited /ɪd/. Listen and repeat in phrases. The verb be uses was / were: Was she tired? Action verbs use did: Did she travel?';document.getElementById('sounds').querySelector('.wrap').append(phon);
for(const id of ['verbs','listening','sounds']){const p=document.createElement('p');p.className='optional-note';p.textContent='Extra practice / second lesson. Choose a small set first; completion is practice progress, not proof of mastery.';document.getElementById(id).querySelector('.st-head').after(p);}

document.querySelectorAll('#candoList li').forEach(li=>{li.title='Reflect on this with your teacher. A stamp records activity completion.';});
const progressNote=document.createElement('p');progressNote.className='note blue';progressNote.textContent='Stamps record completed practice, including reviewed answers. Use the written and spoken exit ticket to judge what you can do independently.';document.getElementById('candoList').before(progressNote);

railBuild();
paintSayIcons();
setSound(state.sound,true);
render(parseHash(),true);
stampUI();
renderMachine();
})();
