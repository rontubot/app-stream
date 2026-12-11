// Banco oficial de 150 preguntas de TRIVIA GEEK — SECCIÓN JUEGOS (15 juegos x 10 preguntas)

const GAMES_CATALOG = [
  { id: 'minecraft', name: 'Minecraft', icon: '⛏️' },
  { id: 'fortnite', name: 'Fortnite', icon: '🚌' },
  { id: 'free-fire', name: 'Free Fire', icon: '🔥' },
  { id: 'lol', name: 'League of Legends', icon: '⚔️' },
  { id: 'cod', name: 'Call of Duty', icon: '🎯' },
  { id: 'assassins-creed', name: "Assassin's Creed", icon: '🦅' },
  { id: 'wow', name: 'World of Warcraft', icon: '🐉' },
  { id: 'dota2', name: 'Dota 2', icon: '🛡️' },
  { id: 'overwatch', name: 'Overwatch', icon: '⚡' },
  { id: 'gtavi', name: 'Grand Theft Auto VI', icon: '🌴' },
  { id: 'warcraft', name: 'Warcraft (saga clásica)', icon: '🪓' },
  { id: 'among-us', name: 'Among Us', icon: '🚨' },
  { id: 'hearthstone', name: 'Hearthstone', icon: '🃏' },
  { id: 'diablo', name: 'Diablo', icon: '😈' },
  { id: 'final-fantasy', name: 'Final Fantasy', icon: '✨' }
];

