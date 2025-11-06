const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const axios = require('axios');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const STICKERS = require('./stickers');

// JWT Configuration
const JWT_SECRET = 'tu-super-secreto-cambiar-en-produccion-' + Date.now();
const JWT_EXPIRATION = '24h';

// Base de datos simulada de usuarios (en producción esto debería estar en una BD)
const USERS_DB = {
  'admin': {
    username: 'admin',
    password: '$2b$10$yNjtfAIC0ppUWsq.u.F9FOnGeNS3zHzMfv7rVJ1ehspkTinmxMp96', // "password123"
    role: 'admin'
  },
  'usuario1': {
    username: 'usuario1',
    password: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // "password"
    role: 'user'
  }
};

// Almacenamiento de sesiones activas (número WhatsApp -> token JWT)
const activeSessions = new Map();

// Almacenamiento temporal para el proceso de login
const pendingLogins = new Map();

// Jikan API base (mantenemos esto por si quieres expandir funcionalidad)
const JIKAN_BASE = 'https://api.jikan.moe/v4';

// Create client with local auth so the session is persisted in ./.wwebjs_auth
const client = new Client({
  authStrategy: new LocalAuth({ clientId: 'default' }),
  puppeteer: { 
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  }
});

client.on('qr', qr => {
  console.log('QR received, open your WhatsApp and scan it:');
  qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
  console.log('Client is ready!');
});

client.on('auth_failure', msg => {
  console.error('AUTH FAILURE', msg);
});

client.on('disconnected', reason => {
  console.log('Client disconnected:', reason);
});

// Helper: call Jikan and return data or throw
async function jikanGet(path, params = {}) {
  const url = `${JIKAN_BASE}${path}`;
  const res = await axios.get(url, { params, timeout: 10000 });
  return res.data;
}

// ========== FUNCIONES JWT ==========

// Helper para enviar mensajes (funciona con mensajes entrantes y salientes)
async function sendMessage(message, text) {
  try {
    if (typeof message.reply === 'function') {
      await message.reply(text);
    } else {
      await client.sendMessage(message.from, text);
    }
  } catch (error) {
    console.log(`[DEBUG] Error enviando mensaje, intentando con client.sendMessage:`, error.message);
    await client.sendMessage(message.from, text);
  }
}

// Helper para enviar stickers
async function sendSticker(phoneNumber, stickerUrl, caption = '') {
  try {
    console.log(`[DEBUG] Intentando enviar sticker desde: ${stickerUrl}`);
    const media = await MessageMedia.fromUrl(stickerUrl);
    await client.sendMessage(phoneNumber, media, { 
      sendMediaAsSticker: true,
      stickerAuthor: 'JWT Bot',
      stickerName: caption || 'Status'
    });
    console.log(`[DEBUG] Sticker enviado exitosamente`);
  } catch (error) {
    console.log(`[DEBUG] Error enviando sticker:`, error.message);
    // Si falla el sticker, no hacer nada (el mensaje de texto ya se envió)
  }
}

// Generar token JWT
function generateToken(user) {
  const payload = {
    username: user.username,
    role: user.role,
    timestamp: Date.now()
  };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRATION });
}

// Verificar token JWT
function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
}

// Verificar si el usuario está autenticado
function isAuthenticated(phoneNumber) {
  const token = activeSessions.get(phoneNumber);
  if (!token) return false;
  
  const decoded = verifyToken(token);
  if (!decoded) {
    activeSessions.delete(phoneNumber);
    return false;
  }
  
  return true;
}

// Obtener información del usuario autenticado
function getUserInfo(phoneNumber) {
  const token = activeSessions.get(phoneNumber);
  if (!token) return null;
  return verifyToken(token);
}

// ========== COMANDOS DE AUTENTICACIÓN ==========

