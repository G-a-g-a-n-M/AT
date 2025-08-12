// subjects (original list minus "Opthal")
const subjects = [
  "Anaesthesia", "Dermatology", "ENT", "Medicine", "OBG",
  "Ophthalmology", "Orthopedics", "Pediatrics",
  "Psychiatry", "Radiology", "Surgery"
];

// localStorage keys for redundancy
const STORAGE_KEY = "attendanceLogs_v2";
const BACKUP_KEY = "attendanceLogs_backup";
const TEMP_KEY = "attendanceLogs_temp";

// Enhanced data loading with backup recovery
function loadLogs() {
  try {
    // Try to load main data
    let data = localStorage.getItem(STORAGE_KEY);
    if (data) {
      return JSON.parse(data);
    }
    
    // If main data fails, try backup
    data = localStorage.getItem(BACKUP_KEY);
    if (data) {
      console.log("Restored from backup storage");
      return JSON.parse(data);
    }
    
    // If both fail, return empty object
    return {};
  } catch (error) {
    console.error("Error loading data:", error);
    
    // Try backup if main parsing failed
    try {
      const backupData = localStorage.getItem(BACKUP_KEY);
      if (backupData) {
        console.log("Main data corrupted, restored from backup");
        return JSON.parse(backupData);
      }
    } catch (backupError) {
      console.error("Backup data also corrupted:", backupError);
    }
    
    return {};
  }
}

// load or init logs with enhanced safety
let logs = loadLogs();
subjects.forEach(s => { if (!logs[s]) logs[s] = []; });

// DOM refs
const subjectsContainer = document.getElementById("subjectsContainer");
const monthButtons = document.querySelectorAll(".month-btn");
const topDateEl = document.getElementById("topDate");
const modal = document.getElementById("logModal");
const modalTitle = document.getElementById("modalTitle");
const modalBody = document.getElementById("modalBody");
const modalCloseBtn = document.getElementById("modalCloseBtn");

let currentMonthKey = null;
let lastOpenedSubject = null;

function formatDate(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-");
  return `${d}-${m}-${y}`;
}

(function setTopDate() {
  const now = new Date();
  const weekday = now.toLocaleString("default", { weekday: "long" });
  const day = now.getDate();
  const month = now.toLocaleString("default", { month: "long" });
  const year = now.getFullYear();
  topDateEl.innerHTML = `${weekday}, ${day} ${month} ${year}`;
})();

(function buildSubjectsUI() {
  const today = new Date().toISOString().split("T")[0];

  subjects.forEach(sub => {
    const card = document.createElement("div");
    card.className = "subject";

    const title = document.createElement("h3");
    title.textContent = sub;
    card.appendChild(title);

    const attendedRow = createFlexRow("Attended:", `${sub}-attended`);
    const missedRow = createFlexRow("Missed:", `${sub}-missed`);
    const totalRow = createFlexRow("Total:", `${sub}-total`);
    const scoreRow = createFlexRow("Score:", `${sub}-score`);
    card.appendChild(attendedRow);
    card.appendChild(missedRow);
    card.appendChild(totalRow);
    card.appendChild(scoreRow);

    const dateInput = document.createElement("input");
    dateInput.type = "date";
    dateInput.id = `${sub}-date`;
    dateInput.value = today;
    card.appendChild(dateInput);

    const attendBtn = document.createElement("button");
    attendBtn.className = "attend-btn";
    attendBtn.textContent = "Attended";
    attendBtn.addEventListener("click", () => markAttendance(sub, "attended"));

    const missBtn = document.createElement("button");
    missBtn.className = "miss-btn";
    missBtn.textContent = "Missed";
    missBtn.addEventListener("click", () => markAttendance(sub, "missed"));

    card.appendChild(attendBtn);
    card.appendChild(missBtn);

    subjectsContainer.appendChild(card);
  });
})();

function createFlexRow(leftText, rightId) {
  const row = document.createElement("div");
  row.className = "flex";
  const left = document.createElement("span");
  left.textContent = leftText;
  const right = document.createElement("span");
  right.id = rightId;
  right.textContent = "0";
  row.appendChild(left);
  row.appendChild(right);
  return row;
}

