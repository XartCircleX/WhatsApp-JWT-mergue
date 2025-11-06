# WhatsApp Bot con Autenticación JWT

Bot de WhatsApp con sistema de autenticación JWT (JSON Web Token) que permite a los usuarios iniciar sesión mediante comandos.

## Características

- Sistema de autenticación basado en JWT
- Login seguro con contraseñas hasheadas (bcrypt)
- Gestión de sesiones por número de WhatsApp
- Tokens con expiración configurable (24h por defecto)
- Sistema de roles (admin, user)
- Panel de administración para ver sesiones activas

## Instalación

```bash
npm install
```

## Uso

1. Inicia el bot:
```bash
npm start
```

2. Escanea el código QR con WhatsApp

3. Envía comandos desde WhatsApp

## Comandos Disponibles

### Comandos Públicos (sin autenticación)

- `!ping` - Verifica que el bot está activo
- `!help` - Muestra la lista de comandos disponibles
- `!login <usuario>` - Inicia el proceso de login

### Comandos Autenticados (requieren login)

- `!status` - Muestra información de tu sesión activa
- `!profile` - Muestra tu perfil completo
- `!logout` - Cierra tu sesión activa

### Comandos de Administrador

- `!sessions` - Ver todas las sesiones activas (solo admin)

## Ejemplo de Uso

```
Usuario: !login admin
Bot: 🔐 Hola admin
     Por favor, envía tu contraseña en el siguiente mensaje.

Usuario: password123
Bot: ✅ Login exitoso
     👤 Usuario: admin
     🎭 Rol: admin
     ⏰ Sesión expira: [fecha]

Usuario: !status
Bot: ✅ Sesión Activa
     👤 Usuario: admin
     🎭 Rol: admin
     [más info...]

Usuario: !logout
Bot: Sesión cerrada correctamente.
```

## 🛠️ Configuración

### Cambiar el JWT Secret

En `index.js`, modifica la constante:
```javascript
const JWT_SECRET = 'tu-secreto-aqui';
```

### Cambiar el tiempo de expiración

En `index.js`, modifica la constante:
```javascript
const JWT_EXPIRATION = '24h'; // Puede ser: '1h', '7d', '30d', etc.
```

### Agregar nuevos usuarios

1. Genera un hash de la contraseña:
```bash
node userUtils.js
```

2. Agrega el usuario en `index.js`:
```javascript
const USERS_DB = {
  'nuevo_usuario': {
    username: 'nuevo_usuario',
    password: '$2a$10$...hash_generado...',
    role: 'user'
  }
};
```

## 📚 Tecnologías

- **whatsapp-web.js** - Cliente de WhatsApp
- **jsonwebtoken** - Generación y verificación de JWT
- **bcryptjs** - Hash de contraseñas
- **axios** - Cliente HTTP
- **qrcode-terminal** - Generación de QR en terminal

## Seguridad

- Contraseñas hasheadas con bcrypt
- Tokens JWT con expiración
- Máximo 3 intentos de login
- Timeout de 60 segundos para introducir contraseña
- Validación de sesiones en cada comando


##  Desarrollo

Para generar nuevos hashes de contraseñas:
```bash
node userUtils.js
```

## Licencia

ISC



