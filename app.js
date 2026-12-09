const form = document.querySelector("#shorten-form");
const urlInput = document.querySelector("#url-input");
const submitButton = document.querySelector("#shorten-button");
const message = document.querySelector("#form-message");
const result = document.querySelector("#result");
const linksList = document.querySelector("#links-list");
const emptyState = document.querySelector("#empty-state");
const linkCount = document.querySelector("#link-count");
const toast = document.querySelector("#toast");
let toastTimer;

async function request(path, options) {
  const response = await fetch(path, options);
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || "Something went wrong. Please try again.");
  }
  return response.status === 204 ? null : response.json();
}

function showToast(text) {
  toast.textContent = text;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2200);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const temporaryInput = document.createElement("textarea");
    temporaryInput.value = text;
    temporaryInput.style.position = "fixed";
    temporaryInput.style.opacity = "0";
    document.body.append(temporaryInput);
    temporaryInput.select();
    document.execCommand("copy");
    temporaryInput.remove();
  }
  showToast("Link copied to clipboard!");
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

function createLinkRow(link) {
  const row = document.createElement("article");
  row.className = "link-row";

  const main = document.createElement("div");
  main.className = "link-main";
  const shortLine = document.createElement("div");
  shortLine.className = "short-url-line";
  const shortLink = document.createElement("a");
  shortLink.className = "short-url";
  shortLink.href = `/${encodeURIComponent(link.slug)}`;
  shortLink.textContent = `${window.location.host}/${link.slug}`;
  const external = document.createElement("a");
  external.className = "external-icon";
  external.href = shortLink.href;
  external.target = "_blank";
  external.rel = "noopener noreferrer";
  external.setAttribute("aria-label", "Open short link in a new tab");
  external.textContent = "↗";
  shortLine.append(shortLink, external);
  const original = document.createElement("span");
  original.className = "original-url";
  original.title = link.url;
  original.textContent = link.url;
  main.append(shortLine, original);

  const meta = document.createElement("div");
  meta.className = "link-meta";
  const stats = document.createElement("span");
  stats.className = "click-count";
  const clicks = document.createElement("strong");
  clicks.textContent = String(link.clicks);
  stats.append(clicks, document.createTextNode(` ${link.clicks === 1 ? "click" : "clicks"} · ${formatDate(link.createdAt)}`));

  const actions = document.createElement("div");
  actions.className = "row-actions";
  const copy = document.createElement("button");
  copy.className = "row-button";
  copy.type = "button";
  copy.textContent = "Copy";
  copy.addEventListener("click", () => copyText(new URL(shortLink.href, window.location.href).href));
  const remove = document.createElement("button");
  remove.className = "row-button delete";
  remove.type = "button";
  remove.textContent = "×";
  remove.setAttribute("aria-label", `Delete short link ${link.slug}`);
  remove.title = "Delete link";
  remove.addEventListener("click", async () => {
    if (!window.confirm("Delete this short link? Anyone using it will no longer be redirected.")) return;
    try {
      await request(`/api/links/${encodeURIComponent(link.slug)}`, { method: "DELETE" });
      showToast("Short link deleted.");
      await loadLinks();
    } catch (error) {
      showToast(error.message);
    }
  });
  actions.append(copy, remove);
  meta.append(stats, actions);
  row.append(main, meta);
  return row;
}

async function loadLinks() {
  try {
    const links = await request("/api/links");
    linksList.replaceChildren(...links.map(createLinkRow));
    linkCount.textContent = String(links.length);
    emptyState.hidden = links.length > 0;
    linksList.hidden = links.length === 0;
  } catch (error) {
    showToast(error.message);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "";
  result.hidden = true;
  submitButton.disabled = true;
  submitButton.querySelector("span").textContent = "Making it snippy…";

  try {
    const link = await request("/api/links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: urlInput.value.trim() }),
    });
    const shortUrl = new URL(`/${link.slug}`, window.location.href).href;
    const label = document.createElement("div");
    label.className = "result-copy";
    const labelText = document.createElement("div");
    labelText.className = "result-label";
    labelText.textContent = "Your short link is ready";
    const shortLink = document.createElement("a");
    shortLink.className = "result-link";
    shortLink.href = `/${link.slug}`;
    shortLink.target = "_blank";
    shortLink.rel = "noopener noreferrer";
    shortLink.textContent = shortUrl;
    label.append(labelText, shortLink);

    const copy = document.createElement("button");
    copy.className = "copy-button";
    copy.type = "button";
    copy.textContent = "Copy link";
    copy.addEventListener("click", () => copyText(shortUrl));
    result.replaceChildren(label, copy);
    result.hidden = false;
    urlInput.value = "";
    await loadLinks();
  } catch (error) {
    message.textContent = error.message;
  } finally {
    submitButton.disabled = false;
    submitButton.querySelector("span").textContent = "Shorten link";
  }
});

document.querySelector("#refresh-button").addEventListener("click", loadLinks);
loadLinks();
