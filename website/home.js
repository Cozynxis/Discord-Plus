const demo = document.querySelector("#theme-demo");
const name = document.querySelector("#theme-name");
const buttons = document.querySelectorAll("[data-theme-choice]");
for (const button of buttons) {
  button.addEventListener("click", () => {
    demo.dataset.theme = button.dataset.themeChoice;
    name.textContent = button.getAttribute("aria-label");
    for (const other of buttons) {
      other.setAttribute("aria-pressed", String(other === button));
    }
  });
}

for (const details of document.querySelectorAll(".home-faq details")) {
  const summary=details.querySelector("summary");
  const content=details.querySelector(".faq-drop");
  let animation;
  summary.addEventListener("click", event => {
    if(matchMedia("(prefers-reduced-motion: reduce)").matches || !content.animate) return;
    event.preventDefault();
    const closing=details.open && details.dataset.closing!=="true";
    const from=details.open?content.getBoundingClientRect().height:0;
    animation?.cancel();
    details.open=true;
    details.dataset.closing=String(closing);
    animation=content.animate([{height:from+"px",opacity:from?1:0},{height:(closing?0:content.scrollHeight)+"px",opacity:closing?0:1}],{duration:260,easing:"cubic-bezier(.2,.8,.2,1)"});
    animation.onfinish=()=>{details.open=!closing;delete details.dataset.closing;animation=null;};
  });
}
