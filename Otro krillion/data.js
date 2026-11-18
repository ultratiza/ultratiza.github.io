// ============================================================================
// KRILLION EN ESPAÑOL - BASE DE DATOS DE CONSIGNAS Y RAREZAS
// ============================================================================
// Niveles de rareza (Tiers):
// 1: Plancton (10m - 90m)          -> Lo primero que piensa todo el mundo (muy común)
// 2: Cardumen (100m - 240m)        -> Conocido y frecuente
// 3: Aguas Profundas (250m - 440m) -> Menos obvio, requiere pensar un poco
// 4: Abisal (450m - 690m)          -> Raro, específico o de nicho
// 5: Fosa Oceánica (700m - 890m)   -> Muy rebuscado, excelente conocimiento
// 6: Uno en un Krillión (900m - 1000m) -> Joya oculta, ultra específico y válido

window.KRILLION_TIERS = {
  1: { id: 1, name: "Plancton", icon: "🦐", color: "#38bdf8", minDepth: 20, maxDepth: 85, desc: "Respuesta muy común y obvia" },
  2: { id: 2, name: "Cardumen", icon: "🐟", color: "#34d399", minDepth: 110, maxDepth: 230, desc: "Respuesta popular pero sólida" },
  3: { id: 3, name: "Aguas Profundas", icon: "🐙", color: "#a78bfa", minDepth: 260, maxDepth: 430, desc: "Poco común, buena inmersión" },
  4: { id: 4, name: "Zona Abisal", icon: "🦈", color: "#f472b6", minDepth: 460, maxDepth: 680, desc: "¡Hallazgo raro de gran profundidad!" },
  5: { id: 5, name: "Fosa Hadal", icon: "🪼", color: "#fb923c", minDepth: 710, maxDepth: 880, desc: "¡Conocimiento ultra profundo!" },
  6: { id: 6, name: "Uno en un Krillión", icon: "👑", color: "#facc15", minDepth: 920, maxDepth: 1000, desc: "¡Legendario! Casi nadie piensa en esto" }
};

