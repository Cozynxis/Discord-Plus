import { db, element, statusColor } from "./supabase.js";

const $ = selector => document.querySelector(selector);
const notice = $("#notice");
let statuses = [];

function report(error) {
  notice.textContent = error ? error.message : "Changes saved.";
}

function button(label, action, danger = false) {
  const node = element("button", label, "button" + (danger ? " danger" : ""));
  node.type = "button";
  node.addEventListener("click", async () => {
    node.disabled = true;
    try {
      await action();
    } catch (error) {
      report(error);
    } finally {
      node.disabled = false;
    }
  });
  return node;
}

async function authorized() {
  const { data: { user }, error } = await db.auth.getUser();
  if (error || !user) return false;
  const result = await db.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
  return !result.error && Boolean(result.data);
}

async function refresh() {
  if (!await authorized()) {
    $("#dashboard").hidden = true;
    $("#login").hidden = false;
    return;
  }
  $("#login").hidden = true;
  $("#dashboard").hidden = false;
  const [s, i] = await Promise.all([
    db.from("statuses").select("*").order("position"),
    db.from("ideas").select("id,title,description,status_id,locked,created_at").order("created_at", { ascending: false }).limit(500)
  ]);
  if (s.error || i.error) {
    report(s.error || i.error);
    return;
  }
  statuses = s.data;
  $("#entries").replaceChildren();
  $("#statuses").replaceChildren();
  for (const idea of i.data) {
    const card = element("article", undefined, "panel");
    card.append(element("h3", idea.title), element("p", idea.description));
    const controls = element("div", undefined, "toolbar");
    const select = element("select");
    for (const status of statuses) select.add(new Option(status.name, status.id));
    select.value = idea.status_id;
    controls.append(select, button("Save status", async () => {
      const result = await db.from("ideas").update({ status_id: select.value }).eq("id", idea.id).select("id").single();
      report(result.error);
      if (!result.error) await refresh();
    }), button(idea.locked ? "Unlock comments" : "Lock comments", async () => {
      const result = await db.from("ideas").update({ locked: !idea.locked }).eq("id", idea.id).select("id").single();
      report(result.error);
      if (!result.error) await refresh();
    }), button("Delete idea", async () => {
      if (!confirm("Delete this idea and all its comments?")) return;
      const result = await db.from("ideas").delete().eq("id", idea.id).select("id").single();
      report(result.error);
      if (!result.error) await refresh();
    }, true));
    const comments = element("div");
    controls.append(button("Manage comments", async () => {
      const result = await db.from("comments").select("*").eq("idea_id", idea.id).order("created_at");
      if (result.error) return report(result.error);
      comments.replaceChildren();
      for (const comment of result.data) {
        const row = element("div", undefined, "entry");
        row.append(element("p", comment.message), button("Delete comment", async () => {
          if (!confirm("Delete this comment?")) return;
          const deleted = await db.from("comments").delete().eq("id", comment.id).select("id").single();
          report(deleted.error);
          if (!deleted.error) row.remove();
        }, true));
        comments.append(row);
      }
      if (!result.data.length) comments.append(element("p", "No comments."));
    }));
    card.append(controls, comments);
    $("#entries").append(card);
  }
  if (!i.data.length) $("#entries").append(element("p", "No ideas yet."));
  for (const status of statuses) {
    const card = element("div", undefined, "panel");
    const name = element("input");
    name.value = status.name;
    name.maxLength = 40;
    name.disabled = status.name === "Open";
    const color = element("input");
    color.type = "color";
    color.value = statusColor(status.color);
    const position = element("input");
    position.type = "number";
    position.value = status.position;
    const controls = element("div", undefined, "toolbar");
    controls.append(name, color, position, button("Save", async () => {
      if (!name.value.trim() || !Number.isInteger(Number(position.value))) return;
      const result = await db.from("statuses").update({ name: name.value.trim(), color: color.value, position: Number(position.value) }).eq("id", status.id).select("id").single();
      report(result.error);
      if (!result.error) await refresh();
    }));
    if (status.name !== "Open") controls.append(button("Delete", async () => {
      if (!confirm("Delete this empty status?")) return;
      const result = await db.from("statuses").delete().eq("id", status.id).select("id").single();
      report(result.error);
      if (!result.error) await refresh();
    }, true));
    card.append(controls);
    $("#statuses").append(card);
  }
}

$("#login").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const submit = form.querySelector("button");
  submit.disabled = true;
  try {
    const result = await db.auth.signInWithPassword({ email: data.get("email"), password: data.get("password") });
    if (result.error) return report(result.error);
    if (!await authorized()) {
      await db.auth.signOut();
      notice.textContent = "Administrator access required.";
      return;
    }
    form.reset();
    notice.textContent = "";
    await refresh();
  } finally {
    submit.disabled = false;
  }
});

$("#logout").addEventListener("click", async () => {
  await db.auth.signOut();
  location.reload();
});

$("#ideas-tab").addEventListener("click", () => {
  $("#ideas-tab").setAttribute("aria-pressed", "true");
  $("#statuses-tab").setAttribute("aria-pressed", "false");
  $("#ideas-panel").hidden = false;
  $("#statuses-panel").hidden = true;
});

$("#statuses-tab").addEventListener("click", () => {
  $("#ideas-tab").setAttribute("aria-pressed", "false");
  $("#statuses-tab").setAttribute("aria-pressed", "true");
  $("#ideas-panel").hidden = true;
  $("#statuses-panel").hidden = false;
});

$("#new-status").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const result = await db.from("statuses").insert({ name: String(data.get("name")).trim(), color: data.get("color"), position: Number(data.get("position")) });
  report(result.error);
  if (!result.error) {
    form.reset();
    await refresh();
  }
});

refresh();
