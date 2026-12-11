// Import Firebase SDK functions directly from Google's CDN (no npm/build step needed!)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  runTransaction,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// Admin account email and helper check
const ADMIN_EMAIL = "ishaan.duraphe@gmail.com";

function isAdmin(user) {
  return Boolean(
    user && user.email && user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
}

// =========================================================================
// FIREBASE CONFIGURATION (campusclique-e19ae)
// =========================================================================
const firebaseConfig = {
  apiKey: "AIzaSyAvMpg-bVhFklDhYtL5cilhaYhr42stzuA",
  authDomain: "campusclique-e19ae.firebaseapp.com",
  projectId: "campusclique-e19ae",
  storageBucket: "campusclique-e19ae.firebasestorage.app",
  messagingSenderId: "456403604501",
  appId: "1:456403604501:web:8ead2a3cb602e24f73ea1c",
  measurementId: "G-KZPQ5RSPW9"
};

// ===== Preset Interests & Icebreakers =====
const DEFAULT_INTERESTS = [
  "coding",
  "cricket",
  "music",
  "anime",
  "gaming",
  "football",
  "badminton",
  "movies",
  "reading",
  "photography",
  "gym",
  "chess",
  "art"
];

const ICEBREAKERS = {
  coding: [
    "What is the coolest or funniest side project you have ever tried building?",
    "Tabs or spaces, and what is your go-to code editor setup?",
    "If you had 24 hours to build an app for campus life, what would it do?",
    "Which programming language or tech stack do you want to learn next?"
  ],
  cricket: [
    "Who is your all-time favorite cricketer and why?",
    "Bat first or bowl first on a sunny Sunday morning?",
    "What is the best cricket match you have ever watched live or on TV?",
    "If we pick teams right now, what is your role: opener, middle order, or bowler?"
  ],
  music: [
    "What song is on repeat in your headphones this week?",
    "Which artist would you drop everything to see live on campus?",
    "Coding/studying playlist: lo-fi beats, rock, Bollywood, or total silence?",
    "What is one underrated track everyone in this group needs to hear?"
  ],
  anime: [
    "Which anime got you hooked from episode one?",
    "If you could live in any anime world for a week, which one would you pick?",
    "Subbed or dubbed — and what is your current favorite opening theme?",
    "Give everyone one 12-episode anime recommendation they can finish this weekend."
  ],
  gaming: [
    "What game have you sunk the most hours into?",
    "PC, console, or mobile — and what is your go-to squad game?",
    "Who is the most memorable video game boss or character for you?",
    "Co-op team mission or competitive 1v1?"
  ],
  football: [
    "Which club or national team do you support?",
    "Turf 5-a-side or full ground match?",
    "What is the greatest goal you have ever seen?",
    "Which position do you usually play?"
  ],
  badminton: [
    "Singles stamina test or fast-paced doubles rallies?",
    "Morning court session or evening floodlights?",
    "What is your signature shot — smash, drop, or net clear?",
    "How long have you been playing badminton?"
  ],
  movies: [
    "What is a movie you can rewatch anytime without getting bored?",
    "Theater popcorn experience or cozy late-night streaming?",
    "Which movie plot twist genuinely caught you off guard?",
    "Comedy, thriller, sci-fi, or rom-com for a group movie night?"
  ],
  reading: [
    "What book are you reading right now (or just finished)?",
    "Fiction world-building or real-world non-fiction?",
    "Which book would you recommend to someone trying to build a reading habit?",
    "Library reading or rainy-day coffee shop reading?"
  ],
  photography: [
    "Phone camera magic or DSLR/mirrorless gear?",
    "What do you love shooting most: portraits, street, nature, or architecture?",
    "Golden hour or night lights for campus photos?",
    "What is your favorite photo you have ever taken?"
  ],
  gym: [
    "Morning workout before lectures or evening lift?",
    "Push, pull, or leg day — which one do you actually enjoy?",
    "What keeps you consistent during exam weeks?",
    "Favorite post-workout meal near campus?"
  ],
  chess: [
    "Blitz adrenaline or slow classical thinking?",
    "What is your favorite opening as White or Black?",
    "Have you ever pulled off a sneaky stalemate or scholar's mate?",
    "OTB wooden board in the canteen or online quick games?"
  ],
  art: [
    "Sketchbook, painting, digital illustration, or something else?",
    "Where do you usually find inspiration when you hit creative block?",
    "Would you rather do a quick 10-minute doodle challenge or a big weekend piece?",
    "Who is an artist or style you really admire?"
  ],
  commute: [
    "Which exact stop are you getting down at?",
    "Are we splitting an auto from the gate or taking a bus / metro?",
    "Do you commute along this route often around this time?",
    "Meet 5 minutes before departure at the pickup spot?"
  ],
  default: [
    "What got you into this hobby in the first place?",
    "If we had a free afternoon on campus right now, what should we do?",
    "What is something new you want to try before this semester ends?",
    "Tea, coffee, or cold drink at the canteen — what is your go-to order?"
  ]
};

// Meetups within 60 minutes of each other are treated as overlapping time slots
const CONFLICT_WINDOW_MS = 60 * 60 * 1000;
// Lobby chat locks and archives 24 hours after the scheduled meetup time
const EXPIRY_GRACE_MS = 24 * 60 * 60 * 1000;
// Active lobby limits for regular students (active upcoming non-expired lobbies)
const MAX_ACTIVE_UPCOMING_LOBBIES = 3;
const MAX_CREATED_UPCOMING_LOBBIES = 2;
const MAX_ACTIVE_COMMUTE_RIDES = 2;
const COMMUTE_PREFIX = "commute:";
const COMMUTE_ROUTES = [
  "Katraj",
  "Swargate",
  "Kothrud",
  "Pimpri / Chinchwad",
  "Pune Station",
  "Shivajinagar",
  "Viman Nagar",
  "Hinjewadi",
  "Wakad",
  "Hadapsar"
];

// ===== App State =====
let currentUser = null;
let currentUserProfile = null;
let isCurrentUserSuspended = false;
let allLobbiesCache = [];
let activeLobbyId = null;
let activeLobbyData = null;
let lobbyReturnView = "dashboard";
let unsubscribeLobby = null;
let unsubscribeMessages = null;
let currentIcebreaker = "";
let expiryRefreshTimer = null;
let allUsersCache = [];
let allBannedUsersCache = [];
let allReportsCache = [];
let activeAdminTab = "users";

// ===== Grab DOM Elements =====
const loadingView = document.getElementById("loading-view");
const suspendedView = document.getElementById("suspended-view");
const suspendedReasonEl = document.getElementById("suspended-reason");
const suspendedSignOutBtn = document.getElementById("suspended-signout-btn");
const landingView = document.getElementById("landing-view");
const profileView = document.getElementById("profile-view");
const dashboardView = document.getElementById("dashboard-view");
const lobbyView = document.getElementById("lobby-view");
const myLobbiesView = document.getElementById("my-lobbies-view");
const commuteView = document.getElementById("commute-view");
const adminView = document.getElementById("admin-view");

const logoBtn = document.getElementById("logo-btn");
const navUser = document.getElementById("nav-user");
const navLinks = document.getElementById("nav-links");
const navDashboardBtn = document.getElementById("nav-dashboard-btn");
const navCommuteBtn = document.getElementById("nav-commute-btn");
const navMyLobbiesBtn = document.getElementById("nav-mylobbies-btn");
const navProfileBtn = document.getElementById("nav-profile-btn");
const navAdminBtn = document.getElementById("nav-admin-btn");
const navUserName = document.getElementById("nav-user-name");
const adminBadgeEl = document.getElementById("admin-badge");
const themeToggleBtn = document.getElementById("theme-toggle-btn");
const googleSignInBtn = document.getElementById("google-signin-btn");
const logoutBtn = document.getElementById("logout-btn");
const authError = document.getElementById("auth-error");

// Profile Elements
const profileHeading = document.getElementById("profile-heading");
const profileSubheading = document.getElementById("profile-subheading");
const profileCancelBtn = document.getElementById("profile-cancel-btn");
const profileForm = document.getElementById("profile-form");
const profileNameInput = document.getElementById("profile-name");
const profileRollNoInput = document.getElementById("profile-rollno");
const profileYearSelect = document.getElementById("profile-year");
const profileDivisionInput = document.getElementById("profile-division");
const interestChipsEl = document.getElementById("interest-chips");
const customInterestInput = document.getElementById("custom-interest-input");
const addInterestBtn = document.getElementById("add-interest-btn");
const profileBioInput = document.getElementById("profile-bio");
const bioCounterEl = document.getElementById("bio-counter");
const profileErrorEl = document.getElementById("profile-error");
const profileSuccessEl = document.getElementById("profile-success");
const saveProfileBtn = document.getElementById("save-profile-btn");

// Dashboard Elements
const dashboardCommuteBtn = document.getElementById("dashboard-commute-btn");
const autoMatchBtn = document.getElementById("auto-match-btn");
const dashboardStatusEl = document.getElementById("dashboard-status");
const createLobbyForm = document.getElementById("create-lobby-form");
const lobbyTitleInput = document.getElementById("lobby-title");
const lobbyInterestSelect = document.getElementById("lobby-interest");
const lobbyActivitySelect = document.getElementById("lobby-activity");
const lobbyDateTimeInput = document.getElementById("lobby-datetime");
const lobbyLocationSelect = document.getElementById("lobby-location");
const lobbyLocationOtherWrap = document.getElementById("lobby-location-other-wrap");
const lobbyLocationOtherInput = document.getElementById("lobby-location-other");
const lobbyMaxMembersInput = document.getElementById("lobby-max-members");
const createLobbyErrorEl = document.getElementById("create-lobby-error");
const createLobbyBtn = document.getElementById("create-lobby-btn");
const filterInterestSelect = document.getElementById("filter-interest");
const joinLobbyErrorEl = document.getElementById("join-lobby-error");
const openLobbiesListEl = document.getElementById("open-lobbies-list");

// Lobby Page Elements
const lobbyBackBtn = document.getElementById("lobby-back-btn");
const adminLobbyEditBtn = document.getElementById("admin-lobby-edit-btn");
const adminLobbyDeleteBtn = document.getElementById("admin-lobby-delete-btn");
const leaveLobbyBtn = document.getElementById("leave-lobby-btn");
const reportLobbyBtn = document.getElementById("report-lobby-btn");
const lobbyPageErrorEl = document.getElementById("lobby-page-error");
const lobbyPageStatusEl = document.getElementById("lobby-page-status");
const detailInterestEl = document.getElementById("detail-interest");
const detailActivityEl = document.getElementById("detail-activity");
const detailStatusEl = document.getElementById("detail-status");
const detailEndedBadgeEl = document.getElementById("detail-ended-badge");
const detailTitleEl = document.getElementById("detail-title");
const detailMemberCountEl = document.getElementById("detail-member-count");
const detailDateTimeEl = document.getElementById("detail-datetime");
const detailLocationEl = document.getElementById("detail-location");
const shuffleIcebreakerBtn = document.getElementById("shuffle-icebreaker-btn");
const icebreakerQuestionEl = document.getElementById("icebreaker-question");
const lobbyMembersListEl = document.getElementById("lobby-members-list");
const chatLockedBannerEl = document.getElementById("chat-locked-banner");
const chatMessagesEl = document.getElementById("chat-messages");
const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");
const chatSendBtn = document.getElementById("chat-send-btn");
const chatErrorEl = document.getElementById("chat-error");

// My Lobbies Elements
const myLobbiesErrorEl = document.getElementById("my-lobbies-error");
const upcomingLobbiesListEl = document.getElementById("upcoming-lobbies-list");
const pastLobbiesListEl = document.getElementById("past-lobbies-list");

// Commute Elements
const commuteMatchDestSelect = document.getElementById("commute-match-dest");
const commuteMatchDestOtherWrap = document.getElementById("commute-match-dest-other-wrap");
const commuteMatchDestOtherInput = document.getElementById("commute-match-dest-other");
const commuteMatchModeSelect = document.getElementById("commute-match-mode");
const commuteMatchTimeInput = document.getElementById("commute-match-time");
const commuteAutoMatchBtn = document.getElementById("commute-auto-match-btn");
const commuteMatchErrorEl = document.getElementById("commute-match-error");
const commuteStatusEl = document.getElementById("commute-status");
const createCommuteForm = document.getElementById("create-commute-form");
const commuteDestSelect = document.getElementById("commute-dest");
const commuteDestOtherWrap = document.getElementById("commute-dest-other-wrap");
const commuteDestOtherInput = document.getElementById("commute-dest-other");
const commuteModeSelect = document.getElementById("commute-mode");
const commuteMaxMembersInput = document.getElementById("commute-max-members");
const commuteDateTimeInput = document.getElementById("commute-datetime");
const commutePickupSelect = document.getElementById("commute-pickup");
const commutePickupOtherWrap = document.getElementById("commute-pickup-other-wrap");
const commutePickupOtherInput = document.getElementById("commute-pickup-other");
const commuteNoteInput = document.getElementById("commute-note");
const createCommuteErrorEl = document.getElementById("create-commute-error");
const createCommuteBtn = document.getElementById("create-commute-btn");
const commuteFilterDestSelect = document.getElementById("commute-filter-dest");
const commuteFilterModeSelect = document.getElementById("commute-filter-mode");
const commuteJoinErrorEl = document.getElementById("commute-join-error");
const commuteRidesListEl = document.getElementById("commute-rides-list");

// Admin Panel Elements
const adminRefreshBtn = document.getElementById("admin-refresh-btn");
const adminStatUsersEl = document.getElementById("admin-stat-users");
const adminStatReportsEl = document.getElementById("admin-stat-reports");
const adminStatLobbiesEl = document.getElementById("admin-stat-lobbies");
const adminStatExpiredEl = document.getElementById("admin-stat-expired");
const adminReportsCountPillEl = document.getElementById("admin-reports-count-pill");
const adminTabUsersBtn = document.getElementById("admin-tab-users");
const adminTabReportsBtn = document.getElementById("admin-tab-reports");
const adminTabLobbiesBtn = document.getElementById("admin-tab-lobbies");
const adminErrorEl = document.getElementById("admin-error");
const adminStatusEl = document.getElementById("admin-status");
const adminPanelUsersEl = document.getElementById("admin-panel-users");
const adminPanelReportsEl = document.getElementById("admin-panel-reports");
const adminPanelLobbiesEl = document.getElementById("admin-panel-lobbies");
const adminUsersSummaryEl = document.getElementById("admin-users-summary");
const adminUserSearchInput = document.getElementById("admin-user-search");
const adminUserYearSelect = document.getElementById("admin-user-year");
const adminUserDivisionInput = document.getElementById("admin-user-division");
const adminUsersListEl = document.getElementById("admin-users-list");
const adminBannedSectionEl = document.getElementById("admin-banned-section");
const adminBannedListEl = document.getElementById("admin-banned-list");
const adminReportsListEl = document.getElementById("admin-reports-list");
const adminLobbiesSummaryEl = document.getElementById("admin-lobbies-summary");
const adminLobbySearchInput = document.getElementById("admin-lobby-search");
const adminLobbyFilterSelect = document.getElementById("admin-lobby-filter");
const adminLobbiesListEl = document.getElementById("admin-lobbies-list");

// Report Modal Elements
const reportModal = document.getElementById("report-modal");
const reportCloseBtn = document.getElementById("report-close-btn");
const reportCancelBtn = document.getElementById("report-cancel-btn");
const reportForm = document.getElementById("report-form");
const reportReasonInput = document.getElementById("report-reason");
const reportErrorEl = document.getElementById("report-error");
const reportSubmitBtn = document.getElementById("report-submit-btn");

// Admin Edit Lobby Modal Elements
const editLobbyModal = document.getElementById("edit-lobby-modal");
const editLobbyCloseBtn = document.getElementById("edit-lobby-close-btn");
const editLobbyCancelBtn = document.getElementById("edit-lobby-cancel-btn");
const editLobbyForm = document.getElementById("edit-lobby-form");
const editLobbyTitleInput = document.getElementById("edit-lobby-title");
const editLobbyInterestSelect = document.getElementById("edit-lobby-interest");
const editLobbyActivitySelect = document.getElementById("edit-lobby-activity");
const editLobbyDateTimeInput = document.getElementById("edit-lobby-datetime");
const editLobbyLocationSelect = document.getElementById("edit-lobby-location");
const editLobbyLocationOtherWrap = document.getElementById("edit-lobby-location-other-wrap");
const editLobbyLocationOtherInput = document.getElementById("edit-lobby-location-other");
const editLobbyMaxMembersInput = document.getElementById("edit-lobby-max-members");
const editLobbyStatusSelect = document.getElementById("edit-lobby-status");
const editLobbyErrorEl = document.getElementById("edit-lobby-error");
const editLobbySaveBtn = document.getElementById("edit-lobby-save-btn");

let editingLobbyId = null;
let editingLobbySource = "dashboard";

// Tracks all available & selected interests in the Profile form
let profileSelectedInterests = new Set();
let profileAvailableInterests = [...DEFAULT_INTERESTS];

// ===== Theme Toggle (Light / Dark Mode) =====
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  if (theme === "dark") {
    themeToggleBtn.textContent = "☀️ Light";
    themeToggleBtn.setAttribute("aria-pressed", "true");
  } else {
    themeToggleBtn.textContent = "🌙 Dark";
    themeToggleBtn.setAttribute("aria-pressed", "false");
  }
}

applyTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");

themeToggleBtn.addEventListener("click", () => {
  const nextTheme =
    document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem("campusclique-theme", nextTheme);
  applyTheme(nextTheme);
});

// ===== Helper Functions =====
function stopExpiryRefreshTimer() {
  if (expiryRefreshTimer) {
    clearInterval(expiryRefreshTimer);
    expiryRefreshTimer = null;
  }
}

function showView(viewToShow) {
  stopExpiryRefreshTimer();
  loadingView.classList.add("hidden");
  suspendedView.classList.add("hidden");
  landingView.classList.add("hidden");
  profileView.classList.add("hidden");
  dashboardView.classList.add("hidden");
  lobbyView.classList.add("hidden");
  myLobbiesView.classList.add("hidden");
  commuteView.classList.add("hidden");
  adminView.classList.add("hidden");

  viewToShow.classList.remove("hidden");
}

function setActiveNav(activeBtn) {
  navDashboardBtn.classList.remove("active");
  navCommuteBtn.classList.remove("active");
  navMyLobbiesBtn.classList.remove("active");
  navProfileBtn.classList.remove("active");
  navAdminBtn.classList.remove("active");
  if (activeBtn) {
    activeBtn.classList.add("active");
  }
}

function showMessage(el, text) {
  el.textContent = text;
  el.classList.remove("hidden");
}

function clearMessage(el) {
  el.textContent = "";
  el.classList.add("hidden");
}

function capitalize(str) {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function formatDateTime(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

function formatTimeOnly(dateObj) {
  if (!dateObj) return "Sending...";
  return dateObj.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit"
  });
}

function toLocalInputString(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return (
    date.getFullYear() +
    "-" +
    pad(date.getMonth() + 1) +
    "-" +
    pad(date.getDate()) +
    "T" +
    pad(date.getHours()) +
    ":" +
    pad(date.getMinutes())
  );
}

function isProfileComplete(profile) {
  return Boolean(
    profile &&
      profile.name &&
      profile.rollNo &&
      profile.year &&
      profile.division &&
      Array.isArray(profile.interests) &&
      profile.interests.length >= 1
  );
}

function cleanupLobbyListeners() {
  stopExpiryRefreshTimer();
  if (unsubscribeLobby) {
    unsubscribeLobby();
    unsubscribeLobby = null;
  }
  if (unsubscribeMessages) {
    unsubscribeMessages();
    unsubscribeMessages = null;
  }
  activeLobbyId = null;
  activeLobbyData = null;
}

// Auto-expiry helper: returns true when current time is more than 24 hours after dateTime
function isLobbyExpired(lobby) {
  if (!lobby?.dateTime) return false;
  const startMs = new Date(lobby.dateTime).getTime();
  if (Number.isNaN(startMs)) return false;
  return Date.now() > startMs + EXPIRY_GRACE_MS;
}

function isCommuteLobby(lobby) {
  return Boolean(lobby?.interest && String(lobby.interest).startsWith(COMMUTE_PREFIX));
}

function getCommuteMeta(lobby) {
  const destination = isCommuteLobby(lobby)
    ? String(lobby.interest).slice(COMMUTE_PREFIX.length)
    : "";
  const titleLower = String(lobby?.title || "").toLowerCase();
  let mode = "Ride";
  let icon = "🚗";
  if (titleLower.startsWith("auto")) {
    mode = "Auto";
    icon = "🛺";
  } else if (titleLower.startsWith("bus")) {
    mode = "Bus";
    icon = "🚌";
  } else if (titleLower.startsWith("metro")) {
    mode = "Metro";
    icon = "🚇";
  } else if (titleLower.startsWith("cab")) {
    mode = "Cab";
    icon = "🚕";
  }
  return { destination, mode, icon };
}

function formatInterestBadge(interest) {
  if (!interest) return "";
  if (String(interest).startsWith(COMMUTE_PREFIX)) {
    return "Commute: " + String(interest).slice(COMMUTE_PREFIX.length);
  }
  return capitalize(interest);
}

function hasTimeConflict(targetIso, userUpcomingLobbies, ignoreLobbyId = null) {
  const targetMs = new Date(targetIso).getTime();
  for (const lobby of userUpcomingLobbies) {
    if (ignoreLobbyId && lobby.id === ignoreLobbyId) continue;
    const existingMs = new Date(lobby.dateTime).getTime();
    if (Math.abs(targetMs - existingMs) < CONFLICT_WINDOW_MS) {
      return lobby;
    }
  }
  return null;
}

function hasMaxLimit(lobby) {
  return (
    typeof lobby?.maxMembers === "number" &&
    Number.isInteger(lobby.maxMembers) &&
    lobby.maxMembers >= 2
  );
}

function isLobbyFull(lobby) {
  const count = Array.isArray(lobby?.memberIds) ? lobby.memberIds.length : 0;
  return lobby?.status === "full" || (hasMaxLimit(lobby) && count >= lobby.maxMembers);
}

function formatMemberCount(lobby, compact = false) {
  const count = Array.isArray(lobby?.memberIds) ? lobby.memberIds.length : 0;
  if (hasMaxLimit(lobby)) {
    return `${count}/${lobby.maxMembers}`;
  }
  return compact ? String(count) : `${count} joined`;
}

function parseOptionalMaxMembers(rawValue) {
  const trimmed = String(rawValue ?? "").trim();
  if (!trimmed) {
    return { valid: true, value: null };
  }
  if (!/^\d+$/.test(trimmed)) {
    return {
      valid: false,
      error: "Max members must be a whole number between 2 and 50 (or leave blank for no limit)."
    };
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (parsed < 2 || parsed > 50) {
    return {
      valid: false,
      error: "Max members must be between 2 and 50 (or leave blank for no limit)."
    };
  }
  return { valid: true, value: parsed };
}

// ===== Profile Form UI Helpers =====
function renderInterestChips() {
  interestChipsEl.innerHTML = "";
  for (const interest of profileAvailableInterests) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip" + (profileSelectedInterests.has(interest) ? " selected" : "");
    btn.textContent = capitalize(interest);
    btn.addEventListener("click", () => {
      if (profileSelectedInterests.has(interest)) {
        profileSelectedInterests.delete(interest);
      } else {
        if (profileSelectedInterests.size >= 20) {
          showMessage(profileErrorEl, "You can select up to 20 interests.");
          return;
        }
        profileSelectedInterests.add(interest);
      }
      clearMessage(profileErrorEl);
      renderInterestChips();
    });
    interestChipsEl.appendChild(btn);
  }
}

function updateBioCounter() {
  bioCounterEl.textContent = `${profileBioInput.value.length} / 100`;
}

function openProfilePage(isFirstTimeSetup) {
  cleanupLobbyListeners();
  clearMessage(profileErrorEl);
  clearMessage(profileSuccessEl);

  const profile = currentUserProfile || {};
  profileAvailableInterests = [...DEFAULT_INTERESTS];
  profileSelectedInterests = new Set();

  if (Array.isArray(profile.interests)) {
    for (const item of profile.interests) {
      const normalized = String(item).trim().toLowerCase();
      if (!normalized) continue;
      if (!profileAvailableInterests.includes(normalized)) {
        profileAvailableInterests.push(normalized);
      }
      profileSelectedInterests.add(normalized);
    }
  }

  profileNameInput.value = profile.name || currentUser.displayName || "";
  profileRollNoInput.value = profile.rollNo || "";
  profileYearSelect.value = profile.year || "";
  profileDivisionInput.value = profile.division || "";
  profileBioInput.value = profile.bio || "";
  updateBioCounter();
  renderInterestChips();

  if (isFirstTimeSetup) {
    profileHeading.textContent = "Set up your student profile";
    profileSubheading.textContent =
      "Complete your details once to unlock lobbies and campus meetups.";
    profileCancelBtn.classList.add("hidden");
    navLinks.classList.add("hidden");
    setActiveNav(null);
  } else {
    profileHeading.textContent = "Your Profile";
    profileSubheading.textContent = "Update your details or interests anytime.";
    profileCancelBtn.classList.remove("hidden");
    navLinks.classList.remove("hidden");
    setActiveNav(navProfileBtn);
  }

  showView(profileView);
}

// ===== Guard against file:// protocol =====
const hasPlaceholderConfig =
  !firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith("PASTE_");

