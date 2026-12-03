import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDatabase } from './database';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

// Realizar peticiones autenticadas
async function fetchAPI(endpoint, token) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const detalle = await response.text();

    throw new Error(
      `Error en ${endpoint}: HTTP ${response.status}. ${detalle}`
    );
  }

  return response.json();
}

// Sincronizar todos los datos del usuario
export async function sincronizarDatos() {
  try {
    if (!API_URL) {
      throw new Error('No se ha configurado EXPO_PUBLIC_API_URL.');
    }

    const token = await AsyncStorage.getItem('userToken');

    if (!token) {
      throw new Error('No existe una sesión activa.');
    }

    const db = await getDatabase();

    // 1. Obtener información del usuario
    const respuestaUsuario = await fetchAPI('/auth/me', token);
    const usuario = respuestaUsuario.usuario;

    if (!usuario?.id_usuario) {
      throw new Error('No se pudo identificar al usuario.');
    }

    const idUsuario = Number(usuario.id_usuario);

    // 2. Descargar información principal
    const [canciones, categorias, listas] = await Promise.all([
      fetchAPI('/canciones', token),
      fetchAPI('/categorias', token),
      fetchAPI('/listas', token),
    ]);

    // Validar respuestas
    if (
      !Array.isArray(canciones) ||
      !Array.isArray(categorias) ||
      !Array.isArray(listas)
    ) {
      throw new Error('La API devolvió datos con un formato inesperado.');
    }

    // 3. Descargar relaciones de canciones y categorías
    const relacionesCanciones = await Promise.all(
      canciones.map(async (cancion) => {
        const categoriasCancion = await fetchAPI(
          `/canciones/${cancion.id_cancion}/categorias`,
          token
        );

        return {
          idCancion: cancion.id_cancion,
          categorias: categoriasCancion,
        };
      })
    );

    // 4. Descargar canciones de cada lista
    const relacionesListas = await Promise.all(
      listas.map(async (lista) => {
        const cancionesLista = await fetchAPI(
          `/listas/${lista.id_lista}/canciones`,
          token
        );

        return {
          idLista: lista.id_lista,
          canciones: cancionesLista,
        };
      })
    );

    // Validar relaciones
    if (
      relacionesCanciones.some((r) => !Array.isArray(r.categorias)) ||
      relacionesListas.some((r) => !Array.isArray(r.canciones))
    ) {
      throw new Error('La API devolvió relaciones con formato inválido.');
    }

    // 5. Guardar todo en SQLite
    await db.withTransactionAsync(async () => {
      // Limpiar datos anteriores del usuario
      await db.runAsync(
        `DELETE FROM usuarios WHERE id_usuario = ?`,
        idUsuario
      );

      // Insertar usuario
      await db.runAsync(
        `INSERT INTO usuarios
          (id_usuario, nombre, apellido, fecha_creacion)
         VALUES (?, ?, ?, ?)`,
        idUsuario,
        usuario.nombre,
        usuario.apellido,
        usuario.fecha_creacion
      );

      // Insertar categorías
      for (const categoria of categorias) {
        await db.runAsync(
          `INSERT INTO categorias
            (id_categoria, id_usuario, nombre, publico, tipo)
           VALUES (?, ?, ?, ?, ?)`,
          categoria.id_categoria,
          categoria.id_usuario ?? null,
          categoria.nombre,
          categoria.publico ? 1 : 0,
          categoria.tipo
        );
      }

      // Insertar canciones
      for (const cancion of canciones) {
        await db.runAsync(
          `INSERT INTO canciones
            (id_cancion, id_usuario, nombre, tempo,
             fecha_creacion, tonalidades, fecha_eliminacion)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          cancion.id_cancion,
          cancion.id_usuario,
          cancion.nombre,
          cancion.tempo,
          cancion.fecha_creacion,
          typeof cancion.tonalidades === 'string'
            ? cancion.tonalidades
            : JSON.stringify(cancion.tonalidades ?? []),
          cancion.fecha_eliminacion
        );
      }

      // Insertar relaciones canción-categoría
      for (const relacion of relacionesCanciones) {
        for (const categoria of relacion.categorias) {
          await db.runAsync(
            `INSERT INTO canciones_categorias
              (id_cancion, id_categoria)
             VALUES (?, ?)`,
            relacion.idCancion,
            categoria.id_categoria
          );
        }
      }

      // Insertar listas
      for (const lista of listas) {
        await db.runAsync(
          `INSERT INTO listas
            (id_lista, id_usuario, nombre,
             fecha_creacion, fecha_eliminacion)
           VALUES (?, ?, ?, ?, ?)`,
          lista.id_lista,
          lista.id_usuario,
          lista.nombre,
          lista.fecha_creacion,
          lista.fecha_eliminacion
        );
      }

      // Insertar relaciones lista-canción
      for (const relacion of relacionesListas) {
        for (const cancion of relacion.canciones) {
          await db.runAsync(
            `INSERT INTO listas_canciones
              (id_lista, id_cancion, posicion, grupo)
             VALUES (?, ?, ?, ?)`,
            relacion.idLista,
            cancion.id_cancion,
            cancion.posicion,
            cancion.grupo
          );
        }
      }
    });

    console.log('Sincronización local completada correctamente.');

    return {
      success: true,
      usuario: idUsuario,
      canciones: canciones.length,
      categorias: categorias.length,
      listas: listas.length,
    };

  } catch (error) {
    console.error('Error durante la sincronización:', error);
    throw error;
  }
}