// Función auxiliar para expandir respuestas compactas:
// Formato en cada categoría:
// t1..t6: listas de strings. Si un string tiene "Nombre|alias1|alias2", el primero es el nombre visible y los demás son alias aceptados.
const RAW_PROMPTS = [
  // ==========================================================================
  // GEOGRAFÍA
  // ==========================================================================
  {
    id: "geo_paises_hispanos",
    category: "Geografía",
    prompt: "Un país donde el español es idioma oficial",
    hint: "Hay 21 países en el mundo (incluyendo uno en África)",
    t1: ["España", "México|Mejico", "Argentina", "Colombia"],
    t2: ["Chile", "Perú", "Venezuela", "Estados Unidos", "Uruguay", "Cuba"],
    t3: ["Ecuador", "Bolivia", "Paraguay", "Costa Rica", "República Dominicana|Dominicana", "Puerto Rico"],
    t4: ["Guatemala", "Panamá", "Honduras", "El Salvador", "Nicaragua"],
    t6: ["Guinea Ecuatorial", "República Árabe Saharaui Democrática|Sahara Occidental"]
  },
  {
    id: "geo_paises_sin_mar",
    category: "Geografía",
    prompt: "Un país que NO tiene salida al mar (mediterráneo)",
    hint: "Pensá en Sudamérica, Europa Central, Asia Central o África",
    t1: ["Bolivia", "Paraguay", "Suiza"],
    t2: ["Austria", "Hungría", "República Checa|Chequia", "Nepal", "Afganistán"],
    t3: ["Luxemburgo", "Serbia", "Eslovaquia", "Bielorrusia", "Mongolia", "Etiopía", "Vaticano|Ciudad del Vaticano", "Andorra"],
    t4: ["Kazajistán", "Uzbekistán", "Armenia", "Azerbaiyán", "Laos", "Zimbabue", "Zambia", "Uganda", "Mali", "Níger", "Chad"],
    t5: ["Liechtenstein", "San Marino", "Macedonia del Norte|Macedonia", "Moldavia", "Kosovo", "Ruanda", "Botsuana", "Burkina Faso", "Sudán del Sur"],
    t6: ["Lesoto", "Esuatini|Suazilandia", "Bután", "Kirguistán", "Tayikistán", "Turkmenistán", "Burundi", "Malaui", "República Centroafricana"]
  },
  {
    id: "geo_capitales_america",
    category: "Geografía",
    prompt: "Una capital nacional del continente americano",
    hint: "Desde Canadá hasta el sur, incluyendo el Caribe",
    t1: ["Buenos Aires", "Madrid", "Ciudad de México|CDMX|México D.F.", "Bogotá", "Santiago|Santiago de Chile", "Washington|Washington D.C."].filter(x => x !== "Madrid"),
    t2: ["Lima", "Montevideo", "Caracas", "Quito", "La Habana", "Brasilia", "Ottawa"],
    t3: ["Asunción", "La Paz", "San José", "Ciudad de Panamá|Panamá", "Ciudad de Guatemala|Guatemala", "San Salvador", "Santo Domingo"],
    t4: ["Sucre", "Tegucigalpa", "Managua", "Kingston", "Puerto Príncipe", "Nassau"],
    t5: ["Georgetown", "Paramaribo", "Belmopán", "Puerto España", "Bridgetown"],
    t6: ["Basseterre", "Castries", "Kingstown", "Roseau", "Saint George|St. George's", "Saint John|St. John's"]
  },
  {
    id: "geo_rios_mundo",
    category: "Geografía",
    prompt: "Un río famoso del mundo",
    hint: "Vale de cualquier continente",
    t1: ["Amazonas", "Nilo", "Río de la Plata|Plata"],
    t2: ["Misisipi|Mississippi", "Paraná", "Támesis", "Sena", "Danubio", "Orinoco"],
    t3: ["Yangtsé|Azul", "Ganges", "Rin", "Ebro", "Tajo", "Uruguay", "Colorado", "Congo", "Volga"],
    t4: ["Mekong", "Éufrates", "Tigris", "Zambeze", "Níger", "Magdalena", "Pilcomayo", "Guadalquivir", "Duero", "Po", "Tíber"],
    t5: ["Yeniséi", "Obi", "Amur", "Lena", "Huang He|Río Amarillo", "Indo", "Bermejo", "Salado", "Biobío", "Usumacinta"],
    t6: ["Okavango", "Limpopo", "Brahmaputra", "Irrawaddy|Ayeyarwady", "Sir Daria", "Amu Daria", "Pechora", "Essequibo|Esequibo"]
  },
  {
    id: "geo_islas",
    category: "Geografía",
    prompt: "Una isla (que no sea un continente entero)",
    hint: "Puede ser isla país, territorio o isla geográfica",
    t1: ["Cuba", "Ibiza", "Mallorca", "Hawai|Hawái", "Groenlandia", "Gran Bretaña|Inglaterra", "Japón|Honshu"],
    t2: ["Madagascar", "Islandia", "Irlanda", "Sicilia", "Puerto Rico", "Tenerife", "Pascua|Isla de Pascua|Rapa Nui", "Galápagos"],
    t3: ["Tierra del Fuego", "Chiloé", "Córcega", "Cerdeña", "Creta", "Chipre", "Jamaica", "Taiwán", "Sri Lanka|Ceilán", "Bali"],
    t4: ["Borneo", "Sumatra", "Java", "Nueva Guinea", "Tasmania", "Malvinas|Islas Malvinas", "Menorca", "Lanzarote", "Margarita|Isla de Margarita", "Cozumel"],
    t5: ["Luzón", "Mindanao", "Célebes|Sulawesi", "Baffin", "Victoria", "Ellesmere", "Zanzíbar", "Socotra", " Reunión|La Reunión", "Mauricio"],
    t6: ["Svalbard|Spitsbergen", "Nueva Zembla", "ajalín|Sajalín", "Kerguelen", "Tristán de Acuña|Tristan da Cunha", "Bouvet", "Sentinel del Norte", "Robinson Crusoe"]
  },
  {
    id: "geo_desiertos",
    category: "Geografía",
    prompt: "Un desierto del mundo",
    hint: "Recuerda que también existen desiertos fríos y polares",
    t1: ["Sahara|Sáhara", "Atacama"],
    t2: ["Gobi", "Kalahari", "Sonora", "Arabia|Desierto de Arabia"],
    t3: ["Antártida|Desierto Antártico", "Mojave", "Patagónico|Desierto Patagónico", "Chihuahua|Desierto de Chihuahua", "Sinaí"],
    t4: ["Ártico|Desierto Ártico", "Namib", "Victoria|Gran Desierto de Victoria", "Taklamakán", "Thar", "Sirio|Desierto Sirio", "Negev|Néguev"],
    t5: ["Karakum", "Kyzyl Kum", "Rub al-Jali", "Sechura", "Tatacoa", "Tabernas|Desierto de Tabernas", "Siloli"],
    t6: ["Dasht-e Kavir", "Dasht-e Lut", "Simpson", "Gibson", "Gran Cuenca", "Baja California", "Chalbi", "Danakil"]
  },
  {
    id: "geo_volcanes",
    category: "Geografía",
    prompt: "El nombre de un volcán",
    hint: "Activo, inactivo o histórico",
    t1: ["Vesubio", "Etna", "Teide", "Popocatépetl", "Krakatoa"],
    t2: ["Fuji|Monte Fuji", "Villarrica", "Cotopaxi", "Kilauea", "Yellowstone"],
    t3: ["Stromboli", "Santa Helena|Monte Santa Helena", "Osorno", "Chimborazo", "Arenal", "Fuego|Volcán de Fuego", "Iztaccíhuatl"],
    t4: ["Pinatubo", "Mauna Loa", "Mauna Kea", "Puyehue", "Calbuco", "Lanín", "Tungurahua", "Nevado del Ruiz", "Poás", "Momotombo"],
    t5: ["Eyjafjallajökull", "Ojos del Salado", "Llullaillaco", "Paricutín", "Colima", "Pacaya", "Concepción", "Misti", "Ubinas", "Sabancaya"],
    t6: ["Tambora", "Hekla", "Katla", "Laki", "Nyiragongo", "Ol Doinyo Lengai", "Erebus|Monte Erebus", "Surtsey", "Soufrière Hills"]
  },
  {
    id: "geo_paises_una_silaba_o_cortos",
    category: "Geografía",
    prompt: "Un país cuyo nombre en español tenga 4 letras o menos",
    hint: "Ejemplos: en el Caribe, Sudamérica, África o Asia",
    t1: ["Perú", "Cuba"],
    t2: ["Irán", "Irak|Iraq", "Chád|Chad", "Malí|Mali"],
    t3: ["Togo", "Fiyi|Fiji", "Laos"],
    t5: ["Omán"],
    t6: ["Niue"]
  },
  {
    id: "geo_paises_con_a",
    category: "Geografía",
    prompt: "Un país que empiece y termine con la letra 'A'",
    hint: "Hay varios en América, Europa, África y Oceanía",
    t1: ["Argentina", "Alemania", "Australia"],
    t2: ["Austria", "Argelia", "Andorra", "Angola"],
    t3: ["Arabia Saudita", "Armenia", "Albania"],
    t5: ["Antigua y Barbuda"]
  },
  {
    id: "geo_monedas",
    category: "Geografía",
    prompt: "El nombre de una moneda oficial actual del mundo",
    hint: "No valen criptomonedas; sí monedas de curso legal",
    t1: ["Dólar|Dolar estadounidense", "Euro", "Peso|Peso argentino|Peso mexicano|Peso chileno|Peso colombiano|Peso uruguayo"],
    t2: ["Libra|Libra esterlina", "Yen", "Real|Real brasileño", "Sol|Sol peruano", "Franco|Franco suizo", "Yuan|Renminbi"],
    t3: ["Rublo", "Rupia|Rupia india", "Won|Won surcoreano", "Guaraní", "Boliviano", "Quetzal", "Colón|Colón costarricense", "Corona|Corona sueca|Corona noruega|Corona danesa"],
    t4: ["Lira|Lira turca", "Zloty", "Baht", "Rand", "Dinar", "Dirham", "Riyal", "Shekel|Nuevo séquel", "Córdoba", "Lempira", "Balboa"],
    t5: ["Florín|Forinto", "Leu", "Lev", "Grivna|Hryvnia", "Ringgit", "Dong", "Naira", "Chelín", "Birr", "Kwanza"],
    t6: ["Ariary", "Ouguiya", "Pula", "Lilangeni", "Loti", "Nakfa", "Ngultrum", "Kip", "Riel", "Tugrik", "Somoni", "Manat", "Lari", "Dram"]
  },

  // ==========================================================================
  // CIENCIA Y NATURALEZA
  // ==========================================================================
  {
    id: "cie_elementos_quimicos",
    category: "Ciencia y Naturaleza",
    prompt: "Un elemento de la tabla periódica",
    hint: "Hay 118 elementos desde el Hidrógeno hasta el Oganesón",
    t1: ["Oxígeno", "Hidrógeno", "Carbono", "Oro", "Hierro", "Plata"],
    t2: ["Helio", "Nitrógeno", "Cobre", "Aluminio", "Calcio", "Sodio", "Cloro", "Mercurio", "Plomo", "Uranio"],
    t3: ["Litio", "Potasio", "Magnesio", "Zinc|Cinc", "Estaño", "Níquel", "Platino", "Titanio", "Silicio", "Fósforo", "Azufre", "Flúor", "Yodo", "Neón", "Argón"],
    t4: ["Cobalto", "Cromo", "Manganeso", "Tungsteno|Wolframio", "Arsénico", "Bromo", "Kriptón", "Xenón", "Radón", "Radio", "Plutonio", "Torio", "Cesio", "Bario", "Berilio", "Boro"],
    t5: ["Galio", "Germanio", "Selenio", "Rubidio", "Estroncio", "Circonio", "Molibdeno", "Paladio", "Cadmio", "Indio", "Antimonio", "Telurio", "Iridio", "Osmio", "Bismuto", "Polonio", "Ástato", "Francio"],
    t6: ["Praseodimio", "Neodimio", "Prometio", "Samario", "Europio", "Gadolinio", "Terbio", "Disprosio", "Holmio", "Erbio", "Tulio", "Iterbio", "Lutecio", "Hafnio", "Tántalo", "Renio", "Tecnecio", "Rutenio", "Rodio", " Californio", "Einstenio", "Mendelevio", "Oganesón", "Teneso", "Moscovio"]
  },
  {
    id: "cie_mamiferos_marinos",
    category: "Ciencia y Naturaleza",
    prompt: "Un mamífero marino o acuático",
    hint: "Ojo: los tiburones y peces no son mamíferos",
    t1: ["Ballena|Ballena azul|Ballena franca", "Delfín", "Foca", "Orca"],
    t2: ["Lobo marino|León marino", "Morsa", "Manatí", "Nutria|Nutria marina"],
    t3: ["Cachalote", "Narval", "Beluga", "Ballena jorobada|Yubarta", "Elefante marino"],
    t4: ["Marsopa", "Vaquita marina", "Dugongo", "Oso polar", "Delfín rosado|Tonina"],
    t5: ["Rorcual|Rorcual común", "Calderón|Ballena piloto", "Foca leopardo", "Foca de Weddell", "Delfín nariz de botella"],
    t6: ["Zifio|Zifio de Cuvier", "Foca cangrejera", "Foca monje", "Delfín de Commerson|Tonina overa", "Baiji", "Inia"]
  },
  {
    id: "cie_aves_no_vuelan",
    category: "Ciencia y Naturaleza",
    prompt: "Un ave que NO puede volar",
    hint: "Incluye aves actuales o extintas famosas",
    t1: ["Pingüino|Pingüino emperador", "Avestruz"],
    t2: ["Gallina|Pollo", "Kiwi", "Dodo"],
    t3: ["Ñandú", "Emú", "Casuario"],
    t4: ["Pato doméstico", "Pingüino de Humboldt", "Pingüino de Magallanes", "Pingüino rey", "Moa"],
    t5: ["Kakapo", "Cormorán de las Galápagos|Cormorán no volador", "Takahe"],
    t6: ["Tinamú", "Rascón de la isla Inaccessible", "Kagu", "Pato vapor", "Pájaro elefante", "Alca gigante", "macá tobiano"]
  },
  {
    id: "cie_huesos_humanos",
    category: "Ciencia y Naturaleza",
    prompt: "Un hueso del cuerpo humano",
    hint: "El esqueleto adulto tiene 206 huesos",
    t1: ["Fémur", "Cráneo", "Costilla", "Tibia", "Húmero", "Columna|Vértebra"],
    t2: ["Radio", "Cúbito", "Peroné", "Clavícula", "Rótula", "Pelvis|Cadera", "Mandíbula", "Esternón"],
    t3: ["Omóplato|Escápula", "Sacro", "Coxis|Cóccix", "Falange", "Carpo", "Metacarpo", "Tarso", "Metatarso"],
    t4: ["Estribo", "Yunque", "Martillo", "Frontal", "Parietal", "Temporal", "Occipital", "Maxilar", "Pómulo|Cigomático|Malar"],
    t5: ["Calcáneo", "Astrágalo", "Escafoides", "Semilunar", "Piramidal", "Pisiforme", "Trapecio", "Trapezoide", "Hueso grande", "Ganchoso"],
    t6: ["Hioides", "Esfenoides", "Etmoides", "Vómer", "Cornete nasal", "Unguis|Lagrimal", "Palatino", "Cuboides", "Navicular", "Cuneiforme", "Sesamoideo"]
  },
  {
    id: "cie_organos_cuerpo",
    category: "Ciencia y Naturaleza",
    prompt: "Un órgano del cuerpo humano",
    hint: "Interno o externo",
    t1: ["Corazón", "Cerebro", "Pulmón|Pulmones", "Estómago", "Hígado"],
    t2: ["Riñón|Riñones", "Piel", "Intestino|Intestino delgado|Intestino grueso", "Ojo|Ojos", "Páncreas", "Lengua"],
    t3: ["Bazo", "Vejiga", "Esófago", "Tráquea", "Apéndice", "Vesícula biliar|Vesícula", "Útero", "Ovario"],
    t4: ["Tiroides", "Faringe", "Laringe", "Diafragma", "Duodeno", "Colon", "Próstata", "Médula espinal", "Oído"],
    t5: ["Timo", "Hipófisis|Pituitaria", "Hipotálamo", "Glándula suprarrenal|Suprarrenales", "Epiglotis", "Córnea", "Retina"],
    t6: ["Glándula pineal|Epífisis", "Paratiroides", "Mesenterio", "Íleon", "Yeyuno", "Ciego", "Uréter", "Trompa de Falopio", "Epidídimo"]
  },
  {
    id: "cie_planetas_y_lunas",
    category: "Ciencia y Naturaleza",
    prompt: "Un planeta, planeta enano o luna del Sistema Solar",
    hint: "Más allá de los 8 planetas clásicos hay decenas de lunas con nombre",
    t1: ["Tierra", "Marte", "Júpiter", "Saturno", "Luna"],
    t2: ["Venus", "Mercurio", "Urano", "Neptuno", "Plutón"],
    t3: ["Europa", "Titán", "Ío", "Ganímedes", "Calisto", "Ceres"],
    t4: ["Encélado", "Tritón", "Fobos", "Deimos", "Caronte", "Eris"],
    t5: ["Haumea", "Makemake", "Sedna", "Mimas", "Rea", "Dione", "Tetis", "Jápeto", "Miranda", "Ariel", "Umbriel", "Titania", "Oberón"],
    t6: ["Hiperión", "Febe", "Amaltea", "Himalia", "Nereida", "Proteo", "Nix", "Hidra", "Estigia", "Cerbero", "Quaoar", "Orcus", "Gonggong"]
  },
  {
    id: "cie_dinosaurios",
    category: "Ciencia y Naturaleza",
    prompt: "Un género de dinosaurio",
    hint: "Terópodos, saurópodos, ceratópsidos, etc.",
    t1: ["Tiranosaurio|Tyrannosaurus|T-Rex", "Velociraptor", "Triceratops"],
    t2: ["Braquiosaurio|Brachiosaurus", "Estegosaurio|Stegosaurus", "Espinosaurio|Spinosaurus", "Diplodocus", "Brontosaurio|Brontosaurus"],
    t3: ["Argentinosaurio|Argentinosaurus", "Carnotauro|Carnotaurus", "Alosaurio|Allosaurus", "Anquilosaurio|Ankylosaurus", "Iguanodonte|Iguanodon", "Parasaurolophus", "Giganotosaurio|Giganotosaurus"],
    t4: ["Pachycephalosaurus|Paquicefalosaurio", "Dilophosaurus|Dilofosaurio", "Gallimimus", "Compsognathus", "Deinonychus", "Apatosaurio|Apatosaurus", "Baryonyx", "Therizinosaurus"],
    t5: ["Patagotitan", "Amargasaurus", "Carcharodontosaurus", "Utahraptor", "Oviraptor", "Corythosaurus", "Styracosaurus", "Protoceratops", "Maiasaura", "Archaeopteryx"],
    t6: ["Microraptor", "Yi qi", "Herrerasaurus", "Eoraptor", "Coelophysis", "Ceratosaurus", "Acrocanthosaurus", "Mapusaurus", "Saltasaurus", "Dreadnoughtus", "Muttaburrasaurus", "Kentrosaurus"]
  },
  {
    id: "cie_insectos",
    category: "Ciencia y Naturaleza",
    prompt: "Un insecto (Recuerda: las arañas son arácnidos, no insectos)",
    hint: "Tienen 6 patas y tres partes del cuerpo",
    t1: ["Hormiga", "Abeja", "Mosca", "Mosquito", "Mariposa"],
    t2: ["Cucaracha", "Escarabajo", "Grillo", "Saltamontes|Langosta", "Avispa", "Mariquita|Vaquita de San Antonio"],
    t3: ["Libélula", "Mantis|Mantis religiosa|Mamboretá", "Polilla", "Piojo", "Pulga", "Termita", "Cigarra|Chicharra", "Luciérnaga|Bicho de luz"],
    t4: ["Abejorro", "Tábano", "Chinche", "Vinchuca", "Insecto palo|Bicho palo", "Tijereta", "Cascarudo", "Gorgojo", "Alguacil"],
    t5: ["Crisopa", "Efímera", "Pececillo de plata|Lepisma", "Insecto hoja", "Escarabajo pelotero", "Escarabajo rinoceronte", "Escarabajo hércules", "Moscardón"],
    t6: [" ciervo volante|Lucánido", "Chinche acuática|Belostomatidae", "Zapatero|Gerris", "Moscas escorpión|Mecóptero", "Fásmido", "Tricóptero", "Megalóptero", " Mantispidae"]
  },
  {
    id: "cie_constelaciones",
    category: "Ciencia y Naturaleza",
    prompt: "El nombre de una constelación astronómica",
    hint: "La UAI reconoce 88 constelaciones oficiales",
    t1: ["Orión", "Osa Mayor", "Osa Menor", "Cruz del Sur"],
    t2: ["Tauro", "Leo", "Escorpio|Escorpión", "Géminis", "Acuario", "Piscis", "Aries", "Virgo", "Libra", "Sagitario", "Capricornio", "Cáncer"],
    t3: ["Casiopea", "Andrómeda", "Pegaso", "Centauro", "Can Mayor", "Cisne|Cygnus", "Lira|Lyra"],
    t4: ["Perseo", "Hércules", "Boyero|Bootes", "Águila|Aquila", "Auriga|Cochero", "Hidra", "Draco|Dragón", "Can Menor", "Orión"],
    t5: ["Carina|Quilla", "Vela", "Puppis|Popa", "Fénix", "Eridano", "Cefeo", "Ballena|Cetus", "Ofiuco|Serpentario", "Corvus|Cuervo"],
    t6: ["Camaleón", "Tucán", "Pavo", "Grulla", "Reloj|Horologium", "Telescopio", "Microscopio", "Brújula|Pyxis", "Sextante", "Octante", "Mesa|Mensa", "Cabellera de Berenice", "Lebreles|Canes Venatici", "Lince", "Lagarto|Lacerta", "Zorra|Vulpecula"]
  },
  {
    id: "cie_arboles",
    category: "Ciencia y Naturaleza",
    prompt: "Una especie o tipo de árbol",
    hint: "Frutales, forestales o autóctonos",
    t1: ["Pino", "Roble", "Manzano", "Palmera"],
    t2: ["Eucalipto", "Sauce|Sauce llorón", "Olivo", "Naranjo", "Limonero", "Cerezo", "Álamo", "Ciprés"],
    t3: ["Ceibo", "Jacarandá", "Ombu|Ombú", "Secuoya", "Abeto", "Cedro", "Castaño", "Nogal", "Almendro", "Higuera", "Algarrobo", "Fresno"],
    t4: ["Araucaria|Pehuén", "Quebracho", "Lapacho", "Palo borracho", "Baobab", "Arce", "Abedul", "Haya", "Olmo", "Encina", "Acacia", "Tilo", "Plátano de sombra"],
    t5: ["Arrayán", "Alerce", "Lenga", "Coihue", "Ñire", "Ginkgo biloba|Ginkgo", "Magnolio", "Tejo", "Alcornoque", "Madroño", "Drago", "Ceiba", "Ahuehuete", "Guayacán"],
    t6: ["Socotra Dragon|Árbol sangre de dragón", "Maitén", "Radal", "Ciprés de la cordillera", "Palo santo", "Chañar", "Tala", "Espinillo", "Curupí", "Ibirá Pitá", "Kauri", "Jabuticaba"]
  },

  // ==========================================================================
  // GASTRONOMÍA Y COMIDA
  // ==========================================================================
  {
    id: "gas_frutas",
    category: "Gastronomía",
    prompt: "Una fruta",
    hint: "Más allá de las de todos los días hay cientos de frutas tropicales y del bosque",
    t1: ["Manzana", "Banana|Plátano", "Naranja", "Frutilla|Fresa"],
    t2: ["Pera", "Uva", "Limón", "Durazno|Melocotón", "Sandía", "Melón", "Ananá|Piña", "Mango", "Mandarina", "Kiwi"],
    t3: ["Cereza", "Ciruela", "Arándano", "Frambuesa", "Mora", "Coco", "Papaya|Mamón", "Palta|Aguacate", "Pomelo|Toronja", "Damasco|Albaricoque", "Higo"],
    t4: ["Granada", "Maracuyá|Fruta de la pasión", "Guayaba", "Lima", "Membrillo", "Níspero", "Caqui|Persimón", "Chirimoya", "Tuna|Higo chumbo", "Dátil"],
    t5: ["Pitahaya|Fruta del dragón", "Lichi", "Carambola|Fruta estrella", "Grosella", "Zarzamora", "Kumquat|Quinoto", "Tamarindo", "Guanábana", "Mamey", "Zapote"],
    t6: ["Rambután", "Mangostán", "Durián", "Yaca|Jackfruit", "Lúcuma", "Feijoa|Guayabo del Brasil", "Uchuva|Physalis|Aguaymanto", "Açaí", "Curuba", "Borojó", "Pitanga|Ñangapirí", "Calafate", "Rosa mosqueta"]
  },
  {
    id: "gas_quesos",
    category: "Gastronomía",
    prompt: "Un tipo o variedad de queso",
    hint: "Italiano, francés, español, argentino, mexicano, etc.",
    t1: ["Mozzarella|Muzzarella", "Cheddar", "Roquefort|Queso azul", "Parmesano|Parmigiano Reggiano"],
    t2: ["Gouda", "Brie", "Provolone|Provoleta", "Gruyere|Gruyère", "Cremoso|Cuartirolo", "Ricota|Ricotta", "Queso crema|Philadelphia", "Manchego"],
    t3: ["Camembert", "Emmental", "Edam|Queso bola", "Feta", "Fontina", "Reggianito", "Sardo", "Pategrás|Queso Mar del Plata", "Cabra|Queso de cabra", "Mascarpone", "Oaxaca|Quesillo"],
    t4: ["Gorgonzola", "Burrata", "Pecorino", "Cabrales", "Idiazábal", "Tetilla", "Mahón", "Provola", "Caciocavallo", "Cottage", "Panela", "Cotija", "Queso llanero"],
    t5: ["Stilton", "Raclette", "Comté", "Reblochon", "Morbier", "Torta del Casar", "Zamorano", "Roncal", "Halloumi", "Paneer", "kashkaval", "Asadero", "Chihuahua"],
    t6: ["Casu marzu", "Époisses", "Mimolette", "Pont-l'Évêque", "Valdeón", "Garrotxa", "Majorero", "Afuega'l pitu", "Taleggio", "Asiago", "Grana Padano", "Brunost", "Limburger"]
  },
  {
    id: "gas_pastas",
    category: "Gastronomía",
    prompt: "Un tipo de pasta (corta, larga o rellena)",
    hint: "En español o su nombre tradicional italiano",
    t1: ["Espagueti|Spaghetti", "Ravioles|Ravioli", "Tallarines|Fettuccine", "Ñoquis|Gnocchi", "Fideos", "Macarrones|Macaroni"],
    t2: ["Lasaña|Lasagna", "Canelones|Cannelloni", "Sorrentinos", "Penne|Mostacholes", "Tirabuzón|Fusilli", "Moñitos|Farfalle"],
    t3: ["Capeletis|Cappelletti", "Tortellini", "Tagliatelle", "Cintas", "Rigatoni", "Agnolotti", "Coditos", "Cabello de ángel", "Dedalitos"],
    t4: ["Bucantini|Bucatini", "Linguine", "Pappardelle", "Orecchiette", "Tortelloni", "Panzotti", "Malfatti", "Lasagnettes", "Municiones"],
    t5: ["Cavatappi", "Conchiglioni", "Paccheri", "Ziti", "Ditalini", "Orzo|Risoni", "Vermicelli", "Capellini", "Fagottini", "Mezzelune"],
    t6: ["Trofie", "Strozzapreti", "Cavatelli", "Pici", "Casarecce", "Gemelli", "Radiatori", "Campanelle", "Culurgiones", "Fregola", "Malloreddus"]
  },
  {
    id: "gas_especias_hierbas",
    category: "Gastronomía",
    prompt: "Una especia o hierba aromática usada en la cocina",
    hint: "Hojas, semillas, cortezas o raíces aromáticas",
    t1: ["Pimienta|Pimienta negra", "Orégano", "Perejil", "Albahaca", "Canela", "Ajo en polvo"],
    t2: ["Comino", "Romero", "Tomillo", "Laurel", "Pimentón|Paprika", "Vainilla", "Menta|Hierbabuena", "Cilantro|Coriandro", "Jengibre", "Nuez moscada"],
    t3: ["Cúrcuma", "Azafrán", "Clavo de olor|Clavo", "Anís|Anís estrellado", "Eneldo", "Salvia", "Cebollín|Ciboulette", "Estragón", "Curry", "Ají molido|Cayena"],
    t4: ["Cardamomo", "Mostaza en grano", "Hinojo", "Mejorana", "Fenogreco|Alholva", "Semillas de amapola", "Sésamo|Ajonjolí", "Pimienta de Jamaica", "Wasabi"],
    t5: ["Zumaque|Sumac", "Alcaravea", "Enhebro|Bayas de enebro", "Macis", "Galanga", "Hierba limón|Lemongrass", "Epazote", "Achiote|Bija", "Huacatay"],
    t6: ["Asafétida", "Nigella|Kalinji", "Granos del paraíso", "Pimienta de Sichuan", "Hoja santa", "Muña", "Ruda", "Ajedrea", "Hissopo|Hisopo", "Angélica", "Filé"]
  },
  {
    id: "gas_bebidas_alcoholicas",
    category: "Gastronomía",
    prompt: "Una bebida alcohólica o licor",
    hint: "Fermentados, destilados o aperitivos",
    t1: ["Cerveza", "Vino|Vino tinto|Vino blanco", "Fernet", "Whisky|Whiskey", "Vodka"],
    t2: ["Ron", "Tequila", "Gin|Ginebra", "Champagne|Champán|Espumante", "Sidra", "Campari", "Baileys"],
    t3: ["Mezcal", "Pisco", "Vermut|Vermouth", "Gancia", "Cachaça|Cachaza", "Sake", "Jägermeister", "Coñac|Cognac", "Brandy", "Anís", "Licor de café|Tía María|Kahlúa"],
    t4: ["Absenta|Ajenjo", "Grappa|Grapa", "Limoncello", "Ouzo", "Amaretto", "Cointreau|Triple Sec", "Hesperidina", "Cynar", "Aperol", "Chicha", "Hidromiel", "Pulque"],
    t5: ["Soju", "Pacharán", "Orujo", "Singani", "Caña", "Ginebra Llave", "Bols", "Chartreuse", "Benedictine", "Frangelico", "Sambuca", "Drambuie", "Curacao"],
    t6: ["Aquavit|Akvavit", "Raki", "Arak", "Brennivín", "Slivovitz", "Pálinka", "Baijiu", "Sotol", "Bacanora", "Raicilla", "Cocuy", "Guaro", "Mamajuana", "Kummel"]
  },

  // ==========================================================================
  // CULTURA, ARTE, MÚSICA Y CINE
  // ==========================================================================
  {
    id: "art_instrumentos",
    category: "Arte y Cultura",
    prompt: "Un instrumento musical",
    hint: "Cuerda, viento, percusión o electrónico",
    t1: ["Guitarra", "Piano", "Batería", "Violín", "Flauta"],
    t2: ["Bajo", "Saxofón|Saxo", "Trompeta", "Arpa", "Acordeón", "Ukelele", "Tambor", "Teclado"],
    t3: ["Violonchelo|Cello", "Clarinete", "Trombón", "Armónica", "Charango", "Bombo|Bombo legüero", "Pandereta", "Xilófono", "Maracas", "Triángulo", "Gaita", "Órgano"],
    t4: ["Contrabajo", "Viola", "Oboe", "Fagot", "Tuba", "Bandoneón", "Banjo", "Mandolina", "Laúd", "Cajón peruano|Cajón", "Bongó", "Congas", "Timbal", "Platillos", "Quena", "Sikus|Zampoña"],
    t5: ["Corno francés|Trompa", "Piccolo|Flautín", "Clave|Clavecín", "Sitar", "Didgeridoo", "Kalimba", "Ocarina", "Theremín|Theremin", "Marimba", "Vibráfono", "Castañuelas", "Cuatro venezolano|Cuatro", "Güiro", "Cencerro"],
    t6: ["Zanfona|Hurdy-gurdy", "Contrafagot", "Corno inglés", "Ondas Martenot", "Armónica de cristal", "Guzheng", "Erhu", "Shamisen", "Koto", "Balalaika", "Bouzouki", "Duduk", "Nyckelharpa", "Hang|Handpan", "Berimbau", "Erke", "Trutruca"]
  },
  {
    id: "art_pintores",
    category: "Arte y Cultura",
    prompt: "Un pintor o pintora célebre de la historia",
    hint: "De cualquier época o movimiento artístico",
    t1: ["Picasso|Pablo Picasso", "Van Gogh|Vincent van Gogh", "Da Vinci|Leonardo da Vinci", "Dalí|Salvador Dalí", "Frida Kahlo"],
    t2: ["Miguel Ángel", "Monet|Claude Monet", "Velázquez|Diego Velázquez", "Goya|Francisco de Goya", "Rembrandt", "Andy Warhol"],
    t3: ["Rafael|Rafael Sanzio", "Botticelli|Sandro Botticelli", "Munch|Edvard Munch", "Klimt|Gustav Klimt", "Cézanne|Paul Cézanne", "Renoir", "Matisse", "Miró|Joan Miró", "Botero|Fernando Botero"],
    t4: ["Caravaggio", "El Bosco|Hieronymus Bosch", "El Greco", "Kandinsky", "Magritte|René Magritte", "Pollock|Jackson Pollock", "Vermeer|Johannes Vermeer", "Degas", "Gauguin", "Diego Rivera", "Sorolla|Joaquín Sorolla"],
    t5: ["Basquiat", "Hopper|Edward Hopper", "Turner", "Delacroix", "Rubens", "Tiziano", "Tintoretto", "Brueghel", "Durero|Albrecht Dürer", "Modigliani", "Chagall", "Rothko", "Mondrian", "Berni|Antonio Berni", "Xul Solar", "Benito Quinquela Martín"],
    t6: ["Remedios Varo", "Leonora Carrington", "Tamara de Lempicka", "Artemisia Gentileschi", "Hokusai", "Beksinski", "Siqueiros", "Orozco", "Wifredo Lam", "Roberto Matta", "Joaquín Torres García", "Cándido López", "Pettoruti", "Arcimboldo"]
  },
  {
    id: "art_escritores_hispanos",
    category: "Arte y Cultura",
    prompt: "Un escritor o escritora en lengua española",
    hint: "Novelistas, poetas o cuentistas de España y Latinoamérica",
    t1: ["Cervantes|Miguel de Cervantes", "Gabriel García Márquez|García Márquez", "Jorge Luis Borges|Borges", "Julio Cortázar|Cortázar", "Pablo Neruda|Neruda"],
    t2: ["Isabel Allende", "Mario Vargas Llosa|Vargas Llosa", "Federico García Lorca|Lorca", "Roberto Bolaño", "Ernesto Sabato|Sábato", "Mario Benedetti"],
    t3: ["Octavio Paz", "Juan Rulfo", "Carlos Fuentes", "Eduardo Galeano", "Horacio Quiroga", "Adolfo Bioy Casares", "Alfonsina Storni", "Gabriela Mistral", "Rubén Darío", "Lope de Vega", "Quevedo", "Góngora"],
    t4: ["Alejandra Pizarnik", "Silvina Ocampo", "Ricardo Piglia", "Osvaldo Soriano", "Roberto Arlt", "César Vallejo", "José Martí", "Benito Pérez Galdós", "Unamuno|Miguel de Unamuno", "Antonio Machado", "Bécquer", "Carlos Ruiz Zafón", "Arturo Pérez-Reverte"],
    t5: ["Mariana Enríquez", "Samanta Schweblin", "Claudia Piñeiro", "César Aira", "Juan José Saer", "Manuel Puig", "Leopoldo Lugones", "José Hernández", "Rómulo Gallegos", "Miguel Ángel Asturias", "Augusto Roa Bastos", "Juan Carlos Onetti", "Elena Poniatowska", "Rosario Castellanos", "Clarín"],
    t6: ["Sor Juana Inés de la Cruz", "Felisberto Hernández", "José Lezama Lima", "Alejo Carpentier", "Guillermo Cabrera Infante", "Virgilio Piñera", "Macedonio Fernández", "Oliverio Girondo", "Marosa di Giorgio", "Idea Vilariño", "Cristina Peri Rossi", "Hebé Uhart", "Sara Gallardo", "Nicanor Parra", "Vicente Huidobro"]
  },
  {
    id: "art_peliculas_oscar",
    category: "Arte y Cultura",
    prompt: "Una película ganadora del Óscar a Mejor Película (o Mejor Película Internacional)",
    hint: "Podés escribir el título en español o en su idioma original",
    t1: ["Titanic", "El Padrino|The Godfather", "El Señor de los Anillos|El retorno del rey", "Oppenheimer", "Parásitos|Parasite"],
    t2: ["Forrest Gump", "Gladiador|Gladiator", "El secreto de sus ojos", "La historia oficial", "Rocky", "Corazón valiente|Braveheart", "Todo en todas partes al mismo tiempo|Everything Everywhere All at Once"],
    t3: ["Casablanca", "Ben-Hur", "La lista de Schindler|Schindler's List", "Silencio de los inocentes|El silencio de los corderos", "Belleza americana|American Beauty", "Chicago", "Los infiltrados|The Departed", "Sin lugar para los débiles|No Country for Old Men", "Quisiera ser millonario|Slumdog Millionaire", "Birdman", "Green Book", "Roma"],
    t4: ["Una mente brillante|A Beautiful Mind", "Million Dollar Baby", "El discurso del rey", "Argo", "12 años de esclavitud", "Spotlight|En primera plana", "Moonlight", "La forma del agua|The Shape of Water", "Nomadland", "CODA", "Anora", "Mar adentro", "Todo sobre mi madre", "Una mujer fantástica"],
    t5: ["Amadeus", "Platoon|Pelotón", "Danza con lobos|Bailando con lobos", "Los imperdonables|Unforgiven", "El paciente inglés", "Shakespeare apasionado", "Crash|Vidas cruzadas", "Vivir al límite|The Hurt Locker", "El artista|The Artist", "Cinema Paradiso", "La vida es bella", "El laberinto del fauno"],
    t6: ["Alas|Wings", "Lo que el viento se llevó", "Rebecca", "Eva al desnudo|All About Eve", "El puente sobre el río Kwai", "Lawrence de Arabia", "La novicia rebelde|Sonrisas y lágrimas", "Cowboy de medianoche", "Contacto en Francia", "El golpe|The Sting", "Atrapado sin salida|Alguien voló sobre el nido del cuco", "Annie Hall", "El francotirador|The Deer Hunter", "Kramer vs. Kramer", "Carrozas de fuego", "Gandhi", "Volver a empezar"]
  },
  {
    id: "art_dioses_mitologia",
    category: "Arte y Cultura",
    prompt: "Un dios o diosa de cualquier mitología antigua (griega, romana, nórdica, egipcia, azteca, etc.)",
    hint: "Olímpicos, Aesir, egipcios, precolombinos...",
    t1: ["Zeus", "Thor", "Poseidón", "Hades", "Afrodita", "Atenea", "Loki", "Odín"],
    t2: ["Ares", "Apolo", "Artemisa", "Hermes", "Hera", "Ra", "Anubis", "Osiris", "Isis", "Júpiter", "Venus", "Marte", "Neptuno"],
    t3: ["Hefesto", "Dioniso|Baco", "Deméter", "Hestia", "Perséfone", "Freya|Freyja", "Horus", "Set|Seth", "Quetzalcóatl", "Inti", "Pachamama"],
    t4: ["Cronos|Saturno", "Urano", "Gea", "Hécate", "Némesis", "Nike|Niké", "Eros|Cupido", "Morfeo", "Tánatos", "Hipnos", "Baldur", "Tyr", "Heimdall", "Thoth|Tot", "Bastet", "Sobek", "Tláloc", "Huitzilopochtli", "Viracocha"],
    t5: ["Pan", "Iris", "Eolo", "Asclepio", "Higea", "Eris", "Freyr", "Frigg", "Hel|Hela", "Skadi", "Njord", "Ptah", "Sekhmet", "Hathor", "Nut", "Geb", "Tezcatlipoca", "Xipe Tótec", "Chaac", "Kukulkán", "Mama Quilla"],
    t6: ["Enki", "Enlil", "Inanna|Ishtar", "Marduk", "Tiamat", "Ahura Mazda", "Mitra", "Kali", "Shiva", "Vishnú", "Brahma", "Ganesha", "Amaterasu", "Susanoo", "Tsukuyomi", "Dagda", "Morrigan", "Lugh", "Cernunnos", "Perún", "Veles", "Make-Make", "Ngenechén"]
  },
  {
    id: "art_videojuegos_clasicos",
    category: "Arte y Cultura",
    prompt: "Una franquicia o saga famosa de videojuegos",
    hint: "Consolas, PC o arcade",
    t1: ["Mario|Super Mario", "Minecraft", "GTA|Grand Theft Auto", "Pokémon|Pokemon", "FIFA|EA Sports FC", "Call of Duty"],
    t2: ["The Legend of Zelda|Zelda", "Sonic", "Fortnite", "League of Legends|LoL", "Counter-Strike", "Resident Evil", "Mortal Kombat", "Street Fighter", "Tetris", "Pac-Man"],
    t3: ["Final Fantasy", "God of War", "Halo", "The Sims|Los Sims", "Assassin's Creed", "Dark Souls", "Elden Ring", "World of Warcraft|Warcraft", "Doom", "Tomb Raider", "Metal Gear|Metal Gear Solid", "Red Dead Redemption", "Crash Bandicoot", "Age of Empires"],
    t4: ["Silent Hill", "Devil May Cry", "Monster Hunter", "Bioshock", "Fallout", "The Elder Scrolls|Skyrim", "Mass Effect", "Half-Life", "Portal", "Left 4 Dead", "Diablo", "StarCraft", "Civilization", "Metroid", "Kirby", "Donkey Kong", "Tekken", "Uncharted", "The Last of Us"],
    t5: ["Castlevania", "Mega Man", "Chrono Trigger|Chrono", "Dragon Quest", "Persona|Shin Megami Tensei", "Kingdom Hearts", "Fire Emblem", "Xenoblade", "Bayonetta", "Nier|NieR:Automata", "Hollow Knight", "Baldur's Gate", "Borderlands", "Far Cry", "Dishonored", "Hitman", "Max Payne", "Prince of Persia", "Rayman", "Spyro"],
    t6: ["Monkey Island", "Grim Fandango", "EarthBound|Mother", "F-Zero", "Star Fox", "Pikmin", "Advance Wars", "Golden Sun", "Suikoden", "Breath of Fire", "Shadow of the Colossus", "Jak and Daxter", "Sly Cooper", "Ratchet & Clank", "Legacy of Kain", "Deus Ex", "System Shock", "Thief", "Myst", "Command & Conquer", "Worms"]
  },

  // ==========================================================================
  // DEPORTES Y JUEGOS
  // ==========================================================================
  {
    id: "dep_olimpicos",
    category: "Deportes",
    prompt: "Un deporte olímpico (de verano o de invierno)",
    hint: "Evitá el fútbol o el básquet para sumergirte más profundo",
    t1: ["Fútbol", "Básquet|Baloncesto", "Tenis", "Natación", "Atletismo", "Vóley|Voleibol"],
    t2: ["Boxeo", "Gimnasia|Gimnasia artística", "Ciclismo", "Hockey|Hockey sobre césped", "Handball|Balonmano", "Rugby|Rugby 7", "Judo", "Taekwondo"],
    t3: ["Esgrima", "Remo", "Vela", "Tiro con arco", "Halterofilia|Levantamiento de pesas", "Lucha|Lucha olímpica", "Tenis de mesa|Ping pong", "Bádminton", "Golf", "Surf", "Skateboarding", "Waterpolo", "Triatlón"],
    t4: ["Salto ornamental|Clavados", "Natación artística|Nado sincronizado", "Piragüismo|Canotaje", "Equitación|Hípica", "Pentatlón moderno", "Tiro deportivo", "Escalada deportiva", "BMX", "Patinaje artístico", "Hockey sobre hielo", "Esquí alpino", "Snowboard"],
    t5: ["Curling", "Bobsleigh", "Biatlón", "Patinaje de velocidad", "Salto de esquí", "Gimnasia rítmica", "Trampolín", "Aguas abiertas", "Marcha atlética", "Decatlón", "Heptatlón", "Ciclismo en pista|Keirin"],
    t6: ["Luge", "Skeleton", "Combinada nórdica", "Esquí acrobático", "Esquí de fondo", "Esquí de montaña", "Slalom en canoa", "Pelota vasca", "Roque", "Jeu de paume", "Lacrosse", "Flag football", "Squash", "Criquet"]
  },
  {
    id: "dep_campeones_mundiales_futbol",
    category: "Deportes",
    prompt: "Un club de fútbol que haya salido campeón de la Copa Libertadores o de la Champions League",
    hint: "Clubes de Sudamérica o de Europa campeones continentales",
    t1: ["Real Madrid", "Barcelona", "Boca Juniors|Boca", "River Plate|River"],
    t2: ["Milan|AC Milan", "Bayern Múnich|Bayern", "Liverpool", "Manchester United", "Inter de Milán|Inter", "Independiente", "Peñarol", "Nacional", "Flamengo", "Palmeiras"],
    t3: ["Juventus", "Chelsea", "Manchester City", "Ajax", "Benfica", "Porto|Oporto", "Estudiantes de La Plata|Estudiantes", "Racing Club|Racing", "San Lorenzo", "Vélez Sarsfield|Vélez", "Santos", "São Paulo|San Pablo", "Grêmio", "Cruzeiro", "Olimpia"],
    t4: ["Borussia Dortmund", "Marsella|Olympique de Marsella", "Feyenoord", "PSV Eindhoven", "Aston Villa", "Nottingham Forest", "Celtic", "Hamburgo", "Colo-Colo", "Atlético Nacional", "Internacional|Inter de Porto Alegre", "Corinthians", "Atlético Mineiro", "Vasco da Gama", "Fluminense", "Liga de Quito"],
    t5: ["Estrella Roja|Estrella Roja de Belgrado", "Steaua de Bucarest", "Argentinos Juniors", "Once Caldas", "Botafogo"],
    t6: ["Steaua Bucarest", "Estrella Roja"]
  },
  {
    id: "dep_piezas_o_terminos_ajedrez",
    category: "Deportes",
    prompt: "Una pieza, apertura o término oficial del ajedrez",
    hint: "Más allá de las 6 piezas básicas, pensá en reglas especiales o aperturas clásicas",
    t1: ["Rey", "Reina|Dama", "Torre", "Alfil", "Caballo", "Peón", "Jaque mate|Jaque"],
    t2: ["Enroque", "Tablas", "Gambito de dama", "Apertura española|Ruy López", "Defensa siciliana"],
    t3: ["Ahogado|Rey ahogado", "Peón al paso|Captura al paso", "Coronación|Promoción", "Gambito de rey", "Defensa francesa", "Defensa Caro-Kann", "Mate del pastor", "Mate del loco"],
    t4: ["Zugzwang", "Fianchetto", "Horquilla|Doble", "Clavada", "Rayos X", "Enfilada", "Defensa india de rey", "Defensa Nimzoindia", "Apertura italiana", "Apertura inglesa", "Gambito Evans"],
    t5: ["Zeitnot", "Zwischenzug|Jugada intermedia", "Defensa Grünfeld", "Defensa Alekhine", "Defensa Pirc", "Defensa escandinava", "Defensa holandesa", "Gambito Benko", "Sistema Londres", "Ataque indio de rey", "Mate de la coz", "Mate de Legal"],
    t6: ["Apertura Orangután|Sokolsky", "Apertura Bird", "Gambito Letón", "Gambito Englund", "Gambito Stafford", "Defensa Petrov", "Defensa Philidor", "Defensa Benoni", "Mate de Boden", "Mate de Anastasia", "Mate de Epaulette", "Triangulación", "Oposición", "Fortaleza"]
  },

  // ==========================================================================
  // HISTORIA Y SOCIEDAD
  // ==========================================================================
  {
    id: "his_civilizaciones_antiguas",
    category: "Historia",
    prompt: "Una civilización, pueblo o imperio de la Antigüedad o época precolombina",
    hint: "De América, Mesopotamia, Mediterráneo, Asia o África",
    t1: ["Egipcios|Antiguo Egipto", "Romanos|Imperio Romano", "Griegos|Antigua Grecia", "Mayas", "Aztecas|Mexicas", "Incas"],
    t2: ["Vikingos|Nórdicos", "Persas|Imperio Persa", "Espartanos|Esparta", "Celtas", "Babilonios|Babilonia", "Sumerios", "Chinos|Dinastía Han|Dinastía Qin", "Fenicios"],
    t3: ["Macedonios|Macedonia", "Cartagineses|Cartago", "Asirios|Asiria", "Olmecas", "Mapuches", "Guaraníes", "Tehuelches", "Atenienses|Atenas", "Hebreos", "Mongoles|Imperio Mongol", "Bizantinos|Imperio Bizantino"],
    t4: ["Hititas", "Minoicos", "Micénicos", "Etruscos", "Godos|Visigodos|Ostrogodos", "Hunos", "Toltecas", "Zapotecas", "Mixtecas", "Teotihuacanos", "Nazca", "Moche|Mochica", "Tiahuanaco|Tiwanaku", "Chibchas|Muiscas", "Diaguitas", "Quechuas", "Aimaras"],
    t5: ["Acadios", "Elamitas", "Medos", "Lidios", "Frigios", "Tracios", "Escitas", "Partos", "Sasánidas", "Nubios|Reino de Kush", "Aksum|Axum", "Chavín", "Wari|Huari", "Chimú", "Caral", "Taironas", "Quimbayas", "Comechingones", "Huarpes", "Selknam|Onas", "Yámanas"],
    t6: ["Urartu", "Mitanni", "Hicsos", "Pueblos del Mar", "Nabateos", "Palmira", "Bactriana", "Sogdiana", "Jemer|Imperio Jemer", "Srivijaya", "Champa", "Cahokia|Misisipianos", "Anasazi", "Celtíberos", "Tartesos", "Íberos", "Garamantes", "reino de Saba"]
  },
  {
    id: "his_maravillas_mundo",
    category: "Historia",
    prompt: "Una de las 7 Maravillas del Mundo (Antiguo o Moderno)",
    hint: "Valen tanto las 7 clásicas de la antigüedad como las 7 nuevas",
    t1: ["Pirámide de Guiza|Gran Pirámide de Guiza|Pirámides de Egipto", "Muralla China|Gran Muralla China", "Machu Picchu", "Coliseo de Roma|Coliseo", "Cristo Redentor"],
    t2: ["Chichén Itzá", "Taj Mahal", "Petra", "Faro de Alejandría", "Coloso de Rodas"],
    t3: ["Jardines Colgantes de Babilonia", "Estatua de Zeus en Olimpia"],
    t4: ["Templo de Artemisa en Éfeso|Templo de Artemisa", "Mausoleo de Halicarnaso"]
  },
  {
    id: "his_inventos",
    category: "Historia",
    prompt: "Un invento que cambió la historia de la humanidad",
    hint: "Desde la prehistoria hasta el siglo XX",
    t1: ["Rueda", "Internet", "Teléfono", "Imprenta", "Electricidad|Bombilla|Lamparita", "Fuego"],
    t2: ["Automóvil|Auto", "Avión", "Computadora|Ordenador", "Televisión", "Radio", "Vacuna", "Penicilina|Antibiótico", "Máquina de vapor"],
    t3: ["Brújula", "Pólvora", "Papel", "Escritura", "Agricultura", "Reloj", "Telescopio", "Microscopio", "Ferrocarril|Tren", "Cámara fotográfica|Fotografía", "Telégrafo"],
    t4: ["Transistor", "Arado", "Vela de barco", "Acueducto", "Hormigón|Concreto", "Vidrio", "Lentes|Anteojos", "Anestesia", "Rayos X", "Pasteurización", "Refrigerador|Heladera", "Motor de combustión interna", "Dinamita"],
    t5: ["Astrolabio", "Sextante", "Estribo", "Molino de viento", "Telar mecánico", "Código Morse", "Fonógrafo", "Cinematógrafo", "Radar", "Láser", "Fibra óptica", "Microprocesador", "Batería eléctrica|Pila de Volta", "Birome|Bolígrafo"],
    t6: ["Tornillo de Arquímedes", "Mecanismo de Anticitera", "Fuego griego", "Sismógrafo", "Ábaco", "Regla de cálculo", "Máquina analítica", "Telar de Jacquard", "Cronómetro marino", "Válvula termoiónica", "Proceso Haber-Bosch", "Contenedor marítimo", "Bypass coronario", "Huella dactilar|Sistema dactiloscópico"]
  },

  // ==========================================================================
  // LENGUA, PALABRAS Y VIDA COTIDIANA
  // ==========================================================================
  {
    id: "len_palindromos",
    category: "Lengua y Curiosidades",
    prompt: "Una palabra en español que sea un palíndromo (se lee igual al derecho y al revés)",
    hint: "Debe tener al menos 3 letras (ej: OSO, NEUQUÉN, RECONOCER)",
    t1: ["Oso", "Neuquén", "Radar", "Reconocer"],
    t2: ["Ojo", "Oro", "Ala", "Ama", "Ana", "Menem", "Rallar", "Seres", "Somos"],
    t3: ["Anilina", "Arenera", "Oruro", "Kayak", "rotor|Rotor", "Sometemos", "Acá", "Allá"],
    t4: ["Aibofobia", "Narran", "Salas", "Sanas", "Sedes", "Solos", "Sus", "Non", "Pop", "Rajar", "Rapar", "Rayar"],
    t5: ["Aviva", "Aerea|Aérea", "Level", "Sagas", "Soos", "Arañara", "Atar a la rata"],
    t6: ["Amor a Roma", "Dábale arroz a la zorra el abad", "La ruta natural", "Se van sus naves", "Yo hago yoga hoy", "Amad a la dama", "Luz azul"]
  },
  {
    id: "len_colores",
    category: "Lengua y Curiosidades",
    prompt: "El nombre de un color o tonalidad en español",
    hint: "Cuanto más específico el matiz o pigmento, más metros bajas",
    t1: ["Rojo", "Azul", "Verde", "Amarillo", "Negro", "Blanco"],
    t2: ["Rosa|Rosado", "Violeta|Morado", "Naranja", "Gris", "Marrón|Café", "Celeste", "Turquesa", "Dorado", "Plateado"],
    t3: ["Lila", "Fucsia", "Bordó|Borgoña", "Beige", "Crema", "Cian", "Magenta", "Coral", "Salmón", "Aguamarina", "Índigo|Añil", "Ocre", "Terracota", "Púrpura", "Esmeralda"],
    t4: ["Carmesí", "Escarlata", "Granate", "Lavanda", "Malva", "Mostaza", "Oliva|Verde oliva", "Caqui", "Ámbar", "Marfil", "Perla", "Cobre", "Bronce", "Cobalto", "Ultramar", "Cian", "Durazno"],
    t5: ["Bermellón", "Cinabrio", "Chartreuse", "Siena", "Sepia", "Taupe|Topo", "Antracita", "Marengo", "Cerúleo", "Prusia|Azul de Prusia", "Viridián", "Jade", "Pistacho", "Menta", "Periwinkle|bígaro", "Amaranto", " Carmín"],
    t6: ["Zafiro", "Lapislázuli", "Vantablack", "Aureolina", "Gualdo", "Almagre", "Bistre", "Caput mortuum", "Gamboge|Guta", "Oropimente", "Sinople", "Gules", "Azur", "Sable", "Falu", "Celadón", "Glauco", "Livido", "Punzó"]
  },
  {
    id: "len_fobias",
    category: "Lengua y Curiosidades",
    prompt: "El nombre de una fobia (terminada en -fobia)",
    hint: "Por ejemplo: aracnofobia, claustrofobia...",
    t1: ["Aracnofobia", "Claustrofobia", "Acrofobia"],
    t2: ["Agorafobia", "Tripofobia", "Coulrofobia", "Hidrofobia|Aquafobia", "Aerofobia", "Nictofobia|Escotofobia"],
    t3: ["Talasofobia", "Hemofobia", "Necrofobia|Tanatofobia", "Cinofobia", "Entomofobia", "Ofidiofobia", "Misofobia|Germofobia", "Xenofobia", "Fotofobia"],
    t4: ["Amaxofobia", "Glosofobia", "Filofobia", "Ailurofobia", "Ornitofobia", "Apifobia", "Brontofobia|Astrafobia", "Pirofobia", "Hipopotomonstrosesquipedaliofobia", "Triscaidecafobia"],
    t5: ["Nomofobia", "Eisoptrofobia|Catoptrofobia", "Ergofobia", "Somnifobia|Hipnofobia", "Fobofobia", "Cromofobia", "Cronofobia", "Megalofobia", "Microfobia", "Submechanofobia", "Emetofobia"],
    t6: ["Anatidaefobia", "Aibofobia", "Koumpounofobia", "Turofobia", "Xantofobia", "Pogonofobia", "Omfalofobia", "Selenofobia", "Heliofobia", "Dendrofobia", "ritrofobia|Eritrofobia", "Ablutofobia", "Barofobia"]
  },
  {
    id: "len_objetos_escritorio",
    category: "Lengua y Curiosidades",
    prompt: "Un artículo de librería, papelería u oficina",
    hint: "Cosas que encontrás en una cartuchera o escritorio",
    t1: ["Lápiz", "Lapicera|Bolígrafo|Birome", "Goma de borrar|Goma|Borrador", "Regla", "Cuaderno", "Tijera"],
    t2: ["Sacapuntas", "Marcador|Fibrón|Resaltador", "Plasticola|Pegamento|Adhesivo", "Carpeta", "Hojas|Papel", "Abrochadora|Grapadora", "Cinta adhesiva|Cinta Scotch"],
    t3: ["Clip|Sujetapapeles", "Corrector|Liquid Paper", "Compás", "Transportador", "Escuadra", "Post-it|Notas adhesivas", "Folio", "Calculadora", "Sello"],
    t4: ["Perforadora|Agujereadora", "Saca broches|Quitagrapas", "Banda elástica|Gomita", "Chinche|Chincheta", "Bibliorato|Archivador", "Portaminas", "Cúter|Trincheta", "Pincel", "Acuarela", "Témpera"],
    t5: ["Broche Nepaco", "Papel carbónico|Calco", "Papel secante", "Lacre", "Pluma estilográfica", "Tintero", "Escalímetro", "Pistoletes", "Plantilla de curvas", "Almohadilla para sellos"],
    t6: ["Abrecartas", "Punzón", "Humedecedor de dedos", "Guillotina de papel", "Encuadernadora", "Goma maleable", "Difumino", "Tiralíneas", "Regla T", "Pantógrafo"]
  },
  {
    id: "cie_piedras_minerales",
    category: "Ciencia y Naturaleza",
    prompt: "Una piedra preciosa, gema o mineral",
    hint: "Desde el diamante o el cuarzo hasta minerales raros",
    t1: ["Diamante", "Rubí", "Esmeralda", "Zafiro", "Cuarzo"],
    t2: ["Amatista", "Jade", "Topacio", "Perla", "Ámbar", "Turquesa", "Ópalo", "Granate", "Ágata"],
    t3: ["Lapislázuli", "Aguamarina", "Obsidiana", "Malaquita", "Pirita", "Ónix|Ónice", "Mica", "Yeso", "Talco", "Calcita", "Grafito", "Halita|Sal de roca"],
    t4: ["Turmalina", "Citrino", "Peridoto|Olivino", "Alejandrita", "Piedra luna|Adularia", "Ojo de tigre", "Jaspe", "Rodocrosita", "Magnetita", "Hematita", "Fluorita", "Feldespato", "Bauxita", "Cinabrio"],
    t5: ["Tanzanita", "Morganita", "Espinela", "Circón", "Crisoberilo", "Kunzita", "Labradorita", "Aventurina", "Crisocola", "Sodalita", "Azurita", "Galena", "Blenda|Esfalerita", "Calcopirita", "Apatito", "Corindón"],
    t6: ["Painita", "Benitoíta", "Bixbita|Berilo rojo", "Grandidierita", "Jeremejevita", "Taaffeíta", "Musgravita", "Serendibita", "Moldavita", "Larimar", "Charoíta", "Sugilita", "Ulexita|Piedra televisión", "Wulfenita", "Crocoíta", "Estibina", "Rejalgar"]
  },
  {
    id: "geo_idiomas_mundo",
    category: "Geografía",
    prompt: "Un idioma o lengua hablada actualmente en el mundo",
    hint: "Existen más de 7.000 lenguas vivas en el planeta",
    t1: ["Español|Castellano", "Inglés", "Francés", "Portugués", "Alemán", "Italiano", "Chino|Mandarín"],
    t2: ["Japonés", "Ruso", "Árabe", "Coreano", "Hindi", "Catalán", "Guaraní", "Quechua", "Hebreo", "Griego", "Turco", "Holandés|Neerlandés"],
    t3: ["Vasco|Euskera", "Gallego", "Polaco", "Sueco", "Noruego", "Danés", "Finés|Finlandés", "Ucraniano", "Rumano", "Húngaro", "Checo", "Tailandés", "Vietnamita", "Swahili|Suajili", "Aimara|Aymara", "Náhuatl", "Mapudungun|Mapuche"],
    t4: ["Persa|Farsi", "Urdu", "Bengalí", "Panyabí", "Tamil", "Tagalo|Filipino", "Indonesio", "Malayo", "Islandés", "Irlandés|Gaélico", "Galés", "Escocés", "Serbio", "Croata", "Búlgaro", "Eslovaco", "Lituano", "Letón", "Estonio", "Georgiano", "Armenio"],
    t5: ["Amhárico", "Yoruba", "Zulú", "Xhosa", "Hausa", "Somalí", "Malgache", "Maorí", "Samoano", "Hawaiano", "Tibetano", "Mongol", "Kazajo", "Uzbeko", "Kurdo", "Pastún", " cingalés|Cingalés", "Jemer", "Lao", "Birmano", "Maltés", "Luxemburgués", "Romanche"],
    t6: ["Pirahã", "Silbo gomero", "Euskera batua", "Aranés|Occitano", "Asturiano|Bable", "Aragonés", "Papiamento", "Palenquero", "Qom|Toba", "Wichí", "Tehuelche", "Rapanui", "Wayuunaiki", "Otomí", "Zapoteco", "Maya yucateco", "Inuktitut", "Navajo", "Cherokee", "Dzongkha", " Divehi", "Bislama", "Tok Pisin", " !Xóõ|Taa"]
  },
  {
    id: "art_bailes_danzas",
    category: "Arte y Cultura",
    prompt: "Un género de baile o danza tradicional/popular",
    hint: "De salón, folclórico o urbano",
    t1: ["Tango", "Salsa", "Ballet", "Cumbia", "Reggaetón", "Flamenco", "Bachata"],
    t2: ["Vals", "Merengue", "Samba", "Chacarera", "Zamba", "Rock and roll", "Hip hop|Breakdance", "Folclore"],
    t3: ["Cha-cha-chá", "Mambo", "Rumba", "Bolero", "Paso doble", "Cueca", "Malambo", "Chamamé", "Joropo", "Vallenato", "Marinera", "Caporales", "Diablada", "Tap|Claqué", "Jazz"],
    t4: ["Milonga", "Pericón", "Gato", "Escondido", "Carnavalito", "Huayno", "Saya", "Tinku", "Bomba", "Plena", "Danzón", "Son cubano", "Bossa nova", "Forró", "Lambada", "Capoeira", "Polka|Polca", "Mazurca", "Tarantela", "Sirtaki"],
    t5: ["Jarabe tapatío", "Candombe", "Murga", "Tamborito", "Currulao", "Mapalé", "Bambuco", "Sanjuanito", "Festejo", "Landó", "Cueca chora", "Aurresku", "Sardana", "Jota", "Sevillanas", "Muñeira", "Chotis", "Foxtrot", "Charlestón", "Swing", "Lindy Hop", "Vogue", "Krump"],
    t6: ["Gavota", "Minueto", "Zarabanda", "Pavana", "Bourrée", "Gigа", "Czardas|Csárdás", "Krakowiak", "Gopak|Hopak", "Lezginka", "Dabke", "Bharatanatyam", "Kathak", "Kabuki", "Butoh", "Haka", "Hula", "Cielito", "Media caña", "Huella", "Triunfo", "Loncomeo"]
  },
  {
    id: "cie_fenomenos_meteorologicos",
    category: "Ciencia y Naturaleza",
    prompt: "Un fenómeno meteorológico o atmosférico",
    hint: "Desde la lluvia común hasta fenómenos ópticos y extremos",
    t1: ["Lluvia", "Nieve", "Viento", "Tormenta|Tormenta eléctrica", "Arcoíris", "Tornado", "Huracán"],
    t2: ["Granizo", "Niebla|Neblina", "Relámpago", "Trueno", "Rayo", "Ciclón", "Tifón", "Sequía", "Helada"],
    t3: ["Aurora boreal|Aurora austral|Aurora polar", "Ventisca", "Llovizna|Garúa", "Rocío", "Escarcha", "Tromba marina|Manga de agua", "Monzón", "Ola de calor", "Sudestada", "Viento Zonda|Zonda", "Pampero"],
    t4: ["Aguacero|Chaparrón", "visibilidad|Bruma", "Calima", "Espejismo", "Halo solar|Halo lunar", "Remolino de polvo|Tolvanera", "Lluvia ácida", "Tormenta de arena", "Inversión térmica", "El Niño", "La Niña", "Corriente en chorro"],
    t5: ["Fuego de San Telmo", "Parhelio", "Rayo globular|Centella", "Nube lenticular", "Nube mammatus", "Virga", "Cencellada", "Aguanieve", "Derecho", "Supercelda|Supercélula", "Microburst|Reventón", "Gota fría|DANA", "Efecto Foehn"],
    t6: ["Espectro de Brocken", "Gloria óptica", "Rayo verde", "Duende rojo|Sprite", "Chorro azul|Blue jet", "Nubes noctilucentes", "Nubes nacaradas", "Arco circunhorizontal", "Arco de niebla", "Penitentes de nieve", "Lluvia de peces", "Haboob", "Siroco", "Mistral", "Tramontana"]
  },
  {
    id: "len_monstruos_criaturas",
    category: "Arte y Cultura",
    prompt: "Una criatura mitológica, folclórica o legendaria",
    hint: "Universal o de leyendas hispanoamericanas",
    t1: ["Dragón", "Unicornio", "Vampiro", "Hombre lobo|Licántropo", "Sirena", "Zombi|Zombie", "Fantasma"],
    t2: ["Minotauro", "Centauro", "Pegaso", "Fénix|Ave Fénix", "Kraken", "Duende", "Hada", "Elfo", "Troll", "Pie Grande|Bigfoot|Yeti", "Monstruo del Lago Ness|Nessie", "Chupacabras"],
    t3: ["Medusa|Gorgona", "Cíclope", "Hidra de Lerna|Hidra", "Cerbero|Cancerbero", "Grifo", "Esfinge", "Quimera", "Gólem", "Banshee", "Leprechaun", "Nahual", "Llorona|La Llorona", "Pombero", "Luz mala"],
    t4: ["Basilisco", "Mantícora", "Hipogrifo", "Arpía", "Fauno|Sátiro", "Ninfa", "Valquiria", "Leviatán", "Behemot", "Wendigo", "Mothman", "Nahuelito", "Ucumar", "Yasy Yateré", "Kurupí", "Lobisón", "Caleuche", "Trauco", "Silbón|El Silbón"],
    t5: ["Ouroboros|Uróboros", "Sleipnir", "Fenrir", "Jörmungandr", "Roc|Ave Roc", "Garuda", "Kitsune", "Tengu", "Kappa", "Oni", "Doppelgänger", "Kelpie", "Selkie", "Chaneque", "Alux", "Cadejo", "Patasola", "Mohán", "Tunda", "Pincoya", "Invunche", "Alicanto", "Coquena", "Familiar|El Familiar"],
    t6: ["Ammit", "Anfisbena", "Catoblepas", "Caribdis", "Escila", "Equidna", " Tifón", "Simurg", "Qilin|Kirin", "Baku", "Tsuchinoko", "Nuckelavee", "Baba Yaga", "Koschei", "Leshy", "Rusalka", "Strigoi", "Ahuízotl", "Cipactli", "Trentren Vilu y Caicai Vilu", "Cuero del agua", "Ao Ao", "Mbói Tu'ĩ", "Teju Jagua"]
  },
  {
    id: "cie_vitaminas_y_nutrientes",
    category: "Ciencia y Naturaleza",
    prompt: "Una vitamina, aminoácido o mineral esencial en la nutrición",
    hint: "Podés usar la letra de la vitamina o su nombre químico (ej: Retinol, Ácido fólico)",
    t1: ["Vitamina C|Ácido ascórbico", "Vitamina D", "Hierro", "Calcio", "Vitamina A", "Vitamina B12"],
    t2: ["Magnesio", "Potasio", "Zinc", "Vitamina E", "Vitamina K", "Ácido fólico|Vitamina B9", "Omega 3"],
    t3: ["Sodio", "Fósforo", "Yodo", "Vitamina B1|Tiamina", "Vitamina B2|Riboflavina", "Vitamina B3|Niacina", "Vitamina B6|Piridoxina", "Biotina|Vitamina B7|Vitamina H", "Colágeno"],
    t4: ["Selenio", "Cobre", "Manganeso", "Flúor", "Vitamina B5|Ácido pantoténico", "Retinol", "Triptófano", "Leucina", "Creatina", "Taurina", "Carnitina"],
    t5: ["Cromo", "Molibdeno", "Colina", "Inositol", "Cobalamina", "Tocoferol", "Filoquinona", "Menaquinona", "Lisina", "Metionina", "Fenilalanina", "Valina", "Isoleucina", "Treonina", "Histidina"],
    t6: ["Arginina", "Glutamina", "Cisteína", "Tirosina", "Glicina", "Prolina", "Serina", "Alanina", "Ácido aspártico", "Ácido glutámico", "Asparagina", "Ergocalciferol", "Colecalciferol", "Ácido pangámico"]
  },
  {
    id: "geo_mares_y_estrechos",
    category: "Geografía",
    prompt: "Un mar, golfo o estrecho del mundo (que no sea uno de los 5 océanos)",
    hint: "Mares interiores, marginales, golfos o estrechos famosos",
    t1: ["Mar Mediterráneo|Mediterráneo", "Mar Caribe|Caribe", "Mar Rojo", "Mar Muerto", "Mar Negro"],
    t2: ["Mar del Norte", "Mar Báltico", "Mar Caspio", "Mar Egeo", "Golfo de México", "Estrecho de Gibraltar", "Estrecho de Magallanes", "Mar Argentino"],
    t3: ["Mar Adriático", "Mar Jónico", "Mar Tirreno", "Mar de Cortés|Golfo de California", "Mar de Japón", "Mar Amarillo", "Mar de China Meridional", "Golfo Pérsico", "Canal de la Mancha", "Estrecho de Bering", "Pasaje de Drake|Mar de Hoces"],
    t4: ["Mar de Aral", "Mar de Azov", "Mar de Mármara", "Mar de Coral", "Mar de Tasmania", "Mar de Arabia|Mar Arábigo", "Mar de Andamán", "Mar de Barents", "Mar de Weddell", "Canal de Beagle", "Bósforo", "Dardanelos", "Golfo de Vizcaya", "Golfo de Guinea"],
    t5: ["Mar de Ojotsk", "Mar de Kara", "Mar de Láptev", "Mar Blanco", "Mar de Noruega", "Mar de Groenlandia", "Mar de Beaufort", "Mar de Chukotka", "Mar de Timor", "Mar de Arafura", "Mar de Banda", "Mar de Célebes", "Mar de Sulu", "Mar de los Sargazos", "Estrecho de Ormuz", "Estrecho de Malaca"],
    t6: ["Mar de Ross", "Mar de Amundsen", "Mar de Bellingshausen", "Mar de Scotia", "Mar de Alborán", "Mar de Liguria", "Mar de Creta", "Mar de Frisia", "Mar de Irlanda", "Mar de Hebridas", "Mar de Siberia Oriental", "Mar de Pechora", "Mar de Seto", "Mar de Bohai", "Estrecho de Bab el-Mandeb", "Estrecho de Torres", "Estrecho de Bass", "Estrecho de Mesina"]
  },
  {
    id: "art_generos_musicales",
    category: "Arte y Cultura",
    prompt: "Un género o subgénero musical",
    hint: "Cuanto más específico el subgénero o estilo regional, mayor profundidad",
    t1: ["Rock", "Pop", "Reggaetón", "Cumbia", "Rap|Hip hop", "Electrónica", "Clásica|Música clásica", "Jazz"],
    t2: ["Heavy Metal|Metal", "Punk", "Blues", "Reggae", "Salsa", "Tango", "Trap", "Country", "Ska", "Techno", "House", "Cuarteto", "Folclore"],
    t3: ["Soul", "Funk", "Disco", "R&B", "Indie", "Grunge", "K-Pop", "Bossa nova", "Flamenco", "Bachata", "Merengue", "Bolero", "Ranchera|Mariachi", "Vallenato", "Corridos", "Ópera", "Gospel"],
    t4: ["Synthpop", "New Wave", "Post-punk", "Shoegaze", "Dream pop", "Prog Rock|Rock progresivo", "Trash Metal|Thrash Metal", "Black Metal", "Death Metal", "Nu Metal", "Hardcore", "Emo", "Dubstep", "Drum and Bass", "Trance", "Ambient", "Lo-fi", "Cumbia villera", "Chicha", "Trova", "Zamba", "Chacarera", "Chamamé"],
    t5: ["Math Rock", "Krautrock", "Post-rock", "Midwest Emo", "Stoner Rock", "Doom Metal", "Power Metal", "Symphonic Metal", "Grindcore", "IDM", "Breakcore", "Jungle", "UK Garage", "Synthwave", "Vaporwave", "Hyperpop", "Trip hop", "Afrobeat", "Highlife", "Fado", "Rebetiko", "Klezmer", "Balkan", "Candombe", "Murga", "Huayno", "Joropo", "Son jarocho"],
    t6: ["Zeuhl", "Rock in Opposition", "Dungeon Synth", "Blackgaze", "Djent", "Sludge Metal", "Crust Punk", "Skramz", "Witch House", "Footwork", "Gabber", "Psytrance", "Musique concrète|Música concreta", "Microtonal", "Gamelán", "Tuvan throat singing|Canto difónico", "Qawwali", "Gnawa", "Morna", "Marimba chonta", "Gaita zuliana", "Baguala", "Vidala", "Tonada"]
  },
  {
    id: "cie_aves_rapaces_y_comunes",
    category: "Ciencia y Naturaleza",
    prompt: "Un ave (que sí vuele)",
    hint: "Desde una paloma común hasta aves exóticas o autóctonas",
    t1: ["Paloma", "Águila", "Loro|Cotorra", "Búho|Lechuza", "Gorrión", "Gaviota", "Cóndor"],
    t2: ["Canario", "Colibrí|Picaflor", "Cuervo", "Halcón", "Cisne", "Pato", "Flamenco", "Tucán", "Pelícano", "Pavo real", "Cigüeña", "Golondrina"],
    t3: ["Hornero", "Carpintero|Pájaro carpintero", "Guacamayo", "Cacatúa", "Garza", "Zorzal", "Cardenal", "Benteveo", "Calandria", "Jilguero", "Tero", "Carancho", "Chimango", "Buitre", "Albatros", "Martín pescador", "Faisán", "Codorniz", "Perdiz"],
    t4: ["Quetzal", "Chingolo", "Siete colores", "Tordo", "Urraca", "Mirlo", "Ruiseñor", "Petirrojo", "Vencejo", "Chaja|Chajá", "Bandurria", "Espátula rosada", "Ibis", "Bigüá|Cormorán", "Gavilán", "Cernícalo", "Quebrantahuesos", "Secretario", "Marabú", "Ave del paraíso", "Kookaburra"],
    t5: ["Caburé", "Urutaú|Kakuy", "Atajacaminos", "Pájaro campana", "Gallito de las rocas", "Harpía|Águila harpía", "Jabirú", "Jacana", "Maca|Macá", "Falaropo", "Frailecillo", "Págalo|Skúa", "Petrel", "Fragata", "Piquero de patas azules", "Abubilla", "Abejaruco", "Oropéndola", "Cascanueces", "Ampelis"],
    t6: ["Hoatzín", "Picozapato", "Podargo", "Guácharo", "Trogón", "Momoto", "Cálao", "Turaco", "Colí", "Pájaro secretario", "Seriema|Chuña", "Caracara", "Loica", "Chucao", "Huet-huet", "Tachurí siete colores", "Federal", "Pepitero", "Cortarramas", "Picaflor gigante"]
  },
  {
    id: "len_profesiones_oficios",
    category: "Lengua y Curiosidades",
    prompt: "Una profesión u oficio tradicional o especializado",
    hint: "Pensá en oficios antiguos, artesanales o ciencias muy específicas",
    t1: ["Médico|Doctor", "Abogado", "Profesor|Maestro", "Ingeniero", "Arquitecto", "Policía", "Bombero"],
    t2: ["Carpintero", "Plomero|Fontanero", "Electricista", "Cocinero|Chef", "Periodista", "Contador", "Psicólogo", "Dentista|Odontólogo", "Veterinario", "Mecánico", "Enfermero", "Actor", "Músico"],
    t3: ["Herrero", "Panadero", "Carnicero", "Sastre", "Zapatero", "Jardinero", "Albañil", "Pintor", "Piloto", "Marinero", "Astronauta", "Científico", "biólogo", "Químico", "Físico", "Historiador", "Traductor", "Bibliotecario", "Fotógrafo"],
    t4: ["Relojero", "Cerrajero", "Joyero|Orfebre", "Luthier", "Sommelier|Catador", "Enólogo", "Apicultor", "Agrónomo", "Geólogo", "Arqueólogo", "Paleontólogo", "Astrónomo", "Meteorólogo", "Cartógrafo", "Actuario", "Escribano|Notario", "Aduanero", "Guardaparque"],
    t5: ["Tonelero", "Talabartero", "Soplador de vidrio|Vidriero", "Taxidermista", "Afinador de pianos", "Restaurador de arte", "Encuadernador", "Tipógrafo", "Calígrafo", "Ebanista", "Tornero", "Matricero", "Soldador subacuático|Buzo táctico", "Controlador aéreo", "Criptógrafo", "Epigrafista", "Numismático", "Etimólogo"],
    t6: ["Campanero", "Cestero", "Espartero", "Alfarero", "Hojalatero", "Afilador", "Deshollinador", "Farero|Torrero", "Colchonero", "Silletero", "Peluquero de ovejas|Esquilador", "Alambrador", "Baqueano", "Domador", "Cetrería|Cetrero", "Perfumista|Nariz", "Gemólogo", "Vulcanólogo", "Glaciólogo", "Espeleólogo", "Ficológo", "Micólogo"]
  },
  {
    id: "geo_cordilleras_montanas",
    category: "Geografía",
    prompt: "Una cordillera, sierra o montaña famosa del mundo",
    hint: "Valen tanto cumbres individuales como cadenas montañosas",
    t1: ["Everest|Monte Everest", "Cordillera de los Andes|Los Andes", "Aconcagua", "Himalaya", "Alpes"],
    t2: ["K2", "Kilimanjaro", "Pirineos", "Montañas Rocosas|Rocallosas", "Monte Blanco|Mont Blanc", "Monte Fuji"],
    t3: ["Urales|Montes Urales", "Apalaches", "Cárpatos", "Apeninos", "Atlas|Montes Atlas", "Cáucaso", "Fitz Roy|Chaltén", "Cerro Torre", "Cerro Catedral", "Cerro Uritorco", "Machu Picchu|Huayna Picchu", "Matterhorn|Cervino"],
    t4: ["Kangchenjunga", "Lhotse", "Makalu", "Annapurna", "Nanga Parbat", "Denali|Monte McKinley", "Elbrús|Monte Elbrús", "Vinson|Macizo Vinson", "Puncak Jaya|pirámide Carstensz", "Kosciuszko", "Sierra Madre", "Sierra Nevada", "Montes Escandinavos", "Balcanes", "Taurus|Montes Tauro", "Zagros", "Drakensberg"],
    t5: ["Karakórum", "Hindu Kush", "Pamir", "Tian Shan", "Kunlun", "Altái", "Alpes del Sur", "Gran Cordillera Divisoria", "Cordillera Blanca", "Cordillera Real", "Huascarán", "Illimani", "Sajama", "Mercedario", "Tupungato", "Pissis", "Tronador", "Roraima", "Pico Bolívar", "Pico de Orizaba", "Mulhacén", "Aneto"],
    t6: ["Gasherbrum", "Broad Peak", "Dhaulagiri", "Manaslu", "Shishapangma", "Cho Oyu", "Ama Dablam", "Kailash", "Eiger", "Tre Cime di Lavaredo", "Montes Transantárticos", "Montes Ellsworth", "Macizo de Ahaggar", "Montes Tibesti", "Montes Ruwenzori", "Montes Stanovói", "Montes Verjoyansk", "Alpamayo", "Ausangate", "Sierras de Tandil", "Sierras de la Ventana"]
  },
  {
    id: "cie_elementos_clima_nubes",
    category: "Ciencia y Naturaleza",
    prompt: "Un árbol o planta medicinal / aromática para infusión",
    hint: "Desde el té y el mate hasta hierbas serranas",
    t1: ["Manzanilla", "Té|Té verde|Té negro", "Mate|Yerba mate", "Menta", "Tilo"],
    t2: ["Boldo", "Cedrón", "Anís", "Jengibre", "Lavanda", "Valeriana", "Eucalipto", "Romero"],
    t3: ["Peperina", "Poleo", "Burrito", "Carqueja", "Melisa|Toronjil", "Salvia", "Tomillo", "Diente de león", "Cola de caballo", "Hibisco|Jamaica", "Rooibos"],
    t4: ["Marcela", "Incayuyo", "Muña", "Chañar", "Malva", "Llantén", "Ortiga", "Echinacea|Equinácea", "Ginseng", "Ginkgo biloba", "Aloe vera", "Pasiflora|Mburucuyá", "Té de tilo"],
    t5: ["Lucera", "Ambay", "Pezuña de vaca", "Sombra de toro", "Pasionaria", "Uña de gato", "Maca", "Ashwagandha", "Caléndula", "Hipérico|Hierba de San Juan", "Artemisa", "Ajenjo", "Ruda", "Hinojo", "Fenogreco", "Cardo mariano"],
    t6: ["Chachacoma", "Pupusa", "Rica-rica", "Bailahuén", "Boldo paraguayo", "Canchalagua", "Contrayerba", "Doradilla", "Espina colorada", "Jarilla", "Matico", "Palo azul", "Sanguinaria", "Tusca", "Vira-vira", "Zarzaparrilla"]
  },
  {
    id: "art_obras_literarias",
    category: "Arte y Cultura",
    prompt: "El título de un libro o novela clásica de la literatura universal",
    hint: "Obras inmortales en cualquier idioma original",
    t1: ["Don Quijote de la Mancha|El Quijote", "Cien años de soledad", "El Principito", "Harry Potter", "El Señor de los Anillos", "1984", "Romeo y Julieta"],
    t2: ["Rayuela", "Orgullo y prejuicio", "Crimen y castigo", "La Odisea", "La Ilíada", "Hamlet", "Drácula", "Frankenstein", "El Aleph|Ficciones", "Rebelión en la granja", "Un mundo feliz", "La Divina Comedia"],
    t3: ["Los miserables", "El conde de Montecristo", "Moby Dick", "Las mil y una noches", "Alicia en el país de las maravillas", "La metamorfosis", "El retrato de Dorian Gray", "El gran Gatsby", "Fahrenheit 451", "Crónica de una muerte anunciada", "El amor en los tiempos del cólera", "El túnel", "Martín Fierro", "Pedro Páramo"],
    t4: ["Ulises", "En busca del tiempo perdido", "Guerra y paz", "Anna Karenina", "Los hermanos Karamázov", "Madame Bovary", "El extranjero", "La peste", "Cumbres borrascosas", "Jane Eyre", "El guardián entre el centeno", "Matar a un ruiseñor", "El nombre de la rosa", "La sombra del viento", "Sobre héroes y tumbas", "La tregua", "La casa de los espíritus"],
    t5: ["Fausto", "El paraíso perdido", "El Decamerón", "Los cuentos de Canterbury", "Gargantúa y Pantagruel", "Lazarillo de Tormes", "La Celestina", "Fuenteovejuna", "La vida es sueño", "Rojo y negro", "La cartuja de Parma", "Papá Goriot", "Grandes esperanzas", "David Copperfield", "El corazón de las tinieblas", "El proceso", "La montaña mágica", "El lobo estepario", "Siddhartha", "Demian", "Lolita", "Trópico de Cáncer", "Los detectives salvajes", "2666", "La ciudad y los perros"],
    t6: ["Cándido", "Los viajes de Gulliver", "Robinson Crusoe", "Tristram Shandy", "Las penas del joven Werther", "Hojas de hierba", "Bartleby, el escribiente", "Almas muertas", "Oblómov", "El idiota", "El maestro y Margarita", "Doctor Zhivago", "Al faro", "La señora Dalloway", "El ruido y la furia", "Mientras agonizo", "Meridiano de sangre", "El arcoíris de gravedad", "La broma infinita", "Zama", "Adán Buenosayres", "Los siete locos", "Bomarzo", "Paradiso", "El siglo de las luces", "El obsceno pájaro de la noche"]
  },
  {
    id: "geo_capitales_europa",
    category: "Geografía",
    prompt: "Una capital nacional de Europa",
    hint: "Desde Lisboa hasta Moscú y las capitales bálticas o balcánicas",
    t1: ["Madrid", "París", "Roma", "Londres", "Berlín"],
    t2: ["Lisboa", "Ámsterdam", "Atenas", "Viena", "Bruselas", "Moscú", "Dublín", "Praga"],
    t3: ["Budapest", "Varsovia", "Estocolmo", "Oslo", "Copenhague", "Helsinki", "Berna", "Kiev|Kyiv", "Bucarest", "Belgrado", "Zagreb"],
    t4: ["Sofía", "Bratislava", "Liubliana", "Sarajevo", "Tirana", "Reikiavik", "Luxemburgo", "Mónaco", "Andorra la Vieja", "Ciudad del Vaticano"],
    t5: ["Tallin", "Riga", "Vilna|Vilnius", "Minsk", "Chisináu", "Skopie", "Podgorica", "La Valeta", "San Marino", "Nicosia"],
    t6: ["Vaduz", "Pristina", "Tiflis|Tbilisi", "Ereván", "Bakú"]
  },
  {
    id: "cie_criaturas_marinas_no_mamiferos",
    category: "Ciencia y Naturaleza",
    prompt: "Un pez o animal marino que NO sea mamífero",
    hint: "Peces, moluscos, crustáceos, cnidarios o criaturas abisales",
    t1: ["Tiburón|Tiburón blanco", "Pulpo", "Cangrejo", "Estrella de mar", "Medusa", "Salmón", "Atún", "Pez payaso"],
    t2: ["Calamar", "Camarón|Langostino", "Langosta", "Caballito de mar|Hipocampo", "Tortuga marina", "Mantarraya|Raya", "Piraña", "Sardina", "Merluza", "Erizo de mar"],
    t3: ["Anguila", "Morena", "Pez globo", "Pez espada", "Tiburón martillo", "Tiburón ballena", "Ostra", "Almeja", "Mejillón", "Coral", "Anémona", "Pepino de mar", "Bacalao", "Lenguado", "Corvina", "Pejerrey", "Anchoa", "Krill"],
    t4: ["Calamar gigante", "Nautilus", "Sepia|Jibia", "Caracol cono", "Centolla", "Percebe", "Bogavante", "Pez león", "Pez piedra", "Pez cirujano", "Pez vela", "Barracuda", "Mero", "Rape|Pez linterna", "Pez luna", "Pez volador", "Beluga esturión|Esturión"],
    t5: ["Celacanto", "Tiburón duende", "Tiburón peregrino", "Tiburón de Groenlandia", "Quimera", "Pez remo", "Pez gota|Psychrolutes", "Dragón de mar foliáceo", "Nudibranquio", "Cangrejo herradura", "Cangrejo yeti", "Isópodo gigante", "Sepia flamboyante", "Pulpo Dumbo", "Pulpo de anillos azules"],
    t6: ["Calamar vampiro|Vampyroteuthis", "Tiburón anguila", "Tiburón boquiancho", "Pez víbora", "Pez pelícano", "Pez duende|Macropinna", "Sifonóforo", "Carabela portuguesa", "Ángel de mar|Clione", "Cerdo de mar", "Gusano de Pompeya", "Pez hielo antártico", "Mixino", "Lamprea"]
  },
  {
    id: "cie_razas_perros",
    category: "Ciencia y Naturaleza",
    prompt: "Una raza de perro",
    hint: "Existen más de 350 razas reconocidas mundialmente",
    t1: ["Pastor alemán|Ovejero alemán", "Labrador|Labrador retriever", "Golden retriever", "Caniche|Poodle", "Bulldog|Bulldog francés|Bulldog inglés", "Chihuahua", "Pitbull"],
    t2: ["Pug|Carlino", "Salchicha|Dachshund|Teckel", "Beagle", "Husky siberiano|Husky", "Rottweiler", "Dálmata", "Boxer", "Cocker|Cocker spaniel", "Doberman", "San Bernardo", "Yorkshire|Yorkshire terrier"],
    t3: ["Border collie", "galgo|Galgo", "Gran danés|Dogo alemán", "Dogo argentino", "Schnauzer", "Pomerania", "Shih Tzu", "Basset hound", "Chow chow", "Akita|Akita Inu", "Shiba Inu", "Pekinés", "Maltés|Bichón maltés", "Bull terrier", "Pastor belga|Malinois"],
    t4: ["Samoyedo", "Alaskan Malamute", "Shar Pei", "Terranova", "Mastín napolitano", "Mastín tibetano", "Braco alemán|Braco de Weimar|Weimaraner", "Setter irlandés", "Pointer", "Fox terrier", "Jack Russell terrier", "West Highland|Westie", "Corgi|Welsh Corgi", "Collie", "Bobtail|Antiguo pastor inglés"],
    t5: ["Cane Corso", "Fila brasileño", "Tosa Inu", "Dogo de Burdeos", "Boyero de Berna", "Vizsla", "Rhodesian Ridgeback|Crestado rodesiano", "Basenji", "Whippet", "Lebrel afgano", "Borzoi", "Saluki", "Papillón", "Bichón frisé", "Cavalier King Charles", "Boston terrier", "Airedale terrier"],
    t6: ["Xoloitzcuintle", "Perro sin pelo del Perú|Viringo", "Cimarrón uruguayo", "Pila argentino", "Komondor", "Puli", "Kuvasz", "Azawakh", "Sloughi", "Lobero irlandés|Irish Wolfhound", "Deerhound", "Pharaoh Hound|Podenco faraónico", "Lundehund noruego", "Catalburun", "Schipperke", "Keeshond", "Bedlington terrier"]
  },
  {
    id: "gas_verduras_hortalizas",
    category: "Gastronomía",
    prompt: "Una verdura, hortaliza, tubérculo o legumbre",
    hint: "Raíces, hojas, tallos, bulbos o vainas comestibles",
    t1: ["Papa|Patata", "Tomate", "Lechuga", "Zanahoria", "Cebolla", "Ajo", "Zapallo|Calabaza"],
    t2: ["Brócoli", "Espinaca", "Acelga", "Choclo|Maíz", "Pepino", "Berenjena", "Morrón|Pimiento", "Batata|Boniato|Camote", "Lenteja", "Arveja|Guisante", "Poroto|Frijol|Alubia"],
    t3: ["Coliflor", "Repollo|Col", "Apio", "Remolacha|Betabel", "Rúcula", "Zapallito|Calabacín|Zucchini", "Espárrago", "Alcachofa|Alcaucil", "Puerro", "Cebolla de verdeo", "Garbanzo", "Soja", "Rabanito|Rábano", "Mandioca|Yuca"],
    t4: ["Hinojo", "Repollito de Bruselas", "Kale|Col rizada", "Berro", "Radicheta|Achicoria", "Endibia", "Haba", "Chaucha|Judía verde|Ejote", "Nabo", "Jengibre", "Palmito", "Brote de soja"],
    t5: ["Pak choi|Bok choy", "Col lombarda", "Romanesco", "Escarola", "Canónigos", "Chirivía", "Colinabo", "Rábano picante", "Daikon", "Taro|Malanga", "Ñame", "Topinambur|Tupinambo", "Quimbombó|Okra", "Edamame", "Altramuz|Lupino"],
    t6: ["Oca del Perú", "Ulluco|Papalisa", "Mashua", "Arracacha", "Yacón", "Jícama", "Chayote|Papa del aire", "Balsamina|Melón amargo", "Salsifí", "Escorzonera", "Cardo", "Borraja", "Verdolaga", "Salicornia|Espárrago de mar", "Wasabi fresco", "Raíz de loto"]
  },
  {
    id: "art_superheroes_villanos",
    category: "Arte y Cultura",
    prompt: "Un superhéroe o supervillano de cómics (Marvel, DC u otros)",
    hint: "Evitá a Batman, Spider-Man o Superman para hundirte más",
    t1: ["Spider-Man|Hombre Araña", "Batman", "Superman", "Iron Man", "Capitán América", "Hulk", "Thor", "Joker|Guasón"],
    t2: ["Wonder Woman|Mujer Maravilla", "Flash", "Aquaman", "Wolverine|Lobezno", "Deadpool", "Thanos", "Venom", "Black Panther|Pantera Negra", "Doctor Strange", "Viuda Negra|Black Widow", "Loki", "Harley Quinn", "Linterna Verde|Green Lantern"],
    t3: ["Magneto", "Profesor X", "Cíclope", "Tormenta|Storm", "Daredevil", "Punisher", "Ant-Man", "Bruja Escarlata|Wanda", "Visión", "Groot", "Rocket Raccoon", "Star-Lord", "Lex Luthor", "Catwoman|Gatúbela", "Robin", "Nightwing", "Flecha Verde|Green Arrow", "Shazam", "Cyborg", "Spawn", "Hellboy", "Invincible"],
    t4: ["Silver Surfer", "Doctor Doom", "Galactus", "Ghost Rider", "Blade", "Moon Knight|Caballero Luna", "She-Hulk", " Gambito|Gambit", "Rogue|Pícara", "Nightcrawler|Rondador Nocturno", "Coloso", "Jean Grey", "Bane", "Acertijo|Riddler", "Pingüino", "Dos Caras", "Hiedra Venenosa|Poison Ivy", "Espantapájaros", "Sinestro", "Darkseid", "Brainiac", "Constantine", "Zatanna", "Doctor Manhattan", "Rorschach", "Homelander"],
    t5: ["Nova", "Adam Warlock", "Sentry", "Beta Ray Bill", "Namor", "Iron Fist", "Luke Cage", "Jessica Jones", "Shang-Chi", "Squirrel Girl|Chica Ardilla", "Howard el Pato", "Kang el Conquistador", "Apocalipsis", "Mysterio", "Kraven", "Kingpin", "Bullseye", "Martian Manhunter|Detective Marciano", "Hawkman", "Blue Beetle", "Booster Gold", "Plastic Man", "Swamp Thing|La Cosa del Pantano", "Lobo", "Deathstroke", "Ra's al Ghul", "Black Manta", "Reverse Flash"],
    t6: ["Matter-Eater Lad", "Arm-Fall-Off-Boy", "Dogwelder", "Ambush Bug", "Animal Man", "Metamorpho", "Etrigan", "Phantom Stranger", "Spectre|El Espectro", "Orion", "Mister Miracle", "Big Barda", "Question|The Question", "kite Man", "Condiment King", "Calendar Man", "polka-Dot Man", "Doop", "Lockjaw", "Fin Fang Foom", "MODOK", "Mojo", "Longshot", "Dazzler", "Cloak y Dagger", "Darkhawk", "Sleepwalker", "Slapstick"]
  },
  {
    id: "len_lenguajes_programacion",
    category: "Ciencia y Naturaleza",
    prompt: "Un lenguaje de programación (actual o histórico)",
    hint: "Desde Python y JavaScript hasta lenguajes de sistemas o esotéricos",
    t1: ["Python", "JavaScript", "Java", "C++", "C#"],
    t2: ["C", "PHP", "TypeScript", "SQL", "Ruby", "Go|Golang", "Swift", "Kotlin", "Rust"],
    t3: ["R", "Dart", "Scala", "Perl", "Lua", "Bash|Shell", "Visual Basic|VB", "Objective-C", "Pascal", "MATLAB", "Scratch", "Assembly|Ensamblador"],
    t4: ["COBOL", "Fortran", "Haskell", "Elixir", "Erlang", "Clojure", "Lisp|Common Lisp", "Scheme", "Prolog", "Ada", "Delphi", "Groovy", "Julia", "F#", "OCaml", "Solidity", "VHDL", "Verilog"],
    t5: ["Smalltalk", "ALGOL", "Simula", "Modula-2", "Oberon", "Eiffel", "D", "Nim", "Zig", "Crystal", "Racket", "Tcl", "AWK", "Sed", "Logo", "FoxPro", "Clipper", "ABAP", "APEX", "LabVIEW"],
    t6: ["Brainfuck", "Whitespace", "Malbolge", "Befunge", "INTERCAL", "LOLCODE", "Piet", "Shakespeare", "HolyC", "Forth", "APL", "J", "B", "BCPL", "PL/I", "SNOBOL", "Icon", "Rebol", "Red", "Mercury", "Idris", "Agda", "Coq"]
  },
  {
    id: "geo_marcas_autos",
    category: "Lengua y Curiosidades",
    prompt: "Una marca o fabricante de automóviles",
    hint: "Generalistas, de lujo, deportivos o marcas históricas desaparecidas",
    t1: ["Toyota", "Ford", "Chevrolet", "Volkswagen", "Fiat", "Renault", "Peugeot", "Ferrari"],
    t2: ["BMW", "Mercedes-Benz|Mercedes", "Audi", "Honda", "Nissan", "Hyundai", "Kia", "Tesla", "Porsche", "Lamborghini", "Citroën", "Jeep"],
    t3: ["Mazda", "Subaru", "Mitsubishi", "Suzuki", "Volvo", "Alfa Romeo", "Maserati", "Bugatti", "Aston Martin", "McLaren", "Rolls-Royce", "Bentley", "Jaguar", "Land Rover", "Mini", "Dodge", "RAM", "Cadillac", "Chery", "BYD"],
    t4: ["Seat", "Cupra", "Skoda", "Dacia", "Opel", "Lancia", "Lexus", "Infiniti", "Acura", "Genesis", "Chrysler", "Buick", "GMC", "Lincoln", "Corvette", "Pagani", "Koenigsegg", "Lotus", "Smart", "Geely", "Haval", "MG"],
    t5: ["Saab", "Pontiac", "Oldsmobile", "Plymouth", "Mercury", "Hummer", "DeLorean", "Rover", "Triumph", "Austin", "Morris", "Simca", "Talbot", "Lada", "UAZ", "Tatra", "Isuzu", "Daihatsu", "SsangYong", "Proton", "Tata", "Mahindra", "Rimac", "Lucid", "Rivian", "Polestar"],
    t6: ["Hispano-Suiza", "Pegaso", "Torino|IKA", "Siam Di Tella", "Rastrojero", "Borgward", "Horch", "Maybach", "Auto Union", "Wartburg", "Trabant", "Zastava|Yugo", "FSO", "Duesenberg", "Studebaker", "Packard", "Tucker", "AMC", "De Tomaso", "Iso", "Bizzarrini", "Spyker", "Donkervoort", "TVR", "Morgan", "Caterham", "Ariel", "Ginetta", "Wiesmann"]
  }
];

// Procesamos RAW_PROMPTS en objetos estructurados listos para búsqueda rápida
window.KRILLION_PROMPTS = RAW_PROMPTS.map(item => {
  const answers = [];
  [1, 2, 3, 4, 5, 6].forEach(tierNum => {
    const key = "t" + tierNum;
    const list = item[key] || [];
    const tierMeta = window.KRILLION_TIERS[tierNum];
    list.forEach((entry, idx) => {
      const parts = entry.split("|").map(s => s.trim()).filter(Boolean);
      const display = parts[0];
      // Calculamos una profundidad determinista dentro del rango del tier para cada respuesta
      const span = tierMeta.maxDepth - tierMeta.minDepth;
      const hash = display.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const depth = tierMeta.minDepth + ((hash + idx * 17) % (span + 1));
      answers.push({
        display,
        aliases: parts,
        tier: tierNum,
        depth
      });
    });
  });

  return {
    id: item.id,
    category: item.category,
    prompt: item.prompt,
    hint: item.hint,
    answers
  };
});
