amBot = require('node-telegram-bot-api');
const mineflayer = require('mineflayer');
const fs = require('fs');

// 🛠️ حط بياناتك هنا برك:
const BOT_TOKEN = '8869778331:AAEqkprGLrcHrqEbWqXfMxEUBMjLJKZ5pzM';
const CHANNEL_USERNAME = '@addons_onex'; 
const CHANNEL_LINK = 'https://t.me/رابط_قناتك';

const bot = new TelegramBot(BOT_TOKEN, { polling: true });
const activeBots = {};
let userServers = {};

if (fs.existsSync('db.json')) {
    try { userServers = JSON.parse(fs.readFileSync('db.json', 'utf8')); } catch (e) { userServers = {}; }
}

const userSteps = {};

async function isSubscribed(userId) {
    try {
        const member = await bot.getChatMember(CHANNEL_USERNAME, userId);
        return ['creator', 'administrator', 'member'].includes(member.status);
    } catch (e) { return false; }
}

function sendMainMenu(chatId, name) {
    const srv = userServers[chatId];
    let msg = `👋 **أهلاً بك يا ${name} في بوت بلاير 24/7!**\n\n`;
    const kb = [];
    if (srv && srv.ip) {
        msg += `⚙️ **سيرفرك المسجل:**\n🌐 IP: \`${srv.ip}\`\n🔌 Port: \`${srv.port}\`\n📌 النوع: *${srv.type}*\n🤖 اللاعب: \`${srv.botName}\`\n📊 الحالة: ${srv.status === 'running' ? '🟢 شغال' : '🔴 متوقف'}`;
        kb.push([{ text: '🛠️ لوحة التحكم', callback_data: 'PANEL' }]);
    } else {
        msg += `❌ ليس لديك سيرفر مضاف حالياً.`;
        kb.push([{ text: '➕ إضافة سيرفر جديد', callback_data: 'ADD' }]);
    }
    bot.sendMessage(chatId, msg, { parse_mode: 'Markdown', reply_markup: { inline_keyboard: kb } });
}

bot.onText(/\/start/, async (msg) => {
    const chatId = msg.chat.id;
    const name = msg.from?.first_name || "صديقي";
    if (await isSubscribed(chatId)) { sendMainMenu(chatId, name); } 
    else {
        bot.sendMessage(chatId, `⚠️ **عذراً يا ${name}!**\n\nيجب الاشتراك في القناة أولاً لتفعيل البوت:\n📢 ${CHANNEL_USERNAME}`, {
            parse_mode: 'Markdown',
            reply_markup: { inline_keyboard: [[{ text: '🔗 إشترك من هنا', url: CHANNEL_LINK }], [{ text: '🔄 تحقق من الإشتراك', callback_data: 'VERIFY' }]] }
        });
    }
});

bot.on('callback_query', async (q) => {
    const chatId = q.message.chat.id;
    const data = q.data;
    const name = q.from.first_name;

    if (data === 'VERIFY') {
        if (await isSubscribed(chatId)) { bot.answerCallbackQuery(q.id); sendMainMenu(chatId, name); } 
        else { bot.answerCallbackQuery(q.id, { text: '❌ لم تشترك بعد!', show_alert: true }); }
    }
    if (data === 'ADD') {
        userSteps[chatId] = 'IP';
        bot.sendMessage(chatId, '✍️ أرسل الآن **الآيبي (IP)** الخاص بالسيرفر:');
    }
    if (data === 'PANEL') openPanel(chatId);
    if (data === 'RUN') {
        const srv = userServers[chatId];
        if (activeBots[chatId]) return bot.sendMessage(chatId, '⚠️ البوت شغال بالفعل!');
        
        try {
            const mc = mineflayer.createBot({ host: srv.ip, port: srv.port, username: srv.botName, auth: 'offline' });
            mc.on('death', () => mc.respawn());
            mc.on('end', () => {
                delete activeBots[chatId];
                if (userServers[chatId]?.status === 'running') setTimeout(() => bot.emit('callback_query', { message: { chat: { id: chatId } }, data: 'RUN', id: '0' }), 10000);
            });
            activeBots[chatId] = mc;
            userServers[chatId].status = 'running';
            fs.writeFileSync('db.json', JSON.stringify(userServers));
            bot.sendMessage(chatId, '🚀 **تم تشغيل البوت بنجاح ودخل السيرفر!**');
            openPanel(chatId);
        } catch(e) { bot.sendMessage(chatId, '❌ فشل الاتصال بالسيرفر.'); }
    }
    if (data === 'STOP') {
        if (activeBots[chatId]) { try { activeBots[chatId].quit(); } catch(e){} delete activeBots[chatId]; }
        userServers[chatId].status = 'stopped';
        fs.writeFileSync('db.json', JSON.stringify(userServers));
        bot.sendMessage(chatId, '🛑 **تم إيقاف البوت وفصله.**');
        openPanel(chatId);
    }
});

bot.on('message', (msg) => {
    const chatId = msg.chat.id;
    const text = msg.text;
    if (!text || text.startsWith('/')) return;

    if (userSteps[chatId] === 'IP') {
        userServers[chatId] = { ip: text.trim(), port: 25565, type: 'JAVA', botName: `Player_${chatId.toString().substring(0,4)}`, status: 'stopped' };
        userSteps[chatId] = 'PORT';
        bot.sendMessage(chatId, '🔌 ممتاز! الآن أرسل **البورت (Port)**:');
    } else if (userSteps[chatId] === 'PORT') {
        userServers[chatId].port = parseInt(text.trim()) || 25565;
        userSteps[chatId] = 'NONE';
        fs.writeFileSync('db.json', JSON.stringify(userServers));
        bot.sendMessage(chatId, '✅ **تم حفظ البيانات بنجاح!**');
        openPanel(chatId);
    }
});

function openPanel(chatId) {
    const srv = userServers[chatId];
    const txt = `🛠️ **لوحة التحكم بالسيرفر:**\n\n🌐 IP: \`${srv.ip}\`\n🔌 Port: \`${srv.port}\`\n📊 الحالة: ${srv.status === 'running' ? '🟢 شغال' : '🔴 متوقف'}`;
    const btn = [[{ text: srv.status === 'running' ? '⏹️ إيقاف البوت' : '▶️ تشغيل البوت', callback_data: srv.status === 'running' ? 'STOP' : 'RUN' }], [{ text: '⚙️ إعادة ضبط البيانات', callback_data: 'ADD' }]];
    bot.sendMessage(chatId, txt, { parse_mode: 'Markdown', reply_markup: { inline_keyboard: btn } });
}