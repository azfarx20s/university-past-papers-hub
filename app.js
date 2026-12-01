/**
 * app.js
 * Application Logic & Controller Layer for University Past Papers Hub
 * Implements role-based access (Student vs. Admin), persistent PDF uploads,
 * multi-criteria filtering, and Admin moderation (Approve, Reject, Remove).
 */

const STORAGE_KEY = "uos_past_papers_hub_v2";
const AUTH_SESSION_KEY = "uos_admin_authenticated";
const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB

// Admin Credentials
const ADMIN_CREDENTIALS = {
  username: "admin",
  password: "admin123"
};

// Application State
let papersList = [];
let isAdminLoggedIn = false;

// Cached DOM Elements
const elements = {
  tabButtons: document.querySelectorAll(".tab-btn"),
  viewSections: document.querySelectorAll(".view-section"),
  adminTabBtn: document.getElementById("adminTabBtn"),
  roleStatusPill: document.getElementById("roleStatusPill"),
  openLoginBtn: document.getElementById("openLoginBtn"),
  logoutBtn: document.getElementById("logoutBtn"),
  loginModal: document.getElementById("loginModal"),
  closeLoginBtn: document.getElementById("closeLoginBtn"),
  loginForm: document.getElementById("loginForm"),
  loginError: document.getElementById("loginError"),
  searchInput: document.getElementById("searchInput"),
  semesterFilter: document.getElementById("semesterFilter"),
  examTypeFilter: document.getElementById("examTypeFilter"),
  yearFilter: document.getElementById("yearFilter"),
  resetFiltersBtn: document.getElementById("resetFiltersBtn"),
  resultsCount: document.getElementById("resultsCount"),
  papersGrid: document.getElementById("papersGrid"),
  emptyState: document.getElementById("emptyState"),
  uploadForm: document.getElementById("uploadForm"),
  uploadError: document.getElementById("uploadError"),
  pendingBadge: document.getElementById("pendingBadge"),
  approvedCount: document.getElementById("approvedCount"),
  pendingCount: document.getElementById("pendingCount"),
  pendingList: document.getElementById("pendingList"),
  approvedAdminList: document.getElementById("approvedAdminList"),
  resetDemoBtn: document.getElementById("resetDemoBtn"),
  toastMessage: document.getElementById("toastMessage"),
  previewModal: document.getElementById("previewModal"),
  modalTitle: document.getElementById("modalTitle"),
  modalSubtitle: document.getElementById("modalSubtitle"),
  modalDownloadBtn: document.getElementById("modalDownloadBtn"),
  closeModalBtn: document.getElementById("closeModalBtn"),
  pdfFrame: document.getElementById("pdfFrame")
};

/**
 * Initializes the application on DOM load.
 */
function initApp() {
  isAdminLoggedIn = sessionStorage.getItem(AUTH_SESSION_KEY) === "true";
  loadPapersFromStorage();
  updateRoleUI();
  attachEventListeners();
  renderAllViews();
}

/**
 * Loads past papers from localStorage or falls back to INITIAL_PAPERS.
 */
function loadPapersFromStorage() {
  const savedData = localStorage.getItem(STORAGE_KEY);
  const rawPapers = savedData ? JSON.parse(savedData) : INITIAL_PAPERS;

  papersList = rawPapers.map((paper) => ({
    ...paper,
    pdfUrl: paper.pdfDataUrl || createSamplePdfUrl(paper)
  }));
}

/**
 * Saves current paper metadata and uploaded PDF data URLs to localStorage.
 */
function savePapersToStorage() {
  const serializablePapers = papersList.map(({ pdfUrl, ...rest }) => rest);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(serializablePapers));
}

/**
 * Updates navigation tabs, role badge, and views based on Student vs. Admin session.
 */
