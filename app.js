/**
 * app.js
 * Application Logic & Controller Layer for University Past Papers Hub
 * Implements modular functions for filtering, uploading, PDF previewing, and admin moderation.
 */

const STORAGE_KEY = "uos_past_papers_hub_v1";
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

// Application State
let papersList = [];

// Cached DOM Elements
const elements = {
  tabButtons: document.querySelectorAll(".tab-btn"),
  viewSections: document.querySelectorAll(".view-section"),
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
  loadPapersFromStorage();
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
    pdfUrl: paper.pdfUrl || createSamplePdfUrl(paper)
  }));
}

/**
 * Saves current paper metadata to localStorage.
 */
function savePapersToStorage() {
  const serializablePapers = papersList.map(({ pdfUrl, ...metadata }) => metadata);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(serializablePapers));
}

/**
 * Binds all UI event listeners cleanly in one place.
 */
function attachEventListeners() {
  // Navigation tabs
  elements.tabButtons.forEach((button) => {
    button.addEventListener("click", () => switchTab(button.dataset.tab));
  });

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

  // Modal close handlers
  elements.closeModalBtn.addEventListener("click", closePreviewModal);
  elements.previewModal.addEventListener("click", (event) => {
    if (event.target === elements.previewModal) {
      closePreviewModal();
    }
  });
}

/**
 * Switches between Browse, Upload, and Admin views.
 * @param {string} targetViewId - ID of the section to activate
 */
function switchTab(targetViewId) {
  elements.tabButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === targetViewId);
  });

  elements.viewSections.forEach((section) => {
    section.classList.toggle("active", section.id === targetViewId);
  });
}

/**
 * Re-renders both the student browse grid and the admin moderation list.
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
 * @param {Object} paper - Approved paper object
 * @returns {string} HTML string
 */
function createPaperCardMarkup(paper) {
  const fileName = `${paper.courseCode}_${paper.examType}_${paper.year}.pdf`;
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
 * Validates and processes a new past paper PDF upload.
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

  // Input Validation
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
    showUploadError("File exceeds the 10 MB size limit.");
    return;
  }

  // Create new paper record in Pending state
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
    pdfUrl: URL.createObjectURL(selectedFile)
  };

  papersList.unshift(newPaper);
  savePapersToStorage();
  renderAllViews();

  elements.uploadForm.reset();
  switchTab("adminView");
  showToast("Paper uploaded! It is now waiting for Admin approval.");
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
 * Renders the Admin moderation dashboard and pending queue.
 */
function renderAdminDashboard() {
  const approvedPapers = papersList.filter((p) => p.status === "approved");
  const pendingPapers = papersList.filter((p) => p.status === "pending");

  elements.approvedCount.textContent = approvedPapers.length;
  elements.pendingCount.textContent = pendingPapers.length;
  elements.pendingBadge.textContent = pendingPapers.length;

  if (pendingPapers.length === 0) {
    elements.pendingList.innerHTML = `
      <div class="empty-state">
        <h3>All caught up!</h3>
        <p>No pending past papers waiting for review.</p>
      </div>
    `;
    return;
  }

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

/**
 * Approves a pending past paper so it becomes publicly visible.
 * @param {string} paperId - Unique paper identifier
 */
function approvePaper(paperId) {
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
  papersList = papersList.filter((item) => item.id !== paperId);
  savePapersToStorage();
  renderAllViews();
  showToast("Submission rejected and removed from queue.");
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

// Start the application
document.addEventListener("DOMContentLoaded", initApp);