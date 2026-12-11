# Ejército de Sombras

Juego personal de defensa en carril para el móvil en horizontal: Jinwoo defiende
la Barrera invocando un ejército de sombras contra lo que sale de las Puertas.
Mecánicas inspiradas en *Army of Darkness: Defense* y ambientación de *Solo
Leveling*. **Proyecto personal, no comercial**; todo el arte y el sonido se
generan por código. El diseño completo está en [DISENO.md](DISENO.md).

Versión actual: **alpha 0.1.5** (apartado «Novedades» en la pantalla de inicio).
La 0.1.5 trae la **Misión diaria** del Sistema y la **Zona de penalización**.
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
   - `CACHE` en `sw.js` (`ejercito-sombras-v0.1.1`, por ejemplo);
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
| `js/data.js` | **Todos los números**: sombras, enemigos, jefes, habilidades, Puertas, mejoras, tareas de la misión diaria y Zona de penalización; y las Novedades (`CHANGELOG`) |
| `js/store.js` | Partida en `localStorage` (`ejercito-sombras.v1`), misión diaria (sorteo, progreso, recompensa), copias de seguridad |
| `js/audio.js` | Efectos de sonido sintetizados (Web Audio) |
| `js/battle.js` | Simulación de la batalla (sin dibujo) |
| `js/render.js` | Dibujo en el lienzo: personajes, escenarios, efectos, cámara |
| `js/ui.js` | Pantallas, HUD, ventanas y mensajes del Sistema |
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
