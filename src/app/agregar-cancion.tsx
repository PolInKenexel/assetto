// src/app/agregar-cancion.tsx
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Text, TouchableOpacity, View } from 'react-native';


import {
  BotonPrimario,
  Campo,
  Chip,
  Encabezado,
  fuentes,
  PantallaForm,
  SeccionTitulo,
  Segmentado,
  useColores,
} from '../components/form';

function tempoValido(texto: string): boolean {
  if (texto.trim() === '') return true;
  const n = Number(texto);
  return Number.isInteger(n) && n > 0 && n <= 65535;
}

/* ---------- Tonalidades válidas (valores internos) ---------- */

// Mayúsculas, sostenidos con # y menores con M al final.
// Las primeras 12 son mayores y las últimas 12 son menores.
const TONALIDADES_VALIDAS = [
  'DO', 'DO#', 'RE', 'RE#', 'MI', 'FA', 'FA#', 'SOL', 'SOL#', 'LA', 'LA#', 'SI',
  'DOM', 'DO#M', 'REM', 'RE#M', 'MIM', 'FAM', 'FA#M', 'SOLM', 'SOL#M', 'LAM', 'LA#M', 'SIM',
];

// Convierte el valor interno a como se muestra: "DO#M" -> "Do#m", "SOL" -> "Sol"
function formatearTonalidad(valor: string): string {
  const esMenor = valor.endsWith('M');
  const base = esMenor ? valor.slice(0, -1) : valor;
  const bonito = base.charAt(0) + base.slice(1).toLowerCase();
  return esMenor ? bonito + 'm' : bonito;
}

/* ---------- Modo MANUAL ---------- */

type Categoria = { id_categoria: number; nombre: string };


type CancionNueva = {
  nombre: string;
  tonalidades: string[];
  tempo: number | null;
  categorias: string[];
  instrumentos: string[];
};

