// src/app/crear-lista.tsx
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Text, TouchableOpacity, View } from 'react-native';
import {
  BotonPrimario,
  Campo,
  Chip,
  Encabezado,
  PantallaForm,
  SeccionTitulo,
  Tonalidades,
  fuentes,
  useColores,
} from '../components/form';
import {
  FILTROS_VACIOS,
  Filtros,
  filtrarCanciones,
} from '../constants/cancionesDemo';

/* ---------- Tonalidades válidas (valores internos) ---------- */

const TONALIDADES_VALIDAS = [
  'DO', 'DO#', 'RE', 'RE#', 'MI', 'FA', 'FA#', 'SOL', 'SOL#', 'LA', 'LA#', 'SI',
  'DOM', 'DO#M', 'REM', 'RE#M', 'MIM', 'FAM', 'FA#M', 'SOLM', 'SOL#M', 'LAM', 'LA#M', 'SIM',
];

function formatearTonalidad(valor: string): string {
  if (!TONALIDADES_VALIDAS.includes(valor)) return valor;
  const esMenor = valor.endsWith('M');
  const base = esMenor ? valor.slice(0, -1) : valor;
  const bonito = base.charAt(0) + base.slice(1).toLowerCase();
  return esMenor ? bonito + 'm' : bonito;
}

function tonalidadInterna(texto: string): string {
  const encontrada = TONALIDADES_VALIDAS.find((t) => formatearTonalidad(t) === texto);
  return encontrada ? encontrada : texto;
}

interface CancionBD {
  id_cancion: number;
  nombre: string;
  tempo: number | null;
  tonalidades: string[];
  categorias: string[];
  instrumentos: string[];
}

function GrupoFiltro({
  titulo,
  opciones,
  valor,
  onChange,
}: {
  titulo: string;
  opciones: string[];
  valor: string;
  onChange: (v: string) => void;
}) {
  return (
    <View style={{ marginBottom: 14 }}>
      <SeccionTitulo texto={titulo} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {opciones.map((op) => (
          <Chip
            key={op}
            texto={op}
            activo={valor === op}
            onPress={() => onChange(valor === op ? '' : op)}
          />
        ))}
      </View>
    </View>
  );
}

