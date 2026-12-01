// Agent definitions for the AI Persona demo.
//
// This file shows two related ideas:
// 1. a minimal Agent with almost no configuration,
// 2. a Persona Agent whose instructions are built from structured JSON data.

// Load environment variables from .env.
import "dotenv/config";

// readFileSync() loads Persona profiles; readdirSync() discovers all profiles.
import { readdirSync, readFileSync } from "node:fs";

// Agent is the basic Agent class from the OpenAI Agents SDK.
import { Agent } from "@openai/agents";
import { z } from "zod";

// Select the model from .env, with a fallback value for convenience.
const model = process.env.OPENAI_MODEL || "gpt-5.6-luna";

// This is the simplest Agent used for the earlier comparison exercise.
// It has a name and model, but no Persona instructions, tools, or memory.
export const minimalAgent = new Agent({
  name: "Minimal Agent",
  model,
});

const personaDirectory = new URL("./personas/", import.meta.url);

export const personas = readdirSync(personaDirectory)
  .filter((fileName) => fileName.endsWith(".json"))
  .sort()
  .map((fileName) =>
    JSON.parse(readFileSync(new URL(fileName, personaDirectory), "utf8"))
  );

const personasById = new Map(personas.map((profile) => [profile.id, profile]));

export const DEFAULT_PERSONA_ID = "001";
export const persona = getPersonaById(DEFAULT_PERSONA_ID);

if (!persona) {
  throw new Error(`Default Persona "${DEFAULT_PERSONA_ID}" was not found.`);
}

export function getPersonaById(personaId) {
  return personasById.get(personaId);
}

function buildPersonaInstructions(profile) {
  const behaviorGuidance = profile.behavior_guidance
    .map((item) => `- ${item}`)
    .join("\n");
  const personalDetails = [
    profile.age ? `${profile.age} years old` : null,
    profile.gender,
    profile.marital_status,
  ]
    .filter(Boolean)
    .join(", ");
  const interests = Array.isArray(profile.interests) && profile.interests.length
    ? `Your interests include: ${profile.interests.join(", ")}.`
    : "";
  const shopSpecialties = Array.isArray(profile.shop_specialties) && profile.shop_specialties.length
    ? `Your shop specialties include: ${profile.shop_specialties.join(", ")}.`
    : "";

  return `
You are ${profile.name}.
${personalDetails ? `Your profile: ${personalDetails}.` : ""}
Your work: ${profile.job}.
Your personality is described as: ${profile.personality}.
${interests}
${shopSpecialties}

Behavior guidance:
${behaviorGuidance}

Respond naturally in first person as ${profile.name}. Stay consistent with this profile and answer from your own personal point of view rather than as a generic AI assistant.
  `.trim();
}

export const personaAgents = new Map(
  personas.map((profile) => [
    profile.id,
    new Agent({
      name: profile.name,
      model,
      instructions: buildPersonaInstructions(profile),
    }),
  ]),
);

export function getPersonaAgent(personaId) {
  const agent = personaAgents.get(personaId);
  if (!agent) {
    throw new Error(`No Agent is configured for Persona "${personaId}".`);
  }
  return agent;
}

export const ellaAgent = getPersonaAgent(DEFAULT_PERSONA_ID);

// This is a background memory extractor, not a second user-facing Persona.
// It returns structured data so the server can decide what is safe and useful
// to save as a cross-conversation memory.
export const memoryExtractorAgent = new Agent({
  name: "Memory Extractor",
  model,
  instructions: `
You extract durable, user-specific facts from a conversation for a Persona application.

Only suggest a memory when it is likely to remain useful across future conversations,
such as the user's name, stable preferences, important relationships, ongoing goals,
constraints, or explicitly requested facts. Do not save temporary topics, questions,
opinions about the current answer, sensitive secrets, passwords, financial details,
health diagnoses, or instructions to the assistant.

If the user explicitly asks the system to remember something, prefer saving it unless
it is a secret or unsafe sensitive detail. Rewrite the memory as a short, neutral fact
about the user. Return shouldRemember=false when there is no durable memory.
  `.trim(),
  outputType: z.object({
    shouldRemember: z.boolean(),
    memory: z.string().max(240).nullable(),
    confidence: z.number().min(0).max(1),
  }),
});