function updateRoleUI() {
  if (isAdminLoggedIn) {
    elements.adminTabBtn.classList.remove("hidden");
    elements.openLoginBtn.classList.add("hidden");
    elements.logoutBtn.classList.remove("hidden");
    elements.roleStatusPill.textContent = "Role: Admin";
    elements.roleStatusPill.classList.add("admin-active");
  } else {
    elements.adminTabBtn.classList.add("hidden");
    elements.openLoginBtn.classList.remove("hidden");
    elements.logoutBtn.classList.add("hidden");
    elements.roleStatusPill.textContent = "Role: Student";
    elements.roleStatusPill.classList.remove("admin-active");
    switchTab("browseView");
  }
  renderAllViews();
}

/**
 * Binds all UI event listeners cleanly in one place.
 */
function attachEventListeners() {
  elements.tabButtons.forEach((button) => {
    button.addEventListener("click", () => switchTab(button.dataset.tab));
  });

  // Authentication handlers
  elements.openLoginBtn.addEventListener("click", () => {
    elements.loginError.classList.add("hidden");
    elements.loginForm.reset();
    elements.loginModal.classList.remove("hidden");
  });

  elements.closeLoginBtn.addEventListener("click", () => {
    elements.loginModal.classList.add("hidden");
  });

  elements.loginForm.addEventListener("submit", handleAdminLogin);
  elements.logoutBtn.addEventListener("click", handleAdminLogout);

  // Search and filter inputs
  elements.searchInput.addEventListener("input", renderApprovedPapers);
  elements.semesterFilter.addEventListener("change", renderApprovedPapers);
  elements.examTypeFilter.addEventListener("change", renderApprovedPapers);
  elements.yearFilter.addEventListener("change", renderApprovedPapers);
  elements.resetFiltersBtn.addEventListener("click", resetSearchFilters);

  // Upload form submission
  elements.uploadForm.addEventListener("submit", handlePaperUpload);

  // Admin demo reset
  elements.resetDemoBtn.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    loadPapersFromStorage();
    renderAllViews();
    showToast("Demo repository restored to initial state.");
  });

  // Preview Modal close handlers
  elements.closeModalBtn.addEventListener("click", closePreviewModal);
  elements.previewModal.addEventListener("click", (event) => {
    if (event.target === elements.previewModal) closePreviewModal();
  });
}

/**
 * Authenticates Admin credentials and unlocks the moderation panel.
 * @param {Event} event - Login form submit event
 */
function handleAdminLogin(event) {
  event.preventDefault();
  const username = document.getElementById("adminUsername").value.trim();
  const password = document.getElementById("adminPassword").value;

  if (username === ADMIN_CREDENTIALS.username && password === ADMIN_CREDENTIALS.password) {
    isAdminLoggedIn = true;
    sessionStorage.setItem(AUTH_SESSION_KEY, "true");
    elements.loginModal.classList.add("hidden");
    updateRoleUI();
    switchTab("adminView");
    showToast("Logged in as Administrator.");
  } else {
    elements.loginError.textContent = "Invalid username or password. Try admin / admin123.";
    elements.loginError.classList.remove("hidden");
  }
}

/**
 * Logs out the Administrator and returns to Student view.
 */
function handleAdminLogout() {
  isAdminLoggedIn = false;
  sessionStorage.removeItem(AUTH_SESSION_KEY);
  updateRoleUI();
  showToast("Logged out. Switched back to Student view.");
}

/**
 * Switches between Browse, Upload, and Admin views.
 * @param {string} targetViewId - ID of the section to activate
 */
function switchTab(targetViewId) {
  if (targetViewId === "adminView" && !isAdminLoggedIn) {
    elements.loginModal.classList.remove("hidden");
    return;
  }

  elements.tabButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === targetViewId);
  });

  elements.viewSections.forEach((section) => {
    section.classList.toggle("active", section.id === targetViewId);
  });
}

/**
 * Re-renders both the student browse grid and the admin moderation lists.
 */
function renderAllViews() {
  renderApprovedPapers();
  renderAdminDashboard();
}