async function handleLogin(message, args) {
  const phoneNumber = message.from;
  
  console.log(`[DEBUG] handleLogin llamado para ${phoneNumber}`);
  
  // Si ya está autenticado
  if (isAuthenticated(phoneNumber)) {
    const userInfo = getUserInfo(phoneNumber);
    await sendMessage(message, `Ya tienes una sesión activa como *${userInfo.username}*\n\nUsa !logout para cerrar sesión.`);
    return;
  }
  
  // Si no proporciona usuario
  if (args.length === 0) {
    await sendMessage(message, `*Sistema de Login*\n\nUso: !login <usuario>\n\nEjemplo: !login admin\n\n_Usuarios de prueba:_\n• admin / password123\n• usuario1 / password`);
    return;
  }
  
  const username = args[0];
  
  console.log(`[DEBUG] Usuario solicitado: ${username}`);
  
  // Verificar si el usuario existe
  if (!USERS_DB[username]) {
    console.log(`[DEBUG] Usuario ${username} no existe en USERS_DB`);
    await sendMessage(message, '❌ Usuario no encontrado.');
    return;
  }
  
  // Guardar estado de login pendiente
  pendingLogins.set(phoneNumber, {
    username: username,
    timestamp: Date.now(),
    attempts: 0
  });
  
  console.log(`[DEBUG] Login pendiente guardado para ${phoneNumber}:`, pendingLogins.get(phoneNumber));
  console.log(`[DEBUG] Total logins pendientes:`, pendingLogins.size);
  
  await sendMessage(message, `🔐 Hola *${username}*\n\nPor favor, envía tu contraseña en el siguiente mensaje.\n\n_La solicitud expirará en 60 segundos_`);
  
  // Limpiar después de 60 segundos
  setTimeout(() => {
    if (pendingLogins.has(phoneNumber)) {
      console.log(`[DEBUG] Login expirado para ${phoneNumber}`);
      pendingLogins.delete(phoneNumber);
    }
  }, 60000);
}

async function handlePasswordInput(message) {
  const phoneNumber = message.from;
  const loginData = pendingLogins.get(phoneNumber);
  
  console.log(`[DEBUG] handlePasswordInput llamado para ${phoneNumber}`);
  console.log(`[DEBUG] Todos los logins pendientes:`, Array.from(pendingLogins.keys()));
  console.log(`[DEBUG] loginData:`, loginData);
  
  if (!loginData) {
    console.log(`[DEBUG] No hay login pendiente para ${phoneNumber}`);
    console.log(`[DEBUG] Verificando coincidencia exacta...`);
    for (const [key, value] of pendingLogins.entries()) {
      console.log(`[DEBUG] Comparando "${key}" con "${phoneNumber}" - Match: ${key === phoneNumber}`);
    }
    return false; // No hay login pendiente
  }
  
  const password = message.body.trim();
  const user = USERS_DB[loginData.username];
  
  console.log(`[DEBUG] Contraseña recibida (length: ${password.length})`);
  console.log(`[DEBUG] Usuario: ${loginData.username}`);
  console.log(`[DEBUG] Hash en BD: ${user.password.substring(0, 20)}...`);
  
  // Incrementar intentos
  loginData.attempts++;
  
  // Verificar contraseña
  console.log(`[DEBUG] Comparando contraseña con bcrypt...`);
  const isValidPassword = await bcrypt.compare(password, user.password);
  console.log(`[DEBUG] Resultado de bcrypt.compare: ${isValidPassword}`);
  
  if (isValidPassword) {
    // Generar token
    console.log(`[DEBUG] Contraseña correcta! Generando token...`);
    const token = generateToken(user);
    activeSessions.set(phoneNumber, token);
    pendingLogins.delete(phoneNumber);
    
    const decoded = verifyToken(token);
    const expirationDate = new Date(decoded.exp * 1000).toLocaleString('es-MX', {
      timeZone: 'America/Mexico_City'
    });
    
    const successMessage = `✅ *Login exitoso*\n\n👤 Usuario: ${user.username}\n🎭 Rol: ${user.role}\n⏰ Sesión expira: ${expirationDate}\n\n🔹 Token generado y sesión activa.\n\nUsa !status para ver tu sesión\nUsa !logout para cerrar sesión`;
    
    // Enviar mensaje usando el cliente directamente (funciona tanto para mensajes entrantes como salientes)
    try {
      if (typeof message.reply === 'function') {
        await message.reply(successMessage);
      } else {
        await client.sendMessage(phoneNumber, successMessage);
      }
    } catch (replyError) {
      console.log(`[DEBUG] Error con reply, usando sendMessage:`, replyError.message);
      await client.sendMessage(phoneNumber, successMessage);
    }
    
    // Enviar sticker de éxito
    await sendSticker(phoneNumber, STICKERS.loginSuccess, 'Login Exitoso');
    
    return true;
  } else {
    console.log(`[DEBUG] Contraseña incorrecta. Intento ${loginData.attempts}/3`);
    const errorMessage = loginData.attempts >= 3
      ? '❌ Contraseña incorrecta. Has excedido el número de intentos.\n\nVuelve a usar !login <usuario>'
      : `❌ Contraseña incorrecta. Intento ${loginData.attempts}/3\n\nEnvía tu contraseña nuevamente.`;
    
    if (loginData.attempts >= 3) {
      pendingLogins.delete(phoneNumber);
    }
    
    // Enviar mensaje usando el cliente directamente
    try {
      if (typeof message.reply === 'function') {
        await message.reply(errorMessage);
      } else {
        await client.sendMessage(phoneNumber, errorMessage);
      }
    } catch (replyError) {
      console.log(`[DEBUG] Error con reply, usando sendMessage:`, replyError.message);
      await client.sendMessage(phoneNumber, errorMessage);
    }
    
    // Enviar sticker de error solo si agotó los intentos
    if (loginData.attempts >= 3) {
      await sendSticker(phoneNumber, STICKERS.loginFailed, 'Login Fallido');
    }
    
    return true;
  }
}

