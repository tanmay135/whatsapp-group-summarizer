# WhatsApp Group Summarizer

**Passively listen to your WhatsApp group chats and get daily AI-powered summaries delivered to Google Sheets.**

No bot accounts needed — runs on your personal WhatsApp via QR code. Captures group messages throughout the day, then uses GPT-4o to extract product-relevant discussions, action items, and priority alerts into a clean spreadsheet.

```
WhatsApp Groups ──► Listener (Baileys) ──► Google Sheets (Raw Messages)
                                                    │
                                              9 PM IST daily
                                                    │
                                               OpenAI GPT-4o
                                                    │
                                                    ▼
                                          Google Sheets (Summaries)
                                    ┌────────────────────────────────┐
                                    │ Date │ Group │ Summary │ ...  │
                                    └────────────────────────────────┘
```

## What the Output Looks Like

The **Summaries** tab in your Google Sheet will have one row per group per day:

| Date | Group Name | Summary | Key Action Items | Priority Alerts |
|------|-----------|---------|-----------------|----------------|
| 2026-03-14 | Product Team | Discussion about v2.1 release timeline. Team agreed to push the checkout redesign to next sprint... | - Finalize API docs by Friday<br>- Schedule design review with marketing | Payment gateway intermittent failures — needs hotfix |
| 2026-03-14 | Engineering | Backend migration to PostgreSQL 16 discussed. Load testing results shared... | - Run migration script on staging by EOD<br>- Update connection pool settings | None |

## Quick Start

### 1. Clone the repo

```bash
git clone https://github.com/tanmayjain/whatsapp-group-summarizer.git
cd whatsapp-group-summarizer
npm install
```

### 2. Set up Google Sheets

Follow the detailed walkthrough in **[SETUP.md](SETUP.md)** to:
- Create a Google Cloud service account
- Enable the Sheets API
- Download credentials JSON
- Share your spreadsheet with the service account

### 3. Configure environment

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
OPENAI_API_KEY=sk-your-key-here
OPENAI_MODEL=gpt-4o
GOOGLE_SHEET_ID=your-sheet-id
GOOGLE_CREDENTIALS_PATH=./google-credentials.json
CRON_SCHEDULE=30 15 * * *
WHATSAPP_GROUPS=Product Team,Engineering,Customer Support
```

> Set `WHATSAPP_GROUPS` to a comma-separated list of group names to monitor.
> Leave it empty to monitor **all** groups. Matching is case-insensitive and partial.

### 4. Run

```bash
npm start
```

Scan the QR code that appears in your terminal with WhatsApp (Settings > Linked Devices > Link a Device). Auth is saved to `auth_info/` so you only scan once.

## Customizing the Prompt

Edit `prompt.txt` to change what the AI extracts. The default prompt focuses on product-relevant discussions and filters out casual chatter. You can modify it without touching any code.

For example, to track engineering-specific topics:
```
Extract discussions about: architecture decisions, deployment issues,
code review feedback, performance bottlenecks, tech debt...
```

## Tech Stack

| Component | Technology | Purpose |
|-----------|-----------|---------|
| WhatsApp | [@whiskeysockets/baileys](https://github.com/WhiskeySockets/Baileys) | Multi-device WhatsApp Web API |
| Storage | [Google Sheets API](https://developers.google.com/sheets/api) | Raw message logging + summary output |
| AI | [OpenAI GPT-4o](https://platform.openai.com/) | Message summarization |
| Scheduler | [node-cron](https://github.com/node-cron/node-cron) | Daily summary trigger |
| Runtime | Node.js | Application runtime |

## Cost Estimate

This project is very light on API usage:

| Resource | Estimate | Cost |
|----------|----------|------|
| OpenAI GPT-4o | ~5-10 groups/day, ~2K tokens each | ~$1-3/month |
| Google Sheets API | Free tier (500 requests/100s) | $0 |
| Server (VPS) | Cheapest tier for always-on | ~$2-5/month |
| **Total** | | **~$3-5/month** |

## Deploying to an Always-On Server

The app needs to run 24/7 to capture messages. Options:

### Using PM2 (recommended)

```bash
npm install -g pm2
pm2 start index.js --name whatsapp-summarizer
pm2 save
pm2 startup  # auto-start on reboot
```

### Using systemd

```ini
# /etc/systemd/system/whatsapp-summarizer.service
[Unit]
Description=WhatsApp Group Summarizer
After=network.target

[Service]
Type=simple
User=your-user
WorkingDirectory=/path/to/whatsapp-group-summarizer
ExecStart=/usr/bin/node index.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable whatsapp-summarizer
sudo systemctl start whatsapp-summarizer
```

### Recommended VPS providers

Any cheap VPS works — $2-5/month options from Hetzner, DigitalOcean, or Railway.

> **Note:** You must scan the QR code on first run (with a screen/terminal). After that, the session persists in `auth_info/`.

## Roadmap

- [x] WhatsApp group message listener
- [x] Google Sheets raw message logging with batching
- [x] Daily AI summaries via OpenAI
- [x] Configurable group allowlist
- [x] Editable prompt file
- [ ] Support for multiple summary schedules (morning + evening)
- [ ] Slack/Discord notification when summary is ready
- [ ] Web dashboard for viewing summaries
- [ ] Support for media messages (image captions, document names)
- [ ] Message deduplication
- [ ] Docker container for easy deployment

## Project Structure

```
├── index.js              # Entry point — wires WhatsApp, Sheets, cron
├── src/
│   ├── whatsapp.js       # Baileys connection, QR auth, message listener
│   ├── sheets.js         # Google Sheets client with batched writes
│   └── summarizer.js     # OpenAI summarization + JSON parsing
├── prompt.txt            # Editable AI prompt
├── .env.example          # Environment variable template
├── SETUP.md              # Google Sheets service account walkthrough
├── package.json
└── LICENSE
```

## Contributing

Contributions are welcome! Feel free to:

1. Fork the repo
2. Create a feature branch (`git checkout -b feature/my-feature`)
3. Commit your changes (`git commit -m 'Add my feature'`)
4. Push to the branch (`git push origin feature/my-feature`)
5. Open a Pull Request

Please open an issue first for major changes so we can discuss the approach.

## License

[MIT](LICENSE) — use it however you want.