/**
 * Filters and renders approved past papers on the main student page.
 */
function renderApprovedPapers() {
  const query = elements.searchInput.value.trim().toLowerCase();
  const semester = elements.semesterFilter.value;
  const examType = elements.examTypeFilter.value;
  const year = elements.yearFilter.value;

  const filteredPapers = papersList.filter((paper) => {
    if (paper.status !== "approved") return false;

    const matchesSearch =
      paper.courseTitle.toLowerCase().includes(query) ||
      paper.courseCode.toLowerCase().includes(query) ||
      paper.department.toLowerCase().includes(query);

    const matchesSemester = semester === "all" || paper.semester === semester;
    const matchesExamType = examType === "all" || paper.examType === examType;
    const matchesYear = year === "all" || paper.year === year;

    return matchesSearch && matchesSemester && matchesExamType && matchesYear;
  });

  elements.resultsCount.textContent = `Showing ${filteredPapers.length} verified paper${
    filteredPapers.length === 1 ? "" : "s"
  }`;

  if (filteredPapers.length === 0) {
    elements.papersGrid.innerHTML = "";
    elements.emptyState.classList.remove("hidden");
    return;
  }

  elements.emptyState.classList.add("hidden");
  elements.papersGrid.innerHTML = filteredPapers
    .map((paper) => createPaperCardMarkup(paper))
    .join("");
}

/**
 * Builds HTML markup for an individual past paper card.
 * Includes a Remove button exclusively when logged in as Admin.
 * @param {Object} paper - Approved paper object
 * @returns {string} HTML string
 */
function createPaperCardMarkup(paper) {
  const fileName = `${paper.courseCode}_${paper.examType}_${paper.year}.pdf`;
  const adminRemoveBtn = isAdminLoggedIn
    ? `<button type="button" class="btn btn-danger btn-sm" style="grid-column: span 2;" onclick="deletePaper('${paper.id}')">Remove Paper</button>`
    : "";

  return `
    <article class="paper-card">
      <div>
        <div class="card-top">
          <span class="course-code">${escapeHtml(paper.courseCode)}</span>
          <span class="exam-pill pill-${escapeHtml(paper.examType)}">${escapeHtml(paper.examType)}</span>
        </div>
        <h3 class="paper-title">${escapeHtml(paper.courseTitle)}</h3>
        <div class="paper-meta">
          <span>${escapeHtml(paper.department)} • ${escapeHtml(paper.semester)} Semester</span>
          <span>Exam Year: <strong>${escapeHtml(paper.year)}</strong></span>
          <span>Shared by: ${escapeHtml(paper.uploadedBy)}</span>
        </div>
      </div>

      <div class="card-actions">
        <button type="button" class="btn btn-secondary btn-sm" onclick="openPreviewModal('${paper.id}')">
          Preview PDF
        </button>
        <a href="${paper.pdfUrl}" download="${escapeHtml(fileName)}" class="btn btn-primary btn-sm">
          Download
        </a>
        ${adminRemoveBtn}
      </div>
    </article>
  `;
}

/**
 * Resets all search and dropdown filters to default values.
 */
function resetSearchFilters() {
  elements.searchInput.value = "";
  elements.semesterFilter.value = "all";
  elements.examTypeFilter.value = "all";
  elements.yearFilter.value = "all";
  renderApprovedPapers();
}

/**
 * Validates and reads a real PDF file upload as a persistent Data URL.
 * @param {Event} event - Form submit event
 */
