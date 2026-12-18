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
