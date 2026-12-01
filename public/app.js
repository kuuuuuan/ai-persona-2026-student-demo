// Front-end logic for selecting a Persona and chatting with them.

const form = document.querySelector("#chatForm");
const input = document.querySelector("#promptInput");
const sendButton = document.querySelector("#sendButton");
const newConversationButton = document.querySelector("#newConversationButton");
const choosePersonaButton = document.querySelector("#choosePersonaButton");
const conversation = document.querySelector("#conversation");
const portrait = document.querySelector("#personaPortrait");
const portraitFallback = document.querySelector("#personaPortraitFallback");
const status = document.querySelector("#personaStatus");
const statusText = document.querySelector("#statusText");
const personaName = document.querySelector("#persona-name");
const personaMeta = document.querySelector("#personaMeta");
const personaSummary = document.querySelector("#personaSummary");
const initialAvatar = document.querySelector("#initialAvatar");
const initialAvatarFallback = document.querySelector("#initialAvatarFallback");
const initialAuthor = document.querySelector("#initialAuthor");
const initialMessage = document.querySelector("#initialMessage");
const initialConversationMessage = conversation.firstElementChild;
const personaPicker = document.querySelector("#personaPicker");
const personaOptions = document.querySelector("#personaOptions");
const personaPickerStatus = document.querySelector("#personaPickerStatus");
const chatExperience = document.querySelector("#chatExperience");

const userStorageKey = "ai-persona-user-id";
let personas = [];
let persona = null;
let userId = localStorage.getItem(userStorageKey);
let conversationId = null;

function conversationStorageKey(personaId = persona?.id) {
  return `ai-persona-conversation-${userId}-${personaId}`;
}

function legacyConversationStorageKey() {
  return `ai-persona-conversation-${userId}`;
}

if (!userId) {
  userId = `user_${crypto.randomUUID()}`;
  localStorage.setItem(userStorageKey, userId);
}

function scrollToLatest() {
  conversation.scrollTop = conversation.scrollHeight;
}

function resizeInput() {
  input.style.height = "auto";
  input.style.height = `${Math.min(input.scrollHeight, 140)}px`;
}

function createAvatarFallback(profile, className) {
  const fallback = document.createElement("span");
  fallback.className = className;
  fallback.textContent = Array.from(profile.name)[0] || "?";
  fallback.setAttribute("aria-label", `${profile.name} avatar`);
  return fallback;
}

function createPersonaAvatar(profile, className, altText = "", useAnimatedImage = false) {
  const avatarSource = useAnimatedImage
    ? profile.image || profile.thumbnail
    : profile.thumbnail || profile.image;
  if (!avatarSource) {
    return createAvatarFallback(profile, `${className} persona-avatar-fallback`);
  }

  const avatar = document.createElement("img");
  avatar.className = className;
  avatar.src = avatarSource;
  avatar.alt = altText;
  avatar.addEventListener(
    "error",
    () => avatar.replaceWith(createAvatarFallback(profile, `${className} persona-avatar-fallback`)),
    { once: true },
  );
  return avatar;
}

function createMessage({ author, text, type, thinking = false }) {
  const row = document.createElement("article");
  row.className = `message-row ${type}-message-row`;

  if (type === "persona") {
    row.appendChild(createPersonaAvatar(persona, "message-avatar"));
  }

  const block = document.createElement("div");
  block.className = "message-block";

  const authorLabel = document.createElement("span");
  authorLabel.className = "message-author";
  authorLabel.textContent = author;

  const bubble = document.createElement("div");
  bubble.className = `message-bubble ${type === "persona" ? "persona-bubble" : "user-bubble"}`;
  if (thinking) bubble.classList.add("thinking-bubble");
  bubble.textContent = text;

  block.append(authorLabel, bubble);
  row.appendChild(block);
  conversation.appendChild(row);
  scrollToLatest();

  return { row, bubble };
}

