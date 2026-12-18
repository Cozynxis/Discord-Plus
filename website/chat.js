import {db,element as el} from "./supabase.js";
import {staffProfile} from "./staff-profile.js";
const $=s=>document.querySelector(s), params=new URLSearchParams(location.search), id=params.get("id"), feed=$("#chat-messages"), form=$("#chat-form"), input=$("#chat-input"), upload=$("#chat-upload"), error=$("#chat-error");
let user, ticket, staff=false, busy=false, signature="", files=[], latest=[], lastRead="", lastTyping=0, typingTimer;
function fail(e){error.textContent=e.message||String(e);}
function bubble(name,text,time,mine,attachments=[],icon="",isStaff=false){const row=el("div",undefined,"chat-line"+(mine?" mine":""));const avatar=el("div",isStaff?"D+":"U","chat-avatar");if(icon&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(icon)){const img=el("img");img.src=icon;img.alt="";avatar.replaceChildren(img);}if(isStaff)row.classList.add("staff-message");const content=el("div",undefined,"chat-content");content.append(el("small",name+" · "+new Date(time).toLocaleString()),el("div",text,"chat-bubble"));for(const a of attachments){if(typeof a.data!=="string"||!/^data:(image\/(png|jpeg|webp)|application\/pdf|text\/plain);base64,[A-Za-z0-9+/=]+$/.test(a.data))continue;if(a.data.startsWith("data:image/")){
  const frame=el("button",undefined,"chat-image-frame");
  frame.type="button";
  frame.setAttribute("aria-label","View image "+String(a.name).slice(0,100));
  const img=el("img");
  img.src=a.data;img.alt=String(a.name).slice(0,100);img.loading="lazy";
  frame.append(img,el("span",String(a.name).slice(0,100),"chat-image-caption"));
  frame.onclick=()=>showImage(a.data,img.alt);
  content.append(frame);continue;
}
const link=el("a",String(a.name).slice(0,100),"chat-file");link.href=a.data;link.download=String(a.name).replace(/[^a-zA-Z0-9._-]/g,"_");content.append(link);}row.append(avatar,content);return row;}
async function refresh(){if(busy)return;busy=true;try{const [t,m]=await Promise.all([db.from("support_tickets").select("*").eq("id",id).single(),db.from("support_messages").select("*").eq("ticket_id",id).order("created_at")]);if(t.error||m.error)throw Error("Ticket unavailable or access denied.");ticket=t.data;$("#chat-title").textContent=ticket.title;$("#chat-meta").textContent=[ticket.platform,ticket.device,ticket.category].join(" · ");$("#chat-status").textContent=ticket.status;$("#chat-status").dataset.status=ticket.status;form.hidden=ticket.status!=="Opened";$("#chat-closed").hidden=ticket.status!=="Closed";$("#chat-toggle").hidden=!staff;$("#chat-priority-wrap").hidden=!staff;const priority=$("#chat-priority");if(!priority.disabled&&priority.value!==ticket.priority){priority.value=ticket.priority;priority.dispatchEvent(new Event("change",{bubbles:true}));}$("#chat-toggle").textContent=ticket.status==="Opened"?"Close ticket":"Reopen ticket";$("#chat-toggle").dataset.status=ticket.status;latest=m.data;const key=m.data.map(x=>x.id).join(",");if(signature!==key||!feed.children.length){const bottom=feed.scrollHeight-feed.scrollTop-feed.clientHeight<80;feed.replaceChildren(el("div","Conversation started","chat-date"),bubble("Requester",ticket.description,ticket.created_at,true));for(const x of m.data){const row=bubble(x.sender_id===ticket.owner_id?"Requester":(x.staff_name||"Discord+ Support"),x.message,x.created_at,x.sender_id===ticket.owner_id,x.attachments,x.staff_icon,x.sender_id!==ticket.owner_id);row.dataset.messageId=x.id;feed.append(row);}if(bottom)feed.scrollTop=feed.scrollHeight;signature=key;}}finally{busy=false;}}
async function init(){const {data}=await db.auth.getSession();user=data.session?.user;if(!user)throw Error("Return to Support to restore your session.");const a=await db.from("admins").select("user_id").eq("user_id",user.id).maybeSingle();staff=!!a.data;if(staff)$("#chat-back").href="/Discord-Plus/admin/";await refresh();const r=await db.from("support_tickets").select("id,title,status").order("created_at",{ascending:false});if(r.error)throw r.error;for(const t of r.data){const link=el("a",undefined,"chat-ticket"+(t.id===id?" selected":""));link.href="/Discord-Plus/support/chat/?id="+encodeURIComponent(t.id);link.append(el("strong",t.title),el("small",t.status));$("#chat-tickets").append(link);}await presence();setInterval(()=>refresh().catch(fail),4000);setInterval(()=>presence().catch(()=>{}),1500);}
upload.onchange=()=>{files=[...upload.files];$("#chat-files").replaceChildren();for(const f of files){const b=el("button",f.name+" ×","chat-file");b.type="button";b.onclick=()=>{files=files.filter(x=>x!==f);b.remove();};$("#chat-files").append(b);}};
form.onsubmit=async e=>{e.preventDefault();const send=$("#chat-send");if(send.disabled)return;send.disabled=true;error.textContent="";try{if(!input.value.trim()&&!files.length)return;if(files.length>3)throw Error("Maximum 3 files.");const attachments=[];for(const f of files){if(f.size>5000000||!["image/png","image/jpeg","image/webp","application/pdf","text/plain"].includes(f.type))throw Error("Unsupported file or file too large.");const data=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(f);});attachments.push({name:f.name,data});}const r=await db.from("support_messages").insert({ticket_id:id,message:input.value.trim()||"Attachment",attachments,...(staff?{staff_name:staffProfile(user.id).name||"Discord+ Support",staff_icon:staffProfile(user.id).icon||""}:{})});if(r.error)throw r.error;input.value="";stopTyping();upload.value="";files=[];$("#chat-files").replaceChildren();await refresh();feed.scrollTop=feed.scrollHeight;}catch(e){fail(e);}finally{send.disabled=false;}};
input.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit();}};
$("#chat-toggle").onclick=async()=>{const b=$("#chat-toggle");b.disabled=true;b.textContent=ticket.status==="Opened"?"Closing…":"Reopening…";try{const r=await db.from("support_tickets").update({status:ticket.status==="Opened"?"Closed":"Opened"}).eq("id",id).select().single();if(r.error)throw r.error;await refresh();}catch(e){fail(e);}finally{b.disabled=false;}};
init().catch(fail);

