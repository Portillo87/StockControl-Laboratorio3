# StockControl — Laboratorio 3

Aplicación de inventario desarrollada con **React, Vite, Node.js, Express, MongoDB y Electron**, tomando como referencia la progresión de las guías GPB. Permite registro e inicio de sesión, creación/edición/eliminación de productos, búsqueda, control de existencias y acceso desde web y escritorio. El backend valida entradas y asigna cada producto al usuario autenticado.

## Requisitos
- Node.js 20.19+ o Node 22.12+; npm.
- Para producción: cuenta y conexión MongoDB Atlas, servidor público HTTPS, secreto JWT seguro.

## Ejecución local (Windows PowerShell)

```powershell
npm install
Copy-Item .env.example .env
# Editar .env y cambiar JWT_SECRET
npm run dev
```

Abrir http://localhost:5173. El servidor API corre en 3000. Sin MONGODB_URI se guardan datos en `.local-data.json` **solo para desarrollo**. Este archivo queda fuera del repositorio. Para usar Atlas, establecer MONGODB_URI en `.env`.

## Escritorio con Electron

Con `npm run dev` activo, abrir otra terminal:

```powershell
npm run desktop:dev
```

Para usar la compilación web local sin Vite: ejecutar `npm run build`, luego `npm start` y `npm run desktop`. Esto mantiene un servidor API local accesible. Para generar el instalador de Windows: `npm run package:win` (tras `npm install`). El instalador necesita un servidor web/API activo; la aplicación de escritorio **no incluye** la base de datos ni el backend.

**Instalador distribuible:** primero publica y prueba la web. Después, en PowerShell, configura la URL real y genera el instalador:

```powershell
$env:PUBLIC_APP_URL="https://TU-SITIO-REAL.onrender.com"
npm run package:win
```

En macOS, ejecutar `npm run package:mac` **en un equipo macOS**, definiendo igualmente `PUBLIC_APP_URL`. Los comandos actualizan el archivo público `electron/config.json` con la dirección de la web (no es una credencial). Se debe confirmar que la URL esté publicada y operativa. La versión de escritorio muestra el sitio seguro en una ventana Electron y necesita conexión a Internet para consumir la API y los datos de Atlas. No es una app offline. Para desarrollo local se mantiene `npm run desktop:dev`.

**Atención:** el proyecto no incluye instaladores precompilados ni un sitio publicado; estos se generan y despliegan usando tus credenciales y entorno.
## Publicar la web

Recomendado: desplegar **un único servicio Node web** en Render (o similar) desde GitHub.
- Build command: `npm install && npm run build`
- Start command: `npm start`
- Variables de entorno: `NODE_ENV=production`, `JWT_SECRET` aleatorio y seguro (32+ caracteres), `MONGODB_URI` de MongoDB Atlas, `MONGODB_DB=stockcontrol`, `APP_URL=https://TU-SITIO`.
- Servir el sitio web y la API desde el **mismo dominio**. La base de datos Atlas debe permitir la conexión desde el hosting, con usuario de permisos mínimos.
- Nunca subir `.env`, `.local-data.json`, credenciales ni tokens a GitHub.
- Comprobar registro/login, creación/edición, recarga del sitio y nuevo acceso antes de entregar.

## Evidencias y entrega

1. Subir proyecto a GitHub y verificar que README se puede leer.
2. Publicar la web y probar en ventana privada.
3. Grabar video mostrando: temática, registro, login, crear y editar un producto, recargar y comprobar persistencia; mostrar navegador y aplicación Electron.
4. Subir video a YouTube como público u oculto.
5. Generar PDF con nombre, nombre de app y enlaces a GitHub, web y video.

## Nota de seguridad

Las cuentas se protegen con hash bcrypt; JWT expira en 8 h. Para una producción real sería recomendable añadir recuperación de contraseñas, rate limiting, monitorización y otras medidas de seguridad. Este proyecto es un laboratorio académico. El token permanece en almacenamiento local del cliente. Usar cuentas ficticias para el video.
