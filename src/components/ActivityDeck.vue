<script setup>
import { computed, ref, watch } from "vue";
import { activities } from "../data/activities";

const props = defineProps({
  activity: { type: Object, required: true },
  shared: { type: Object, required: true },
  isHost: { type: Boolean, required: true },
  name: { type: String, required: true },
  partnerName: { type: String, default: "" }
});
const emit = defineEmits(["action"]);
const movieUrl = ref("");
const spotifyUrl = ref("");
const noteDraft = ref("");
const localError = ref("");
const ownSlot = computed(() => props.isHost ? 0 : 1);
const noteValues = computed(() => props.shared.notes[props.activity.id] || ["", ""]);
const pollValues = computed(() => props.shared.picks[props.activity.id] || [null, null]);
const isDone = computed(() => props.shared.doneIds.includes(props.activity.id));
const roleMark = computed(() => props.isHost ? "X" : "O");
const ownName = computed(() => props.name || "Yo");
const otherName = computed(() => props.partnerName || "Tu persona");

watch(() => props.activity.id, () => {
  movieUrl.value = "";
  spotifyUrl.value = "";
  noteDraft.value = "";
  localError.value = "";
});

function send(action) {
  localError.value = "";
  emit("action", action);
}

function parseYouTubeId(value) {
  const text = value.trim();
  if (/^[\w-]{11}$/.test(text)) return text;
  try {
    const url = new URL(text);
    if (url.hostname === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0] || "";
      return /^[\w-]{11}$/.test(id) ? id : "";
    }
    if (!["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(url.hostname)) return "";
    const id = url.searchParams.get("v") || url.pathname.split("/").filter(Boolean).pop() || "";
    return /^[\w-]{11}$/.test(id) ? id : "";
  } catch {
    return "";
  }
}

function parseSpotifyPath(value) {
  try {
    const url = new URL(value.trim());
    if (url.hostname !== "open.spotify.com") return "";
    const [kind, id] = url.pathname.split("/").filter(Boolean);
    if (!["track", "album", "playlist", "episode"].includes(kind) || !/^[\w]{22}$/.test(id || "")) return "";
    return `${kind}/${id}`;
  } catch {
    return "";
  }
}

function shareMovie() {
  const id = parseYouTubeId(movieUrl.value);
  if (!id) {
    localError.value = "Pega un enlace válido de YouTube o el ID de 11 caracteres del video.";
    return;
  }
  send({ type: "movie", value: id });
}

function shareSpotify() {
  const path = parseSpotifyPath(spotifyUrl.value);
  if (!path) {
    localError.value = "Pega un enlace válido de una canción, álbum o playlist de Spotify.";
    return;
  }
  send({ type: "spotify", value: path });
}
</script>

<template>
  <article class="activity-detail" aria-live="polite">
    <div class="detail-heading">
      <div>
        <p class="eyebrow">{{ activity.emoji }} · PLAN DE HOY · {{ String(activities.indexOf(activity) + 1).padStart(2, "0") }}</p>
        <h2>{{ activity.title }}</h2>
      </div>
      <span v-if="isDone" class="done-stamp">✓ HECHO</span>
    </div>
    <p class="detail-copy">{{ activity.description }}</p>

    <template v-if="activity.type === 'movie'">
      <label for="movie-link">Enlace de YouTube</label>
      <div class="inline-form">
        <input id="movie-link" v-model="movieUrl" type="url" placeholder="https://youtu.be/…" autocomplete="off">
        <button class="button" type="button" @click="shareMovie">Mostrar aquí</button>
      </div>
      <p class="field-hint">También pueden buscar una película en el servicio que tengan y verla juntos allí; algunos videos no permiten reproducción incrustada.</p>
      <iframe
        v-if="shared.movieId"
        class="embed-frame"
        :src="`https://www.youtube-nocookie.com/embed/${shared.movieId}`"
        title="Video elegido para nuestra noche de película"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        referrerpolicy="strict-origin-when-cross-origin"
        allowfullscreen
      ></iframe>
    </template>

    <template v-else-if="activity.type === 'external'">
      <a class="activity-link" :href="activity.url" target="_blank" rel="noopener noreferrer">{{ activity.link }}</a>
      <p class="field-hint">Una vez dentro, creen una sala privada y compartan su código para jugar juntos.</p>
    </template>

    <template v-else-if="activity.type === 'tic-tac-toe'">
      <div class="board" role="group" aria-label="Tablero de tres en raya">
        <button
          v-for="(mark, index) in shared.board"
          :key="index"
          class="board-cell"
          type="button"
          :aria-label="mark ? `Casilla ${index + 1}: ${mark}` : `Casilla ${index + 1}`"
          :disabled="Boolean(mark || shared.winner || shared.draw || shared.turn !== roleMark)"
          @click="send({ type: 'move', index })"
        >{{ mark }}</button>
      </div>
      <p class="board-status">
        {{ shared.winner ? (shared.winner === roleMark ? "¡Ganaste!" : "¡Ganó tu persona!") : shared.draw ? "¡Empate! Se merecen la revancha." : `Tu ficha: ${roleMark} · ${shared.turn === roleMark ? "Tu turno" : "Turno de tu persona"}` }}
      </p>
      <button v-if="isHost" class="button button--light reset-button" type="button" @click="send({ type: 'reset' })">Empezar otra partida</button>
    </template>

    <template v-else-if="activity.type === 'spotify'">
      <label for="spotify-link">Enlace de Spotify</label>
      <div class="inline-form">
        <input id="spotify-link" v-model="spotifyUrl" type="url" placeholder="https://open.spotify.com/track/…" autocomplete="off">
        <button class="button" type="button" @click="shareSpotify">Compartir canción</button>
      </div>
      <iframe
        v-if="shared.spotifyPath"
        class="embed-frame"
        :src="`https://open.spotify.com/embed/${shared.spotifyPath}?utm_source=generator`"
        title="Música para nuestra cita"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        loading="lazy"
      ></iframe>
    </template>

    <template v-else-if="activity.type === 'poll'">
      <div class="choices">
        <button
          v-for="(option, index) in activity.options"
          :key="option"
          class="choice"
          :class="{ selected: pollValues[ownSlot] === index }"
          type="button"
          @click="send({ type: 'pick', id: activity.id, value: index })"
        >{{ pollValues[ownSlot] === index ? "✓ " : "" }}{{ option }}</button>
      </div>
      <div class="note-pair">
        <div class="note-card">
          <strong>{{ isHost ? ownName : otherName }}</strong>
          {{ pollValues[0] === null ? "Todavía no elige…" : activity.options[pollValues[0]] }}
        </div>
        <div class="note-card">
          <strong>{{ isHost ? otherName : ownName }}</strong>
          {{ pollValues[1] === null ? "Todavía no elige…" : activity.options[pollValues[1]] }}
        </div>
      </div>
    </template>

    <template v-else-if="activity.type === 'notes'">
      <label :for="`note-${activity.id}`">Tu mensaje</label>
      <textarea
        :id="`note-${activity.id}`"
        v-model="noteDraft"
        maxlength="500"
        :placeholder="activity.id === 'memory' ? 'Un recuerdo nuestro que siempre me hace sonreír…' : 'Escribe algo bonito para tu persona…'"
      ></textarea>
      <button class="button note-save" type="button" @click="send({ type: 'note', id: activity.id, value: noteDraft.trim() })">Guardar mi mensaje</button>
      <div class="note-pair">
        <div class="note-card">
          <strong>{{ isHost ? ownName : otherName }}</strong>
          {{ noteValues[0] || "Esperando su mensaje…" }}
        </div>
        <div class="note-card">
          <strong>{{ isHost ? otherName : ownName }}</strong>
          {{ noteValues[1] || "Esperando su mensaje…" }}
        </div>
      </div>
    </template>

    <ul v-else-if="activity.type === 'prompt'" class="prompt-list">
      <li v-for="prompt in activity.prompts" :key="prompt">{{ prompt }}</li>
    </ul>

    <p v-if="localError" class="status-message error" role="alert">{{ localError }}</p>
    <button
      class="button button--light mark-button"
      type="button"
      @click="send({ type: 'done', id: activity.id })"
    >{{ isDone ? "Quitar marca de hecho" : "Lo hicimos ✓" }}</button>
  </article>
</template>