const RAW_GAMES_BANK = [
  {
    stage: 'minecraft',
    game: 'Minecraft',
    items: [
      {
        q: '¿Qué criatura verde tiene cuatro patas y explota cuando se acerca al jugador?',
        o: ['Enderman', 'Creeper', 'Slime', 'Zombie'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama el personaje predeterminado de apariencia masculina?',
        o: ['Alex', 'Herobrine', 'Steve', 'Notch'],
        c: 'C'
      },
      {
        q: '¿Qué mineral permite fabricar una armadura de gran resistencia?',
        o: ['Hierro', 'Oro', 'Lapislázuli', 'Diamante'],
        c: 'D'
      },
      {
        q: '¿Qué criatura aparece durante la noche y ataca a los jugadores desde el aire después de varios días sin dormir?',
        o: ['Phantom', 'Ghast', 'Vex', 'Blaze'],
        c: 'A'
      },
      {
        q: '¿Qué objeto deja caer un enemigo volador del Nether y se utiliza para fabricar soportes de pociones?',
        o: ['Lágrima de Ghast', 'Vara de Blaze', 'Polvo de Redstone', 'Perla de Ender'],
        c: 'B'
      },
      {
        q: '¿Qué criatura del Nether puede intercambiar objetos con el jugador a cambio de lingotes de oro?',
        o: ['Hoglin', 'Ghast', 'Piglin', 'Strider'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el jefe que se invoca utilizando calaveras de esqueletos especiales?',
        o: ['Wither', 'Warden', 'Ender Dragon', 'Elder Guardian'],
        c: 'A'
      },
      {
        q: '¿Qué estructura del Nether contiene generadores de criaturas que dejan caer varas necesarias para fabricar polvo de Blaze?',
        o: ['Bastión', 'Portal en ruinas', 'Fortaleza del Nether', 'Ciudad antigua'],
        c: 'C'
      },
      {
        q: '¿Qué objeto se obtiene al derrotar al jefe de tres cabezas y permite fabricar una baliza?',
        o: ['Corazón del Mar', 'Estrella del Nether', 'Fragmento de amatista', 'Cristal del End'],
        c: 'B'
      },
      {
        q: '¿Qué disco musical compuesto por Lena Raine se encuentra en cofres de bastiones?',
        o: ['Otherside', 'Relic', 'Pigstep', 'Creator'],
        c: 'C'
      }
    ]
  },
  {
    stage: 'fortnite',
    game: 'Fortnite',
    items: [
      {
        q: '¿Cómo se llama el autobús volador desde el que los jugadores saltan al comienzo de una partida?',
        o: ['Victory Bus', 'Battle Bus', 'Loot Bus', 'Party Bus'],
        c: 'B'
      },
      {
        q: '¿Cuántos jugadores pueden participar en una partida clásica de Battle Royale?',
        o: ['50', '75', '80', '100'],
        c: 'D'
      },
      {
        q: '¿Qué personaje de Marvel aparece en un evento especial relacionado con las Gemas del Infinito?',
        o: ['Loki', 'Thanos', 'Thor', 'Doctor Strange'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama el colectivo de personajes que incluye a La Fundación y El Visitante?',
        o: ['Los Siete', 'Los Guardianes', 'Los Renegados', 'Los Últimos'],
        c: 'A'
      },
      {
        q: '¿Qué organización dirigida por el Doctor Slone intenta controlar una misteriosa fuente de energía?',
        o: ['Los Siete', 'Orden Imaginada', 'Orden del Caos', 'Última Realidad'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama el personaje que aparece con un traje de astronauta en el primer gran evento de la historia?',
        o: ['El Científico', 'El Visitante', 'El Paradigma', 'El Origen'],
        c: 'B'
      },
      {
        q: '¿Qué personaje de Los Siete es interpretado por Dwayne Johnson?',
        o: ['El Origen', 'El Visitante', 'La Fundación', 'El Científico'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama la misteriosa fuente de energía que conecta diferentes realidades?',
        o: ['Núcleo Central', 'Punto Cero', 'Portal Omega', 'Energía Primordial'],
        c: 'B'
      },
      {
        q: '¿Qué personaje de Los Siete es conocido por ser una versión alternativa de Paradigma?',
        o: ['La Científica', 'La Ordenada', 'La Visitante', 'La Imaginada'],
        c: 'A'
      },
      {
        q: '¿Cómo se llama el fundador de la organización que dirige el Doctor Slone?',
        o: ['Geno', 'Midas', 'Jones', 'Kado Thorne'],
        c: 'A'
      }
    ]
  },
  {
    stage: 'free-fire',
    game: 'Free Fire',
    items: [
      {
        q: '¿Cuántos jugadores pueden participar en una partida clásica de Battle Royale?',
        o: ['40', '50', '60', '100'],
        c: 'B'
      },
      {
        q: '¿Qué moneda se utiliza para comprar personajes y artículos prémium?',
        o: ['Oro', 'Fichas', 'Diamantes', 'Créditos'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama la barrera defensiva desplegable que protege al jugador durante los enfrentamientos?',
        o: ['Escudo Táctico', 'Pared Gloo', 'Campo Protector', 'Muro de Acero'],
        c: 'B'
      },
      {
        q: '¿Qué personaje tiene una habilidad llamada Drop the Beat?',
        o: ['Chrono', 'K', 'DJ Alok', 'Wukong'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el modo en el que dos equipos compiten por rondas y compran equipamiento?',
        o: ['Duelo de Escuadras', 'Battle Royale', 'Zona de Combate', 'Guerra Total'],
        c: 'A'
      },
      {
        q: '¿Qué personaje tiene una habilidad llamada Crazy Slayer?',
        o: ['Hayato', 'Miguel', 'Jota', 'Maxim'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama la mascota con apariencia de pingüino que puede producir hongos?',
        o: ['Detective Panda', 'Mr. Waggor', 'Rockie', 'Dreki'],
        c: 'B'
      },
      {
        q: '¿Qué personaje posee la habilidad Master of All?',
        o: ['K', 'Alok', 'Skyler', 'Dimitri'],
        c: 'A'
      },
      {
        q: '¿Cómo se llama la habilidad especial del personaje que interpreta al famoso viajero temporal de Free Fire?',
        o: ['Time Turner', 'Chrono Shift', 'Time Freeze', 'Temporal Shield'],
        c: 'A'
      },
      {
        q: '¿Qué personaje tiene una habilidad llamada Bushido, relacionada con el aumento de daño cuando disminuye su vida?',
        o: ['Shirou', 'Hayato', 'Antonio', 'Leon'],
        c: 'B'
      }
    ]
  },
  {
    stage: 'lol',
    game: 'League of Legends',
    items: [
      {
        q: '¿Cuántos jugadores participan en una partida clásica de cinco contra cinco?',
        o: ['8', '10', '12', '15'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama la estructura que cada equipo debe destruir para ganar?',
        o: ['Inhibidor', 'Torre', 'Nexo', 'Fuente'],
        c: 'C'
      },
      {
        q: '¿Qué campeón es conocido por utilizar una gran espada y representar al reino de Demacia?',
        o: ['Darius', 'Garen', 'Tryndamere', 'Mordekaiser'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama el hermano del espadachín conocido por su habilidad Último aliento?',
        o: ['Shen', 'Zed', 'Yone', 'Riven'],
        c: 'C'
      },
      {
        q: '¿Qué monstruo épico proporciona una mejora temporal al equipo que lo derrota en el foso superior del río?',
        o: ['Dragón Anciano', 'Heraldo de la Grieta', 'Barón Nashor', 'Araña Reina'],
        c: 'C'
      },
      {
        q: '¿Qué campeona utiliza una flecha de hielo como habilidad definitiva?',
        o: ['Jinx', 'Ashe', 'Caitlyn', 'Sivir'],
        c: 'B'
      },
      {
        q: '¿Qué campeona puede transformarse en una enorme criatura alada mediante su habilidad definitiva?',
        o: ['Shyvana', 'Kayle', 'Morgana', 'Elise'],
        c: 'A'
      },
      {
        q: '¿Qué campeón tiene una habilidad definitiva llamada Dominus?',
        o: ['Nasus', 'Renekton', 'Aatrox', 'Volibear'],
        c: 'B'
      },
      {
        q: '¿Qué campeona abandonó una antigua orden de equilibrio para seguir su propio camino como asesina?',
        o: ['Akali', 'Katarina', 'Evelynn', 'Samira'],
        c: 'A'
      },
      {
        q: '¿Qué personaje es conocido como el Rey Arruinado y tiene una espada que le permite poseer temporalmente a sus enemigos?',
        o: ['Mordekaiser', 'Thresh', 'Viego', 'Hecarim'],
        c: 'C'
      }
    ]
  },
  {
    stage: 'cod',
    game: 'Call of Duty',
    items: [
      {
        q: '¿Cómo se llama el modo de juego en el que dos equipos compiten por conseguir eliminaciones?',
        o: ['Search and Destroy', 'Team Deathmatch', 'Domination', 'Hardpoint'],
        c: 'B'
      },
      {
        q: '¿Qué compañía publica la franquicia?',
        o: ['Electronic Arts', 'Ubisoft', 'Activision', 'Rockstar Games'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el personaje que utiliza una máscara con diseño de calavera?',
        o: ['John Price', 'Alex Mason', 'Simon Riley', 'Frank Woods'],
        c: 'C'
      },
      {
        q: '¿En qué entrega apareció por primera vez el modo de supervivencia contra hordas de no muertos desarrollado por Treyarch?',
        o: ['Call of Duty 2', 'Call of Duty 4: Modern Warfare', 'World at War', 'Black Ops II'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el grupo de operaciones especiales al que pertenecen Price y Ghost?',
        o: ['Shadow Company', 'Task Force 141', 'Black Ops', 'Demon Dogs'],
        c: 'B'
      },
      {
        q: '¿Quién traiciona a los protagonistas en la campaña de Modern Warfare 2 de 2009?',
        o: ['Vladimir Makarov', 'Imran Zakhaev', 'General Shepherd', 'Victor Reznov'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el antagonista principal de Black Ops II?',
        o: ['Raul Menendez', 'Gabriel Rorke', 'Jonathan Irons', 'Dragovich'],
        c: 'A'
      },
      {
        q: '¿Qué personaje protagoniza la campaña de Infinite Warfare?',
        o: ['Alex Mason', 'Nick Reyes', 'David Mason', 'Jack Mitchell'],
        c: 'B'
      },
      {
        q: '¿En qué prisión estadounidense transcurre el mapa Mob of the Dead?',
        o: ['Guantánamo', 'Alcatraz', 'Sing Sing', 'Rikers Island'],
        c: 'B'
      },
      {
        q: '¿Cuáles son los cuatro integrantes originales del grupo Primis del modo Zombies?',
        o: ['Price, Soap, Ghost y Gaz', 'Richtofen, Dempsey, Takeo y Nikolai', 'Mason, Woods, Hudson y Weaver', 'Tank, Nikolai, Samantha y Maxis'],
        c: 'B'
      }
    ]
  },
  {
    stage: 'assassins-creed',
    game: "Assassin's Creed",
    items: [
      {
        q: '¿Cómo se llama el protagonista del primer videojuego de la franquicia?',
        o: ['Ezio Auditore', 'Connor Kenway', "Altaïr Ibn-La'Ahad", 'Edward Kenway'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el protagonista de la segunda entrega principal?',
        o: ['Arno Dorian', 'Ezio Auditore', 'Bayek', 'Shay Cormac'],
        c: 'B'
      },
      {
        q: "¿En qué ciudad transcurre principalmente Assassin's Creed Unity?",
        o: ['Londres', 'Roma', 'París', 'Florencia'],
        c: 'C'
      },
      {
        q: '¿Qué protagonista de la franquicia es un pirata y capitán del Jackdaw?',
        o: ['Edward Kenway', 'Haytham Kenway', 'Jacob Frye', 'Ratonhnhaké:ton'],
        c: 'A'
      },
      {
        q: '¿Cómo se llama la organización rival que busca controlar la humanidad mediante el poder y el orden?',
        o: ['Los Ocultos', 'Los Templarios', 'Los Isu', 'Los Illuminati'],
        c: 'B'
      },
      {
        q: "¿En qué país transcurre principalmente Assassin's Creed Origins?",
        o: ['Grecia', 'Turquía', 'Egipto', 'Italia'],
        c: 'C'
      },
      {
        q: "¿Qué protagonista aparece en Assassin's Creed Valhalla y pertenece a un clan nórdico?",
        o: ['Kassandra', 'Eivor', 'Basim', 'Aya'],
        c: 'B'
      },
      {
        q: "¿Qué personaje histórico japonés protagoniza Assassin's Creed Shadows junto a Naoe?",
        o: ['Oda Nobunaga', 'Hattori Hanzo', 'Yasuke', 'Miyamoto Musashi'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama la civilización precursora responsable de crear los artefactos antiguos de la saga?',
        o: ['Los Atlantes', 'Los Isu', 'Los Anunnaki', 'Los Forerunners'],
        c: 'B'
      },
      {
        q: "¿Qué protagonista de Assassin's Creed Rogue comienza perteneciendo a una hermandad y posteriormente cambia de bando?",
        o: ['Arno Dorian', 'Shay Patrick Cormac', 'Jacob Frye', 'Aveline de Grandpré'],
        c: 'B'
      }
    ]
  },
  {
    stage: 'wow',
    game: 'World of Warcraft',
    items: [
      {
        q: '¿Cómo se llama el mundo donde transcurren las aventuras de este MMORPG?',
        o: ['Draenor', 'Azeroth', 'Argus', 'Terrallende'],
        c: 'B'
      },
      {
        q: '¿Cuáles son las dos grandes facciones históricas del juego?',
        o: ['Humanos y Orcos', 'Elfos y No Muertos', 'Alianza y Horda', 'Titanes y Demonios'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama la capital de los orcos?',
        o: ['Ventormenta', 'Darnassus', 'Forjaz', 'Orgrimmar'],
        c: 'D'
      },
      {
        q: '¿Qué príncipe humano termina convirtiéndose en el principal enemigo de la expansión Wrath of the Lich King?',
        o: ['Varian Wrynn', 'Arthas Menethil', 'Anduin Wrynn', "Kael'thas Caminante del Sol"],
        c: 'B'
      },
      {
        q: '¿Cómo se llama la espada maldita que utiliza ese príncipe?',
        o: ['Crematoria', 'Ashbringer', 'Frostmourne', 'Doomhammer'],
        c: 'C'
      },
      {
        q: '¿Qué dragón negro provoca el Cataclismo que transforma numerosas regiones del mundo?',
        o: ['Onyxia', 'Nefarian', 'Alamuerte', 'Sindragosa'],
        c: 'C',
        exp: 'Alamuerte (también conocido originalmente como Neltharion, el Guardián de la Tierra) desató el Cataclismo sobre Azeroth.'
      },
      {
        q: '¿Cómo se llama el antiguo jefe de guerra que lideró a los orcos durante Warcraft III?',
        o: ['Garrosh', 'Thrall', "Gul'dan", 'Orgrim'],
        c: 'B'
      },
      {
        q: '¿Cuál es la capital de los elfos de sangre?',
        o: ['Exodar', 'Lunargenta', 'Darnassus', 'Ventormenta'],
        c: 'B'
      },
      {
        q: '¿Qué antiguo titán es el líder de la Legión Ardiente?',
        o: ["Aman'Thul", 'Aggramar', 'Sargeras', 'Argus'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el antiguo líder del Vuelo Azul que aparece como antagonista en Wrath of the Lich King?',
        o: ['Nozdormu', 'Kalecgos', 'Malygos', 'Ysera'],
        c: 'C'
      }
    ]
  },
  {
    stage: 'dota2',
    game: 'Dota 2',
    items: [
      {
        q: '¿Cuántos jugadores tiene cada equipo en una partida estándar?',
        o: ['Tres', 'Cuatro', 'Cinco', 'Seis'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama la estructura principal que cada equipo debe destruir para ganar?',
        o: ['Ancient', 'Barracks', 'Fountain', 'Outpost'],
        c: 'A'
      },
      {
        q: '¿Cómo se llama el monstruo neutral que aparece en el río y deja caer objetos especiales?',
        o: ['Roshan', 'Tormentor', 'Golem', 'Leviathan'],
        c: 'A'
      },
      {
        q: '¿Qué héroe utiliza un gancho para atraer enemigos hacia su posición?',
        o: ['Axe', 'Pudge', 'Slardar', 'Earthshaker'],
        c: 'B'
      },
      {
        q: '¿Qué héroe tiene una habilidad llamada Omnislash?',
        o: ['Phantom Assassin', 'Sven', 'Juggernaut', 'Wraith King'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el campeonato mundial más importante de esta disciplina?',
        o: ['DreamLeague', 'ESL One', 'The International', 'Major Championship'],
        c: 'C'
      },
      {
        q: '¿Qué héroe puede crear una enorme esfera que absorbe a las unidades enemigas cercanas?',
        o: ['Enigma', 'Shadow Fiend', 'Necrophos', 'Warlock'],
        c: 'A'
      },
      {
        q: '¿Qué héroe tiene una habilidad definitiva llamada Ravage?',
        o: ['Tidehunter', 'Kunkka', 'Slardar', 'Magnus'],
        c: 'A'
      },
      {
        q: '¿Qué héroe puede combinar tres esferas elementales para crear distintos hechizos?',
        o: ['Rubick', 'Invoker', 'Storm Spirit', 'Zeus'],
        c: 'B'
      },
      {
        q: '¿Qué héroe utiliza una habilidad definitiva que detiene temporalmente a las unidades atrapadas dentro de una esfera?',
        o: ['Faceless Void', 'Anti-Mage', 'Phantom Lancer', 'Spectre'],
        c: 'A'
      }
    ]
  },
  {
    stage: 'overwatch',
    game: 'Overwatch',
    items: [
      {
        q: '¿Qué personaje puede retroceder unos segundos en el tiempo?',
        o: ['Sombra', 'Tracer', 'Genji', 'Kiriko'],
        c: 'B'
      },
      {
        q: '¿Qué personaje utiliza un arco japonés para combatir?',
        o: ['Hanzo', 'Genji', 'Kiriko', 'Junkrat'],
        c: 'A'
      },
      {
        q: '¿Qué personaje es un gorila inteligente que utiliza tecnología eléctrica?',
        o: ['Hammond', 'Winston', 'Reinhardt', 'Sigma'],
        c: 'B'
      },
      {
        q: '¿Qué personaje puede devolver a un compañero eliminado al combate?',
        o: ['Moira', 'Ana', 'Mercy', 'Brigitte'],
        c: 'C'
      },
      {
        q: '¿Qué personaje utiliza un enorme martillo y puede derribar a sus enemigos con un golpe contra el suelo?',
        o: ['Doomfist', 'Reinhardt', 'Torbjörn', 'Ramattra'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama la organización criminal a la que pertenecen personajes como Reaper y Widowmaker?',
        o: ['Overwatch', 'Null Sector', 'Talon', 'Blackwatch'],
        c: 'C'
      },
      {
        q: '¿Qué personaje utiliza dos escopetas y puede desplazarse mediante sombras?',
        o: ['Reaper', 'Soldier: 76', 'Cassidy', 'Baptiste'],
        c: 'A'
      },
      {
        q: '¿Cómo se llama el líder ómnico asesinado por Widowmaker en el corto animado Alive?',
        o: ['Ramattra', 'Mondatta', 'Zenyatta', 'Maximilien'],
        c: 'B'
      },
      {
        q: '¿Cuál es el nombre real del personaje conocido por utilizar un guantelete de gran potencia?',
        o: ['Gabriel Reyes', 'Jack Morrison', 'Akande Ogundimu', 'Cole Cassidy'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama la inteligencia artificial vinculada al origen de la Rebelión Ómnica?',
        o: ['Athena', 'Anubis', 'Aurora', 'Echo'],
        c: 'B'
      }
    ]
  },
  {
    stage: 'gtavi',
    game: 'Grand Theft Auto VI',
    items: [
      {
        q: '¿Cómo se llama la protagonista femenina de esta entrega?',
        o: ['Catalina', 'Lucia Caminos', 'Amanda De Santa', 'Mercedes Cortez'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama el protagonista masculino?',
        o: ['Jason Duval', 'Tommy Vercetti', 'Michael De Santa', 'Franklin Clinton'],
        c: 'A'
      },
      {
        q: '¿Qué compañía desarrolló este videojuego?',
        o: ['Ubisoft', 'Rockstar Games', 'Electronic Arts', 'Activision'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama el estado ficticio donde transcurren los acontecimientos?',
        o: ['San Andreas', 'Liberty', 'Leonida', 'Alderney'],
        c: 'C'
      },
      {
        q: '¿Cuál es la ciudad principal que regresa de entregas anteriores de la franquicia?',
        o: ['Los Santos', 'Liberty City', 'Vice City', 'Las Venturas'],
        c: 'C'
      },
      {
        q: '¿En qué año se publicó el primer tráiler oficial?',
        o: ['2021', '2022', '2023', '2024'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama la prisión en la que estuvo recluida la protagonista?',
        o: ['Bolingbroke Penitentiary', 'Leonida Penitentiary', 'Stateville Prison', 'Federal Correctional Institution'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama el amigo de Jason que aparece en la presentación oficial de personajes?',
        o: ['Brian Heder', 'Cal Hampton', 'Raul Bautista', 'Boobie Ike'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama el experimentado ladrón de bancos que aparece en la historia?',
        o: ["Dre'Quan Priest", 'Raul Bautista', 'Phil Cassidy', 'Dave Norton'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama la región pantanosa de Leonida que aparece en el material promocional?',
        o: ['Grassrivers', 'Little Haiti', 'Port Gellhorn', 'Ambrosia'],
        c: 'A'
      }
    ]
  },
  {
    stage: 'warcraft',
    game: 'Warcraft (saga clásica)',
    items: [
      {
        q: '¿Cómo se llama el reino humano protagonista de Warcraft III?',
        o: ['Stormwind', 'Lordaeron', 'Gilneas', 'Kul Tiras'],
        c: 'B'
      },
      {
        q: '¿Qué raza atraviesa el Portal Oscuro para invadir Azeroth?',
        o: ['Elfos de sangre', 'No muertos', 'Orcos', 'Trolls'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el príncipe humano que protagoniza una de las campañas de Warcraft III?',
        o: ['Varian Wrynn', 'Arthas Menethil', 'Uther Lightbringer', 'Jaina Proudmoore'],
        c: 'B'
      },
      {
        q: '¿Quién lidera a los orcos durante Warcraft III?',
        o: ["Gul'dan", 'Grommash Hellscream', 'Thrall', 'Blackhand'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el planeta de origen de los orcos?',
        o: ['Argus', 'Draenor', 'Azeroth', "Quel'Thalas"],
        c: 'B'
      },
      {
        q: '¿Qué demonio corrompe a los orcos mediante su sangre?',
        o: ['Archimonde', "Kil'jaeden", 'Mannoroth', 'Sargeras'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el archimago de Dalaran que fue mentor de Jaina Valiente?',
        o: ['Medivh', 'Antonidas', 'Khadgar', "Kel'Thuzad"],
        c: 'B'
      },
      {
        q: '¿Qué guerrero orco mata al semidiós de los bosques durante la campaña de los orcos?',
        o: ['Thrall', 'Orgrim Doomhammer', 'Grommash Hellscream', "Ner'zhul"],
        c: 'C'
      },
      {
        q: '¿Qué mago abrió el portal que permitió la llegada de los invasores a Azeroth?',
        o: ['Medivh', 'Khadgar', 'Antonidas', "Kel'Thuzad"],
        c: 'A'
      },
      {
        q: '¿Qué entidad espiritual se fusiona con Arthas para dar origen al nuevo Rey Exánime?',
        o: ['Sargeras', "Ner'zhul", "Gul'dan", "Kil'jaeden"],
        c: 'B'
      }
    ]
  },
  {
    stage: 'among-us',
    game: 'Among Us',
    items: [
      {
        q: '¿Cuántos jugadores pueden participar como máximo en una partida estándar?',
        o: ['10', '12', '15', '20'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el jugador que debe eliminar a los demás sin ser descubierto?',
        o: ['Tripulante', 'Impostor', 'Guardián', 'Detective'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama el mapa original del videojuego?',
        o: ['Polus', 'MIRA HQ', 'The Skeld', 'The Airship'],
        c: 'C'
      },
      {
        q: '¿Qué dispositivo permite convocar una reunión extraordinaria?',
        o: ['Panel de emergencia', 'Botón de emergencia', 'Consola de sabotaje', 'Sistema de vigilancia'],
        c: 'B'
      },
      {
        q: '¿En qué habitación del mapa original se encuentra el escáner médico?',
        o: ['Electrical', 'Admin', 'MedBay', 'Navigation'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama la tarea en la que hay que conectar cables de diferentes colores?',
        o: ['Fix Wiring', 'Upload Data', 'Calibrate Distributor', 'Divert Power'],
        c: 'A'
      },
      {
        q: '¿Qué mapa está ambientado en una base de investigación situada en un planeta helado?',
        o: ['The Skeld', 'Polus', 'MIRA HQ', 'The Airship'],
        c: 'B'
      },
      {
        q: '¿Qué mapa está ambientado en una enorme aeronave perteneciente a una organización ficticia?',
        o: ['Polus', 'The Skeld', 'The Airship', 'MIRA HQ'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el sistema de vigilancia que registra el paso de jugadores por determinados sensores en MIRA HQ?',
        o: ['Security Log', 'Doorlog', 'Admin Map', 'Vitals'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama el rol que permite copiar temporalmente la apariencia de otro jugador?',
        o: ['Phantom', 'Shapeshifter', 'Engineer', 'Scientist'],
        c: 'B'
      }
    ]
  },
  {
    stage: 'hearthstone',
    game: 'Hearthstone',
    items: [
      {
        q: '¿Qué compañía desarrolló este juego de cartas?',
        o: ['Riot Games', 'Valve', 'Blizzard Entertainment', 'Electronic Arts'],
        c: 'C'
      },
      {
        q: '¿En qué universo fantástico está ambientado?',
        o: ['Diablo', 'Warcraft', 'StarCraft', 'Overwatch'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama el recurso necesario para jugar cartas?',
        o: ['Energía', 'Cristales de maná', 'Runas', 'Esencia'],
        c: 'B'
      },
      {
        q: '¿Cuántas clases jugables tenía el juego en su lanzamiento original?',
        o: ['Siete', 'Ocho', 'Nueve', 'Diez'],
        c: 'C'
      },
      {
        q: '¿Qué clase utiliza tradicionalmente tótems y poderes elementales?',
        o: ['Druida', 'Chamán', 'Mago', 'Brujo'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama el formato que permite utilizar cartas de expansiones antiguas que ya no pertenecen al formato Estándar?',
        o: ['Salvaje', 'Clásico', 'Arena', 'Duelo'],
        c: 'A'
      },
      {
        q: '¿Qué dragón legendario proporciona cinco puntos adicionales de daño con hechizos?',
        o: ['Ysera', 'Deathwing', 'Malygos', 'Alexstrasza'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el rey kobold que aparece como antagonista principal de la aventura Kobolds & Catacombs?',
        o: ['Rey Krush', 'Togwaggle', 'Rastakhan', 'Lich King'],
        c: 'B'
      },
      {
        q: '¿Qué palabra clave permite que un esbirro ataque inmediatamente después de entrar en juego?',
        o: ['Provocar', 'Cargar', 'Sigilo', 'Escudo divino'],
        c: 'B'
      },
      {
        q: '¿Qué carta legendaria de druida permite que los esbirros cuesten un cristal de maná?',
        o: ['Cenarius', 'Malfurion', 'Aviana', 'Fandral Corzocelada'],
        c: 'C'
      }
    ]
  },
  {
    stage: 'diablo',
    game: 'Diablo',
    items: [
      {
        q: '¿Cómo se llama el demonio que da nombre a la franquicia?',
        o: ['Baal', 'Mephisto', 'Diablo', 'Belial'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el mundo en el que transcurren los acontecimientos de la saga?',
        o: ['Azeroth', 'Santuario', 'Sanctuary Prime', 'Terrallende'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama el Señor del Odio?',
        o: ['Azmodan', 'Belial', 'Mephisto', 'Baal'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el Señor de la Destrucción?',
        o: ['Diablo', 'Baal', 'Duriel', 'Andariel'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama la orden de magos creada para combatir a los demonios mayores?',
        o: ['Los Horadrim', 'Los Templarios', 'Los Vizjerei', 'Los Zakarum'],
        c: 'A'
      },
      {
        q: '¿Qué clase puede invocar esqueletos y controlar a los muertos?',
        o: ['Bárbaro', 'Paladín', 'Nigromante', 'Hechicero'],
        c: 'C'
      },
      {
        q: '¿Quién es la madre de los demonios y principal antagonista de Diablo IV?',
        o: ['Andariel', 'Lilith', 'Inarius', 'Adria'],
        c: 'B'
      },
      {
        q: '¿Qué ángel representa el aspecto de la Justicia?',
        o: ['Imperius', 'Malthael', 'Tyrael', 'Auriel'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el demonio que representa la Gula en Diablo III?',
        o: ['Ghom', 'Belial', 'Azmodan', 'Duriel'],
        c: 'A'
      },
      {
        q: '¿Cómo se llama la ciudad donde comienza la aventura del primer videojuego de la saga?',
        o: ['Caldeum', 'Lut Gholein', 'Tristram', 'Kurast'],
        c: 'C'
      }
    ]
  },
  {
    stage: 'final-fantasy',
    game: 'Final Fantasy',
    items: [
      {
        q: '¿Cómo se llama el ave amarilla característica de la franquicia?',
        o: ['Moogle', 'Chocobo', 'Cactuar', 'Tonberry'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama el protagonista principal de Final Fantasy VII?',
        o: ['Zack Fair', 'Squall Leonhart', 'Cloud Strife', 'Noctis Lucis Caelum'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el antagonista principal de Final Fantasy VII?',
        o: ['Kefka Palazzo', 'Sephiroth', 'Kuja', 'Seymour Guado'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama el protagonista de Final Fantasy X?',
        o: ['Tidus', 'Vaan', 'Clive Rosfield', 'Zidane Tribal'],
        c: 'A'
      },
      {
        q: '¿Qué invocación representa habitualmente el elemento hielo?',
        o: ['Ifrit', 'Ramuh', 'Shiva', 'Bahamut'],
        c: 'C'
      },
      {
        q: '¿Cómo se llama el protagonista principal de Final Fantasy VIII?',
        o: ['Squall Leonhart', 'Cloud Strife', 'Noctis Lucis Caelum', 'Cecil Harvey'],
        c: 'A'
      },
      {
        q: '¿Cómo se llama la unidad militar de élite de Shinra a la que pertenecen Zack Fair y Sephiroth?',
        o: ['Turks', 'SOLDIER', 'Avalanche', 'Deepground'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama el antagonista principal de Final Fantasy VI?',
        o: ['Garland', 'Exdeath', 'Kefka Palazzo', 'Golbez'],
        c: 'C'
      },
      {
        q: '¿Qué invocación de Final Fantasy VII original requiere conseguir una montura especial para llegar hasta su ubicación?',
        o: ['Bahamut ZERO', 'Knights of the Round', 'Odin', 'Phoenix'],
        c: 'B'
      },
      {
        q: '¿Cómo se llama el protagonista principal de Final Fantasy XII?',
        o: ['Balthier', 'Basch', 'Vaan', 'Ashe'],
        c: 'C'
      }
    ]
  }
];

const DEFAULT_GAMES_QUESTIONS = [];
RAW_GAMES_BANK.forEach((group) => {
  group.items.forEach((item, index) => {
    const num = index + 1;
    DEFAULT_GAMES_QUESTIONS.push({
      id: `juegos-${group.stage}-q${num}`,
      section: 'juegos',
      stage: group.stage,
      game: group.game,
      type: 'multiple',
      category: `JUEGOS • ${group.game.toUpperCase()} (PREGUNTA ${num} DE ${group.items.length})`,
      question: item.q,
      options: {
        A: item.o[0],
        B: item.o[1],
        C: item.o[2],
        D: item.o[3]
      },
      correctOption: item.c,
      explanation: item.exp || ''
    });
  });
});

module.exports = {
  GAMES_CATALOG,
  DEFAULT_GAMES_QUESTIONS
};
