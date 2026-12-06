const $ = (id) => document.getElementById(id);
const resourceList = $("resourceList");
const bookmarkList = $("bookmarkList");
const searchInput = $("searchInput");
const noResults = $("noResults");
const authDialog = $("authDialog");

let allResources = [];
let bookmarks = [];
let currentUser = null;
let selectedCategory = "All";
let authMode = "login";

async function api(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}
function toast(message) {
  const element = $("toast");
  element.textContent = message;
  element.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove("show"), 2600);
}
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
}
function iconFor(category) { return category === "Papers" ? "📝" : category === "Labs" ? "🧪" : "📘"; }
function resourceCard(resource, bookmarked = false) {
  const isSaved = bookmarks.some(item => Number(item.id) === Number(resource.id));
  const safeLink = resource.link && /^https?:\/\//i.test(resource.link) ? resource.link : "";
  return `<article class="resource-card" data-id="${Number(resource.id)}">
    <div class="card-top"><span class="resource-icon">${iconFor(resource.category)}</span><span class="category-tag">${escapeHTML(resource.category)}</span></div>
    <h3>${escapeHTML(resource.title)}</h3><p>${escapeHTML(resource.description || "Study material for your semester.")}</p>
    <div class="resource-meta"><span>${escapeHTML(resource.semester)}</span><span>${escapeHTML(resource.format)}</span></div>
    <div class="card-actions">
      ${safeLink ? `<a class="btn btn-outline" href="${escapeHTML(safeLink)}" target="_blank" rel="noopener noreferrer">Open resource ↗</a>` : `<button class="btn btn-outline" disabled title="Admin can add a URL">Resource link unavailable</button>`}
      <button class="btn btn-outline bookmark-btn ${isSaved ? "saved" : ""}" data-id="${Number(resource.id)}">${isSaved ? "★ Saved" : "☆ Bookmark"}</button>
    </div></article>`;
}
function filteredResources() {
  const query = searchInput.value.trim().toLowerCase();
  return allResources.filter(r => {
    const matchesCategory = selectedCategory === "All" || r.category === selectedCategory;
    const haystack = `${r.title} ${r.semester} ${r.category} ${r.format} ${r.description}`.toLowerCase();
    return matchesCategory && haystack.includes(query);
  });
}
function renderResources() {
  const items = filteredResources();
  resourceList.innerHTML = items.map(r => resourceCard(r)).join("");
  noResults.classList.toggle("hidden", items.length !== 0);
  $("resourceCount").textContent = allResources.length;
  $("categoryCount").textContent = new Set(allResources.map(r => r.category)).size;
}
function renderBookmarks() {
  $("bookmarkCount").textContent = bookmarks.length;
  bookmarkList.innerHTML = currentUser
    ? bookmarks.length ? bookmarks.map(r => resourceCard(r, true)).join("") : `<p class="empty-state">No bookmarks saved yet. Use ☆ Bookmark on a resource to save it.</p>`
    : `<p class="empty-state">Login to save and view your bookmarks.</p>`;
}
async function loadResources() {
  allResources = await api("/api/resources");
  renderResources();
  renderAdminList();
}
async function loadBookmarks() {
  if (!currentUser) { bookmarks = []; renderBookmarks(); renderResources(); return; }
  bookmarks = await api("/api/bookmarks");
  renderBookmarks(); renderResources();
}
function setUser(user) {
  currentUser = user;
  $("userGreeting").textContent = user ? `Hi, ${user.name}` : "Guest student";
  $("authOpen").classList.toggle("hidden", !!user);
  $("logoutBtn").classList.toggle("hidden", !user);
  document.querySelectorAll(".admin-only").forEach(el => el.classList.toggle("hidden", !user || user.role !== "admin"));
}
async function refreshUser() {
  const data = await api("/api/auth/me");
  setUser(data.user);
  await loadBookmarks();
}
document.querySelectorAll(".filter-btn").forEach(button => button.addEventListener("click", () => {
  selectedCategory = button.dataset.category;
  document.querySelectorAll(".filter-btn").forEach(b => b.classList.toggle("active", b === button));
  renderResources();
}));
searchInput.addEventListener("input", renderResources);
$("clearSearch").addEventListener("click", () => { searchInput.value = ""; selectedCategory = "All"; document.querySelectorAll(".filter-btn").forEach(b => b.classList.toggle("active", b.dataset.category === "All")); renderResources(); });

document.addEventListener("click", async event => {
  const bookmarkButton = event.target.closest(".bookmark-btn");
  if (!bookmarkButton) return;
  if (!currentUser) { toast("Please login to bookmark resources."); authDialog.showModal(); return; }
  const id = Number(bookmarkButton.dataset.id);
  try {
    const exists = bookmarks.some(r => Number(r.id) === id);
    if (exists) await api(`/api/bookmarks/${id}`, { method: "DELETE" });
    else await api(`/api/bookmarks/${id}`, { method: "POST", body: "{}" });
    await loadBookmarks();
    toast(exists ? "Bookmark removed." : "Resource bookmarked.");
  } catch (e) { toast(e.message); }
});

