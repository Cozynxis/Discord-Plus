import {db,element as el} from "./supabase.js";
const $ = s => document.querySelector(s);
let rows = [];
const reasons = ["A bug or technical issue","Performance issues","Missing features","I no longer need it","Other","Not specified"];
function render(){
  const stats=$("#uninstall-stats"), breakdown=$("#uninstall-breakdown"), results=$("#uninstall-results");
  stats.replaceChildren();breakdown.replaceChildren(el("h3","Reasons"));results.replaceChildren();
  const recent=rows.filter(r=>Date.parse(r.created_at)>=Date.now()-7*86400000).length;
  for(const [label,value] of [["Total responses",rows.length],["Last 7 days",recent],["Written feedback",rows.filter(r=>r.feedback).length]]){
    const card=el("div",undefined,"panel");card.append(el("small",label),el("h2",String(value)));stats.append(card);
  }
  for(const reason of reasons){
    const count=rows.filter(r=>r.reason===reason).length, percent=rows.length?Math.round(count/rows.length*100):0;
    const line=el("div",undefined,"uninstall-stat-line");
    const meter=el("progress");meter.max=100;meter.value=percent;meter.style.width="100%";meter.setAttribute("aria-label",reason);
    line.append(el("p",reason+" · "+count+" ("+percent+"%)"),meter);breakdown.append(line);
  }
  const query=$("#uninstall-search").value.toLowerCase();
  for(const r of rows.filter(r=>(r.reason+" "+r.feedback).toLowerCase().includes(query))){
    const card=el("article",undefined,"panel"),head=el("div",undefined,"admin-heading");
    const remove=el("button","Delete","button");remove.type="button";
    remove.onclick=async()=>{if(!confirm("Delete this feedback permanently?"))return;const {error}=await db.from("uninstall_feedback").delete().eq("id",r.id);if(error){alert(error.message);return;}await load();};
    head.append(el("strong",r.reason),remove);card.append(head,el("small",new Date(r.created_at).toLocaleString()),el("p",r.feedback||"No written feedback."));results.append(card);
  }
  if(!results.children.length)results.append(el("p","No matching responses."));
}
async function load(){
  const {data:{user}}=await db.auth.getUser();if(!user)return;
  const admin=await db.from("admins").select("user_id").eq("user_id",user.id).maybeSingle();if(!admin.data)return;
  const all=[];
  for(let offset=0;;offset+=500){
    const {data,error}=await db.from("uninstall_feedback").select("id,reason,feedback,created_at").order("created_at",{ascending:false}).order("id").range(offset,offset+499);
    if(error){$("#uninstall-results").textContent=error.message;return;}
    all.push(...data);if(data.length<500)break;
  }
  rows=all;render();
}
$('[data-tab="uninstall"]').addEventListener("click",load);
$("#uninstall-refresh").onclick=load;
$("#uninstall-search").oninput=render;
