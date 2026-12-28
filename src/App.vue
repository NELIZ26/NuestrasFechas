<script setup>
import { onBeforeUnmount, reactive, ref, shallowRef } from "vue";
import { Peer } from "peerjs";
import ActivityDeck from "./components/ActivityDeck.vue";
import PhotoWall from "./components/PhotoWall.vue";
import { activities, activityIds } from "./data/activities";
import { songVideoId } from "./config";
import photoOne from "./assets/memories/foto1.webp";
import photoTwo from "./assets/memories/foto2.webp";
import photoThree from "./assets/memories/foto3.webp";

const roomView = ref("welcome");
const entered = ref(false);
const musicActive = ref(false);
const name = ref("");
const partnerName = ref("");
const roomCode = ref("");
const joinCode = ref("");
const showJoinForm = ref(false);
const isHost = ref(false);
const connected = ref(false);
const loading = ref(false);
const status = ref("");
const statusKind = ref("");
const peer = shallowRef(null);
const connection = shallowRef(null);
let connectionTimeout = null;
const activeActivityId = ref("movie");
const memories = [
  { id: "photo-one", url: photoOne, alt: "Un momento especial juntos" },
  { id: "photo-two", url: photoTwo, alt: "Un paseo para recordar" },
  { id: "photo-three", url: photoThree, alt: "Un pequeño recuerdo de ustedes" }
];
const shared = reactive({
  doneIds: [],
  movieId: "",
  spotifyPath: "",
  notes: {},
  picks: { snack: [null, null], "future-date": [null, null] },
  board: Array(9).fill(null),
  turn: "X",
  winner: null,
  draw: false
});

const activeActivity = () => activities.find((activity) => activity.id === activeActivityId.value) || activities[0];

function setStatus(message, kind = "") {
  status.value = message;
  statusKind.value = kind;
}

function enterCelebration() {
  entered.value = true;
  musicActive.value = true;
}

function safeName(value) {
  return value.trim().slice(0, 24) || "Yo";
}

function send(message) {
  if (connection.value?.open) connection.value.send(message);
}

function snapshot() {
  return JSON.parse(JSON.stringify({
    activeActivityId: activeActivityId.value,
    ...shared
  }));
}

function sendSnapshot() {
  send({ type: "SYNC", state: snapshot(), hostName: name.value });
}

function applySnapshot(data) {
  if (!data || typeof data !== "object") return;
  if (activityIds.includes(data.activeActivityId)) activeActivityId.value = data.activeActivityId;
  if (Array.isArray(data.doneIds)) shared.doneIds = data.doneIds.filter((id) => activityIds.includes(id));
  if (typeof data.movieId === "string" && /^[\w-]{11}$/.test(data.movieId)) shared.movieId = data.movieId;
  if (typeof data.spotifyPath === "string" && /^(track|album|playlist|episode)\/[\w]{22}$/.test(data.spotifyPath)) shared.spotifyPath = data.spotifyPath;
  if (data.notes && typeof data.notes === "object") {
    for (const id of ["memory", "compliments", "time-capsule"]) {
      const values = data.notes[id];
      if (Array.isArray(values)) shared.notes[id] = values.slice(0, 2).map((value) => typeof value === "string" ? value.slice(0, 500) : "");
    }
  }
  if (data.picks && typeof data.picks === "object") {
    for (const id of ["snack", "future-date"]) {
      const values = data.picks[id];
      if (Array.isArray(values)) shared.picks[id] = values.slice(0, 2).map((value) => Number.isInteger(value) && value >= 0 && value < 3 ? value : null);
    }
  }
  if (Array.isArray(data.board) && data.board.length === 9 && data.board.every((cell) => cell === null || cell === "X" || cell === "O")) shared.board = data.board;
  if (data.turn === "X" || data.turn === "O") shared.turn = data.turn;
  shared.winner = data.winner === "X" || data.winner === "O" ? data.winner : null;
  shared.draw = data.draw === true;
}

function findWinner(board) {
  const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  }
  return null;
}

