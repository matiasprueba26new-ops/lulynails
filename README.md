# Nails Luly - Sistema de Turnos

Este es el sistema de gestión de turnos para **Nails Luly**, rediseñado como una aplicación web autónoma (Full-Stack) con servidor en Node.js y base de datos local SQLite.

## Características

- **Acceso Clientes**: Registro, inicio de sesión (local y con Google Sign-In) y gestión de turnos activos.
- **Acceso Administrador**: Panel de control con métricas, visualización detallada de turnos, confirmación de señas, finalización de servicios y bloqueo de días o franjas horarias específicas.
- **Base de Datos Local**: SQLite nativo, sin dependencias complejas ni configuración externa de Firebase.
- **Recordatorios por WhatsApp**: Envío directo de recordatorios y agendamientos para próximos services.

## Requisitos

- [Node.js](https://nodejs.org/) v22.5.0 o superior (recomendado v24+)

## Instalación y Ejecución

1. Instala las dependencias del servidor:
   ```bash
   npm install
   ```

2. Ejecuta el servidor en modo desarrollo (se reinicia automáticamente con los cambios):
   ```bash
   npm run dev
   ```

3. Abre en tu navegador la dirección provista:
   ```text
   http://localhost:3000
   ```

## Estructura del Proyecto

- `public/`: Contiene los archivos estáticos del frontend (`index.html`, `style.css`, `app.js`, imágenes en `assets/`).
- `server.js`: El servidor Express de Node.js con endpoints REST y base de datos SQLite integrada.
- `database.sqlite`: Archivo de base de datos local generado al iniciar el servidor.
