# Ejército de Sombras — listado completo del contenido (v0.2.0)

Proyecto personal y sin ánimo de lucro. Este documento es el inventario de **todo lo que hay en el juego** y de lo que **falta de la serie**, para decidir qué personajes y cosas añadir a continuación. Sale de `js/data.js` (si cambia el código, este listado se rehace).

---

## 1. Personajes

### Sung Jinwoo (protagonista)

| Forma | Cuándo | Aspecto | Ataque |
|---|---|---|---|
| Rango E | Al empezar | Sudadera gris con capucha, vaqueros, zapatillas. Ojos oscuros | Puños |
| Nigromante | Al despejar la Puerta 3 (Templo de la prueba) | Abrigo largo negro con forro azul. Ojos azules que brillan | Una daga (luego dos) |
| Monarca de las Sombras | Al despejar la Puerta 10 (La isla del Rey) | Abrigo con hombreras y ribetes morados. Ojos morados | Una o dos dagas |

- 0.1.9: cara y pelo nuevos, al estilo del anime: flequillo desordenado que tapa la frente y cae hasta las cejas (un mechón entre los ojos), cara fina con barbilla en punta y ojos rasgados con el iris que brilla. Postura erguida, con la daga baja apuntando al frente.
- 0.2.0: retrato y cuerpo hechos a partir del anime (pelo negro abundante con mechones gruesos sobre la frente y entre los ojos, cara larga en V, cuello largo, cuerpo de unas 8 cabezas en V). Dagas del revés; cada tercer golpe, remate giratorio con anillo de luz (con dos dagas, tajo en cruz).
- Atributos: Fuerza, Agilidad, Vitalidad, Inteligencia y Percepción (3 puntos por nivel).
- Sus sombras son azul oscuro hasta conseguir el Orbe de la Avaricia; después, moradas.

### Cazadores aliados (se llaman en batalla con el botón del retrato)

| Cazador | Papel | Qué hace |
|---|---|---|
| Lee Joo-Hee | Sanadora | Se queda detrás de Jinwoo y cura a Jinwoo, a las sombras cercanas y un poco a la Barrera |
| Yoo Jinho | Escudo de la Barrera | Se planta delante de la Barrera con su escudo: la Barrera recibe mucho menos daño |
| Baek Yoonho | Bestia blanca | Se transforma en tigre blanco y carga por el carril tumbando enemigos |
| Choi Jong-In | Lluvia de fuego | Hace caer bolas de fuego sobre los grupos; alcanza a los voladores |
| Cha Hae-In | Espadachina | Corre al frente y barre la línea con tajos muy rápidos |

0.1.9: miden lo mismo que Jinwoo (antes eran un 20 % más bajos). 0.2.0: retratos con más acabado (mechones con volumen, brillo del pelo, sombra del flequillo, luz de contorno).

### Sombras (el ejército de Jinwoo)

| Sombra | Maná | Tipo | Cómo se consigue |
|---|---|---|---|
| Soldado de sombra | 10 | Primera línea | Desde el inicio |
| Arquero de sombra | 15 | Distancia | Despeja la Puerta 1 |
| Lancero de sombra | 20 | Contra bestias | Despeja la Puerta 2 |
| Caballero de sombra | 24 | Aguante | Abate 10 caballeros del templo |
| Mago de sombra | 30 | Bolas de fuego en grupo | Abate 8 chamanes orcos |
| Arquero gélido | 20 | Distancia, frena | Abate 15 elfos de hielo |
| Hormiga de sombra | 18 | Rápida, se cura | Abate 30 hormigas soldado |
| **Iron** (única) | 45 | Muro con escudo | Extracción: jefe de la Puerta 4 |
| **Igris** (única) | 60 | Comandante, golpes letales | Extracción: jefe de la Puerta 3 |
| **Tusk** (única) | 65 | Chamán orco, fuego en grupo | Extracción: jefe de la Puerta 6 |
| **Kaisel** (única) | 70 | Dragón alado, vuela | Extracción: jefe del Castillo del Demonio |
| **Tank** (única) | 90 | Oso de hielo, arrolla | Extracción: jefe de la Puerta 8 |
| **Beru** (única) | 120 | Rey Hormiga, velocísimo | Extracción: jefe de la Puerta 10 |

Los arcos solo los usan las sombras. 0.1.9: al extraer, la sombra sale del suelo en la propia escena.

### Enemigos

