// AI assistance for caseworkers (assistive only: it never makes decisions about eligibility,
// immigration outcomes or service priority).
//
// Privacy safeguards:
//  - Uses Google Gemini only if GEMINI_API_KEY is set, the organization enabled AI,
//    AND the client gave AI-processing consent. Otherwise a local rule-based summary is used.
//  - Data minimization: names, dates of birth, contact details and case numbers are never sent.
//    The client's name inside notes is replaced with "the client".
const { Organization } = require('../models');

const DISCLAIMER = 'AI-generated draft for staff review. It does not make eligibility, legal or medical decisions.';

function redact(text, client) {
  let t = String(text || '');
  if (client) {
    [client.firstName, client.lastName, client.caseNumber, client.contact?.phone, client.contact?.email]
      .filter((x) => x && x.length > 1)
      .forEach((x) => { t = t.split(x).join(x === client.firstName || x === client.lastName ? 'the client' : '[redacted]'); });
  }
  return t.replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, '[email]').replace(/\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g, '[phone]');
}

async function aiAllowed(req, client) {
  if (!process.env.GEMINI_API_KEY) return { ok: false, reason: 'no API key configured' };
  const org = await Organization.findById(req.orgId).select('settings');
  if (!org?.settings?.aiEnabled) return { ok: false, reason: 'AI disabled by organization' };
  if (!client?.consent?.aiProcessingConsent) return { ok: false, reason: 'client has not consented to AI processing' };
  return { ok: true };
}

async function callGemini(prompt) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Gemini responded ${res.status}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('').trim();
  if (!text) throw new Error('Empty AI response');
  return { text, model };
}

// ---------- Case summary ----------
function fallbackSummary(c, notes) {
  const total = c.tasks.length;
  const done = c.tasks.filter((t) => t.done).length;
  const open = c.tasks.filter((t) => !t.done);
  const overdue = open.filter((t) => t.dueDate && new Date(t.dueDate) < new Date());
  const lastNote = notes[notes.length - 1];

  let text = `This ${c.type.toLowerCase()} case is in the "${c.stage}" stage with ${c.priority.toLowerCase()} priority`;
  text += c.escalation?.isEscalated ? ' and has been escalated. ' : '. ';
  text += `${done} of ${total} checklist ${total === 1 ? 'item is' : 'items are'} complete`;
  text += overdue.length ? `, and ${overdue.length} ${overdue.length === 1 ? 'item is' : 'items are'} overdue. ` : '. ';
  if (c.dueDate && c.stage !== 'Resolved') text += `The case is due ${new Date(c.dueDate).toDateString()}. `;
  text += notes.length
    ? `${notes.length === 1 ? 'There is 1 note' : `There are ${notes.length} notes`}; the most recent (${new Date(lastNote.createdAt).toDateString()}) says: "${redact(lastNote.body, c.client).slice(0, 160)}${lastNote.body.length > 160 ? '…' : ''}"`
    : 'No notes have been recorded yet.';

  const steps = [];
  overdue.forEach((t) => steps.push(`Follow up on overdue item: ${t.title}`));
  open.filter((t) => !overdue.includes(t)).slice(0, 2).forEach((t) => steps.push(`Complete: ${t.title}`));
  if (c.client?.needsInterpreter) steps.push(`Arrange a ${c.client.primaryLanguage} interpreter for the next contact`);
  if (!steps.length) steps.push(c.stage === 'Resolved' ? 'Confirm closure with the client' : 'Schedule a follow-up check-in with the client');
  return `${text}\n\nSuggested follow-up actions:\n${steps.slice(0, 3).map((s) => `- ${s}`).join('\n')}`;
}

async function summarizeCase(req, c, notes) {
  const allowed = await aiAllowed(req, c.client);
  if (!allowed.ok) return { text: fallbackSummary(c, notes), source: `rules (${allowed.reason})`, disclaimer: DISCLAIMER };
  const prompt = `You assist a refugee resettlement caseworker with administrative coordination.
Summarize the case below in 3-4 factual sentences, then list 2-3 administrative follow-up actions as bullets starting with "- ".
Do NOT make eligibility, immigration, legal or medical judgments. Do not invent facts.

Case type: ${c.type} | Priority: ${c.priority} | Stage: ${c.stage} | Escalated: ${c.escalation?.isEscalated ? 'yes' : 'no'}
Client language: ${c.client?.primaryLanguage}; household size ${c.client?.householdSize}; interpreter needed: ${c.client?.needsInterpreter ? 'yes' : 'no'}
Description: ${redact(c.description, c.client)}
Checklist:
${c.tasks.map((t) => `- [${t.done ? 'x' : ' '}] ${redact(t.title, c.client)}`).join('\n') || 'none'}
Notes (oldest first):
${notes.map((n) => `${new Date(n.createdAt).toDateString()} (${n.category}): ${redact(n.body, c.client)}`).join('\n') || 'none'}`;
  try {
    const r = await callGemini(prompt);
    return { text: r.text, source: `gemini (${r.model})`, disclaimer: DISCLAIMER };
  } catch (err) {
    console.warn('AI summary fell back to rules:', err.message);
    return { text: fallbackSummary(c, notes), source: 'rules (AI unavailable)', disclaimer: DISCLAIMER };
  }
}

// ---------- Draft a routine client message (never sent automatically) ----------
function fallbackDraft(c, purpose) {
  const first = c.client?.firstName || '';
  const open = c.tasks.filter((t) => !t.done).slice(0, 2).map((t) => t.title.toLowerCase());
  return `Hello ${first},

I hope you are doing well. I am writing about your ${c.type.toLowerCase()} support (${purpose}).${open.length ? ` The next steps are: ${open.join(' and ')}.` : ''}
If you have any questions, please reply to this message or call our office during office hours.

Thank you,
Your caseworker`;
}

async function draftClientMessage(req, c, purpose) {
  const allowed = await aiAllowed(req, c.client);
  if (!allowed.ok) return { text: fallbackDraft(c, purpose), source: `template (${allowed.reason})`, disclaimer: DISCLAIMER };
  const prompt = `Write a short, warm, plain-language message (max 90 words) from a refugee resettlement caseworker to a client.
Purpose: ${purpose}. Case type: ${c.type}. Current stage: ${c.stage}.
Open next steps: ${c.tasks.filter((t) => !t.done).map((t) => redact(t.title, c.client)).join('; ') || 'none'}.
Start with "Hello {name}," exactly (keep the placeholder). No legal or medical advice. Simple English.`;
  try {
    const r = await callGemini(prompt);
    return { text: r.text.replace('{name}', c.client?.firstName || ''), source: `gemini (${r.model})`, disclaimer: DISCLAIMER };
  } catch (err) {
    return { text: fallbackDraft(c, purpose), source: 'template (AI unavailable)', disclaimer: DISCLAIMER };
  }
}

module.exports = { summarizeCase, draftClientMessage, redact };