function setThinking(isThinking) {
  status.classList.toggle("is-thinking", isThinking);
  statusText.textContent = isThinking
    ? `${persona?.name || "Persona"} is thinking...`
    : "Ready to chat";
  input.disabled = isThinking;
  sendButton.disabled = isThinking;
  newConversationButton.disabled = isThinking;
  choosePersonaButton.disabled = isThinking;
}

function resetConversationView() {
  conversation.replaceChildren(initialConversationMessage);
  initialMessage.textContent = persona.greeting
    || `Hi, I’m ${persona.name}. Nice to meet you. What would you like to ask me?`;
}

function renderSavedMessages(messages) {
  resetConversationView();

  for (const message of messages) {
    createMessage({
      author: message.role === "user" ? "You" : persona.name,
      text: message.content,
      type: message.role === "user" ? "user" : "persona",
    });
  }
}

async function createConversation() {
  const response = await fetch("/api/conversations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, personaId: persona.id }),
  });
  const data = await response.json();

  if (!response.ok) throw new Error(data.error || "Could not create conversation.");
  conversationId = data.conversationId;
  localStorage.setItem(conversationStorageKey(), conversationId);
}

async function loadConversation() {
  if (!conversationId) return;

  const response = await fetch(
    `/api/conversations/${encodeURIComponent(conversationId)}/messages?userId=${encodeURIComponent(userId)}`,
  );
  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.error || "Could not load conversation.");
    error.status = response.status;
    throw error;
  }
  if (data.personaId !== persona.id) {
    throw new Error("The saved conversation belongs to a different Persona.");
  }
  renderSavedMessages(data.messages);
}

async function initializeConversation() {
  const storageKey = conversationStorageKey();
  conversationId = localStorage.getItem(storageKey);

  if (!conversationId && persona.id === "001") {
    conversationId = localStorage.getItem(legacyConversationStorageKey());
    if (conversationId) localStorage.setItem(storageKey, conversationId);
  }

  if (conversationId) {
    try {
      await loadConversation();
      return;
    } catch (error) {
      if (error.status !== 404) throw error;
      localStorage.removeItem(storageKey);
      conversationId = null;
    }
  }

  await createConversation();
  renderSavedMessages([]);
}

function setPersonaPortrait(profile) {
  if (profile.image) {
    portrait.src = profile.image;
    portrait.alt = `Portrait of ${profile.name}`;
    portrait.hidden = false;
    portraitFallback.hidden = true;
    portrait.onerror = () => {
      portrait.hidden = true;
      portraitFallback.textContent = Array.from(profile.name)[0] || "?";
      portraitFallback.hidden = false;
    };
  } else {
    portrait.removeAttribute("src");
    portrait.hidden = true;
    portraitFallback.textContent = Array.from(profile.name)[0] || "?";
    portraitFallback.hidden = false;
  }

  const avatarSource = profile.thumbnail || profile.image;
  if (avatarSource) {
    initialAvatar.src = avatarSource;
    initialAvatar.alt = "";
    initialAvatar.hidden = false;
    initialAvatarFallback.hidden = true;
    initialAvatar.onerror = () => {
      initialAvatar.hidden = true;
      initialAvatarFallback.textContent = Array.from(profile.name)[0] || "?";
      initialAvatarFallback.hidden = false;
    };
  } else {
    initialAvatar.removeAttribute("src");
    initialAvatar.hidden = true;
    initialAvatarFallback.textContent = Array.from(profile.name)[0] || "?";
    initialAvatarFallback.hidden = false;
  }
}

function renderPersonaOptions() {
  personaOptions.replaceChildren();

  for (const profile of personas) {
    const option = document.createElement("button");
    option.className = "persona-option";
    option.type = "button";
    option.addEventListener("click", () => selectPersona(profile.id));

    option.appendChild(createPersonaAvatar(
      profile,
      "persona-option-avatar",
      `${profile.name} portrait`,
      true,
    ));

    const details = document.createElement("span");
    details.className = "persona-option-details";

    const name = document.createElement("span");
    name.className = "persona-option-name";
    name.textContent = profile.name;

    const meta = document.createElement("span");
    meta.className = "persona-option-meta";
    meta.textContent = [profile.age ? `${profile.age} years old` : "", profile.job]
      .filter(Boolean)
      .join(" · ");

    const description = document.createElement("span");
    description.className = "persona-option-description";
    description.textContent = profile.personality;

    details.append(name, meta, description);
    option.appendChild(details);
    personaOptions.appendChild(option);
  }
}