async function handleLogout(message) {
  const phoneNumber = message.from;
  
  if (!isAuthenticated(phoneNumber)) {
    await sendMessage(message, 'No tienes ninguna sesión activa.');
    return;
  }
  
  const userInfo = getUserInfo(phoneNumber);
  activeSessions.delete(phoneNumber);
  
  await sendMessage(message, `✅ Sesión cerrada correctamente.\n\nHasta pronto, *${userInfo.username}*!`);
  
  // Enviar sticker de despedida
  await sendSticker(phoneNumber, STICKERS.goodbye, 'Logout');
}

async function handleStatus(message) {
  const phoneNumber = message.from;
  
  if (!isAuthenticated(phoneNumber)) {
    await sendMessage(message, '❌ No tienes una sesión activa.\n\nUsa !login <usuario> para iniciar sesión.');
    return;
  }
  
  const userInfo = getUserInfo(phoneNumber);
  const expirationDate = new Date(userInfo.exp * 1000).toLocaleString('es-MX', {
    timeZone: 'America/Mexico_City'
  });
  
  await sendMessage(message, `✅ *Sesión Activa*\n\n👤 Usuario: ${userInfo.username}\n🎭 Rol: ${userInfo.role}\n📅 Inicio: ${new Date(userInfo.timestamp).toLocaleString('es-MX')}\n⏰ Expira: ${expirationDate}\n\n📱 Número: ${phoneNumber}`);
}

async function handleHelp(message) {
  const phoneNumber = message.from;
  const isAuth = isAuthenticated(phoneNumber);
  
  let text = '*🤖 Sistema de Autenticación JWT*\n\n';
  text += '*Comandos Públicos:*\n';
  text += '!login <usuario> - Iniciar sesión\n';
  text += '!help - Mostrar esta ayuda\n';
  text += '!ping - Verificar que el bot responde\n\n';
  
  if (isAuth) {
    const userInfo = getUserInfo(phoneNumber);
    text += `*Comandos Autenticados:* (como ${userInfo.username})\n`;
    text += '!status - Ver información de tu sesión\n';
    text += '!logout - Cerrar sesión\n';
    text += '!profile - Ver tu perfil completo\n';
    
    if (userInfo.role === 'admin') {
      text += '\n*Comandos de Admin:*\n';
      text += '!sessions - Ver sesiones activas\n';
    }
  } else {
    text += '🔒 _Inicia sesión para ver más comandos_\n';
  }
  
  await sendMessage(message, text);
}

async function handleProfile(message) {
  const phoneNumber = message.from;
  
  if (!isAuthenticated(phoneNumber)) {
    await sendMessage(message, '❌ Debes iniciar sesión primero. Usa: !login <usuario>');
    return;
  }
  
  const userInfo = getUserInfo(phoneNumber);
  const sessionDuration = Date.now() - userInfo.timestamp;
  const minutes = Math.floor(sessionDuration / 60000);
  
  let text = '*📋 Tu Perfil*\n\n';
  text += `👤 Usuario: *${userInfo.username}*\n`;
  text += `🎭 Rol: *${userInfo.role}*\n`;
  text += `📱 Número: ${phoneNumber}\n`;
  text += `⏱️ Tiempo de sesión: ${minutes} minutos\n`;
  text += `⏰ Expira: ${new Date(userInfo.exp * 1000).toLocaleString('es-MX')}\n`;
  
  await sendMessage(message, text);
}

