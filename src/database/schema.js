export const SCHEMA = `
  CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario INTEGER PRIMARY KEY,
    nombre TEXT NOT NULL,
    apellido TEXT NOT NULL,
    fecha_creacion TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_eliminacion TEXT
  );

  CREATE TABLE IF NOT EXISTS canciones (
    id_cancion INTEGER PRIMARY KEY,
    id_usuario INTEGER NOT NULL,
    nombre TEXT NOT NULL,
    tempo INTEGER,
    fecha_creacion TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    tonalidades TEXT NOT NULL,
    fecha_eliminacion TEXT,

    CHECK (tempo IS NULL OR tempo > 0),

    FOREIGN KEY (id_usuario)
      REFERENCES usuarios(id_usuario)
      ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS categorias (
    id_categoria INTEGER PRIMARY KEY,
    id_usuario INTEGER,
    nombre TEXT NOT NULL,
    publico INTEGER NOT NULL DEFAULT 0,
    tipo TEXT NOT NULL DEFAULT 'genero',

    CHECK (publico IN (0, 1)),
    CHECK (tipo IN ('genero', 'tematica', 'instrumento')),

    UNIQUE (id_usuario, nombre),

    FOREIGN KEY (id_usuario)
      REFERENCES usuarios(id_usuario)
      ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS canciones_categorias (
    id_cancion_categoria INTEGER PRIMARY KEY,
    id_cancion INTEGER NOT NULL,
    id_categoria INTEGER NOT NULL,

    FOREIGN KEY (id_cancion)
      REFERENCES canciones(id_cancion)
      ON DELETE CASCADE ON UPDATE CASCADE,

    FOREIGN KEY (id_categoria)
      REFERENCES categorias(id_categoria)
      ON DELETE CASCADE ON UPDATE CASCADE
  );

  CREATE TABLE IF NOT EXISTS listas (
    id_lista INTEGER PRIMARY KEY,
    id_usuario INTEGER NOT NULL,
    nombre TEXT NOT NULL,
    fecha_creacion TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_eliminacion TEXT,

    FOREIGN KEY (id_usuario)
      REFERENCES usuarios(id_usuario)
      ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS listas_canciones (
    id_lista_cancion INTEGER PRIMARY KEY,
    id_lista INTEGER NOT NULL,
    id_cancion INTEGER NOT NULL,
    posicion INTEGER NOT NULL,
    grupo TEXT,

    CHECK (
      grupo IS NULL OR
      grupo IN ('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H',
                'I', 'J', 'K', 'L', 'M', 'N', 'O')
    ),

    UNIQUE (id_lista, posicion),

    FOREIGN KEY (id_lista)
      REFERENCES listas(id_lista)
      ON DELETE CASCADE ON UPDATE CASCADE,

    FOREIGN KEY (id_cancion)
      REFERENCES canciones(id_cancion)
      ON DELETE CASCADE ON UPDATE CASCADE
  );
`;