export type Question = {
  instructions: string;
  /** Untrusted text, such as log lines. Always sent apart from the instructions. */
  data: string;
  /** The shape of the answer, as a JSON schema. */
  schema: object;
};

/** The only thing the rest of the app knows about the AI. A new provider needs just this one function. */
export interface AiProvider {
  /** Returns the answer as text, which should be JSON. Throws if the AI can't be reached. */
  ask(question: Question): Promise<string>;
}

/** Nest uses this name to hand over the provider. It is null when there is no key. */
export const AI_PROVIDER = Symbol('AI_PROVIDER');

export class GroqProvider implements AiProvider {
  constructor(
    private readonly key: string,
    private readonly model: string,
  ) {}

  async ask({ instructions, data, schema }: Question): Promise<string> {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        temperature: 0, // the same evidence should give the same answer
        max_completion_tokens: 2000,
        messages: [
          { role: 'system', content: instructions },
          { role: 'user', content: data },
        ],
        response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema } },
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`Groq replied with status ${response.status}`);
    const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    return body.choices?.[0]?.message?.content ?? '';
  }
}
