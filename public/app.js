// Front-end logic for the AI Persona memory demo.

const form = document.querySelector("#chatForm");
const input = document.querySelector("#promptInput");
const sendButton = document.querySelector("#sendButton");
const newConversationButton = document.querySelector("#newConversationButton");
const conversation = document.querySelector("#conversation");
const portrait = document.querySelector("#personaPortrait");
const status = document.querySelector("#personaStatus");
const statusText = document.querySelector("#statusText");
const personaName = document.querySelector("#persona-name");
const personaMeta = document.querySelector("#personaMeta");
const personaSummary = document.querySelector("#personaSummary");
const initialAvatar = document.querySelector("#initialAvatar");
const initialAuthor = document.querySelector("#initialAuthor");
const initialMessage = document.querySelector("#initialMessage");
const initialConversationMessage = conversation.firstElementChild;

const userStorageKey = "ai-persona-user-id";
let persona = null;
let personaImage = "";
let userId = localStorage.getItem(userStorageKey);
let conversationId = null;

function conversationStorageKey() {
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

function createMessage({ author, text, type, thinking = false }) {
  const row = document.createElement("article");
  row.className = `message-row ${type}-message-row`;

  if (type === "persona") {
    const avatar = document.createElement("img");
    avatar.className = "message-avatar";
    avatar.src = personaImage;
    avatar.alt = "";
    row.appendChild(avatar);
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
}

function resetConversationView() {
  conversation.replaceChildren(initialConversationMessage);
  initialMessage.textContent = `Hi, I’m ${persona.name}. Nice to meet you. What would you like to ask me?`;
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
    body: JSON.stringify({ userId }),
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

  if (!response.ok) throw new Error(data.error || "Could not load conversation.");
  renderSavedMessages(data.messages);
}

async function initializeConversation() {
  conversationId = localStorage.getItem(conversationStorageKey());

  if (conversationId) {
    try {
      await loadConversation();
      return;
    } catch {
      localStorage.removeItem(conversationStorageKey());
    }
  }

  await createConversation();
  renderSavedMessages([]);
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

async function loadPersona() {
  const response = await fetch("/api/persona");
  if (!response.ok) throw new Error("Could not load persona profile.");

  persona = await response.json();
  personaImage = persona.image;
  document.title = `AI Persona — ${persona.name}`;
  personaName.textContent = persona.name;
  personaMeta.textContent = `${persona.age} years old · ${persona.job}`;
  personaSummary.textContent = `${persona.personality}. Interests: ${persona.interests.join(", ")}.`;
  portrait.src = personaImage;
  portrait.alt = `Portrait of ${persona.name}`;
  initialAvatar.src = personaImage;
  initialAuthor.textContent = persona.name;
  initialMessage.textContent = `Hi, I’m ${persona.name}. Nice to meet you. What would you like to ask me?`;
  input.placeholder = `Ask ${persona.name} something...`;

  await initializeConversation();
  statusText.textContent = "Ready to chat";
  input.disabled = false;
  sendButton.disabled = false;
  newConversationButton.disabled = false;
  input.focus();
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

loadPersona().catch((error) => {
  statusText.textContent = "Persona unavailable";
  initialMessage.textContent = error.message;
});
