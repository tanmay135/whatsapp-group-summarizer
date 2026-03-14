const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcode = require('qrcode-terminal');

const AUTH_DIR = './auth_info';
const MAX_RECONNECT_DELAY = 60000;

function getAllowedGroups() {
  const raw = process.env.WHATSAPP_GROUPS || '';
  if (!raw.trim()) return null; // null = all groups allowed
  return raw.split(',').map((g) => g.trim().toLowerCase()).filter(Boolean);
}

function isGroupAllowed(groupName, allowedGroups) {
  if (!allowedGroups) return true;
  const lower = groupName.toLowerCase();
  return allowedGroups.some((g) => lower.includes(g));
}

function createWhatsAppClient(onGroupMessage) {
  let reconnectAttempts = 0;
  const allowedGroups = getAllowedGroups();

  if (allowedGroups) {
    console.log(`Monitoring groups: ${allowedGroups.join(', ')}`);
  } else {
    console.log('Monitoring ALL groups');
  }

  async function connect() {
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
      version,
      auth: state,
      logger: pino({ level: 'silent' }),
      printQRInTerminal: false,
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        console.log('\nScan this QR code with WhatsApp:\n');
        qrcode.generate(qr, { small: true });
      }

      if (connection === 'open') {
        reconnectAttempts = 0;
        console.log('WhatsApp connected successfully');
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

        if (shouldReconnect) {
          const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), MAX_RECONNECT_DELAY);
          reconnectAttempts++;
          console.log(`Disconnected. Reconnecting in ${delay / 1000}s (attempt ${reconnectAttempts})...`);
          setTimeout(connect, delay);
        } else {
          console.log('Logged out. Delete auth_info/ and restart to re-scan QR.');
        }
      }
    });

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return;

      for (const msg of messages) {
        if (!msg.message || msg.key.fromMe) continue;

        const jid = msg.key.remoteJid;
        if (!jid || !jid.endsWith('@g.us')) continue;

        const text = msg.message.conversation
          || msg.message.extendedTextMessage?.text;

        if (!text) continue;

        let groupName = jid;
        try {
          const metadata = await sock.groupMetadata(jid);
          groupName = metadata.subject;
        } catch {}

        const senderJid = msg.key.participant || msg.key.remoteJid;
        let senderName = msg.pushName || senderJid.split('@')[0];

        const timestamp = msg.messageTimestamp
          ? new Date(Number(msg.messageTimestamp) * 1000).toISOString()
          : new Date().toISOString();

        if (!isGroupAllowed(groupName, allowedGroups)) continue;

        const preview = text.length > 80 ? text.substring(0, 80) + '...' : text;
        console.log(`[${groupName}] ${senderName}: ${preview}`);

        onGroupMessage({ timestamp, groupName, senderName, text });
      }
    });

    return sock;
  }

  return { connect };
}

module.exports = { createWhatsAppClient };