function handlePaperUpload(event) {
  event.preventDefault();
  elements.uploadError.classList.add("hidden");

  const courseTitle = document.getElementById("courseTitle").value.trim();
  const courseCode = document.getElementById("courseCode").value.trim().toUpperCase();
  const department = document.getElementById("departmentInput").value;
  const semester = document.getElementById("semesterInput").value;
  const examType = document.getElementById("examTypeInput").value;
  const year = document.getElementById("yearInput").value;
  const uploadedBy = document.getElementById("uploaderName").value.trim();
  const fileInput = document.getElementById("pdfFileInput");
  const selectedFile = fileInput.files[0];

  if (!courseTitle || !courseCode || !uploadedBy || !selectedFile) {
    showUploadError("Please fill in all required fields and attach a PDF file.");
    return;
  }

  const isPdf =
    selectedFile.type === "application/pdf" ||
    selectedFile.name.toLowerCase().endsWith(".pdf");

  if (!isPdf) {
    showUploadError("Invalid file format. Only PDF (.pdf) documents are allowed.");
    return;
  }

  if (selectedFile.size > MAX_FILE_SIZE_BYTES) {
    showUploadError("File exceeds the 4 MB size limit.");
    return;
  }

  const reader = new FileReader();
  reader.onload = function (loadEvent) {
    const pdfDataUrl = loadEvent.target.result;

    const newPaper = {
      id: "paper-" + Date.now(),
      courseCode,
      courseTitle,
      department,
      semester,
      examType,
      year,
      uploadedBy,
      status: "pending",
      pdfDataUrl,
      pdfUrl: pdfDataUrl
    };

    papersList.unshift(newPaper);
    savePapersToStorage();
    renderAllViews();

    elements.uploadForm.reset();
    switchTab("browseView");
    showToast("PDF submitted! An Administrator must log in to approve it.");
  };

  reader.readAsDataURL(selectedFile);
}

/**
 * Displays validation error message inside the upload form.
 * @param {string} message - Validation error text
 */
function showUploadError(message) {
  elements.uploadError.textContent = message;
  elements.uploadError.classList.remove("hidden");
}

/**
 * Renders the Admin moderation dashboard (both Pending Queue and Published Papers).
 */
function renderAdminDashboard() {
  const approvedPapers = papersList.filter((p) => p.status === "approved");
  const pendingPapers = papersList.filter((p) => p.status === "pending");

  elements.approvedCount.textContent = approvedPapers.length;
  elements.pendingCount.textContent = pendingPapers.length;
  elements.pendingBadge.textContent = pendingPapers.length;

  // 1. Render Pending Submissions Queue
  if (pendingPapers.length === 0) {
    elements.pendingList.innerHTML = `
      <div class="empty-state">
        <h3>All caught up!</h3>
        <p>No pending past papers waiting for review.</p>
      </div>
    `;
  } else {
    elements.pendingList.innerHTML = pendingPapers
      .map(
        (paper) => `
        <div class="pending-item">
          <div>
            <strong>${escapeHtml(paper.courseCode)} — ${escapeHtml(paper.courseTitle)}</strong>
            <div class="paper-meta">
              <span>${escapeHtml(paper.department)} • ${escapeHtml(paper.semester)} Semester • ${escapeHtml(paper.examType)} (${escapeHtml(paper.year)})</span>
              <span>Submitted by: ${escapeHtml(paper.uploadedBy)}</span>
            </div>
          </div>
          <div class="pending-actions">
            <button type="button" class="btn btn-secondary btn-sm" onclick="openPreviewModal('${paper.id}')">
              Inspect PDF
            </button>
            <button type="button" class="btn btn-success btn-sm" onclick="approvePaper('${paper.id}')">
              Approve
            </button>
            <button type="button" class="btn btn-danger btn-sm" onclick="rejectPaper('${paper.id}')">
              Reject
            </button>
          </div>
        </div>
      `
      )
      .join("");
  }

  // 2. Render Published Papers List for Admin Removal
  if (!elements.approvedAdminList) return;

  if (approvedPapers.length === 0) {
    elements.approvedAdminList.innerHTML = `
      <div class="empty-state">
        <h3>No published papers</h3>
        <p>Approved past papers will appear here for management.</p>
      </div>
    `;
  } else {
    elements.approvedAdminList.innerHTML = approvedPapers
      .map(
        (paper) => `
        <div class="pending-item">
          <div>
            <strong>${escapeHtml(paper.courseCode)} — ${escapeHtml(paper.courseTitle)}</strong>
            <div class="paper-meta">
              <span>${escapeHtml(paper.department)} • ${escapeHtml(paper.semester)} Semester • ${escapeHtml(paper.examType)} (${escapeHtml(paper.year)})</span>
              <span>Uploaded by: ${escapeHtml(paper.uploadedBy)}</span>
            </div>
          </div>
          <div class="pending-actions">
            <button type="button" class="btn btn-secondary btn-sm" onclick="openPreviewModal('${paper.id}')">
              Preview
            </button>
            <button type="button" class="btn btn-danger btn-sm" onclick="deletePaper('${paper.id}')">
              Remove Paper
            </button>
          </div>
        </div>
      `
      )
      .join("");
  }
}