function applyAction(action, player) {
  if (!action || typeof action !== "object") return false;
  if (action.type === "select" && activityIds.includes(action.id)) {
    activeActivityId.value = action.id;
  } else if (action.type === "done" && activityIds.includes(action.id)) {
    shared.doneIds = shared.doneIds.includes(action.id)
      ? shared.doneIds.filter((id) => id !== action.id)
      : [...shared.doneIds, action.id];
  } else if (action.type === "movie" && typeof action.value === "string" && /^[\w-]{11}$/.test(action.value)) {
    shared.movieId = action.value;
  } else if (action.type === "spotify" && typeof action.value === "string" && /^(track|album|playlist|episode)\/[\w]{22}$/.test(action.value)) {
    shared.spotifyPath = action.value;
  } else if (action.type === "note" && ["memory", "compliments", "time-capsule"].includes(action.id) && typeof action.value === "string") {
    const values = shared.notes[action.id] || ["", ""];
    values[player] = action.value.slice(0, 500);
    shared.notes[action.id] = values;
  } else if (action.type === "pick" && ["snack", "future-date"].includes(action.id) && Number.isInteger(action.value) && action.value >= 0 && action.value < 3) {
    shared.picks[action.id][player] = action.value;
  } else if (action.type === "move" && Number.isInteger(action.index) && action.index >= 0 && action.index < 9 && !shared.winner && !shared.draw && shared.turn === (player === 0 ? "X" : "O") && shared.board[action.index] === null) {
    shared.board[action.index] = shared.turn;
    shared.winner = findWinner(shared.board);
    shared.draw = !shared.winner && shared.board.every(Boolean);
    shared.turn = shared.turn === "X" ? "O" : "X";
  } else if (action.type === "reset" && player === 0) {
    shared.board = Array(9).fill(null);
    shared.turn = "X";
    shared.winner = null;
    shared.draw = false;
  } else {
    return false;
  }
  return true;
}

function dispatch(action) {
  if (isHost.value) {
    if (applyAction(action, 0)) sendSnapshot();
  } else {
    send({ type: "ACTION", action });
  }
}

function startDate() {
  connected.value = true;
  roomView.value = "date";
  setStatus("");
}

function attachConnection(dataConnection) {
  connection.value = dataConnection;
  dataConnection.on("open", () => {
    if (connectionTimeout) {
      window.clearTimeout(connectionTimeout);
      connectionTimeout = null;
    }
    connected.value = true;
    dataConnection.send({ type: "HELLO", name: safeName(name.value) });
    startDate();
  });
  dataConnection.on("data", (message) => {
    if (!message || typeof message !== "object") return;
    if (message.type === "HELLO" && typeof message.name === "string" && isHost.value) {
      partnerName.value = safeName(message.name);
      sendSnapshot();
      return;
    }
    if (!isHost.value && message.type === "SYNC") {
      applySnapshot(message.state);
      partnerName.value = typeof message.hostName === "string" ? safeName(message.hostName) : "Tu persona";
      return;
    }
    if (isHost.value && message.type === "ACTION" && applyAction(message.action, 1)) sendSnapshot();
  });
  dataConnection.on("close", () => {
    if (connectionTimeout) {
      window.clearTimeout(connectionTimeout);
      connectionTimeout = null;
    }
    connected.value = false;
    setStatus("Se perdió la conexión con la sala. Si fue un accidente, vuelve a unirte con el mismo código.", "error");
  });
  dataConnection.on("error", () => {
    setStatus("La conexión tuvo un problema. Comprueben el internet de ambos.", "error");
  });
}

function peerOptions() {
  return {
    pingInterval: 5000,
    config: {
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
        { urls: "stun:stun2.l.google.com:19302" }
      ],
      iceCandidatePoolSize: 4
    }
  };
}

function createRoom() {
  if (loading.value) return;
  isHost.value = true;
  name.value = safeName(name.value);
  roomCode.value = String(Math.floor(100000 + Math.random() * 900000));
  loading.value = true;
  setStatus("Preparando su sala…");
  const newPeer = new Peer(`nuestras-fechas-${roomCode.value}`, peerOptions());
  peer.value = newPeer;
  newPeer.on("open", () => {
    loading.value = false;
    roomView.value = "waiting";
    setStatus("");
  });
  newPeer.on("connection", (dataConnection) => {
    if (connection.value) {
      dataConnection.close();
      return;
    }
    attachConnection(dataConnection);
  });
  newPeer.on("disconnected", () => {
    if (!newPeer.destroyed) {
      setStatus("Reconectando con el servicio de la sala…", "error");
      newPeer.reconnect();
    }
  });
  newPeer.on("error", (error) => {
    loading.value = false;
    setStatus(error.type === "unavailable-id"
      ? "Ese código ya está ocupado. Intenta crear otra sala."
      : "No se pudo crear la sala. Comprueba tu conexión e inténtalo otra vez.", "error");
    newPeer.destroy();
    peer.value = null;
    roomView.value = "welcome";
  });
}

