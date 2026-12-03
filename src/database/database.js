import * as SQLite from 'expo-sqlite';
import { SCHEMA } from './schema';

const DATABASE_NAME = 'assetto.db';

let databasePromise = null;

export async function getDatabase() {
  if (!databasePromise) {
    databasePromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DATABASE_NAME);

        // Configuracion inicial de SQLite
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;
      `);

        // Crear las tablas si todavia no existen
      await db.execAsync(SCHEMA);

      return db;
    })().catch((error) => {
      databasePromise = null;
      throw error;
    });
  }

  return databasePromise;
}

export async function initializeDatabase() {
  try {
    await getDatabase();
    console.log('Base de datos local inicializada correctamente.');
    return true;
  } catch (error) {
    console.error('Error al inicializar SQLite:', error);
    throw error;
  }
}

// TEMPORAL


export async function testDatabase() {
  const db = await getDatabase();

  try {
    await db.withTransactionAsync(async () => {
      // Registro temporal de prueba
      await db.runAsync(
        `INSERT INTO usuarios
          (id_usuario, nombre, apellido)
         VALUES (?, ?, ?)`,
        999999,
        'Usuario',
        'Prueba'
      );

      // Canción temporal
      await db.runAsync(
        `INSERT INTO canciones
          (id_cancion, id_usuario, nombre, tempo, tonalidades)
         VALUES (?, ?, ?, ?, ?)`,
        999999,
        999999,
        'Canción de prueba SQLite',
        120,
        JSON.stringify(['C', 'G'])
      );

      // Recuperar la canción
      const cancion = await db.getFirstAsync(
        `SELECT * FROM canciones
         WHERE id_cancion = ?`,
        999999
      );

      if (!cancion) {
        throw new Error('No se pudo recuperar la canción de prueba.');
      }

      console.log('Canción recuperada:', cancion);

      // Limpiar registros de prueba
      await db.runAsync(
        `DELETE FROM canciones WHERE id_cancion = ?`,
        999999
      );

      await db.runAsync(
        `DELETE FROM usuarios WHERE id_usuario = ?`,
        999999
      );
    });

    console.log('Prueba SQLite completada correctamente.');
    return true;
  } catch (error) {
    console.error('Prueba SQLite fallida:', error);
    throw error;
  }
}
