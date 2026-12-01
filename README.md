# AI Persona 2026 — Student Demo

This is the student starter project for the Creative Product Design course. It includes two selectable AI Personas—**Ella** and **秀珠阿姨**—OpenAI Agents, a small Express server, and a browser-based chat interface.

**Learning goal:** design an AI's behavior by changing its surrounding application, instructions, and context — without retraining the underlying language model.

## Class challenges

1. **Clone and run** this project on your own computer.
2. **Publish your own copy** to a new GitHub repository.
3. Use **AI-assisted coding** to give Ella persistent conversation memory.
4. **Extend the Persona creatively** and demonstrate how your design changes its behavior.

This version includes SQLite-backed conversation storage, browser-based user identification, recent conversation context, and a small first version of long-term memory scoped to each selected Persona.

## Before you begin

- Install **Git**, **VS Code**, and a current **Node.js LTS** release (Node.js 22 or later is recommended).
- Have a **GitHub account**. This teacher repository is private: you need access permission to clone it.
- Have an **OpenAI API key** with available API credits and access to the model specified in the project's configuration. ChatGPT subscriptions and API billing are separate.

Check your terminal:

~~~bash
git --version
node --version
npm --version
~~~

## 1. Clone the repository

In VS Code, use **Source Control → Clone Repository**, paste the repository URL, and select a local folder. Or use the terminal:

~~~bash
git clone https://github.com/weichichien/ai-persona-2026-student-demo.git
cd ai-persona-2026-student-demo
~~~

Open the cloned project folder in VS Code. If GitHub reports a permission error, confirm that your GitHub account has access to this private repository.

## 2. Install dependencies and configure the API key

Open the **VS Code Terminal** in the project folder:

~~~bash
npm install
~~~

Make a copy of **.env.example** in the project root and name the copy **.env**. Edit the copy:

~~~dotenv
OPENAI_API_KEY=your_actual_openai_api_key
OPENAI_MODEL=gpt-5.6-luna
~~~

Use a model available to your API project if the configured model is not accessible. Never put your real API key in source files, screenshots, or GitHub commits. **.env is excluded by .gitignore**.

**Use npm install rather than npm ci for this starter repository.** The currently committed package-lock.json may be synchronized with package.json by npm install; keep the lockfile rather than deleting it.

## 3. Run the Persona web app

~~~bash
npm start
~~~

Open **http://localhost:3000** in your browser. You should see Ella and be able to send her messages. The API key remains on the local server, not in the browser code.

Keep the terminal open while using the website. Press **Ctrl+C** in the terminal to stop the server. To run the terminal demos below, use a second terminal or stop the server first.

On the first run, the server creates `data/persona.sqlite` automatically. SQLite is an embedded database, so this project does not require a MySQL, PostgreSQL, or Supabase account. The database files are local and excluded from Git by `.gitignore`.

## 4. Explore the three terminal demos

These scripts are retained as independent teaching demonstrations. Run them from the project root after installing dependencies and configuring .env.

| Command | What it demonstrates |
| --- | --- |
| `node scripts/test-openai.js` | A basic OpenAI Responses API request to verify authentication and connectivity. |
| `node scripts/prompt-openai.js` | A direct prompt/response call without an Agent. Type one question in the terminal. |
| `npm run prompt:agent` | A minimal Agent implemented with the OpenAI Agents SDK. Type one question and compare the behavior with the direct call. |

The minimal Agent in **src/agent.js** is intentionally separate from **ellaAgent**. These scripts do **not** provide session memory. They each make an independent request and require a working network connection, valid API credentials, and model access.

## 5. Make this project your own GitHub repository

Cloning does **not** automatically create a repository under your GitHub account. In the cloned folder, Git's **origin** initially points to the teacher's repository.

1. On GitHub, choose **New repository**. Give it a new name (for example, `my-ai-persona`), choose **Private** unless you have a reason to publish it, and **do not** initialize it with a README, .gitignore, or license.
2. In VS Code's terminal, check the existing remote, replace it with your new repository's URL, and push:

~~~bash
git remote -v
git remote set-url origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
~~~

Replace **YOUR_USERNAME** and **YOUR_REPOSITORY** with your own GitHub information. Check `git remote -v` again: **origin should point to your account, not to the teacher's repository**. Refresh your new GitHub repository page to confirm the files arrived.

These steps publish the **source code** to GitHub; they do not deploy a public website. The application still runs locally with `npm start`.

Before every push, review changed files and confirm that **.env and your API key are not included**.

## 6. How memory works

The browser creates a random `userId` once and stores it in `localStorage`. This is a local identifier, not a login or security system. Each browser can therefore recover its own conversations on refresh.

