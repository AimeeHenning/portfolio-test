// Chat widget for the n8n "Chat Trigger" webhook. No external libraries.
// Nothing is sent to n8n until the visitor writes a first message.
(function () {
  var script = document.currentScript;
  var URL_ = script && script.getAttribute("data-webhook");
  if (!URL_) return;

  var de = document.documentElement.lang === "de";
  var S = de ? {
    open: "Chat öffnen", close: "Chat schließen", title: "Frag mich etwas",
    intro: "Hallo! Ich bin der Chatbot auf dieser Seite. Stell mir gern eine Frage.",
    privacy: "Deine Nachrichten werden zur Beantwortung an n8n (n8n.cloud) übertragen. Mehr dazu in der Datenschutzerklärung.",
    privacyHref: "privacypolicy.html", privacyLink: "Datenschutz",
    label: "Deine Nachricht", send: "Senden", wait: "Antwort wird geschrieben …",
    error: "Das hat leider nicht geklappt. Bitte versuche es später noch einmal.", you: "Du", bot: "Chatbot"
  } : {
    open: "Open chat", close: "Close chat", title: "Ask me something",
    intro: "Hello! I'm the chatbot on this site. Feel free to ask me a question.",
    privacy: "Your messages are sent to n8n (n8n.cloud) to generate a reply. See the privacy policy for details.",
    privacyHref: "privacypolicy.html", privacyLink: "Privacy Policy",
    label: "Your message", send: "Send", wait: "Writing a reply …",
    error: "Sorry, that did not work. Please try again later.", you: "You", bot: "Chatbot"
  };

  var sid;
  try { sid = sessionStorage.getItem("chat-sid"); } catch (e) {}
  if (!sid) {
    sid = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
    try { sessionStorage.setItem("chat-sid", sid); } catch (e) {}
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  var root = el("div", "chat");
  root.setAttribute("data-theme", "dark");

  var toggle = el("button", "chat-toggle", "Chat");
  toggle.type = "button";
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", "chat-panel");
  toggle.setAttribute("aria-label", S.open);

  var panel = el("div", "chat-panel");
  panel.id = "chat-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", S.title);
  panel.hidden = true;

  var head = el("div", "chat-head");
  head.appendChild(el("strong", "", S.title));
  var closeBtn = el("button", "chat-close", "×");
  closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", S.close);
  head.appendChild(closeBtn);

  var log = el("div", "chat-log");
  log.setAttribute("role", "log");
  log.setAttribute("aria-live", "polite");

  var note = el("p", "chat-note", S.privacy + " ");
  var a = el("a", "", S.privacyLink);
  a.href = S.privacyHref;
  note.appendChild(a);

  var form = el("form", "chat-form");
  var label = el("label", "visually-hidden", S.label);
  label.setAttribute("for", "chat-input");
  var input = el("input", "chat-input");
  input.id = "chat-input"; input.type = "text"; input.autocomplete = "off"; input.required = true;
  var send = el("button", "btn btn-primary chat-send", S.send);
  send.type = "submit";
  form.appendChild(label); form.appendChild(input); form.appendChild(send);

  panel.appendChild(head); panel.appendChild(log); panel.appendChild(note); panel.appendChild(form);
  root.appendChild(panel); root.appendChild(toggle);
  document.body.appendChild(root);

  function add(who, text) {
    var m = el("div", "chat-msg " + (who === "me" ? "me" : "bot"));
    var w = el("span", "visually-hidden", (who === "me" ? S.you : S.bot) + ": ");
    m.appendChild(w);
    m.appendChild(document.createTextNode(text));
    log.appendChild(m);
    log.scrollTop = log.scrollHeight;
    return m;
  }

  add("bot", S.intro);

  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? S.close : S.open);
    if (open) input.focus(); else toggle.focus();
  }
  toggle.addEventListener("click", function () { setOpen(panel.hidden); });
  closeBtn.addEventListener("click", function () { setOpen(false); });
  panel.addEventListener("keydown", function (e) { if (e.key === "Escape") setOpen(false); });

  // Reads a reply from n8n: plain JSON ({output}) or streamed JSON lines.
  function parse(raw) {
    try {
      var j = JSON.parse(raw);
      var v = j.output || j.text || j.message || (Array.isArray(j) && j[0] && (j[0].output || j[0].text));
      if (v) return String(v);
    } catch (e) {}
    var out = "";
    raw.split("\n").forEach(function (line) {
      line = line.trim(); if (!line) return;
      try { var o = JSON.parse(line); if (o.type === "item" && o.content) out += o.content; } catch (e) {}
    });
    return out;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    input.value = "";
    add("me", text);
    var pending = add("bot", S.wait);
    pending.classList.add("pending");
    send.disabled = true;

    fetch(URL_, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "sendMessage", sessionId: sid, chatInput: text })
    })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (raw) {
        var reply = parse(raw);
        if (!reply) throw new Error("empty");
        pending.classList.remove("pending");
        pending.lastChild.nodeValue = reply;
      })
      .catch(function () {
        pending.classList.remove("pending");
        pending.lastChild.nodeValue = S.error;
      })
      .then(function () { send.disabled = false; log.scrollTop = log.scrollHeight; input.focus(); });
  });
})();
