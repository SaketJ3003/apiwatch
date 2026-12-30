import { GroqProvider } from '../ai-provider.js';
import { buildEvidence } from '../evidence.js';
import { suggestCause } from '../suggest-cause.js';
import { samples } from './incidents.js';

// Asks the real AI about the 10 sample incidents and counts the right answers.
// Usage: npm run ai:samples

const key = process.env.GROQ_API_KEY;
if (!key) throw new Error('Set GROQ_API_KEY in .env first');
const model = process.env.AI_MODEL ?? 'openai/gpt-oss-120b';
const ai = new GroqProvider(key, model);

// The free plan allows 10 questions a minute, and a bad answer is asked twice.
const PAUSE_MS = 7000;
let right = 0;

for (const { name, facts, rightCause } of samples) {
  const answer = await suggestCause(ai, buildEvidence(facts)).catch((error: Error) => error);
  let isRight = false;
  if (!(answer instanceof Error)) isRight = rightCause ? rightCause.test(answer.cause ?? '') : answer.cause === null;
  if (isRight) right++;

  const said = answer instanceof Error ? `failed: ${answer.message}` : (answer.cause ?? 'not enough evidence');
  console.log(`${isRight ? 'RIGHT' : 'WRONG'}  ${name}\n       ${said}`);
  await new Promise((done) => setTimeout(done, PAUSE_MS));
}
console.log(`\n${right} of ${samples.length} right (${model})`);