// Enhanced save function with multiple backups and validation
function saveLogs() {
  try {
    // Validate data before saving
    if (!logs || typeof logs !== 'object') {
      console.error("Invalid logs data, not saving");
      return false;
    }
    
    // Create backup of current data before overwriting
    const currentData = localStorage.getItem(STORAGE_KEY);
    if (currentData) {
      localStorage.setItem(BACKUP_KEY, currentData);
    }
    
    const dataString = JSON.stringify(logs);
    
    // Save to temporary location first
    localStorage.setItem(TEMP_KEY, dataString);
    
    // Test if temp save worked
    const tempTest = localStorage.getItem(TEMP_KEY);
    if (tempTest !== dataString) {
      console.error("Temporary save failed");
      return false;
    }
    
    // If temp save successful, save to main location
    localStorage.setItem(STORAGE_KEY, dataString);
    
    // Verify main save worked
    const mainTest = localStorage.getItem(STORAGE_KEY);
    if (mainTest !== dataString) {
      console.error("Main save failed");
      return false;
    }
    
    // Clean up temp data
    localStorage.removeItem(TEMP_KEY);
    
    console.log("Data saved successfully");
    return true;
    
  } catch (error) {
    console.error("Error saving data:", error);
    alert("Warning: Failed to save data. Your changes might not be preserved.");
    return false;
  }
}

function calcStats(logArr) {
  const attended = logArr.filter(l => l.status === "attended").length;
  const missed = logArr.filter(l => l.status === "missed").length;
  const total = attended + missed;
  const score = total > 0 ? Math.round((attended / total) * 100) : 0;
  return { attended, missed, total, score };
}

// Enhanced attendance marking with validation
function markAttendance(subject, status) {
  const dateInput = document.getElementById(`${subject}-date`).value;
  if (!dateInput) {
    alert("Please choose a date first.");
    return;
  }
  
  // Validate subject exists
  if (!subjects.includes(subject)) {
    console.error("Invalid subject:", subject);
    return;
  }
  
  // Validate status
  if (!["attended", "missed"].includes(status)) {
    console.error("Invalid status:", status);
    return;
  }
  
  const monthKey = dateInput.slice(0, 7); 
  const id = Date.now().toString() + Math.random().toString(36).slice(2); // unique id
  
  const newEntry = { id, date: dateInput, status, monthKey };
  
  // Ensure subject array exists
  if (!logs[subject]) {
    logs[subject] = [];
  }
  
  logs[subject].push(newEntry);
  
  // Save with validation
  const saveSuccess = saveLogs();
  if (!saveSuccess) {
    // Rollback the change if save failed
    logs[subject].pop();
    alert("Failed to save attendance. Please try again.");
    return;
  }
  
  updateUI();
  updateMonthButtons();
  
  console.log("Attendance marked:", subject, status, dateInput);
}

// Enhanced remove function with validation and rollback
function removeAttendance(subject, id) {
  // Validate inputs
  if (!subject || !id) {
    console.error("Invalid subject or id for removal");
    return;
  }
  
  if (!logs[subject]) {
    console.error("Subject not found:", subject);
    return;
  }
  
  // Store original data for rollback
  const originalData = [...logs[subject]];
  const originalLength = logs[subject].length;
  
  // Find and remove only the specific entry with matching id
  logs[subject] = logs[subject].filter(e => e.id !== id);
  
  // Check if anything was actually removed
  if (logs[subject].length === originalLength) {
    console.log("No entry found with ID:", id);
    return;
  }
  
  // Save with validation
  const saveSuccess = saveLogs();
  if (!saveSuccess) {
    // Rollback the change if save failed
    logs[subject] = originalData;
    alert("Failed to remove entry. Please try again.");
    return;
  }
  
  updateUI();
  updateMonthButtons();
  
  console.log("Entry removed successfully:", subject, id);
  
  // Refresh the current modal view
  if (currentMonthKey) {
    // If we're in a month view, check if we're viewing a specific subject
    const currentTitle = modalTitle.textContent;
    if (currentTitle.includes(subject) && currentTitle.includes("-")) {
      // We're viewing a specific subject in a month
      showMonthSubjectDetails(subject, currentMonthKey);
    } else {
      // We're viewing the general month overview
      openMonthModal(currentMonthKey.slice(5));
    }
  } else if (lastOpenedSubject) {
    // We're viewing a subject's full history
    openSubjectModal(lastOpenedSubject);
  } else {
    closeModal();
  }
}

function updateUI() {
  let totalAttended = 0, totalMissed = 0;

  subjects.forEach(sub => {
    const stats = calcStats(logs[sub]);
    document.getElementById(`${sub}-attended`).textContent = stats.attended;
    document.getElementById(`${sub}-missed`).textContent = stats.missed;
    document.getElementById(`${sub}-total`).textContent = stats.total;
    document.getElementById(`${sub}-score`).textContent = stats.score + "%";

    totalAttended += stats.attended;
    totalMissed += stats.missed;
  });

  const totalClasses = totalAttended + totalMissed;
  const rate = totalClasses > 0 ? Math.round((totalAttended / totalClasses) * 100) : 0;

  document.getElementById("totalAttended").textContent = totalAttended;
  document.getElementById("totalMissed").textContent = totalMissed;
  document.getElementById("totalClasses").textContent = totalClasses;
  document.getElementById("attendanceRate").textContent = rate + "%";
}

