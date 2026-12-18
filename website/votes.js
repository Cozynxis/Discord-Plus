import {db} from "./supabase.js";
let token;
try { token=localStorage.getItem("discord-plus-voter"); if(!/^[0-9a-f-]{36}$/i.test(token||"")){token=crypto.randomUUID();localStorage.setItem("discord-plus-voter",token);} } catch { token=null; }
export async function loadVotes(ideas){
  const ids=ideas.map(i=>i.id);
  if(!ids.length)return;
  const [counts,mine]=await Promise.all([db.rpc("idea_vote_counts",{ids}),token?db.rpc("my_idea_votes",{token,ids}):Promise.resolve({data:[]})]);
  if(counts.error)throw counts.error;
  const map=new Map(counts.data.map(x=>[x.idea_id,x]));
  for(const idea of ideas){idea.votes=Number(map.get(idea.id)?.votes||0);idea.comments=Number(map.get(idea.id)?.comments||0);idea.voted=(mine.data||[]).includes(idea.id);}
}
export function voteButton(idea){
  const b=document.createElement("button");b.type="button";b.className="vote-button";
  const arrow=document.createElement("span");arrow.textContent="⌃";arrow.setAttribute("aria-hidden","true");
  const count=document.createElement("strong");b.append(arrow,count);
  const update=()=>{count.textContent=String(idea.votes??"—");b.setAttribute("aria-pressed",String(Boolean(idea.voted)));b.setAttribute("aria-label",idea.voted?"Remove upvote":"Upvote idea");};
  update();b.disabled=!token||idea.votes===undefined;
  b.addEventListener("click",async()=>{b.disabled=true;try{const desired=!idea.voted;const r=await db.rpc("set_idea_vote",{target:idea.id,token,desired});if(r.error)throw r.error;idea.voted=desired;idea.votes=Number(r.data);update();b.title="";}catch{b.title="Vote failed. Please try again.";b.setAttribute("aria-label","Vote failed. Try again");}finally{b.disabled=false;}});
  return b;
}
