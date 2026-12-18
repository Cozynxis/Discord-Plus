const demo = document.querySelector("#theme-demo");
const accent = document.querySelector("#demo-accent");
const colors = {violet:"#b0a1ff",ocean:"#67c9f1",sunset:"#ff9aaf",midnight:"#a3a9c5"};
for (const button of document.querySelectorAll("[data-theme-choice]")) {
  button.addEventListener("click", () => {
    demo.dataset.theme = button.dataset.themeChoice;
    accent.value = colors[demo.dataset.theme];
    demo.style.setProperty("--demo-accent",accent.value);
    for (const other of document.querySelectorAll("[data-theme-choice]")) other.setAttribute("aria-pressed",String(other===button));
  });
}
accent.addEventListener("input",()=>demo.style.setProperty("--demo-accent",accent.value));
document.querySelector("#demo-size").addEventListener("input",event=>demo.style.setProperty("--demo-size",event.target.value+"px"));
