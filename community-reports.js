
import {
  initializeApp,
  getApp,
  getApps
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getAuth,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  set,
  get,
  remove,
  onChildAdded,
  onChildRemoved,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyC92uLztab2iNKuskxQvXqBaX1dzDHbGRY",
  authDomain: "minikaraoke-communitychat.firebaseapp.com",
  databaseURL: "https://minikaraoke-communitychat-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "minikaraoke-communitychat",
  storageBucket: "minikaraoke-communitychat.firebasestorage.app",
  messagingSenderId: "727825405027",
  appId: "1:727825405027:web:cc370b641c71c299aed456",
  measurementId: "G-PWLGNSKB6N"
};

const ADMIN_UID = "124puo6ZoxNVYj9wJG09kDPaSRX2";

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

// Persistent browser ID for guest report protection
function getOrCreateDeviceId() {
  const storageKey = "mk_community_device_id";

  try {
    let id = localStorage.getItem(storageKey);

    if (id && /^[a-f0-9]{32}$/.test(id)) {
      return id;
    }

    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);

    id = Array.from(bytes, byte =>
      byte.toString(16).padStart(2, "0")
    ).join("");

    localStorage.setItem(storageKey, id);

    return id;
  } catch (error) {
    console.error("Device ID storage unavailable:", error);
    return null;
  }
}

const deviceId = getOrCreateDeviceId();

const messageList = document.getElementById("mkCommunityMessages");
const statusBox = document.getElementById("mkCommunityStatus");

