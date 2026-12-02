// Go Private Quickly — onboarding page
//
// Opened automatically on first install (chrome.runtime.onInstalled).
// Detects whether the user has enabled GPQ in private/incognito mode
// and walks them through enabling it if not.
//
// Detection: chrome.extension.isAllowedIncognitoAccess() returns a
// Promise<boolean> on both Chromium and Firefox.
//
// A third state: the service worker opens this page with ?reason=blocked when
// a toolbar click failed to open a private window. If GPQ is already allowed
// in private windows, the setup steps can't help — private browsing is turned
// off for this browser (an organization's policy, parental controls) — so the
// page says that instead of "You're all set."
//
// Opening the settings page: a plain <a href="chrome://…"> link is blocked by
// the browser, but an extension may open it itself via chrome.tabs.create.
// We try that on the button click and only reveal the copy-paste fallback if
// it throws (some browsers refuse to open internal pages this way).
//   <scheme>://extensions/?id=<our id> lands on GPQ's Details page. The id is
//   filled in from chrome.runtime.id, so it's right in every store (Chrome Web
//   Store and Edge Add-ons assign different ids).
//
// Edge names things differently: its pages live under edge:// and the toggle is
// "Allow in InPrivate". Edge's user agent carries "Edg/"; every other Chromium
// browser uses Chrome's wording.

const OPENED_BECAUSE_BLOCKED =
  new URLSearchParams(location.search).get("reason") === "blocked";

const IS_EDGE = navigator.userAgent.includes("Edg/");
const TOGGLE_NAME = IS_EDGE ? "Allow in InPrivate" : "Allow in Incognito";
const SETTINGS_URL = `${IS_EDGE ? "edge" : "chrome"}://extensions/?id=${chrome.runtime.id}`;
const OPEN_BUTTON_TEXT = `Open ${TOGGLE_NAME} setting`;
const TOGGLE_STEP_TEXT =
  "On the page that opens (Go Private Quickly's details), scroll down to " +
  `about the middle and switch on "${TOGGLE_NAME}."`;

const pendingEl = document.getElementById("permission-pending");
const grantedEl = document.getElementById("permission-granted");
const blockedEl = document.getElementById("permission-blocked");
const missingEl = document.getElementById("permission-missing");
const openPageBtn = document.getElementById("open-settings-page");
const manualFallbackEl = document.getElementById("manual-fallback");
const urlEl = document.getElementById("settings-url");
const copyBtn = document.getElementById("copy-url");
const recheckBtn = document.getElementById("recheck");
const stepToggleEl = document.getElementById("step-toggle");

openPageBtn.textContent = OPEN_BUTTON_TEXT;
urlEl.textContent = SETTINGS_URL;
stepToggleEl.textContent = TOGGLE_STEP_TEXT;

function showSection(el) {
  for (const node of [pendingEl, grantedEl, blockedEl, missingEl]) {
    node.hidden = node !== el;
  }
}

async function refreshPermissionStatus() {
  showSection(pendingEl);
  try {
    const allowed = await chrome.extension.isAllowedIncognitoAccess();
    if (!allowed) showSection(missingEl);
    else showSection(OPENED_BECAUSE_BLOCKED ? blockedEl : grantedEl);
  } catch {
    // API unavailable for some reason — show the instructions as a
    // safe default so the user can still proceed manually.
    showSection(missingEl);
  }
}

openPageBtn.addEventListener("click", async () => {
  try {
    await chrome.tabs.create({ url: SETTINGS_URL });
  } catch {
    // The browser refused to open its internal page from here — reveal the
    // copy-paste fallback so the user can open it manually.
    manualFallbackEl.hidden = false;
  }
});

copyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(SETTINGS_URL);
    const original = copyBtn.textContent;
    copyBtn.textContent = "Copied";
    setTimeout(() => { copyBtn.textContent = original; }, 1500);
  } catch {
    // Clipboard write can fail in private contexts or if the document
    // isn't focused. Fall back to selecting the URL so the user can
    // copy manually.
    const range = document.createRange();
    range.selectNodeContents(urlEl);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }
});

recheckBtn.addEventListener("click", refreshPermissionStatus);

refreshPermissionStatus();