function joinRoom() {
  if (loading.value) return;
  const code = joinCode.value.replace(/\D/g, "").slice(0, 6);
  if (code.length !== 6) {
    setStatus("Escribe el código de seis números que te compartieron.", "error");
    return;
  }
  isHost.value = false;
  name.value = safeName(name.value);
  loading.value = true;
  setStatus("Buscando su sala…");
  const newPeer = new Peer(undefined, peerOptions());
  peer.value = newPeer;
  newPeer.on("open", () => {
    const dataConnection = newPeer.connect(`nuestras-fechas-${code}`, { reliable: true });
    attachConnection(dataConnection);
    dataConnection.on("open", () => { loading.value = false; });
    connectionTimeout = window.setTimeout(() => {
      if (!dataConnection.open) {
        loading.value = false;
        setStatus("La sala no respondió. Confirma que el código sea correcto y que ambos tengan internet.", "error");
        dataConnection.close();
        newPeer.destroy();
        peer.value = null;
      }
    }, 20000);
  });
  newPeer.on("disconnected", () => {
    if (!newPeer.destroyed) newPeer.reconnect();
  });
  newPeer.on("error", (error) => {
    if (connectionTimeout) {
      window.clearTimeout(connectionTimeout);
      connectionTimeout = null;
    }
    loading.value = false;
    setStatus(error.type === "peer-unavailable"
      ? "Ese código todavía no corresponde a una sala disponible. Revisa el número y confirma que el creador siga esperando."
      : "No encontré esa sala. Revisa el código y confirma que la otra persona siga conectada.", "error");
    newPeer.destroy();
    peer.value = null;
  });
}