| Enemigo | Tipo | Dónde sale |
|---|---|---|
| Goblin | Cuerpo a cuerpo | Puertas 1, 2, 3, 4 y la Guarida de Kasaka |
| Goblin arquero | Distancia | Puertas 1 a 5, Guarida de Kasaka y Cartenon |
| Lobo colmillo de acero | Bestia | Puertas 2, 4, 5, 7 y 8 |
| Hobgoblin | Cuerpo a cuerpo | Puertas 4 y 6 |
| Caballero del templo | Cuerpo a cuerpo | Puerta 3 y Cartenon |
| Orco | Cuerpo a cuerpo | Puertas 5 y 6 |
| Chamán orco | Distancia | Puertas 6 y 9 |
| Elfo de hielo | Distancia | Puertas 7 y 8 |
| Oso de hielo | Bestia | Puertas 7 y 8 |
| Hormiga soldado | Hormiga | Puertas 9 y 10 |
| Demonio guerrero | Cuerpo a cuerpo | Castillo del Demonio y sus pisos |
| Brujo demonio | Distancia | Castillo del Demonio y sus pisos |
| Sabueso infernal | Bestia | Castillo del Demonio y sus pisos |
| Demonio noble | Élite | Pisos del castillo desde el 4 |
| Serpiente de colmillo azul | Serpiente | Guarida de Kasaka |
| Estatua del templo | Cuerpo a cuerpo | Templo de Cartenon |
| Ciempiés del desierto | Enjambre | Zona de penalización |
| Ciempiés gigante | Élite | Zona de penalización |

### Jefes

| Jefe | Dónde |
|---|---|
| Jefe goblin | Puerta 1 (suelta la Daga de acero) |
| Lobo alfa | Puerta 2 |
| Kasaka, la serpiente de colmillo azul | Guarida de Kasaka (suelta su Colmillo) |
| Igris, comandante de sangre | Puerta 3 → sombra Igris |
| Guardián acorazado | Puerta 4 → sombra Iron |
| Señor de la guerra orco | Puerta 5 |
| Kargalgan, gran chamán orco | Puerta 6 → sombra Tusk |
| Baruka, señor de los elfos de hielo | Puerta 7 (suelta su daga) |
| Oso de hielo colosal | Puerta 8 → sombra Tank |
| Reina hormiga | Puerta 9 |
| Rey de las hormigas | Puerta 10 → sombra Beru |
| Guiverno del castillo | Castillo del Demonio → sombra Kaisel; también pisos 5, 25, 45… |
| Cerbero, guardián de la entrada | Pisos 1, 15, 35… del castillo; broche del portal infinito |
| Vulcan, señor del fuego | Pisos 10, 30, 50… (el 10 da el Orbe de la Avaricia) |
| Baran, el Rey Demonio | Pisos 20, 40… (el 20 da sus dagas) |
| La Estatua del Dios | Templo de Cartenon; broche del portal infinito |

En el portal infinito salen por turnos los jefes de todos los portales y, cada 10 oleadas, uno de estos como broche: Cerbero, Baruka, la Estatua del Dios, Vulcan y Baran.

---

## 2. Lugares

| Puerta | Rango | Nombre | Oleadas | Notas |
|---|---|---|---|---|
| 1 | E | Cueva de los goblins | 3 | |
| 2 | E | Guarida de lobos | 4 | |
| Especial | D | Guarida de Kasaka | 4 | Colmillo de Kasaka |
| 3 | D | Templo de la prueba | 4 | Igris; desbloquea Nigromante, ¡Levántate! y Mano del Gobernante |
| 4 | D | Mina abandonada | 5 | Iron |
| 5 | C | Bosque de los orcos | 5 | |
| 6 | C | Campamento de guerra | 5 | Tusk |
| Especial | B | Castillo del Demonio | 5 | Kaisel; abre los pisos del castillo |
| 7 | B | Puerta Roja: la tundra | 5 | Daga de Baruka |
| 8 | B | Puerta Roja: la guarida | 6 | Tank |
| 9 | A | Nido de hormigas | 6 | |
| Especial | S | Templo de Cartenon | 5 | La Estatua del Dios |
| 10 | S | La isla del Rey | 7 | Beru; desbloquea Monarca de las Sombras |

Además:
- **Pisos del Castillo del Demonio**: sin fin. Piso 1 Cerbero; cada 5, un guardián (Guiverno o Cerbero); cada 10, Vulcan o Baran por turnos.
- **Portal infinito (oleadas infinitas)**: tandas de 3 oleadas con los enemigos y el jefe de cada portal, y un gran jefe cada 10. Guarda tu récord.
- **Zona de penalización**: desierto con ciempiés; aguanta 2 minutos. Sale si ayer no completaste la Misión diaria.

---

## 3. Habilidades de Jinwoo (se llevan 2 a la batalla)

| Habilidad | Recarga | Qué hace |
|---|---|---|
| Mutilación | 7 s | Ráfaga de 5 golpes delante |
| Embestida | 6 s | Salto que atraviesa enemigos; invulnerable |
| ¡Levántate! | 14 s | Alza como sombras a los caídos cercanos |
| Mano del Gobernante | 9 s | Lanza la daga por telequinesis a 3 enemigos (única de distancia, junto al Orbe) |
| Sed de sangre | 18 s | Enemigos cercanos más lentos y que reciben más daño |
| Intercambio de sombras | 25 s | Vuelve junto a la Barrera y se cura |
| Autoridad del Gobernante | 22 s | Empuja hacia atrás a los enemigos de delante |
| Orbe de la Avaricia | 16 s | Esfera de maná rojo que estalla en grupo; vuelve moradas las sombras |