function updateMonthButtons() {
  const currentYear = new Date().getFullYear().toString();
  const monthly = {};
  subjects.forEach(sub => {
    logs[sub].forEach(e => {
      if (!e.monthKey || !e.monthKey.startsWith(currentYear)) return;
      const mm = e.monthKey.slice(5, 7);
      if (!monthly[mm]) monthly[mm] = { attended: 0, missed: 0 };
      if (e.status === "attended") monthly[mm].attended++;
      else monthly[mm].missed++;
    });
  });

  monthButtons.forEach(btn => {
    const mm = btn.getAttribute("data-month");
    btn.classList.remove("green", "orange", "red", "empty");
    const data = monthly[mm];
    if (!data) {
      btn.classList.add("empty");
      btn.title = `No data for ${btn.textContent} ${currentYear}`;
    } else {
      const att = data.attended;
      const mis = data.missed;
      const tot = att + mis;
      const rate = tot > 0 ? Math.round((att / tot) * 100) : 0;
      btn.title = `${att} attended • ${mis} missed • ${rate}% (${currentYear})`;
      if (rate >= 75) btn.classList.add("green");
      else if (rate >= 50) btn.classList.add("orange");
      else btn.classList.add("red");
    }
  });
}

function openSubjectModal(subject) {
  currentMonthKey = null;
  lastOpenedSubject = subject;
  modalTitle.textContent = `${subject} - Attendance History`;
  showSubjectEntries(subject);
  modal.style.display = "block";
}

function showSubjectEntries(subject) {
  const entries = (logs[subject] || []).slice().sort((a,b) => new Date(b.date) - new Date(a.date));
  modalBody.innerHTML = "";
  if (entries.length === 0) {
    modalBody.textContent = "No entries yet.";
    return;
  }
  entries.forEach(e => {
    const row = document.createElement("div");
    row.className = "entry";
    const left = document.createElement("div");
    left.className = "entry-left";
    const badge = document.createElement("span");
    badge.className = "subject-badge";
    badge.textContent = subject;
    const txt = document.createElement("div");
    txt.textContent = `${formatDate(e.date)} • ${e.status}`;
    left.appendChild(badge);
    left.appendChild(txt);

    const right = document.createElement("div");
    const rm = document.createElement("button");
    rm.className = "remove-btn";
    rm.textContent = "Remove";
    rm.addEventListener("click", () => removeAttendance(subject, e.id)); // FIX: remove by id
    right.appendChild(rm);

    row.appendChild(left);
    row.appendChild(right);
    modalBody.appendChild(row);
  });
}

function openMonthModal(monthKeyShort) {
  const year = new Date().getFullYear().toString();
  const monthKey = `${year}-${monthKeyShort}`;
  currentMonthKey = monthKey;
  lastOpenedSubject = null;

  const monthName = new Date(`${monthKey}-01`).toLocaleString("default", { month: "long", year: "numeric" });
  modalTitle.textContent = `${monthName} - All Subjects`;

  // Show subjects with their stats for this month
  const monthlySubjectStats = {};
  subjects.forEach(sub => {
    const monthEntries = (logs[sub] || []).filter(e => 
      (e.monthKey || e.date.slice(0, 7)) === monthKey
    );
    const stats = calcStats(monthEntries);
    monthlySubjectStats[sub] = { ...stats, entries: monthEntries };
  });

  modalBody.innerHTML = "";

  // Calculate overall month stats
  let totalAtt = 0, totalMis = 0;
  Object.values(monthlySubjectStats).forEach(stats => {
    totalAtt += stats.attended;
    totalMis += stats.missed;
  });
  const tot = totalAtt + totalMis;
  const rate = tot > 0 ? Math.round((totalAtt / tot) * 100) : 0;

  const summary = document.createElement("div");
  summary.innerHTML = `<div class="flex"><span>Total Attended:</span><span>${totalAtt}</span></div>
                       <div class="flex"><span>Total Missed:</span><span>${totalMis}</span></div>
                       <div class="flex"><span>Total Classes:</span><span>${tot}</span></div>
                       <div class="flex"><span>Attendance Rate:</span><span>${rate}%</span></div>
                       <hr/>`;
  modalBody.appendChild(summary);

  if (tot === 0) {
    modalBody.appendChild(document.createTextNode("No entries for this month."));
  } else {
    const subjectsTitle = document.createElement("h4");
    subjectsTitle.textContent = "Click on any subject to view details:";
    modalBody.appendChild(subjectsTitle);

    const subjectsGrid = document.createElement("div");
    subjectsGrid.className = "subjects-grid";

    subjects.forEach(sub => {
      const stats = monthlySubjectStats[sub];
      if (stats.total > 0) {
        const subBtn = document.createElement("button");
        subBtn.className = "subject-btn";
        subBtn.textContent = `${sub} (${stats.score}%)`;
        subBtn.addEventListener("click", () => showMonthSubjectDetails(sub, monthKey));
        subjectsGrid.appendChild(subBtn);
      }
    });

    modalBody.appendChild(subjectsGrid);
  }

  modal.style.display = "block";
}

