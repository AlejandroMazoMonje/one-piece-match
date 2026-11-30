

// ==========================================
// ONE PIECE MATCH - MOTOR DEL QUIZ
// ==========================================

// CONFIGURACIÓN DE LA PARTIDA

const cantidadPorNivel = {
    "Fácil": 3,
    "Media": 3,
    "Difícil": 3
};

// Puntuación por pregunta según su dificultad
const puntosPorDificultad = {
    "Fácil": 1,
    "Media": 2,
    "Difícil": 3
};

// ==========================================
// VARIABLES DE LA PARTIDA
// ==========================================

let preguntasPartida = [];
let preguntaActual = 0;

let puntosTotales = 0;
let aciertos = 0;
let preguntaRespondida = false;

let respuestaSeleccionadaActual = null;
let respuestasQuiz = [];

// ==========================================
// ELEMENTOS HTML
// ==========================================

const pantallaInicio = document.getElementById("pantalla-inicio-quiz");
const pantallaPregunta = document.getElementById("pantalla-pregunta-quiz");
const pantallaResultado = document.getElementById("pantalla-resultado-quiz");

const botonComenzar = document.getElementById("comenzar-quiz");
const botonSiguiente = document.getElementById("siguiente-quiz");
const botonContinuar = document.getElementById("continuar-cuestionario");

const progreso = document.getElementById("progreso-quiz");
const dificultad = document.getElementById("dificultad-quiz");
const textoPregunta = document.getElementById("texto-pregunta-quiz");
const opciones = document.getElementById("opciones-quiz");
const feedback = document.getElementById("feedback-quiz");

const mensajeResultado = document.getElementById("mensaje-resultado-quiz");
const nivelAsignado = document.getElementById("nivel-asignado-quiz");

// ==========================================
// MEZCLAR PREGUNTAS ALEATORIAMENTE
// ==========================================

function mezclarArray(array) {

    const copia = [...array];

    for (let i = copia.length - 1; i > 0; i--) {

        const j = Math.floor(Math.random() * (i + 1));

        [copia[i], copia[j]] = [copia[j], copia[i]];
    }

    return copia;
}

// ==========================================
// PREPARAR LAS PREGUNTAS DE LA PARTIDA
// ==========================================


function prepararPreguntas() {

    const banco = window.bancoPreguntas;

    if (!banco) {
        throw new Error("No se ha encontrado el banco de preguntas.");
    }

    const preguntasSeleccionadas = [];

    for (const nivel of Object.keys(cantidadPorNivel)) {

        const preguntasNivel = banco[nivel];

        if (!Array.isArray(preguntasNivel)) {
            throw new Error(`No encuentro las preguntas del nivel ${nivel}.`);
        }

        const cantidad = cantidadPorNivel[nivel];

        if (preguntasNivel.length < cantidad) {
            throw new Error(`No hay suficientes preguntas de nivel ${nivel}.`);
        }

        // Seleccionamos preguntas al azar
        const seleccion = mezclarArray(preguntasNivel).slice(0, cantidad);

        // Añadimos las preguntas seleccionadas
        seleccion.forEach(pregunta => {

            preguntasSeleccionadas.push({
                ...pregunta,
                dificultad: nivel
            });

        });

    } // Aquí termina el bucle FOR

    // Mezclamos todas las preguntas para que
    // no aparezcan ordenadas por dificultad

    return mezclarArray(preguntasSeleccionadas);
}


// ==========================================
// COMENZAR PARTIDA
// ==========================================

function comenzarQuiz() {

    try {

        preguntasPartida = prepararPreguntas();

        preguntaActual = 0;
        puntosTotales = 0;
        aciertos = 0;
        respuestasQuiz = [];
        respuestaSeleccionadaActual = null;

        pantallaInicio.hidden = true;
        pantallaResultado.hidden = true;
        pantallaPregunta.hidden = false;

        mostrarPregunta();

    } catch (error) {

        console.error(error);

        alert("No se ha podido iniciar el Quiz. Revisa el archivo preguntasquiz.js.");

    }
}

// ==========================================
// MOSTRAR UNA PREGUNTA
// ==========================================

