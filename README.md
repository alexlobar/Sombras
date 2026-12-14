# Ejército de Sombras

Juego personal de defensa en carril para el móvil en horizontal: Jinwoo defiende
la Barrera invocando un ejército de sombras contra lo que sale de las Puertas.
Mecánicas inspiradas en *Army of Darkness: Defense* y ambientación de *Solo
Leveling*. **Proyecto personal, no comercial**; todo el arte y el sonido se
generan por código. El diseño completo está en [DISENO.md](DISENO.md) y el
inventario de todo lo que hay (y lo que falta de la serie) en
[CONTENIDO.md](CONTENIDO.md).

Versión actual: **alpha 0.2.0** (apartado «Novedades» en la pantalla de inicio).
La 0.2.0 trae un **Jinwoo hecho a partir del anime** (retrato nuevo y cuerpo de
8 cabezas en V, con más pelo), **dagas del revés con remate giratorio**, el
**Códice** (fichas de todo lo que has visto) y **goblins, orcos, elfos,
caballeros, demonios, jefes y sombras dibujados con el esqueleto de Jinwoo**.
La 0.1.9 acercó la cámara (ajustable en Ajustes) y la 0.1.8 trajo la Mano del
Gobernante, el Orbe de la Avaricia y el portal infinito.
Lo que trae cada versión se ve dentro del juego, en **Novedades**.

---

## Cómo probarlo

### En el PC (rápido)

Doble clic en `index.html`. Funciona con `file://` porque los scripts son
clásicos (no módulos). Se juega con el teclado:

| Tecla | Acción |
|---|---|
| ← → o A D | Mover a Jinwoo |
| 1 – 5 | Invocar las sombras del equipo |
| Q / E | Habilidades |
| R | Llamar al cazador aliado |
| Esc, P o Espacio | Pausa |
| Clic, Intro o Espacio | Seguir un diálogo (Esc lo salta) |

En el móvil, Jinwoo se mueve **manteniendo el dedo en la mitad izquierda o
derecha** de la pantalla; los botones de abajo siguen funcionando aparte.

Abierto así no hay modo sin conexión ni instalación; para eso, publícalo.

### En el móvil (GitHub Pages) — recomendado

Android solo instala una web como app desde una dirección `https://`. Con
GitHub Pages es gratis y es lo mismo que ya haces con tus otras apps.