if (!messageList || !statusBox) {
  console.error("Community Reports: Chat elements not found.");
} else {
  const reasons = [
    "Spam",
    "Harassment",
    "Inappropriate content",
    "Other"
  ];

  let currentUser = null;
  let stopReportListener = null;
  let stopReportRemovedListener = null;

  function setStatus(message) {
    statusBox.textContent = message;
  }

  function isAdminAccount() {
    return Boolean(
      currentUser &&
      !currentUser.isAnonymous &&
      currentUser.uid === ADMIN_UID
    );
  }

  // Update report controls whenever authentication changes.
  function updateReportControls() {
    const admin = isAdminAccount();

    messageList.querySelectorAll("[data-mk-report-controls]")
      .forEach(controls => {
        const button = controls._reportButton;
        const reasonSelect = controls._reasonSelect;

        if (!button || !reasonSelect) return;

        const alreadyReported = button.dataset.reported === "true";

        button.disabled = admin || alreadyReported;
        reasonSelect.disabled = admin || alreadyReported;

        button.textContent = admin
          ? "Admin account"
          : alreadyReported
            ? "✓ Reported"
            : "⚑ Report";
      });
  }

  function addReportButton(item) {
    if (item.dataset.reportControlAdded === "true") return;

    const messageId = item.dataset.messageId;
    if (!messageId) return;

    item.dataset.reportControlAdded = "true";

    const controls = document.createElement("div");
    controls.dataset.mkReportControls = "true";
    controls.style.cssText =
      "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px;";

    const reasonSelect = document.createElement("select");
    reasonSelect.style.cssText =
      "flex:1;min-width:140px;padding:8px;border-radius:8px;background:#15172a;color:inherit;border:1px solid #ffffff33;font-size:12px;";

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Choose report reason";
    reasonSelect.appendChild(placeholder);

    reasons.forEach(reason => {
      const option = document.createElement("option");
      option.value = reason;
      option.textContent = reason;
      reasonSelect.appendChild(option);
    });

    const reportButton = document.createElement("button");
    reportButton.type = "button";
    reportButton.textContent = "⚑ Report";
    reportButton.dataset.reported = "false";
    reportButton.style.cssText =
      "padding:8px 12px;border:1px solid rgba(255,190,80,.5);border-radius:8px;background:rgba(255,190,80,.10);color:inherit;font-size:12px;font-weight:700;cursor:pointer;";

    // Allow authentication changes to update these controls.
    controls._reportButton = reportButton;
    controls._reasonSelect = reasonSelect;

    reportButton.addEventListener("click", async () => {
      if (!currentUser) {
        setStatus("Please wait until chat is connected.");
        return;
      }

      if (!deviceId) {
        setStatus(
          "Browser storage is unavailable. Please enable site storage to submit a report."
        );
        return;
      }

      if (isAdminAccount()) {
        setStatus("Administrator accounts cannot submit reports.");
        updateReportControls();
        return;
      }

      if (reportButton.dataset.reported === "true") {
        setStatus("You have already reported this message.");
        return;
      }

      const reason = reasonSelect.value;

      if (!reasons.includes(reason)) {
        setStatus("Please choose a reason for your report.");
        return;
      }

      if (!confirm("Submit this message report?")) return;

      reportButton.disabled = true;
      reasonSelect.disabled = true;
      reportButton.textContent = "Sending...";

      // Use persistent browser ID instead of temporary Firebase UID.
      const reportId = deviceId + "_" + messageId;

      try {
        await set(ref(db, "reports/" + reportId), {
          uid: currentUser.uid,
          messageId: messageId,
          reason: reason,
          timestamp: serverTimestamp()
        });

        reportButton.dataset.reported = "true";

        setStatus("Report submitted. Thank you for helping the community.");

        updateReportControls();

      } catch (error) {
        console.error("Report submission failed:", error);

        const errorCode = String(error?.code || "")
          .toLowerCase()
          .replace(/_/g, "-");

        if (errorCode.includes("permission-denied")) {
          reportButton.dataset.reported = "true";
          setStatus("You have already reported this message. Thank you!");
        } else {
          setStatus(
            "Reporting is temporarily unavailable. Please try again later."
          );
        }

        updateReportControls();
      }
    });

    controls.append(reasonSelect, reportButton);
    item.appendChild(controls);

    updateReportControls();
  }

  const observer = new MutationObserver(() => {
    messageList.querySelectorAll("[data-message-id]")
      .forEach(addReportButton);
  });

  observer.observe(messageList, {
    childList: true,
    subtree: true
  });

  messageList.querySelectorAll("[data-message-id]")
    .forEach(addReportButton);

  const inbox = document.createElement("div");
  inbox.style.cssText =
    "display:none;margin:16px 0;padding:15px;border:1px solid rgba(167,139,250,.4);border-radius:12px;background:rgba(167,139,250,.07);";

  const inboxTitle = document.createElement("strong");
  inboxTitle.textContent = "🛡️ Administrator Report Inbox";
  inboxTitle.style.cssText = "display:block;margin-bottom:10px;";

  const inboxDescription = document.createElement("p");
  inboxDescription.textContent =
    "Reports submitted by community members are visible only to the administrator.";
  inboxDescription.style.cssText =
    "font-size:12px;opacity:.7;margin:0 0 12px;";

  const reportList = document.createElement("div");

  inbox.append(inboxTitle, inboxDescription, reportList);
  statusBox.insertAdjacentElement("afterend", inbox);

  function createReportCard(report, reportId) {
    if (document.getElementById("mk-report-" + reportId)) return;

    const card = document.createElement("div");
    card.id = "mk-report-" + reportId;
    card.style.cssText =
      "padding:12px;margin-top:10px;border:1px solid #ffffff22;border-radius:10px;background:rgba(0,0,0,.16);";

    const reason = document.createElement("strong");
    reason.textContent = "Reason: " + (report.reason || "Unknown");

    const messageInfo = document.createElement("p");
    messageInfo.style.cssText =
      "font-size:12px;opacity:.75;overflow-wrap:anywhere;margin:7px 0;";
    messageInfo.textContent = "Loading reported message...";

    const actions = document.createElement("div");
    actions.style.cssText =
      "display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;";

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "🗑 Delete Message";
    deleteButton.style.cssText =
      "padding:8px 11px;border:0;border-radius:8px;background:#b83232;color:white;font-size:12px;font-weight:700;cursor:pointer;";

    const dismissButton = document.createElement("button");
    dismissButton.type = "button";
    dismissButton.textContent = "Dismiss Report";
    dismissButton.style.cssText =
      "padding:8px 11px;border:1px solid #ffffff44;border-radius:8px;background:transparent;color:inherit;font-size:12px;font-weight:700;cursor:pointer;";

    actions.append(deleteButton, dismissButton);
    card.append(reason, messageInfo, actions);
    reportList.prepend(card);

    get(ref(db, "messages/" + report.messageId))
      .then(snapshot => {
        if (snapshot.exists()) {
          const data = snapshot.val();

          messageInfo.textContent =
            "Message by " + (data.nickname || "Guest") +
            ": " + (data.text || "");
        } else {
          messageInfo.textContent =
            "The reported message no longer exists.";
          deleteButton.disabled = true;
        }
      })
      .catch(error => {
        console.error("Could not load reported message:", error);
        messageInfo.textContent = "Unable to load message details.";
      });

    deleteButton.addEventListener("click", async () => {
      if (!isAdminAccount()) return;

      if (!confirm("Permanently delete this reported message?")) return;

      deleteButton.disabled = true;
      dismissButton.disabled = true;

      try {
        await remove(ref(db, "messages/" + report.messageId));
        await remove(ref(db, "reports/" + reportId));

        setStatus("Reported message deleted and report cleared.");

      } catch (error) {
        console.error("Moderation failed:", error);

        setStatus("Unable to complete moderation. Check Firebase access.");

        deleteButton.disabled = false;
        dismissButton.disabled = false;
      }
    });

    dismissButton.addEventListener("click", async () => {
      if (!isAdminAccount()) return;

      if (!confirm("Dismiss this report without deleting the message?")) return;

      dismissButton.disabled = true;

      try {
        await remove(ref(db, "reports/" + reportId));

        setStatus("Report dismissed.");

      } catch (error) {
        console.error("Could not dismiss report:", error);

        setStatus("Unable to dismiss report.");
        dismissButton.disabled = false;
      }
    });
  }

  function removeReportCard(reportId) {
    const card = document.getElementById("mk-report-" + reportId);
    if (card) card.remove();
  }

  function startAdminInbox(user) {
    if (stopReportListener) {
      stopReportListener();
      stopReportListener = null;
    }

    if (stopReportRemovedListener) {
      stopReportRemovedListener();
      stopReportRemovedListener = null;
    }

    reportList.textContent = "";

    const verifiedAdmin =
      user &&
      !user.isAnonymous &&
      user.uid === ADMIN_UID;

    inbox.style.display = verifiedAdmin ? "block" : "none";

    if (!verifiedAdmin) return;

    stopReportListener = onChildAdded(
      ref(db, "reports"),
      snapshot => {
        createReportCard(snapshot.val() || {}, snapshot.key);
      },
      error => {
        console.error("Report inbox failed:", error);
        setStatus("Unable to load administrator reports.");
      }
    );

    stopReportRemovedListener = onChildRemoved(
      ref(db, "reports"),
      snapshot => {
        removeReportCard(snapshot.key);
      }
    );
  }

  onAuthStateChanged(auth, user => {
    currentUser = user;

    updateReportControls();
    startAdminInbox(user);
  });
}
