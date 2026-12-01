import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  push,
  set,
  query,
  orderByChild,
  limitToLast,
  onChildAdded,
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

  // Restore the guest nickname
  try {
    nicknameInput.value =
      localStorage.getItem("mk_community_nickname") || "";
  } catch (error) {}

  function setStatus(message) {
    statusBox.textContent = message;
  }

  function addMessage(data) {
    const item = document.createElement("div");
    item.style.cssText =
      "padding:12px;margin:8px 0;border-radius:10px;background:rgba(85,230,255,.07);";

    const name = document.createElement("strong");
    name.textContent = data.nickname || "Guest";

    const time = document.createElement("small");
    time.style.cssText = "float:right;opacity:.6;";

    if (typeof data.timestamp === "number") {
      time.textContent = new Date(data.timestamp).toLocaleTimeString();
    }

    const message = document.createElement("p");
    message.style.cssText =
      "margin:8px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;";
    message.textContent = data.text || "";

    item.append(name, time, message);
    messageList.appendChild(item);

    // Keep the newest messages visible
    while (messageList.children.length > 50) {
      messageList.removeChild(messageList.firstChild);
    }

    messageList.scrollTop = messageList.scrollHeight;
  }

  async function startChat(user) {
    currentUser = user;

    setStatus("Connected! Choose a nickname and join the conversation.");
    sendButton.disabled = false;

    const messagesQuery = query(
      ref(db, "messages"),
      orderByChild("timestamp"),
      limitToLast(50)
    );

    onChildAdded(messagesQuery, (snapshot) => {
      addMessage(snapshot.val() || {});
    }, (error) => {
      console.error(error);
      setStatus("Unable to load messages. Please refresh the page.");
    });
  }

  // Anonymous guest login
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
        localStorage.setItem("mk_community_nickname", nickname);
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
