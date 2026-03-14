const { google } = require('googleapis');
const fs = require('fs');
const path = require('path');

const BATCH_SIZE = 10;
const BATCH_INTERVAL_MS = 30000;

class SheetsClient {
  constructor() {
    this.sheetId = process.env.GOOGLE_SHEET_ID;
    this.credsPath = process.env.GOOGLE_CREDENTIALS_PATH || './google-credentials.json';
    this.sheets = null;
    this.buffer = [];
    this.batchTimer = null;
  }

  async init() {
    const credsFile = path.resolve(this.credsPath);
    const creds = JSON.parse(fs.readFileSync(credsFile, 'utf8'));

    const auth = new google.auth.GoogleAuth({
      credentials: creds,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });

    this.sheets = google.sheets({ version: 'v4', auth });
    await this._ensureTabs();
    this._startBatchTimer();
    console.log('Google Sheets connected');
  }

  async _ensureTabs() {
    const res = await this.sheets.spreadsheets.get({ spreadsheetId: this.sheetId });
    const existing = res.data.sheets.map((s) => s.properties.title);

    const requests = [];
    if (!existing.includes('Raw Messages')) {
      requests.push({ addSheet: { properties: { title: 'Raw Messages' } } });
    }
    if (!existing.includes('Summaries')) {
      requests.push({ addSheet: { properties: { title: 'Summaries' } } });
    }

    if (requests.length > 0) {
      await this.sheets.spreadsheets.batchUpdate({
        spreadsheetId: this.sheetId,
        requestBody: { requests },
      });
    }

    // Ensure headers exist
    await this._ensureHeaders('Raw Messages', ['Timestamp', 'Group Name', 'Sender Name', 'Message']);
    await this._ensureHeaders('Summaries', ['Date', 'Group Name', 'Summary', 'Key Action Items', 'Priority Alerts']);
  }

  async _ensureHeaders(tab, headers) {
    const res = await this.sheets.spreadsheets.values.get({
      spreadsheetId: this.sheetId,
      range: `'${tab}'!A1:Z1`,
    });

    if (!res.data.values || res.data.values.length === 0) {
      await this.sheets.spreadsheets.values.update({
        spreadsheetId: this.sheetId,
        range: `'${tab}'!A1`,
        valueInputOption: 'RAW',
        requestBody: { values: [headers] },
      });
    }
  }

  bufferMessage(msg) {
    this.buffer.push([msg.timestamp, msg.groupName, msg.senderName, msg.text]);

    if (this.buffer.length >= BATCH_SIZE) {
      this.flush();
    }
  }

  _startBatchTimer() {
    this.batchTimer = setInterval(() => this.flush(), BATCH_INTERVAL_MS);
  }

  async flush() {
    if (this.buffer.length === 0) return;

    const rows = [...this.buffer];
    this.buffer = [];

    try {
      await this.sheets.spreadsheets.values.append({
        spreadsheetId: this.sheetId,
        range: "'Raw Messages'!A:D",
        valueInputOption: 'RAW',
        insertDataOption: 'INSERT_ROWS',
        requestBody: { values: rows },
      });
      console.log(`Flushed ${rows.length} messages to Sheets`);
    } catch (err) {
      console.error('Sheets write failed, re-buffering:', err.message);
      this.buffer = [...rows, ...this.buffer];
    }
  }

  async getTodayMessages() {
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

    const res = await this.sheets.spreadsheets.values.get({
      spreadsheetId: this.sheetId,
      range: "'Raw Messages'!A:D",
    });

    const rows = res.data.values || [];
    if (rows.length <= 1) return {};

    const grouped = {};
    for (let i = 1; i < rows.length; i++) {
      const [timestamp, groupName, senderName, message] = rows[i];
      if (!timestamp || !timestamp.startsWith(today)) continue;

      if (!grouped[groupName]) grouped[groupName] = [];
      grouped[groupName].push({ senderName, message, timestamp });
    }

    return grouped;
  }

  async writeSummary(date, groupName, summary, actionItems, priorityAlerts) {
    await this.sheets.spreadsheets.values.append({
      spreadsheetId: this.sheetId,
      range: "'Summaries'!A:E",
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: {
        values: [[date, groupName, summary, actionItems, priorityAlerts]],
      },
    });
  }
}

module.exports = { SheetsClient };
