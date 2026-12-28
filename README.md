# Nuestro 26

Una mini app romántica hecha con Vue 3 y Vite: quince ideas para la cita, sala en tiempo real, tres en raya, reproductores oficiales y un álbum conectado a Google Drive.

## Desarrollo local

Necesitas Node.js 20.19+ o 22.12+.

```sh
npm ci
npm run dev
```

La app funciona sin configurar Google Drive; las fotos incluidas aparecen en el álbum y una imagen nueva se puede previsualizar localmente.

## Google Drive

La carga de fotos usa OAuth de Google y el permiso limitado `drive.file`. No se guardan contraseñas ni tokens en el repositorio.

1. En Google Cloud crea un proyecto, activa **Google Drive API** y **Google Picker API**, y configura la pantalla de consentimiento OAuth.
2. Crea un cliente OAuth de tipo **Aplicación web**. Añade como orígenes autorizados `http://localhost:5173` y `https://NELIZ26.github.io`. Mientras la aplicación esté en modo de prueba, añade las cuentas de Google de ambos como usuarios de prueba.
3. Crea una API key, restríngela a Google Picker API y a esos orígenes web. Guarda el ID de cliente OAuth, la API key y el número del proyecto en `.env`:

   ```env
   VITE_GOOGLE_CLIENT_ID=tu-cliente-oauth.apps.googleusercontent.com
   VITE_GOOGLE_API_KEY=tu-api-key-restringida
   VITE_GOOGLE_PROJECT_NUMBER=numero-del-proyecto
   ```

4. Crea una carpeta en Drive y compártela con la otra cuenta. Cada persona autoriza su Google y elige esa carpeta con el selector de Drive.
5. Para Pages, guarda `VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_API_KEY` y `VITE_GOOGLE_PROJECT_NUMBER` como **variables de Actions** del repositorio (`Settings → Secrets and variables → Actions → Variables`). El ID OAuth, el número de proyecto y la API key restringida son identificadores públicos, no contraseñas.

Las fotos subidas permanecen privadas en Drive y solo las pueden abrir cuentas con acceso a esa carpeta. Las tres fotos optimizadas de `src/assets/memories/` sí forman parte del sitio público; retíralas antes de publicar si cambia el consentimiento. Los originales en `img/` se quedan localmente y están excluidos de Git.

### Cámara en iPhone

El botón `Tomar una foto` usa `<input capture="environment">`. Al tocarlo, iOS abre la cámara trasera y pide permiso solo si el navegador todavía no lo tiene. Esta petición no ocurre desde JavaScript ni desde GitHub: la controla iOS al abrir la cámara. El sitio debe estar cargado por HTTPS, como ocurre en GitHub Pages.

Una foto puede verse primero en la app, pero no entra en Drive hasta tocar `Guardar foto en Drive`. Antes de subirla, el usuario debe autorizar Google y elegir la carpeta compartida.

### Flujo diario

1. Autorizar Google Drive con la cuenta propietaria de la carpeta.
2. Elegir la carpeta compartida.
3. Tocar `Tomar una foto` o `Elegir de Fotos`.
4. Revisar la vista previa.
5. Tocar `Guardar foto en Drive`.

## GitHub Pages

El workflow `.github/workflows/deploy.yml` compila Vue y publica `dist` en cada push a `main`. En el repositorio, selecciona `Settings → Pages → Build and deployment → GitHub Actions`.

El MP3 local no se publica ni se copia al build. La canción se reproduce desde el video oficial de YouTube después de tocar «Entrar»; iPhone bloquea la reproducción automática con sonido hasta que el usuario interactúa.

## Notas

- Las dos personas necesitan internet y el enlace HTTPS publicado para crear o unirse a una sala.
- GitHub Pages es público. Un repositorio privado no vuelve privado al sitio publicado.
- `QUICK_START.md` era una guía genérica de otro proyecto Vue/Firebase; esta app no usa Firebase.
