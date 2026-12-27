const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const DRIVE_API = "https://www.googleapis.com/drive/v3/files";
let identityScript;
let pickerScript;

export function preloadGoogleIdentity() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!identityScript) {
    identityScript = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.onload = resolve;
      script.onerror = () => {
        identityScript = undefined;
        reject(new Error("No se pudo cargar el inicio de sesión de Google."));
      };
      document.head.append(script);
    });
  }
  return identityScript;
}

function loadPickerLibrary() {
  if (window.google?.picker) return Promise.resolve();
  if (!pickerScript) {
    pickerScript = new Promise((resolve, reject) => {
      const loadPicker = () => {
        window.gapi.load("picker", {
          callback: resolve,
          onerror: () => reject(new Error("No se pudo cargar Google Picker.")),
          timeout: 10000,
          ontimeout: () => reject(new Error("Google Picker tardó demasiado en responder."))
        });
      };
      if (window.gapi) {
        loadPicker();
        return;
      }
      const script = document.createElement("script");
      script.src = "https://apis.google.com/js/api.js";
      script.async = true;
      script.onload = loadPicker;
      script.onerror = () => reject(new Error("No se pudo cargar Google Picker."));
      document.head.append(script);
    }).catch((error) => {
      pickerScript = undefined;
      throw error;
    });
  }
  return pickerScript;
}

export async function chooseDriveFolder(accessToken, apiKey, projectNumber) {
  if (!apiKey || !projectNumber) throw new Error("Falta configurar la API key y el número de proyecto de Google.");
  await loadPickerLibrary();

  return new Promise((resolve, reject) => {
    const folderView = new window.google.picker.DocsView(window.google.picker.ViewId.FOLDERS);
    folderView.setSelectFolderEnabled(true);
    folderView.setIncludeFolders(true);
    folderView.setMimeTypes("application/vnd.google-apps.folder");

    const picker = new window.google.picker.PickerBuilder()
      .addView(folderView)
      .setOAuthToken(accessToken)
      .setDeveloperKey(apiKey)
      .setAppId(projectNumber)
      .setCallback((result) => {
        if (result.action === window.google.picker.Action.CANCEL) resolve(null);
        if (result.action === window.google.picker.Action.PICKED) {
          const folder = result.docs?.[0];
          if (!folder?.id) reject(new Error("Google Picker no devolvió una carpeta válida."));
          else resolve({ id: folder.id, name: folder.name || "Carpeta de Drive" });
        }
      })
      .build();
    picker.setVisible(true);
  });
}

async function responseError(response) {
  const detail = await response.text();
  throw new Error(`Google Drive respondió ${response.status}${detail ? `: ${detail.slice(0, 240)}` : "."}`);
}

function driveFetch(url, accessToken, options = {}) {
  return fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${accessToken}`
    }
  });
}

export async function requestDriveAccessToken(clientId) {
  if (!clientId) throw new Error("Falta configurar el ID de cliente OAuth de Google.");
  await preloadGoogleIdentity();

  return new Promise((resolve, reject) => {
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (response) => {
        if (response.error) {
          reject(new Error(`Google no autorizó Drive: ${response.error}`));
        } else if (!response.access_token) {
          reject(new Error("Google no devolvió un permiso válido para Drive."));
        } else {
          resolve(response.access_token);
        }
      },
      error_callback: (error) => reject(new Error(error.message || "No se pudo abrir el acceso a Google."))
    });
    tokenClient.requestAccessToken();
  });
}

export async function listDrivePhotos(accessToken, folderId) {
  const query = new URLSearchParams({
    q: `'${folderId}' in parents and mimeType contains 'image/' and trashed = false`,
    fields: "files(id,name,mimeType,createdTime)",
    orderBy: "createdTime desc",
    pageSize: "50"
  });
  const response = await driveFetch(`${DRIVE_API}?${query}`, accessToken);
  if (!response.ok) await responseError(response);
  const result = await response.json();
  return Promise.all((result.files || []).map(async (file) => {
    const imageResponse = await driveFetch(`${DRIVE_API}/${encodeURIComponent(file.id)}?alt=media`, accessToken);
    if (!imageResponse.ok) await responseError(imageResponse);
    return {
      id: file.id,
      name: file.name,
      createdTime: file.createdTime,
      url: URL.createObjectURL(await imageResponse.blob())
    };
  }));
}

function compressImage(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return Promise.resolve(file);

  return new Promise((resolve, reject) => {
    const sourceUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(sourceUrl);
      canvas.toBlob((blob) => {
        if (blob) resolve(new File([blob], `recuerdo-${Date.now()}.jpg`, { type: "image/jpeg" }));
        else reject(new Error("No se pudo preparar la imagen para Drive."));
      }, "image/jpeg", 0.84);
    };
    image.onerror = () => {
      URL.revokeObjectURL(sourceUrl);
      reject(new Error("No se pudo leer la imagen seleccionada."));
    };
    image.src = sourceUrl;
  });
}

export async function uploadDrivePhoto(accessToken, folderId, file) {
  if (!/^[\w-]{10,}$/.test(folderId)) throw new Error("El ID de carpeta de Drive no parece válido.");
  if (!file.type.startsWith("image/")) throw new Error("El archivo seleccionado no es una imagen.");

  const image = await compressImage(file);
  const boundary = `drive-upload-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const metadata = {
    name: image.name || `recuerdo-${Date.now()}`,
    mimeType: image.type,
    parents: [folderId]
  };
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`,
    `--${boundary}\r\nContent-Type: ${image.type}\r\n\r\n`,
    image,
    `\r\n--${boundary}--`
  ]);
  const response = await driveFetch(`${DRIVE_API}?uploadType=multipart&fields=id`, accessToken, {
    method: "POST",
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
    body
  });
  if (!response.ok) await responseError(response);
  return response.json();
}
