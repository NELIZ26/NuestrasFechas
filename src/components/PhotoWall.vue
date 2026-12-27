<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { googleApiKey, googleClientId, googleProjectNumber } from "../config";
import { chooseDriveFolder, listDrivePhotos, preloadGoogleIdentity, requestDriveAccessToken, uploadDrivePhoto } from "../services/googleDrive";

const props = defineProps({
  memories: { type: Array, required: true }
});

const cameraInput = ref(null);
const libraryInput = ref(null);
const selectedFile = ref(null);
const previewUrl = ref("");
const folderId = ref(localStorage.getItem("nuestras-fechas-drive-folder") || "");
const folderName = ref(localStorage.getItem("nuestras-fechas-drive-folder-name") || "");
const accessToken = ref("");
const drivePhotos = ref([]);
const loading = ref(false);
const status = ref("");
const statusKind = ref("");
let refreshTimer;
const photos = computed(() => [
  ...props.memories.map((photo) => ({ ...photo, kind: "memory" })),
  ...drivePhotos.value.map((photo) => ({ ...photo, kind: "drive" })),
  ...(previewUrl.value ? [{ id: "preview", name: selectedFile.value?.name || "Foto nueva", url: previewUrl.value, kind: "preview" }] : [])
]);

function setStatus(message, kind = "") {
  status.value = message;
  statusKind.value = kind;
}

function selectPhoto(event) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    setStatus("Elige una imagen de tu galería o cámara.", "error");
    return;
  }
  if (file.size > 20 * 1024 * 1024) {
    setStatus("La imagen debe pesar menos de 20 MB.", "error");
    return;
  }
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
  selectedFile.value = file;
  previewUrl.value = URL.createObjectURL(file);
  setStatus("Vista previa lista. Para compartirla, guárdala en la carpeta de Drive.", "success");
}

async function connectDrive() {
  loading.value = true;
  setStatus("Abriendo la autorización de Google…");
  try {
    accessToken.value = await requestDriveAccessToken(googleClientId);
    if (folderId.value.trim()) {
      setStatus(`Drive conectado · ${folderName.value || "carpeta compartida lista"}.`, "success");
      await refreshDrivePhotos();
      startDriveRefresh();
    } else {
      setStatus("Ahora elige la carpeta compartida donde guardarán sus fotos.", "success");
    }
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    loading.value = false;
  }
}

async function selectDriveFolder() {
  if (!accessToken.value) {
    setStatus("Autoriza primero tu cuenta de Google.", "error");
    return;
  }
  loading.value = true;
  try {
    const folder = await chooseDriveFolder(accessToken.value, googleApiKey, googleProjectNumber);
    if (!folder) return;
    folderId.value = folder.id;
    folderName.value = folder.name;
    localStorage.setItem("nuestras-fechas-drive-folder", folder.id);
    localStorage.setItem("nuestras-fechas-drive-folder-name", folder.name);
    await refreshDrivePhotos();
    startDriveRefresh();
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    loading.value = false;
  }
}

async function refreshDrivePhotos() {
  if (!accessToken.value) {
    setStatus("Conecta tu cuenta de Google para ver las fotos de Drive.", "error");
    return;
  }
  if (!/^[\w-]{10,}$/.test(folderId.value.trim())) {
    setStatus("Pega el ID de una carpeta de Drive y guárdalo primero.", "error");
    return;
  }
  loading.value = true;
  try {
    const nextPhotos = await listDrivePhotos(accessToken.value, folderId.value.trim());
    drivePhotos.value.forEach((photo) => URL.revokeObjectURL(photo.url));
    drivePhotos.value = nextPhotos;
    setStatus(`${nextPhotos.length} foto${nextPhotos.length === 1 ? "" : "s"} en la carpeta compartida.`, "success");
  } catch (error) {
    if (error.message.includes("401")) {
      accessToken.value = "";
      clearInterval(refreshTimer);
      setStatus("La autorización de Drive venció. Vuelve a autorizar tu cuenta.", "error");
    } else {
      setStatus(error.message, "error");
    }
  } finally {
    loading.value = false;
  }
}

