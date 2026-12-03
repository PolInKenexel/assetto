// server/services/recomendadorListas.js
//
// Este módulo no consulta la base de datos ni modifica listas.
// Recibe una canción de referencia y canciones candidatas,
// calcula sus puntuaciones y devuelve hasta cinco recomendaciones.

const NOTAS = [
    "DO", "DO#", "RE", "RE#", "MI", "FA",
    "FA#", "SOL", "SOL#", "LA", "LA#", "SI"
];

const INDICE_NOTA = new Map(NOTAS.map((nota, indice) => [nota, indice]));

const MAX_RECOMENDACIONES = 5;
const PUNTUACION_MINIMA = 35;

function obtenerTonalidades(valor) {
    let tonalidades = valor;

    if (typeof tonalidades === "string") {
        try {
            tonalidades = JSON.parse(tonalidades);
        } catch {
            return [];
        }
    }

    if (!Array.isArray(tonalidades)) {
        return [];
    }

    return [...new Set(
        tonalidades
            .filter(t => typeof t === "string")
            .map(t => t.trim().toUpperCase())
            .filter(esTonalidadValida)
    )];
}

function esTonalidadValida(tonalidad) {
    const esMenor = tonalidad.endsWith("M");
    const nota = esMenor
        ? tonalidad.slice(0, -1)
        : tonalidad;

    return INDICE_NOTA.has(nota);
}

function separarTonalidad(tonalidad) {
    const menor = tonalidad.endsWith("M");
    const nota = menor
        ? tonalidad.slice(0, -1)
        : tonalidad;

    return {
        nota,
        indice: INDICE_NOTA.get(nota),
        menor
    };
}

function distanciaCirculoQuintas(indiceA, indiceB) {
    const quintaA = (indiceA * 7) % 12;
    const quintaB = (indiceB * 7) % 12;
    const distancia = Math.abs(quintaA - quintaB);

    return Math.min(distancia, 12 - distancia);
}

function puntuarParTonalidades(tonalidadA, tonalidadB) {
    const a = separarTonalidad(tonalidadA);
    const b = separarTonalidad(tonalidadB);

    const diferenciaSemitonos =
        (b.indice - a.indice + 12) % 12;

    const sonRelativas =
        (diferenciaSemitonos === 9 && !a.menor && b.menor) ||
        (diferenciaSemitonos === 3 && a.menor && !b.menor);

    if (sonRelativas) {
        return 95;
    }

    if (a.indice === b.indice) {
        return a.menor === b.menor ? 100 : 82;
    }

    const distancia = distanciaCirculoQuintas(a.indice, b.indice);

    let puntuacion = 100 - (distancia * 13);

    if (a.menor !== b.menor) {
        puntuacion -= 8;
    }

    return Math.max(0, Math.min(100, puntuacion));
}

function puntuarTonalidades(tonalidadesA, tonalidadesB) {
    if (tonalidadesA.length === 0 || tonalidadesB.length === 0) {
        return null;
    }

    let mejorPuntuacion = 0;

    for (const tonalidadA of tonalidadesA) {
        for (const tonalidadB of tonalidadesB) {
            mejorPuntuacion = Math.max(
                mejorPuntuacion,
                puntuarParTonalidades(tonalidadA, tonalidadB)
            );
        }
    }

    return mejorPuntuacion;
}

function obtenerCategorias(cancion) {
    let categorias = cancion.categorias;

    if (typeof cancion.categorias_texto === "string") {
        categorias = cancion.categorias_texto.split("||");
    }

    if (!Array.isArray(categorias)) {
        return [];
    }

    return [...new Set(
        categorias
            .filter(c => typeof c === "string")
            .map(c => c.trim().toLocaleLowerCase())
            .filter(Boolean)
    )];
}

function puntuarCategorias(categoriasA, categoriasB) {
    if (categoriasA.length === 0 || categoriasB.length === 0) {
        return null;
    }

    const conjuntoA = new Set(categoriasA);
    const conjuntoB = new Set(categoriasB);

    const interseccion = [...conjuntoA]
        .filter(categoria => conjuntoB.has(categoria)).length;

    const union = new Set([...conjuntoA, ...conjuntoB]).size;

    return union === 0 ? null : (interseccion / union) * 100;
}

