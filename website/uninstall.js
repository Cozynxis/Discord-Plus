const $ = selector => document.querySelector(selector);
$("#prepare").onclick = () => {
  const reason = $('input[name="reason"]:checked')?.value || "";
  const feedback = $("#feedback").value.trim();
  if (!reason && !feedback) { $("#feedback-status").textContent = "Choose a reason or enter feedback first, or skip."; return; }
  $("#draft").value = ["Discord+ uninstall feedback", reason && "Reason: "+reason, feedback].filter(Boolean).join("\n\n");
  $("#feedback-next").hidden = false;
  $("#feedback-status").textContent = "Your draft is ready. Nothing has been submitted.";
};
$("#copy").onclick = async () => {
  try { await navigator.clipboard.writeText($("#draft").value); $("#feedback-status").textContent = "Feedback copied."; }
  catch { $("#draft").select(); $("#feedback-status").textContent = "Select and copy the draft manually."; }
};
