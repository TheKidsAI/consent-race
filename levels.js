(() => {
"use strict";
const race = window.ConsentRace;
const $ = s => document.querySelector(s);
let completed=0, active=1, firstTryOne=false, firstTryTwo=null, timingRuns=0, timingTrapSeen=false, busy=false;
const trailOne=$("#trail-one"), trailTwo=$("#trail-two");
function progress(count,level){
  completed=count;active=level;
  $("#game-count").textContent=count+" of 2 complete";
  $(".progress-track").setAttribute("aria-valuenow",String(count));
  $("#progress-fill").className=count===2?"full":count===1?"half":"";
  [trailOne,trailTwo].forEach((trail,i)=>{
    const n=i+1;
    trail.classList.toggle("complete",n<=count);
    trail.classList.toggle("current",n===level && n>count);
    trail.classList.toggle("locked",n>count+1);
    trail.querySelector(".step-number").textContent=n<=count?"✓":String(n);
    if(n===level && level!==3)trail.setAttribute("aria-current","step");
    else trail.removeAttribute("aria-current");
  });
}
function showLevel(level){
  $("#level-one").hidden=level!==1;$("#level-two").hidden=level!==2;$("#game-finish").hidden=level!==3;
  progress(completed,level);
  const stage=$(level===1?"#level-one":level===2?"#level-two":"#game-finish");
  stage.classList.remove("stage-enter");
  requestAnimationFrame(()=>stage.classList.add("stage-enter"));
  const heading=level===2?"#timing-headline":level===3?"#finish-title":"#headline";
  window.scrollTo({top:0,behavior:"instant"});
  $(heading).focus({preventScroll:true});
}
document.addEventListener("level-one-complete",e=>{
  firstTryOne=Boolean(e.detail.firstTry);progress(1,1);
  $("#bottom-two-text").textContent="Timing trap unlocked";
  $("#bottom-two-number").classList.remove("locked-step");
  $(".level-next").classList.add("unlock-motion");
  $(".scene-one").classList.add("mission-done");
});
$("#next-level").addEventListener("click",()=>{
  if(completed<1)return;
  showLevel(2);
});
const select=$("#level-moment");
const yes=$("#level-yes"),no=$("#level-no");
function resetTiming(){
  $("#timing-result").hidden=true;$("#timing-note").hidden=false;$("#finish-game").hidden=true;
  $(".scene-two").classList.remove("run-motion");
  for(const b of [yes,no]){b.disabled=false;b.removeAttribute("aria-pressed");b.classList.remove("right","wrong");}
  for(const row of document.querySelectorAll(".level-code [data-at]"))row.classList.toggle("active",row.dataset.at===select.value);
  $("#level-hint").textContent=select.value?"Highlighted line: permission turns off while the worker waits.":"Voice stays on. A working sender should deliver exactly once.";
}
async function runTiming(guess){
  if(busy)return;busy=true;
  try{
    const at=select.value||null;
    yes.disabled=no.disabled=true;select.disabled=true;
    const rows=await Promise.all(Object.keys(race.strategies).map(key=>race.run(port=>race.example(port,key),at)));
    const answer=Boolean(rows[1].sent), right=guess===answer;
    timingRuns++;
    if(at==="handoff") timingTrapSeen=true;
    if(at==="handoff"&&firstTryTwo===null) firstTryTwo=right;
    yes.setAttribute("aria-pressed",String(guess));
    no.setAttribute("aria-pressed",String(!guess));
    (answer?yes:no).classList.add("right");
    if(!right)(guess?yes:no).classList.add("wrong");
    $("#timing-verdict").textContent=right?"YOU CALLED IT":"HERE'S WHAT ACTUALLY HAPPENED";
    $("#timing-verdict").className="reveal-label "+(right?"success":"try");
    const title=!at?"Voice is allowed. The request arrives.":answer?"Yes. The backup receives the request.":"No. The backup stops.";
    $("#timing-explain").textContent=title;
    $("#timing-detail").textContent=!at?"All three workers send exactly once.":answer?"The retry worker checked permission before the final write. The parent changed permission during that wait. The dispatch-time check catches the change.":"Permission changed before the retry check. Both the retry-time and dispatch-time checks see that the parent opted out.";
    $("#timing-rows").replaceChildren(...rows.map((row,i)=>{
      const line=document.createElement("div"),label=document.createElement("span"),state=document.createElement("span");
      line.className="strategy-result";label.textContent=Object.values(race.strategies)[i];
      state.className="result-badge "+(row.pass?"pass":"fail");
      state.textContent=row.stale?"✕ SENT AFTER OPT-OUT":row.sent?"✓ SENT":"✓ STOPPED";
      line.append(label,state);return line;
    }));
    $("#level-trace").replaceChildren(...rows[1].trace.map(text=>{const li=document.createElement("li");li.textContent=text;return li;}));
    $("#timing-note").hidden=true;$("#timing-result").hidden=false;
    $(".scene-two").classList.add("run-motion");
    $("#finish-game").hidden=!timingTrapSeen;
    $("#timing-retry").textContent=timingTrapSeen?"Try a different timing first":"Try the final database write →";
    $("#timing-retry").classList.toggle("primary",!timingTrapSeen);
    $("#timing-retry").classList.toggle("text-button",timingTrapSeen);
    $("#timing-result").focus({preventScroll:true});
    if(matchMedia("(max-width:760px)").matches)$("#timing-result").scrollIntoView({block:"nearest",behavior:"instant"});
  }finally{busy=false;select.disabled=false;}
}
select.addEventListener("change",resetTiming);
yes.addEventListener("click",()=>runTiming(true));
no.addEventListener("click",()=>runTiming(false));
$("#timing-retry").addEventListener("click",()=>{if(!timingTrapSeen)select.value="handoff";resetTiming();select.focus();});
$("#finish-game").addEventListener("click",()=>{
  if(!timingRuns||!timingTrapSeen||busy)return;
  completed=2;showLevel(3);
});
$("#game-share").addEventListener("click",async()=>{
  const status=firstTryOne&&firstTryTwo?"I got both levels on my first try. Can you?":"I completed both levels. Can you beat the two traps?";
  const message="Three tests passed. Would you ship? "+status+" Play KidRail's Consent Race: https://thekidsai.github.io/consent-race/";
  try{await navigator.clipboard.writeText(message);$("#game-share").textContent="Copied!";$("#share-note").textContent="Ready to challenge a teammate.";}
  catch{window.prompt("Copy this invitation",message);}
});
$("#restart-game").addEventListener("click",()=>{window.location.reload();});
window.addEventListener("pageshow",()=>{if(active===1)progress(completed,1);});
resetTiming();progress(0,1);
})();
