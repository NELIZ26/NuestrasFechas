export const activities = [
  {
    id: "movie",
    emoji: "🎬",
    title: "Noche de película",
    tag: "Pantalla grande",
    type: "movie",
    description: "Elijan algo que a los dos les dé ganas de ver. Pega un enlace de YouTube para abrirlo aquí; también pueden poner su película en el servicio que ya usan."
  },
  {
    id: "gartic",
    emoji: "🎨",
    title: "Dibujos y adivinanzas",
    tag: "Juego gratis en línea",
    type: "external",
    description: "Entren a una sala de Gartic Phone, compartan el código de la sala y prepárense para interpretar los dibujos del otro.",
    url: "https://garticphone.com/",
    link: "Abrir Gartic Phone ↗"
  },
  {
    id: "tic-tac-toe",
    emoji: "⭕",
    title: "Tres en raya",
    tag: "Duelo en vivo",
    type: "tic-tac-toe",
    description: "Una partida rápida, aquí mismo y en tiempo real. Quien creó la sala juega con X; quien se unió, con O."
  },
  {
    id: "memory",
    emoji: "📸",
    title: "Un recuerdo favorito",
    tag: "Cuéntenselo",
    type: "notes",
    description: "Cada uno escriba un recuerdo de estos 2 años y 10 meses que todavía le saque una sonrisa. Guárdenlo y léanlo en voz alta."
  },
  {
    id: "playlist",
    emoji: "🎵",
    title: "Nuestra canción de hoy",
    tag: "Pongan música",
    type: "spotify",
    description: "Busquen una canción en Spotify que les recuerde a ustedes. Pega el enlace y aparecerá para escucharla desde aquí."
  },
  {
    id: "snack",
    emoji: "🍓",
    title: "El snack de la cita",
    tag: "Elijan juntos",
    type: "poll",
    description: "Voten por algo rico para acompañar la noche.",
    options: ["Palomitas y algo dulce", "Fruta con chocolate", "Lo que haya en la cocina, pero juntos"]
  },
  {
    id: "photo",
    emoji: "🤳",
    title: "Foto con una consigna",
    tag: "Reto de cámara",
    type: "prompt",
    description: "Tomen una foto juntos que represente cómo se siente su relación ahora.",
    prompts: ["No busquen la foto perfecta: hagan una que les dé risa.", "Pónganle un título como si fuera la portada de una película.", "Guárdenla en un álbum solo de ustedes."]
  },
  {
    id: "draw",
    emoji: "✏️",
    title: "Retrato en 60 segundos",
    tag: "Sin borrar",
    type: "prompt",
    description: "Retraten al otro en un minuto. La regla más importante: nada de borrar y nada de ofenderse por las proporciones.",
    prompts: ["Enseñen sus dibujos al mismo tiempo.", "Pónganles un nombre de obra de museo.", "Quien se ría primero da el próximo abrazo."]
  },
  {
    id: "quick-questions",
    emoji: "💬",
    title: "Ronda relámpago",
    tag: "Cinco preguntas",
    type: "prompt",
    description: "Contesten rápido, sin pensar demasiado. Pueden turnarse o responder a la vez.",
    prompts: ["¿Cuál fue tu primera impresión de mí?", "¿Qué plan sencillo siempre disfrutas conmigo?", "¿Qué canción pondrías para describirnos?", "¿Qué cosa mía te da ternura?", "¿Qué te gustaría que hiciéramos juntos este año?"]
  },
  {
    id: "future-date",
    emoji: "🗺️",
    title: "Diseñen la próxima cita",
    tag: "Voten los dos",
    type: "poll",
    description: "Elijan qué aventura quieren agendar para su próxima salida.",
    options: ["Un lugar nuevo para comer", "Paseo sin ruta y sin prisa", "Noche de juegos y postre"]
  },
  {
    id: "walk",
    emoji: "🚶",
    title: "Paseo sin mirar el mapa",
    tag: "Un ratito afuera",
    type: "prompt",
    description: "Si pueden, salgan 15 minutos sin ruta fija. La persona que encuentre algo bonito decide por dónde siguen.",
    prompts: ["Pongan una canción para el camino.", "Tómense una foto del lugar más inesperado.", "Al volver, cuéntense qué fue lo mejor del paseo."]
  },
  {
    id: "compliments",
    emoji: "💌",
    title: "Tres cosas que admiro",
    tag: "Díganlas en voz alta",
    type: "notes",
    description: "Escribe tres cosas que admiras de tu persona. Luego léanselas; recibir cariño también es parte del plan."
  },
  {
    id: "treasure",
    emoji: "🔎",
    title: "Búsqueda del tesoro casera",
    tag: "Tres pistas",
    type: "prompt",
    description: "Cada uno esconda algo pequeño y deje tres pistas para que el otro lo encuentre.",
    prompts: ["Que sea algo con una historia de ustedes.", "La última pista puede ser un abrazo.", "No hace falta comprar nada: una nota también cuenta."]
  },
  {
    id: "time-capsule",
    emoji: "✉️",
    title: "Una nota para nuestro futuro",
    tag: "Guárdenla para después",
    type: "notes",
    description: "Escriban un deseo o una promesa pequeña para leerla en otro aniversario."
  },
  {
    id: "toast",
    emoji: "🥂",
    title: "Brindis por lo que viene",
    tag: "El cierre perfecto",
    type: "prompt",
    description: "Sirvan lo que tengan a mano y brinden por lo que ya construyeron y por todo lo que les queda por vivir.",
    prompts: ["Digan una cosa que agradecen de este año juntos.", "Elijan un plan que quieran hacer pronto.", "Terminen con un beso y un feliz 26."]
  }
];

export const activityIds = activities.map(({ id }) => id);