function FormManual({ onGuardar, guardando }: { onGuardar: (cancion: CancionNueva) => void, guardando: boolean }) {
  const c = useColores();
  const [nombre, setNombre] = useState('');
  const [tonalidades, setTonalidades] = useState<string[]>([]);
  const [tempo, setTempo] = useState('');
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [categoriasElegidas, setCategoriasElegidas] = useState<number[]>([]);
  const [instrumentosDisponibles, setInstrumentosDisponibles] = useState<string[]>([]);
  const [instrumentosElegidos, setInstrumentosElegidos] = useState<string[]>([]);
  const [creandoInstrumento, setCreandoInstrumento] = useState(false);
  const [nuevoInstrumento, setNuevoInstrumento] = useState('');
  const [creando, setCreando] = useState(false);
  const [nuevaCategoria, setNuevaCategoria] = useState('');

  useEffect(() => {
    const cargarCategoriasUsuario = async () => {
      try {
        const token = await AsyncStorage.getItem('userToken');
        if (!token || !process.env.EXPO_PUBLIC_API_URL) return;

        const response = await fetch(
          `${process.env.EXPO_PUBLIC_API_URL}/categorias`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          }
        );

        if (!response.ok) return;

        const dataCats = await response.json();

        if (Array.isArray(dataCats)) {
          // Categorías normales del usuario.
          const categoriasReales: Categoria[] = dataCats
            .filter((cat: any) => cat.tipo !== 'instrumento')
            .map((cat: any) => ({
              id_categoria: Number(cat.id_categoria),
              nombre: cat.nombre,
            }))
            .filter(
              (cat: Categoria) =>
                Number.isFinite(cat.id_categoria) && cat.nombre
            );

          // Instrumentos creados por el usuario.
          const instrumentosReales: string[] = dataCats
            .filter((cat: any) => cat.tipo === 'instrumento')
            .map((cat: any) => cat.nombre)
            .filter(
              (nombre: any) =>
                typeof nombre === 'string' && nombre.trim().length > 0
            );

          setCategorias(categoriasReales);
          setInstrumentosDisponibles(instrumentosReales);
        }
      } catch (error) {
        console.error('Error al cargar categorías:', error);
      }
    };

    cargarCategoriasUsuario();
  }, []);

  const alternarTonalidad = (valor: string) => {
    if (tonalidades.includes(valor)) {
      setTonalidades(tonalidades.filter((t) => t !== valor));
    } else {
      setTonalidades([...tonalidades, valor]);
    }
  };

  const alternarCategoria = (id: number) => {
    if (categoriasElegidas.includes(id)) {
      setCategoriasElegidas(categoriasElegidas.filter((x) => x !== id));
    } else {
      setCategoriasElegidas([...categoriasElegidas, id]);
    }
  };

  const alternarInstrumento = (nombre: string) => {
    if (instrumentosElegidos.includes(nombre)) {
      setInstrumentosElegidos(
        instrumentosElegidos.filter((x) => x !== nombre)
      );
    } else {
      setInstrumentosElegidos([...instrumentosElegidos, nombre]);
    }
  };

  const crearCategoria = () => {
    const texto = nuevaCategoria.trim();
    if (!texto) return;
    const repetida = categorias.some((x) => x.nombre.toLowerCase() === texto.toLowerCase());
    if (repetida) {
      Alert.alert('Esa categoría ya existe');
      return;
    }
    const nueva: Categoria = { id_categoria: Date.now(), nombre: texto };
    setCategorias([...categorias, nueva]);
    setCategoriasElegidas([...categoriasElegidas, nueva.id_categoria]);
    setNuevaCategoria('');
    setCreando(false);
  };

  const crearInstrumento = () => {
    const texto = nuevoInstrumento.trim();

    if (!texto) return;

    const repetido = instrumentosDisponibles.some(
      (nombre) => nombre.toLowerCase() === texto.toLowerCase()
    );

    if (repetido) {
      Alert.alert('Ese instrumento ya existe');
      return;
    }

    setInstrumentosDisponibles([...instrumentosDisponibles, texto]);
    setInstrumentosElegidos([...instrumentosElegidos, texto]);

    setNuevoInstrumento('');
    setCreandoInstrumento(false);
  };

  const guardar = () => {
    if (!nombre.trim()) {
      Alert.alert('Falta el nombre', 'Escribe el nombre de la canción.');
      return;
    }
    if (tonalidades.length === 0) {
      Alert.alert('Falta la tonalidad', 'Elige al menos una tonalidad.');
      return;
    }
    if (!tempoValido(tempo)) {
      Alert.alert('Tempo no válido', 'Escribe un número entero mayor que 0 o déjalo vacío.');
      return;
    }

    // Solo mandamos tonalidades válidas, en el orden oficial
    const tonalidadesValidas = TONALIDADES_VALIDAS.filter((t) => tonalidades.includes(t));

    // Enviamos los nombres de las categorías e instrumentos seleccionados para que el backend los asocie o cree sin conflictos
    const categoriasProcesadas = categoriasElegidas
      .map((id) => categorias.find((c) => c.id_categoria === id)?.nombre)
      .filter((n): n is string => Boolean(n));

    const instrumentosProcesados = instrumentosElegidos;

    onGuardar({
      nombre: nombre.trim(),
      tonalidades: tonalidadesValidas,
      tempo: tempo.trim() === '' ? null : Number(tempo),
      categorias: categoriasProcesadas,
      instrumentos: instrumentosProcesados,
    });
  };

  return (
    <View>
      <Campo etiqueta="Nombre *" value={nombre} onChangeText={setNombre} placeholder="Vals en Sol mayor" maxLength={200} />

      <SeccionTitulo texto="Tonalidades *" />
      <Text style={{ fontFamily: fuentes.normal, fontSize: 11, color: c.textoTenue, marginLeft: 3, marginBottom: 8 }}>
        Mayores
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {TONALIDADES_VALIDAS.slice(0, 12).map((t) => (
          <Chip
            key={t}
            texto={formatearTonalidad(t)}
            activo={tonalidades.includes(t)}
            onPress={() => alternarTonalidad(t)}
          />
        ))}
      </View>
      <Text style={{ fontFamily: fuentes.normal, fontSize: 11, color: c.textoTenue, marginLeft: 3, marginBottom: 8 }}>
        Menores
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        {TONALIDADES_VALIDAS.slice(12).map((t) => (
          <Chip
            key={t}
            texto={formatearTonalidad(t)}
            activo={tonalidades.includes(t)}
            onPress={() => alternarTonalidad(t)}
          />
        ))}
      </View>

      <Campo etiqueta="Tempo (BPM) · opcional" value={tempo} onChangeText={setTempo} placeholder="96" teclado="numeric" maxLength={5} />

      <SeccionTitulo texto="Categorías" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {categorias.map((cat) => (
          <Chip
            key={cat.id_categoria}
            texto={cat.nombre}
            activo={categoriasElegidas.includes(cat.id_categoria)}
            onPress={() => alternarCategoria(cat.id_categoria)}
          />
        ))}
        <TouchableOpacity
          onPress={() => setCreando(!creando)}
          style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1.4, borderStyle: 'dashed', borderColor: c.linea }}
        >
          <Text style={{ fontFamily: fuentes.extra, fontSize: 11.5, color: c.naranja }}>+ Nueva</Text>
        </TouchableOpacity>
      </View>

      {creando && (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Campo etiqueta="Nueva categoría" value={nuevaCategoria} onChangeText={setNuevaCategoria} placeholder="Tango" maxLength={100} />
          </View>
          <TouchableOpacity
            onPress={crearCategoria}
            style={{ marginTop: 21, backgroundColor: c.azul, paddingHorizontal: 16, height: 46, borderRadius: 12, justifyContent: 'center' }}
          >
            <Text style={{ fontFamily: fuentes.extra, fontSize: 12.5, color: '#FFFFFF' }}>Crear</Text>
          </TouchableOpacity>
        </View>
      )}

      <SeccionTitulo texto="Instrumentos" />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {instrumentosDisponibles.map((nombre) => (
          <Chip
            key={nombre}
            texto={nombre}
            activo={instrumentosElegidos.includes(nombre)}
            onPress={() => alternarInstrumento(nombre)}
          />
        ))}

        <TouchableOpacity
          onPress={() => setCreandoInstrumento(!creandoInstrumento)}
          style={{
            paddingHorizontal: 14,
            paddingVertical: 8,
            borderRadius: 999,
            borderWidth: 1.4,
            borderStyle: 'dashed',
            borderColor: c.linea,
          }}
        >
          <Text style={{ fontFamily: fuentes.extra, fontSize: 11.5, color: c.naranja }}>
            + Nuevo
          </Text>
        </TouchableOpacity>
      </View>

      {creandoInstrumento && (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Campo
              etiqueta="Nuevo instrumento"
              value={nuevoInstrumento}
              onChangeText={setNuevoInstrumento}
              placeholder="Saxofón"
              maxLength={100}
            />
          </View>

          <TouchableOpacity
            onPress={crearInstrumento}
            style={{
              marginTop: 21,
              backgroundColor: c.azul,
              paddingHorizontal: 16,
              height: 46,
              borderRadius: 12,
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontFamily: fuentes.extra, fontSize: 12.5, color: '#FFFFFF' }}>
              Crear
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <Text style={{ fontFamily: fuentes.normal, fontSize: 11, color: c.textoTenue, marginBottom: 10, marginLeft: 3 }}>
        Podrás modificar estos datos cuando quieras desde Mis canciones.
      </Text>

      {guardando ? (
        <ActivityIndicator size="large" color={c.azul} />
      ) : (
        <BotonPrimario texto="Guardar canción" onPress={guardar} />
      )}
    </View>
  );
}