async function handleSessions(message) {
  const phoneNumber = message.from;
  
  if (!isAuthenticated(phoneNumber)) {
    await sendMessage(message, '❌ Debes iniciar sesión primero.');
    return;
  }
  
  const userInfo = getUserInfo(phoneNumber);
  
  if (userInfo.role !== 'admin') {
    await sendMessage(message, '❌ Este comando solo está disponible para administradores.');
    return;
  }
  
  let text = '*📊 Sesiones Activas*\n\n';
  text += `Total: ${activeSessions.size}\n\n`;
  
  let index = 1;
  for (const [phone, token] of activeSessions.entries()) {
    const info = verifyToken(token);
    if (info) {
      text += `${index}. *${info.username}* (${info.role})\n`;
      text += `   📱 ${phone}\n`;
      text += `   ⏰ Expira: ${new Date(info.exp * 1000).toLocaleTimeString('es-MX')}\n\n`;
      index++;
    }
  }
  
  if (activeSessions.size === 0) {
    text += '_No hay sesiones activas_';
  }
  
  await sendMessage(message, text);
}

// Commands:
// !ping -> pong
// !login <usuario> -> Iniciar proceso de login
// !logout -> Cerrar sesión
// !status -> Ver estado de la sesión
// !help -> Ver comandos disponibles
// !profile -> Ver perfil del usuario autenticado
// !sessions -> (admin) Ver sesiones activas

async function handleCommand(message) {
  const body = (message.body || '').trim();
  
  console.log(`[DEBUG] handleCommand iniciado`);
  console.log(`[DEBUG] handleCommand - body: "${body}"`);
  console.log(`[DEBUG] handleCommand - body.length: ${body.length}`);
  
  if (!body) {
    console.log(`[DEBUG] handleCommand - Mensaje vacío, saliendo`);
    return;
  }

  const phoneNumber = message.from;

  // BLOQUEAR FUNCIONAMIENTO EN GRUPOS
  const isGroup = phoneNumber.endsWith('@g.us') || phoneNumber.endsWith('@lid');
  
  if (isGroup) {
    console.log(`[DEBUG] Mensaje de grupo detectado, ignorando`);
    // Solo responder a comandos de ayuda en grupos
    if (body === '!help' || body === '!ping') {
      await sendMessage(message, '⚠️ Este bot solo funciona en *chats privados*.\n\nPor favor, envíame un mensaje directo para usar los comandos.');
    }
    return;
  }

  console.log(`[DEBUG] handleCommand - Número: ${phoneNumber}`);
  console.log(`[DEBUG] handleCommand - Mensaje: "${body}"`);
  console.log(`[DEBUG] handleCommand - Empieza con '!': ${body.startsWith('!')}`);
  console.log(`[DEBUG] handleCommand - Hay login pendiente: ${pendingLogins.has(phoneNumber)}`);
  
  if (pendingLogins.has(phoneNumber)) {
    const loginInfo = pendingLogins.get(phoneNumber);
    console.log(`[DEBUG] handleCommand - Info del login pendiente:`, loginInfo);
  }

  // Parsear comando primero
  const [cmd, ...rest] = body.split(/\s+/);
  const arg = rest.join(' ');

  console.log(`[DEBUG] handleCommand - Comando parseado: "${cmd}"`);

  // PRIORIDAD 1: Comandos reconocidos (siempre se procesan primero)
  const knownCommands = ['!ping', '!help', '!login', '!logout', '!status', '!profile', '!sessions'];
  const isKnownCommand = knownCommands.some(cmdName => body.toLowerCase().startsWith(cmdName.toLowerCase()));
  
  console.log(`[DEBUG] ¿Es comando conocido? ${isKnownCommand}`);

  // PRIORIDAD 2: Si NO es comando conocido Y hay login pendiente, procesar como contraseña
  if (!isKnownCommand && pendingLogins.has(phoneNumber)) {
    console.log(`[DEBUG] *** NO ES COMANDO CONOCIDO Y HAY LOGIN PENDIENTE ***`);
    console.log(`[DEBUG] *** PROCESANDO COMO CONTRASEÑA ***`);
    // Remover el '!' si existe (workaround)
    const cleanedMessage = { ...message, body: body.startsWith('!') ? body.substring(1) : body };
    const wasPasswordAttempt = await handlePasswordInput(cleanedMessage);
    console.log(`[DEBUG] Resultado de handlePasswordInput: ${wasPasswordAttempt}`);
    if (wasPasswordAttempt) {
      console.log(`[DEBUG] Contraseña procesada, saliendo de handleCommand`);
      return;
    }
  }

  // PRIORIDAD 3: Procesar comandos públicos (no requieren autenticación)
  
  if (cmd === '!ping') {
    await sendMessage(message, '🏓 pong! Bot activo.');
    return;
  }

  if (cmd === '!help') {
    await handleHelp(message);
    return;
  }

  if (cmd === '!login') {
    await handleLogin(message, rest);
    return;
  }

  // Comandos que requieren autenticación
  
  if (cmd === '!logout') {
    await handleLogout(message);
    return;
  }

  if (cmd === '!status') {
    await handleStatus(message);
    return;
  }

  if (cmd === '!profile') {
    await handleProfile(message);
    return;
  }

  if (cmd === '!sessions') {
    await handleSessions(message);
    return;
  }
  
  console.log(`[DEBUG] handleCommand - Ningún comando coincidió, saliendo`);
}

