const allowedAdmins = {
  "gourritik360@gmail.com": "Ritik Gaur",
  "hapa1929@gmail.com": "Harsh Pandey",
  "bhumitivari112@gmail.com": "Bhoomi Tripathi",
  "am6038738@gmail.com": "Avinash Mishra",
  "priyasahani998p@gmail.com": "Priya Sahani",
};

const appState = {
  team: [],
  projects: [],
  research: [],
  contacts: [],
  siteContent: {},
  editing: { team: null, projects: null, research: null },
};

const defaultSiteContent = {
  siteBadge: "",
  siteTitle: "Team Hub",
  heroEyebrow: "Creative Team Workspace",
  heroTitle: "A live team workspace built for collaboration, projects, and research.",
  heroDescription: "Browse the team directory, explore published projects, download research assets, and connect with the team from one place.",
  heroStatLabel: "Live Sections",
  heroStatValue: "4 modules",
  teamEyebrow: "Team",
  teamTitle: "Meet the Team",
  projectsEyebrow: "Projects",
  projectsTitle: "Published work with downloadable files",
  researchEyebrow: "Research",
  researchTitle: "Research papers and PDFs",
  contactEyebrow: "Contact",
  contactTitle: "Send a message",
  contactDescription: "Every message is stored in Firestore so the admin dashboard can review it instantly.",
  contactButtonText: "Save Message",
};

const currentPath = window.location.pathname;
const isAdminPage = currentPath.includes("admin.html");
const isLoginPage = currentPath.includes("login.html");
const isMemberPage = currentPath.includes("member.html");
const isPublicPage = !isAdminPage && !isLoginPage && !isMemberPage;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function setStatus(id, message, tone) {
  const node = document.getElementById(id);
  if (!node) return;
  node.textContent = message || "";
  node.className =
    "text-sm " +
    (tone === "error" ? "text-rose-300" : tone === "success" ? "text-emerald-300" : "text-slate-300");
}

function getReadableError(error) {
  if (!error) return "Unknown error";
  if (error.code === "cloudinary/not-configured") return "Cloudinary is not configured yet. Add cloud name and unsigned upload preset in firebase.js.";
  if (error.code === "storage/unauthorized") return "Upload blocked: storage permission denied.";
  if (error.code === "storage/canceled") return "Upload canceled before completion.";
  if (error.code === "storage/unknown") return "Upload failed due to an unknown storage error.";
  if (error.code === "storage/object-not-found") return "Storage path not found.";
  if (error.code === "storage/quota-exceeded") return "Storage quota exceeded for this project.";
  if (error.code === "storage/invalid-format") return "Invalid file format.";
  if (error.code === "storage/retry-limit-exceeded") return "Upload retry limit exceeded. Please try again.";
  if (error.code === "permission-denied") return "Permission denied by Firebase rules.";
  return error.message || error.code || "Unexpected error";
}

function getCloudinaryConfig() {
  const config = window.cloudinaryConfig || {};
  const hasPlaceholderCloud =
    !config.cloudName ||
    !config.uploadPreset ||
    String(config.cloudName).includes("YOUR_") ||
    String(config.uploadPreset).includes("YOUR_");

  return {
    ...config,
    hasPlaceholderCloud,
  };
}

function createEmptyState(message) {
  const item = document.createElement("div");
  item.className = "rounded-[24px] border border-white/10 bg-slate-950/45 px-6 py-8 text-center text-slate-300";
  item.textContent = message;
  return item;
}

function showConfigWarning() {
  if (!window.appFirebase?.hasPlaceholderConfig) return;
  const warning = document.getElementById("config-warning");
  if (warning) warning.classList.remove("hidden");
}

