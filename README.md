# Google Auth Starter

Starter backend de autenticacion reusable para proyectos web. Mantiene `passport` y `passport-google-oauth20`, pero elimina cualquier logica de dominio ajena a auth y expone una capa clara de sesiones, JWTs y adapters.

## Que incluye

- Login con Google usando Passport.
- Access token corto para la app.
- Refresh token rotatorio en cookie `HttpOnly`.
- Deteccion de reuse del refresh token.
- Core desacoplado con `UserStore` y `SessionStore`.
- Adapters en memoria para desarrollo y tests.
- TypeScript estricto y tests con Vitest.

## Endpoints

- `GET /auth/google`
- `GET /auth/google/callback`
- `GET /auth/me`
- `POST /auth/refresh`
- `POST /auth/logout`

## Pagina de prueba

El starter sirve una pagina de prueba en `GET /login-test.html`. Desde ahi puedes lanzar el login con Google, refrescar la sesion, consultar `/auth/me`, cerrar sesion y ver por pantalla y en consola los datos devueltos por el backend.

## Variables de entorno

Usa `.env.example` como base. Las mas importantes son:

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_CALLBACK_URL`
- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `COOKIE_SECRET`
- `AUTH_ALLOWED_REDIRECTS`
- `AUTH_DEFAULT_REDIRECT`

La carga del archivo `.env` se hace con la API nativa de Node (`process.loadEnvFile()`), sin `dotenv`.

## Configuracion del `.env`

### 1. Crear el archivo

Copia [`.env.example`](</c:/Users/Alvaro/Desktop/dev/opt-ud05-recipesback/.env.example>) a `.env` y rellena los valores reales.

Ejemplo rapido en PowerShell:

```powershell
Copy-Item .env.example .env
```

### 2. Configurar Google OAuth

En Google Cloud Console necesitas crear unas credenciales OAuth 2.0 para aplicacion web.

- Crea o reutiliza un proyecto en Google Cloud.
- Configura la pantalla de consentimiento OAuth.
- Crea un `OAuth client ID` de tipo `Web application`.
- Añade como `Authorized redirect URI` la URL que usa este starter para el callback.

Para desarrollo local, la URI habitual es:

```text
http://localhost:3000/auth/google/callback
```

Con eso, las variables relacionadas quedan asi:

- `GOOGLE_CLIENT_ID`: client id de Google.
- `GOOGLE_CLIENT_SECRET`: client secret de Google.
- `GOOGLE_CALLBACK_URL`: callback exacto registrado en Google Cloud. Debe coincidir al 100%.

### 3. Configurar secretos de JWT y cookies

Estas variables deben ser largas, aleatorias y distintas entre si:

- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `COOKIE_SECRET`

Recomendacion: usa al menos 32 caracteres y no reutilices el mismo secreto para varias variables.

### 4. Configurar redirects permitidos

El starter solo redirige a URLs incluidas en allowlist.

- `AUTH_ALLOWED_REDIRECTS`: lista separada por comas con las URLs permitidas tras el login.
- `AUTH_DEFAULT_REDIRECT`: URL por defecto si no se pasa `redirectTo` en `/auth/google`.

Para la pagina de prueba incluida en el repo, una configuracion local valida es:

```text
AUTH_ALLOWED_REDIRECTS=http://localhost:5173/auth/callback,http://localhost:3000/login-test.html
AUTH_DEFAULT_REDIRECT=http://localhost:3000/login-test.html
```

### 5. Configurar CORS

`CORS_ALLOWED_ORIGINS` tambien usa una lista separada por comas. Debe incluir los frontends que van a hacer peticiones al starter con credenciales.

Ejemplo:

```text
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
```

Si solo vas a usar la pagina `login-test.html` servida por el propio backend, no hace falta añadir nada especial mas alla de tu configuracion local.

### 6. Configurar cookies para desarrollo y produccion

- `AUTH_COOKIE_NAME`: nombre de la cookie del refresh token.
- `COOKIE_SECURE`: en `true` para HTTPS; en local sin HTTPS normalmente sera `false`.
- `COOKIE_SAME_SITE`: `lax`, `strict` o `none`.
- `COOKIE_DOMAIN`: opcional; normalmente vacio en local.

Valores recomendados:

- Desarrollo local con `http://localhost`: `COOKIE_SECURE=false` y `COOKIE_SAME_SITE=lax`.
- Produccion con HTTPS y frontend/backend cross-site: normalmente `COOKIE_SECURE=true` y, si hace falta envio cross-site, `COOKIE_SAME_SITE=none`.

