import { db, element, statusColor } from "./supabase.js";

const board = document.querySelector("#board");
const notice = document.querySelector("#notice");

async function load() {
  notice.textContent = "Loading roadmap...";
  const [statuses, ideas] = await Promise.all([
    db.from("statuses").select("*").order("position"),
    db.from("ideas").select("*").order("created_at", { ascending: false }).limit(500)
  ]);
  if (statuses.error || ideas.error) {
    notice.textContent = "Unable to load roadmap. Try refreshing.";
    return;
  }
  board.replaceChildren();
  for (const status of statuses.data) {
    const lane = element("section", undefined, "lane");
    lane.style.borderTopColor = statusColor(status.color);
    const entries = ideas.data.filter(idea => idea.status_id === status.id);
    lane.append(element("h2", status.name + " · " + entries.length));
    for (const idea of entries) {
      const card = element("article", undefined, "entry");
      card.append(element("h3", idea.title), element("p", idea.description.slice(0, 180)));
      const link = element("a", "View Idea Board");
      link.href = "ideas.html";
      card.append(link);
      lane.append(card);
    }
    if (!entries.length) lane.append(element("p", "No ideas yet."));
    board.append(lane);
  }
  notice.textContent = "";
}

document.querySelector("#refresh").addEventListener("click", load);
load();