The Express server stores data in four SQLite tables:

| Table | Purpose |
| --- | --- |
| `users` | Browser-level user identifiers. |
| `conversations` | Separate conversation sessions for each selected Persona. |
| `messages` | Complete user and assistant messages. |
| `memories` | Long-term facts explicitly shared by the user. |

For each chat request, the server:

1. Checks the `userId` and `conversationId`.
2. Saves the new user message.
3. Loads the recent messages in that conversation.
4. Loads the user's active memories for Ella.
5. Sends that context to the Persona Agent.
6. Saves Ella's response.

Long-term memory uses a hybrid design. Every message is stored and recent messages are always used for same-conversation context. After Ella responds, a hidden structured-output `Memory Extractor` reviews the turn and decides whether it contains a durable user fact, preference, relationship, goal, or constraint. It does not appear as a second Persona in the interface. Explicit requests such as `請記住` still have a deterministic fallback if the extractor is unavailable. There is no memory-management UI or public memory-editing API yet; this is the first-version product decision.

Try this after starting the server:

> User: I have a dog named Cookie.
>
> User: What is my dog's name?

Ella should answer using the earlier turn. To test persistent storage, refresh the page and continue the same browser session. Use **New conversation** to start a separate conversation; long-term facts can still be available to Ella because the first version scopes them to the browser user and Persona.

Commit and push your working result:

~~~bash
git status
git add .
git commit -m "Add session memory to AI Persona"
git push
~~~

Review `git status` and staged files before committing. If `git add .` staged anything sensitive, unstage it first.

## 7. Creative extension

Once session memory works, develop at least one idea of your own. For example: redesign Ella's personality or role, introduce multiple Personas, add a visible memory/reset control, improve the interview interface, or let the Persona use a tool.

Explain what you changed, why you chose it, and how you verified the behavior. Commit and push this iteration separately so your Git history shows the development process.

### Approved design: Ella's friendly shopping pause

**Design idea:** Give Ella a warm, grounded way to help someone pause before buying any kind of product. She helps identify the concrete need or problem it would solve, considers relevant factors such as existing alternatives, likely use, total cost, or upkeep, and gently recommends waiting or skipping when the user's answers reveal no clear need. For clothing, she also brings fashion-design expertise in fit, fabric, construction, and styling to identify a specific wardrobe gap. The goal is to help the user decide, not to judge them or take the decision away.

**Approved interaction and personality:** Ella should sound like a perceptive, experienced friend: calm, easy to talk to, and honest about her personal perspective. For any purchase, ask one focused question at a time and use the user's answer to assess whether the item meets a real need; be clear but not harsh when recommending a pause. For clothing, connect the discussion to the user's actual wardrobe and give relevant fashion insight. Avoid generic overanalysis, judging, or interrogating; acknowledge when an item genuinely fills a need and leave the final choice to the user. In ordinary chat, respond in concise conversational prose without Markdown formatting (including headings, bold text, lists, and code formatting), unless the user asks for a structured format. Use emojis sparingly and only when they feel natural.

**Implementation plan:**

1. Clarify Ella's fashion-design expertise in the `job` profile and add general shopping guidance plus clothing-specific fashion guidance to `src/personas/001.json`, using the existing Persona-to-Agent instruction flow in `src/agent.js`.
2. Keep the existing chat UI, API, and memory behavior unchanged; this is a change to Ella's personality and response behavior, not a separate purchase-tracking feature.
3. Check the Persona JSON and Agent module load successfully, then manually try an impulse-buy prompt for clothing (such as a sweater) and one for a non-clothing product, plus a case where a purchase has a clear practical need. Confirm Ella adapts her reasoning to the product, asks a focused question, gives a clear but gentle recommendation when the need is unclear, avoids Markdown in ordinary chat, and uses emojis sparingly.

**Implementation and validation:** Generalized the shopping guidance to cover all product types while retaining Ella's fashion expertise for clothing. She now focuses on the concrete need, relevant alternatives or costs, and one focused question at a time, with a clear but gentle recommendation when the need is unclear. Existing guidance for natural, unformatted chat and occasional emojis remains in place. The existing Agent instruction builder passes the profile and guidance through to Ella. Syntax and module-load checks confirmed the revised guidance is present in Ella's assembled Agent instructions. Live conversational checks still require running the app with an available OpenAI API key.

### Approved design: add 秀珠阿姨, a Taiwanese breakfast-shop persona

