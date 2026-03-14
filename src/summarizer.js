const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');

class Summarizer {
  constructor() {
    this.client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    this.model = process.env.OPENAI_MODEL || 'gpt-4o';
    this.promptTemplate = fs.readFileSync(
      path.resolve(__dirname, '..', 'prompt.txt'),
      'utf8'
    );
  }

  async summarize(groupName, messages) {
    const conversation = messages
      .map((m) => `[${m.timestamp}] ${m.senderName}: ${m.message}`)
      .join('\n');

    const prompt = `${this.promptTemplate}\n\n--- Messages from group "${groupName}" ---\n${conversation}`;

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await this.client.chat.completions.create({
          model: this.model,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.3,
        });

        const content = res.choices[0].message.content.trim();
        return this._parseResponse(content);
      } catch (err) {
        console.error(`OpenAI attempt ${attempt + 1} failed:`, err.message);
        if (attempt === 1) {
          return {
            summary: 'Summary failed - API error',
            action_items: 'None',
            priority_alerts: 'None',
          };
        }
      }
    }
  }

  _parseResponse(content) {
    try {
      // Strip markdown code fences if present
      let cleaned = content;
      const jsonMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) cleaned = jsonMatch[1].trim();

      const parsed = JSON.parse(cleaned);
      return {
        summary: parsed.summary || content,
        action_items: parsed.action_items || 'None',
        priority_alerts: parsed.priority_alerts || 'None',
      };
    } catch {
      return {
        summary: content,
        action_items: 'None',
        priority_alerts: 'None',
      };
    }
  }
}

module.exports = { Summarizer };
