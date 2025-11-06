/**
 * Configuración de Stickers para el Bot
 * 
 * Puedes usar URLs de imágenes o GIFs para convertirlos en stickers.
 * Formatos soportados: .webp, .png, .jpg, .gif
 */

module.exports = {
  // Sticker para login exitoso
  loginSuccess: 'https://raw.githubusercontent.com/Xxmbxxmb/Sticker/main/thumbs-up.webp',
  
  // Sticker para login fallido
  loginFailed: 'https://raw.githubusercontent.com/Xxmbxxmb/Sticker/main/thumbs-down.webp',
  
  // Sticker para bienvenida
  welcome: 'https://raw.githubusercontent.com/Xxmbxxmb/Sticker/main/wave.webp',
  
  // Sticker para despedida (logout)
  goodbye: 'https://raw.githubusercontent.com/Xxmbxxmb/Sticker/main/bye.webp',
  
  // Sticker para error
  error: 'https://raw.githubusercontent.com/Xxmbxxmb/Sticker/main/error.webp'
};

/**
 * CÓMO USAR TUS PROPIOS STICKERS:
 * 
 * 1. Opción 1 - Usar URLs directas:
 *    - Sube tu imagen/sticker a un servicio como Imgur, GitHub, etc.
 *    - Copia la URL directa del archivo
 *    - Reemplaza las URLs arriba
 * 
 * 2. Opción 2 - Usar archivos locales:
 *    - Crea una carpeta "stickers" en este proyecto
 *    - Guarda tus imágenes ahí
 *    - Usa rutas como: './stickers/success.png'
 * 
 * 3. Opción 3 - URLs de APIs de stickers:
 *    - Giphy API: https://developers.giphy.com/
 *    - Tenor API: https://tenor.com/gifapi
 * 
 * EJEMPLO:
 * loginSuccess: 'https://i.imgur.com/abc123.png',
 * loginFailed: './stickers/failed.gif',
 */