function mostrarPregunta() {

    const pregunta = preguntasPartida[preguntaActual];

    respuestaSeleccionadaActual = null;

    preguntaRespondida = false;

    progreso.textContent =
        `Pregunta ${preguntaActual + 1} de ${preguntasPartida.length}`;

    dificultad.textContent = pregunta.dificultad;

    textoPregunta.textContent = pregunta.pregunta;

    feedback.textContent = "";

    opciones.innerHTML = "";

    botonSiguiente.disabled = true;

    botonSiguiente.textContent =
        preguntaActual === preguntasPartida.length - 1
            ? "Ver resultados →"
            : "Siguiente →";

    // Preparar las cuatro respuestas

    const letras = ["A", "B", "C", "D"];

    letras.forEach((letra, indice) => {

        const textoOpcion = pregunta[`opcion_${letra.toLowerCase()}`];

        const etiqueta = document.createElement("label");
        etiqueta.className = "opcion-quiz";

        const radio = document.createElement("input");

        radio.type = "radio";
        radio.name = "respuesta-quiz";
        radio.value = letra;

        const texto = document.createElement("span");

        texto.textContent = textoOpcion;

        radio.addEventListener("change", () => {

            respuestaSeleccionadaActual = letra;

            botonSiguiente.disabled = false;
        });

        etiqueta.appendChild(radio);
        etiqueta.appendChild(texto);

        opciones.appendChild(etiqueta);

    });
}

// ==========================================
// COMPROBAR RESPUESTA
// ==========================================



    function comprobarRespuesta(pregunta, respuestaElegida) {

        const correcta =
            String(pregunta.respuesta_correcta).trim().toUpperCase();

        const esCorrecta = respuestaElegida === correcta;

    // Sumar puntos si ha acertado
        if (esCorrecta) {

            const puntos = puntosPorDificultad[pregunta.dificultad];

            puntosTotales += puntos;
            aciertos++;

    }

    // Guardar la respuesta elegida para la revisión final
        const claveOpcion = `opcion_${respuestaElegida.toLowerCase()}`;

        respuestasQuiz.push({
            pregunta: pregunta.pregunta,
            respuestaUsuario: pregunta[claveOpcion],
            correcta: esCorrecta
        });

    }


// ==========================================
// PASAR A LA SIGUIENTE PREGUNTA
// ==========================================

function siguientePregunta() {

    if (respuestaSeleccionadaActual === null) {
        return;
    }

    botonSiguiente.disabled = true;

    const pregunta = preguntasPartida[preguntaActual];

    // Corregir y guardar la respuesta
    comprobarRespuesta(pregunta, respuestaSeleccionadaActual);

    preguntaActual++;

    if (preguntaActual < preguntasPartida.length) {

        mostrarPregunta();

    } else {

        mostrarResultado();

    }
}

// ==========================================
// CALCULAR EL NIVEL DEL USUARIO
// ==========================================

function calcularNivel() {

    if (puntosTotales <= 5) {
        return "facil";
    }

    if (puntosTotales <= 12) {
        return "medio";
    }

    return "dificil";
}

// ==========================================
// MOSTRAR RESULTADOS
// ==========================================


function mostrarResultado() {

    pantallaPregunta.hidden = true;
    pantallaResultado.hidden = false;

    const nivel = calcularNivel();

    const nombresNivel = {
        "facil": "Fácil",
        "medio": "Medio",
        "dificil": "Difícil"
    };

    mensajeResultado.textContent =
        `Has acertado ${aciertos} de ${preguntasPartida.length} preguntas.`;

    nivelAsignado.textContent =
        `Tu nivel es: ${nombresNivel[nivel]}`;

    // Guardar el nivel para continuar
    botonContinuar.dataset.nivel = nivel;

    // ======================================
    // REVISIÓN DE LAS RESPUESTAS
    // ======================================

    const revision = document.getElementById("revision-quiz");

    revision.innerHTML = "";

    respuestasQuiz.forEach((respuesta, indice) => {

        const elemento = document.createElement("article");

        elemento.className = respuesta.correcta
            ? "revision-item revision-acertada"
            : "revision-item revision-fallada";

        const pregunta = document.createElement("h3");

        pregunta.textContent =
            `Pregunta ${indice + 1}: ${respuesta.pregunta}`;

        const respuestaUsuario = document.createElement("p");

        respuestaUsuario.textContent =
            `Tu respuesta: ${respuesta.respuestaUsuario}`;

        const resultado = document.createElement("p");

        resultado.textContent = respuesta.correcta
            ? "✓ Respuesta acertada"
            : "✗ Respuesta no acertada";

        elemento.appendChild(pregunta);
        elemento.appendChild(respuestaUsuario);
        elemento.appendChild(resultado);

        revision.appendChild(elemento);

    });

}



// ==========================================
// CONTINUAR AL CUESTIONARIO DE PERFIL
// ==========================================

function continuarCuestionario() {

    const nivel = botonContinuar.dataset.nivel;

    if (!nivel) {
        return;
    }

    window.location.href = `cuestionario.html?nivel=${nivel}`;
}

// ==========================================
// CONECTAR LOS BOTONES
// ==========================================

botonComenzar.addEventListener("click", comenzarQuiz);

botonSiguiente.addEventListener("click", siguientePregunta);

botonContinuar.addEventListener("click", continuarCuestionario);
