# StockControl — Laboratorio 3

Aplicación web y de escritorio para administrar un inventario compartido con control de acceso por roles.

**Autor:** Wilfredo Portillo Villalta

**Asignatura:** Desarrollo de Aplicaciones Multiplataforma

## Descripción

Desarrollé StockControl para registrar productos, consultar existencias y mantener actualizada la información de un inventario desde diferentes cuentas de usuario. Todos los usuarios autorizados trabajan sobre el mismo inventario, mientras que las acciones sensibles se controlan mediante los roles Administrador y Operador.

El proyecto incluye una versión web y una versión de escritorio construida con Electron.

## Tecnologías utilizadas

- React y Vite: interfaz de la aplicación.
- Node.js y Express: funcionamiento del servidor.
- MongoDB Atlas: almacenamiento de usuarios y productos.
- Electron: aplicación de escritorio.
- GitHub: almacenamiento del código fuente.
- Render: publicación de la aplicación web.

## Estructura del proyecto

```text
client/     Interfaz desarrollada con React y Vite
server/     API, autenticación, permisos y persistencia de datos
electron/   Configuración de la aplicación de escritorio
scripts/    Utilidades para preparar el empaquetado de Electron
```

## Funcionalidades

### Inventario

- Inventario compartido entre todos los usuarios autorizados.
- Registrar productos.
- Editar productos y existencias.
- Eliminar productos con permisos de Administrador.
- Buscar productos por nombre o código.
- Consultar precios y existencias.
- Identificar productos con stock bajo.

### Administración de usuarios

- Crear el primer Administrador durante la configuración inicial.
- Registrar nuevas cuentas desde la pantalla de inicio; después del primer Administrador se crean con rol Operador.
- Iniciar sesión con cuentas registradas o creadas por un Administrador.
- Crear y editar cuentas de usuario.
- Asignar roles de Administrador y Operador.
- Activar y desactivar usuarios.
- Eliminar permanentemente cuentas de Operador.
- Cambiar contraseñas y actualizar datos personales.

### Permisos por rol

| Acción | Administrador | Operador |
| --- | :---: | :---: |
| Consultar el inventario | Sí | Sí |
| Registrar y editar productos | Sí | Sí |
| Eliminar productos | Sí | No |
| Administrar usuarios | Sí | No |
| Actualizar su perfil y contraseña | Sí | Sí |

## Cómo ejecutar el proyecto

1. Descargar o clonar el repositorio.
2. Abrir la carpeta del proyecto e instalar las dependencias:

```powershell
npm install
```

3. Crear la configuración local a partir de la plantilla incluida:

```powershell
Copy-Item .env.example .env
```

4. Completar en `.env` las variables necesarias. El archivo real de configuración no debe subirse al repositorio.

5. Iniciar el servidor y la interfaz:

```powershell
npm run dev
```

6. Abrir `http://localhost:5173` en el navegador.

Durante el desarrollo, si `MONGODB_URI` está vacía, el servidor utiliza un archivo JSON local ignorado por Git. En producción se requiere MongoDB.

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `NODE_ENV` | Entorno de ejecución (`development` o `production`). |
| `PORT` | Puerto utilizado por el servidor Express. |
| `JWT_SECRET` | Clave privada para firmar las sesiones. En producción debe tener al menos 32 caracteres. |
| `MONGODB_URI` | Cadena de conexión a MongoDB Atlas. |
| `MONGODB_DB` | Nombre de la base de datos. |
| `ADMIN_SETUP_CODE` | Código para crear el primer Administrador en producción. |
| `ADMIN_EMAIL` | Correo administrativo utilizado para recuperación de acceso. |
| `PUBLIC_APP_URL` | Dirección HTTPS incluida al empaquetar Electron. |

## Verificación del proyecto

Ejecutar la prueba integral:

```powershell
npm test
```

Comprobar la compilación de producción:

```powershell
npm run build
```

La prueba automatizada valida la autenticación, el inventario compartido, la unicidad global de los SKU, los permisos de ambos roles y la eliminación segura de usuarios.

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

- [Repositorio en GitHub](https://github.com/Portillo87/StockControl-Laboratorio3)
- [Aplicación web](https://stockcontrol-laboratorio3.onrender.com/)

La versión web utiliza el plan gratuito de Render, por lo que puede tardar un poco en abrir después de un período de inactividad.

## Seguridad

- Las contraseñas se almacenan con hash mediante bcrypt.
- Las sesiones utilizan tokens JWT con vencimiento y versión revocable.
- Los permisos se verifican en el servidor, además de ocultar las acciones no autorizadas en la interfaz.
- Los correos de usuario y los SKU se mantienen como valores únicos.
- Las credenciales y claves privadas se leen desde variables de entorno y permanecen fuera de Git.
