# StockControl — Laboratorio 3

## Descripción

StockControl es una aplicación que desarrollé para llevar un mejor control de los productos de un inventario. Permite registrar productos, consultar sus existencias y actualizar su información de forma sencilla.

El proyecto fue desarrollado para la asignatura de Desarrollo de Aplicaciones Multiplataforma, tomando como referencia las guías trabajadas en clase.

La aplicación cuenta con una versión web y otra de escritorio utilizando Electron.

## Tecnologías utilizadas

- React y Vite: interfaz de la aplicación.
- Node.js y Express: funcionamiento del servidor.
- MongoDB Atlas: almacenamiento de usuarios y productos.
- Electron: aplicación de escritorio.
- GitHub: almacenamiento del código fuente.
- Render: publicación de la aplicación web.

## Funcionalidades

**Inventario**
- Registrar productos.
- Editar y eliminar productos.
- Buscar productos por nombre o código.
- Consultar precios y existencias.
- Identificar productos con stock bajo.

**Administración de usuarios**
- Registrar usuarios e iniciar sesión.
- Crear y editar cuentas de usuario.
- Asignar roles de Administrador y Operador.
- Activar y desactivar usuarios.
- Cambiar contraseñas y actualizar datos personales.

## Cómo ejecutar el proyecto

Primero, descargar o clonar el repositorio desde GitHub.

Abrir la carpeta del proyecto en Visual Studio Code e instalar las dependencias:

```powershell
npm install
```

Crear el archivo `.env` a partir de `.env.example` y configurar las variables necesarias para la conexión con MongoDB Atlas y la seguridad de las sesiones.

Para iniciar la aplicación:

```powershell
npm run dev
```

Abrir en el navegador:

http://localhost:5173

## Aplicación de escritorio

Para ejecutar Electron en modo de desarrollo, primero debe estar funcionando `npm run dev`.

Después, abrir otra terminal y ejecutar:

```powershell
npm run desktop:dev
```

También se puede abrir la versión publicada en Render desde Electron utilizando:

```powershell
$env:ELECTRON_START_URL="https://stockcontrol-laboratorio3.onrender.com/"
npx electron .
```

De esta manera, la aplicación de escritorio utiliza la misma información almacenada en MongoDB Atlas.

## Enlaces del proyecto

Repositorio GitHub:

https://github.com/Portillo87/StockControl-Laboratorio3

Aplicación web:

https://stockcontrol-laboratorio3.onrender.com/

La versión web utiliza el plan gratuito de Render, por lo que puede tardar un poco en abrir después de un período de inactividad.

## Pruebas realizadas

Se comprobó el funcionamiento del registro e inicio de sesión, la gestión de productos y la conexión con MongoDB Atlas.

También se verificó que la aplicación puede abrirse desde el navegador y desde una ventana de Electron.

## Seguridad

Las contraseñas de los usuarios se almacenan protegidas mediante hash y el sistema utiliza autenticación JWT.

Las credenciales de MongoDB y las claves privadas se configuran mediante variables de entorno y no deben publicarse en GitHub.

---

StockControl — Laboratorio 3

Asignatura: Desarrollo de Aplicaciones Multiplataforma.