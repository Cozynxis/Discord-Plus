import { db, element, statusColor } from "./supabase.js";

import {loadVotes,voteButton} from "./votes.js";

const board = document.querySelector("#board");
const notice = document.querySelector("#notice");

async function load() {
  notice.textContent = "Loading roadmap...";
  const [statuses, ideas] = await Promise.all([
    db.from("statuses").select("*").order("position"),
    db.from("ideas").select("id,title,description,status_id,created_at").order("created_at", { ascending: false }).limit(500)
  ]);
  if (statuses.error || ideas.error) {
    notice.textContent = "Unable to load roadmap. Try refreshing.";
    return;
  }
  try { await loadVotes(ideas.data); } catch {}
  board.replaceChildren();
  for (const status of statuses.data) {
    const lane = element("section", undefined, "lane");
    lane.style.borderTopColor = statusColor(status.color);
    const entries = ideas.data.filter(idea => idea.status_id === status.id).sort((a,b)=>(b.votes||0)-(a.votes||0));
    const header = element("div", undefined, "lane-header");
    const dot = element("span", undefined, "lane-dot");
    dot.style.backgroundColor = statusColor(status.color);
    header.append(dot, element("h2", status.name), element("span", String(entries.length), "lane-count"));
    lane.append(header);
    for (const idea of entries) {
      const card = element("article", undefined, "entry");
      card.append(element("h3", idea.title), element("p", idea.description.slice(0, 180)));
      const link = element("a", "View Idea Board");
      link.href = "/Discord-Plus/ideas/";
      const footer=element("div",undefined,"roadmap-vote-row");footer.append(voteButton(idea),link);card.append(footer);
      lane.append(card);
    }
    if (!entries.length) lane.append(element("div", "No ideas in this status yet.", "lane-empty"));
    board.append(lane);
  }
  notice.textContent = "";
}

document.querySelector("#refresh").addEventListener("click", load);
load();
