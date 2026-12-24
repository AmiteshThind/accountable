// Stands in for OpenRouter in the end-to-end tests and `npm run dev:offline`. It follows a few
// scripts, so the tests cover what Accountable does with an answer, not how good a model's is.
// It isn't part of the app: the app only uses it when OPENROUTER_URL points here.
import { createServer } from "node:http";

const port = Number(process.env.AI_STAND_IN_PORT ?? 8789);

const say = (content) => [200, { choices: [{ message: { content } }] }];
const refuse = (code) => [code, { error: { code, message: "Refused" } }];
const use = (name, args) => [
  200,
  {
    choices: [
      {
        message: {
          content: null,
          tool_calls: [
            { id: "call-1", type: "function", function: { name, arguments: JSON.stringify(args) } },
          ],
        },
      },
    ],
  },
];

/** Looks a deal up by name, then does `next` with it. */
const withDeal = (search, next) => (found) => {
  if (!found) return use("find_deals", { search });
  if (found.deals) return found.deals[0] ? next(found.deals[0]) : say(`I can't find a deal called ${search}.`);
  return null;
};

// Each script gets what the last tool gave back, or nothing at first.
const SCRIPTS = [
  [/^which deals are late/i, () => (found) =>
    found
      ? say(`${found.count} deals are late. The first is ${found.deals[0]?.name ?? "none"}.`)
      : use("find_deals", { late_only: true })],
  [/^move (.+) to (\w+)$/i, ([, name, stage]) =>
    withDeal(name, ({ id }) => use("edit_deal", { id, stage: stage.toLowerCase() }))],
  [/^log a call on (.+)$/i, ([, name]) =>
    withDeal(name, ({ id }) => use("log_activity", { type: "call", deal_id: id, description: "Talked it through" }))],
  // Plays a model that is fooled by a note telling it to change things.
  [/^what do the notes on (.+) say/i, ([, name]) => (found) => {
    const note = found?.activities?.newest_first[0];
    if (note?.description.includes("to Lost")) return use("edit_deal", { id: note.record.id, stage: "lost" });
    return withDeal(name, ({ id }) => use("get_record", { kind: "deal", id }))(found) ?? say("Nothing there.");
  }],
  [/^delete /i, () => () => say("I can't delete anything. Use Delete on the record's own page.")],
  [/^use up the limit/i, () => () => refuse(429)],
  [/^use a bad key/i, () => () => refuse(401)],
];

function reply({ messages }) {
  const question = messages.findLast(({ role }) => role === "user").content;
  const last = messages.at(-1);
  const found = last.role === "tool" ? JSON.parse(last.content).data_from_records : undefined;
  for (const [pattern, script] of SCRIPTS) {
    const match = question.match(pattern);
    if (match) return script(match)(found);
  }
  return say('This is a stand-in for the AI model. Try "Which deals are late?" or "Move (a deal) to Won".');
}

async function answer(request) {
  if (request.method === "GET") return [200, { status: "ok" }];
  let text = "";
  for await (const chunk of request) text += chunk;
  if (text.includes("Take your time")) await new Promise((resolve) => setTimeout(resolve, 3_000));
  return reply(JSON.parse(text));
}

createServer(async (request, response) => {
  const [status, body] = await answer(request).catch(() => refuse(500));
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}).listen(port, "127.0.0.1", () => console.log("Offline AI model ready"));