async function shareRoom() {
  const shareData = {
    title: "Nuestra cita del 26",
    text: `Abre nuestra cita y únete a mi sala con el código ${roomCode.value}.`,
    url: window.location.href
  };
  try {
    if (navigator.share) await navigator.share(shareData);
    else {
      await navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`);
      setStatus("Enlace y código copiados. ¡Envíale el mensaje!", "success");
    }
  } catch (error) {
    if (error.name !== "AbortError") setStatus("No se pudo compartir. Copia el código y envíalo junto con el enlace.", "error");
  }
}

async function copyCode() {
  try {
    await navigator.clipboard.writeText(roomCode.value);
    setStatus("¡Código copiado!", "success");
  } catch {
    setStatus(`Código de la sala: ${roomCode.value}`, "success");
  }
}

onBeforeUnmount(() => {
  if (connectionTimeout) window.clearTimeout(connectionTimeout);
  connection.value?.close();
  peer.value?.destroy();
});
</script>

<template>
  <div class="page-shell">
    <header class="site-header">
      <a class="brand" href="#" aria-label="Nuestro 26">
        <span class="brand-mark">♡</span>
        <span>nuestro <strong>26</strong></span>
      </a>
      <p class="header-date">2 años <span>·</span> 10 meses</p>
      <button
        v-if="entered"
        class="music-toggle"
        type="button"
        :aria-pressed="musicActive"
        @click="musicActive = !musicActive"
      >{{ musicActive ? "♫ Sonando" : "♫ Nuestra canción" }}</button>
    </header>

    <main class="main-content">
      <section v-if="!entered" class="welcome-cover">
        <div class="photo-collage" aria-label="Algunos recuerdos de ustedes">
          <figure class="polaroid polaroid--one"><img :src="photoOne" alt="Un recuerdo de ella"><figcaption>tú ✿</figcaption></figure>
          <figure class="polaroid polaroid--two"><img :src="photoTwo" alt="Un paseo especial"><figcaption>momentos nuestros</figcaption></figure>
          <figure class="polaroid polaroid--three"><img :src="photoThree" alt="Un detalle que guardamos"><figcaption>siempre nosotros</figcaption></figure>
          <span class="floating-heart floating-heart--one">♡</span>
          <span class="floating-heart floating-heart--two">✦</span>
        </div>
        <p class="eyebrow">UNA FECHA QUE NOS PERTENECE</p>
        <h1>Nuestro 26,<br><em>a nuestra manera.</em></h1>
        <p class="cover-copy">2 años y 10 meses de historias. Hoy toca sumar una más: de esas que empiezan con una sonrisa y terminan en “¿te acuerdas de cuando…?”.</p>
        <button class="button enter-button" type="button" @click="enterCelebration">Entrar a nuestra cita <span aria-hidden="true">→</span></button>
        <p class="autoplay-note">La canción empieza al entrar. Si el iPhone no la reproduce, toca ▶ en el video.</p>
      </section>

      <template v-else>
        <section v-if="musicActive" class="music-card" aria-label="Canción para nuestra cita">
          <div class="music-art">♫</div>
          <div class="music-copy">
            <strong>Sigamos El Viaje</strong>
            <span>Dúo Zimrah · video oficial</span>
          </div>
          <iframe
            :src="`https://www.youtube-nocookie.com/embed/${songVideoId}?autoplay=1&playsinline=1&controls=1&rel=0`"
            title="Dúo Zimrah — Sigamos El Viaje (video oficial)"
            allow="autoplay; encrypted-media; picture-in-picture"
            referrerpolicy="strict-origin-when-cross-origin"
          ></iframe>
        </section>

        <section v-if="roomView === 'welcome'" class="welcome-card">
          <p class="eyebrow">UNA CITA, DOS TELÉFONOS</p>
          <h1>¿Empezamos<br><em>juntos?</em></h1>
          <p class="intro">Elijan un plan, hagan una pequeña competencia o guarden un recuerdo. La sala conecta sus dos teléfonos en tiempo real.</p>
          <label for="your-name">¿Cómo te llamas?</label>
          <input id="your-name" v-model="name" maxlength="24" autocomplete="given-name" placeholder="Tu nombre">
          <div class="actions">
            <button class="button" type="button" :disabled="loading" @click="createRoom">
              {{ loading ? "Preparando la sala…" : "Crear nuestra sala" }}
            </button>
            <button class="button button--light" type="button" @click="showJoinForm = !showJoinForm">
              {{ showJoinForm ? "Volver" : "Tengo un código para unirme" }}
            </button>
          </div>
          <form v-if="showJoinForm" class="join-form" @submit.prevent="joinRoom">
            <label for="room-code-input">Código de la sala</label>
            <div class="inline-form">
              <input id="room-code-input" v-model="joinCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456">
              <button class="button" type="submit" :disabled="loading">{{ loading ? "Buscando…" : "Unirme" }}</button>
            </div>
          </form>
          <p v-if="status" class="status-message" :class="statusKind" aria-live="polite">{{ status }}</p>
          <p class="connection-note"><span class="online-dot"></span> Privado entre ustedes · no hace falta crear una cuenta</p>
        </section>

        <section v-else-if="roomView === 'waiting'" class="welcome-card waiting-card">
          <div class="waiting-heart">💞</div>
          <p class="eyebrow">SALA DE DOS</p>
          <h1>Ya casi<br><em>estamos juntos.</em></h1>
          <p class="intro">Mándale el enlace y este código. Cuando se una desde su iPhone, empieza la cita.</p>
          <div class="room-card">
            <span class="room-caption">EL CÓDIGO DE SU SALA</span>
            <strong class="room-code">{{ roomCode }}</strong>
            <div class="room-actions">
              <button class="text-button" type="button" @click="copyCode">Copiar código</button>
              <button class="text-button" type="button" @click="shareRoom">Compartir…</button>
            </div>
          </div>
          <p class="status-message" :class="statusKind" aria-live="polite">{{ status || "Esperando a tu persona favorita…" }}</p>
        </section>

        <section v-else class="date-plan">
          <div class="date-heading">
            <div>
              <p class="eyebrow">{{ connected ? "SALA CONECTADA" : "CONEXIÓN INTERRUMPIDA" }}</p>
              <h1>Hoy celebramos<br><em>lo nuestro.</em></h1>
            </div>
            <span class="online-pill"><i :class="{ offline: !connected }"></i>{{ partnerName ? `${name} + ${partnerName}` : connected ? "Los dos conectados" : "Sin conexión" }}</span>
          </div>
          <p class="date-intro">No hay que hacerlos todos ni seguir un orden: elijan lo que les haga ilusión. Las respuestas y juegos se actualizan en los dos teléfonos.</p>
          <div class="progress-track"><span :style="{ width: `${shared.doneIds.length / activityIds.length * 100}%` }"></span></div>
          <p class="progress-caption">{{ shared.doneIds.length }} de 15 momentos compartidos</p>

          <div class="activity-grid">
            <button
              v-for="(activity, index) in activities"
              :key="activity.id"
              class="activity-card"
              :class="{ active: activeActivityId === activity.id, done: shared.doneIds.includes(activity.id) }"
              type="button"
              :aria-pressed="activeActivityId === activity.id"
              @click="dispatch({ type: 'select', id: activity.id })"
            >
              <span class="activity-top">
                <span class="activity-emoji">{{ activity.emoji }}</span>
                <span class="activity-number">{{ shared.doneIds.includes(activity.id) ? "✓ LISTO" : `PLAN ${String(index + 1).padStart(2, "0")}` }}</span>
              </span>
              <span class="activity-title">{{ activity.title }}</span>
              <span class="activity-tag">{{ activity.tag }}</span>
            </button>
          </div>

          <ActivityDeck
            :key="activeActivityId"
            :activity="activeActivity()"
            :shared="shared"
            :is-host="isHost"
            :name="name"
            :partner-name="partnerName"
            @action="dispatch"
          />

          <div v-if="shared.doneIds.length === activityIds.length" class="date-complete">
            <h2>Qué bonito día hicimos. ✨</h2>
            <p>Gracias por cada risa, juego y recuerdo. Feliz 26, mi amor.</p>
          </div>
          <PhotoWall :memories="memories" />
          <p v-if="status" class="status-message" :class="statusKind" aria-live="polite">{{ status }}</p>
        </section>
      </template>
    </main>

    <footer class="page-footer">Hecho con cariño, para ustedes dos <span>♡</span></footer>
  </div>
</template>