/* ---------- Modo IMPORTAR (Bloqueado) ---------- */

function TarjetaFuente({ nombre, icono, activa }: { nombre: string; icono: 'play-circle-outline' | 'radio-outline'; activa: boolean; }) {
  const c = useColores();
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        gap: 8,
        paddingVertical: 16,
        borderRadius: 16,
        borderWidth: 1.6,
        borderColor: activa ? c.naranja : c.linea,
        backgroundColor: activa ? c.naranjaTenue : c.superficie2,
      }}
    >
      <LinearGradient
        colors={[c.azul, c.naranja]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}
      >
        <Ionicons name={icono} size={17} color="#FFFFFF" />
      </LinearGradient>
      <Text style={{ fontFamily: fuentes.extra, fontSize: 12, color: c.texto }}>{nombre}</Text>
    </View>
  );
}

function FormImportarDummy() {
  const c = useColores();

  const advertenciaBloqueo = () => {
    Alert.alert('Próximamente', 'La opción de importar desde playlists aún no está disponible.');
  };

  return (
    <TouchableOpacity activeOpacity={0.8} onPress={advertenciaBloqueo} style={{ opacity: 0.45, marginTop: 5 }}>
      {/* El pointerEvents="none" evita que se puedan tocar los inputs/botones internos, 
          haciendo que el TouchableOpacity padre atrape todo el click */}
      <View pointerEvents="none">
        
        <View style={{ flexDirection: 'row', gap: 12, marginBottom: 20 }}>
          <TarjetaFuente nombre="YouTube" icono="play-circle-outline" activa={true} />
          <TarjetaFuente nombre="Spotify" icono="radio-outline" activa={false} />
        </View>

        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Campo
              etiqueta="Link de la playlist"
              value=""
              onChangeText={() => {}}
              placeholder="youtube.com/playlist?list=…"
            />
          </View>
          <View
            style={{ marginTop: 21, backgroundColor: c.azul, paddingHorizontal: 16, height: 46, borderRadius: 12, justifyContent: 'center' }}
          >
            <Text style={{ fontFamily: fuentes.extra, fontSize: 12.5, color: '#FFFFFF' }}>Buscar</Text>
          </View>
        </View>

      </View>
    </TouchableOpacity>
  );
}


