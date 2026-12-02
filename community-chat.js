
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  push,
  set,
  remove,
  query,
  orderByChild,
  limitToLast,
  onChildAdded,
  onChildRemoved,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

// Firebase configuration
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

// Administrator UID
const ADMIN_UID = "124puo6ZoxNVYj9wJG09kDPaSRX2";

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

// Chat elements
const chatForm = document.getElementById("mkCommunityForm");
const nicknameInput = document.getElementById("mkCommunityNickname");
const messageInput = document.getElementById("mkCommunityMessage");
const messageList = document.getElementById("mkCommunityMessages");
const statusBox = document.getElementById("mkCommunityStatus");
const sendButton = document.getElementById("mkCommunitySend");

if (
  !chatForm ||
  !nicknameInput ||
  !messageInput ||
  !messageList ||
  !statusBox ||
  !sendButton
) {
  console.error("Mini Karaoke Community Chat: Required HTML elements not found.");
} else {
  let currentUser = null;
  let sending = false;
  let lastSentAt = 0;
  let stopMessagesListener = null;
  let stopRemovedListener = null;

  const messageElements = new Map();

  // Restore guest nickname
  try {
    nicknameInput.value =
      localStorage.getItem("mk_community_nickname") || "";
  } catch (error) {}

  function setStatus(message) {
    statusBox.textContent = message;
  }

  function isAdmin() {
    return Boolean(
      currentUser &&
      !currentUser.isAnonymous &&
      currentUser.uid === ADMIN_UID
    );
  }

  // Administrator login panel
  const adminPanel = document.createElement("div");
  adminPanel.style.cssText =
    "margin-bottom:18px;padding:14px;border:1px solid rgba(167,139,250,.35);border-radius:12px;background:rgba(167,139,250,.07);";

  const adminTitle = document.createElement("strong");
  adminTitle.textContent = "🔐 Administrator Access";
  adminTitle.style.display = "block";

  const adminDescription = document.createElement("p");
  adminDescription.textContent =
    "Administrator login is reserved for the Mini Karaoke project owner.";
  adminDescription.style.cssText =
    "font-size:12px;opacity:.75;margin:7px 0 12px;";

  const adminButton = document.createElement("button");
  adminButton.type = "button";
  adminButton.textContent = "Sign in with Google (Admin)";
  adminButton.style.cssText =
    "width:100%;padding:12px;border:1px solid #a78bfa;border-radius:10px;background:rgba(167,139,250,.15);color:inherit;font-weight:800;cursor:pointer;";

  const adminInfo = document.createElement("p");
  adminInfo.style.cssText =
    "font-size:12px;overflow-wrap:anywhere;margin:12px 0 0;";
  adminInfo.hidden = true;

  adminPanel.append(
    adminTitle,
    adminDescription,
    adminButton,
    adminInfo
  );

  chatForm.parentNode.insertBefore(adminPanel, chatForm);

  function showAdminInfo(user) {
    if (!user || user.isAnonymous) {
      adminInfo.hidden = true;
      adminInfo.textContent = "";
      adminButton.textContent = "Sign in with Google (Admin)";
      return;
    }

    adminButton.textContent = isAdmin()
      ? "Administrator Connected ✓"
      : "Google Account Connected";

    adminInfo.hidden = false;
    adminInfo.textContent = isAdmin()
      ? "Administrator verified. Your Firebase UID: " + user.uid
      : "Google account connected, but this account is not an administrator.";
  }

  // Google administrator login
  adminButton.addEventListener("click", async () => {
    adminButton.disabled = true;
    adminButton.textContent = "Signing in...";

    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({
        prompt: "select_account"
      });

      await signInWithPopup(auth, provider);

      setStatus("Google account connected. Checking administrator access...");
    } catch (error) {
      console.error("Google admin login failed:", error);

      if (error.code === "auth/popup-closed-by-user") {
        setStatus("Google sign-in was cancelled.");
      } else {
        setStatus(
          "Google sign-in failed: " +
          (error.code || "Please try again.")
        );
      }

      adminButton.textContent = "Sign in with Google (Admin)";
    } finally {
      adminButton.disabled = false;
    }
  });

  // Remove a deleted message from the page
  function removeMessageFromPage(messageId) {
    const item = messageElements.get(messageId);

    if (item) {
      item.remove();
      messageElements.delete(messageId);
    }
  }

  // Display a chat message
  function addMessage(data, messageId) {
    if (messageElements.has(messageId)) return;

    const item = document.createElement("div");
    item.dataset.messageId = messageId;
    item.style.cssText =
      "padding:12px;margin:8px 0;border-radius:10px;background:rgba(85,230,255,.07);";

    const header = document.createElement("div");
    header.style.cssText =
      "display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;";

    const name = document.createElement("strong");
    name.textContent = data.nickname || "Guest";

    const time = document.createElement("small");
    time.style.cssText = "opacity:.6;";

    if (typeof data.timestamp === "number") {
      time.textContent =
        new Date(data.timestamp).toLocaleTimeString();
    }

    header.append(name, time);

    const message = document.createElement("p");
    message.style.cssText =
      "margin:8px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;";
    message.textContent = data.text || "";

    item.append(header, message);

    // Only the verified administrator sees Delete
    if (isAdmin()) {
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = "🗑 Delete";
      deleteButton.style.cssText =
        "margin-top:10px;padding:7px 12px;border:1px solid rgba(255,90,90,.5);border-radius:8px;background:rgba(255,70,70,.12);color:inherit;font-size:12px;font-weight:700;cursor:pointer;";

      deleteButton.addEventListener("click", async () => {
        if (!isAdmin()) {
          setStatus("Administrator access required.");
          return;
        }

        if (!confirm("Delete this community message permanently?")) {
          return;
        }

        deleteButton.disabled = true;
        deleteButton.textContent = "Deleting...";

        try {
          await remove(ref(db, "messages/" + messageId));
          setStatus("Message deleted successfully.");
        } catch (error) {
          console.error("Message deletion failed:", error);
          setStatus(
            "Unable to delete message. Check administrator access."
          );
          deleteButton.disabled = false;
          deleteButton.textContent = "🗑 Delete";
        }
      });

      item.appendChild(deleteButton);
    }

    messageElements.set(messageId, item);
    messageList.appendChild(item);

    while (messageList.children.length > 50) {
      const oldest = messageList.firstElementChild;

      for (const [key, element] of messageElements.entries()) {
        if (element === oldest) {
          messageElements.delete(key);
          break;
        }
      }

      oldest.remove();
    }

    messageList.scrollTop = messageList.scrollHeight;
  }

  function startChat(user) {
    currentUser = user;

    // TEMPORARY: Display Firebase identity directly on the webpage
    const authDebugInfo = document.createElement("p");
    authDebugInfo.style.cssText =
      "font-size:11px;opacity:.7;overflow-wrap:anywhere;margin:8px 0;";
    authDebugInfo.textContent =
      "TEMP UID: " + user.uid + " | Anonymous: " + user.isAnonymous;

    statusBox.insertAdjacentElement("afterend", authDebugInfo);

    // TEMPORARY DIAGNOSTIC: Check the Firebase account identity
    console.log("MINI KARAOKE AUTH CHECK:", {
      uid: user.uid,
      isAnonymous: user.isAnonymous
    });

    showAdminInfo(user);

    if (stopMessagesListener) {
      stopMessagesListener();
      stopMessagesListener = null;
    }

    if (stopRemovedListener) {
      stopRemovedListener();
      stopRemovedListener = null;
    }

    messageElements.clear();
    messageList.textContent = "";

    setStatus(
      user.isAnonymous
        ? "Connected! Choose a nickname and join the conversation."
        : isAdmin()
          ? "Administrator connected! You can moderate community messages."
          : "Google account connected. Chat is ready."
    );

    sendButton.disabled = false;

    const messagesQuery = query(
      ref(db, "messages"),
      orderByChild("timestamp"),
      limitToLast(50)
    );

    stopMessagesListener = onChildAdded(
      messagesQuery,
      (snapshot) => {
        addMessage(snapshot.val() || {}, snapshot.key);
      },
      (error) => {
        console.error(error);
        setStatus("Unable to load messages. Please refresh the page.");
      }
    );

    // Keep the page updated when an administrator deletes a message
    stopRemovedListener = onChildRemoved(
      messagesQuery,
      (snapshot) => {
        removeMessageFromPage(snapshot.key);
      }
    );
  }

  // Authentication state
  let signingIn = false;

  onAuthStateChanged(auth, async (user) => {
    if (user) {
      startChat(user);
      return;
    }

    if (signingIn) return;

    signingIn = true;
    setStatus("Connecting to Mini Karaoke Community Chat...");

    try {
      await signInAnonymously(auth);
    } catch (error) {
      console.error("Anonymous login failed:", error);
      setStatus("Unable to connect. Please try again later.");
      sendButton.disabled = true;
      signingIn = false;
    }
  });

  // Send a message
  chatForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!currentUser || sending) return;

    const nickname = nicknameInput.value.trim();
    const message = messageInput.value.trim();

    if (!nickname || nickname.length > 24) {
      setStatus("Please enter a nickname (maximum 24 characters).");
      return;
    }

    if (!message || message.length > 500) {
      setStatus("Messages must contain 1 to 500 characters.");
      return;
    }

    if (Date.now() - lastSentAt < 1500) {
      setStatus("Please wait a moment before sending another message.");
      return;
    }

    sending = true;
    sendButton.disabled = true;

    try {
      await set(push(ref(db, "messages")), {
        uid: currentUser.uid,
        nickname: nickname,
        text: message,
        timestamp: serverTimestamp()
      });

      lastSentAt = Date.now();
      messageInput.value = "";

      try {
        localStorage.setItem(
          "mk_community_nickname",
          nickname
        );
      } catch (error) {}

      setStatus("Message sent!");
    } catch (error) {
      console.error("Message sending failed:", error);
      setStatus("Message could not be sent. Please try again.");
    } finally {
      sending = false;
      sendButton.disabled = false;
      messageInput.focus();
    }
  });
}