Importante: si `COOKIE_SAME_SITE=none`, este starter exige `COOKIE_SECURE=true`.

### 7. Otras variables utiles

- `NODE_ENV`: `development`, `test` o `production`.
- `PORT`: puerto del servidor.
- `TRUST_PROXY`: ponlo en `true` si despliegas detras de proxy reverso.
- `JWT_ISSUER`: issuer de tus JWT propios.
- `JWT_AUDIENCE`: audience de tus JWT propios.
- `ACCESS_TOKEN_TTL_SECONDS`: duracion del access token.
- `REFRESH_TOKEN_TTL_SECONDS`: duracion del refresh token.

### 8. Ejemplo completo para desarrollo local

```env
NODE_ENV=development
PORT=3000
TRUST_PROXY=false
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
AUTH_ALLOWED_REDIRECTS=http://localhost:5173/auth/callback,http://localhost:3000/login-test.html
AUTH_DEFAULT_REDIRECT=http://localhost:3000/login-test.html
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=http://localhost:3000/auth/google/callback
JWT_ACCESS_SECRET=replace-with-a-long-random-secret
JWT_REFRESH_SECRET=replace-with-a-different-long-random-secret
COOKIE_SECRET=replace-with-a-third-long-random-secret
JWT_ISSUER=google-auth-starter
JWT_AUDIENCE=web
ACCESS_TOKEN_TTL_SECONDS=900
REFRESH_TOKEN_TTL_SECONDS=1209600
AUTH_COOKIE_NAME=refresh_token
COOKIE_SECURE=false
COOKIE_SAME_SITE=lax
COOKIE_DOMAIN=
```

### 9. Checklist de errores comunes

- `GOOGLE_CALLBACK_URL` no coincide exactamente con la URI registrada en Google.
- La URL enviada en `redirectTo` no esta incluida en `AUTH_ALLOWED_REDIRECTS`.
- Falta el frontend en `CORS_ALLOWED_ORIGINS`.
- `COOKIE_SAME_SITE=none` con `COOKIE_SECURE=false`.
- Secretos demasiado cortos: el starter exige al menos 32 caracteres para los secretos principales.

## Flujo web recomendado

1. El frontend redirige al usuario a `GET /auth/google?redirectTo=<url-permitida>`.
2. El backend completa el callback con Google, crea o actualiza el usuario local, guarda el refresh token en cookie y redirige al frontend.
3. El frontend llama a `POST /auth/refresh` con `credentials: 'include'` para obtener un access token fresco.
4. El frontend usa ese access token en `Authorization: Bearer <token>` para llamar a `GET /auth/me` o a cualquier ruta protegida que monte este starter.
5. El logout se hace con `POST /auth/logout`.

## Integracion desde otro proyecto

Puedes arrancarlo tal cual con los adapters en memoria o inyectar tus propios adapters:

```ts
import { createApp, InMemorySessionStore, InMemoryUserStore } from './src';

const { app } = createApp({
  config: loadConfigFromEnv(),
  userStore: new InMemoryUserStore(),
  sessionStore: new InMemorySessionStore()
});
```

Para produccion, sustituye los adapters en memoria por una implementacion persistente de `UserStore` y `SessionStore`.

## Desarrollo

```bash
npm install
npm run dev
```

Despues abre `http://localhost:3000/login-test.html`.

## Tests

```bash
npm test
```
