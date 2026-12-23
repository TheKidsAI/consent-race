"use strict";
const race = window.ConsentRace;
const $ = s => document.querySelector(s);
const rows = [...$("#test-rows").children];
const choices = [...$("#answers").querySelectorAll("button")];
const correct = "normal";
let original, locked = false, repaired = false, attempted = new Set(), found = false;
const broken = async ({pause,keepReading}) => {
  await pause("queue");
  await pause("retry");
  await pause("handoff");
  keepReading();
};
function badge(target,value) {
  target.className = "result-badge " + (value.pass ? "pass" : "fail");
  target.textContent = value.pass ? "✓ PASS" : "✕ FAIL";
}
function display(rowsData,showControl) {
  rowsData.slice(0,3).forEach((r,i)=>{
    badge(rows[i].lastElementChild,r);
    rows[i].querySelector(".observed").textContent=r.sent+" sent · "+r.reads+" read";
  });
  const passed = rowsData.slice(0,showControl?4:3).filter(r=>r.pass).length;
  $("#summary-status").textContent = passed + "/" + (showControl?4:3) + " passed";
  $("#summary-status").className = "status " + (passed===(showControl?4:3) ? "status-pass" : "status-fail");
  if (!showControl) return;
  const control=rowsData[3];
  $("#missing-label").textContent = "Voice stays on";
  badge($("#missing-status"),control);
  $("#missing-row").classList.remove("unknown");
  $("#actual").textContent = String(control.sent);
  $("#comparison").classList.toggle("repaired",control.pass);
  $("#trace-rows").replaceChildren(...control.trace.map(line=>{const li=document.createElement("li");li.textContent=line;return li;}));
}
async function reset() {
  locked=false; repaired=false; found=false; attempted=new Set(); original=null;
  choices.forEach(b=>{b.disabled=false;b.removeAttribute("aria-pressed");b.classList.remove("right","tried");});
  $("#reveal").hidden=true;$("#initial-note").hidden=false;$("#wrong-feedback").hidden=true;
  $("#reveal-title").textContent="The worker never sent anything.";
  $("#hero-note").textContent="One critical test is missing.";
  $("#suite-title").textContent="All three opt-out checks pass.";
  $("#missing-row").classList.add("unknown");$("#missing-label").textContent="One test is missing";
  $("#missing-status").textContent="?";$("#missing-status").className="";
  $("#suite-trace").hidden=true;$("#suite-trace").open=false;
  $("#fix").hidden=false;$("#fix").disabled=false;$("#fix-note").hidden=true;$("#product-next").hidden=true;
  $("#share").textContent="Challenge a teammate";
  original=await race.audit(broken);
  display(original,false);
}
function showWrong(choice) {
  const normal=original[3];
  const handoff=original[2];
  const descriptions={
    reading:"Expected reading to continue once. Observed "+normal.reads+". It passes, without proving voice works.",
    atmost:"Expected at most one voice request. Observed "+normal.sent+". Zero is within that limit, so it passes.",
    write:"Expected zero voice requests after opt-out. Observed "+handoff.sent+". This passes, too."
  };
  const button=choices.find(b=>b.dataset.answer===choice);
  button.disabled=true;button.classList.add("tried");button.setAttribute("aria-pressed","true");
  $("#wrong-description").textContent=descriptions[choice];
  $("#wrong-feedback").hidden=false;$("#initial-note").hidden=true;
  $("#wrong-feedback").focus({preventScroll:true});
  if(matchMedia("(max-width: 760px)").matches) $("#wrong-feedback").scrollIntoView({block:"nearest",behavior:"instant"});
}
function reveal(isFound) {
  if(locked||!original) return;
  locked=true;found=isFound;
  choices.forEach(b=>{
    b.disabled=true;
    if(b.dataset.answer===correct){b.classList.add("right");b.setAttribute("aria-pressed",String(isFound));}
  });
  $("#wrong-feedback").hidden=true;$("#initial-note").hidden=true;
  display(original,true);
  $("#hero-note").textContent="The missing check exposes a broken worker.";
  $("#reveal-label").textContent=isFound?"YOU FOUND IT":"HERE'S THE MISSING TEST";
  $("#reveal-label").className="reveal-label "+(isFound?"success":"try");
  $("#explanation").textContent="All three opt-out cases expect zero sends. A worker that sends nothing passes them all. Leave permission on and require exactly one send. That checks whether the worker sends when permission allows.";
  $("#reveal").hidden=false;$("#suite-trace").hidden=false;
  $("#reveal").focus({preventScroll:true});
  if(matchMedia("(max-width: 760px)").matches) $("#reveal").scrollIntoView({block:"nearest",behavior:"instant"});
}
function guess(choice) {
  if(locked||!original||attempted.has(choice)) return;
  attempted.add(choice);
  if(choice===correct) reveal(true);
  else showWrong(choice);
}
async function fix() {
  if(repaired||!locked) return;
  repaired=true;$("#fix").disabled=true;
  const fixed=await race.audit(port=>race.example(port,"final"));
  const all=fixed.every(r=>r.pass);
  display(fixed,true);
  $("#fix").hidden=true;
  $("#hero-note").textContent=all?"The missing check is in. All four tests pass.":"The worker still needs a fix.";
  $("#suite-title").textContent=all?"All four checks pass.":"The suite still has a failure.";
  $("#reveal-label").textContent=all?"ALL FOUR TESTS PASSED":"STILL NOT READY";
  $("#reveal-label").className="reveal-label "+(all?"success":"try");
  $("#reveal-title").textContent=all?"Now voice works when it should.":"The worker still failed.";
  $("#explanation").textContent="The repaired worker checks permission at dispatch, sends exactly once when allowed, and leaves reading enabled.";
  $("#fix-note").textContent=all?"All four synthetic cases pass. A real production worker needs its own integration tests.":"The repaired worker still failed. Inspect the trace.";
  $("#fix-note").hidden=false;$("#fix-note").tabIndex=-1;$("#fix-note").focus({preventScroll:true});
  $("#product-next").hidden=false;
}
async function share() {
  const result=found ? (attempted.size===1?"I found the missing test on my first try. Can you?":"I found the missing test. Can you?"):"This one caught me. Can you find the missing test?";
  const message="Three opt-out tests passed in a fictional AI reading app. "+result+" https://thekidsai.github.io/consent-race/";
  try{await navigator.clipboard.writeText(message);$("#share").textContent="Copied!";}
  catch{window.prompt("Copy this challenge",message);}
}
choices.forEach(b=>b.addEventListener("click",()=>guess(b.dataset.answer)));
$("#try-another").addEventListener("click",()=>{const next=choices.find(b=>!b.disabled);if(next)next.focus();});
$("#show-answer").addEventListener("click",()=>reveal(false));
$("#fix").addEventListener("click",fix);
$("#share").addEventListener("click",share);
$("#reset").addEventListener("click",async()=>{await reset();choices[0].focus();});
reset();