1. En [github.com](https://github.com) pulsa **+** → *New repository*. Nombre:
   `sombras` (o el que quieras). Márcalo **Public** y créalo.
2. En el repositorio vacío pulsa *uploading an existing file*.
3. Entra **dentro** de la carpeta `EjercitoSombras`, pulsa `Ctrl+A` y arrastra
   la selección (los archivos sueltos y las carpetas `css` y `js`).
   > No arrastres la carpeta entera desde fuera: los archivos quedarían un nivel
   > más abajo y Pages no encontraría el `index.html`.

   Pulsa *Commit changes*.
4. **Settings** → **Pages** → *Branch*: `main`, carpeta `/ (root)` → *Save*.
5. Espera un minuto: tu juego estará en `https://alexlobar.github.io/sombras/`.

En el móvil abre esa dirección con **Chrome** y pulsa **Instalar el juego** en
la pantalla de inicio del propio juego.

> Como ya tienes otras apps instaladas en `alexlobar.github.io`, el menú ⋮ de
> Chrome puede ofrecerte «Abrir app» (la otra) en vez de instalar esta. Por eso
> el juego trae su propio botón **Instalar el juego**: úsalo siempre.

Queda con su icono, a pantalla completa, en horizontal y funcionando sin conexión.

- **iPhone (Safari):** compartir → *Añadir a pantalla de inicio*.
- **PC (Chrome/Edge):** icono de instalar en la barra de direcciones, o jugar en
  la pestaña sin más.

### Actualizar la versión que tienes en el móvil

1. Sube la versión en **tres sitios** que deben coincidir:
   - `VERSION` (y `BUILD_DATE`) en `js/utils.js`;
   - `CACHE` en `sw.js` (`ejercito-sombras-v0.2.0`, por ejemplo);
   - `data-build` en `index.html`.

   Y añade arriba del todo en `CHANGELOG` (`js/data.js`) lo que trae la
   versión: es lo que sale en *Novedades*. Si falta, la consola lo avisa.
2. En el repositorio: *Add file* → *Upload files*, arrastra los archivos
   cambiados (respetando sus carpetas) y *Commit changes*.
3. En el móvil, abre el juego con conexión: la versión nueva se instala sola y
   se aplica al recargar (nunca a mitad de una batalla). Al abrirla, un aviso
   y la etiqueta **NUEVO** en *Novedades* te dicen que hay cambios que mirar.

*Ajustes → Esta instalación* muestra la versión, la caché y el espacio usado.

### Tu partida

Se guarda solo en el navegador del dispositivo. **PC y móvil no se
sincronizan.** Para pasarla de uno a otro o no perderla: *Ajustes → Guardar
copia* (en el móvil se comparte como `.txt`, por ejemplo a Drive) y
*Cargar copia* en el destino (acepta `.json` y `.txt`).

### Modo pruebas (alpha)

En *Ajustes → Modo pruebas*: +500 oro, +1 nivel, Desbloquear todo y **Abrir la
Zona de penalización** (hace como si ayer no hubieras completado la misión
diaria; vuelve a sortear la de hoy). En la pausa de la batalla hay **Ganar ya**
para saltar combates. Úsalo para probar las pantallas sin farmear; *Borrar la
partida* lo deja todo como nuevo.

### Tus propios sonidos y músicas

El juego suena con efectos y músicas generados por código, pero cualquiera se
puede cambiar por un archivo tuyo (mp3, ogg, wav o m4a):

1. Crea en el repositorio la carpeta `sonidos/` y sube ahí el archivo.
2. En `js/audio.js`, dentro del bloque `FILES` (arriba del todo), añade una
   línea con el nombre del sonido y la ruta:

   ```js
   const FILES = {
     ally_joohee: 'sonidos/joohee.mp3',
     music_cave: 'sonidos/cueva.mp3',
   };
   ```

3. Sube la versión como siempre (los tres sitios + Novedades).

Nombres que se pueden cambiar:

- **Efectos**: `punch` (puñetazo), `slash` (tajo), `heavy` (remate), `daggers`
  (Mutilación), `dash` (Embestida), `arise` (¡Levántate!), `summon`, `unique`,
  `potion`, `buy`, `boss`, `win`, `lose`, `levelup`, `coin`, `system`…
- **Cazadores**: `ally_joohee`, `ally_jinho`, `ally_yoonho`, `ally_jongin`,
  `ally_haein` (al llamarlos) y `heal`, `clang`, `claw`, `blade` (sus golpes).
- **Músicas** (se repiten en bucle): `music_menu`, `music_cave`,
  `music_forest`, `music_temple`, `music_camp`, `music_ice`, `music_hive`,
  `music_castle`, `music_lair`, `music_cartenon`, `music_desert` y
  `music_boss` (sustituye a la de la Puerta cuando sale el jefe).

Si un archivo no está o no se puede leer, suena el generado de siempre (la
consola lo avisa). Para ver qué suena, en la consola: `ES.audio.info()`.
Usa solo sonidos tuyos o con licencia libre, nunca sacados del anime.

### Qué apuntar cuando pruebes

- Puertas que se hacen muy fáciles o muy difíciles (y con qué nivel/mejoras).
- Si Kaisel compensa sus 70 de maná y si las cazas de sombras comunes (10
  caballeros, 8 chamanes, 15 elfos, 30 hormigas) se hacen largas o cortas.
  Las bajas se cuentan desde la 0.1.2: en una partida antigua empiezan en 0.
- Cazadores aliados: cuál usas más, si alguno no se nota o hace la Puerta
  demasiado fácil, y si su recarga (45–60 s) se hace larga.
- Hasta qué piso del castillo llegas y con qué nivel. Baran (piso 20) está
  pensado como reto final: con el bot de pruebas cae hacia el nivel 25–28.
- Si los círculos de aviso (rojos, naranjas, azules) se ven a tiempo en el móvil.
- Misión diaria: si las cifras salen en 2–4 batallas (la idea) o se hacen
  pesadas, y qué tareas no te gustan. Zona de penalización: si aguantas los
  2 minutos y cuánto sufres al final (con el bot se pasa ~3 de cada 4 veces).
- Puños y daga (0.1.6): si empezar a puñetazos se hace muy lento, si se nota
  el remate del tercer golpe y si Mutilación compensa tener que acercarse.
- Tienda: si los precios encajan con el oro que sacas, si usas las pociones y
  si los botones de poción (arriba a la izquierda) se tocan bien.
- AUTO: si invoca con sentido o prefieres hacerlo a mano.
- Control por mitades (0.1.7): si el dedo choca con los botones de invocar o
  de habilidades, y si se entiende sin las flechas.
- Movimiento libre (0.1.7): si atravesar enemigos hace las Puertas más fáciles
  o más difíciles, y si cuesta ver qué enemigos se te han colado hacia la Barrera.
- Dibujo de los personajes: si Jinwoo y los cazadores se reconocen bien en
  pequeño, y si alguna animación (correr, golpes) queda rara.
- Diálogos: si son demasiado largos, si alguna escena sobra o falta, y si las
  frases en batalla tapan algo.
- Mano del Gobernante y Orbe (0.1.8): si se notan útiles, si el Orbe compensa
  su recarga de 16 s y si el cambio de azul a morado se aprecia.
- Portal infinito (0.1.8): hasta qué oleada llegas, si el oro que da compensa
  el tiempo, y si los grandes jefes (cada 10 oleadas) son un salto demasiado
  brusco. Con el bot de pruebas se llega a la oleada 31–52.
- Aviso de enemigos colados (0.1.8): si la flecha roja del borde izquierdo se
  ve a tiempo y no tapa nada.
- Cámara (0.1.9): si «Cerca» deja ver venir a los enemigos con tiempo o
  prefieres «Media»; si algún jefe grande se corta por arriba.
- Jinwoo nuevo (0.1.9): si en batalla se reconoce (pelo, ojos, postura) y si
  el retrato de los diálogos se parece lo bastante; qué cambiarías.
- Extracción (0.1.9): si se ve bien cómo sale la sombra del suelo y si la
  espera hasta el diálogo es demasiado larga.
- Jinwoo 0.2.0: si el retrato y la figura en batalla ya se parecen al anime;
  si el remate giratorio (cada tercer golpe) se lee bien.
- Monstruos 0.2.0: si se distinguen bien goblins, orcos, elfos y demonios a
  tamaño de batalla, y sobre todo si hay **tirones con mucho ejército** (si
  los hay, el juego baja el detalle de la tropa solo; dime el modelo de móvil).
- Códice (0.2.0): si las pistas de lo que aún no has visto ayudan.
- Música: si alguna cansa o se oye demasiado; el volumen está en Ajustes.
- Botones pequeños, toques que no responden, cosas tapadas por el pulgar.
- Tirones (sobre todo con muchas unidades) y el modelo de móvil.
- Textos o reglas que no se entienden.

---

## Archivos

| Archivo | Qué hace |
|---|---|
| `index.html` | Pantallas y HUD; carga los scripts en orden |
| `css/styles.css` | Estilo «ventana del Sistema», HUD y pantallas |
| `js/utils.js` | Versión, utilidades e iconos SVG |
| `js/data.js` | **Todos los números**: sombras, enemigos, jefes, habilidades, armas, Tienda (pociones y equipo), títulos, Puertas, mejoras, misión diaria y Zona de penalización; los **diálogos** (`STORY`, `QUIPS`, `CAST`) y las Novedades (`CHANGELOG`) |
| `js/store.js` | Partida en `localStorage` (`ejercito-sombras.v1`), compras, títulos, misión diaria (sorteo, progreso, recompensa), copias de seguridad |
| `js/audio.js` | Efectos y música generados (Web Audio) y bloque `FILES` para sonidos propios |
| `js/battle.js` | Simulación de la batalla (sin dibujo) |
| `js/people.js` | Jinwoo y los cazadores: esqueleto, animaciones (correr, golpes) y retratos de los diálogos |
| `js/render.js` | Dibujo en el lienzo: sombras, enemigos, escenarios, efectos, cámara |
| `js/ui.js` | Pantallas, HUD, ventanas y mensajes del Sistema |
| `js/story.js` | Escenas de diálogo con retratos y frases de los cazadores en batalla |
| `js/app.js` | Arranque, navegación, bucle de juego, controles, instalación |
| `sw.js` | Caché sin conexión (solo borra sus propias cachés `ejercito-sombras-v…`) |
| `manifest.json`, `icon*.png`, `icon.svg` | Instalación como app |

## Decisiones

- Sin librerías ni compilación, como el resto de tus apps.
- Simulación a paso fijo (1/60 s): la velocidad x2 y los móviles lentos dan el
  mismo resultado.
- Oleadas con semilla fija por Puerta: cada Puerta es siempre igual, para poder
  comparar al equilibrar.
- Arte y sonido generados por código: nada sacado del anime ni del juego original.