async function selectPersona(personaId) {
  const selectedPersona = personas.find((profile) => profile.id === personaId);
  if (!selectedPersona) {
    personaPickerStatus.textContent = "That Persona is not available.";
    return;
  }

  persona = selectedPersona;
  document.title = `AI Persona — ${persona.name}`;
  personaName.textContent = persona.name;
  personaMeta.textContent = [
    persona.age ? `${persona.age} years old` : "",
    persona.job,
  ]
    .filter(Boolean)
    .join(" · ");
  personaSummary.textContent = `${persona.personality}. Interests: ${(persona.interests || []).join(", ")}.`;
  setPersonaPortrait(persona);
  initialAuthor.textContent = persona.name;
  input.placeholder = `Ask ${persona.name} something...`;

  personaPicker.hidden = true;
  chatExperience.hidden = false;
  choosePersonaButton.hidden = false;
  newConversationButton.hidden = false;
  resetConversationView();
  input.disabled = true;
  sendButton.disabled = true;
  newConversationButton.disabled = true;
  choosePersonaButton.disabled = true;
  statusText.textContent = "Loading conversation...";

  try {
    await initializeConversation();
    statusText.textContent = "Ready to chat";
    input.disabled = false;
    sendButton.disabled = false;
    newConversationButton.disabled = false;
    choosePersonaButton.disabled = false;
    input.focus();
  } catch (error) {
    statusText.textContent = error.message;
    choosePersonaButton.disabled = false;
  }
}

async function startNewConversation() {
  if (!persona || newConversationButton.disabled) return;

  newConversationButton.disabled = true;
  statusText.textContent = "Starting a new conversation...";

  try {
    await createConversation();
    renderSavedMessages([]);
    input.focus();
  } catch (error) {
    statusText.textContent = error.message;
  } finally {
    newConversationButton.disabled = false;
  }
}

function showPersonaPicker() {
  personaPicker.hidden = false;
  chatExperience.hidden = true;
  choosePersonaButton.hidden = true;
  newConversationButton.hidden = true;
}

async function loadPersonas() {
  const response = await fetch("/api/personas");
  if (!response.ok) throw new Error("Could not load Personas.");

  const data = await response.json();
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error("No Personas are configured.");
  }

  personas = data;
  personaPickerStatus.remove();
  renderPersonaOptions();
}

async function submitPrompt() {
  const prompt = input.value.trim();
  if (!prompt || sendButton.disabled || !persona || !conversationId) return;

  createMessage({ author: "You", text: prompt, type: "user" });
  input.value = "";
  resizeInput();
  setThinking(true);

  const thinkingMessage = createMessage({
    author: persona.name,
    text: "Thinking...",
    type: "persona",
    thinking: true,
  });

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, conversationId, prompt }),
    });
    const data = await response.json();

    if (!response.ok) throw new Error(data.error || "Chat request failed.");

    conversationId = data.conversationId;
    thinkingMessage.bubble.classList.remove("thinking-bubble");
    thinkingMessage.bubble.textContent = data.response;
  } catch (error) {
    thinkingMessage.bubble.classList.remove("thinking-bubble");
    thinkingMessage.bubble.textContent = `Sorry, I couldn’t respond just now. ${error.message}`;
  } finally {
    setThinking(false);
    input.focus();
    scrollToLatest();
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  submitPrompt();
});

newConversationButton.addEventListener("click", startNewConversation);
choosePersonaButton.addEventListener("click", showPersonaPicker);
input.addEventListener("input", resizeInput);
input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

input.disabled = true;
sendButton.disabled = true;
newConversationButton.disabled = true;
choosePersonaButton.disabled = true;

loadPersonas().catch((error) => {
  personaPickerStatus.textContent = error.message;
});