export default function CrearLista() {
  const c = useColores();
  const router = useRouter();

  const [cancionesDB, setCancionesDB] = useState<CancionBD[]>([]);
  const [cargando, setCargando] = useState(true);

  const [nombre, setNombre] = useState('');
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_VACIOS);
  const [seleccionadas, setSeleccionadas] = useState<CancionBD[]>([]);
  const [recomendaciones, setRecomendaciones] = useState<CancionBD[]>([]);
  const [guardando, setGuardando] = useState(false);

  const API_URL = process.env.EXPO_PUBLIC_API_URL;

  useEffect(() => {
    const obtenerDatos = async () => {
      try {
        const token = await AsyncStorage.getItem('userToken');
        if (!token) {
          router.replace('/');
          return;
        }

        const resCanciones = await fetch(`${API_URL}/canciones`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });

        if (resCanciones.status === 401) {
          router.replace('/');
          return;
        }

        if (resCanciones.ok) {
          const dataCanciones = await resCanciones.json();

          const cancionesMapeadas: CancionBD[] = dataCanciones.map((cancion: any) => {
            let tonosParseados: string[] = [];
            try {
              const raw =
                typeof cancion.tonalidades === 'string'
                  ? JSON.parse(cancion.tonalidades)
                  : cancion.tonalidades;
              tonosParseados = Array.isArray(raw)
                ? raw.map((t: any) => String(t).trim()).filter(Boolean)
                : [];
            } catch {
              tonosParseados = [];
            }

            const catParseadas = cancion.categorias_texto
              ? cancion.categorias_texto.split('||').map((x: string) => x.trim()).filter(Boolean)
              : [];
            const instParseados = cancion.instrumentos_texto
              ? cancion.instrumentos_texto.split('||').map((x: string) => x.trim()).filter(Boolean)
              : [];

            return {
              id_cancion: cancion.id_cancion,
              nombre: cancion.nombre,
              tempo: cancion.tempo,
              tonalidades: tonosParseados,
              categorias: catParseadas,
              instrumentos: instParseados,
            };
          });

          setCancionesDB(cancionesMapeadas);
        }
      } catch (error) {
        console.error('Error al obtener datos:', error);
      } finally {
        setCargando(false);
      }
    };

    obtenerDatos();
  }, [API_URL, router]);

  // Obtener recomendaciones según la última canción seleccionada.
  useEffect(() => {
    let vigente = true;

    const obtenerRecomendaciones = async () => {
      const ultimaCancion = seleccionadas[seleccionadas.length - 1];

      // Si no hay canciones seleccionadas, no hay referencia.
      if (!ultimaCancion) {
        setRecomendaciones([]);
        return;
      }

      try {
        const token = await AsyncStorage.getItem('userToken');

        if (!token || !API_URL) {
          if (vigente) setRecomendaciones([]);
          return;
        }

        const response = await fetch(
          `${API_URL}/canciones/${ultimaCancion.id_cancion}/sugerencias`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          }
        );

        if (!response.ok) {
          if (vigente) setRecomendaciones([]);
          return;
        }

        const data = await response.json();

        if (!vigente) return;

        // Relacionar las recomendaciones recibidas con las canciones
        // que ya tenemos cargadas en el repertorio.
        const idsRecomendados = new Set<number>(
          (data.recomendaciones || []).map(
            (cancion: any) => Number(cancion.id_cancion)
          )
        );

        const cancionesRecomendadas = cancionesDB.filter(
          cancion => idsRecomendados.has(Number(cancion.id_cancion))
        );

        // Mantener el orden que devolvió el algoritmo.
        const ordenRecomendaciones = (data.recomendaciones || [])
          .map((cancion: any) => Number(cancion.id_cancion));

        cancionesRecomendadas.sort(
          (a, b) =>
            ordenRecomendaciones.indexOf(Number(a.id_cancion)) -
            ordenRecomendaciones.indexOf(Number(b.id_cancion))
        );

        // No recomendar canciones que ya estén seleccionadas.
        const idsSeleccionados = new Set(
          seleccionadas.map(cancion => Number(cancion.id_cancion))
        );

        setRecomendaciones(
          cancionesRecomendadas.filter(
            cancion => !idsSeleccionados.has(Number(cancion.id_cancion))
          )
        );

      } catch (error) {
        console.error('Error al obtener recomendaciones:', error);
        if (vigente) setRecomendaciones([]);
      }
    };

    obtenerRecomendaciones();

    // Evita que una respuesta anterior sobrescriba las más recientes.
    return () => {
      vigente = false;
    };
  }, [
    seleccionadas,
    cancionesDB,
    API_URL,
  ]);

  // Opciones dinámicas extraídas únicamente de las canciones guardadas del usuario
  const misCategorias = useMemo(() => {
    const set = new Set<string>();
    cancionesDB.forEach((x) => x.categorias.forEach((cat) => set.add(cat)));
    return Array.from(set).sort();
  }, [cancionesDB]);

  const misInstrumentos = useMemo(() => {
    const set = new Set<string>();
    cancionesDB.forEach((x) => x.instrumentos.forEach((inst) => set.add(inst)));
    return Array.from(set).sort();
  }, [cancionesDB]);

  const opcionesTonalidades = useMemo(() => {
    const set = new Set<string>();
    cancionesDB.forEach((x) => x.tonalidades.forEach((t) => set.add(t)));

    const oficiales = TONALIDADES_VALIDAS.filter((t) => set.has(t));
    const extras = Array.from(set)
      .filter((t) => !TONALIDADES_VALIDAS.includes(t))
      .sort();

    return Array.from(new Set([...oficiales, ...extras].map(formatearTonalidad)));
  }, [cancionesDB]);

  const cambiar = (campo: keyof Filtros, valor: string) => {
    setFiltros((prev) => ({ ...prev, [campo]: valor }));
  };

  const coinciden = filtrarCanciones(cancionesDB as any, filtros) as CancionBD[];

    // Recomendaciones que también coinciden con los filtros activos.
  const recomendacionesVisibles = recomendaciones.filter(
    recomendada =>
      coinciden.some(
        cancion => cancion.id_cancion === recomendada.id_cancion
      )
  );

  // El resto del repertorio, sin repetir las recomendaciones.
  const idsRecomendados = new Set(
    recomendacionesVisibles.map(cancion => cancion.id_cancion)
  );

  const cancionesRestantes = coinciden.filter(
    cancion => !idsRecomendados.has(cancion.id_cancion)
  );

  const posicionDe = (id: number): number => seleccionadas.findIndex((x) => x.id_cancion === id);

  const todasCoincidenMarcadas =
    coinciden.length > 0 && coinciden.every((x) => posicionDe(x.id_cancion) >= 0);

  const alternar = (cancion: CancionBD) => {
    if (posicionDe(cancion.id_cancion) >= 0) {
      setSeleccionadas((prev) => prev.filter((x) => x.id_cancion !== cancion.id_cancion));
    } else {
      setSeleccionadas((prev) => [...prev, cancion]);
    }
  };

  const renderizarCancion = (cancion: CancionBD) => {
    const pos = posicionDe(cancion.id_cancion);
    const marcada = pos >= 0;

    return (
      <TouchableOpacity
        key={cancion.id_cancion}
        onPress={() => alternar(cancion)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderBottomColor: c.linea,
        }}
      >
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: marcada ? c.azul : 'transparent',
            borderWidth: marcada ? 0 : 2,
            borderColor: c.linea,
          }}
        >
          {marcada && (
            <Text style={{ fontFamily: fuentes.extra, fontSize: 10.5, color: '#FFFFFF' }}>
              {pos + 1}
            </Text>
          )}
        </View>

        <View style={{ flex: 1 }}>
          <Text
            numberOfLines={1}
            style={{ fontFamily: fuentes.negrita, fontSize: 13.5, color: c.texto }}
          >
            {cancion.nombre}
          </Text>

          <Text
            style={{
              fontFamily: fuentes.normal,
              fontSize: 11.5,
              color: c.textoTenue,
              marginTop: 2,
            }}
          >
            {cancion.tempo ? `${cancion.tempo} BPM` : 'Sin BPM'}
          </Text>
        </View>

        <Tonalidades lista={cancion.tonalidades.map(formatearTonalidad)} />
      </TouchableOpacity>
    );
  };

  const alternarTodas = () => {
    if (todasCoincidenMarcadas) {
      const idsVisibles = new Set(coinciden.map((x) => x.id_cancion));
      setSeleccionadas((prev) => prev.filter((x) => !idsVisibles.has(x.id_cancion)));
    } else {
      const nuevas = coinciden.filter((x) => posicionDe(x.id_cancion) < 0);
      setSeleccionadas((prev) => [...prev, ...nuevas]);
    }
  };

  const mover = (indice: number, direccion: number) => {
    const nuevoIndice = indice + direccion;
    if (nuevoIndice < 0 || nuevoIndice >= seleccionadas.length) return;
    const copia = [...seleccionadas];
    const temporal = copia[indice];
    copia[indice] = copia[nuevoIndice];
    copia[nuevoIndice] = temporal;
    setSeleccionadas(copia);
  };

  const crearLista = async () => {
    if (!nombre.trim()) {
      Alert.alert('Falta el nombre', 'Escribe un nombre para la lista.');
      return;
    }

    setGuardando(true);

    try {
      const token = await AsyncStorage.getItem('userToken');
      if (!token) {
        router.replace('/');
        return;
      }

      const response = await fetch(`${API_URL}/listas`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          nombre: nombre.trim(),
          canciones: seleccionadas.map((cancion) => ({
            id_cancion: cancion.id_cancion,
          })),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        Alert.alert('Error', errorData.error || 'No se pudo crear la lista');
        setGuardando(false);
        return;
      }

      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert('Error de red', 'Verifica tu conexión al servidor.');
      setGuardando(false);
    }
  };

  return (
    <PantallaForm>
      <Encabezado titulo="Crear nueva lista" onBack={() => router.back()} />

      <Campo
        etiqueta="Nombre de la lista *"
        value={nombre}
        onChangeText={setNombre}
        placeholder="Ensayo jueves"
        maxLength={150}
      />

      {misCategorias.length > 0 && (
        <GrupoFiltro
          titulo="Categoría"
          opciones={misCategorias}
          valor={filtros.categoria}
          onChange={(v) => cambiar('categoria', v)}
        />
      )}

      {misInstrumentos.length > 0 && (
        <GrupoFiltro
          titulo="Instrumento"
          opciones={misInstrumentos}
          valor={filtros.instrumento}
          onChange={(v) => cambiar('instrumento', v)}
        />
      )}

      {opcionesTonalidades.length > 0 && (
        <GrupoFiltro
          titulo="Tonalidad"
          opciones={opcionesTonalidades}
          valor={formatearTonalidad(filtros.tonalidad)}
          onChange={(v) => cambiar('tonalidad', tonalidadInterna(v))}
        />
      )}

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Campo
            etiqueta="BPM mínimo"
            value={filtros.bpmMin}
            onChangeText={(t) => cambiar('bpmMin', t)}
            placeholder="90"
            teclado="numeric"
            maxLength={5}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Campo
            etiqueta="BPM máximo"
            value={filtros.bpmMax}
            onChangeText={(t) => cambiar('bpmMax', t)}
            placeholder="120"
            teclado="numeric"
            maxLength={5}
          />
        </View>
      </View>

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: 4,
          marginBottom: 10,
        }}
      >
        <Text style={{ fontFamily: fuentes.extra, fontSize: 11.5, color: c.textoSuave }}>
          Canciones guardadas ({coinciden.length})
        </Text>
        {coinciden.length > 0 && (
          <TouchableOpacity onPress={alternarTodas}>
            <Text style={{ fontFamily: fuentes.negrita, fontSize: 11, color: c.azul }}>
              {todasCoincidenMarcadas ? 'Quitar todas' : 'Seleccionar todas'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {cargando ? (
        <ActivityIndicator size="small" color={c.azul} style={{ marginVertical: 20 }} />
      ) : coinciden.length === 0 ? (
        <Text
          style={{
            fontFamily: fuentes.normal,
            fontSize: 12,
            color: c.textoTenue,
            marginBottom: 12,
          }}
        >
          Ninguna canción coincide con los filtros o no tienes canciones registradas.
        </Text>
      ) : (
        <>
          {recomendacionesVisibles.length > 0 && (
            <View style={{ marginBottom: 14 }}>
              <SeccionTitulo texto="Sugerencias para continuar" />

              {recomendacionesVisibles.map(renderizarCancion)}
            </View>
          )}

          {cancionesRestantes.length > 0 && (
            <View>
              {recomendacionesVisibles.length > 0 && (
                <SeccionTitulo texto="Resto de canciones" />
              )}

              {cancionesRestantes.map(renderizarCancion)}
            </View>
          )}
        </>
      )}

      {seleccionadas.length > 0 && (
        <Text
          style={{
            fontFamily: fuentes.normal,
            fontSize: 11,
            color: c.textoTenue,
            textAlign: 'center',
            marginTop: 10,
          }}
        >
          El número es la posición en la lista. Podrás reordenarlas después.
        </Text>
      )}

      {seleccionadas.length > 1 && (
        <View style={{ marginTop: 18 }}>
          <SeccionTitulo texto="Orden de la lista" />
          {seleccionadas.map((cancion, i) => (
            <View
              key={cancion.id_cancion}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}
            >
              <Text style={{ width: 18, fontFamily: fuentes.extra, fontSize: 11.5, color: c.azul }}>
                {i + 1}
              </Text>
              <Text
                numberOfLines={1}
                style={{ flex: 1, fontFamily: fuentes.media, fontSize: 13, color: c.texto }}
              >
                {cancion.nombre}
              </Text>
              <TouchableOpacity onPress={() => mover(i, -1)} hitSlop={8}>
                <Ionicons name="chevron-up" size={18} color={c.textoTenue} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => mover(i, 1)} hitSlop={8}>
                <Ionicons name="chevron-down" size={18} color={c.textoTenue} />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      <View style={{ marginTop: 16 }}>
        {guardando ? (
          <ActivityIndicator size="large" color={c.azul} />
        ) : (
          <BotonPrimario
            texto={`Crear lista (${seleccionadas.length} canciones)`}
            onPress={crearLista}
          />
        )}
      </View>
    </PantallaForm>
  );
}