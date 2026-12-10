# Ejército de Sombras — Documento de diseño

> Proyecto personal, sin ánimo de lucro y que no se va a comercializar. Toma
> **mecánicas** de *Army of Darkness: Defense* (Backflip Studios, 2011) y la
> **ambientación** de *Solo Leveling* (Chugong). No usa arte, música, sonidos ni
> textos de ninguna de las dos obras: todo el dibujo se genera por código y los
> sonidos se sintetizan en el propio navegador.

Versión del documento: alpha 0.1.0 (10/12/2026).

---

## 1. Qué es

Un juego de defensa en carril para el móvil en horizontal. A la izquierda está
la **Barrera** (un obelisco de cristal que hay que proteger); a la derecha, la
**Puerta** por la que salen los monstruos. Entre medias, Jinwoo, el cazador, se
mueve a izquierda y derecha mientras invoca **sombras** que avanzan solas y
luchan contra lo que sale de la Puerta.

Se gana cuando se han despejado todas las oleadas (y el jefe, si lo hay). Se
pierde si cae la Barrera **o si cae Jinwoo**.

## 2. Lo que hemos sacado de Army of Darkness: Defense

Fuentes consultadas (reseñas y fichas, no el juego): Wikipedia, TouchArcade,
Pocket Gamer, Gamezebo (reseña, avance y entrevista a Julian Farrior),
148Apps, HonestGamers, Dread Central, Common Sense Media, SuperCheats y la ficha
de Android en APKPure.

| Mecánica del original | Cómo la hemos traído |
|---|---|
| Un solo carril horizontal, castillo a la izquierda y enemigos desde la derecha | Igual: Barrera a la izquierda, Puerta a la derecha, mundo de 1600 px con cámara que sigue al cazador |
| El héroe (Ash) se mueve manteniendo pulsado izquierda/derecha y ataca solo | Jinwoo: botones ◀ ▶ (o mantener el dedo en el campo), ataca solo cuerpo a cuerpo y lanza dagas a distancia |
| El héroe tiene que pasar por encima del botín para recogerlo (riesgo/recompensa) | Oro y maná caen al suelo y Jinwoo los recoge al pisarlos; desaparecen a los 14 s |
| Si muere el héroe, pierdes | Igual. Para compensar, se cura solo si pasa 3 s sin recibir daño |
| Recurso de invocación que se recarga solo + bonus que sueltan los enemigos | **Maná**: sube por segundo y algunos enemigos sueltan cristales |
| Unidades normales ilimitadas y unidades especiales únicas | Soldado, Arquero y Lancero sin límite; Iron, Igris, Tusk, Tank y Beru solo uno a la vez y con recarga si mueren |
| Antes de cada nivel eliges qué unidades y poderes llevas | Preparación: hasta **5 sombras** y **2 habilidades** |
| Poderes con recarga | Habilidades solo con recarga (sin coste de maná) |
| El oro se conserva aunque pierdas | Igual: perder también da oro y experiencia, para que repetir sirva |
| Mejoras del castillo (vida, recurso, arqueros en la muralla, botín) | Barrera (vida), Cristal (maná/s), Centinelas (arqueros en la Barrera), Botín (% de oro) |
| Mejorar unidades con oro | Cada sombra sube hasta nivel 10 (+15 % de vida y daño por nivel) |
| Niveles con jefe | Jefes con habilidades: golpe en área, invocar, frenesí |

Lo que **no** hemos copiado: nombres, personajes, frases, el Necronomicón, la
estética de la película, la música y los niveles concretos.

## 3. Lo que cambia por Solo Leveling

- **Jinwoo** es el héroe; sube de nivel con la experiencia de cada muerte
  (dentro de la batalla, con curación completa al subir).
- **Ventana de estado** al estilo «Sistema»: 3 puntos por nivel para Fuerza,
  Agilidad, Vitalidad, Inteligencia y Percepción. Rango de cazador según nivel.
- **Puertas** de rango E a S, con **Puertas Rojas** (7 y 8).
- **¡Levántate!**: los enemigos caídos dejan un cadáver unos segundos; la
  habilidad los alza como sombras temporales.
- **Extracción de sombras**: al vencer a ciertos jefes aparece la pantalla
  «Extracción de sombra» y, al pulsar ¡Levántate!, la sombra se une al ejército
  (Igris en la 3, Iron en la 4, Tusk en la 6, Tank en la 8 y Beru en la 10).
- **Cambio de clase**: Nigromante (Puerta 3) y Monarca de las Sombras (Puerta 10).
- Mensajes del Sistema en ventanas azules brillantes y alertas en rojo.

## 4. Sistemas y números (alpha)

