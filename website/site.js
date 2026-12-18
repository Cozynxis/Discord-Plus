const preview = document.querySelector(".preview");
const previewLabel = document.querySelector("#preview-label");
const themeButtons = document.querySelectorAll("[data-theme]");

for (const button of themeButtons) {
  button.addEventListener("click", () => {
    preview.dataset.theme = button.dataset.theme;
    previewLabel.textContent = button.getAttribute("aria-label");

    for (const option of themeButtons) {
      option.setAttribute("aria-pressed", String(option === button));
    }
  });
}

const releases = document.querySelector("#releases");
const filter = document.querySelector("#release-filter");

function createText(tag, value) {
  const element = document.createElement(tag);
  element.textContent = value;
  return element;
}

function parseChangelog(source) {
  const fragment = document.createDocumentFragment();
  let card = null;
  let list = null;

  for (const line of source.split(/\r?\n/)) {
    if (line.startsWith("## ")) {
      card = document.createElement("article");
      card.className = "release";
      const title = line.slice(3).replace(/\[|\]/g, "");
      card.dataset.status = title.toLowerCase() === "unreleased"
        ? "unreleased"
        : "released";
      card.append(createText("h3", title));
      fragment.append(card);
      list = null;
    } else if (card && line.startsWith("### ")) {
      card.append(createText("h4", line.slice(4)));
      list = null;
    } else if (card && line.startsWith("- ")) {
      if (!list) {
        list = document.createElement("ul");
        card.append(list);
      }
      list.append(createText("li", line.slice(2)));
    } else if (line === "---") {
      card = null;
      list = null;
    } else if (card && line.trim()) {
      card.append(createText("p", line));
      list = null;
    }
  }

  return fragment;
}

function filterReleases() {
  for (const card of releases.querySelectorAll("[data-status]")) {
    card.hidden = filter.value !== "all" && card.dataset.status !== filter.value;
  }
}

async function loadChangelog() {
  try {
    const response = await fetch("CHANGELOG.md");

    if (!response.ok) {
      throw new Error("Changelog unavailable");
    }

    const fragment = parseChangelog(await response.text());

    if (fragment.childNodes.length) {
      releases.className = "";
      releases.replaceChildren(fragment);
      filter.disabled = false;
      filterReleases();
    }
  } catch {
    filter.disabled = true;
  }
}

filter.disabled = true;
filter.addEventListener("change", filterReleases);
loadChangelog();
