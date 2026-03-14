require('dotenv').config();
const cron = require('node-cron');
const { createWhatsAppClient } = require('./src/whatsapp');
const { SheetsClient } = require('./src/sheets');
const { Summarizer } = require('./src/summarizer');

async function main() {
  const sheets = new SheetsClient();
  await sheets.init();

  const summarizer = new Summarizer();

  const { connect } = createWhatsAppClient((msg) => {
    sheets.bufferMessage(msg);
  });

  await connect();

  // Daily summary cron (default: 9 PM IST = 15:30 UTC)
  const schedule = process.env.CRON_SCHEDULE || '30 15 * * *';
  cron.schedule(schedule, async () => {
    console.log('\n--- Running daily summary ---');
    try {
      // Flush any buffered messages first
      await sheets.flush();

      const grouped = await sheets.getTodayMessages();
      const groupNames = Object.keys(grouped);

      if (groupNames.length === 0) {
        console.log('No messages today, skipping summary');
        return;
      }

      const today = new Date().toISOString().split('T')[0];

      for (const groupName of groupNames) {
        const messages = grouped[groupName];
        console.log(`Summarizing ${groupName} (${messages.length} messages)...`);

        const result = await summarizer.summarize(groupName, messages);

        if (result.summary === 'No product-relevant discussions today') {
          console.log(`  Skipped ${groupName} — no relevant discussions`);
          continue;
        }

        await sheets.writeSummary(
          today,
          groupName,
          result.summary,
          result.action_items,
          result.priority_alerts
        );
        console.log(`  Summary written for ${groupName}`);
      }

      console.log('Daily summary complete\n');
    } catch (err) {
      console.error('Daily summary failed:', err.message);
    }
  });

  console.log(`Daily summary scheduled: ${schedule}`);

  // Graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\nShutting down...');
    await sheets.flush();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
