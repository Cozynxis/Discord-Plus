import { db, element, statusColor } from "./supabase.js";

import {loadVotes} from "./votes.js";
const $ = selector => document.querySelector(selector);
const defaultStatus = "f5d8d1ed-22b8-41b4-af7c-7350f66f9826";
const dialog = $("#admin-dialog");
let statuses = [], ideas = [];
function report(error) { $("#notice").textContent = error ? error.message : "Changes saved."; }
function button(label, action, danger = false) {
  const b = element("button",label,"button" + (danger ? " danger" : ""));
  b.type = "button";
  b.addEventListener("click", async () => {
    b.disabled = true;
    try { await action(); } catch(error) { report(error); } finally { b.disabled = false; }
  });
  return b;
}
function modal(title) {
  const body = $("#dialog-content");
  body.replaceChildren();
  const head = element("div",undefined,"admin-heading");
  head.append(element("h2",title),button("Close",()=>dialog.close()));
  body.append(head);
  if (!dialog.open) dialog.showModal();
  return body;
}
function field(form,label,value,type="text",max=0) {
  const wrap = element("label",label);
  const input = element(type==="textarea"?"textarea":"input");
  if(type!=="textarea") input.type=type;
  input.value=value;
  input.required=true;
  if(max) input.maxLength=max;
  wrap.append(input); form.append(wrap); return input;
}
function editor(title,build,save) {
  const body=modal(title), form=element("form"), error=element("p", "", "danger");
  const values=build(form);
  const submit=element("button","Save changes","button primary");
  submit.type="submit"; form.append(error,submit); body.append(form);
  form.addEventListener("submit",async e=>{
    e.preventDefault(); submit.disabled=true;
    try { const result=await save(values); if(result.error) throw result.error; dialog.close(); report(); await refresh(); }
    catch(e){error.textContent=e.message;} finally{submit.disabled=false;}
  });
}
function remove(title,description,action,after=refresh) {
  const body=modal(title); body.append(element("p",description));
  body.append(button("Cancel",()=>dialog.close()),button("Delete permanently",async()=>{
    const result=await action(); if(result.error){body.append(element("p",result.error.message,"danger"));return;}
    dialog.close(); report(); await after();
  },true));
}
async function authorized(){
  const {data:{user},error}=await db.auth.getUser();
  if(error||!user)return false;
  const r=await db.from("admins").select("user_id").eq("user_id",user.id).maybeSingle();
  return !r.error&&Boolean(r.data);
}
function statusEditor(status){
  editor(status?"Edit status":"Create status",form=>({
    name:field(form,"Label",status?.name||"","text",40),
    color:field(form,"Color",statusColor(status?.color||"#5865f2"),"color"),
    position:field(form,"Position",status?.position??statuses.length,"number")
  }),v=>{
    const data={name:v.name.value.trim(),color:v.color.value,position:Number(v.position.value)};
    return status?db.from("statuses").update(data).eq("id",status.id).select("id").single():db.from("statuses").insert(data);
  });
}
function ideaEditor(idea){
  editor("Edit idea",form=>{
    const title=field(form,"Title",idea.title,"text",120), description=field(form,"Description",idea.description,"textarea",5000);
    const label=element("label","Status"), select=element("select");
    statuses.forEach(s=>select.add(new Option(s.name,s.id)));select.value=idea.status_id;label.append(select);form.append(label);
    const lock=element("label","Comments locked"), checkbox=element("input");checkbox.type="checkbox";checkbox.checked=idea.locked;lock.append(checkbox);form.append(lock);
    return {title,description,select,checkbox};
  },v=>db.from("ideas").update({title:v.title.value.trim(),description:v.description.value.trim(),status_id:v.select.value,locked:v.checkbox.checked}).eq("id",idea.id).select("id").single());
}
async function comments(idea){
  const body=modal("Comments · "+idea.title);
  const r=await db.from("comments").select("id,message,display_name,created_at").eq("idea_id",idea.id).order("created_at");
  if(r.error){body.append(element("p",r.error.message));return;}
  if(!r.data.length)body.append(element("p","No comments."));
  for(const c of r.data){
    const row=element("div",undefined,"entry");
    row.append(element("strong",c.display_name||"Anonymous"),element("p",c.message),button("Edit",()=>editor("Edit comment",form=>({message:field(form,"Message",c.message,"textarea",2000)}),v=>db.from("comments").update({message:v.message.value.trim()}).eq("id",c.id).select("id").single())),button("Delete",()=>remove("Delete comment","This cannot be undone.",()=>db.from("comments").delete().eq("id",c.id).select("id").single(),()=>comments(idea)),true));body.append(row);
  }
}
async function images(idea){
  const body=modal("Image attachments");
  const r=await db.from("ideas").select("image_attachments").eq("id",idea.id).single();
  if(r.error){body.append(element("p",r.error.message));return;}
  const values=r.data.image_attachments||[];
  if(!values.length)body.append(element("p","No attachments."));
  values.forEach((src,index)=>{
    const row=element("div",undefined,"entry");
    if(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(src)){const img=element("img");img.src=src;img.alt="Idea attachment";row.append(img);}
    row.append(button("Remove image",()=>remove("Remove attachment","This image will be permanently removed.",()=>db.from("ideas").update({image_attachments:values.filter((_,i)=>i!==index)}).eq("id",idea.id).select("id").single(),()=>images(idea)),true));body.append(row);
  });
}
function renderIdeas(){
  const target=$("#entries");target.replaceChildren();
  const query=$("#admin-search").value.toLowerCase();
  for(const idea of ideas.filter(i=>(i.title+" "+i.description).toLowerCase().includes(query))){
    const card=element("article",undefined,"panel admin-record");
    const status=statuses.find(s=>s.id===idea.status_id);
    const tag=element("span",status?.name||"Unknown","admin-tag");tag.style.color=statusColor(status?.color);
    card.append(tag,element("h3",idea.title),element("p",idea.description),element("small",`↑ ${idea.votes??"—"} votes · ${idea.comments??"—"} comments`));
    const actions=element("div",undefined,"toolbar");
    actions.append(button("Edit idea",()=>ideaEditor(idea)),button("Comments",()=>comments(idea)),button("Images",()=>images(idea)),button("Delete",()=>remove("Delete idea","The idea and all its comments will be deleted.",()=>db.from("ideas").delete().eq("id",idea.id).select("id").single()),true));
    card.append(actions);target.append(card);
  }
  if(!target.children.length)target.append(element("p","No ideas found."));
}
async function refresh(){
  if(!await authorized()){ $("#dashboard").hidden=true;$("#login").hidden=false;return; }
  $("#login").hidden=true;$("#dashboard").hidden=false;
  const [s,i]=await Promise.all([db.from("statuses").select("*").order("position"),db.from("ideas").select("id,title,description,status_id,locked,created_at").order("created_at",{ascending:false}).limit(500)]);
  if(s.error||i.error)return report(s.error||i.error);
  statuses=s.data;ideas=i.data;try{await loadVotes(ideas);}catch{}renderIdeas();
  $("#stats").replaceChildren();
  for(const [label,value] of [["Loaded ideas",ideas.length],["Roadmap statuses",statuses.length],["Locked discussions",ideas.filter(i=>i.locked).length]]){
    const card=element("div",undefined,"panel");card.append(element("small",label),element("h2",String(value)));$("#stats").append(card);
  }
  $("#statuses").replaceChildren();
  for(const status of statuses){
    const card=element("article",undefined,"panel admin-record"),tag=element("span",status.name,"admin-tag");tag.style.color=statusColor(status.color);
    card.append(tag,element("p","Position "+status.position+(status.id===defaultStatus?" · Default for new ideas":"")));
    const actions=element("div",undefined,"toolbar");actions.append(button("Edit status",()=>statusEditor(status)));
    if(status.id!==defaultStatus)actions.append(button("Delete",()=>remove("Delete status","Only unused statuses can be deleted.",()=>db.from("statuses").delete().eq("id",status.id).select("id").single()),true));
    card.append(actions);$("#statuses").append(card);
  }
}
function tab(name){
  for(const b of document.querySelectorAll("[data-tab]")){b.setAttribute("aria-pressed",String(b.dataset.tab===name));$("#"+b.dataset.tab+"-panel").hidden=b.dataset.tab!==name;}
}
for(const b of document.querySelectorAll("[data-tab]"))b.addEventListener("click",()=>tab(b.dataset.tab));
$("#admin-search").addEventListener("input",renderIdeas);
$("#add-status").addEventListener("click",()=>statusEditor());
$("#logout").addEventListener("click",async()=>{await db.auth.signOut();location.reload();});
$("#login").addEventListener("submit",async e=>{
  e.preventDefault();const form=e.currentTarget,data=new FormData(form),submit=form.querySelector("button");submit.disabled=true;
  try{const r=await db.auth.signInWithPassword({email:data.get("email"),password:data.get("password")});if(r.error)return report(r.error);if(!await authorized()){await db.auth.signOut();return report(new Error("Administrator access required."));}form.reset();$("#notice").textContent="";await refresh();}finally{submit.disabled=false;}
});
tab("overview");refresh();