if (window.location.protocol === "file:") {
  showView(landingView);
  googleSignInBtn.disabled = true;
  showMessage(
    authError,
    "Please open CampusClique via http://localhost (not file://) so Google Sign-In works."
  );
} else if (hasPlaceholderConfig) {
  showView(landingView);
  googleSignInBtn.disabled = true;
  showMessage(
    authError,
    "Firebase config is not set yet. Register the web app in campusclique-e19ae first."
  );
} else {
  // Initialize Firebase, Auth, and Firestore
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: "select_account" });

  // ===== 1. Auth Handlers =====
  googleSignInBtn.addEventListener("click", async () => {
    clearMessage(authError);
    googleSignInBtn.disabled = true;

    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("Sign-in error:", error);
      if (
        error.code === "auth/popup-closed-by-user" ||
        error.code === "auth/cancelled-popup-request"
      ) {
        showMessage(authError, "Sign-in cancelled. Click Sign in with Google when you're ready.");
      } else if (error.code === "auth/popup-blocked") {
        showMessage(
          authError,
          "Pop-up was blocked by your browser. Please allow pop-ups and try again."
        );
      } else if (error.code === "auth/unauthorized-domain") {
        showMessage(
          authError,
          "This domain is not authorized for Google Sign-In in Firebase Authentication."
        );
      } else {
        showMessage(authError, "Sign-in failed: " + error.message);
      }
    } finally {
      googleSignInBtn.disabled = false;
    }
  });

  logoutBtn.addEventListener("click", async () => {
    logoutBtn.disabled = true;
    try {
      cleanupLobbyListeners();
      clearMessage(authError);
      await signOut(auth);
    } catch (error) {
      console.error("Sign-out error:", error);
      showMessage(authError, "Sign-out failed: " + error.message);
    } finally {
      logoutBtn.disabled = false;
    }
  });

  suspendedSignOutBtn.addEventListener("click", () => {
    logoutBtn.click();
  });

  // ===== 2. Auth State Observer (First-Login Routing) =====
  onAuthStateChanged(auth, async (user) => {
    cleanupLobbyListeners();
    isCurrentUserSuspended = false;

    if (!user) {
      currentUser = null;
      currentUserProfile = null;
      navUser.classList.add("hidden");
      navLinks.classList.add("hidden");
      adminBadgeEl.classList.add("hidden");
      navAdminBtn.classList.add("hidden");
      showView(landingView);
      return;
    }

    currentUser = user;
    navUserName.textContent = user.displayName || user.email || "Student";
    const adminUser = isAdmin(user);
    adminBadgeEl.classList.toggle("hidden", !adminUser);
    navAdminBtn.classList.toggle("hidden", !adminUser);
    navUser.classList.remove("hidden");

    try {
      // Check suspension status before reading user/lobby collections
      if (!adminUser) {
        try {
          const banSnap = await getDoc(doc(db, "bannedUsers", user.uid));
          if (banSnap.exists()) {
            isCurrentUserSuspended = true;
            currentUserProfile = null;
            navLinks.classList.add("hidden");
            const banData = banSnap.data();
            suspendedReasonEl.textContent = banData?.reason
              ? `Reason: ${banData.reason}`
              : "Your access to CampusClique has been restricted by an administrator.";
            showView(suspendedView);
            return;
          }
        } catch (banCheckError) {
          console.warn("Suspension check skipped:", banCheckError.message);
        }
      }

      const userSnap = await getDoc(doc(db, "users", user.uid));
      const profileData = userSnap.exists() ? userSnap.data() : null;

      if (isProfileComplete(profileData)) {
        currentUserProfile = profileData;
        navUserName.textContent = profileData.name;
        navLinks.classList.remove("hidden");
        clearMessage(authError);
        await openDashboard();
      } else {
        currentUserProfile = profileData;
        openProfilePage(true);
      }
    } catch (error) {
      console.error("Firestore profile check failed:", error);
      showView(landingView);
      showMessage(authError, "Signed in, but couldn't read Firestore: " + error.message);
    }
  });

  // ===== 3. Navbar Navigation =====
  logoBtn.addEventListener("click", () => {
    if (currentUser && !isCurrentUserSuspended && isProfileComplete(currentUserProfile)) {
      openDashboard();
    }
  });

  navDashboardBtn.addEventListener("click", () => {
    openDashboard();
  });

  navCommuteBtn.addEventListener("click", () => {
    openCommutePage();
  });

  dashboardCommuteBtn.addEventListener("click", () => {
    openCommutePage();
  });

  navMyLobbiesBtn.addEventListener("click", () => {
    openMyLobbies();
  });

  navProfileBtn.addEventListener("click", () => {
    openProfilePage(false);
  });

  navAdminBtn.addEventListener("click", () => {
    openAdminPanel();
  });

  profileCancelBtn.addEventListener("click", () => {
    openDashboard();
  });

  // ===== 4. Profile Setup & Editing Logic =====
  profileBioInput.addEventListener("input", updateBioCounter);

  addInterestBtn.addEventListener("click", () => {
    clearMessage(profileErrorEl);
    const raw = customInterestInput.value.trim().toLowerCase();
    if (!raw) {
      showMessage(profileErrorEl, "Type an interest before clicking Add.");
      return;
    }
    if (raw.length > 40) {
      showMessage(profileErrorEl, "Custom interest must be 40 characters or fewer.");
      return;
    }
    if (!profileAvailableInterests.includes(raw)) {
      profileAvailableInterests.push(raw);
    }
    if (!profileSelectedInterests.has(raw) && profileSelectedInterests.size >= 20) {
      showMessage(profileErrorEl, "You can select up to 20 interests.");
      return;
    }
    profileSelectedInterests.add(raw);
    customInterestInput.value = "";
    renderInterestChips();
  });

  customInterestInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addInterestBtn.click();
    }
  });

  profileForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearMessage(profileErrorEl);
    clearMessage(profileSuccessEl);

    const name = profileNameInput.value.trim();
    const rollNo = profileRollNoInput.value.trim();
    const year = profileYearSelect.value;
    const division = profileDivisionInput.value.trim();
    const bio = profileBioInput.value.trim();
    const interests = Array.from(profileSelectedInterests);

    if (!name || !rollNo || !year || !division) {
      showMessage(
        profileErrorEl,
        "Please fill in all required fields: Full name, Roll number, Year, and Division."
      );
      return;
    }
    if (interests.length < 1) {
      showMessage(profileErrorEl, "Please select at least 1 hobby or interest.");
      return;
    }
    if (bio.length > 100) {
      showMessage(profileErrorEl, "Short bio must be 100 characters or fewer.");
      return;
    }

    const wasFirstTime = !isProfileComplete(currentUserProfile);
    saveProfileBtn.disabled = true;
    saveProfileBtn.textContent = "Saving...";

    try {
      const payload = {
        name,
        rollNo,
        year,
        division,
        interests,
        bio,
        ...(currentUser.email ? { email: currentUser.email } : {})
      };

      await setDoc(doc(db, "users", currentUser.uid), payload);
      currentUserProfile = payload;
      navUserName.textContent = payload.name;
      navLinks.classList.remove("hidden");

      if (wasFirstTime) {
        await openDashboard("Profile saved! Welcome to CampusClique.");
      } else {
        showMessage(profileSuccessEl, "Profile updated successfully!");
        setActiveNav(navProfileBtn);
        profileCancelBtn.classList.remove("hidden");
      }
    } catch (error) {
      console.error("Failed to save profile:", error);
      showMessage(profileErrorEl, "Could not save profile: " + error.message);
    } finally {
      saveProfileBtn.disabled = false;
      saveProfileBtn.textContent = "Save Profile";
    }
  });

  // ===== 5. Dashboard Helpers & Lobby Loading =====
  function populateLobbyInterestDropdowns() {
    const combined = [...DEFAULT_INTERESTS];
    for (const interest of currentUserProfile.interests || []) {
      if (!combined.includes(interest)) {
        combined.push(interest);
      }
    }

    // Create Lobby interest selector
    const previousCreateVal = lobbyInterestSelect.value;
    lobbyInterestSelect.innerHTML = "";
    for (const interest of combined) {
      const opt = document.createElement("option");
      opt.value = interest;
      opt.textContent = capitalize(interest);
      lobbyInterestSelect.appendChild(opt);
    }
    if (previousCreateVal && combined.includes(previousCreateVal)) {
      lobbyInterestSelect.value = previousCreateVal;
    } else if (currentUserProfile.interests.length > 0) {
      lobbyInterestSelect.value = currentUserProfile.interests[0];
    }

    // Filter dropdown (includes any interest currently present in open hobby lobbies too)
    const filterSet = new Set(combined);
    for (const lobby of allLobbiesCache) {
      if (lobby.interest && !isCommuteLobby(lobby)) {
        filterSet.add(lobby.interest);
      }
    }
    const previousFilter = filterInterestSelect.value || "all";
    filterInterestSelect.innerHTML = "";
    const allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = "All interests";
    filterInterestSelect.appendChild(allOpt);

    for (const interest of filterSet) {
      const opt = document.createElement("option");
      opt.value = interest;
      opt.textContent = capitalize(interest);
      filterInterestSelect.appendChild(opt);
    }
    filterInterestSelect.value = filterSet.has(previousFilter) ? previousFilter : "all";
  }

  function setDefaultCreateDateTime() {
    const now = new Date();
    lobbyDateTimeInput.min = toLocalInputString(now);

    if (!lobbyDateTimeInput.value) {
      // Default to 2 hours from now rounded to the hour
      const suggested = new Date(now.getTime() + 2 * 60 * 60 * 1000);
      suggested.setMinutes(0, 0, 0);
      lobbyDateTimeInput.value = toLocalInputString(suggested);
    }
  }

  async function fetchAllLobbies() {
    const snap = await getDocs(collection(db, "lobbies"));
    allLobbiesCache = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return allLobbiesCache;
  }

  function getUserUpcomingLobbies(lobbies) {
    const nowMs = Date.now();
    return lobbies.filter(
      (l) =>
        !isCommuteLobby(l) &&
        Array.isArray(l.memberIds) &&
        l.memberIds.includes(currentUser.uid) &&
        !isLobbyExpired(l) &&
        new Date(l.dateTime).getTime() >= nowMs
    );
  }

  function getUserCreatedUpcomingLobbies(lobbies) {
    const nowMs = Date.now();
    return lobbies.filter(
      (l) =>
        !isCommuteLobby(l) &&
        l.createdBy === currentUser.uid &&
        !isLobbyExpired(l) &&
        new Date(l.dateTime).getTime() >= nowMs
    );
  }

  function getUserUpcomingCommutes(lobbies) {
    const nowMs = Date.now();
    return lobbies.filter(
      (l) =>
        isCommuteLobby(l) &&
        Array.isArray(l.memberIds) &&
        l.memberIds.includes(currentUser.uid) &&
        !isLobbyExpired(l) &&
        new Date(l.dateTime).getTime() >= nowMs
    );
  }

  async function openDashboard(statusMessage = "") {
    cleanupLobbyListeners();
    setActiveNav(navDashboardBtn);
    clearMessage(createLobbyErrorEl);
    clearMessage(joinLobbyErrorEl);

    if (statusMessage) {
      showMessage(dashboardStatusEl, statusMessage);
    } else {
      clearMessage(dashboardStatusEl);
    }

    showView(dashboardView);
    setDefaultCreateDateTime();
    openLobbiesListEl.innerHTML = '<p class="muted small">Loading open lobbies...</p>';

    try {
      await fetchAllLobbies();
      populateLobbyInterestDropdowns();
      renderOpenLobbies();
    } catch (error) {
      console.error("Failed to load lobbies:", error);
      openLobbiesListEl.innerHTML = "";
      showMessage(joinLobbyErrorEl, "Could not load lobbies: " + error.message);
    }
  }

  function renderOpenLobbies() {
    clearMessage(joinLobbyErrorEl);
    const nowMs = Date.now();
    const userInterests = new Set(currentUserProfile.interests || []);
    const selectedFilter = filterInterestSelect.value || "all";

    let openLobbies = allLobbiesCache.filter((lobby) => {
      if (isCommuteLobby(lobby) || isLobbyExpired(lobby)) return false;
      const isUpcoming = new Date(lobby.dateTime).getTime() >= nowMs;
      const isOpen =
        lobby.status === "open" &&
        Array.isArray(lobby.memberIds) &&
        !isLobbyFull(lobby);
      const visible = isAdmin(currentUser) ? isUpcoming : isUpcoming && isOpen;
      const matchesFilter =
        selectedFilter === "all" || lobby.interest === selectedFilter;
      return visible && matchesFilter;
    });

    // Sort: lobbies matching user's interests MUST come first, then soonest dateTime
    openLobbies.sort((a, b) => {
      const aMatch = userInterests.has(a.interest) ? 1 : 0;
      const bMatch = userInterests.has(b.interest) ? 1 : 0;
      if (aMatch !== bMatch) return bMatch - aMatch;
      return new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime();
    });

    openLobbiesListEl.innerHTML = "";

    if (openLobbies.length === 0) {
      const empty = document.createElement("p");
      empty.className = "muted small";
      empty.textContent =
        selectedFilter === "all"
          ? 'No open lobbies yet. Create one on the left or click "Find my group" above!'
          : `No open lobbies for ${capitalize(selectedFilter)} right now.`;
      openLobbiesListEl.appendChild(empty);
      return;
    }

    for (const lobby of openLobbies) {
      const isMatch = userInterests.has(lobby.interest);
      const isJoined = lobby.memberIds.includes(currentUser.uid);
      const isFull = isLobbyFull(lobby);

      const card = document.createElement("article");
      card.className = "lobby-card" + (isMatch ? " matched" : "");

      const top = document.createElement("div");
      top.className = "lobby-card-top";

      const titleWrap = document.createElement("div");
      const badges = document.createElement("div");
      badges.className = "badge-row";

      if (isMatch) {
        const matchTag = document.createElement("span");
        matchTag.className = "pill pill-match";
        matchTag.textContent = "Matches your interests";
        badges.appendChild(matchTag);
      }

      const interestPill = document.createElement("span");
      interestPill.className = isCommuteLobby(lobby) ? "pill pill-commute" : "pill pill-accent";
      interestPill.textContent = formatInterestBadge(lobby.interest);
      badges.appendChild(interestPill);

      const activityPill = document.createElement("span");
      activityPill.className = "pill";
      activityPill.textContent = capitalize(lobby.activityType);
      badges.appendChild(activityPill);

      if (isFull) {
        const fullPill = document.createElement("span");
        fullPill.className = "pill pill-full";
        fullPill.textContent = "Full";
        badges.appendChild(fullPill);
      }

      const titleEl = document.createElement("h4");
      titleEl.textContent = lobby.title;

      titleWrap.appendChild(badges);
      titleWrap.appendChild(titleEl);

      const countEl = document.createElement("span");
      countEl.className = "pill";
      countEl.textContent = formatMemberCount(lobby);

      top.appendChild(titleWrap);
      top.appendChild(countEl);

      const meta = document.createElement("div");
      meta.className = "lobby-meta";
      const whenSpan = document.createElement("span");
      whenSpan.textContent = `📅 ${formatDateTime(lobby.dateTime)}`;
      const whereSpan = document.createElement("span");
      whereSpan.textContent = `📍 ${lobby.location}`;
      meta.appendChild(whenSpan);
      meta.appendChild(whereSpan);

      const footer = document.createElement("div");
      footer.className = "lobby-card-footer";

      const statusNote = document.createElement("span");
      statusNote.className = "muted small";
      statusNote.textContent = isJoined
        ? "You are in this lobby"
        : isFull
          ? "Lobby is full"
          : "Open to join";

      const actionsWrap = document.createElement("div");
      actionsWrap.className = "card-actions";

      if (isAdmin(currentUser)) {
        appendAdminCardButtons(actionsWrap, lobby, "dashboard", joinLobbyErrorEl);
      }

      const actionBtn = document.createElement("button");
      actionBtn.type = "button";
      if (isJoined || isAdmin(currentUser)) {
        if (isJoined) {
          actionBtn.className = "btn-outline";
          actionBtn.textContent = "Open Lobby";
          actionBtn.addEventListener("click", () => {
            openLobbyPage(lobby.id, "dashboard");
          });
        } else if (isFull) {
          actionBtn.className = "btn-outline";
          actionBtn.textContent = "Open Lobby";
          actionBtn.addEventListener("click", () => {
            openLobbyPage(lobby.id, "dashboard");
          });
        } else {
          actionBtn.className = "btn-primary";
          actionBtn.textContent = "Join";
          actionBtn.addEventListener("click", () => handleJoinLobby(lobby.id, actionBtn));
        }
      } else {
        actionBtn.className = "btn-primary";
        actionBtn.textContent = "Join";
        actionBtn.addEventListener("click", () => handleJoinLobby(lobby.id, actionBtn));
      }

      actionsWrap.appendChild(actionBtn);
      footer.appendChild(statusNote);
      footer.appendChild(actionsWrap);

      card.appendChild(top);
      card.appendChild(meta);
      card.appendChild(footer);
      openLobbiesListEl.appendChild(card);
    }
  }

  filterInterestSelect.addEventListener("change", renderOpenLobbies);

  // ===== 6. Create Lobby Logic =====
  lobbyLocationSelect.addEventListener("change", () => {
    if (lobbyLocationSelect.value === "Other") {
      lobbyLocationOtherWrap.classList.remove("hidden");
    } else {
      lobbyLocationOtherWrap.classList.add("hidden");
      lobbyLocationOtherInput.value = "";
    }
  });

  createLobbyForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearMessage(createLobbyErrorEl);

    const title = lobbyTitleInput.value.trim();
    const interest = lobbyInterestSelect.value;
    const activityType = lobbyActivitySelect.value;
    const rawDateTime = lobbyDateTimeInput.value;
    const locationChoice = lobbyLocationSelect.value;
    const customLocation = lobbyLocationOtherInput.value.trim();
    const location = locationChoice === "Other" ? customLocation : locationChoice;
    const maxMembersResult = parseOptionalMaxMembers(lobbyMaxMembersInput.value);

    if (!title || !interest || !activityType || !rawDateTime) {
      showMessage(createLobbyErrorEl, "Please fill in title, interest, activity type, and date/time.");
      return;
    }
    if (locationChoice === "Other" && !customLocation) {
      showMessage(createLobbyErrorEl, "Please enter a campus location.");
      return;
    }
    if (!maxMembersResult.valid) {
      showMessage(createLobbyErrorEl, maxMembersResult.error);
      return;
    }
    const maxMembers = maxMembersResult.value;

    const parsedDate = new Date(rawDateTime);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.getTime() <= Date.now()) {
      showMessage(createLobbyErrorEl, "Please choose a future date and time.");
      return;
    }

    createLobbyBtn.disabled = true;
    createLobbyBtn.textContent = "Creating...";

    try {
      await fetchAllLobbies();
      const userUpcoming = getUserUpcomingLobbies(allLobbiesCache);
      const userCreatedUpcoming = getUserCreatedUpcomingLobbies(allLobbiesCache);

      if (!isAdmin(currentUser)) {
        if (userUpcoming.length >= MAX_ACTIVE_UPCOMING_LOBBIES) {
          showMessage(
            createLobbyErrorEl,
            `You can only be in up to ${MAX_ACTIVE_UPCOMING_LOBBIES} active upcoming lobbies at a time. Leave an existing lobby first.`
          );
          return;
        }
        if (userCreatedUpcoming.length >= MAX_CREATED_UPCOMING_LOBBIES) {
          showMessage(
            createLobbyErrorEl,
            `You can only host up to ${MAX_CREATED_UPCOMING_LOBBIES} upcoming lobbies at a time to keep the Dashboard clutter-free.`
          );
          return;
        }
      }

      const conflict = hasTimeConflict(parsedDate.toISOString(), userUpcoming);
      if (conflict) {
        showMessage(
          createLobbyErrorEl,
          `Time conflict with your lobby "${conflict.title}" (${formatDateTime(conflict.dateTime)}).`
        );
        return;
      }

      const newLobby = {
        title,
        interest,
        activityType,
        dateTime: parsedDate.toISOString(),
        location,
        maxMembers,
        memberIds: [currentUser.uid],
        createdBy: currentUser.uid,
        status: "open"
      };

      const docRef = await addDoc(collection(db, "lobbies"), newLobby);
      createLobbyForm.reset();
      lobbyLocationOtherWrap.classList.add("hidden");

      await openLobbyPage(docRef.id, "dashboard", "Lobby created! Share your icebreaker or say hi in chat.");
    } catch (error) {
      console.error("Failed to create lobby:", error);
      showMessage(createLobbyErrorEl, "Could not create lobby: " + error.message);
    } finally {
      createLobbyBtn.disabled = false;
      createLobbyBtn.textContent = "Create Lobby";
    }
  });

  // ===== 7. Join Lobby Transaction (with Full & Conflict Rules) =====
  async function joinLobbyTransaction(lobbyId) {
    // Refresh latest lobbies so time conflict check is accurate
    await fetchAllLobbies();
    const target = allLobbiesCache.find((l) => l.id === lobbyId);

    if (!target) {
      throw new Error("This lobby no longer exists.");
    }
    if (target.memberIds.includes(currentUser.uid)) {
      throw new Error("You are already in this lobby.");
    }
    if (isLobbyExpired(target) || new Date(target.dateTime).getTime() <= Date.now()) {
      throw new Error("This lobby's scheduled time has already passed.");
    }

    const commuteTarget = isCommuteLobby(target);
    const userUpcoming = commuteTarget
      ? getUserUpcomingCommutes(allLobbiesCache)
      : getUserUpcomingLobbies(allLobbiesCache);

    if (!isAdmin(currentUser)) {
      if (commuteTarget && userUpcoming.length >= MAX_ACTIVE_COMMUTE_RIDES) {
        throw new Error(
          `You can only join up to ${MAX_ACTIVE_COMMUTE_RIDES} active upcoming commute rides at a time.`
        );
      }
      if (!commuteTarget && userUpcoming.length >= MAX_ACTIVE_UPCOMING_LOBBIES) {
        throw new Error(
          `You can only be in up to ${MAX_ACTIVE_UPCOMING_LOBBIES} active upcoming lobbies at a time. Leave another lobby first.`
        );
      }
    }

    const conflict = hasTimeConflict(target.dateTime, userUpcoming, lobbyId);
    if (conflict) {
      throw new Error(
        `Time conflict: you are already in "${conflict.title}" around ${formatDateTime(conflict.dateTime)}.`
      );
    }

    const lobbyRef = doc(db, "lobbies", lobbyId);
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(lobbyRef);
      if (!snap.exists()) {
        throw new Error("This lobby no longer exists.");
      }

      const data = snap.data();
      const members = Array.isArray(data.memberIds) ? [...data.memberIds] : [];

      if (members.includes(currentUser.uid)) {
        throw new Error("You are already in this lobby.");
      }
      if (isLobbyExpired(data) || new Date(data.dateTime).getTime() <= Date.now()) {
        throw new Error("This lobby's scheduled time has already passed.");
      }
      if (data.status === "full" || (hasMaxLimit(data) && members.length >= data.maxMembers)) {
        throw new Error("Sorry, this lobby is already full.");
      }

      members.push(currentUser.uid);
      const nextStatus =
        hasMaxLimit(data) && members.length >= data.maxMembers ? "full" : "open";

      transaction.update(lobbyRef, {
        memberIds: members,
        status: nextStatus
      });
    });
  }

  async function handleJoinLobby(lobbyId, btnEl) {
    clearMessage(joinLobbyErrorEl);
    btnEl.disabled = true;
    btnEl.textContent = "Joining...";

    try {
      await joinLobbyTransaction(lobbyId);
      await openLobbyPage(lobbyId, "dashboard", "You joined the lobby!");
    } catch (error) {
      console.error("Join failed:", error);
      showMessage(joinLobbyErrorEl, error.message);
      await fetchAllLobbies();
      renderOpenLobbies();
    } finally {
      btnEl.disabled = false;
      btnEl.textContent = "Join";
    }
  }

  // ===== 8. Auto-Match ("Find my group") =====
  function pickDefaultActivityAndLocation(interest) {
    if (["cricket", "football", "badminton"].includes(interest)) {
      return { activityType: "weekend game", location: "Ground" };
    }
    if (["coding", "reading", "chess"].includes(interest)) {
      return { activityType: "study session", location: "Library" };
    }
    return { activityType: "canteen hangout", location: "Canteen" };
  }

  function pickConflictFreeDefaultDate(userUpcoming) {
    // Start tomorrow at 5:00 PM local time, shifting by +2h until conflict-free
    const candidate = new Date();
    candidate.setDate(candidate.getDate() + 1);
    candidate.setHours(17, 0, 0, 0);

    for (let i = 0; i < 20; i++) {
      const iso = candidate.toISOString();
      if (!hasTimeConflict(iso, userUpcoming)) {
        return iso;
      }
      candidate.setHours(candidate.getHours() + 2);
    }
    return candidate.toISOString();
  }

  autoMatchBtn.addEventListener("click", async () => {
    clearMessage(joinLobbyErrorEl);
    clearMessage(dashboardStatusEl);
    autoMatchBtn.disabled = true;
    autoMatchBtn.textContent = "Matching...";

    try {
      await fetchAllLobbies();
      const nowMs = Date.now();
      const userInterests = currentUserProfile.interests || [];
      const userUpcoming = getUserUpcomingLobbies(allLobbiesCache);
      const userCreatedUpcoming = getUserCreatedUpcomingLobbies(allLobbiesCache);

      if (!isAdmin(currentUser) && userUpcoming.length >= MAX_ACTIVE_UPCOMING_LOBBIES) {
        showMessage(
          joinLobbyErrorEl,
          `You can only be in up to ${MAX_ACTIVE_UPCOMING_LOBBIES} active upcoming lobbies at a time. Leave another lobby first.`
        );
        return;
      }

      // Find open upcoming (non-expired) hobby lobbies matching user's interests with no time conflict
      const candidates = allLobbiesCache.filter((lobby) => {
        if (isCommuteLobby(lobby) || isLobbyExpired(lobby)) return false;
        const isOpen =
          lobby.status === "open" &&
          Array.isArray(lobby.memberIds) &&
          !isLobbyFull(lobby);
        const notJoined = !lobby.memberIds.includes(currentUser.uid);
        const isUpcoming = new Date(lobby.dateTime).getTime() > nowMs;
        const matchesInterest = userInterests.includes(lobby.interest);
        const noConflict = !hasTimeConflict(lobby.dateTime, userUpcoming);
        return isOpen && notJoined && isUpcoming && matchesInterest && noConflict;
      });

      if (candidates.length > 0) {
        // Prefer fuller lobbies first so groups fill quickly, then soonest start time
        candidates.sort((a, b) => {
          const countDiff = b.memberIds.length - a.memberIds.length;
          if (countDiff !== 0) return countDiff;
          return new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime();
        });

        const bestMatch = candidates[0];
        await joinLobbyTransaction(bestMatch.id);
        await openLobbyPage(
          bestMatch.id,
          "dashboard",
          `Matched! You joined "${bestMatch.title}".`
        );
      } else {
        if (!isAdmin(currentUser) && userCreatedUpcoming.length >= MAX_CREATED_UPCOMING_LOBBIES) {
          showMessage(
            joinLobbyErrorEl,
            `No matching open lobby right now, and you already host ${MAX_CREATED_UPCOMING_LOBBIES} upcoming lobbies.`
          );
          return;
        }

        // No match -> create a new open lobby for the user's top interest
        const topInterest = userInterests[0] || "canteen";
        const { activityType, location } = pickDefaultActivityAndLocation(topInterest);
        const dateTime = pickConflictFreeDefaultDate(userUpcoming);

        const autoLobby = {
          title: `${capitalize(topInterest)} Meetup`,
          interest: topInterest,
          activityType,
          dateTime,
          location,
          maxMembers: 4,
          memberIds: [currentUser.uid],
          createdBy: currentUser.uid,
          status: "open"
        };

        const docRef = await addDoc(collection(db, "lobbies"), autoLobby);
        await openLobbyPage(
          docRef.id,
          "dashboard",
          `No matching open group yet — created "${autoLobby.title}" so classmates can join you!`
        );
      }
    } catch (error) {
      console.error("Auto-match error:", error);
      showMessage(joinLobbyErrorEl, "Auto-match failed: " + error.message);
    } finally {
      autoMatchBtn.disabled = false;
      autoMatchBtn.textContent = "Find my group";
    }
  });

  // ===== 9. Lobby Page, Members, Icebreaker & Real-Time Chat =====
  function pickIcebreaker(interest, excludeQuestion = "") {
    const key = String(interest || "").startsWith(COMMUTE_PREFIX) ? "commute" : interest;
    const pool = ICEBREAKERS[key] || ICEBREAKERS.default;
    const filtered = pool.filter((q) => q !== excludeQuestion);
    const list = filtered.length > 0 ? filtered : pool;
    return list[Math.floor(Math.random() * list.length)];
  }

  shuffleIcebreakerBtn.addEventListener("click", () => {
    if (!activeLobbyData) return;
    currentIcebreaker = pickIcebreaker(activeLobbyData.interest, currentIcebreaker);
    icebreakerQuestionEl.textContent = currentIcebreaker;
  });

  async function renderLobbyMembers(memberIds) {
    lobbyMembersListEl.innerHTML = '<p class="muted small">Loading members...</p>';
    const myInterests = new Set(currentUserProfile.interests || []);

    try {
      const profiles = await Promise.all(
        memberIds.map(async (uid) => {
          const snap = await getDoc(doc(db, "users", uid));
          return { uid, data: snap.exists() ? snap.data() : null };
        })
      );

      lobbyMembersListEl.innerHTML = "";
      const adminActive = isAdmin(currentUser);
      for (const member of profiles) {
        const card = document.createElement("div");
        card.className = "member-card";

        const headerRow = document.createElement("div");
        headerRow.className = "member-card-header";

        const nameEl = document.createElement("div");
        nameEl.className = "member-name";
        const displayName = member.data?.name || "Student";
        nameEl.textContent =
          member.uid === currentUser.uid ? `${displayName} (You)` : displayName;

        headerRow.appendChild(nameEl);

        if (adminActive && member.uid !== currentUser.uid) {
          const kickBtn = document.createElement("button");
          kickBtn.type = "button";
          kickBtn.className = "btn-outline btn-danger-outline btn-sm";
          kickBtn.textContent = "Kick";
          kickBtn.addEventListener("click", () =>
            handleAdminKickMember(activeLobbyId, member.uid, displayName, kickBtn)
          );
          headerRow.appendChild(kickBtn);
        }

        const subEl = document.createElement("div");
        subEl.className = "member-sub";
        if (member.data) {
          subEl.textContent = `${member.data.year} • Div ${member.data.division}`;
        } else {
          subEl.textContent = "Profile details unavailable";
        }

        const sharedWrap = document.createElement("div");
        sharedWrap.className = "badge-row";
        const memberInterests = Array.isArray(member.data?.interests)
          ? member.data.interests
          : [];

        if (member.uid === currentUser.uid) {
          for (const interest of memberInterests.slice(0, 4)) {
            const pill = document.createElement("span");
            pill.className = "pill pill-accent";
            pill.textContent = capitalize(interest);
            sharedWrap.appendChild(pill);
          }
        } else {
          const shared = memberInterests.filter((i) => myInterests.has(i));
          if (shared.length > 0) {
            for (const interest of shared) {
              const pill = document.createElement("span");
              pill.className = "pill pill-match";
              pill.textContent = `Shared: ${capitalize(interest)}`;
              sharedWrap.appendChild(pill);
            }
          } else {
            const none = document.createElement("span");
            none.className = "muted small";
            none.textContent = "Different interests — great chance to explore!";
            sharedWrap.appendChild(none);
          }
        }

        card.appendChild(headerRow);
        card.appendChild(subEl);
        card.appendChild(sharedWrap);
        lobbyMembersListEl.appendChild(card);
      }
    } catch (error) {
      console.error("Failed to load members:", error);
      lobbyMembersListEl.innerHTML =
        '<p class="muted small">Could not load member details.</p>';
    }
  }

  function subscribeToChat(lobbyId) {
    if (unsubscribeMessages) {
      unsubscribeMessages();
      unsubscribeMessages = null;
    }

    chatMessagesEl.innerHTML = '<p class="muted small">Loading messages...</p>';
    clearMessage(chatErrorEl);

    const messagesQuery = query(
      collection(db, "lobbies", lobbyId, "messages"),
      orderBy("createdAt", "asc")
    );

    unsubscribeMessages = onSnapshot(
      messagesQuery,
      (snapshot) => {
        chatMessagesEl.innerHTML = "";

        if (snapshot.empty) {
          const empty = document.createElement("p");
          empty.className = "muted small";
          empty.textContent = "No messages yet. Break the ice and say hello!";
          chatMessagesEl.appendChild(empty);
          return;
        }

        snapshot.forEach((docSnap) => {
          const msg = docSnap.data();
          const isOwn = msg.senderId === currentUser.uid;

          const bubble = document.createElement("div");
          bubble.className = "chat-msg" + (isOwn ? " own" : "");

          const meta = document.createElement("div");
          meta.className = "chat-msg-meta";

          const sender = document.createElement("span");
          sender.className = "chat-msg-sender";
          sender.textContent = isOwn ? "You" : msg.senderName || "Classmate";

          const time = document.createElement("span");
          const createdDate = msg.createdAt ? msg.createdAt.toDate() : null;
          time.textContent = formatTimeOnly(createdDate);

          const actionsSpan = document.createElement("span");
          actionsSpan.className = "chat-msg-actions";
          actionsSpan.appendChild(time);

          if (isAdmin(currentUser)) {
            const delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.className = "chat-delete-btn";
            delBtn.textContent = "Delete";
            delBtn.addEventListener("click", () =>
              handleAdminDeleteMessage(lobbyId, docSnap.id, delBtn)
            );
            actionsSpan.appendChild(delBtn);
          }

          meta.appendChild(sender);
          meta.appendChild(actionsSpan);

          const textEl = document.createElement("div");
          textEl.className = "chat-msg-text";
          textEl.textContent = msg.text;

          bubble.appendChild(meta);
          bubble.appendChild(textEl);
          chatMessagesEl.appendChild(bubble);
        });

        chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
      },
      (error) => {
        console.error("Chat listener error:", error);
        showMessage(chatErrorEl, "Chat unavailable: " + error.message);
      }
    );
  }

  function syncLobbyExpiryUI(lobby) {
    if (!lobby) return;
    const members = Array.isArray(lobby.memberIds) ? lobby.memberIds : [];
    const isMember = members.includes(currentUser.uid);
    const adminActive = isAdmin(currentUser);
    const expired = isLobbyExpired(lobby);
    const isBeforeStart = new Date(lobby.dateTime).getTime() > Date.now();

    detailEndedBadgeEl.classList.toggle("hidden", !expired);

    // Leave button only allowed for members before scheduled start time (and never when expired)
    if (isMember && !expired && isBeforeStart) {
      leaveLobbyBtn.classList.remove("hidden");
    } else {
      leaveLobbyBtn.classList.add("hidden");
    }

    // Lock chat input when expired (past messages remain readable for members/admin)
    if (isMember || adminActive) {
      if (expired) {
        chatLockedBannerEl.classList.remove("hidden");
        chatForm.classList.add("hidden");
        chatInput.disabled = true;
        chatSendBtn.disabled = true;
      } else {
        chatLockedBannerEl.classList.add("hidden");
        chatForm.classList.remove("hidden");
        chatInput.disabled = false;
        chatSendBtn.disabled = false;
      }
    } else {
      chatLockedBannerEl.classList.toggle("hidden", !expired);
      chatForm.classList.toggle("hidden", expired);
      chatInput.disabled = true;
      chatSendBtn.disabled = true;
    }
  }

  async function openLobbyPage(lobbyId, returnTo = "dashboard", statusMessage = "") {
    cleanupLobbyListeners();
    activeLobbyId = lobbyId;
    lobbyReturnView = returnTo;
    setActiveNav(
      returnTo === "mylobbies"
        ? navMyLobbiesBtn
        : returnTo === "commute"
          ? navCommuteBtn
          : returnTo === "admin"
            ? navAdminBtn
            : navDashboardBtn
    );

    clearMessage(lobbyPageErrorEl);
    clearMessage(chatErrorEl);
    chatLockedBannerEl.classList.add("hidden");
    chatForm.classList.remove("hidden");
    if (statusMessage) {
      showMessage(lobbyPageStatusEl, statusMessage);
    } else {
      clearMessage(lobbyPageStatusEl);
    }

    showView(lobbyView);
    detailTitleEl.textContent = "Loading lobby...";
    lobbyMembersListEl.innerHTML = "";
    chatMessagesEl.innerHTML = '<p class="muted small">Loading messages...</p>';

    let chatStarted = false;
    let lastMembersKey = "";

    expiryRefreshTimer = setInterval(() => {
      if (activeLobbyData) {
        syncLobbyExpiryUI(activeLobbyData);
      }
    }, 30000);

    unsubscribeLobby = onSnapshot(
      doc(db, "lobbies", lobbyId),
      async (snap) => {
        if (!snap.exists()) {
          showMessage(lobbyPageErrorEl, "This lobby could not be found.");
          return;
        }

        const lobby = { id: snap.id, ...snap.data() };
        const prevInterest = activeLobbyData?.interest;
        activeLobbyData = lobby;

        const members = Array.isArray(lobby.memberIds) ? lobby.memberIds : [];
        const isMember = members.includes(currentUser.uid);

        detailTitleEl.textContent = lobby.title;
        detailInterestEl.textContent = formatInterestBadge(lobby.interest);
        detailActivityEl.textContent = isCommuteLobby(lobby)
          ? getCommuteMeta(lobby).mode
          : capitalize(lobby.activityType);
        detailStatusEl.textContent = capitalize(lobby.status);
        detailStatusEl.className =
          "pill " + (lobby.status === "full" ? "pill-full" : "pill-open");
        detailMemberCountEl.textContent = formatMemberCount(lobby, true);
        detailDateTimeEl.textContent = formatDateTime(lobby.dateTime);
        detailLocationEl.textContent = lobby.location;

        if (!currentIcebreaker || prevInterest !== lobby.interest) {
          currentIcebreaker = pickIcebreaker(lobby.interest);
          icebreakerQuestionEl.textContent = currentIcebreaker;
        }

        // Admin buttons on Lobby Page (Delete remains working on expired lobbies)
        const adminActive = isAdmin(currentUser);
        adminLobbyEditBtn.classList.toggle("hidden", !adminActive);
        adminLobbyDeleteBtn.classList.toggle("hidden", !adminActive);

        syncLobbyExpiryUI(lobby);

        const membersKey = members.join(",");
        if (membersKey !== lastMembersKey) {
          lastMembersKey = membersKey;
          await renderLobbyMembers(members);
        }

        if ((isMember || adminActive) && !chatStarted) {
          chatStarted = true;
          subscribeToChat(lobbyId);
        } else if (!isMember && !adminActive) {
          if (unsubscribeMessages) {
            unsubscribeMessages();
            unsubscribeMessages = null;
          }
          chatStarted = false;
          chatMessagesEl.innerHTML =
            '<p class="muted small">Join this lobby to view and send chat messages.</p>';
        }
      },
      (error) => {
        console.error("Lobby listener error:", error);
        showMessage(lobbyPageErrorEl, "Failed to load lobby: " + error.message);
      }
    );
  }

  lobbyBackBtn.addEventListener("click", () => {
    if (lobbyReturnView === "mylobbies") {
      openMyLobbies();
    } else if (lobbyReturnView === "commute") {
      openCommutePage();
    } else if (lobbyReturnView === "admin") {
      openAdminPanel();
    } else {
      openDashboard();
    }
  });

  // ===== 10. Send Group Chat Message =====
  chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearMessage(chatErrorEl);

    if (!activeLobbyId || !activeLobbyData) return;
    if (isLobbyExpired(activeLobbyData)) {
      showMessage(chatErrorEl, "This meetup has ended — chat is now locked.");
      return;
    }
    const text = chatInput.value.trim();
    if (!text) return;

    chatSendBtn.disabled = true;
    try {
      await addDoc(collection(db, "lobbies", activeLobbyId, "messages"), {
        text,
        senderId: currentUser.uid,
        senderName: currentUserProfile.name || currentUser.displayName || "Student",
        createdAt: serverTimestamp()
      });
      chatInput.value = "";
      chatInput.focus();
    } catch (error) {
      console.error("Send message failed:", error);
      showMessage(chatErrorEl, "Could not send message: " + error.message);
    } finally {
      chatSendBtn.disabled = false;
    }
  });

  // ===== 11. Leave Lobby =====
  leaveLobbyBtn.addEventListener("click", async () => {
    if (!activeLobbyId || !activeLobbyData) return;
    clearMessage(lobbyPageErrorEl);

    if (new Date(activeLobbyData.dateTime).getTime() <= Date.now()) {
      showMessage(lobbyPageErrorEl, "You cannot leave a lobby after its scheduled start time.");
      return;
    }

    leaveLobbyBtn.disabled = true;
    leaveLobbyBtn.textContent = "Leaving...";

    try {
      const lobbyRef = doc(db, "lobbies", activeLobbyId);
      await runTransaction(db, async (transaction) => {
        const snap = await transaction.get(lobbyRef);
        if (!snap.exists()) {
          throw new Error("Lobby no longer exists.");
        }
        const data = snap.data();
        if (new Date(data.dateTime).getTime() <= Date.now()) {
          throw new Error("You cannot leave a lobby after its scheduled start time.");
        }

        const members = Array.isArray(data.memberIds) ? [...data.memberIds] : [];
        const updatedMembers = members.filter((uid) => uid !== currentUser.uid);

        // If a full lobby drops below maxMembers (or has no limit), reopen it to "open"
        const nextStatus =
          hasMaxLimit(data) && updatedMembers.length >= data.maxMembers ? "full" : "open";

        transaction.update(lobbyRef, {
          memberIds: updatedMembers,
          status: nextStatus
        });
      });

      if (lobbyReturnView === "mylobbies") {
        await openMyLobbies();
      } else if (lobbyReturnView === "commute") {
        await openCommutePage("You left the commute ride.");
      } else if (lobbyReturnView === "admin") {
        await openAdminPanel(activeAdminTab, "You left the lobby.");
      } else {
        await openDashboard("You left the lobby.");
      }
    } catch (error) {
      console.error("Leave lobby failed:", error);
      showMessage(lobbyPageErrorEl, "Could not leave lobby: " + error.message);
    } finally {
      leaveLobbyBtn.disabled = false;
      leaveLobbyBtn.textContent = "Leave Lobby";
    }
  });

  // ===== 12. Report Lobby Modal =====
  function openReportModal() {
    clearMessage(reportErrorEl);
    reportReasonInput.value = "";
    reportModal.classList.remove("hidden");
    reportReasonInput.focus();
  }

  function closeReportModal() {
    reportModal.classList.add("hidden");
  }

  reportLobbyBtn.addEventListener("click", openReportModal);
  reportCloseBtn.addEventListener("click", closeReportModal);
  reportCancelBtn.addEventListener("click", closeReportModal);
  reportModal.addEventListener("click", (e) => {
    if (e.target === reportModal) closeReportModal();
  });

  reportForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearMessage(reportErrorEl);

    const reason = reportReasonInput.value.trim();
    if (!reason) {
      showMessage(reportErrorEl, "Please enter a brief reason for your report.");
      return;
    }

    reportSubmitBtn.disabled = true;
    reportSubmitBtn.textContent = "Submitting...";

    try {
      await addDoc(collection(db, "reports"), {
        lobbyId: activeLobbyId,
        reportedBy: currentUser.uid,
        reason,
        createdAt: serverTimestamp()
      });
      closeReportModal();
      showMessage(lobbyPageStatusEl, "Report submitted. Thank you for helping keep CampusClique safe.");
    } catch (error) {
      console.error("Report failed:", error);
      showMessage(reportErrorEl, "Could not submit report: " + error.message);
    } finally {
      reportSubmitBtn.disabled = false;
      reportSubmitBtn.textContent = "Submit Report";
    }
  });

  // ===== 13. My Lobbies Page (Upcoming & Past) =====
  function renderMyLobbyCards(containerEl, lobbies, emptyText) {
    containerEl.innerHTML = "";
    if (lobbies.length === 0) {
      const p = document.createElement("p");
      p.className = "muted small";
      p.textContent = emptyText;
      containerEl.appendChild(p);
      return;
    }

    for (const lobby of lobbies) {
      const card = document.createElement("article");
      card.className = "lobby-card";

      const top = document.createElement("div");
      top.className = "lobby-card-top";

      const left = document.createElement("div");
      const badges = document.createElement("div");
      badges.className = "badge-row";

      const interestPill = document.createElement("span");
      interestPill.className = isCommuteLobby(lobby) ? "pill pill-commute" : "pill pill-accent";
      interestPill.textContent = formatInterestBadge(lobby.interest);
      badges.appendChild(interestPill);

      const statusPill = document.createElement("span");
      statusPill.className =
        "pill " + (lobby.status === "full" ? "pill-full" : "pill-open");
      statusPill.textContent = capitalize(lobby.status);
      badges.appendChild(statusPill);

      if (isLobbyExpired(lobby)) {
        const endedPill = document.createElement("span");
        endedPill.className = "pill pill-ended";
        endedPill.textContent = "Ended";
        badges.appendChild(endedPill);
      }

      const titleEl = document.createElement("h4");
      titleEl.textContent = lobby.title;

      left.appendChild(badges);
      left.appendChild(titleEl);

      const countEl = document.createElement("span");
      countEl.className = "pill";
      countEl.textContent = formatMemberCount(lobby);

      top.appendChild(left);
      top.appendChild(countEl);

      const meta = document.createElement("div");
      meta.className = "lobby-meta";
      meta.textContent = `📅 ${formatDateTime(lobby.dateTime)} • 📍 ${lobby.location}`;

      const footer = document.createElement("div");
      footer.className = "lobby-card-footer";

      const actSpan = document.createElement("span");
      actSpan.className = "muted small";
      actSpan.textContent = capitalize(lobby.activityType);

      const actionsWrap = document.createElement("div");
      actionsWrap.className = "card-actions";

      if (isAdmin(currentUser)) {
        appendAdminCardButtons(actionsWrap, lobby, "mylobbies", myLobbiesErrorEl);
      }

      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "btn-primary";
      openBtn.textContent = "Open Lobby";
      openBtn.addEventListener("click", () => {
        openLobbyPage(lobby.id, "mylobbies");
      });

      actionsWrap.appendChild(openBtn);
      footer.appendChild(actSpan);
      footer.appendChild(actionsWrap);

      card.appendChild(top);
      card.appendChild(meta);
      card.appendChild(footer);
      containerEl.appendChild(card);
    }
  }

  // ===== 14. Admin Mode Helpers (Edit & Delete Any Lobby) =====
  function appendAdminCardButtons(containerEl, lobby, sourceView, errorEl) {
    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn-outline btn-sm";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => openEditLobbyModal(lobby, sourceView));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn-outline btn-danger-outline btn-sm";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () =>
      handleAdminDeleteLobby(lobby.id, sourceView, errorEl)
    );

    containerEl.appendChild(editBtn);
    containerEl.appendChild(deleteBtn);
  }

  async function handleAdminKickMember(lobbyId, targetUid, displayName, btnEl) {
    if (!isAdmin(currentUser) || !lobbyId || targetUid === currentUser.uid) return;
    if (!confirm(`Remove ${displayName} from this lobby?`)) return;

    clearMessage(lobbyPageErrorEl);
    btnEl.disabled = true;

    try {
      const lobbyRef = doc(db, "lobbies", lobbyId);
      await runTransaction(db, async (transaction) => {
        const snap = await transaction.get(lobbyRef);
        if (!snap.exists()) {
          throw new Error("Lobby no longer exists.");
        }
        const data = snap.data();
        const members = Array.isArray(data.memberIds) ? [...data.memberIds] : [];
        const updatedMembers = members.filter((uid) => uid !== targetUid);

        // Reopen a full lobby if kicking a member drops it below maxMembers
        const nextStatus =
          hasMaxLimit(data) && updatedMembers.length >= data.maxMembers ? "full" : "open";

        transaction.update(lobbyRef, {
          memberIds: updatedMembers,
          status: nextStatus
        });
      });

      showMessage(lobbyPageStatusEl, `Removed ${displayName} from the lobby.`);
    } catch (error) {
      console.error("Failed to kick member:", error);
      showMessage(lobbyPageErrorEl, "Could not remove member: " + error.message);
      btnEl.disabled = false;
    }
  }

  async function handleAdminDeleteMessage(lobbyId, msgId, btnEl) {
    if (!isAdmin(currentUser)) return;
    if (!confirm("Delete this chat message permanently?")) return;

    clearMessage(chatErrorEl);
    btnEl.disabled = true;

    try {
      await deleteDoc(doc(db, "lobbies", lobbyId, "messages", msgId));
    } catch (error) {
      console.error("Failed to delete chat message:", error);
      showMessage(chatErrorEl, "Could not delete message: " + error.message);
      btnEl.disabled = false;
    }
  }

  async function handleAdminDeleteLobby(lobbyId, sourceView, errorEl) {
    if (!isAdmin(currentUser)) return;
    if (!confirm("Delete this lobby permanently?")) return;

    if (errorEl) clearMessage(errorEl);

    try {
      await deleteDoc(doc(db, "lobbies", lobbyId));
      if (sourceView === "lobby") {
        if (lobbyReturnView === "mylobbies") {
          await openMyLobbies();
        } else if (lobbyReturnView === "commute") {
          await openCommutePage("Commute ride deleted.");
        } else if (lobbyReturnView === "admin") {
          await openAdminPanel(activeAdminTab, "Lobby deleted.");
        } else {
          await openDashboard("Lobby deleted.");
        }
      } else if (sourceView === "mylobbies") {
        await openMyLobbies();
      } else if (sourceView === "commute") {
        await openCommutePage("Commute ride deleted.");
      } else if (sourceView === "admin") {
        await openAdminPanel("lobbies", "Lobby deleted.");
      } else {
        await openDashboard("Lobby deleted.");
      }
    } catch (error) {
      console.error("Admin delete failed:", error);
      if (errorEl) showMessage(errorEl, "Could not delete lobby: " + error.message);
    }
  }

  function openEditLobbyModal(lobby, sourceView) {
    if (!isAdmin(currentUser) || !lobby) return;
    editingLobbyId = lobby.id;
    editingLobbySource = sourceView;
    clearMessage(editLobbyErrorEl);

    // Populate interest options including any custom interest
    const interestOptions = [...DEFAULT_INTERESTS];
    for (const item of currentUserProfile?.interests || []) {
      if (!interestOptions.includes(item)) interestOptions.push(item);
    }
    if (lobby.interest && !interestOptions.includes(lobby.interest)) {
      interestOptions.push(lobby.interest);
    }

    editLobbyInterestSelect.innerHTML = "";
    for (const item of interestOptions) {
      const opt = document.createElement("option");
      opt.value = item;
      opt.textContent = capitalize(item);
      editLobbyInterestSelect.appendChild(opt);
    }

    editLobbyTitleInput.value = lobby.title || "";
    editLobbyInterestSelect.value = lobby.interest || interestOptions[0];
    editLobbyActivitySelect.value = lobby.activityType || "canteen hangout";

    const parsed = new Date(lobby.dateTime);
    editLobbyDateTimeInput.value = Number.isNaN(parsed.getTime())
      ? ""
      : toLocalInputString(parsed);

    const standardLocations = ["Canteen", "Ground", "Library"];
    if (standardLocations.includes(lobby.location)) {
      editLobbyLocationSelect.value = lobby.location;
      editLobbyLocationOtherWrap.classList.add("hidden");
      editLobbyLocationOtherInput.value = "";
    } else {
      editLobbyLocationSelect.value = "Other";
      editLobbyLocationOtherWrap.classList.remove("hidden");
      editLobbyLocationOtherInput.value = lobby.location || "";
    }

    editLobbyMaxMembersInput.value = hasMaxLimit(lobby) ? String(lobby.maxMembers) : "";
    editLobbyStatusSelect.value = lobby.status || "open";
    editLobbyModal.classList.remove("hidden");
    editLobbyTitleInput.focus();
  }

  function closeEditLobbyModal() {
    editLobbyModal.classList.add("hidden");
    editingLobbyId = null;
  }

  editLobbyLocationSelect.addEventListener("change", () => {
    if (editLobbyLocationSelect.value === "Other") {
      editLobbyLocationOtherWrap.classList.remove("hidden");
    } else {
      editLobbyLocationOtherWrap.classList.add("hidden");
      editLobbyLocationOtherInput.value = "";
    }
  });

  editLobbyCloseBtn.addEventListener("click", closeEditLobbyModal);
  editLobbyCancelBtn.addEventListener("click", closeEditLobbyModal);
  editLobbyModal.addEventListener("click", (e) => {
    if (e.target === editLobbyModal) closeEditLobbyModal();
  });

  editLobbyForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isAdmin(currentUser) || !editingLobbyId) return;
    clearMessage(editLobbyErrorEl);

    const title = editLobbyTitleInput.value.trim();
    const interest = editLobbyInterestSelect.value;
    const activityType = editLobbyActivitySelect.value;
    const rawDateTime = editLobbyDateTimeInput.value;
    const locationChoice = editLobbyLocationSelect.value;
    const customLocation = editLobbyLocationOtherInput.value.trim();
    const location = locationChoice === "Other" ? customLocation : locationChoice;
    const maxMembersResult = parseOptionalMaxMembers(editLobbyMaxMembersInput.value);
    const status = editLobbyStatusSelect.value;

    if (!title || !interest || !activityType || !rawDateTime || !location) {
      showMessage(editLobbyErrorEl, "Please fill in all lobby fields.");
      return;
    }
    const parsedDate = new Date(rawDateTime);
    if (Number.isNaN(parsedDate.getTime())) {
      showMessage(editLobbyErrorEl, "Please enter a valid date and time.");
      return;
    }
    if (!maxMembersResult.valid) {
      showMessage(editLobbyErrorEl, maxMembersResult.error);
      return;
    }
    const maxMembers = maxMembersResult.value;

    const existingLobby =
      allLobbiesCache.find((l) => l.id === editingLobbyId) || activeLobbyData;
    const currentCount = Array.isArray(existingLobby?.memberIds)
      ? existingLobby.memberIds.length
      : 0;
    if (maxMembers !== null && maxMembers < currentCount) {
      showMessage(
        editLobbyErrorEl,
        `Cannot set max members to ${maxMembers} because ${currentCount} members are already in this lobby.`
      );
      return;
    }
    if (maxMembers !== null && currentCount >= maxMembers && status === "open") {
      showMessage(
        editLobbyErrorEl,
        "This lobby already reached max members, so status must be Full."
      );
      return;
    }

    editLobbySaveBtn.disabled = true;
    editLobbySaveBtn.textContent = "Saving...";

    try {
      await updateDoc(doc(db, "lobbies", editingLobbyId), {
        title,
        interest,
        activityType,
        dateTime: parsedDate.toISOString(),
        location,
        maxMembers,
        status
      });

      const savedSource = editingLobbySource;
      closeEditLobbyModal();

      if (savedSource === "lobby") {
        showMessage(lobbyPageStatusEl, "Lobby updated.");
      } else if (savedSource === "mylobbies") {
        await openMyLobbies();
      } else if (savedSource === "commute") {
        await openCommutePage("Commute ride updated.");
      } else if (savedSource === "admin") {
        await openAdminPanel("lobbies", "Lobby updated.");
      } else {
        await openDashboard("Lobby updated.");
      }
    } catch (error) {
      console.error("Admin update failed:", error);
      showMessage(editLobbyErrorEl, "Could not update lobby: " + error.message);
    } finally {
      editLobbySaveBtn.disabled = false;
      editLobbySaveBtn.textContent = "Save Changes";
    }
  });

  adminLobbyEditBtn.addEventListener("click", () => {
    if (activeLobbyData) {
      openEditLobbyModal(activeLobbyData, "lobby");
    }
  });

  adminLobbyDeleteBtn.addEventListener("click", () => {
    if (activeLobbyId) {
      handleAdminDeleteLobby(activeLobbyId, "lobby", lobbyPageErrorEl);
    }
  });

  async function openMyLobbies() {
    cleanupLobbyListeners();
    setActiveNav(navMyLobbiesBtn);
    clearMessage(myLobbiesErrorEl);
    showView(myLobbiesView);

    upcomingLobbiesListEl.innerHTML = '<p class="muted small">Loading...</p>';
    pastLobbiesListEl.innerHTML = "";

    try {
      const q = query(
        collection(db, "lobbies"),
        where("memberIds", "array-contains", currentUser.uid)
      );
      const snap = await getDocs(q);
      const myLobbies = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

      const nowMs = Date.now();
      const upcoming = myLobbies
        .filter((l) => !isLobbyExpired(l) && new Date(l.dateTime).getTime() >= nowMs)
        .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());

      const past = myLobbies
        .filter((l) => isLobbyExpired(l) || new Date(l.dateTime).getTime() < nowMs)
        .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());

      renderMyLobbyCards(
        upcomingLobbiesListEl,
        upcoming,
        "You have no upcoming lobbies yet. Join or create one from the Dashboard!"
      );
      renderMyLobbyCards(
        pastLobbiesListEl,
        past,
        "No past lobbies yet."
      );
    } catch (error) {
      console.error("Failed to load My Lobbies:", error);
      upcomingLobbiesListEl.innerHTML = "";
      showMessage(myLobbiesErrorEl, "Could not load your lobbies: " + error.message);
    }
  }

  // ===== 15. Admin & Moderation Panel (Students, Reports, All Lobbies) =====
  function switchAdminTab(tabName) {
    activeAdminTab = tabName;

    const tabs = [
      { key: "users", btn: adminTabUsersBtn, panel: adminPanelUsersEl },
      { key: "reports", btn: adminTabReportsBtn, panel: adminPanelReportsEl },
      { key: "lobbies", btn: adminTabLobbiesBtn, panel: adminPanelLobbiesEl }
    ];

    for (const tab of tabs) {
      const isSelected = tab.key === tabName;
      tab.btn.classList.toggle("active", isSelected);
      tab.btn.setAttribute("aria-selected", String(isSelected));
      tab.panel.classList.toggle("hidden", !isSelected);
    }
  }

  function updateAdminStats() {
    const expiredCount = allLobbiesCache.filter((l) => isLobbyExpired(l)).length;
    adminStatUsersEl.textContent = String(allUsersCache.length);
    adminStatReportsEl.textContent = String(allReportsCache.length);
    adminStatLobbiesEl.textContent = String(allLobbiesCache.length);
    adminStatExpiredEl.textContent = String(expiredCount);
    adminReportsCountPillEl.textContent = String(allReportsCache.length);
  }

  async function openAdminPanel(tabName = activeAdminTab, statusMessage = "") {
    if (!isAdmin(currentUser)) return;
    cleanupLobbyListeners();
    setActiveNav(navAdminBtn);
    clearMessage(adminErrorEl);

    if (statusMessage) {
      showMessage(adminStatusEl, statusMessage);
    } else {
      clearMessage(adminStatusEl);
    }

    showView(adminView);
    switchAdminTab(tabName);

    adminUsersListEl.innerHTML = '<p class="muted small">Loading students...</p>';
    adminReportsListEl.innerHTML = '<p class="muted small">Loading reports...</p>';
    adminLobbiesListEl.innerHTML = '<p class="muted small">Loading lobbies...</p>';

    const [usersRes, bannedRes, reportsRes, lobbiesRes] = await Promise.allSettled([
      getDocs(collection(db, "users")),
      getDocs(collection(db, "bannedUsers")),
      getDocs(collection(db, "reports")),
      fetchAllLobbies()
    ]);

    const errors = [];

    if (usersRes.status === "fulfilled") {
      allUsersCache = usersRes.value.docs.map((d) => ({ id: d.id, ...d.data() }));
    } else {
      allUsersCache = [];
      errors.push(`users: ${usersRes.reason.message}`);
    }

    if (bannedRes.status === "fulfilled") {
      allBannedUsersCache = bannedRes.value.docs.map((d) => ({ id: d.id, ...d.data() }));
    } else {
      allBannedUsersCache = [];
      errors.push(`bannedUsers (deploy firestore.rules to enable Ban/Unban): ${bannedRes.reason.message}`);
    }

    if (reportsRes.status === "fulfilled") {
      allReportsCache = reportsRes.value.docs.map((d) => ({ id: d.id, ...d.data() }));
    } else {
      allReportsCache = [];
      errors.push(`reports: ${reportsRes.reason.message}`);
    }

    if (lobbiesRes.status === "rejected") {
      allLobbiesCache = [];
      errors.push(`lobbies: ${lobbiesRes.reason.message}`);
    }

    updateAdminStats();
    renderAdminUsers();
    renderAdminReports();
    renderAdminLobbies();

    if (errors.length > 0) {
      console.error("Admin Panel partial load errors:", errors);
      showMessage(adminErrorEl, "Some admin data could not load — " + errors.join(" | "));
    }
  }

  function renderAdminUsers() {
    const search = adminUserSearchInput.value.trim().toLowerCase();
    const yearFilter = adminUserYearSelect.value || "all";
    const divFilter = adminUserDivisionInput.value.trim().toLowerCase();
    const bannedById = new Map(allBannedUsersCache.map((b) => [b.id, b]));

    const filtered = allUsersCache
      .filter((user) => {
        const matchesYear = yearFilter === "all" || user.year === yearFilter;
        const matchesDiv =
          !divFilter || String(user.division || "").toLowerCase().includes(divFilter);
        const haystack = [user.name, user.rollNo, user.email]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        const matchesSearch = !search || haystack.includes(search);
        return matchesYear && matchesDiv && matchesSearch;
      })
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));

    adminUsersSummaryEl.textContent = `Showing ${filtered.length} of ${allUsersCache.length} registered students`;
    adminUsersListEl.innerHTML = "";

    if (filtered.length === 0) {
      const empty = document.createElement("p");
      empty.className = "muted small";
      empty.textContent = "No student profiles match your current filter.";
      adminUsersListEl.appendChild(empty);
    } else {
      for (const student of filtered) {
        const card = document.createElement("article");
        card.className = "admin-item-card";

        const header = document.createElement("div");
        header.className = "admin-item-header";

        const titleWrap = document.createElement("div");
        const nameEl = document.createElement("h4");
        const isSelf = student.id === currentUser.uid;
        const isBanned = bannedById.has(student.id);
        nameEl.textContent = isSelf ? `${student.name || "Unnamed"} (You)` : student.name || "Unnamed";

        const subEl = document.createElement("p");
        subEl.className = "muted small";
        subEl.textContent = `${student.year || "?"} • Div ${student.division || "?"} • Roll ${student.rollNo || "?"}`;

        if (isBanned) {
          const banPill = document.createElement("span");
          banPill.className = "pill pill-full mb-12";
          banPill.textContent = "Suspended";
          titleWrap.appendChild(banPill);
        }

        titleWrap.appendChild(nameEl);
        titleWrap.appendChild(subEl);
        header.appendChild(titleWrap);

        if (!isSelf) {
          const actionsWrap = document.createElement("div");
          actionsWrap.className = "card-actions";

          if (isBanned) {
            const unbanBtn = document.createElement("button");
            unbanBtn.type = "button";
            unbanBtn.className = "btn-outline btn-sm";
            unbanBtn.textContent = "Unban";
            unbanBtn.addEventListener("click", () =>
              handleAdminUnbanUser(student.id, student.name, unbanBtn)
            );
            actionsWrap.appendChild(unbanBtn);
          } else {
            const banBtn = document.createElement("button");
            banBtn.type = "button";
            banBtn.className = "btn-outline btn-danger-outline btn-sm";
            banBtn.textContent = "Ban";
            banBtn.addEventListener("click", () => handleAdminBanUser(student, banBtn));
            actionsWrap.appendChild(banBtn);
          }

          const removeBtn = document.createElement("button");
          removeBtn.type = "button";
          removeBtn.className = "btn-outline btn-danger-outline btn-sm";
          removeBtn.textContent = "Remove";
          removeBtn.addEventListener("click", () => handleAdminDeleteUser(student, removeBtn));
          actionsWrap.appendChild(removeBtn);

          header.appendChild(actionsWrap);
        }

        card.appendChild(header);

        if (student.email) {
          const emailEl = document.createElement("p");
          emailEl.className = "muted small";
          emailEl.textContent = student.email;
          card.appendChild(emailEl);
        }

        if (student.bio) {
          const bioEl = document.createElement("p");
          bioEl.className = "admin-bio";
          bioEl.textContent = `"${student.bio}"`;
          card.appendChild(bioEl);
        }

        const interestsWrap = document.createElement("div");
        interestsWrap.className = "badge-row";
        for (const interest of student.interests || []) {
          const pill = document.createElement("span");
          pill.className = "pill pill-accent";
          pill.textContent = capitalize(interest);
          interestsWrap.appendChild(pill);
        }
        card.appendChild(interestsWrap);

        adminUsersListEl.appendChild(card);
      }
    }

    renderAdminBannedUsers();
  }

  function renderAdminBannedUsers() {
    adminBannedListEl.innerHTML = "";
    if (allBannedUsersCache.length === 0) {
      adminBannedSectionEl.classList.add("hidden");
      return;
    }

    adminBannedSectionEl.classList.remove("hidden");
    for (const banDoc of allBannedUsersCache) {
      const card = document.createElement("article");
      card.className = "admin-item-card";

      const header = document.createElement("div");
      header.className = "admin-item-header";

      const info = document.createElement("div");
      const title = document.createElement("h4");
      title.textContent = banDoc.name || banDoc.email || banDoc.id;

      const meta = document.createElement("p");
      meta.className = "muted small";
      meta.textContent = [banDoc.email, `UID: ${banDoc.id}`].filter(Boolean).join(" • ");

      info.appendChild(title);
      info.appendChild(meta);

      const unbanBtn = document.createElement("button");
      unbanBtn.type = "button";
      unbanBtn.className = "btn-outline btn-sm";
      unbanBtn.textContent = "Unban";
      unbanBtn.addEventListener("click", () =>
        handleAdminUnbanUser(banDoc.id, banDoc.name || banDoc.email, unbanBtn)
      );

      header.appendChild(info);
      header.appendChild(unbanBtn);
      card.appendChild(header);

      if (banDoc.reason) {
        const reasonEl = document.createElement("p");
        reasonEl.className = "muted small";
        reasonEl.textContent = `Reason: ${banDoc.reason}`;
        card.appendChild(reasonEl);
      }

      adminBannedListEl.appendChild(card);
    }
  }

  async function handleAdminBanUser(student, btnEl) {
    if (!isAdmin(currentUser) || student.id === currentUser.uid) return;
    const reasonInput = prompt(
      `Suspend "${student.name || student.id}"? Enter an optional reason:`,
      "Violated community guidelines"
    );
    if (reasonInput === null) return;

    const reason = reasonInput.trim().slice(0, 500);
    clearMessage(adminErrorEl);
    btnEl.disabled = true;

    try {
      const banPayload = {
        uid: student.id,
        name: String(student.name || "").slice(0, 80),
        email: String(student.email || "").slice(0, 254),
        reason,
        bannedBy: currentUser.uid,
        createdAt: serverTimestamp()
      };
      await setDoc(doc(db, "bannedUsers", student.id), banPayload);
      allBannedUsersCache = [
        ...allBannedUsersCache.filter((b) => b.id !== student.id),
        { id: student.id, ...banPayload }
      ];
      renderAdminUsers();
      showMessage(adminStatusEl, `Suspended ${student.name || "student"}.`);
    } catch (error) {
      console.error("Failed to ban user:", error);
      showMessage(adminErrorEl, "Could not suspend user: " + error.message);
      btnEl.disabled = false;
    }
  }

  async function handleAdminUnbanUser(uid, label, btnEl) {
    if (!isAdmin(currentUser)) return;
    if (!confirm(`Restore access for "${label || uid}"?`)) return;

    clearMessage(adminErrorEl);
    btnEl.disabled = true;

    try {
      await deleteDoc(doc(db, "bannedUsers", uid));
      allBannedUsersCache = allBannedUsersCache.filter((b) => b.id !== uid);
      renderAdminUsers();
      showMessage(adminStatusEl, `Unbanned ${label || "student"}.`);
    } catch (error) {
      console.error("Failed to unban user:", error);
      showMessage(adminErrorEl, "Could not unban user: " + error.message);
      btnEl.disabled = false;
    }
  }

  async function handleAdminDeleteUser(student, btnEl) {
    if (!isAdmin(currentUser) || student.id === currentUser.uid) return;
    if (!confirm(`Remove profile for "${student.name || student.id}"?`)) return;

    clearMessage(adminErrorEl);
    btnEl.disabled = true;

    try {
      await deleteDoc(doc(db, "users", student.id));
      allUsersCache = allUsersCache.filter((u) => u.id !== student.id);
      updateAdminStats();
      renderAdminUsers();
      renderAdminReports();
      showMessage(adminStatusEl, `Removed profile for ${student.name || "student"}.`);
    } catch (error) {
      console.error("Failed to remove user profile:", error);
      showMessage(adminErrorEl, "Could not remove profile: " + error.message);
      btnEl.disabled = false;
    }
  }

  function renderAdminReports() {
    const usersById = new Map(allUsersCache.map((u) => [u.id, u]));
    const lobbiesById = new Map(allLobbiesCache.map((l) => [l.id, l]));

    const sorted = [...allReportsCache].sort((a, b) => {
      const aMs = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
      const bMs = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
      return bMs - aMs;
    });

    adminReportsListEl.innerHTML = "";

    if (sorted.length === 0) {
      const empty = document.createElement("p");
      empty.className = "muted small";
      empty.textContent = "No reports right now. Everything looks clean!";
      adminReportsListEl.appendChild(empty);
      return;
    }

    for (const report of sorted) {
      const card = document.createElement("article");
      card.className = "admin-item-card";

      const lobby = lobbiesById.get(report.lobbyId);
      const reporter = usersById.get(report.reportedBy);

      const header = document.createElement("div");
      header.className = "admin-item-header";

      const infoWrap = document.createElement("div");
      const titleEl = document.createElement("h4");
      titleEl.textContent = lobby ? lobby.title : `Deleted Lobby (${report.lobbyId})`;

      const metaEl = document.createElement("p");
      metaEl.className = "muted small";
      const reporterLabel = reporter
        ? `${reporter.name} (Roll ${reporter.rollNo} • ${reporter.year} Div ${reporter.division})`
        : report.reportedBy;
      const timeLabel = report.createdAt?.toDate
        ? formatDateTime(report.createdAt.toDate().toISOString())
        : "Unknown time";
      metaEl.textContent = `Reported by ${reporterLabel} • ${timeLabel}`;

      infoWrap.appendChild(titleEl);
      infoWrap.appendChild(metaEl);

      const actionsWrap = document.createElement("div");
      actionsWrap.className = "card-actions";

      if (lobby) {
        const openBtn = document.createElement("button");
        openBtn.type = "button";
        openBtn.className = "btn-outline btn-sm";
        openBtn.textContent = "Open Lobby";
        openBtn.addEventListener("click", () => openLobbyPage(lobby.id, "admin"));
        actionsWrap.appendChild(openBtn);
      }

      const dismissBtn = document.createElement("button");
      dismissBtn.type = "button";
      dismissBtn.className = "btn-outline btn-danger-outline btn-sm";
      dismissBtn.textContent = "Dismiss";
      dismissBtn.addEventListener("click", () => handleAdminDismissReport(report.id, dismissBtn));
      actionsWrap.appendChild(dismissBtn);

      header.appendChild(infoWrap);
      header.appendChild(actionsWrap);

      const reasonBox = document.createElement("div");
      reasonBox.className = "report-reason-box";
      reasonBox.textContent = report.reason;

      card.appendChild(header);
      card.appendChild(reasonBox);
      adminReportsListEl.appendChild(card);
    }
  }

  async function handleAdminDismissReport(reportId, btnEl) {
    if (!isAdmin(currentUser)) return;
    if (!confirm("Dismiss and delete this report?")) return;

    clearMessage(adminErrorEl);
    btnEl.disabled = true;

    try {
      await deleteDoc(doc(db, "reports", reportId));
      allReportsCache = allReportsCache.filter((r) => r.id !== reportId);
      updateAdminStats();
      renderAdminReports();
      showMessage(adminStatusEl, "Report dismissed.");
    } catch (error) {
      console.error("Failed to dismiss report:", error);
      showMessage(adminErrorEl, "Could not dismiss report: " + error.message);
      btnEl.disabled = false;
    }
  }

  function renderAdminLobbies() {
    const nowMs = Date.now();
    const search = adminLobbySearchInput.value.trim().toLowerCase();
    const stateFilter = adminLobbyFilterSelect.value || "all";

    const filtered = allLobbiesCache
      .filter((lobby) => {
        const expired = isLobbyExpired(lobby);
        const past = !expired && new Date(lobby.dateTime).getTime() < nowMs;
        const full = !expired && !past && isLobbyFull(lobby);
        const open = !expired && !past && !full;

        let matchesState = true;
        if (stateFilter === "open") matchesState = open;
        else if (stateFilter === "full") matchesState = full;
        else if (stateFilter === "past") matchesState = past;
        else if (stateFilter === "expired") matchesState = expired;

        const haystack = [lobby.title, lobby.interest, lobby.location, lobby.activityType]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        const matchesSearch = !search || haystack.includes(search);

        return matchesState && matchesSearch;
      })
      .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());

    adminLobbiesSummaryEl.textContent = `Showing ${filtered.length} of ${allLobbiesCache.length} total lobbies`;
    adminLobbiesListEl.innerHTML = "";

    if (filtered.length === 0) {
      const empty = document.createElement("p");
      empty.className = "muted small";
      empty.textContent = "No lobbies match your current filter.";
      adminLobbiesListEl.appendChild(empty);
      return;
    }

    for (const lobby of filtered) {
      const expired = isLobbyExpired(lobby);
      const past = !expired && new Date(lobby.dateTime).getTime() < nowMs;

      const card = document.createElement("article");
      card.className = "lobby-card";

      const top = document.createElement("div");
      top.className = "lobby-card-top";

      const left = document.createElement("div");
      const badges = document.createElement("div");
      badges.className = "badge-row";

      const interestPill = document.createElement("span");
      interestPill.className = isCommuteLobby(lobby) ? "pill pill-commute" : "pill pill-accent";
      interestPill.textContent = formatInterestBadge(lobby.interest);
      badges.appendChild(interestPill);

      const activityPill = document.createElement("span");
      activityPill.className = "pill";
      activityPill.textContent = capitalize(lobby.activityType);
      badges.appendChild(activityPill);

      const statusPill = document.createElement("span");
      statusPill.className = "pill " + (lobby.status === "full" ? "pill-full" : "pill-open");
      statusPill.textContent = capitalize(lobby.status);
      badges.appendChild(statusPill);

      if (expired) {
        const endedPill = document.createElement("span");
        endedPill.className = "pill pill-ended";
        endedPill.textContent = "Expired";
        badges.appendChild(endedPill);
      } else if (past) {
        const pastPill = document.createElement("span");
        pastPill.className = "pill pill-ended";
        pastPill.textContent = "Past (<24h)";
        badges.appendChild(pastPill);
      }

      const titleEl = document.createElement("h4");
      titleEl.textContent = lobby.title;

      left.appendChild(badges);
      left.appendChild(titleEl);

      const countEl = document.createElement("span");
      countEl.className = "pill";
      countEl.textContent = formatMemberCount(lobby);

      top.appendChild(left);
      top.appendChild(countEl);

      const meta = document.createElement("div");
      meta.className = "lobby-meta";
      meta.textContent = `📅 ${formatDateTime(lobby.dateTime)} • 📍 ${lobby.location}`;

      const footer = document.createElement("div");
      footer.className = "lobby-card-footer";

      const idSpan = document.createElement("span");
      idSpan.className = "muted small";
      idSpan.textContent = `ID: ${lobby.id}`;

      const actionsWrap = document.createElement("div");
      actionsWrap.className = "card-actions";
      appendAdminCardButtons(actionsWrap, lobby, "admin", adminErrorEl);

      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "btn-outline btn-sm";
      openBtn.textContent = "Open";
      openBtn.addEventListener("click", () => openLobbyPage(lobby.id, "admin"));
      actionsWrap.appendChild(openBtn);

      footer.appendChild(idSpan);
      footer.appendChild(actionsWrap);

      card.appendChild(top);
      card.appendChild(meta);
      card.appendChild(footer);
      adminLobbiesListEl.appendChild(card);
    }
  }

  adminRefreshBtn.addEventListener("click", () => openAdminPanel(activeAdminTab));
  adminTabUsersBtn.addEventListener("click", () => switchAdminTab("users"));
  adminTabReportsBtn.addEventListener("click", () => switchAdminTab("reports"));
  adminTabLobbiesBtn.addEventListener("click", () => switchAdminTab("lobbies"));
  adminUserSearchInput.addEventListener("input", renderAdminUsers);
  adminUserYearSelect.addEventListener("change", renderAdminUsers);
  adminUserDivisionInput.addEventListener("input", renderAdminUsers);
  adminLobbySearchInput.addEventListener("input", renderAdminLobbies);
  adminLobbyFilterSelect.addEventListener("change", renderAdminLobbies);

  // ===== 16. Campus Commute / Travel Buddy Matching =====
  function populateCommuteDropdowns() {
    const routesSet = new Set(COMMUTE_ROUTES);
    for (const lobby of allLobbiesCache) {
      if (isCommuteLobby(lobby)) {
        const { destination } = getCommuteMeta(lobby);
        if (destination) routesSet.add(destination);
      }
    }

    // Quick match destination dropdown
    const prevMatchDest = commuteMatchDestSelect.value || COMMUTE_ROUTES[0];
    commuteMatchDestSelect.innerHTML = "";
    const anyOpt = document.createElement("option");
    anyOpt.value = "any";
    anyOpt.textContent = "Any route";
    commuteMatchDestSelect.appendChild(anyOpt);
    for (const route of routesSet) {
      const opt = document.createElement("option");
      opt.value = route;
      opt.textContent = route;
      commuteMatchDestSelect.appendChild(opt);
    }
    const matchOtherOpt = document.createElement("option");
    matchOtherOpt.value = "Other";
    matchOtherOpt.textContent = "Other";
    commuteMatchDestSelect.appendChild(matchOtherOpt);

    commuteMatchDestSelect.value =
      prevMatchDest === "any" || prevMatchDest === "Other" || routesSet.has(prevMatchDest)
        ? prevMatchDest
        : COMMUTE_ROUTES[0];
    commuteMatchDestOtherWrap.classList.toggle("hidden", commuteMatchDestSelect.value !== "Other");

    // Create commute destination dropdown
    const prevCreateDest = commuteDestSelect.value || COMMUTE_ROUTES[0];
    commuteDestSelect.innerHTML = "";
    for (const route of COMMUTE_ROUTES) {
      const opt = document.createElement("option");
      opt.value = route;
      opt.textContent = route;
      commuteDestSelect.appendChild(opt);
    }
    const otherOpt = document.createElement("option");
    otherOpt.value = "Other";
    otherOpt.textContent = "Other";
    commuteDestSelect.appendChild(otherOpt);
    commuteDestSelect.value =
      prevCreateDest === "Other" || COMMUTE_ROUTES.includes(prevCreateDest)
        ? prevCreateDest
        : COMMUTE_ROUTES[0];

    // Active rides filter dropdown
    const prevFilterDest = commuteFilterDestSelect.value || "all";
    commuteFilterDestSelect.innerHTML = "";
    const allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = "All routes";
    commuteFilterDestSelect.appendChild(allOpt);
    for (const route of routesSet) {
      const opt = document.createElement("option");
      opt.value = route;
      opt.textContent = route;
      commuteFilterDestSelect.appendChild(opt);
    }
    commuteFilterDestSelect.value = routesSet.has(prevFilterDest) ? prevFilterDest : "all";
  }

  function setDefaultCommuteTimes() {
    const now = new Date();
    const minStr = toLocalInputString(now);
    commuteDateTimeInput.min = minStr;
    commuteMatchTimeInput.min = minStr;

    const suggested = new Date(now.getTime() + 30 * 60 * 1000);
    suggested.setSeconds(0, 0);
    const defaultStr = toLocalInputString(suggested);

    if (!commuteDateTimeInput.value) {
      commuteDateTimeInput.value = defaultStr;
    }
    if (!commuteMatchTimeInput.value) {
      commuteMatchTimeInput.value = defaultStr;
    }
  }

  async function openCommutePage(statusMessage = "") {
    cleanupLobbyListeners();
    setActiveNav(navCommuteBtn);
    clearMessage(commuteMatchErrorEl);
    clearMessage(createCommuteErrorEl);
    clearMessage(commuteJoinErrorEl);

    if (statusMessage) {
      showMessage(commuteStatusEl, statusMessage);
    } else {
      clearMessage(commuteStatusEl);
    }

    showView(commuteView);
    setDefaultCommuteTimes();
    commuteRidesListEl.innerHTML = '<p class="muted small">Loading commute rides...</p>';

    try {
      await fetchAllLobbies();
      populateCommuteDropdowns();
      renderCommuteRides();
    } catch (error) {
      console.error("Failed to load commute rides:", error);
      commuteRidesListEl.innerHTML = "";
      showMessage(commuteJoinErrorEl, "Could not load commute rides: " + error.message);
    }
  }

  function renderCommuteRides() {
    clearMessage(commuteJoinErrorEl);
    const nowMs = Date.now();
    const destFilter = commuteFilterDestSelect.value || "all";
    const modeFilter = commuteFilterModeSelect.value || "all";

    const rides = allLobbiesCache
      .filter((lobby) => {
        if (!isCommuteLobby(lobby) || isLobbyExpired(lobby)) return false;
        const isUpcoming = new Date(lobby.dateTime).getTime() >= nowMs;
        const isJoined = Array.isArray(lobby.memberIds) && lobby.memberIds.includes(currentUser.uid);
        const isOpen = lobby.status === "open" && Array.isArray(lobby.memberIds) && !isLobbyFull(lobby);
        const visible = isAdmin(currentUser) || isJoined ? isUpcoming : isUpcoming && isOpen;
        if (!visible) return false;

        const { destination, mode } = getCommuteMeta(lobby);
        const matchesDest = destFilter === "all" || destination === destFilter;
        const matchesMode = modeFilter === "all" || mode === modeFilter;
        return matchesDest && matchesMode;
      })
      .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());

    commuteRidesListEl.innerHTML = "";

    if (rides.length === 0) {
      const empty = document.createElement("p");
      empty.className = "muted small";
      empty.textContent =
        'No active commute rides for this route yet. Post one on the left or click "Find Ride Buddy" above!';
      commuteRidesListEl.appendChild(empty);
      return;
    }

    for (const ride of rides) {
      const { destination, mode, icon } = getCommuteMeta(ride);
      const isJoined = ride.memberIds.includes(currentUser.uid);
      const isFull = isLobbyFull(ride);

      const card = document.createElement("article");
      card.className = "lobby-card" + (isJoined ? " matched" : "");

      const top = document.createElement("div");
      top.className = "lobby-card-top";

      const titleWrap = document.createElement("div");
      const badges = document.createElement("div");
      badges.className = "badge-row";

      const modePill = document.createElement("span");
      modePill.className = "pill pill-commute";
      modePill.textContent = `${icon} ${mode}`;
      badges.appendChild(modePill);

      const destPill = document.createElement("span");
      destPill.className = "pill pill-accent";
      destPill.textContent = `To ${destination}`;
      badges.appendChild(destPill);

      if (isFull) {
        const fullPill = document.createElement("span");
        fullPill.className = "pill pill-full";
        fullPill.textContent = "Full";
        badges.appendChild(fullPill);
      }

      const titleEl = document.createElement("h4");
      titleEl.textContent = ride.title;

      titleWrap.appendChild(badges);
      titleWrap.appendChild(titleEl);

      const seatsEl = document.createElement("span");
      seatsEl.className = "pill";
      seatsEl.textContent = `${formatMemberCount(ride)} seats`;

      top.appendChild(titleWrap);
      top.appendChild(seatsEl);

      const meta = document.createElement("div");
      meta.className = "lobby-meta";
      const whenSpan = document.createElement("span");
      whenSpan.textContent = `🕒 ${formatDateTime(ride.dateTime)}`;
      const whereSpan = document.createElement("span");
      whereSpan.textContent = `🚪 Pickup: ${ride.location}`;
      meta.appendChild(whenSpan);
      meta.appendChild(whereSpan);

      const footer = document.createElement("div");
      footer.className = "lobby-card-footer";

      const statusNote = document.createElement("span");
      statusNote.className = "muted small";
      statusNote.textContent = isJoined
        ? "You are on this ride"
        : isFull
          ? "Ride is full"
          : "Open seat available";

      const actionsWrap = document.createElement("div");
      actionsWrap.className = "card-actions";

      if (isAdmin(currentUser)) {
        appendAdminCardButtons(actionsWrap, ride, "commute", commuteJoinErrorEl);
      }

      const actionBtn = document.createElement("button");
      actionBtn.type = "button";
      if (isJoined || (isFull && isAdmin(currentUser))) {
        actionBtn.className = "btn-outline";
        actionBtn.textContent = "Open Ride";
        actionBtn.addEventListener("click", () => openLobbyPage(ride.id, "commute"));
      } else {
        actionBtn.className = "btn-primary";
        actionBtn.textContent = "Join Ride";
        actionBtn.addEventListener("click", () => handleJoinCommuteRide(ride.id, actionBtn));
      }

      actionsWrap.appendChild(actionBtn);
      footer.appendChild(statusNote);
      footer.appendChild(actionsWrap);

      card.appendChild(top);
      card.appendChild(meta);
      card.appendChild(footer);
      commuteRidesListEl.appendChild(card);
    }
  }

  async function handleJoinCommuteRide(rideId, btnEl) {
    clearMessage(commuteJoinErrorEl);
    btnEl.disabled = true;
    btnEl.textContent = "Joining...";

    try {
      await joinLobbyTransaction(rideId);
      await openLobbyPage(rideId, "commute", "You joined the commute ride! Coordinate pickup in chat.");
    } catch (error) {
      console.error("Join commute failed:", error);
      showMessage(commuteJoinErrorEl, error.message);
      await fetchAllLobbies();
      renderCommuteRides();
    } finally {
      btnEl.disabled = false;
      btnEl.textContent = "Join Ride";
    }
  }

  commuteMatchDestSelect.addEventListener("change", () => {
    clearMessage(commuteMatchErrorEl);
    if (commuteMatchDestSelect.value === "Other") {
      commuteMatchDestOtherWrap.classList.remove("hidden");
      commuteMatchDestOtherInput.focus();
    } else {
      commuteMatchDestOtherWrap.classList.add("hidden");
      commuteMatchDestOtherInput.value = "";
    }
  });

  commuteDestSelect.addEventListener("change", () => {
    if (commuteDestSelect.value === "Other") {
      commuteDestOtherWrap.classList.remove("hidden");
      commuteDestOtherInput.focus();
    } else {
      commuteDestOtherWrap.classList.add("hidden");
      commuteDestOtherInput.value = "";
    }
  });

  commutePickupSelect.addEventListener("change", () => {
    if (commutePickupSelect.value === "Other") {
      commutePickupOtherWrap.classList.remove("hidden");
    } else {
      commutePickupOtherWrap.classList.add("hidden");
      commutePickupOtherInput.value = "";
    }
  });

  commuteFilterDestSelect.addEventListener("change", renderCommuteRides);
  commuteFilterModeSelect.addEventListener("change", renderCommuteRides);

  createCommuteForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearMessage(createCommuteErrorEl);

    const destChoice = commuteDestSelect.value;
    const customDest = commuteDestOtherInput.value.trim();
    const destination = (destChoice === "Other" ? customDest : destChoice).slice(0, 32);
    const mode = commuteModeSelect.value;
    const rawDateTime = commuteDateTimeInput.value;
    const pickupChoice = commutePickupSelect.value;
    const customPickup = commutePickupOtherInput.value.trim();
    const pickup = pickupChoice === "Other" ? customPickup : pickupChoice;
    const note = commuteNoteInput.value.trim();
    const maxMembers = Number.parseInt(commuteMaxMembersInput.value, 10);

    if (destChoice === "Other" && !customDest) {
      showMessage(createCommuteErrorEl, "Please enter a custom destination.");
      return;
    }
    if (!destination || !mode || !rawDateTime) {
      showMessage(createCommuteErrorEl, "Please choose a destination, travel mode, and departure time.");
      return;
    }
    if (pickupChoice === "Other" && !customPickup) {
      showMessage(createCommuteErrorEl, "Please enter a pickup spot.");
      return;
    }
    if (!Number.isInteger(maxMembers) || maxMembers < 2 || maxMembers > 10) {
      showMessage(createCommuteErrorEl, "Seats must be between 2 and 10.");
      return;
    }

    const parsedDate = new Date(rawDateTime);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.getTime() <= Date.now()) {
      showMessage(createCommuteErrorEl, "Please choose a future departure date and time.");
      return;
    }

    createCommuteBtn.disabled = true;
    createCommuteBtn.textContent = "Posting...";

    try {
      await fetchAllLobbies();
      const userCommutes = getUserUpcomingCommutes(allLobbiesCache);

      if (!isAdmin(currentUser) && userCommutes.length >= MAX_ACTIVE_COMMUTE_RIDES) {
        showMessage(
          createCommuteErrorEl,
          `You can only be in up to ${MAX_ACTIVE_COMMUTE_RIDES} active upcoming commute rides at a time.`
        );
        return;
      }

      const conflict = hasTimeConflict(parsedDate.toISOString(), userCommutes);
      if (conflict) {
        showMessage(
          createCommuteErrorEl,
          `Time conflict with your ride "${conflict.title}" (${formatDateTime(conflict.dateTime)}).`
        );
        return;
      }

      const baseTitle = `${mode} to ${destination}`;
      const title = (note ? `${baseTitle} — ${note}` : baseTitle).slice(0, 80);

      const newRide = {
        title,
        interest: `${COMMUTE_PREFIX}${destination}`,
        activityType: "other",
        dateTime: parsedDate.toISOString(),
        location: pickup,
        maxMembers,
        memberIds: [currentUser.uid],
        createdBy: currentUser.uid,
        status: "open"
      };

      const docRef = await addDoc(collection(db, "lobbies"), newRide);
      createCommuteForm.reset();
      commuteDestOtherWrap.classList.add("hidden");
      commutePickupOtherWrap.classList.add("hidden");
      commuteMaxMembersInput.value = "3";

      await openLobbyPage(
        docRef.id,
        "commute",
        "Commute ride posted! Coordinate pickup with your travel buddies in chat."
      );
    } catch (error) {
      console.error("Failed to create commute ride:", error);
      showMessage(createCommuteErrorEl, "Could not post ride: " + error.message);
    } finally {
      createCommuteBtn.disabled = false;
      createCommuteBtn.textContent = "Post Commute Ride";
    }
  });

  commuteAutoMatchBtn.addEventListener("click", async () => {
    clearMessage(commuteMatchErrorEl);
    clearMessage(commuteJoinErrorEl);
    clearMessage(commuteStatusEl);

    const destChoice = commuteMatchDestSelect.value;
    const customMatchDest = commuteMatchDestOtherInput.value.trim().slice(0, 32);
    if (destChoice === "Other" && !customMatchDest) {
      showMessage(commuteMatchErrorEl, "Please enter a custom destination.");
      commuteMatchDestOtherInput.focus();
      return;
    }

    const targetDest = destChoice === "Other" ? customMatchDest : destChoice;
    const targetMode = commuteMatchModeSelect.value;
    const rawTime = commuteMatchTimeInput.value;
    const targetMs = rawTime ? new Date(rawTime).getTime() : Date.now() + 30 * 60 * 1000;

    if (Number.isNaN(targetMs) || targetMs <= Date.now()) {
      showMessage(commuteMatchErrorEl, "Please pick a future departure time to match a ride.");
      return;
    }

    commuteAutoMatchBtn.disabled = true;
    commuteAutoMatchBtn.textContent = "Matching...";

    try {
      await fetchAllLobbies();
      const nowMs = Date.now();
      const userCommutes = getUserUpcomingCommutes(allLobbiesCache);

      if (!isAdmin(currentUser) && userCommutes.length >= MAX_ACTIVE_COMMUTE_RIDES) {
        showMessage(
          commuteMatchErrorEl,
          `You can only be in up to ${MAX_ACTIVE_COMMUTE_RIDES} active upcoming commute rides at a time.`
        );
        return;
      }

      // Match open commute rides on the same route within +-60 minutes of target departure time
      const candidates = allLobbiesCache.filter((lobby) => {
        if (!isCommuteLobby(lobby) || isLobbyExpired(lobby)) return false;
        const isOpen = lobby.status === "open" && Array.isArray(lobby.memberIds) && !isLobbyFull(lobby);
        const notJoined = !lobby.memberIds.includes(currentUser.uid);
        const depMs = new Date(lobby.dateTime).getTime();
        if (depMs <= nowMs) return false;

        const { destination, mode } = getCommuteMeta(lobby);
        const matchesDest =
          targetDest === "any" || destination.toLowerCase() === targetDest.toLowerCase();
        const matchesMode = targetMode === "any" || mode === targetMode;
        const withinWindow = Math.abs(depMs - targetMs) <= CONFLICT_WINDOW_MS;
        const noConflict = !hasTimeConflict(lobby.dateTime, userCommutes);

        return isOpen && notJoined && matchesDest && matchesMode && withinWindow && noConflict;
      });

      if (candidates.length > 0) {
        // Prefer rides closest to the requested departure time, then fuller rides
        candidates.sort((a, b) => {
          const timeDiffA = Math.abs(new Date(a.dateTime).getTime() - targetMs);
          const timeDiffB = Math.abs(new Date(b.dateTime).getTime() - targetMs);
          if (timeDiffA !== timeDiffB) return timeDiffA - timeDiffB;
          return b.memberIds.length - a.memberIds.length;
        });

        const bestRide = candidates[0];
        await joinLobbyTransaction(bestRide.id);
        await openLobbyPage(
          bestRide.id,
          "commute",
          `Matched! You joined "${bestRide.title}" (${formatDateTime(bestRide.dateTime)}).`
        );
      } else if (targetDest === "any") {
        showMessage(
          commuteMatchErrorEl,
          "No open rides around that time. Pick a specific destination to start a new ride!"
        );
      } else {
        const chosenIso = new Date(targetMs).toISOString();
        const conflict = hasTimeConflict(chosenIso, userCommutes);
        if (conflict) {
          showMessage(
            commuteMatchErrorEl,
            `Time conflict with your existing ride "${conflict.title}" (${formatDateTime(conflict.dateTime)}).`
          );
          return;
        }

        const mode = targetMode === "any" ? "Auto" : targetMode;
        const autoRide = {
          title: `${mode} to ${targetDest}`.slice(0, 80),
          interest: `${COMMUTE_PREFIX}${targetDest.slice(0, 32)}`,
          activityType: "other",
          dateTime: chosenIso,
          location: "PICT Main Gate",
          maxMembers: 3,
          memberIds: [currentUser.uid],
          createdBy: currentUser.uid,
          status: "open"
        };

        const docRef = await addDoc(collection(db, "lobbies"), autoRide);
        await openLobbyPage(
          docRef.id,
          "commute",
          `No matching ride yet — posted "${autoRide.title}" from PICT Main Gate so classmates can join!`
        );
      }
    } catch (error) {
      console.error("Commute auto-match error:", error);
      showMessage(commuteMatchErrorEl, "Ride match failed: " + error.message);
    } finally {
      commuteAutoMatchBtn.disabled = false;
      commuteAutoMatchBtn.textContent = "Find Ride Buddy";
    }
  });
}
