const bcrypt = require('bcryptjs');

/**
 * Script de utilidades para el bot
 */

// Generar hash de contraseña
async function hashPassword(password) {
  const salt = await bcrypt.genSalt(10);
  const hash = await bcrypt.hash(password, salt);
  return hash;
}

// Verificar contraseña
async function verifyPassword(password, hash) {
  return await bcrypt.compare(password, hash);
}

// Generar múltiples hashes
async function generatePasswordHashes() {
  console.log('\n=== 🔐 Generador de Contraseñas Hasheadas ===\n');
  
  const passwords = [
    { user: 'admin', password: 'password123' },
    { user: 'usuario1', password: 'password' },
    { user: 'usuario2', password: 'mipassword' }
  ];
  
  for (const item of passwords) {
    const hash = await hashPassword(item.password);
    console.log(`Usuario: ${item.user}`);
    console.log(`Contraseña: ${item.password}`);
    console.log(`Hash: ${hash}\n`);
  }
  
  // Verificar que funciona
  console.log('=== ✅ Verificación ===');
  const testHash = await hashPassword('test123');
  const isValid = await verifyPassword('test123', testHash);
  console.log(`Test de verificación: ${isValid ? '✅ OK' : '❌ FAIL'}\n`);
}

// Verificar un hash específico
async function testHash() {
  console.log('\n=== 🧪 Prueba de Hash Específico ===\n');
  
  const tests = [
    {
      password: 'password123',
      hash: '$2b$10$yNjtfAIC0ppUWsq.u.F9FOnGeNS3zHzMfv7rVJ1ehspkTinmxMp96'
    },
    {
      password: 'password',
      hash: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi'
    }
  ];
  
  for (const test of tests) {
    const result = await verifyPassword(test.password, test.hash);
    console.log(`Contraseña: "${test.password}"`);
    console.log(`Hash: ${test.hash.substring(0, 30)}...`);
    console.log(`Resultado: ${result ? '✅ VÁLIDO' : '❌ INVÁLIDO'}\n`);
  }
}

// Si se ejecuta directamente
if (require.main === module) {
  const args = process.argv.slice(2);
  
  if (args[0] === 'test') {
    testHash().catch(console.error);
  } else if (args[0] === 'hash' && args[1]) {
    hashPassword(args[1]).then(hash => {
      console.log('\n=== 🔑 Hash Generado ===\n');
      console.log(`Contraseña: ${args[1]}`);
      console.log(`Hash: ${hash}\n`);
    }).catch(console.error);
  } else {
    generatePasswordHashes().catch(console.error);
  }
}

module.exports = {
  hashPassword,
  verifyPassword
};
