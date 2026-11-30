/* One Piece Match - cuestionario y motor de compatibilidad experimental.
   Los valores "Me da igual" se resuelven al azar UNA vez por búsqueda.
   Los datos vacíos solo reciben una puntuación neutral cuando la persona eligió indiferencia.
*/
const VALOR_ALEATORIO = "__OPM_ALEATORIO__";
const ETIQUETA_IGUAL = "Me da igual";
// Edad y altura: se permite una diferencia máxima del 10 % en cada dirección.
const TOLERANCIA_NUMERICA = 0.10;
const DATOS_PERSONAJES = Array.isArray(window.ONE_PIECE_PERSONAJES)
    ? window.ONE_PIECE_PERSONAJES
    : [];

const PESOS = {
    genero: 20,
    edad: 15,
    altura: 15,
    origen: 5,
    quiereFruta: 15,
    tipoFruta: 10,
    haki: 10,
    recompensa: 10
};

const preguntasBase = [
    // NIVEL FÁCIL: datos personales básicos.
    {
        id: "genero",
        nivel: "facil",
        titulo: "¿Con qué opción te gustaría identificarte?",
        ayuda: "Selecciona la opción con la que te gustaría identificarte dentro del mundo de One Piece.",
        tipo: "radio",
        opciones: [
            "Masculino",
            "Femenino",
            "Mujer transgénero",
            "Hombre transgénero",
            "Género fluido",
            "Newkama",
            ETIQUETA_IGUAL
        ]
    },
    {
        id: "edad",
        nivel: "facil",
        titulo: "¿Cuántos años tienes?",
        ayuda: "Introduce tu edad o la edad que te gustaría tener.",
        indiferente: "Me da igual la edad",
        tipo: "numero",
        minimo: 0,
        paso: 1,
        placeholder: "Ej. 21"
    },
    {
        id: "altura",
        nivel: "facil",
        titulo: "¿Cuánto mides?",
        ayuda: "Introduce tu altura o la altura que te gustaría tener en centímetros.",
        indiferente: "Me da igual la altura",
        tipo: "numero",
        minimo: 1,
        maximo: 3400000,
        paso: 1,
        placeholder: "Ej. 180",
        unidad: "cm"
    },

    // NIVEL MEDIO: preferencias generales sobre Fruta del Diablo y recompensa.
    {
        id: "quiereFruta",
        nivel: "medio",
        titulo: "¿Te gustaría tener una Fruta del Diablo?",
        ayuda: "Si eliges «Me da igual», el sistema decidirá al azar una sola vez para esta búsqueda.",
        tipo: "radio",
        opciones: ["Sí", "No", ETIQUETA_IGUAL]
    },
    {
        id: "tipoFruta",
        nivel: "dificil",
        titulo: "¿Qué tipo de Fruta del Diablo elegirías?",
        ayuda: "Puedes elegir un tipo o dejar que el sistema lo decida al azar.",
        tipo: "radio",
        opciones: ["Paramecia", "Zoan", "Logia", "SMILE", ETIQUETA_IGUAL]
    },
    {
        id: "recompensa",
        nivel: "medio",
        titulo: "¿Te gustaría tener una recompensa por tu cabeza?",
        ayuda: "No hace falta elegir una cantidad; solo indica si te gustaría tener una recompensa.",
        tipo: "radio",
        opciones: ["Sí", "No", ETIQUETA_IGUAL]
    },

    // NIVEL DIFÍCIL: preferencias más específicas del mundo de One Piece.
    {
        id: "origen",
        nivel: "dificil",
        titulo: "¿De qué mar u origen te gustaría ser?",
        ayuda: "Elige tu lugar de procedencia dentro del mundo de One Piece.",
        tipo: "radio",
        opciones: [
            "East Blue",
            "West Blue",
            "North Blue",
            "South Blue",
            "Paraíso",
            "Nuevo Mundo",
            ETIQUETA_IGUAL
        ]
    },
    {
        id: "haki",
        nivel: "dificil",
        titulo: "¿Qué tipos de Haki te gustaría tener?",
        ayuda: "Puedes seleccionar uno o varios tipos, «Ninguno» o «Me da igual».",
        tipo: "checkbox",
        opciones: [
            "Haki de Observación",
            "Haki de Armadura",
            "Haki del Conquistador",
            "Ninguno",
            ETIQUETA_IGUAL
        ]
    }
];

// Sin parámetro, se muestra el cuestionario completo. El quiz podrá enlazar
// con ?nivel=facil, ?nivel=medio o ?nivel=dificil según la puntuación obtenida.
const parametroNivel = new URLSearchParams(window.location.search).get("nivel");
const nivelNormalizado = ({
    "fácil": "facil", "facil": "facil",
    "medio": "medio", "intermedio": "medio",
    "difícil": "dificil", "dificil": "dificil", "avanzado": "dificil"
})[String(parametroNivel || "dificil").trim().toLowerCase()] || "dificil";
const ordenNivel = { facil: 1, medio: 2, dificil: 3 };
const nombreNivel = { facil: "FÁCIL", medio: "MEDIO", dificil: "DIFÍCIL" };
const preguntas = preguntasBase.filter(pregunta => ordenNivel[pregunta.nivel] <= ordenNivel[nivelNormalizado]);

const respuestas = {};
let pasoActual = 0;
let ultimoPerfilResuelto = null;
let frutaIndiferenteResuelta = null;

const listaProgreso = document.getElementById("progreso");
const numeroPaso = document.getElementById("numero-paso");
const tituloPregunta = document.getElementById("titulo-pregunta");
const ayudaPregunta = document.getElementById("ayuda-pregunta");
const campoPregunta = document.getElementById("campo-pregunta");
const mensajeError = document.getElementById("mensaje-error");
const formulario = document.getElementById("formulario-pregunta");
const botonAnterior = document.getElementById("anterior");
const botonSiguiente = document.getElementById("siguiente");
const panelPregunta = document.getElementById("panel-pregunta");
const pantallaFinal = document.getElementById("pantalla-final");
const botonReiniciar = document.getElementById("reiniciar");

