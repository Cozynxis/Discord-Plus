import {db} from "./supabase.js";
const $ = selector => document.querySelector(selector);
let submitted = false;
$("#prepare").onclick = async () => {
  if (submitted) return;
  const reason = $('input[name="reason"]:checked')?.value || "Not specified";
  const feedback = $("#feedback").value.trim();
  if (reason === "Not specified" && !feedback) { $("#feedback-status").textContent = "Choose a reason or enter feedback first, or skip."; return; }
  $("#prepare").disabled = true;
  try {
    const {error} = await db.from("uninstall_feedback").insert({reason,feedback});
    if (error) throw error;
    submitted = true;
    $("#feedback-status").classList.add("feedback-success");
    $("#feedback-status").textContent = "Thank you. Your feedback has been submitted privately.";
    $("#prepare").textContent = "Submitted";
    $("#reasons").disabled = true;
    $("#feedback").disabled = true;
  } catch { $("#feedback-status").textContent = "Could not submit feedback. Please try again."; }
  finally { $("#prepare").disabled = submitted; }
};