/**
 * Approves a pending past paper so it becomes publicly visible.
 * @param {string} paperId - Unique paper identifier
 */
function approvePaper(paperId) {
  if (!isAdminLoggedIn) return;
  const paper = papersList.find((item) => item.id === paperId);
  if (!paper) return;

  paper.status = "approved";
  savePapersToStorage();
  renderAllViews();
  showToast(`Approved "${paper.courseTitle}" (${paper.examType} ${paper.year}).`);
}

/**
 * Rejects and removes a pending submission.
 * @param {string} paperId - Unique paper identifier
 */
function rejectPaper(paperId) {
  if (!isAdminLoggedIn) return;
  papersList = papersList.filter((item) => item.id !== paperId);
  savePapersToStorage();
  renderAllViews();
  showToast("Submission rejected and removed from queue.");
}

/**
 * Permanently removes an already published past paper (Admin only).
 * @param {string} paperId - Unique paper identifier
 */
function deletePaper(paperId) {
  if (!isAdminLoggedIn) return;
  const paper = papersList.find((item) => item.id === paperId);
  if (!paper) return;

  const confirmed = confirm(`Are you sure you want to remove "${paper.courseCode} - ${paper.courseTitle}"?`);
  if (!confirmed) return;

  papersList = papersList.filter((item) => item.id !== paperId);
  savePapersToStorage();
  renderAllViews();
  showToast(`Removed "${paper.courseTitle}" from the repository.`);
}

/**
 * Opens the in-browser PDF preview modal for a selected paper.
 * @param {string} paperId - Unique paper identifier
 */
function openPreviewModal(paperId) {
  const paper = papersList.find((item) => item.id === paperId);
  if (!paper) return;

  const fileName = `${paper.courseCode}_${paper.examType}_${paper.year}.pdf`;
  elements.modalTitle.textContent = `${paper.courseCode}: ${paper.courseTitle}`;
  elements.modalSubtitle.textContent = `${paper.department} • ${paper.semester} Semester • ${paper.examType} (${paper.year})`;
  elements.modalDownloadBtn.href = paper.pdfUrl;
  elements.modalDownloadBtn.setAttribute("download", fileName);
  elements.pdfFrame.src = paper.pdfUrl;

  elements.previewModal.classList.remove("hidden");
}

/**
 * Closes the PDF preview modal.
 */
function closePreviewModal() {
  elements.previewModal.classList.add("hidden");
  elements.pdfFrame.src = "";
}

/**
 * Shows a temporary confirmation message at the top of the screen.
 * @param {string} message - Notification text
 */
function showToast(message) {
  elements.toastMessage.textContent = message;
  elements.toastMessage.classList.remove("hidden");

  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    elements.toastMessage.classList.add("hidden");
  }, 3500);
}

/**
 * Sanitizes text to prevent HTML injection when rendering user inputs.
 * @param {string} str - Raw string input
 * @returns {string} Escaped safe string
 */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

document.addEventListener("DOMContentLoaded", initApp);