function openAuth(mode) {
  authMode = mode;
  $("authTitle").textContent = mode === "login" ? "Welcome back" : "Create your account";
  $("authSubtitle").textContent = mode === "login" ? "Login to bookmark your resources." : "Register to save your study materials.";
  $("nameField").classList.toggle("hidden", mode === "login");
  $("authName").required = mode === "register";
  $("authPassword").autocomplete = mode === "login" ? "current-password" : "new-password";
  $("authSubmit").textContent = mode === "login" ? "Login" : "Create account";
  $("switchText").textContent = mode === "login" ? "New here?" : "Already registered?";
  $("authSwitch").textContent = mode === "login" ? "Create an account" : "Login instead";
  $("authError").textContent = "";
  authDialog.showModal();
}
$("authOpen").addEventListener("click", () => openAuth("login"));
$("authClose").addEventListener("click", () => authDialog.close());
$("authSwitch").addEventListener("click", () => openAuth(authMode === "login" ? "register" : "login"));
$("authForm").addEventListener("submit", async event => {
  event.preventDefault();
  $("authError").textContent = "";
  const body = { email: $("authEmail").value, password: $("authPassword").value };
  if (authMode === "register") body.name = $("authName").value;
  try {
    const data = await api(`/api/auth/${authMode === "login" ? "login" : "register"}`, { method: "POST", body: JSON.stringify(body) });
    setUser(data.user);
    authDialog.close();
    $("authForm").reset();
    await loadBookmarks();
    renderAdminList();
    toast(`Welcome, ${data.user.name}!`);
  } catch (e) { $("authError").textContent = e.message; }
});
$("logoutBtn").addEventListener("click", async () => {
  try { await api("/api/auth/logout", { method: "POST", body: "{}" }); setUser(null); await loadBookmarks(); toast("Logged out."); }
  catch (e) { toast(e.message); }
});

function renderAdminList() {
  const container = $("adminResourceList");
  if (!currentUser || currentUser.role !== "admin") { container.innerHTML = ""; return; }
  container.innerHTML = allResources.map(r => `<div class="admin-item"><div><strong>${escapeHTML(r.title)}</strong><small>${escapeHTML(r.semester)} · ${escapeHTML(r.category)} · ${escapeHTML(r.format)}</small></div><div class="admin-item-actions"><button class="btn btn-outline edit-resource" data-id="${r.id}">Edit</button><button class="btn btn-outline delete-resource" data-id="${r.id}">Delete</button></div></div>`).join("");
}
function resetResourceForm() {
  $("resourceForm").reset(); $("resourceId").value = ""; $("resourceSubmit").textContent = "Add resource";
}
$("resourceCancel").addEventListener("click", resetResourceForm);
$("resourceForm").addEventListener("submit", async event => {
  event.preventDefault();
  const id = $("resourceId").value;
  const body = {
    title: $("resourceTitle").value, semester: $("resourceSemester").value,
    category: $("resourceCategory").value, format: $("resourceFormat").value,
    description: $("resourceDescription").value, link: $("resourceLink").value || ""
  };
  try {
    await api(id ? `/api/admin/resources/${id}` : "/api/admin/resources", { method: id ? "PUT" : "POST", body: JSON.stringify(body) });
    resetResourceForm(); await loadResources(); await loadBookmarks(); toast(id ? "Resource updated." : "Resource added.");
  } catch (e) { toast(e.message); }
});
$("adminResourceList").addEventListener("click", async event => {
  const edit = event.target.closest(".edit-resource");
  const del = event.target.closest(".delete-resource");
  if (edit) {
    const r = allResources.find(item => Number(item.id) === Number(edit.dataset.id));
    if (!r) return;
    $("resourceId").value = r.id; $("resourceTitle").value = r.title; $("resourceSemester").value = r.semester;
    $("resourceCategory").value = r.category; $("resourceFormat").value = r.format; $("resourceDescription").value = r.description || "";
    $("resourceLink").value = r.link && r.link !== "#" ? r.link : ""; $("resourceSubmit").textContent = "Save changes";
    $("resourceForm").scrollIntoView({ behavior: "smooth", block: "center" });
  }
  if (del && confirm("Delete this resource? This also removes its bookmarks.")) {
    try { await api(`/api/admin/resources/${del.dataset.id}`, { method: "DELETE" }); await loadResources(); await loadBookmarks(); toast("Resource deleted."); }
    catch (e) { toast(e.message); }
  }
});

(async function init() {
  try { await loadResources(); await refreshUser(); }
  catch (e) { toast(e.message); console.error(e); }
})();
