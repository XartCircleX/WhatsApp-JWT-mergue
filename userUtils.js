const bcrypt = require('bcryptjs');

/**
 * Utilidad para generar hash de contraseñas
 * Ejecuta este archivo con: node userUtils.js
 */

async function hashPassword(password) {
  const salt = await bcrypt.genSalt(10);
  const hash = await bcrypt.hash(password, salt);
  return hash;
}

async function verifyPassword(password, hash) {
  return await bcrypt.compare(password, hash);
}

// Script para generar hashes de contraseñas
async function generatePasswordHashes() {
  console.log('\n=== Generador de Contraseñas Hasheadas ===\n');
  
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
  console.log('=== Verificación ===');
  const testHash = await hashPassword('test123');
  const isValid = await verifyPassword('test123', testHash);
  console.log(`Test de verificación: ${isValid ? '✅ OK' : '❌ FAIL'}\n`);
}

// Si se ejecuta directamente
if (require.main === module) {
  generatePasswordHashes().catch(console.error);
}

module.exports = {
  hashPassword,
  verifyPassword
};