function puntuarTempo(tempoA, tempoB) {
    const a = Number(tempoA);
    const b = Number(tempoB);

    if (
        !Number.isFinite(a) || a <= 0 ||
        !Number.isFinite(b) || b <= 0
    ) {
        return null;
    }

    const diferencias = [
        Math.abs(a - b) / a,
        Math.abs((b / 2) - a) / a,
        Math.abs((b * 2) - a) / a
    ];

    const diferenciaRelativa = Math.min(...diferencias);

    return Math.max(
        0,
        Math.min(100, 100 - (diferenciaRelativa * 100))
    );
}

function calcularPuntuacionPonderada(metricas, pesos) {
    let sumaPonderada = 0;
    let sumaPesos = 0;

    for (const [metrica, puntuacion] of Object.entries(metricas)) {
        if (puntuacion === null) continue;

        const peso = pesos[metrica];
        sumaPonderada += puntuacion * peso;
        sumaPesos += peso;
    }

    return sumaPesos === 0
        ? null
        : sumaPonderada / sumaPesos;
}

function puntuarContraste(
    puntuacionTonalidad,
    puntuacionTempo,
    puntuacionCategorias
) {
    const metricas = {
        tonalidad: puntuacionTonalidad,
        tempo: puntuacionTempo === null
            ? null
            : Math.max(0, 100 - Math.abs(puntuacionTempo - 80) * 2),
        categorias: puntuacionCategorias === null
            ? null
            : 100 - puntuacionCategorias
    };

    return calcularPuntuacionPonderada(metricas, {
        tonalidad: 0.50,
        tempo: 0.25,
        categorias: 0.25
    });
}

function obtenerId(cancion) {
    return Number(cancion?.id_cancion);
}

export function recomendarCanciones({
    cancionReferencia,
    cancionesCandidatas,
    limite = MAX_RECOMENDACIONES
} = {}) {
    if (!cancionReferencia || !Array.isArray(cancionesCandidatas)) {
        return [];
    }

    const limiteSeguro = Number.isInteger(limite)
        ? Math.max(0, Math.min(MAX_RECOMENDACIONES, limite))
        : MAX_RECOMENDACIONES;

    if (limiteSeguro === 0) {
        return [];
    }

    const idReferencia = obtenerId(cancionReferencia);

    const tonalidadesReferencia =
        obtenerTonalidades(cancionReferencia.tonalidades);

    const categoriasReferencia =
        obtenerCategorias(cancionReferencia);

    const resultados = [];

    for (const candidata of cancionesCandidatas) {
        if (!candidata || obtenerId(candidata) === idReferencia) {
            continue;
        }

        const tonalidadesCandidata =
            obtenerTonalidades(candidata.tonalidades);

        const categoriasCandidata =
            obtenerCategorias(candidata);

        const puntuacionTonalidad = puntuarTonalidades(
            tonalidadesReferencia,
            tonalidadesCandidata
        );

        const puntuacionTempo = puntuarTempo(
            cancionReferencia.tempo,
            candidata.tempo
        );

        const puntuacionCategorias = puntuarCategorias(
            categoriasReferencia,
            categoriasCandidata
        );

        const metricas = {
            tonalidad: puntuacionTonalidad,
            tempo: puntuacionTempo,
            categorias: puntuacionCategorias
        };

        const compatibilidad = calcularPuntuacionPonderada(
            metricas,
            {
                tonalidad: 0.40,
                tempo: 0.35,
                categorias: 0.25
            }
        );

        const contraste = puntuarContraste(
            puntuacionTonalidad,
            puntuacionTempo,
            puntuacionCategorias
        );

        if (compatibilidad === null || contraste === null) {
            continue;
        }

        const tipoRecomendacion =
            contraste > compatibilidad
                ? "contraste"
                : "compatible";

        const puntuacion = Math.round(
            Math.max(compatibilidad, contraste)
        );

        if (puntuacion < PUNTUACION_MINIMA) {
            continue;
        }

        resultados.push({
            ...candidata,
            puntuacion,
            tipo_recomendacion: tipoRecomendacion,
            puntuaciones: {
                tonalidad: puntuacionTonalidad === null
                    ? null
                    : Math.round(puntuacionTonalidad),
                tempo: puntuacionTempo === null
                    ? null
                    : Math.round(puntuacionTempo),
                categorias: puntuacionCategorias === null
                    ? null
                    : Math.round(puntuacionCategorias)
            }
        });
    }

    return resultados
        .sort((a, b) => b.puntuacion - a.puntuacion)
        .slice(0, limiteSeguro);
}