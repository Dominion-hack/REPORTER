const TelegramBot = require('node-telegram-bot-api');
const express = require('express');
const nodemailer = require('nodemailer');

// ===== CONFIG =====
const BOT_TOKEN = "8563283814:AAGAaz-hSvWau55FR0kOn5K3veFaja3CLrw";

// ADMINS (your IDs)
const ADMINS = ["6641503036", "5878604278"];

// EMAIL CONFIG
const EMAIL_USER = "helenjoyikpee@gmail.com";
const EMAIL_PASS = "odnqdlouqipkaodp";

// ===== INIT =====
const bot = new TelegramBot(BOT_TOKEN, { polling: true });

const app = express();
app.use(express.json());

// ===== STORAGE =====
let reports = {};
let premiumUsers = new Set();
let users = new Set();

// ===== EMAIL SETUP =====
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: EMAIL_USER,
    pass: EMAIL_PASS
  }
});

// ===== START =====
bot.onText(/\/start/, (msg) => {
  users.add(String(msg.chat.id));

  bot.sendMessage(msg.chat.id, `
╔═════════════════════════╗
║ 🟢 SYSTEM ONLINE        ║
╚═════════════════════════╝

📌 Commands:
/report <number>
/submit

👑 Premium:
/report requires premium

Admins:
 /addpremium <id>
 /removepremium <id>
 /premiumlist
 /broadcast <msg>
`);
});

// ===== REPORT (PREMIUM ONLY) =====
bot.onText(/\/report (.+)/, (msg, match) => {
  const userId = String(msg.chat.id);
  users.add(userId);

  if (!premiumUsers.has(userId) && !ADMINS.includes(userId)) {
    return bot.sendMessage(msg.chat.id, "🚫 Premium only feature");
  }

  const number = match[1].trim();

  reports[userId] = {
    number,
    evidence: []
  };

  bot.sendMessage(msg.chat.id, `
🚨 REPORT STARTED

📞 Target: ${number}

Send:
• Description
• Screenshot

Then type /submit
`);
});

// ===== COLLECT TEXT =====
bot.on('message', (msg) => {
  const userId = String(msg.chat.id);
  users.add(userId);

  if (!reports[userId]) return;
  if (!msg.text || msg.text.startsWith('/')) return;

  reports[userId].evidence.push(msg.text);

  bot.sendMessage(msg.chat.id, "✅ Evidence added");
});

// ===== COLLECT PHOTO =====
bot.on('photo', (msg) => {
  const userId = String(msg.chat.id);

  if (!reports[userId]) return;

  reports[userId].evidence.push("📸 Screenshot received");

  bot.sendMessage(msg.chat.id, "📸 Screenshot saved");
});

// ===== PANEL STYLE =====
function panel(number, percent, op) {
  return `
╔════════════════════════════════════╗
║    🚀 REPORT CAMPAIGN STARTED      ║
╚════════════════════════════════════╝

📞 TARGET
➤ ${number}

📊 PROGRESS
➤ ${percent}%

🔧 ${op}
`;
}

// ===== SUBMIT =====
bot.onText(/\/submit/, async (msg) => {
  const userId = String(msg.chat.id);
  const data = reports[userId];

  if (!data) {
    return bot.sendMessage(msg.chat.id, "❌ No report started");
  }

  const number = data.number;
  const evidence = data.evidence.join("\n") || "No extra evidence";

  let sent = await bot.sendMessage(msg.chat.id, panel(number, 20, "Initializing..."));

  setTimeout(() => {
    bot.editMessageText(panel(number, 50, "📧 Preparing report..."), {
      chat_id: msg.chat.id,
      message_id: sent.message_id
    });
  }, 1500);

  const emailText = `
Subject: URGENT: Multiple Reports – Suspected Scam Account

Dear WhatsApp Support Team,

This is a formal report regarding a WhatsApp account flagged for suspected fraudulent activity.

📞 Reported Number:
${number}

🚨 Severity Level: HIGH

📝 Summary:
• Repeated unsolicited messages
• Suspicious links / scam attempts
• Possible impersonation

📎 Evidence:
${evidence}

This account may pose a risk to users.

Kindly investigate and take action.

Thank you.

Best regards,
User Safety Report System
`;

  try {
    await transporter.sendMail({
      from: EMAIL_USER,
      to: "support@support.whatsapp.com",
      subject: `Scam Report: ${number}`,
      text: emailText
    });

    setTimeout(() => {
      bot.editMessageText(`
╔════════════════════════════════════╗
║       ✅ REPORT SENT SUCCESSFULLY   ║
╚════════════════════════════════════╝

📞 ${number}
📊 100% COMPLETE
🎯 Email delivered

Stay safe 🙏
`, {
        chat_id: msg.chat.id,
        message_id: sent.message_id
      });
    }, 3000);

  } catch (err) {
    bot.sendMessage(msg.chat.id, "❌ Failed to send email");
    console.log(err);
  }

  delete reports[userId];
});

// ===== PREMIUM COMMANDS =====

// add
bot.onText(/\/addpremium (.+)/, (msg, match) => {
  if (!ADMINS.includes(String(msg.chat.id))) return;

  const id = match[1].trim();
  premiumUsers.add(id);

  bot.sendMessage(msg.chat.id, `✅ Added premium: ${id}`);
});

// remove
bot.onText(/\/removepremium (.+)/, (msg, match) => {
  if (!ADMINS.includes(String(msg.chat.id))) return;

  const id = match[1].trim();
  premiumUsers.delete(id);

  bot.sendMessage(msg.chat.id, `❌ Removed premium: ${id}`);
});

// list
bot.onText(/\/premiumlist/, (msg) => {
  if (!ADMINS.includes(String(msg.chat.id))) return;

  const list = [...premiumUsers].join("\n") || "No premium users";

  bot.sendMessage(msg.chat.id, `👑 Premium Users:\n${list}`);
});

// ===== BROADCAST =====
bot.onText(/\/broadcast (.+)/, async (msg, match) => {
  if (!ADMINS.includes(String(msg.chat.id))) return;

  const text = match[1];

  let count = 0;

  for (let user of users) {
    try {
      await bot.sendMessage(user, `📢 BROADCAST:\n\n${text}`);
      count++;
    } catch (e) {}
  }

  bot.sendMessage(msg.chat.id, `✅ Sent to ${count} users`);
});

// ===== WEB SERVER =====
app.get("/", (req, res) => {
  res.send("Bot running 🚀");
});

app.listen(3000, () => console.log("🚀 Server running"));
