import { getDatabase } from './database';

// Obtener canciones de un usuario
export async function getCancionesLocal(idUsuario) {
  const db = await getDatabase();

  return db.getAllAsync(
    `SELECT *
     FROM canciones
     WHERE id_usuario = ?
       AND fecha_eliminacion IS NULL
     ORDER BY nombre COLLATE NOCASE ASC`,
    idUsuario
  );
}

// Obtener una canción por su ID
export async function getCancionLocal(idCancion) {
  const db = await getDatabase();

  return db.getFirstAsync(
    `SELECT *
     FROM canciones
     WHERE id_cancion = ?
       AND fecha_eliminacion IS NULL`,
    idCancion
  );
}

// Obtener categorías disponibles para un usuario
// Incluye categorías personales y públicas
export async function getCategoriasLocal(idUsuario) {
  const db = await getDatabase();

  return db.getAllAsync(
    `SELECT *
     FROM categorias
     WHERE id_usuario = ?
        OR (id_usuario IS NULL AND publico = 1)
     ORDER BY tipo, nombre COLLATE NOCASE ASC`,
    idUsuario
  );
}

// Obtener categorías asociadas a una canción
export async function getCategoriasDeCancionLocal(idCancion) {
  const db = await getDatabase();

  return db.getAllAsync(
    `SELECT c.*
     FROM categorias c
     INNER JOIN canciones_categorias cc
       ON c.id_categoria = cc.id_categoria
     WHERE cc.id_cancion = ?
     ORDER BY c.nombre COLLATE NOCASE ASC`,
    idCancion
  );
}

// Obtener listas de un usuario
export async function getListasLocal(idUsuario) {
  const db = await getDatabase();

  return db.getAllAsync(
    `SELECT *
     FROM listas
     WHERE id_usuario = ?
       AND fecha_eliminacion IS NULL
     ORDER BY nombre COLLATE NOCASE ASC`,
    idUsuario
  );
}

// Obtener una lista por su ID
export async function getListaLocal(idLista) {
  const db = await getDatabase();

  return db.getFirstAsync(
    `SELECT *
     FROM listas
     WHERE id_lista = ?
       AND fecha_eliminacion IS NULL`,
    idLista
  );
}

// Obtener canciones pertenecientes a una lista
export async function getCancionesDeListaLocal(idLista) {
  const db = await getDatabase();

  return db.getAllAsync(
    `SELECT
        c.*,
        lc.posicion,
        lc.grupo,
        lc.id_lista_cancion
     FROM listas_canciones lc
     INNER JOIN canciones c
       ON lc.id_cancion = c.id_cancion
     WHERE lc.id_lista = ?
       AND c.fecha_eliminacion IS NULL
     ORDER BY lc.posicion ASC`,
    idLista
  );
}

// Obtener todas las categorías de todas las canciones de una lista
export async function getCategoriasDeListaLocal(idLista) {
  const db = await getDatabase();

  return db.getAllAsync(
    `SELECT DISTINCT cat.*
     FROM listas_canciones lc
     INNER JOIN canciones c
       ON lc.id_cancion = c.id_cancion
     INNER JOIN canciones_categorias cc
       ON c.id_cancion = cc.id_cancion
     INNER JOIN categorias cat
       ON cc.id_categoria = cat.id_categoria
     WHERE lc.id_lista = ?
       AND c.fecha_eliminacion IS NULL
     ORDER BY cat.nombre COLLATE NOCASE ASC`,
    idLista
  );
}


export function parseTonalidadesLocal(cancion) {
  if (!cancion) return null;

  try {
    return {
      ...cancion,
      tonalidades: JSON.parse(cancion.tonalidades),
    };
  } catch (error) {
    console.error(
      'Error al interpretar las tonalidades:',
      error
    );

    return {
      ...cancion,
      tonalidades: [],
    };
  }
}


// TEMPORAL


export async function testQueriesLocal() {
  const db = await getDatabase();

  const idUsuario = 999998;
  const idCancion = 999998;
  const idCategoria = 999998;
  const idLista = 999998;
  const idListaCancion = 999998;

  try {
    await db.withTransactionAsync(async () => {
      // Usuario de prueba
      await db.runAsync(
        `INSERT INTO usuarios
          (id_usuario, nombre, apellido)
         VALUES (?, ?, ?)`,
        idUsuario,
        'Usuario',
        'Prueba'
      );

      // Canción de prueba
      await db.runAsync(
        `INSERT INTO canciones
          (id_cancion, id_usuario, nombre, tempo, tonalidades)
         VALUES (?, ?, ?, ?, ?)`,
        idCancion,
        idUsuario,
        'Canción de consulta local',
        120,
        JSON.stringify(['DO MAYOR', 'SOL MAYOR'])
      );

      // Categoría de prueba
      await db.runAsync(
        `INSERT INTO categorias
          (id_categoria, id_usuario, nombre, publico, tipo)
         VALUES (?, ?, ?, ?, ?)`,
        idCategoria,
        idUsuario,
        'Prueba',
        0,
        'genero'
      );

      // Relación canción-categoría
      await db.runAsync(
        `INSERT INTO canciones_categorias
          (id_cancion_categoria, id_cancion, id_categoria)
         VALUES (?, ?, ?)`,
        idCategoria,
        idCancion,
        idCategoria
      );

      // Lista de prueba
      await db.runAsync(
        `INSERT INTO listas
          (id_lista, id_usuario, nombre)
         VALUES (?, ?, ?)`,
        idLista,
        idUsuario,
        'Lista de consulta local'
      );

      // Relación lista-canción
      await db.runAsync(
        `INSERT INTO listas_canciones
          (id_lista_cancion, id_lista, id_cancion, posicion, grupo)
         VALUES (?, ?, ?, ?, ?)`,
        idListaCancion,
        idLista,
        idCancion,
        1,
        'A'
      );

      // Ejecutar consultas
      const canciones = await getCancionesLocal(idUsuario);
      const listas = await getListasLocal(idUsuario);
      const categorias = await getCategoriasLocal(idUsuario);
      const cancionesLista =
        await getCancionesDeListaLocal(idLista);
      const categoriasCancion =
        await getCategoriasDeCancionLocal(idCancion);

      console.log('Canciones:', canciones);
      console.log('Listas:', listas);
      console.log('Categorías:', categorias);
      console.log('Canciones de la lista:', cancionesLista);
      console.log('Categorías de la canción:', categoriasCancion);

      // Probar interpretación de tonalidades
      const cancionProcesada =
        parseTonalidadesLocal(canciones[0]);

      console.log(
        'Tonalidades procesadas:',
        cancionProcesada.tonalidades
      );

      // Limpieza de datos de prueba
      await db.runAsync(
        `DELETE FROM usuarios WHERE id_usuario = ?`,
        idUsuario
      );
    });

    console.log('Consultas locales probadas correctamente.');
    return true;
  } catch (error) {
    console.error('Error al probar consultas locales:', error);
    throw error;
  }
}