Todos los números están en `js/data.js` para poder equilibrar sin tocar la lógica.

### Sombras

| Sombra | Maná | Papel | Cómo se consigue |
|---|---|---|---|
| Soldado | 10 | Cuerpo a cuerpo barato | Desde el principio |
| Arquero | 15 | A distancia, frágil | Puerta 1 |
| Lancero | 20 | Alcance medio, +50 % contra bestias | Puerta 2 |
| Iron (única) | 45 | Tanque con escudo, armadura 35 % | Extracción, Puerta 4 |
| Igris (única) | 60 | Caballero de élite, golpes rápidos | Extracción, Puerta 3 |
| Tusk (única) | 65 | Mago: bolas de fuego en área | Extracción, Puerta 6 |
| Tank (única) | 90 | Oso: empuja y golpea en área | Extracción, Puerta 8 |
| Beru (única) | 120 | Hormiga rey: roba vida | Extracción, Puerta 10 |

### Habilidades (se llevan 2)

| Habilidad | Recarga | Efecto | Se consigue |
|---|---|---|---|
| Tormenta de dagas | 8 s | Ráfaga de dagas: 220 % de daño a todo lo de delante | Inicio |
| Embestida | 6 s | Salto hacia delante atravesando enemigos (160 %), invulnerable | Inicio |
| ¡Levántate! | 14 s | Alza cadáveres cercanos como sombras | Puerta 3 |
| Sed de sangre | 18 s | Enemigos cercanos más lentos y vulnerables | Puerta 5 |
| Intercambio de sombras | 25 s | Jinwoo vuelve a la Barrera y se cura un 25 % | Puerta 7 |
| Autoridad del Gobernante | 22 s | Onda que daña y empuja todo lo de delante | Puerta 9 |

### Batalla

- Preparación de 3,5 s, oleadas generadas con semilla fija por Puerta (siempre
  iguales), 9 s entre oleadas (2,5 s si el campo está vacío; **se alarga** si
  quedan más de 8 enemigos en pie, para que no se amontonen).
- Máximo 30 sombras en el campo. Velocidad x1 / x2.
- Estrellas según la vida que le queda a la Barrera (80 % / 40 %).
- Recompensa completa la primera vez y la mitad al repetir.

### Equilibrado

Se ha probado con una simulación sin gráficos en la que un «bot» muy simple
juega toda la campaña desde cero (invoca sin parar, se queda detrás de la
primera línea, gasta el oro en lo más barato y repite la Puerta anterior cuando
pierde). Resultado tras los ajustes: completa las 10 Puertas en unas 2 horas de
juego, con las Puertas 1–5 a la primera y teniendo que farmear algo en la 6, 8,
9 y 10. Un jugador de verdad debería ir más rápido. Es el punto de partida; el
equilibrio fino saldrá de tus partidas.

## 5. Técnica

- HTML + CSS + JavaScript sin librerías ni compilación, como el resto de apps.
- Lienzo (`canvas`) con simulación a paso fijo de 1/60 s; arte vectorial
  dibujado por código (siluetas, ojos brillantes, fondos con paralaje).
- Sonido sintetizado con Web Audio (sin archivos).
- Partida en `localStorage` (clave `ejercito-sombras.v1`), copia de seguridad
  exportable/importable.
- PWA con service worker (funciona sin conexión), pantalla completa y
  orientación horizontal.

## 6. Hoja de ruta

### Alpha (ahora)
- [x] Campaña de 10 Puertas, 8 sombras, 6 habilidades, 4 mejoras de Barrera.
- [x] Ventana de estado, extracción de sombras, cambio de clase.
- [x] Copia de seguridad y modo pruebas (+500 oro, +1 nivel, desbloquear todo).
- [ ] Jugarla en el móvil y apuntar: dificultad, controles, tamaño de botones,
      rendimiento, cosas que no se entienden.

### Beta
- **Castillo del Demonio**: modo infinito por pisos con récord.
- **Misión diaria** del Sistema (la del «entrenamiento»: recompensa pequeña).
- Más sombras (p. ej. Kaisel volador, Bellion) y enemigos (magos, voladores).
- Objetos/equipo para Jinwoo y una tienda.
- Arte mejor: sprites dibujados a mano o recursos con licencia libre (CC0), nunca
  arte sacado del anime ni del juego original.
- Música generada o con licencia libre.
- Ajuste fino de la dificultad con tus notas de la alpha.

### Más adelante (opcional)
- APK instalable (PWABuilder, sin herramientas en el PC) y prueba interna de
  Google Play si algún día quieres compartirlo con amigos.
- iOS y PC: ya funciona como web; en iPhone se añade a la pantalla de inicio
  desde Safari.