client.on('message', async message => {
  try {
    console.log(`[DEBUG] ========== NUEVO MENSAJE ==========`);
    console.log(`[DEBUG] Mensaje recibido de: ${message.from}`);
    console.log(`[DEBUG] Autor del mensaje: ${message.author || 'N/A'}`);
    console.log(`[DEBUG] Cuerpo: "${message.body}"`);
    console.log(`[DEBUG] Es de grupo: ${message.from.endsWith('@g.us') || message.from.endsWith('@lid')}`);
    console.log(`[DEBUG] fromMe: ${message.fromMe}`);
    console.log(`[DEBUG] ======================================`);
    
    await handleCommand(message);
  } catch (err) {
    console.error('handle message err', err?.message || err);
    console.error('Stack trace:', err?.stack);
    try { await sendMessage(message, 'Ocurrió un error procesando tu comando.'); } catch(e){}
  }
});

// Procesar mensajes que TÚ envías (message_create captura mensajes salientes)
client.on('message_create', async message => {
  try {
    console.log(`[DEBUG] ========== MESSAGE_CREATE (Mensaje tuyo) ==========`);
    console.log(`[DEBUG] fromMe: ${message.fromMe}`);
    console.log(`[DEBUG] from: ${message.from}`);
    console.log(`[DEBUG] body: "${message.body}"`);
    
    // Solo procesar mensajes que TÚ envías
    if (!message.fromMe) {
      console.log(`[DEBUG] No es mensaje propio, ignorando en message_create`);
      return;
    }
    
    const body = (message.body || '').trim();
    if (!body) {
      console.log(`[DEBUG] Mensaje vacío en message_create`);
      return;
    }

    // IMPORTANTE: No procesar mensajes que el BOT envía
    // Detectar si el mensaje es una respuesta automática del bot
    const botResponses = [
      '🔐 Hola',
      '✅ Login exitoso',
      '❌ Contraseña incorrecta',
      '✅ Sesión',
      '🏓 pong',
      '⚠️ Este bot',
      '🤖 Sistema',
      '📋 Tu Perfil',
      '📊 Sesiones',
      'No tienes ninguna sesión',
      'Ocurrió un error'
    ];
    
    const isBotResponse = botResponses.some(prefix => body.startsWith(prefix));
    
    if (isBotResponse) {
      console.log(`[DEBUG] Es una respuesta automática del bot, ignorando en message_create`);
      return;
    }

    // Evitar procesar el mismo mensaje múltiples veces
    if (!global.__processedOutgoing) global.__processedOutgoing = new Set();
    if (global.__processedOutgoing.has(message.id._serialized)) {
      console.log(`[DEBUG] Mensaje ya procesado: ${message.id._serialized}`);
      return;
    }
    global.__processedOutgoing.add(message.id._serialized);

    console.log(`[DEBUG] Procesando mensaje propio en message_create`);
    await handleCommand(message);

    // Limpiar IDs procesados después de 10 minutos
    setTimeout(() => { 
      try { 
        global.__processedOutgoing.delete(message.id._serialized); 
      } catch(e){} 
    }, 1000 * 60 * 10);
  } catch (err) {
    console.error('message_create err', err?.message || err);
    console.error('Stack trace:', err?.stack);
  }
});

client.initialize();