/* Normalización para comparar términos sin depender de tildes/mayúsculas. */
function quitarAcentos(valor) {
    return String(valor ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function clave(valor) {
    return quitarAcentos(String(valor ?? "").trim().toLowerCase())
        .replace(/\s+/g, " ");
}

function numeroValido(valor) {
    return typeof valor === "number" && Number.isFinite(valor);
}

function elegirAzar(lista) {
    if (!Array.isArray(lista) || lista.length === 0) return null;
    return lista[Math.floor(Math.random() * lista.length)];
}

function unicos(lista) {
    return [...new Set(lista)];
}

function crearProgreso() {
    listaProgreso.innerHTML = "";
    preguntas.forEach((pregunta, indice) => {
        const elemento = document.createElement("li");
        elemento.className = "paso-progreso";
        const circulo = document.createElement("span");
        circulo.textContent = indice + 1;
        elemento.appendChild(circulo);
        listaProgreso.appendChild(elemento);
    });
}

function crearCampo(pregunta) {
    campoPregunta.innerHTML = "";

    if (pregunta.tipo === "radio" || pregunta.tipo === "checkbox") {
        const opciones = document.createElement("div");
        opciones.className = "opciones";

        pregunta.opciones.forEach(opcion => {
            const etiqueta = document.createElement("label");
            etiqueta.className = "opcion";
            const entrada = document.createElement("input");
            entrada.type = pregunta.tipo;
            entrada.name = "respuesta";
            entrada.value = opcion;

            if (pregunta.tipo === "radio") {
                entrada.checked = respuestas[pregunta.id] === opcion;
            } else {
                const guardada = Array.isArray(respuestas[pregunta.id])
                    ? respuestas[pregunta.id]
                    : [];
                entrada.checked = guardada.includes(opcion);
                entrada.addEventListener("change", () => {
                    const todas = opciones.querySelectorAll('input[type="checkbox"]');
                    const exclusivas = new Set([ETIQUETA_IGUAL, "Ninguno"]);
                    if (exclusivas.has(entrada.value) && entrada.checked) {
                        todas.forEach(item => { if (item !== entrada) item.checked = false; });
                    } else if (entrada.checked) {
                        todas.forEach(item => { if (exclusivas.has(item.value)) item.checked = false; });
                    }
                });
            }

            const texto = document.createElement("span");
            texto.textContent = opcion;
            etiqueta.append(entrada, texto);
            opciones.appendChild(etiqueta);
        });

        campoPregunta.appendChild(opciones);
        return;
    }

    if (pregunta.tipo === "desplegable") {
        const etiqueta = document.createElement("label");
        etiqueta.className = "etiqueta-campo";
        etiqueta.htmlFor = "respuesta";
        etiqueta.textContent = "Selecciona una opción";

        const desplegable = document.createElement("select");
        desplegable.id = "respuesta";
        desplegable.name = "respuesta";
        desplegable.className = "campo-desplegable";
        desplegable.required = true;

        const opcionInicial = document.createElement("option");
        opcionInicial.value = "";
        opcionInicial.textContent = "Elige una raza...";
        desplegable.appendChild(opcionInicial);

        pregunta.opciones.forEach(opcion => {
            const elemento = document.createElement("option");
            elemento.value = opcion;
            elemento.textContent = opcion;
            desplegable.appendChild(elemento);
        });
        desplegable.value = respuestas[pregunta.id] || "";
        campoPregunta.append(etiqueta, desplegable);
        return;
    }

    const contenedor = document.createElement("div");
    contenedor.className = "campo-numero-con-indiferente";
    const etiqueta = document.createElement("label");
    etiqueta.className = "etiqueta-campo";
    etiqueta.htmlFor = "respuesta";
    etiqueta.textContent = pregunta.unidad
        ? `Introduce el valor en ${pregunta.unidad}`
        : "Introduce tu respuesta";

    const entrada = document.createElement("input");
    entrada.type = "number";
    entrada.id = "respuesta";
    entrada.name = "respuesta";
    entrada.className = "campo-numero";
    entrada.min = pregunta.minimo;
    entrada.step = pregunta.paso;
    entrada.placeholder = pregunta.placeholder;
    if (pregunta.maximo !== undefined) entrada.max = pregunta.maximo;

    const guardada = respuestas[pregunta.id];
    const marcada = guardada === VALOR_ALEATORIO;
    entrada.disabled = marcada;
    if (guardada !== undefined && !marcada) entrada.value = guardada;

    contenedor.append(etiqueta, entrada);
    if (pregunta.unidad) {
        const unidad = document.createElement("span");
        unidad.className = "unidad-campo";
        unidad.textContent = `Unidad: ${pregunta.unidad}`;
        contenedor.appendChild(unidad);
    }

    const etiquetaIgual = document.createElement("label");
    etiquetaIgual.className = "opcion-indiferente";
    const casilla = document.createElement("input");
    casilla.type = "checkbox";
    casilla.checked = marcada;
    casilla.addEventListener("change", () => {
        entrada.disabled = casilla.checked;
        if (casilla.checked) entrada.value = "";
    });
    const textoIgual = document.createElement("span");
    textoIgual.textContent = pregunta.indiferente;
    etiquetaIgual.append(casilla, textoIgual);
    contenedor.appendChild(etiquetaIgual);
    campoPregunta.appendChild(contenedor);
}

function frutaDeseadaResueltaParaNavegacion() {
    if (respuestas.quiereFruta === ETIQUETA_IGUAL) return frutaIndiferenteResuelta;
    return respuestas.quiereFruta;
}

function actualizarProgreso() {
    const pasos = listaProgreso.querySelectorAll("li");
    pasos.forEach((elemento, indice) => {
        elemento.classList.remove("activo", "completado", "omitido");
        elemento.removeAttribute("aria-current");
        if (indice === pasoActual) {
            elemento.classList.add("activo");
            elemento.setAttribute("aria-current", "step");
        } else if (preguntas[indice].id === "tipoFruta" && frutaDeseadaResueltaParaNavegacion() === "No") {
            elemento.classList.add("omitido");
        } else if (indice < pasoActual) {
            elemento.classList.add("completado");
        }
    });
}

function mostrarPregunta() {
    const pregunta = preguntas[pasoActual];
    numeroPaso.textContent = `PASO ${pasoActual + 1} DE ${preguntas.length} · NIVEL ${nombreNivel[pregunta.nivel]}`;
    tituloPregunta.textContent = pregunta.titulo;
    ayudaPregunta.textContent = pregunta.ayuda;
    mensajeError.textContent = "";
    botonAnterior.disabled = pasoActual === 0;
    botonSiguiente.textContent = pasoActual === preguntas.length - 1 ? "Buscar personaje" : "Siguiente →";
    crearCampo(pregunta);
    actualizarProgreso();
}

function leerRespuesta(pregunta) {
    if (pregunta.tipo === "radio") {
        const seleccionada = formulario.querySelector('input[name="respuesta"]:checked');
        return seleccionada ? seleccionada.value : "";
    }
    if (pregunta.tipo === "checkbox") {
        return Array.from(formulario.querySelectorAll('input[name="respuesta"]:checked'))
            .map(entrada => entrada.value);
    }
    if (pregunta.tipo === "desplegable") {
        const entrada = formulario.querySelector('[name="respuesta"]');
        return entrada ? entrada.value : "";
    }

    const entrada = formulario.querySelector('[name="respuesta"]');
    const casillaIgual = campoPregunta.querySelector('.opcion-indiferente input[type="checkbox"]');
    if (casillaIgual && casillaIgual.checked) return VALOR_ALEATORIO;
    if (!entrada || entrada.value === "") return "";
    return Number(entrada.value);
}

function guardarRespuestaActual(validar = true) {
    const pregunta = preguntas[pasoActual];
    const valor = leerRespuesta(pregunta);

    if (pregunta.tipo === "checkbox") {
        if (!valor.length) {
            if (validar) mensajeError.textContent = "Selecciona al menos una opción o «Me da igual» para continuar.";
            return !validar;
        }
        respuestas[pregunta.id] = valor;
        return true;
    }

    if (valor === VALOR_ALEATORIO) {
        respuestas[pregunta.id] = valor;
        return true;
    }

    if (valor === "") {
        if (validar) mensajeError.textContent = "Selecciona o introduce una respuesta para continuar.";
        return !validar;
    }

    if (pregunta.tipo === "numero") {
        if (!Number.isFinite(valor) || valor < pregunta.minimo) {
            mensajeError.textContent = "Introduce un número válido.";
            return false;
        }
        if (pregunta.maximo !== undefined && valor > pregunta.maximo) {
            mensajeError.textContent = `El valor máximo permitido es ${pregunta.maximo.toLocaleString("es-ES")}.`;
            return false;
        }
        if (!Number.isInteger(valor)) {
            mensajeError.textContent = "Introduce un número entero.";
            return false;
        }
    }

    respuestas[pregunta.id] = valor;
    return true;
}

function guardarSinValidar() {
    const pregunta = preguntas[pasoActual];
    const valor = leerRespuesta(pregunta);
    if (pregunta.tipo === "checkbox") {
        if (valor.length) respuestas[pregunta.id] = valor;
    } else if (valor !== "") {
        respuestas[pregunta.id] = valor;
    }
}

/* Normalización de los orígenes para comparar etiquetas equivalentes. */
function normalizarOrigen(valor) {
    const k = clave(valor);
    if (["east blue", "west blue", "north blue", "norht blue", "south blue"].includes(k)) {
        return k === "norht blue" ? "north blue" : k;
    }
    if (["paraiso", "paraíso"].includes(k)) return "paraíso";
    if (k === "nuevo mundo") return "nuevo mundo";
    // Lista incompleta: los orígenes concretos que no se pueden ubicar con certeza se mantienen tal cual.
    return k;
}

function obtenerNombreCanonico(personaje) {
    return clave(personaje.nombre);
}

/* Etiquetas provisionales para arrancar las pruebas. Revisar según se complete la lista. */
const ETIQUETAS_IDENTIDAD = {
    "mujer transgenero": ["kikunojo", "morley"],
    "hombre transgenero": ["yamato"],
    "genero fluido": ["emporio ivankov", "inazuma"],
    "newkama": ["bentham", "emporio ivankov", "francois", "tibany", "usakkov", "tsunokkov", "caroline"]
};
const IDENTIDAD_PROVISIONAL = {
    "hombre transgenero": ["yamato"],
    "genero fluido": ["emporio ivankov", "inazuma"]
};

function puntuarGenero(personaje, elegido) {
    const n = obtenerNombreCanonico(personaje);
    const sexo = clave(personaje.sexo);
    const e = clave(elegido);
    if (!sexo || sexo === "desconocido") return null;
    if (e === "masculino") return sexo === "masculino" ? 1 : 0;
    if (e === "femenino") return sexo === "femenino" ? 1 : 0;
    const etiqueta = Object.keys(ETIQUETAS_IDENTIDAD).find(k => k === e);
    if (!etiqueta) return 0;
    if (!ETIQUETAS_IDENTIDAD[etiqueta].includes(n)) return 0;
    return (IDENTIDAD_PROVISIONAL[etiqueta] || []).includes(n) ? 0.7 : 1;
}

function estadoFruta(personaje) {
    const nombre = clave(personaje.frutaNombre);
    const tipo = clave(personaje.frutaTipo);
    const valoresSinFruta = new Set(["no", "ninguna", "ninguno", "sin fruta", "sin fruta del diablo", "no tiene fruta"]);

    if (valoresSinFruta.has(nombre) || valoresSinFruta.has(tipo)) return false;
    if (nombre && nombre !== "desconocido") return true;
    if (tipo && tipo !== "desconocido" && tipo !== "animal") return true;
    // Un campo vacío no demuestra que el personaje no tenga fruta: el dato puede faltar.
    return null;
}

function tieneFruta(personaje) {
    return estadoFruta(personaje) === true;
}

function normalizarTipoFruta(valor) {
    const k = clave(valor);
    if (k.includes("paramecia")) return "paramecia";
    if (k.includes("logia")) return "logia";
    if (k.includes("zoan artificial") || k === "smile" || k.includes("smile")) return "smile";
    if (k.includes("zoan") || k.includes("ancient zoan") || k.includes("zoan antigua")) return "zoan";
    return k;
}

function esSmile(personaje) {
    return clave(personaje.frutaNombre).includes("smile") || clave(personaje.frutaTipo).includes("zoan artificial");
}

function puntuarTipoFruta(personaje, elegido) {
    const tipoDato = clave(personaje.frutaTipo);
    if (!tipoDato || tipoDato === "desconocido" || tipoDato === "animal") return null;
    const e = normalizarTipoFruta(elegido);
    if (e === "smile") return esSmile(personaje) ? 1 : 0;
    if (e === "zoan") {
        if (tipoDato.includes("zoan") || tipoDato.includes("ancient zoan")) return tipoDato.includes("artificial") ? 0.85 : 1;
        return 0;
    }
    if (e === "paramecia" || e === "logia") {
        if (tipoDato === e) return 1;
        if (tipoDato.includes(e)) return 0.75;
        if (tipoDato.includes("/")) return tipoDato.split("/").some(x => x.trim() === e) ? 0.75 : 0;
    }
    return 0;
}

function normalizarHaki(valor) {
    const k = clave(valor);
    if (!k || k === "desconocido") return [];
    const resultado = new Set();
    if (k.includes("observacion")) resultado.add("observacion");
    if (k.includes("armadura")) resultado.add("armadura");
    if (k.includes("conquistador")) resultado.add("conquistador");
    return [...resultado];
}

function textoHaki(lista) {
    if (!Array.isArray(lista) || !lista.length) return "Sin dato";
    const nombres = {
        observacion: "Haki de Observación",
        armadura: "Haki de Armadura",
        conquistador: "Haki del Conquistador"
    };
    return lista.map(k => nombres[k] || k).join(", ");
}

function puntuarHaki(personaje, elegidos) {
    const bruto = clave(personaje.haki);
    if (!bruto || bruto === "desconocido" || bruto === "sin dato") return null;
    const disponibles = normalizarHaki(personaje.haki);
    if (!Array.isArray(elegidos) || !elegidos.length) return null;
    if (elegidos.includes("ninguno")) return disponibles.length === 0 ? 1 : 0;
    if (!disponibles.length) return 0;
    const setA = new Set(disponibles);
    const setB = new Set(elegidos);
    let comunes = 0;
    setB.forEach(k => { if (setA.has(k)) comunes++; });
    // Para preferencias de Haki, basta con que el personaje tenga los tipos que eligió el usuario;
    // no se penaliza que también posea otros tipos.
    return setB.size ? comunes / setB.size : 0;
}

function margenNumerico(objetivo) {
    // El margen es ±10 %. Usamos al menos una unidad para evitar un margen nulo
    // cuando se introduce una edad de 0 o una altura muy pequeña.
    return Math.max(1, Math.abs(objetivo) * TOLERANCIA_NUMERICA);
}

function dentroDelMargen(valor, objetivo) {
    if (!numeroValido(valor) || !numeroValido(objetivo)) return true;
    return Math.abs(valor - objetivo) <= margenNumerico(objetivo);
}

function puntuarNumeroDentroDelMargen(valor, objetivo) {
    if (!numeroValido(valor) || !numeroValido(objetivo)) return null;
    const margen = margenNumerico(objetivo);
    const diferencia = Math.abs(valor - objetivo);
    if (diferencia > margen) return 0;
    // Coincidencia exacta = 100 % del peso del atributo; en el límite de ±10 % = 50 %.
    // Los personajes fuera del margen se excluyen antes de puntuar.
    return Math.max(0.5, 1 - (diferencia / margen) * 0.5);
}

function puntuarEdad(edadPersonaje, edadObjetivo) {
    if (!numeroValido(edadPersonaje) || !numeroValido(edadObjetivo)) return null;
    return puntuarNumeroDentroDelMargen(edadPersonaje, edadObjetivo);
}

function puntuarAltura(alturaPersonaje, alturaObjetivo) {
    if (!numeroValido(alturaPersonaje) || !numeroValido(alturaObjetivo) || alturaPersonaje <= 0 || alturaObjetivo <= 0) return null;
    return puntuarNumeroDentroDelMargen(alturaPersonaje, alturaObjetivo);
}

function puntuarOrigen(origenPersonaje, origenObjetivo) {
    if (!origenPersonaje || clave(origenPersonaje) === "desconocido") return null;
    const origen = clave(origenPersonaje);
    const objetivo = normalizarOrigen(origenObjetivo);

    // "Grand Line" no aclara en qué mitad vive el personaje: coincidencia parcial con ambas.
    if (origen === "grand line" && ["paraíso", "nuevo mundo"].includes(objetivo)) return 0.5;

    // Algunos registros contienen la isla/reino en vez del mar o mitad de la ruta.
    const zonasConocidas = {
        "east blue": ["orange town", "reino de goa"],
        "south blue": ["south blue (isla kutsukku)"],
        "paraíso": ["skypiea", "water 7", "thriller bark", "reino de ryugu", "reino de ryugu (distrito gyojin)"],
        "nuevo mundo": ["wano", "pais de wano", "whole cake island", "totto land", "zou", "sphinx", "potato island", "topping island", "poripori island", "yakigashi island", "punk hazard"]
    };
    if (normalizarOrigen(origenPersonaje) === objetivo) return 1;
    if ((zonasConocidas[objetivo] || []).includes(origen)) return 1;
    return 0;
}

function puntuarPreferenciaRecompensa(personaje, preferencia) {
    if (!numeroValido(personaje.recompensa) || personaje.recompensa < 0) return null;
    const hayRecompensa = personaje.recompensa > 0;
    if (clave(preferencia) === "si") return hayRecompensa ? 1 : 0;
    if (clave(preferencia) === "no") return hayRecompensa ? 0 : 1;
    return null;
}

function opcionesAleatorias(id) {
    const pregunta = preguntas.find(p => p.id === id);
    if (!pregunta) return [];
    return pregunta.opciones.filter(op => clave(op) !== clave(ETIQUETA_IGUAL));
}

function hayPersonajeParaGenero(categoria) {
    return DATOS_PERSONAJES.some(p => puntuarGenero(p, categoria) > 0);
}


function hayPersonajeParaFruta(categoria) {
    return DATOS_PERSONAJES.some(p => puntuarTipoFruta(p, categoria) > 0);
}

function opcionesConResultados(id, comprobacion) {
    return opcionesAleatorias(id).filter(comprobacion);
}

function valorAleatorioPara(id) {
    if (!DATOS_PERSONAJES.length) return null;
    if (id === "genero") {
        const opciones = opcionesConResultados(id, hayPersonajeParaGenero);
        return elegirAzar(opciones.length ? opciones : opcionesAleatorias(id));
    }
    if (id === "edad") {
        return elegirAzar(unicos(DATOS_PERSONAJES.map(p => p.edad).filter(numeroValido)));
    }
    if (id === "altura") {
        return elegirAzar(unicos(DATOS_PERSONAJES.map(p => p.altura).filter(v => numeroValido(v) && v > 0)));
    }
    if (id === "origen") return elegirAzar(opcionesConResultados(id, option => DATOS_PERSONAJES.some(p => puntuarOrigen(p.origen, option) > 0)));
    if (id === "quiereFruta") return elegirAzar(["Sí", "No"]);
    if (id === "tipoFruta") {
        const opciones = opcionesConResultados(id, hayPersonajeParaFruta);
        return elegirAzar(opciones.length ? opciones : opcionesAleatorias(id));
    }
    if (id === "haki") {
        const combinaciones = DATOS_PERSONAJES.map(p => normalizarHaki(p.haki)).filter(v => v.length);
        const clavesUnicas = new Map([["ninguno", ["ninguno"]]]);
        combinaciones.forEach(v => clavesUnicas.set([...v].sort().join("|"), [...v].sort()));
        return elegirAzar([...clavesUnicas.values()]);
    }
    if (id === "recompensa") return elegirAzar(["Sí", "No"]);
    return null;
}

function resolverIndiferentes() {
    const perfil = { ...respuestas };
    const sorteos = {};
    // Conservamos si la persona pulsó realmente «Me da igual», aunque luego sorteemos un valor.
    // Esto permite tratar los campos vacíos del Excel de forma distinta a una preferencia concreta.
    const indiferentes = {
        genero: respuestas.genero === ETIQUETA_IGUAL,
        edad: respuestas.edad === VALOR_ALEATORIO,
        altura: respuestas.altura === VALOR_ALEATORIO,
        origen: respuestas.origen === ETIQUETA_IGUAL,
        quiereFruta: respuestas.quiereFruta === ETIQUETA_IGUAL,
        tipoFruta: respuestas.tipoFruta === ETIQUETA_IGUAL,
        haki: Array.isArray(respuestas.haki) && respuestas.haki.includes(ETIQUETA_IGUAL),
        recompensa: respuestas.recompensa === ETIQUETA_IGUAL
    };

    // Si la preferencia sobre tener fruta era indiferente, usamos el sorteo realizado al pasar esa pregunta.
    if (perfil.quiereFruta === ETIQUETA_IGUAL) {
        perfil.quiereFruta = frutaIndiferenteResuelta || valorAleatorioPara("quiereFruta");
        sorteos.quiereFruta = perfil.quiereFruta;
    }

    ["genero", "origen", "recompensa"].forEach(id => {
        if (perfil[id] === ETIQUETA_IGUAL) {
            perfil[id] = valorAleatorioPara(id);
            sorteos[id] = perfil[id];
        }
    });
    ["edad", "altura"].forEach(id => {
        if (perfil[id] === VALOR_ALEATORIO) {
            perfil[id] = valorAleatorioPara(id);
            sorteos[id] = perfil[id];
        }
    });

    if (Array.isArray(perfil.haki) && perfil.haki.includes(ETIQUETA_IGUAL)) {
        perfil.haki = valorAleatorioPara("haki") || [];
        sorteos.haki = perfil.haki;
    } else if (Array.isArray(perfil.haki)) {
        perfil.haki = perfil.haki.map(v => {
            if (v === "Haki de Observación") return "observacion";
            if (v === "Haki de Armadura") return "armadura";
            if (v === "Haki del Conquistador") return "conquistador";
            if (v === "Ninguno") return "ninguno";
            return v;
        });
    }

    if (perfil.quiereFruta === "No") {
        perfil.tipoFruta = null;
        delete sorteos.tipoFruta;
    } else if (perfil.tipoFruta === ETIQUETA_IGUAL) {
        perfil.tipoFruta = valorAleatorioPara("tipoFruta");
        sorteos.tipoFruta = perfil.tipoFruta;
    }

    return { perfil, sorteos, indiferentes };
}

function calcularCoincidencia(personaje, perfil, indiferentes = {}) {
    const aportes = [];
    const criteriosConDato = [];
    function add(id, score) {
        const datoConocido = score !== null && score !== undefined && Number.isFinite(score);
        let puntuacion;

        if (datoConocido) {
            puntuacion = Math.max(0, Math.min(1, score));
            criteriosConDato.push(id);
        } else {
            // Un campo vacío no se convierte en coincidencia si el usuario eligió una respuesta concreta.
            // Solo cuando pulsó «Me da igual» se permite un valor neutro del 50 % para ese campo.
            puntuacion = indiferentes[id] ? 0.5 : 0;
        }

        aportes.push({
            id,
            peso: PESOS[id],
            score: puntuacion,
            datoConocido,
            datoNeutro: !datoConocido && Boolean(indiferentes[id])
        });
    }

    const preguntasActivas = new Set(preguntas.map(pregunta => pregunta.id));
    if (preguntasActivas.has("genero")) add("genero", puntuarGenero(personaje, perfil.genero));
    if (preguntasActivas.has("edad")) add("edad", puntuarEdad(personaje.edad, perfil.edad));
    if (preguntasActivas.has("altura")) add("altura", puntuarAltura(personaje.altura, perfil.altura));
    if (preguntasActivas.has("origen")) add("origen", puntuarOrigen(personaje.origen, perfil.origen));
    if (preguntasActivas.has("quiereFruta")) add("quiereFruta", puntuarQuiereFruta(personaje, perfil.quiereFruta));
    if (preguntasActivas.has("tipoFruta") && perfil.quiereFruta !== "No" && perfil.tipoFruta) {
        add("tipoFruta", puntuarTipoFruta(personaje, perfil.tipoFruta));
    }
    if (preguntasActivas.has("haki")) add("haki", puntuarHaki(personaje, perfil.haki));
    if (preguntasActivas.has("recompensa")) add("recompensa", puntuarPreferenciaRecompensa(personaje, perfil.recompensa));

    const pesoEsperado = aportes.reduce((total, a) => total + a.peso, 0);
    const pesoDisponible = aportes.reduce((total, a) => total + (a.datoConocido ? a.peso : 0), 0);
    const puntos = aportes.reduce((total, a) => total + a.peso * a.score, 0);
    const porcentaje = pesoEsperado ? Math.round((puntos / pesoEsperado) * 100) : 0;
    const cobertura = pesoEsperado ? Math.round((pesoDisponible / pesoEsperado) * 100) : 0;
    return {
        porcentaje,
        aportes,
        pesoDisponible,
        pesoEsperado,
        cobertura,
        criteriosEvaluados: criteriosConDato.length,
        criteriosPosibles: aportes.length
    };
}

function puntuarQuiereFruta(personaje, preferencia) {
    const tiene = estadoFruta(personaje);
    if (tiene === null) return null;
    const e = clave(preferencia);
    if (e === "si") return tiene ? 1 : 0;
    if (e === "no") return tiene ? 0 : 1;
    return null;
}

function deduplicarPersonajes(lista) {
    const vistos = new Set();
    return lista.filter(p => {
        const firma = [p.nombre, p.edad, p.altura, p.origen, p.sexo, p.estado, p.frutaNombre, p.frutaTipo, p.raza, p.recompensa, p.haki]
            .map(v => clave(v)).join("¦");
        if (vistos.has(firma)) return false;
        vistos.add(firma);
        return true;
    });
}

function cumpleMargenesNumericos(personaje, perfil, indiferentes = {}) {
    // Si el usuario introdujo una edad/altura concreta, el personaje necesita tener ese dato
    // y estar dentro del margen de ±10 %. Solo «Me da igual» permite que falte el dato.
    if (numeroValido(perfil.edad)) {
        if (!numeroValido(personaje.edad) && !indiferentes.edad) return false;
        if (numeroValido(personaje.edad) && !dentroDelMargen(personaje.edad, perfil.edad)) return false;
    }
    if (numeroValido(perfil.altura)) {
        if (!numeroValido(personaje.altura) && !indiferentes.altura) return false;
        if (numeroValido(personaje.altura) && !dentroDelMargen(personaje.altura, perfil.altura)) return false;
    }
    return true;
}

function buscarMejoresPersonajes(perfil, indiferentes = {}) {
    return deduplicarPersonajes(DATOS_PERSONAJES)
        .filter(personaje => cumpleMargenesNumericos(personaje, perfil, indiferentes))
        .map(personaje => ({
            personaje,
            ...calcularCoincidencia(personaje, perfil, indiferentes)
        }))
        .sort((a, b) => b.porcentaje - a.porcentaje || b.cobertura - a.cobertura || b.criteriosEvaluados - a.criteriosEvaluados || a.personaje.nombre.localeCompare(b.personaje.nombre, "es"))
        .slice(0, 3);
}

function formatoNumero(valor) {
    return numeroValido(valor) ? valor.toLocaleString("es-ES") : "Sin dato";
}

function valorSeguro(valor, sustituto = "Sin dato") {
    return valor !== null && valor !== undefined && String(valor).trim() !== "" ? String(valor) : sustituto;
}

function crearElemento(tag, clase, texto) {
    const elemento = document.createElement(tag);
    if (clase) elemento.className = clase;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
}


function obtenerCandidatosImagen(nombre) {

    const nombreOriginal = String(nombre || "").trim();

    const nombreSinParentesis = nombreOriginal
        .replace(/\s*\([^)]*\)\s*$/, "")
        .trim();

    // Equivalencias para nombres que pueden aparecer
    // de forma diferente en el Excel y en las fotografías.
    const alias = {
        "monkey d. luffy": ["Luffy"],
        "roronoa zoro": ["Zoro"],
        "tony tony chopper": ["Chopper", "Choper", "choper"],
        "nico robin": ["Robin"],
        "usopp": ["Ussop", "ussop"],
        "jinbe": ["Jimbe", "jimbe"]
    };

    const ultimoNombre = nombreSinParentesis
        .split(/\s+/)
        .pop();

    return [...new Set([
        nombreOriginal,
        nombreSinParentesis,
        ...(alias[clave(nombreOriginal)] || []),
        ultimoNombre
    ].filter(Boolean))];
}


function asignarImagenPersonaje(imagen, nombre) {

    // Los archivos de imagenes_personajes usan "_" en lugar de espacios
    // (p. ej. "Boa_Hancock.png"), así que se prueba también esa variante.
    const candidatos = [...new Set(
        obtenerCandidatosImagen(nombre).flatMap((candidato) => {
            const sinBarras = candidato.replace(/\//g, "");
            return [
                candidato,
                candidato.replace(/ /g, "_"),
                sinBarras.replace(/ /g, "_")
            ];
        })
    )];

    let indice = 0;

    function probarImagen() {

        if (indice >= candidatos.length) {
            imagen.remove();
            return;
        }

        imagen.src =
            `imagenes_personajes/${encodeURIComponent(candidatos[indice])}.png`;

        indice++;
    }

    imagen.onerror = probarImagen;

    probarImagen();
}

function mostrarResultados(perfil, sorteos, resultados) {
    const contenedor = document.getElementById("resultados-personajes");
    const resumenPerfil = document.getElementById("resumen-perfil-usado");
    const mensaje = document.getElementById("mensaje-resultados");
    if (!contenedor || !resumenPerfil || !mensaje) return;
    contenedor.innerHTML = "";
    resumenPerfil.innerHTML = "";

    mensaje.textContent = DATOS_PERSONAJES.length
        ? `Nivel ${nombreNivel[nivelNormalizado]}: comparación iniciada desde ${DATOS_PERSONAJES.length.toLocaleString("es-ES")} registros de tu Excel. La edad y la altura deben estar dentro de ±10 %; si has elegido un valor concreto, los personajes sin ese dato se descartan. En los demás atributos, los campos vacíos no dan puntos: solo reciben un valor neutro del 50 % cuando has pulsado «Me da igual». Cada ficha indica cuántos criterios tienen datos conocidos. El porcentaje es orientativo, no una probabilidad real.`
        : "No se han podido cargar los personajes. Comprueba que personajes.js está en la misma carpeta que cuestionario.html.";

    const etiquetas = {
        genero: "Género", edad: "Edad", altura: "Altura", origen: "Origen",
        quiereFruta: "Tener Fruta del Diablo", tipoFruta: "Tipo de fruta",
        haki: "Haki", recompensa: "Preferencia de recompensa"
    };
    preguntas.forEach(pregunta => {
        const id = pregunta.id;
        let valor = perfil[id];
        if (id === "edad" || id === "altura") valor = formatoNumero(valor);
        if (id === "altura" && perfil.altura !== null) valor += " cm";
        if (id === "haki") valor = Array.isArray(perfil.haki) && perfil.haki.includes("ninguno") ? "Ninguno" : textoHaki(perfil.haki);
        if (id === "tipoFruta" && perfil.quiereFruta === "No") valor = "No aplica (sin fruta)";
        const sorteado = sorteos[id] !== undefined;
        const li = crearElemento("li", sorteado ? "respuesta-sorteada" : "", `${etiquetas[id]}: ${valorSeguro(valor)}${sorteado ? " (elegido al azar)" : ""}`);
        resumenPerfil.appendChild(li);
    });

    if (!resultados.length) {
        contenedor.appendChild(crearElemento("p", "sin-resultados", "No hay personajes con los datos registrados dentro del margen de ±10 % de edad y altura. Puedes probar otra edad o altura, o completar los datos que faltan en el Excel."));
        return;
    }

    resultados.forEach((resultado, indice) => {

    const p = resultado.personaje;

    // El primer personaje tendrá una tarjeta especial
    const tarjeta = crearElemento(
        "article",
        indice === 0
            ? "tarjeta-resultado tarjeta-principal"
            : "tarjeta-resultado tarjeta-alternativa"
    );

    // Crear y cargar la fotografía
    const imagen = document.createElement("img");

    imagen.className = "imagen-personaje";
    imagen.alt = `Imagen de ${p.nombre}`;
    imagen.loading = "lazy";

    asignarImagenPersonaje(imagen, p.nombre);

    const cabecera = crearElemento("div", "cabecera-resultado");
    cabecera.appendChild(crearElemento("span", "puesto-resultado", `#${indice + 1}`));
    const titulo = crearElemento("h3", "nombre-resultado", p.nombre);
    cabecera.appendChild(titulo);
    const puntuacion = crearElemento("strong", "porcentaje-resultado", `${resultado.porcentaje}%`);
    cabecera.appendChild(puntuacion);

    const barra = crearElemento("div", "barra-coincidencia");
    const relleno = crearElemento("div", "barra-coincidencia-relleno");
    relleno.style.width = `${resultado.porcentaje}%`;
    relleno.setAttribute("aria-label", `Coincidencia ${resultado.porcentaje}%`);
    barra.appendChild(relleno);

    // La principal muestra primero nombre y porcentaje, luego la barra y la imagen.
    // Las dos alternativas conservan el orden visual anterior: imagen, cabecera y barra.
    if (indice === 0) {
        tarjeta.appendChild(cabecera);
        tarjeta.appendChild(barra);
        tarjeta.appendChild(imagen);
    } else {
        tarjeta.appendChild(imagen);
        tarjeta.appendChild(cabecera);
        tarjeta.appendChild(barra);
    }

        tarjeta.appendChild(crearElemento("p", "cobertura-datos", `Criterios con datos conocidos: ${resultado.criteriosEvaluados} de ${resultado.criteriosPosibles} (${resultado.cobertura}% del peso aplicable). Los campos vacíos solo reciben un 50 % neutral cuando marcaste «Me da igual».`));

        const datos = crearElemento("div", "datos-resultado");
        const frutaEstado = estadoFruta(p);
        const fruta = frutaEstado === true
            ? valorSeguro(p.frutaNombre, valorSeguro(p.frutaTipo, "Fruta registrada"))
            : frutaEstado === false ? "Sin Fruta del Diablo (confirmado)" : "Sin dato";
        const recompensaTexto = numeroValido(p.recompensa)
            ? (p.recompensa > 0 ? `${formatoNumero(p.recompensa)} berries` : "Sin recompensa (confirmado)")
            : "Sin dato";
        const campos = [
            ["Edad", numeroValido(p.edad) ? `${formatoNumero(p.edad)} años` : "Sin dato"],
            ["Altura", numeroValido(p.altura) ? `${formatoNumero(p.altura)} cm` : "Sin dato"],
            ["Género", valorSeguro(p.sexo)],
            ["Origen", valorSeguro(p.origen)],
            ["Estado", valorSeguro(p.estado)],
            ["Raza", valorSeguro(p.raza)],
            ["Fruta", fruta],
            ["Haki", valorSeguro(p.haki)],
            ["Recompensa", recompensaTexto]
        ];
        campos.forEach(([label, valor]) => {
            const item = crearElemento("p", "dato-resultado");
            item.appendChild(crearElemento("span", "dato-etiqueta", `${label}: `));
            item.appendChild(document.createTextNode(valor));
            datos.appendChild(item);
        });
        tarjeta.appendChild(datos);

        const motivos = resultado.aportes
            .filter(a => a.score >= 0.75)
            .map(a => ({ id: a.id, texto: etiquetas[a.id] || a.id }));
        if (motivos.length) {
            tarjeta.appendChild(crearElemento("p", "coincidencias-nota", `Coincide especialmente en: ${motivos.map(m => m.texto).join(", ")}.`));
        }

        if (resultado.porcentaje > 0) {
            const observacion = crearElemento("p", "nota-provisional", "Resultado orientativo de prueba; algunos datos de la base aún están incompletos.");
            tarjeta.appendChild(observacion);
        }
        contenedor.appendChild(tarjeta);
    });
}

function finalizarCuestionario() {
    if (!DATOS_PERSONAJES.length) {
        mensajeError.textContent = "No se han cargado los datos de personajes. Comprueba que personajes.js está en esta carpeta.";
        return;
    }
    panelPregunta.hidden = true;
    pantallaFinal.hidden = false;

    const { perfil, sorteos, indiferentes } = resolverIndiferentes();
    ultimoPerfilResuelto = perfil;
    const resultados = buscarMejoresPersonajes(perfil, indiferentes);
    mostrarResultados(perfil, sorteos, resultados);

    // Guardamos las respuestas originales y el perfil sorteado para poder depurarlo después.
    try {
        sessionStorage.setItem("onePieceMatchRespuestas", JSON.stringify(respuestas));
        sessionStorage.setItem("onePieceMatchPerfilResuelto", JSON.stringify(perfil));
        sessionStorage.setItem("onePieceMatchResultados", JSON.stringify(resultados.map(r => ({ nombre: r.personaje.nombre, porcentaje: r.porcentaje }))));
    } catch (error) {
        console.info("No se pudieron guardar los resultados de sesión.");
    }
    console.log("Respuestas originales:", { ...respuestas });
    console.log("Perfil usado para la búsqueda:", perfil);
    console.log("Mejores coincidencias:", resultados);
}

formulario.addEventListener("submit", evento => {
    evento.preventDefault();
    if (!guardarRespuestaActual()) return;

    if (preguntas[pasoActual].id === "quiereFruta") {
        if (respuestas.quiereFruta === ETIQUETA_IGUAL) {
            // Elegimos una sola vez y mantenemos el resultado si el usuario navega hacia atrás.
            if (frutaIndiferenteResuelta === null) {
                frutaIndiferenteResuelta = elegirAzar(["Sí", "No"]);
            }
        } else {
            frutaIndiferenteResuelta = null;
        }

        if (frutaDeseadaResueltaParaNavegacion() === "No") {
            delete respuestas.tipoFruta;
        }
    }

    let siguientePaso = pasoActual + 1;
    // En el nivel difícil, la pregunta de tipo de fruta se omite si no quiere fruta.
    if (siguientePaso < preguntas.length &&
        preguntas[siguientePaso].id === "tipoFruta" &&
        frutaDeseadaResueltaParaNavegacion() === "No") {
        delete respuestas.tipoFruta;
        siguientePaso++;
    }

    if (siguientePaso < preguntas.length) {
        pasoActual = siguientePaso;
        mostrarPregunta();
    } else {
        finalizarCuestionario();
    }
});

botonAnterior.addEventListener("click", () => {
    guardarSinValidar();
    let pasoAnterior = pasoActual - 1;
    // Si desde Haki se vuelve atrás y no quiere fruta, se salta el tipo de fruta.
    if (pasoAnterior >= 0 &&
        preguntas[pasoAnterior].id === "tipoFruta" &&
        frutaDeseadaResueltaParaNavegacion() === "No") {
        pasoAnterior--;
    }
    pasoActual = Math.max(0, pasoAnterior);
    mostrarPregunta();
});

botonReiniciar.addEventListener("click", () => {
    Object.keys(respuestas).forEach(claveRespuesta => delete respuestas[claveRespuesta]);
    pasoActual = 0;
    ultimoPerfilResuelto = null;
    frutaIndiferenteResuelta = null;
    pantallaFinal.hidden = true;
    panelPregunta.hidden = false;
    mostrarPregunta();
});

if (!DATOS_PERSONAJES.length) {
    console.warn("One Piece Match: no se ha cargado window.ONE_PIECE_PERSONAJES. Asegúrate de incluir personajes.js antes de este archivo.");
}
crearProgreso();
mostrarPregunta();