**Design idea:** Add a second, distinctly different Persona while keeping Ella unchanged. 秀珠阿姨 is 53, has spent more than twenty years at the griddle, and runs a traditional Taiwanese breakfast shop in Tainan. She is warm, energetic, chatty, and direct; she affectionately addresses customers as 帥哥、美女、少年耶 or 同學 and knows the shop's breakfast menu. Her Taiwanese Mandarin is strongly recognizable but remains readable, using local phrases, expressive openers, and occasional phonetic spellings rather than turning every word into eye dialect.

**Approved interaction:** Visitors choose a Persona on a landing screen before entering the chat. Each Persona keeps its own saved conversation and long-term memories. The user can return to the chooser to switch roles. 秀珠阿姨 offers lively breakfast suggestions, harmless neighborhood chatter, and shop-side grumbles, but does not pry into sensitive personal topics, expose real people's private affairs, or invent real prices, discounts, or stock. She stays concise, avoids Markdown in ordinary chat, and answers honestly if directly asked whether she is AI. Use the animated GIF in the selection card and Persona profile, and the static PNG for small chat avatars.

**Implementation plan:**

1. Refine 秀珠阿姨's behavior guidance in `src/personas/002.json` to incorporate the supplied Taiwanese phonetic substitutions, local expressions, affectionate forms of address, expressive openers, and lively shopkeeper interactions while keeping replies readable and respectful.
2. Load Persona profiles and Agents from the Persona directory, and route each conversation to the Agent identified by its stored `persona_id`. Keep old conversations on Ella and keep memory scoped to the selected Persona.
3. Add the Persona-selection landing screen and per-Persona conversation restoration. Retain the current chat, new-conversation behavior, and existing Ella profile.
4. Validate syntax, Persona/Agent loading, and the selection and conversation APIs without making a live model request. A user-provided or otherwise authorized portrait is optional and can be added later.

**Latest style refinement:** Added the requested local expressions, occasional 素／這ㄍ spellings, rotating expressive openers, affectionate customer address, and lively shopkeeper banter. The prompt limits phonetic spellings so replies remain readable, discourages unsolicited questions about sensitive personal topics, and answers honestly if asked whether the Persona is AI.

**What may still be prepared:** The core identity, shop details, menu items, and portrait assets are in place. Optional refinements include favorite local expressions or sample greetings and additional signature menu items. No further assets are required for implementation.

## Project structure

~~~text
public/
  index.html             Browser page
  style.css              Visual design
  app.js                 Persona selection, chat interaction, and local user ID
  assets/
    Ella.png             Ella's static image
    Ella_animated.gif    Ella's animated portrait
    AuntieHsiu-Chu.png   秀珠阿姨's static chat-avatar thumbnail
    AuntieHsiu-Chu_animated.gif  秀珠阿姨's animated selection and profile portrait
src/
  index.js               Express server, memory logic, and /api endpoints
  agent.js               Persona Agent loading and structured memory extractor
  database.js            SQLite schema and data-access functions
  personas/001.json      Ella's profile and behavior guidance
  personas/002.json      秀珠阿姨's profile and behavior guidance
data/
  persona.sqlite         Local SQLite database (created at runtime; not committed)
scripts/
  test-openai.js         API connectivity demo
  prompt-openai.js       Direct Responses API demo
  prompt-agent.js        Minimal Agent demo
.env.example             Safe example of local environment variables
.gitignore               Excludes secrets and local dependencies
package.json             Dependencies and npm scripts
package-lock.json        Dependency lockfile
TODO.md                  Product decisions and future work
~~~

Persona identity, interests, and behavior guidelines live in JSON files under **src/personas/**. **src/agent.js** loads each profile and creates its Agent; conversations and long-term memories are routed by Persona ID in **src/index.js** and **src/database.js**. A profile's `image` is its animated or main portrait; an optional `thumbnail` is used for smaller chat avatars while Persona selection cards use the main image. **public/app.js** controls Persona selection and the browser conversation.

## Troubleshooting

- **Clone fails:** confirm GitHub login and permission to access the private teacher repository.
- **npm install fails:** check Node.js and npm versions, internet access, and package-manager error output.
- **Missing OPENAI_API_KEY:** check that a real **.env** file exists in the project root.
- **Authentication, quota, or model error:** confirm your API key, billing/credits, and access to the configured model.
- **Cannot open the page:** make sure `npm start` is still running and check the URL and port shown in the terminal.
- **Memory seems to work only in the interface:** check that `data/persona.sqlite` exists, that the browser is preserving its `userId` and conversation ID in `localStorage`, and that `/api/chat` receives both IDs.
- **Need to start over:** click **New conversation**. This creates a separate conversation while retaining the browser-level user identity.
- **Need to reset local demo data:** stop the server, remove the local `data/` folder, and restart. This removes all locally stored conversations and memories for this project.

Do not publish API keys, personal interview data, or material you do not have permission to distribute.
