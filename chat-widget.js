(() => {
  "use strict";
  if (document.getElementById("mk-chat-widget")) return;

  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "chat-widget.css";
  document.head.appendChild(css);

  const root = document.createElement("div");
  root.id = "mk-chat-widget";
  root.innerHTML = `
    <button id="mk-chat-launcher" type="button" aria-label="Open Mini Karaoke support chat" aria-expanded="false">
      <span class="mk-chat-launcher-icon" aria-hidden="true">✦</span>
      <span class="mk-chat-launcher-label">Need help?</span>
    </button>
    <section id="mk-chat-panel" class="mk-chat-hidden" role="dialog" aria-modal="false" aria-labelledby="mk-chat-title">
      <header class="mk-chat-header">
        <div>
          <div class="mk-chat-eyebrow">MINI KARAOKE SUPPORT</div>
          <h2 id="mk-chat-title">How can I help?</h2>
          <p>Automated help • Available anytime</p>
        </div>
        <button id="mk-chat-close" type="button" aria-label="Close support chat">×</button>
      </header>
      <div id="mk-chat-messages" class="mk-chat-messages" aria-live="polite">
        <div class="mk-chat-bubble mk-chat-bot">Hi! 👋 Welcome to Mini Karaoke support. Choose a topic or type your question below.</div>
      </div>
      <div class="mk-chat-topics" aria-label="Suggested questions">
        <button type="button" data-question="How can I download the APK?">Download APK</button>
        <button type="button" data-question="How do I install the app?">Installation</button>
        <button type="button" data-question="I have a parsing error">Parsing error</button>
        <button type="button" data-question="How do I update the app?">App update</button>
      </div>
      <form id="mk-chat-form" class="mk-chat-form">
        <label class="mk-chat-sr-only" for="mk-chat-input">Type your question</label>
        <input id="mk-chat-input" type="text" maxlength="500" placeholder="Type your question..." autocomplete="off" required>
        <button type="submit" aria-label="Send message">➤</button>
      </form>
      <footer class="mk-chat-footer">Automated FAQ helper. Messages are not sent to an admin.</footer>
    </section>`;
  document.body.appendChild(root);

  const launcher = root.querySelector("#mk-chat-launcher");
  const panel = root.querySelector("#mk-chat-panel");
  const close = root.querySelector("#mk-chat-close");
  const messages = root.querySelector("#mk-chat-messages");
  const form = root.querySelector("#mk-chat-form");
  const input = root.querySelector("#mk-chat-input");

  const links = {
    download: "https://github.com/jericlangco/Minikaraoke-Update/releases/latest",
    faq: "faq.html",
    changelog: "changelog.html",
    contact: "contact.html",
    facebook: "https://www.facebook.com/jeric.langco"
  };

  function addMessage(text, who, linkItems = []) {
    const bubble = document.createElement("div");
    bubble.className = `mk-chat-bubble ${who === "user" ? "mk-chat-user" : "mk-chat-bot"}`;
    const content = document.createElement("div");
    content.textContent = text;
    bubble.appendChild(content);
    if (linkItems.length) {
      const linkWrap = document.createElement("div");
      linkWrap.className = "mk-chat-links";
      linkItems.forEach(([label, href]) => {
        const a = document.createElement("a");
        a.textContent = label;
        a.href = href;
        if (/^https?:/.test(href)) {
          a.target = "_blank";
          a.rel = "noopener noreferrer";
        }
        linkWrap.appendChild(a);
      });
      bubble.appendChild(linkWrap);
    }
    messages.appendChild(bubble);
    messages.scrollTop = messages.scrollHeight;
  }

  function answerFor(question) {
    const q = question.toLowerCase();
    if (/(hello|^hi\b|hey\b|good morning|good afternoon)/.test(q)) {
      return ["Hello! 😊 What do you need help with?", [["Open FAQ", links.faq]]];
    }
    if (/(download|apk link|get the app)/.test(q)) {
      return ["You can get the latest Mini Karaoke APK from the official GitHub releases page. Open the latest release and download its APK asset.", [["Download latest APK", links.download], ["Read FAQ", links.faq]]];
    }
    if (/(parse|parsing|package)/.test(q)) {
      return ["A “There was a problem parsing the package” message can happen if the APK download is incomplete, the Android version is incompatible, or the package is not supported by your device. Try downloading the APK again from the official release page. If it continues, contact support and include your phone model and Android version.", [["Download APK again", links.download], ["Contact support", links.contact]]];
    }
    if (/(not installed|app won't install|cannot install|can't install|install|installation)/.test(q)) {
      return ["Before installing, make sure the APK download completed. Android may also block installation if the app conflicts with an existing package or is incompatible with your device. If you see an exact error message, send it to support along with your Android version.", [["Installation FAQ", links.faq], ["Contact support", links.contact]]];
    }
    if (/(update|updating|new version|latest version|release|changelog)/.test(q)) {
      return ["Check the latest GitHub release for the newest APK. You can also read the changelog to see what changed. As a precaution, keep a backup of important files before updating.", [["Latest release", links.download], ["Changelog", links.changelog]]];
    }
    if (/(data|songs|song files|files.*keep|retain)/.test(q)) {
      return ["Whether your data remains depends on the update method and Android/app storage behavior. Avoid uninstalling the existing app unless the update instructions specifically require it, and back up important song files first. See the FAQ for more details.", [["Read FAQ", links.faq], ["Contact support", links.contact]]];
    }
    if (/(play protect|playprotect|security warning|unsafe)/.test(q)) {
      return ["Google Play Protect may show a warning for apps installed outside Google Play. Only install Mini Karaoke from the project's official release page, and proceed only if you trust the source. Do not ignore warnings for files from unknown websites.", [["Official releases", links.download], ["Contact support", links.contact]]];
    }
    if (/(contact|support|admin|facebook|message)/.test(q)) {
      return ["You can reach Mini Karaoke support through the Contact page or the official Facebook profile.", [["Contact page", links.contact], ["Facebook support", links.facebook]]];
    }
    return ["Sorry, I don't have an automatic answer for that question yet. Please check the FAQ or contact support so the team can help you.", [["Open FAQ", links.faq], ["Contact support", links.contact]]];
  }

  function send(question) {
    const clean = question.trim();
    if (!clean) return;
    addMessage(clean, "user");
    const [answer, answerLinks] = answerFor(clean);
    window.setTimeout(() => addMessage(answer, "bot", answerLinks), 180);
  }

  function openPanel() {
    panel.classList.remove("mk-chat-hidden");
    launcher.setAttribute("aria-expanded", "true");
    input.focus();
  }
  function closePanel() {
    panel.classList.add("mk-chat-hidden");
    launcher.setAttribute("aria-expanded", "false");
    launcher.focus();
  }

  launcher.addEventListener("click", openPanel);
  close.addEventListener("click", closePanel);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !panel.classList.contains("mk-chat-hidden")) closePanel();
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    send(input.value);
    input.value = "";
    input.focus();
  });
  root.querySelectorAll("[data-question]").forEach(button => {
    button.addEventListener("click", () => send(button.dataset.question));
  });
})();