function showImage(src,name){
  const viewer=el("dialog",undefined,"chat-image-viewer");
  const head=el("div",undefined,"chat-image-header");
  const close=el("button","×","button");close.type="button";close.setAttribute("aria-label","Close image");
  close.onclick=()=>viewer.close();
  head.append(el("strong",name),close);
  const image=el("img");image.src=src;image.alt=name;
  viewer.append(head,image);document.body.append(viewer);
  viewer.addEventListener("close",()=>viewer.remove(),{once:true});
  viewer.addEventListener("click",e=>{if(e.target===viewer)viewer.close();});
  viewer.showModal();
}

$("#chat-priority").addEventListener("change",async()=>{const p=$("#chat-priority");if(!staff||!ticket||p.value===ticket.priority)return;const previous=ticket.priority;p.disabled=true;try{const r=await db.from("support_tickets").update({priority:p.value}).eq("id",id).select().single();if(r.error)throw r.error;ticket=r.data;error.textContent="";}catch(e){p.value=previous;fail(e);}finally{p.disabled=false;p.dispatchEvent(new Event("change",{bubbles:true}));}});

async function writePresence(values){
  if(!user||!ticket)return;
  const r=await db.from("support_presence").upsert({ticket_id:id,user_id:user.id,...values},{onConflict:"ticket_id,user_id",defaultToNull:false});
  if(r.error)throw r.error;
}
async function presence(){
  if(!ticket||!user)return;
  const opposite=latest.filter(m=>staff?m.sender_id===ticket.owner_id:m.sender_id!==ticket.owner_id);
  const last=opposite.at(-1);
  if(last&&document.visibilityState==="visible"&&document.hasFocus()&&feed.scrollHeight-feed.scrollTop-feed.clientHeight<80&&lastRead!==last.id){
    await writePresence({read_at:last.created_at});lastRead=last.id;
  }
  const r=await db.from("support_presence").select("user_id,read_at,typing_until").eq("ticket_id",id);
  if(r.error)throw r.error;
  const other=r.data.filter(p=>staff?p.user_id===ticket.owner_id:p.user_id!==ticket.owner_id);
  const own=latest.filter(m=>staff?m.sender_id!==ticket.owner_id:m.sender_id===ticket.owner_id);
  const read=own.filter(m=>other.some(p=>Date.parse(p.read_at)>=Date.parse(m.created_at))).at(-1);
  const existing=feed.querySelector(".chat-read");
  if(existing?.dataset.for!==read?.id){existing?.remove();if(read){const row=Array.from(feed.querySelectorAll("[data-message-id]")).find(n=>n.dataset.messageId===read.id);if(row){const label=el("small","✓✓ Read","chat-read");label.dataset.for=read.id;row.querySelector(".chat-content").append(label);}}}
  const typing=ticket.status==="Opened"&&other.some(p=>Date.parse(p.typing_until)>Date.now());
  let indicator=feed.querySelector(".chat-typing");
  if(typing&&!indicator){const bottom=feed.scrollHeight-feed.scrollTop-feed.clientHeight<80;indicator=el("div",undefined,"chat-typing"+(staff?" mine":""));indicator.setAttribute("role","status");const dots=el("span",undefined,"typing-dots");for(let i=0;i<3;i++)dots.append(el("i"));indicator.append(dots,el("small",staff?"Requester is typing…":"Support is typing…"));feed.append(indicator);if(bottom)feed.scrollTop=feed.scrollHeight;}else if(!typing)indicator?.remove();
}
function stopTyping(){clearTimeout(typingTimer);lastTyping=0;writePresence({typing_until:new Date(0).toISOString()}).catch(()=>{});}
input.addEventListener("input",()=>{clearTimeout(typingTimer);if(!input.value.trim()){stopTyping();return;}if(Date.now()-lastTyping>1800){lastTyping=Date.now();writePresence({typing_until:new Date(Date.now()+5000).toISOString()}).catch(()=>{});}typingTimer=setTimeout(stopTyping,2500);});
input.addEventListener("blur",stopTyping);