function startDriveRefresh() {
  clearInterval(refreshTimer);
  refreshTimer = window.setInterval(() => {
    if (accessToken.value && folderId.value && !loading.value) refreshDrivePhotos();
  }, 20000);
}

async function uploadPhoto() {
  if (!selectedFile.value) return;
  if (!accessToken.value) {
    setStatus("Conecta tu cuenta de Google antes de subir la foto.", "error");
    return;
  }
  if (!/^[\w-]{10,}$/.test(folderId.value.trim())) {
    setStatus("Guarda primero el ID de la carpeta de Drive.", "error");
    return;
  }
  loading.value = true;
  setStatus("Guardando la foto en Drive…");
  try {
    await uploadDrivePhoto(accessToken.value, folderId.value.trim(), selectedFile.value);
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
    previewUrl.value = "";
    selectedFile.value = null;
    await refreshDrivePhotos();
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  if (googleClientId) preloadGoogleIdentity().catch((error) => setStatus(error.message, "error"));
});

onBeforeUnmount(() => {
  clearInterval(refreshTimer);
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
  drivePhotos.value.forEach((photo) => URL.revokeObjectURL(photo.url));
});
</script>

<template>
  <section class="photo-wall" aria-labelledby="photo-wall-title">
    <div class="section-heading">
      <div>
        <p class="eyebrow">UN ÁLBUM PARA NOSOTROS</p>
        <h2 id="photo-wall-title">Pequeños momentos, grandes historias.</h2>
      </div>
      <span class="section-icon" aria-hidden="true">📷</span>
    </div>
    <p class="section-copy">Las fotos que forman parte del sitio son públicas; las que suban desde aquí quedan en la carpeta privada de Drive que elijan.</p>

    <div class="memory-grid">
      <figure v-for="photo in photos" :key="photo.id" class="memory-photo" :class="`memory-photo--${photo.kind}`">
        <img :src="photo.url" :alt="photo.alt || photo.name" loading="lazy">
        <figcaption>{{ photo.alt || photo.name }}</figcaption>
      </figure>
    </div>

    <div class="drive-panel">
      <div class="drive-title-row">
        <div>
          <h3>Sumen una foto a Drive</h3>
          <p>Autoricen la cuenta y elijan una carpeta compartida; la app la revisa automáticamente.</p>
        </div>
        <button class="text-button" type="button" :disabled="loading || !accessToken" @click="refreshDrivePhotos">
          Actualizar
        </button>
      </div>

      <div class="folder-row">
        <span v-if="folderId" class="folder-status">📁 {{ folderName || "Carpeta compartida elegida" }}</span>
        <span v-else class="folder-status">Aún no han elegido una carpeta</span>
        <button class="button button--light" type="button" :disabled="loading || !accessToken || !googleApiKey || !googleProjectNumber" @click="selectDriveFolder">
          Elegir carpeta
        </button>
      </div>

      <div class="photo-actions">
        <button class="button button--light" type="button" :disabled="loading" @click="cameraInput?.click()">Tomar una foto</button>
        <button class="button button--light" type="button" :disabled="loading" @click="libraryInput?.click()">Elegir de Fotos</button>
        <button class="button" type="button" :disabled="loading || !googleClientId" @click="connectDrive">
          {{ loading ? "Un momento…" : accessToken ? "Renovar acceso a Drive" : "Autorizar Google Drive" }}
        </button>
        <button v-if="selectedFile" class="button button--save" type="button" :disabled="loading || !accessToken" @click="uploadPhoto">
          Guardar foto en Drive
        </button>
      </div>
      <input ref="cameraInput" class="visually-hidden" type="file" accept="image/*" capture="environment" @change="selectPhoto">
      <input ref="libraryInput" class="visually-hidden" type="file" accept="image/*" @change="selectPhoto">
      <p v-if="!googleClientId || !googleApiKey || !googleProjectNumber" class="configuration-note">
        Faltan datos de configuración de Google Drive. Completa los pasos de <code>README.md</code>; mientras tanto, las fotos nuevas solo se previsualizan en este teléfono.
      </p>
      <p class="status-message" :class="statusKind" aria-live="polite">{{ status }}</p>
    </div>
  </section>
</template>