## 4. Armas, equipo y objetos

| Arma | Cómo se consigue |
|---|---|
| Puños | Al empezar |
| Daga de acero | Jefe goblin (Puerta 1) |
| Colmillo de Kasaka (veneno) | Guarida de Kasaka |
| Matacaballeros | Tienda del Sistema, tras la Puerta 3 |
| Daga de Baruka | Puerta Roja: la tundra |
| Dagas del Rey Demonio (dos, con rayo) | Piso 20 del castillo |

- **Equipo** (Tienda): Chaleco de cazador, Cota de escamas, Armadura de caballero negro; Anillo de fuerza, Anillo de rubí rojo, Anillo del abismo; Colgante de cristal, Colgante de arena negra, Colgante del Rey.
- **Pociones**: de vida y de maná.
- **Mejoras de la Barrera**: Barrera, Cristal de maná, Centinelas y Botín.
- **Títulos**: El Jugador, Cazador de lobos, El que superó la adversidad, Constancia del Jugador, General de las sombras, El que alza a los caídos, Cazador de demonios, Verdugo de jefes, Señor del castillo y Exterminador.
- **Misión diaria** «Prepárate para ser más fuerte»: tareas al azar (abatir, invocar, usar habilidades, ganar, 3 estrellas, jefes, alzar sombras, llamar al cazador, pisos).

## 5. Historia, sonido y ajustes

- **Escenas con retratos**: entrada y victoria de cada Puerta (26), Tienda, Misión diaria, Zona de penalización, pisos del castillo, el Orbe, el portal infinito y una por cada extracción (Iron, Igris, Tusk, Kaisel, Tank, Beru). Diálogos propios, no copiados de la serie.
- **Reparto con retrato**: Sistema, Sung Jinwoo, Lee Joo-Hee, Yoo Jinho, Baek Yoonho, Choi Jong-In, Cha Hae-In y las seis sombras con nombre.
- **Sonido**: efectos y música generados por el propio juego (uno por tipo de Puerta).
- **Códice** (0.2.0): botón en el inicio con las fichas de sombras, enemigos, jefes y cazadores vistos (dibujo, cifras, habilidades y dónde salen); lo no visto sale como silueta con una pista.
- **Dibujo** (0.2.0): goblins, orcos, elfos, caballeros, demonios, el rey hormiga, Vulcan, Baran y las sombras usan el mismo esqueleto que Jinwoo.
- **Ajustes**: cámara (Cerca, Media, Lejos; nuevo en 0.1.9), sonido, música y volumen, vibración, números de daño, pantalla completa, diálogos, copia de la partida y modo pruebas (alpha).

---

## 6. Qué falta de la serie (candidatos para añadir)

Ideas para elegir; nada de esto está en el juego todavía. Solo nombres y papel, sin arte ni textos de la obra.

**Personajes humanos**
- Sung Jinah (hermana de Jinwoo) y su madre: escenas en casa entre Puertas.
- Go Gunhee (presidente de la Asociación de Cazadores) y Woo Jinchul (inspector): quienes dan las misiones o abren las Puertas especiales.
- Min Byung-Gu (sanador de rango A): otro sanador aliado.
- Hwang Dongsoo y Thomas Andre (cazadores de Estados Unidos): rivales o jefes humanos.
- Liu Zhigang y Goto Ryuji: cazadores de rango S de otros países (aliados en una Puerta de evento).
- Kang Taeshik y Hwang Dongsuk: cazadores humanos enemigos dentro de una Puerta.

**Sombras**
- Bellion, el Gran Mariscal (la sombra más fuerte).
- Greed (la sombra de Kim Chul).
- Fangs (alto orco con hechizos).
- Jima (rey de los naga, un pez gigante).

**Enemigos y lugares**
- La doble mazmorra con el Arquitecto y sus estatuas (el origen del Sistema).
- Los Monarcas (de la Escarcha, de las Bestias, de los Gigantes) y Antares, el Rey de los Dragones, como jefes finales.
- Esil Radiru (demonio noble del castillo): aliada o escena.
- Gigantes en una Puerta propia.

**Armas, habilidades y objetos**
- Ira de Kamish (dos dagas hechas con los colmillos del dragón Kamish).
- Sigilo (volverse invisible unos segundos), Dominio del Monarca (las sombras más fuertes cerca de Jinwoo) y Miedo del Dragón (asusta a los enemigos).
- Elixir de la vida (objeto de historia), cajas aleatorias y llaves de Puertas instantáneas en la Tienda.