/* ---------- Pantalla Principal ---------- */

const MODOS = ['Manual', 'Importar'] as const;
type Modo = (typeof MODOS)[number];

export default function AgregarCancion() {
  const router = useRouter();
  const [modo, setModo] = useState<Modo>('Manual');
  const [guardando, setGuardando] = useState(false);
  const API_URL = process.env.EXPO_PUBLIC_API_URL;

  const guardarManual = async (cancion: CancionNueva) => {
    setGuardando(true);
    try {
      const token = await AsyncStorage.getItem('userToken');
      
      const response = await fetch(`${API_URL}/canciones`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          nombre: cancion.nombre,
          tonalidades: cancion.tonalidades,
          tempo: cancion.tempo,
          categorias: cancion.categorias,
          instrumentos: cancion.instrumentos 
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        Alert.alert('Error', errorData.error || 'No se pudo guardar la canción');
        setGuardando(false);
        return;
      }

      router.back();
    } catch (error) {
      Alert.alert('Error de red', 'No se pudo conectar al servidor.');
      setGuardando(false);
    }
  };

  return (
    <PantallaForm>
      <Encabezado titulo="Agregar canción" onBack={() => router.back()} />
      <Segmentado opciones={MODOS} valor={modo} onChange={setModo} />
      
      {modo === 'Manual' ? (
        <FormManual onGuardar={guardarManual} guardando={guardando} />
      ) : (
        <FormImportarDummy />
      )}
    </PantallaForm>
  );
}