function showMonthSubjectDetails(subject, monthKey) {
  modalTitle.textContent = `${subject} - ${new Date(monthKey + '-01').toLocaleString("default", { month: "long", year: "numeric" })}`;
  
  const entries = (logs[subject] || []).filter(e => 
    (e.monthKey || e.date.slice(0, 7)) === monthKey
  ).sort((a,b) => new Date(b.date) - new Date(a.date));

  modalBody.innerHTML = "";

  if (entries.length === 0) {
    modalBody.textContent = "No entries for this subject in this month.";
    return;
  }

  const stats = calcStats(entries);
  const summary = document.createElement("div");
  summary.innerHTML = `<div class="flex"><span>Attended:</span><span>${stats.attended}</span></div>
                       <div class="flex"><span>Missed:</span><span>${stats.missed}</span></div>
                       <div class="flex"><span>Total:</span><span>${stats.total}</span></div>
                       <div class="flex"><span>Score:</span><span>${stats.score}%</span></div>
                       <hr/>`;
  modalBody.appendChild(summary);

  entries.forEach(e => {
    const row = document.createElement("div");
    row.className = "entry";
    const left = document.createElement("div");
    left.className = "entry-left";
    const badge = document.createElement("span");
    badge.className = "subject-badge";
    badge.textContent = subject;
    const txt = document.createElement("div");
    txt.textContent = `${formatDate(e.date)} • ${e.status}`;
    left.appendChild(badge);
    left.appendChild(txt);

    const right = document.createElement("div");
    const rm = document.createElement("button");
    rm.className = "remove-btn";
    rm.textContent = "Remove";
    rm.addEventListener("click", () => removeAttendance(subject, e.id));
    right.appendChild(rm);

    row.appendChild(left);
    row.appendChild(right);
    modalBody.appendChild(row);
  });
}

modalCloseBtn.addEventListener("click", closeModal);
window.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });
function closeModal() {
  modal.style.display = "none";
  currentMonthKey = null;
  lastOpenedSubject = null;
  modalBody.innerHTML = "";
}

monthButtons.forEach(b => {
  b.addEventListener("click", () => {
    const mm = b.getAttribute("data-month");
    openMonthModal(mm);
  });
});

// Auto-save functionality and periodic backups
function setupAutoSave() {
  // Save data when page is about to be closed/refreshed
  window.addEventListener('beforeunload', function(e) {
    saveLogs();
    console.log("Data saved before page unload");
  });
  
  // Save data when page becomes hidden (mobile browser minimized)
  document.addEventListener('visibilitychange', function() {
    if (document.hidden) {
      saveLogs();
      console.log("Data saved on visibility change");
    }
  });
  
  // Save data when window loses focus
  window.addEventListener('blur', function() {
    saveLogs();
    console.log("Data saved on window blur");
  });
  
  // Periodic auto-save every 2 minutes
  setInterval(function() {
    saveLogs();
    console.log("Periodic auto-save completed");
  }, 120000); // 2 minutes
}

// Data integrity check on startup
function validateDataIntegrity() {
  let issuesFound = false;
  
  subjects.forEach(subject => {
    if (!logs[subject]) {
      logs[subject] = [];
      issuesFound = true;
      console.log("Fixed missing subject array:", subject);
    }
    
    // Check for entries without required fields
    logs[subject] = logs[subject].filter(entry => {
      if (!entry.id || !entry.date || !entry.status) {
        console.warn("Removed corrupted entry:", entry);
        issuesFound = true;
        return false;
      }
      
      // Add monthKey if missing
      if (!entry.monthKey) {
        entry.monthKey = entry.date.slice(0, 7);
        issuesFound = true;
        console.log("Added missing monthKey to entry:", entry);
      }
      
      return true;
    });
  });
  
  if (issuesFound) {
    saveLogs();
    console.log("Data integrity issues fixed and saved");
  }
}

// Initialize safety features
setupAutoSave();
validateDataIntegrity();