function formatTimestamp(value) {
  if (!value) return "";
  const date = value.toDate ? value.toDate() : new Date(value);
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

async function logout() {
  await window.appFirebase.auth.signOut();
  localStorage.removeItem("adminName");
  window.location.href = "login.html";
}

async function signInWithGoogle() {
  const provider = new window.appFirebase.firebase.auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const result = await window.appFirebase.auth.signInWithPopup(provider);
  const email = (result.user?.email || "").toLowerCase();

  if (!allowedAdmins[email]) {
    const memberSnapshot = await window.appFirebase.db.collection("team").where("email", "==", email).limit(1).get();
    if (!memberSnapshot.empty) {
      window.location.href = "member.html";
      return;
    }

    await window.appFirebase.auth.signOut();
    throw new Error("This Google account is not registered for access.");
  }

  localStorage.setItem("adminName", allowedAdmins[email]);
  window.location.href = "admin.html";
}

function updatePublicAuthUI(user) {
  const target = document.getElementById("admin-cta");
  if (!target) return;

  const email = (user?.email || "").toLowerCase();
  target.innerHTML = user && allowedAdmins[email]
    ? '<a href="admin.html" class="inline-flex items-center rounded-full border border-amber-300/50 bg-amber-300/10 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-300/20">Open Admin Dashboard</a>'
    : '<a href="login.html" class="inline-flex items-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10">Admin Login</a>';
}

function listenForAuth() {
  window.appFirebase.auth.onAuthStateChanged(async (user) => {
    if (isAdminPage) {
      if (!user) {
        window.location.href = "login.html";
        return;
      }

      const email = (user.email || "").toLowerCase();
      if (!allowedAdmins[email]) {
        alert("Access denied for this account.");
        await window.appFirebase.auth.signOut();
        window.location.href = "login.html";
        return;
      }

      const welcome = document.getElementById("welcome-text");
      if (welcome) welcome.textContent = `Welcome, ${allowedAdmins[email]}`;
      localStorage.setItem("adminName", allowedAdmins[email]);
      return;
    }

    if (isLoginPage && user) {
      const email = (user.email || "").toLowerCase();
      if (allowedAdmins[email]) {
        localStorage.setItem("adminName", allowedAdmins[email]);
        window.location.href = "admin.html";
        return;
      }

      const memberSnapshot = await window.appFirebase.db.collection("team").where("email", "==", email).limit(1).get();
      if (!memberSnapshot.empty) {
        window.location.href = "member.html";
      }
    }

    if (isPublicPage) updatePublicAuthUI(user);

    if (isMemberPage) {
      if (!user) {
        window.location.href = "login.html";
        return;
      }

      const email = (user.email || "").toLowerCase();
      if (allowedAdmins[email]) {
        window.location.href = "admin.html";
        return;
      }

      await loadMemberProfile(email);
    }
  });
}

function createSocialLinks(links = {}) {
  const entries = [["whatsapp", "message-circle"], ["facebook", "facebook"], ["linkedin", "linkedin"], ["github", "github"], ["twitter", "twitter"]].filter(([key]) => links[key]);
  if (!entries.length) return '<p class="text-sm text-slate-400">No public links added yet.</p>';
  return entries.map(([key, icon]) => `<a href="${escapeHtml(links[key])}" target="_blank" rel="noreferrer" class="rounded-full border border-white/10 bg-white/5 p-2 text-slate-200 transition hover:border-amber-300/50 hover:text-amber-100"><i data-lucide="${icon}"></i></a>`).join("");
}

function renderSiteContent() {
  const content = { ...defaultSiteContent, ...appState.siteContent };
  const bindings = {
    "site-badge": content.siteBadge,
    "site-title": content.siteTitle,
    "hero-eyebrow": content.heroEyebrow,
    "hero-title": content.heroTitle,
    "hero-description": content.heroDescription,
    "hero-stat-label": content.heroStatLabel,
    "hero-stat-value": content.heroStatValue,
    "team-eyebrow": content.teamEyebrow,
    "team-title": content.teamTitle,
    "projects-eyebrow": content.projectsEyebrow,
    "projects-title": content.projectsTitle,
    "research-eyebrow": content.researchEyebrow,
    "research-title": content.researchTitle,
    "contact-eyebrow": content.contactEyebrow,
    "contact-title": content.contactTitle,
    "contact-description": content.contactDescription,
    "contact-button": content.contactButtonText,
  };

  Object.entries(bindings).forEach(([id, value]) => {
    const node = document.getElementById(id);
    if (!node) return;
    node.textContent = value || "";
  });
}

function renderTeamCards() {
  const container = document.getElementById("team-container");
  if (!container) return;
  container.innerHTML = "";
  if (!appState.team.length) {
    container.appendChild(createEmptyState("No team profiles have been added yet."));
    return;
  }

  appState.team.forEach((member) => {
    const image = member.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(member.name || "Team Member")}&background=0f172a&color=f8fafc&size=256`;
    const card = document.createElement("article");
    card.className = "card rounded-[28px] border border-white/10 bg-slate-950/45 p-6 shadow-2xl shadow-slate-950/20 transition duration-300 hover:-translate-y-1 hover:border-amber-300/30";
    card.innerHTML = `
      <div class="flex flex-col gap-5">
        <div class="flex items-center gap-4">
          <img src="${escapeHtml(image)}" alt="${escapeHtml(member.name)}" class="h-20 w-20 rounded-2xl object-cover ring-2 ring-white/10">
          <div>
            <h3 class="text-2xl font-semibold text-white">${escapeHtml(member.name)}</h3>
            <p class="text-amber-100/80">${escapeHtml(member.role || "")}</p>
            <p class="text-sm text-slate-400">${escapeHtml(member.mobile || "")}</p>
          </div>
        </div>
        <p class="text-sm leading-6 text-slate-300">${escapeHtml(member.bio || "")}</p>
        <div class="flex flex-wrap gap-3">${createSocialLinks(member.links)}</div>
      </div>
    `;
    container.appendChild(card);
  });

  if (window.lucide) lucide.createIcons();
}

function renderProjects() {
  const container = document.getElementById("projects-container");
  if (!container) return;
  container.innerHTML = "";
  if (!appState.projects.length) {
    container.appendChild(createEmptyState("Projects will appear here after they are published."));
    return;
  }

  appState.projects.forEach((project) => {
    const card = document.createElement("article");
    card.className = "rounded-[28px] border border-white/10 bg-white/5 p-6 backdrop-blur";
    card.innerHTML = `
      <div class="flex h-full flex-col gap-4">
        <div>
          <p class="text-xs uppercase tracking-[0.35em] text-amber-200/70">Project</p>
          <h3 class="mt-2 text-2xl font-semibold text-white">${escapeHtml(project.title)}</h3>
        </div>
        <p class="text-sm leading-6 text-slate-300">${escapeHtml(project.summary || "")}</p>
        <p class="text-sm text-slate-400">${escapeHtml(project.stack || "")}</p>
        <div class="mt-auto flex flex-wrap gap-3">
          ${project.externalURL ? `<a href="${escapeHtml(project.externalURL)}" target="_blank" rel="noreferrer" class="inline-flex items-center rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10">Visit Link</a>` : ""}
          ${project.downloadURL ? `<a href="${escapeHtml(project.downloadURL)}" target="_blank" rel="noreferrer" class="inline-flex items-center rounded-full bg-amber-300 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-200">Download File</a>` : '<span class="inline-flex rounded-full border border-white/10 px-4 py-2 text-sm text-slate-400">File unavailable</span>'}
        </div>
      </div>
    `;
    container.appendChild(card);
  });
}

function renderResearch() {
  const container = document.getElementById("research-container");
  if (!container) return;
  container.innerHTML = "";
  if (!appState.research.length) {
    container.appendChild(createEmptyState("Research papers will appear here once published."));
    return;
  }

  appState.research.forEach((paper) => {
    const card = document.createElement("article");
    card.className = "rounded-[28px] border border-white/10 bg-white/5 p-6 backdrop-blur";
    card.innerHTML = `
      <div class="flex h-full flex-col gap-4">
        <div>
          <p class="text-xs uppercase tracking-[0.35em] text-teal-200/70">Research</p>
          <h3 class="mt-2 text-2xl font-semibold text-white">${escapeHtml(paper.title)}</h3>
          <p class="mt-2 text-sm text-slate-400">${escapeHtml(paper.authors || "")}</p>
        </div>
        <p class="text-sm leading-6 text-slate-300">${escapeHtml(paper.abstract || "")}</p>
        <div class="mt-auto flex items-center justify-between gap-3">
          <span class="text-sm text-slate-400">${escapeHtml(paper.publishedAt || "")}</span>
          ${paper.downloadURL ? `<a href="${escapeHtml(paper.downloadURL)}" target="_blank" rel="noreferrer" class="inline-flex items-center rounded-full bg-amber-300 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-200">Download PDF</a>` : '<span class="inline-flex rounded-full border border-white/10 px-4 py-2 text-sm text-slate-400">PDF unavailable</span>'}
        </div>
      </div>
    `;
    container.appendChild(card);
  });
}

function renderContacts() {
  const container = document.getElementById("contacts-list");
  if (!container) return;
  container.innerHTML = "";
  if (!appState.contacts.length) {
    container.appendChild(createEmptyState("No contact messages yet."));
    return;
  }

  appState.contacts.forEach((message) => {
    const card = document.createElement("article");
    card.className = "rounded-2xl border border-white/10 bg-white/5 p-4";
    card.innerHTML = `
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 class="font-semibold text-white">${escapeHtml(message.name)}</h4>
          <p class="text-sm text-slate-300">${escapeHtml(message.email)}</p>
          <p class="text-xs text-slate-400">${escapeHtml(message.subject || "No subject")}</p>
        </div>
        <span class="text-xs uppercase tracking-[0.25em] text-slate-400">${escapeHtml(message.createdLabel || "")}</span>
      </div>
      <p class="mt-3 text-sm leading-6 text-slate-300">${escapeHtml(message.message)}</p>
    `;
    container.appendChild(card);
  });
}

function renderAdminCollectionList(targetId, items, mode, detailBuilder) {
  const container = document.getElementById(targetId);
  if (!container) return;
  container.innerHTML = "";
  if (!items.length) {
    container.appendChild(createEmptyState("Nothing added yet."));
    return;
  }

  items.forEach((item) => {
    const card = document.createElement("article");
    card.className = "rounded-2xl border border-white/10 bg-slate-900/40 p-4";
    card.innerHTML = `
      <div class="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div class="space-y-1">
          <h4 class="text-lg font-semibold text-white">${escapeHtml(item.name || item.title || "Untitled")}</h4>
          ${detailBuilder(item)}
        </div>
        <div class="flex flex-wrap gap-2">
          <button data-edit="${escapeHtml(item.id)}" data-mode="${mode}" class="rounded-full border border-amber-300/40 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-300/10">Edit</button>
          <button data-delete="${escapeHtml(item.id)}" data-mode="${mode}" class="rounded-full border border-rose-300/40 px-4 py-2 text-sm font-semibold text-rose-100 transition hover:bg-rose-300/10">Delete</button>
        </div>
      </div>
    `;
    container.appendChild(card);
  });
}

function renderAdminLists() {
  renderAdminCollectionList("team-admin-list", appState.team, "team", (item) => `<p class="text-sm text-slate-300">${escapeHtml(item.role || "")}</p><p class="text-xs text-slate-400">${escapeHtml(item.email || "")}</p>`);
  renderAdminCollectionList("projects-admin-list", appState.projects, "projects", (item) => `<p class="text-sm text-slate-300">${escapeHtml(item.summary || "")}</p>${item.fileName ? `<p class="text-xs text-slate-400">File: ${escapeHtml(item.fileName)}</p>` : ""}`);
  renderAdminCollectionList("research-admin-list", appState.research, "research", (item) => `<p class="text-sm text-slate-300">${escapeHtml(item.authors || "")}</p>${item.fileName ? `<p class="text-xs text-slate-400">PDF: ${escapeHtml(item.fileName)}</p>` : ""}`);
}

function subscribeCollection(collectionName, stateKey, renderer, orderByField) {
  let query = window.appFirebase.db.collection(collectionName);
  if (orderByField) query = query.orderBy(orderByField, "desc");

  query.onSnapshot((snapshot) => {
    appState[stateKey] = snapshot.docs.map((doc) => {
      const data = doc.data();
      return { id: doc.id, ...data, createdLabel: formatTimestamp(data.createdAt) };
    });
    renderer();
    renderAdminLists();
  }, (error) => console.error(`Error loading ${collectionName}:`, error));
}

async function saveContactMessage(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const payload = {
    name: form.elements.namedItem("name").value.trim(),
    email: form.elements.namedItem("email").value.trim(),
    subject: form.elements.namedItem("subject").value.trim(),
    message: form.elements.namedItem("message").value.trim(),
    createdAt: window.appFirebase.firebase.firestore.FieldValue.serverTimestamp(),
  };

  if (!payload.name || !payload.email || !payload.message) {
    setStatus("contact-status", "Please complete the required fields.", "error");
    return;
  }

  try {
    await window.appFirebase.db.collection("contacts").add(payload);
    form.reset();
    setStatus("contact-status", "Your message was saved successfully.", "success");
  } catch (error) {
    console.error("Error saving message:", error);
    setStatus("contact-status", "Unable to save your message right now.", "error");
  }
}

async function uploadFile(file, folder) {
  if (!file) return {};
  const cloudinary = getCloudinaryConfig();
  if (cloudinary.hasPlaceholderCloud) {
    const error = new Error("Cloudinary config missing");
    error.code = "cloudinary/not-configured";
    throw error;
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${cloudinary.cloudName}/${file.type === "application/pdf" ? "raw" : "auto"}/upload`;
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", cloudinary.uploadPreset);
  formData.append("folder", folder);

  const response = await fetch(endpoint, {
    method: "POST",
    body: formData,
  });

  const payload = await response.json();
  if (!response.ok) {
    const error = new Error(payload?.error?.message || "Cloudinary upload failed.");
    error.code = payload?.error?.http_code ? `cloudinary/${payload.error.http_code}` : "cloudinary/upload-failed";
    throw error;
  }

  return {
    fileName: file.name,
    filePath: payload.public_id || "",
    downloadURL: payload.secure_url || payload.url || "",
    assetProvider: "cloudinary",
  };
}

async function loadMemberProfile(email) {
  const snapshot = await window.appFirebase.db.collection("team").where("email", "==", email).limit(1).get();
  if (snapshot.empty) {
    await window.appFirebase.auth.signOut();
    alert("Your member profile was not found.");
    window.location.href = "login.html";
    return;
  }

  const doc = snapshot.docs[0];
  const data = { id: doc.id, ...doc.data() };
  appState.editing.team = data.id;
  const form = document.getElementById("member-profile-form");
  if (!form) return;

  form.elements.namedItem("name").value = data.name || "";
  form.elements.namedItem("email").value = data.email || "";
  form.elements.namedItem("role").value = data.role || "";
  form.elements.namedItem("mobile").value = data.mobile || "";
  form.elements.namedItem("bio").value = data.bio || "";
  form.elements.namedItem("whatsapp").value = data.links?.whatsapp || "";
  form.elements.namedItem("facebook").value = data.links?.facebook || "";
  form.elements.namedItem("linkedin").value = data.links?.linkedin || "";
  form.elements.namedItem("github").value = data.links?.github || "";
  form.elements.namedItem("twitter").value = data.links?.twitter || "";

  const helper = form.querySelector("[data-file-helper]");
  if (helper && data.photoURL) helper.textContent = "Current image will be kept unless you upload a new one.";
  const welcome = document.getElementById("member-welcome");
  if (welcome) welcome.textContent = `Edit Your Profile, ${data.name || "Member"}`;
}

function fillSiteForm() {
  const form = document.getElementById("site-form");
  if (!form) return;
  const content = { ...defaultSiteContent, ...appState.siteContent };
  Object.entries(content).forEach(([key, value]) => {
    const field = form.elements.namedItem(key);
    if (field) field.value = value || "";
  });
}

function resetForm(formId, mode) {
  const form = document.getElementById(formId);
  if (!form) return;
  form.reset();
  if (appState.editing[mode] !== undefined) appState.editing[mode] = null;
  const submitButton = form.querySelector("[data-submit-label]");
  if (submitButton) submitButton.textContent = submitButton.dataset.submitLabel;
  const helper = form.querySelector("[data-file-helper]");
  if (helper) helper.textContent = "";
  if (mode === "site") fillSiteForm();
}

function fillForm(formId, data, mode) {
  const form = document.getElementById(formId);
  if (!form) return;
  appState.editing[mode] = data.id;

  const emailField = form.elements.namedItem("email");
  if (emailField && typeof data.email === "string") emailField.value = data.email;

  ["name", "role", "mobile", "bio", "title", "summary", "stack", "externalURL", "authors", "abstract", "publishedAt"].forEach((fieldName) => {
    const field = form.elements.namedItem(fieldName);
    if (field && typeof data[fieldName] === "string") field.value = data[fieldName];
  });

  if (mode === "team") {
    form.elements.namedItem("whatsapp").value = data.links?.whatsapp || "";
    form.elements.namedItem("facebook").value = data.links?.facebook || "";
    form.elements.namedItem("linkedin").value = data.links?.linkedin || "";
    form.elements.namedItem("github").value = data.links?.github || "";
    form.elements.namedItem("twitter").value = data.links?.twitter || "";
  }

  const submitButton = form.querySelector("[data-submit-label]");
  if (submitButton) submitButton.textContent = `Update ${submitButton.dataset.entity}`;
  const helper = form.querySelector("[data-file-helper]");
  if (helper && data.fileName) helper.textContent = `Current file: ${data.fileName}`;
  if (helper && data.photoURL) helper.textContent = "Current image will be kept unless you upload a new one.";
  form.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function deleteDocument(collectionName, id, filePath, assetProvider) {
  if (!window.confirm("Delete this item permanently?")) return;
  await window.appFirebase.db.collection(collectionName).doc(id).delete();
  if (assetProvider === "cloudinary") {
    return;
  }
  if (filePath) {
    try {
      await window.appFirebase.storage.ref(filePath).delete();
    } catch (error) {
      console.warn("Storage cleanup failed:", error);
    }
  }
}

function attachAdminListActions() {
  document.body.addEventListener("click", async (event) => {
    const editButton = event.target.closest("[data-edit]");
    if (editButton) {
      const mode = editButton.dataset.mode;
      const id = editButton.dataset.edit;
      const item = appState[mode].find((entry) => entry.id === id);
      if (!item) return;
      const formMap = { team: "team-form", projects: "project-form", research: "research-form" };
      fillForm(formMap[mode], item, mode);
      return;
    }

    const deleteButton = event.target.closest("[data-delete]");
    if (deleteButton) {
      const mode = deleteButton.dataset.mode;
      const id = deleteButton.dataset.delete;
      const item = appState[mode].find((entry) => entry.id === id);
      if (!item) return;
      const collectionMap = { team: "team", projects: "projects", research: "research" };
      await deleteDocument(collectionMap[mode], id, item.filePath, item.assetProvider);
    }
  });
}

async function saveTeamMember(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const existing = appState.team.find((item) => item.id === appState.editing.team);
  const mobile = form.elements.namedItem("mobile").value.trim();
  const baseData = {
    name: form.elements.namedItem("name").value.trim(),
    email: form.elements.namedItem("email").value.trim().toLowerCase(),
    role: form.elements.namedItem("role").value.trim(),
    mobile,
    bio: form.elements.namedItem("bio").value.trim(),
    links: {
      whatsapp: form.elements.namedItem("whatsapp").value.trim() || (mobile ? `https://wa.me/${mobile.replace(/\D/g, "")}` : ""),
      facebook: form.elements.namedItem("facebook").value.trim(),
      linkedin: form.elements.namedItem("linkedin").value.trim(),
      github: form.elements.namedItem("github").value.trim(),
      twitter: form.elements.namedItem("twitter").value.trim(),
    },
    createdAt: existing?.createdAt || window.appFirebase.firebase.firestore.FieldValue.serverTimestamp(),
    updatedAt: window.appFirebase.firebase.firestore.FieldValue.serverTimestamp(),
  };

  if (!baseData.name || !baseData.role || !baseData.email) {
    setStatus("team-form-status", "Name, email, and role are required.", "error");
    return;
  }

  try {
    const photoUpload = await uploadFile(form.elements.namedItem("photo").files[0], "team");
    const data = {
      ...baseData,
      photoURL: photoUpload.downloadURL || existing?.photoURL || "",
      filePath: photoUpload.filePath || existing?.filePath || "",
      assetProvider: photoUpload.assetProvider || existing?.assetProvider || "",
    };

    if (appState.editing.team) {
      await window.appFirebase.db.collection("team").doc(appState.editing.team).set(data, { merge: true });
    } else {
      await window.appFirebase.db.collection("team").add(data);
    }
    resetForm("team-form", "team");
    setStatus("team-form-status", "Team member saved.", "success");
  } catch (error) {
    console.error("Error saving team member:", error);
    setStatus("team-form-status", `Unable to save team member. ${getReadableError(error)}`, "error");
  }
}

async function saveMemberProfile(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const existing = appState.team.find((item) => item.id === appState.editing.team);
  const mobile = form.elements.namedItem("mobile").value.trim();
  const baseData = {
    name: form.elements.namedItem("name").value.trim(),
    email: form.elements.namedItem("email").value.trim().toLowerCase(),
    role: form.elements.namedItem("role").value.trim(),
    mobile,
    bio: form.elements.namedItem("bio").value.trim(),
    links: {
      whatsapp: form.elements.namedItem("whatsapp").value.trim() || (mobile ? `https://wa.me/${mobile.replace(/\D/g, "")}` : ""),
      facebook: form.elements.namedItem("facebook").value.trim(),
      linkedin: form.elements.namedItem("linkedin").value.trim(),
      github: form.elements.namedItem("github").value.trim(),
      twitter: form.elements.namedItem("twitter").value.trim(),
    },
    createdAt: existing?.createdAt || window.appFirebase.firebase.firestore.FieldValue.serverTimestamp(),
    updatedAt: window.appFirebase.firebase.firestore.FieldValue.serverTimestamp(),
  };

  try {
    const photoUpload = await uploadFile(form.elements.namedItem("photo").files[0], "team");
    const data = {
      ...baseData,
      photoURL: photoUpload.downloadURL || existing?.photoURL || "",
      filePath: photoUpload.filePath || existing?.filePath || "",
      assetProvider: photoUpload.assetProvider || existing?.assetProvider || "",
    };
    await window.appFirebase.db.collection("team").doc(appState.editing.team).set(data, { merge: true });
    setStatus("member-form-status", "Profile updated successfully.", "success");
  } catch (error) {
    console.error("Error updating member profile:", error);
    setStatus("member-form-status", `Unable to update profile. ${getReadableError(error)}`, "error");
  }
}

async function saveProject(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const existing = appState.projects.find((item) => item.id === appState.editing.projects);
  const baseData = {
    title: form.elements.namedItem("title").value.trim(),
    summary: form.elements.namedItem("summary").value.trim(),
    stack: form.elements.namedItem("stack").value.trim(),
    externalURL: form.elements.namedItem("externalURL").value.trim(),
    createdAt: existing?.createdAt || window.appFirebase.firebase.firestore.FieldValue.serverTimestamp(),
    updatedAt: window.appFirebase.firebase.firestore.FieldValue.serverTimestamp(),
  };

  if (!baseData.title) {
    setStatus("project-form-status", "Project title is required.", "error");
    return;
  }

  try {
    const upload = await uploadFile(form.elements.namedItem("projectFile").files[0], "projects");
    const data = {
      ...baseData,
      fileName: upload.fileName || existing?.fileName || "",
      filePath: upload.filePath || existing?.filePath || "",
      downloadURL: upload.downloadURL || existing?.downloadURL || "",
      assetProvider: upload.assetProvider || existing?.assetProvider || "",
    };
    if (appState.editing.projects) {
      await window.appFirebase.db.collection("projects").doc(appState.editing.projects).set(data, { merge: true });
    } else {
      await window.appFirebase.db.collection("projects").add(data);
    }
    resetForm("project-form", "projects");
    setStatus("project-form-status", "Project saved.", "success");
  } catch (error) {
    console.error("Error saving project:", error);
    setStatus("project-form-status", `Unable to save project. ${getReadableError(error)}`, "error");
  }
}

async function saveResearch(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const existing = appState.research.find((item) => item.id === appState.editing.research);
  const baseData = {
    title: form.elements.namedItem("title").value.trim(),
    authors: form.elements.namedItem("authors").value.trim(),
    abstract: form.elements.namedItem("abstract").value.trim(),
    publishedAt: form.elements.namedItem("publishedAt").value.trim(),
    createdAt: existing?.createdAt || window.appFirebase.firebase.firestore.FieldValue.serverTimestamp(),
    updatedAt: window.appFirebase.firebase.firestore.FieldValue.serverTimestamp(),
  };

  if (!baseData.title) {
    setStatus("research-form-status", "Research title is required.", "error");
    return;
  }

  try {
    const upload = await uploadFile(form.elements.namedItem("paperFile").files[0], "research");
    const data = {
      ...baseData,
      fileName: upload.fileName || existing?.fileName || "",
      filePath: upload.filePath || existing?.filePath || "",
      downloadURL: upload.downloadURL || existing?.downloadURL || "",
      assetProvider: upload.assetProvider || existing?.assetProvider || "",
    };
    if (appState.editing.research) {
      await window.appFirebase.db.collection("research").doc(appState.editing.research).set(data, { merge: true });
    } else {
      await window.appFirebase.db.collection("research").add(data);
    }
    resetForm("research-form", "research");
    setStatus("research-form-status", "Research paper saved.", "success");
  } catch (error) {
    console.error("Error saving research paper:", error);
    setStatus("research-form-status", `Unable to save research paper. ${getReadableError(error)}`, "error");
  }
}

async function saveSiteContent(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const payload = {};
  Object.keys(defaultSiteContent).forEach((key) => {
    payload[key] = form.elements.namedItem(key).value.trim();
  });
  payload.updatedAt = window.appFirebase.firebase.firestore.FieldValue.serverTimestamp();

  try {
    await window.appFirebase.db.collection("siteContent").doc("homepage").set(payload, { merge: true });
    setStatus("site-form-status", "Page content saved.", "success");
  } catch (error) {
    console.error("Error saving page content:", error);
    setStatus("site-form-status", "Unable to save page content.", "error");
  }
}

function wireForms() {
  const contactForm = document.getElementById("contact-form");
  if (contactForm) contactForm.addEventListener("submit", saveContactMessage);

  const loginButton = document.getElementById("google-login");
  if (loginButton) {
    loginButton.addEventListener("click", async () => {
      setStatus("login-status", "Opening Google sign-in...", "info");
      try {
        await signInWithGoogle();
      } catch (error) {
        console.error("Login error:", error);
        setStatus("login-status", error.message || "Login failed.", "error");
      }
    });
  }

  const logoutButton = document.getElementById("logout-btn");
  if (logoutButton) logoutButton.addEventListener("click", logout);
  const memberForm = document.getElementById("member-profile-form");
  if (memberForm) memberForm.addEventListener("submit", saveMemberProfile);

  const teamForm = document.getElementById("team-form");
  if (teamForm) teamForm.addEventListener("submit", saveTeamMember);
  const projectForm = document.getElementById("project-form");
  if (projectForm) projectForm.addEventListener("submit", saveProject);
  const researchForm = document.getElementById("research-form");
  if (researchForm) researchForm.addEventListener("submit", saveResearch);
  const siteForm = document.getElementById("site-form");
  if (siteForm) siteForm.addEventListener("submit", saveSiteContent);

  document.querySelectorAll("[data-reset-form]").forEach((button) => {
    button.addEventListener("click", () => {
      const mode = button.dataset.resetForm;
      const formMap = { team: "team-form", projects: "project-form", research: "research-form", site: "site-form" };
      resetForm(formMap[mode], mode);
    });
  });
}

function initAnimations() {
  if (!window.gsap) return;
  gsap.from("[data-animate='hero']", { opacity: 0, y: 36, duration: 0.9, ease: "power3.out" });

  if (window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.utils.toArray(".reveal").forEach((section) => {
      gsap.from(section, { opacity: 0, y: 30, duration: 0.7, scrollTrigger: { trigger: section, start: "top 85%" } });
    });
  }
}

function initSubscriptions() {
  if (!isPublicPage && !isAdminPage && !isMemberPage) return;

  window.appFirebase.db.collection("siteContent").doc("homepage").onSnapshot((doc) => {
    appState.siteContent = doc.exists ? doc.data() : {};
    renderSiteContent();
    fillSiteForm();
  }, (error) => console.error("Error loading site content:", error));

  subscribeCollection("team", "team", renderTeamCards, "updatedAt");
  subscribeCollection("projects", "projects", renderProjects, "updatedAt");
  subscribeCollection("research", "research", renderResearch, "updatedAt");
  if (isAdminPage) {
    subscribeCollection("contacts", "contacts", renderContacts, "createdAt");
    attachAdminListActions();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  showConfigWarning();
  listenForAuth();
  wireForms();
  initAnimations();
  initSubscriptions();
});
