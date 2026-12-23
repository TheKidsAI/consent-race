"use strict";
const race = window.ConsentRace;
const $ = s => document.querySelector(s);
const select = $("#moment");
const result = $("#result");
const copy = $("#copy");
let share = "";
function reset() {
  for (const row of document.querySelectorAll(".code div"))
    row.classList.toggle("active", row.dataset.at === select.value);
  $("#hint").textContent = select.value ? "Highlighted line = when voice turns off." : "Voice stays on. A working sender should deliver once.";
  result.textContent = "Pick an answer to run all three strategies.";
  for (const id of ["#yes", "#no"]) $(id).setAttribute("aria-pressed","false");
  $("#trace").hidden = copy.hidden = $("#discussion").hidden = true;
  $("#trace").open = false;
  copy.textContent = "Copy my result";
}
async function play(guess) {
  const at = select.value || null;
  const rows = [];
  for (const key of Object.keys(race.strategies)) {
    rows.push(await race.run(port => race.example(port,key),at));
  }
  const answer = Boolean(rows[1].sent);
  $("#yes").setAttribute("aria-pressed", String(guess));
  $("#no").setAttribute("aria-pressed", String(!guess));
  const reason = !at ? "Permission stayed on. All three sent once." :
    answer ? "The check passed before the write. Permission changed during it." :
    "The retry saw the opt-out before it checked permission.";
  const p=document.createElement("p");
  p.textContent = (guess === answer ? "You called it. " : "Surprise. ") + reason + " Reading continued in every case.";
  result.replaceChildren(p);
  rows.forEach((row,i)=>{
    const line=document.createElement("div"), label=document.createElement("span");
    line.className="row";
    line.textContent=Object.values(race.strategies)[i];
    label.className=row.pass?"ok":"sent";
    label.textContent=row.stale?"Sent after opt-out":row.sent?"Sent":"Stopped";
    line.append(label);
    result.append(line);
  });
  $("#trace ol").replaceChildren(...rows[1].trace.map(text=>{
    const li=document.createElement("li");li.textContent=text;return li;
  }));
  $("#trace").hidden=copy.hidden=$("#discussion").hidden=false;
  copy.textContent="Copy my result";
  share="KidRail · fictional consent race\n"+select.selectedOptions[0].text+"\n"+
    [...result.querySelectorAll(".row")].map(r=>r.firstChild.data+" — "+r.lastChild.textContent).join("\n")+
    "\nWhere would you put the last check?";
}
copy.onclick=async()=>{
  try {await navigator.clipboard.writeText(share);copy.textContent="Copied";}
  catch {window.prompt("Copy the result",share);}
};
select.onchange=reset;
$("#yes").onclick=()=>play(true);
$("#no").onclick=()=>play(false);
reset();
