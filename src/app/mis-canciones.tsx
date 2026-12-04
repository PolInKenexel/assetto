// src/app/mis-canciones.tsx
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BarraBusqueda,
  Campo,
  Chip,
  FilaFiltro,
  SeccionTitulo,
  Tonalidades,
  fuentes,
  useColores,
} from '../components/form';
import ModalResumen from '../components/ModalResumen';
import Pantalla from '../components/Pantalla';
import {
  FILTROS_VACIOS,
  Filtros,
  TONALIDADES,
  filtrarCanciones
} from '../constants/cancionesDemo';
import { useTema } from '../context/TemaContext';
import { useSeleccion } from '../hooks/useSeleccion';

type NombreFiltro = 'categoria' | 'tonalidad' | 'bpm' | 'instrumento';

type CategoriaDB = {
  id_categoria: number;
  nombre: string;
  tipo: 'genero' | 'tematica' | 'instrumento';
  publico: boolean | number;
};

export default function MisCanciones() {
  const router = useRouter();
  const c = useColores();
  const { colores: tema } = useTema();
  const insets = useSafeAreaInsets();
  const seleccion = useSeleccion();
  const fabBottom = Math.max(insets.bottom + 12, 20) + 82;

  const [cancionesDB, setCancionesDB] = useState<any[]>([]);
  const [categoriasUsuario, setCategoriasUsuario] = useState<CategoriaDB[]>([]);
  const [instrumentosUsuario, setInstrumentosUsuario] = useState<CategoriaDB[]>([]);
  const [cargando, setCargando] = useState(true);
  const [eliminando, setEliminando] = useState(false);
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_VACIOS);
  const [abierto, setAbierto] = useState<NombreFiltro | null>(null);

  // Modal de resumen / edición de canción
  const [cancionSeleccionada, setCancionSeleccionada] = useState<any>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const [editandoCategoria, setEditandoCategoria] = useState<CategoriaDB | null>(null);
  const [nombreCategoria, setNombreCategoria] = useState('');
  const [tipoCategoria, setTipoCategoria] = useState<'genero' | 'tematica' | 'instrumento'>('genero');
  const [guardandoCategoria, setGuardandoCategoria] = useState(false);

  const modoSeleccion = seleccion.seleccion.length > 0;
  const API_URL = process.env.EXPO_PUBLIC_API_URL;

  const obtenerDatos = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem('userToken');
      if (!token) {
        router.replace('/');
        return;
      }

      const headers = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      };

      const [resCanciones, resCategorias] = await Promise.all([
        fetch(`${API_URL}/canciones`, { method: 'GET', headers }),
        fetch(`${API_URL}/categorias`, { method: 'GET', headers }),
      ]);

      if (resCanciones.status === 401 || resCategorias.status === 401) {
        router.replace('/');
        return;
      }

      if (resCategorias.ok) {
        const dataCats = await resCategorias.json();

        const categoriasReales: CategoriaDB[] = dataCats.filter(
          (cat: any) => cat.tipo !== 'instrumento'
        );

        const instrumentosReales: CategoriaDB[] = dataCats.filter(
          (cat: any) => cat.tipo === 'instrumento'
        );

        setCategoriasUsuario(categoriasReales);
        setInstrumentosUsuario(instrumentosReales);
      }

      if (resCanciones.ok) {
        const data = await resCanciones.json();

        const cancionesMapeadas = data.map((cancion: any) => {
          let tonosParseados: string[] = [];
          try {
            tonosParseados =
              typeof cancion.tonalidades === 'string'
                ? JSON.parse(cancion.tonalidades)
                : cancion.tonalidades || [];
          } catch {
            tonosParseados = [];
          }

          const categoriasParseadas = cancion.categorias_texto
            ? cancion.categorias_texto.split('||').filter(Boolean)
            : [];

          const instrumentosParseados = cancion.instrumentos_texto
            ? cancion.instrumentos_texto.split('||').filter(Boolean)
            : [];

          return {
            ...cancion,
            tonalidades: Array.isArray(tonosParseados) ? tonosParseados : [],
            categorias: categoriasParseadas,
            instrumentos: instrumentosParseados,
          };
        });

        setCancionesDB(cancionesMapeadas);
      }
    } catch (error) {
      console.error('Error al obtener canciones:', error);
    } finally {
      setCargando(false);
    }
  }, [API_URL, router]);

  const guardarCategoria = async () => {
    const nombre = nombreCategoria.trim();

    if (!nombre) {
      Alert.alert('Nombre obligatorio', 'Escribe un nombre.');
      return;
    }

    try {
      setGuardandoCategoria(true);

      const token = await AsyncStorage.getItem('userToken');
      if (!token) {
        router.replace('/');
        return;
      }

      const editando = editandoCategoria !== null;

      const url = editando
        ? `${API_URL}/categorias/${editandoCategoria.id_categoria}`
        : `${API_URL}/categorias`;

      const response = await fetch(url, {
        method: editando ? 'PATCH' : 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          nombre,
          tipo: tipoCategoria,
        }),
      });

      const resultado = await response.json();

      if (!response.ok) {
        Alert.alert('Error', resultado.error || 'No se pudo guardar la categoría.');
        return;
      }

      setNombreCategoria('');
      setEditandoCategoria(null);
      setTipoCategoria('genero');

      await obtenerDatos();

      Alert.alert(
        'Correcto',
        editando
          ? 'El elemento se actualizó correctamente.'
          : 'El elemento se creó correctamente.'
      );
    } catch (error) {
      console.error('Error al guardar categoría:', error);
      Alert.alert('Error de red', 'No se pudo conectar con el servidor.');
    } finally {
      setGuardandoCategoria(false);
    }
  };

  const iniciarEdicionCategoria = (categoria: CategoriaDB) => {
    if (categoria.publico === true || Number(categoria.publico) === 1) {
      Alert.alert('Categoría protegida', 'Las categorías globales no se pueden modificar.');
      return;
    }

    setEditandoCategoria(categoria);
    setNombreCategoria(categoria.nombre);
    setTipoCategoria(categoria.tipo);
  };

  const eliminarCategoria = (categoria: CategoriaDB) => {
    if (categoria.publico === true || Number(categoria.publico) === 1) {
      Alert.alert('Categoría protegida', 'Las categorías globales no se pueden eliminar.');
      return;
    }

    Alert.alert(
      'Eliminar elemento',
      `¿Deseas eliminar definitivamente "${categoria.nombre}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              const token = await AsyncStorage.getItem('userToken');

              if (!token) {
                router.replace('/');
                return;
              }

              const response = await fetch(
                `${API_URL}/categorias/${categoria.id_categoria}`,
                {
                  method: 'DELETE',
                  headers: {
                    Authorization: `Bearer ${token}`,
                  },
                }
              );

              const resultado = await response.json();

              if (!response.ok) {
                Alert.alert('Error', resultado.error || 'No se pudo eliminar el elemento.');
                return;
              }

              if (editandoCategoria?.id_categoria === categoria.id_categoria) {
                setEditandoCategoria(null);
                setNombreCategoria('');
              }

              await obtenerDatos();

              Alert.alert('Eliminado', 'El elemento se eliminó correctamente.');
            } catch (error) {
              console.error('Error al eliminar categoría:', error);
              Alert.alert('Error de red', 'No se pudo conectar con el servidor.');
            }
          },
        },
      ]
    );
  };

  const iniciarNuevaCategoria = (tipo: 'genero' | 'tematica' | 'instrumento') => {
    setEditandoCategoria(null);
    setNombreCategoria('');
    setTipoCategoria(tipo);
  };

  const esGlobal = (categoria: CategoriaDB) =>
  categoria.publico === true ||
  Number(categoria.publico) === 1;

  useFocusEffect(
    useCallback(() => {
      seleccion.limpiar();
      obtenerDatos();
    }, [obtenerDatos])
  );

  const opcionesCategorias = useMemo(() => {
    const conjunto = new Set<string>();

    cancionesDB.forEach((x) =>
      x.categorias?.forEach((cat: string) => conjunto.add(cat))
    );

    categoriasUsuario.forEach((cat) => conjunto.add(cat.nombre));

    return Array.from(conjunto).sort();
  }, [cancionesDB, categoriasUsuario]);

  const opcionesInstrumentos = useMemo(() => {
    const conjunto = new Set<string>();

    cancionesDB.forEach((x) =>
      x.instrumentos?.forEach((inst: string) => conjunto.add(inst))
    );

    instrumentosUsuario.forEach((inst) => conjunto.add(inst.nombre));

    return Array.from(conjunto).sort();
  }, [cancionesDB, instrumentosUsuario]);

  const opcionesTonalidades = useMemo(() => {
    const set = new Set<string>();
    cancionesDB.forEach((x) =>
      (Array.isArray(x.tonalidades) ? x.tonalidades : []).forEach((t: string) => set.add(t))
    );
    if (set.size === 0) TONALIDADES.forEach((t) => set.add(t));
    return Array.from(set);
  }, [cancionesDB]);

  const cambiar = (campo: keyof Filtros, valor: string) => {
    setFiltros((prev) => ({ ...prev, [campo]: valor }));
  };

  const canciones = filtrarCanciones(cancionesDB, filtros);

  const todasSeleccionadas =
    canciones.length > 0 && canciones.every((x) => seleccion.estaSeleccionado(x.id_cancion));

  const alternarTodas = () => {
    if (todasSeleccionadas) {
      seleccion.limpiar();
    } else {
      canciones.forEach((x) => {
        if (!seleccion.estaSeleccionado(x.id_cancion)) {
          seleccion.alternar(x.id_cancion);
        }
      });
    }
  };

  const hayBpm = filtros.bpmMin !== '' || filtros.bpmMax !== '';
  const textoBpm = `BPM: ${filtros.bpmMin || '…'}–${filtros.bpmMax || '…'}`;

  const hayFiltrosActivos =
    filtros.busqueda.trim() !== '' ||
    filtros.categoria !== '' ||
    filtros.tonalidad !== '' ||
    filtros.instrumento !== '' ||
    hayBpm;

  const alternarPanel = (nombre: NombreFiltro) => {
    setAbierto(abierto === nombre ? null : nombre);
  };

  const quitarBpm = () => {
    setFiltros((prev) => ({ ...prev, bpmMin: '', bpmMax: '' }));
  };

  const limpiarTodosLosFiltros = () => {
    setFiltros(FILTROS_VACIOS);
    setAbierto(null);
  };

  const confirmarEliminarSeleccionadas = () => {
    const total = seleccion.seleccion.length;
    if (total === 0) return;

    Alert.alert(
      total > 1 ? 'Enviar canciones a la papelera' : 'Enviar canción a la papelera',
      total > 1
        ? `¿Quieres mover las ${total} canciones seleccionadas a la papelera?`
        : '¿Quieres mover esta canción a la papelera?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              setEliminando(true);
              const token = await AsyncStorage.getItem('userToken');
              if (!token) {
                router.replace('/');
                return;
              }

              const resultados = await Promise.all(
                seleccion.seleccion.map(async (id) => {
                  const res = await fetch(`${API_URL}/canciones/${id}`, {
                    method: 'DELETE',
                    headers: { Authorization: `Bearer ${token}` },
                  });
                  return { id, ok: res.ok };
                })
              );

              const eliminadasOk = new Set(
                resultados.filter((r) => r.ok).map((r) => Number(r.id))
              );

              if (eliminadasOk.size > 0) {
                setCancionesDB((prev) =>
                  prev.filter((x) => !eliminadasOk.has(Number(x.id_cancion)))
                );
              }

              const fallidas = resultados.filter((r) => !r.ok).length;
              if (fallidas > 0) {
                Alert.alert(
                  'Aviso',
                  `No se ${fallidas === 1 ? 'pudo eliminar 1 canción' : `pudieron eliminar ${fallidas} canciones`}.`
                );
              }

              seleccion.limpiar();
            } catch (error) {
              console.error('Error al eliminar canciones:', error);
              Alert.alert('Error de red', 'No se pudo conectar con el servidor.');
            } finally {
              setEliminando(false);
            }
          },
        },
      ]
    );
  };

  const colores = [
    ['#24509E', '#F0752A'],
    ['#142C57', '#E8973F'],
    ['#3A6FC4', '#F2A65A'],
  ];

  const fab = modoSeleccion ? null : (
    <Pressable
      style={[
        styles.fab,
        { backgroundColor: c.naranja, shadowColor: c.naranja, bottom: fabBottom },
      ]}
      onPress={() => router.push('/agregar-cancion')}
    >
      <Ionicons name="add" size={28} color="#FFFFFF" />
    </Pressable>
  );

  return (
    <Pantalla titulo="Mis canciones" activo={3} flotante={fab}>
      <BarraBusqueda
        value={filtros.busqueda}
        onChangeText={(t) => cambiar('busqueda', t)}
        placeholder="Buscar canción, categoría o instrumento"
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
        style={{ marginBottom: 12 }}
      >
        <Chip
          texto={filtros.categoria ? `Categoría: ${filtros.categoria}` : 'Categoría'}
          activo={filtros.categoria !== ''}
          icono={filtros.categoria ? 'close' : 'chevron-down'}
          onPress={() =>
            filtros.categoria ? cambiar('categoria', '') : alternarPanel('categoria')
          }
        />
        <Chip
          texto={filtros.tonalidad ? `Tonalidad: ${filtros.tonalidad}` : 'Tonalidad'}
          activo={filtros.tonalidad !== ''}
          icono={filtros.tonalidad ? 'close' : 'chevron-down'}
          onPress={() =>
            filtros.tonalidad ? cambiar('tonalidad', '') : alternarPanel('tonalidad')
          }
        />
        <Chip
          texto={hayBpm ? textoBpm : 'BPM'}
          activo={hayBpm}
          icono={hayBpm ? 'close' : 'chevron-down'}
          onPress={() => (hayBpm ? quitarBpm() : alternarPanel('bpm'))}
        />
        <Chip
          texto={filtros.instrumento ? `Instrumento: ${filtros.instrumento}` : 'Instrumento'}
          activo={filtros.instrumento !== ''}
          icono={filtros.instrumento ? 'close' : 'chevron-down'}
          onPress={() =>
            filtros.instrumento ? cambiar('instrumento', '') : alternarPanel('instrumento')
          }
        />
      </ScrollView>

      {abierto === 'categoria' && (
        <FilaFiltro
          titulo="Categoría"
          opciones={opcionesCategorias}
          valor={filtros.categoria}
          onChange={(v) => {
            cambiar('categoria', v);
            setAbierto(null);
          }}
        />
      )}
      {abierto === 'tonalidad' && (
        <FilaFiltro
          titulo="Tonalidad"
          opciones={opcionesTonalidades}
          valor={filtros.tonalidad}
          onChange={(v) => {
            cambiar('tonalidad', v);
            setAbierto(null);
          }}
        />
      )}
      {abierto === 'instrumento' && (
        <FilaFiltro
          titulo="Instrumento"
          opciones={opcionesInstrumentos}
          valor={filtros.instrumento}
          onChange={(v) => {
            cambiar('instrumento', v);
            setAbierto(null);
          }}
        />
      )}

      {/* ADMINISTRAR CATEGORÍAS */}
      {abierto === 'categoria' && (
        <View style={styles.adminCaja}>
          <Text style={[styles.adminTitulo, { color: c.texto }]}>
            Administrar categorías
          </Text>

          <View style={styles.adminFila}>
            <TouchableOpacity
              onPress={() => iniciarNuevaCategoria('genero')}
              style={[styles.adminBoton, { backgroundColor: c.azul }]}
            >
              <Ionicons name="add" size={15} color="#FFFFFF" />
              <Text style={styles.adminBotonTexto}>Nuevo género</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => iniciarNuevaCategoria('tematica')}
              style={[styles.adminBoton, { backgroundColor: c.naranja }]}
            >
              <Ionicons name="add" size={15} color="#FFFFFF" />
              <Text style={styles.adminBotonTexto}>Nueva temática</Text>
            </TouchableOpacity>
          </View>

          {categoriasUsuario.map((categoria) => (
            <View key={categoria.id_categoria} style={styles.adminElemento}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.adminNombre, { color: c.texto }]}>
                  {categoria.nombre}
                </Text>
                <Text style={[styles.adminTipo, { color: c.textoTenue }]}>
                  {categoria.tipo === 'tematica' ? 'Temática' : 'Género'}
                  {(categoria.publico === true || Number(categoria.publico) === 1)
                    ? ' · Global'
                    : ''}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => iniciarEdicionCategoria(categoria)}
                disabled={categoria.publico === true || Number(categoria.publico) === 1}
                style={styles.adminIcono}
              >
                <Ionicons
                  name="create-outline"
                  size={19}
                  color={
                    categoria.publico === true || Number(categoria.publico) === 1
                      ? c.textoTenue
                      : c.azul
                  }
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => eliminarCategoria(categoria)}
                disabled={categoria.publico === true || Number(categoria.publico) === 1}
                style={styles.adminIcono}
              >
                <Ionicons
                  name="trash-outline"
                  size={19}
                  color={
                    categoria.publico === true || Number(categoria.publico) === 1
                      ? c.textoTenue
                      : c.naranja
                  }
                />
              </TouchableOpacity>
            </View>
          ))}

          {categoriasUsuario.length === 0 && (
            <Text style={[styles.adminVacio, { color: c.textoTenue }]}>
              Todavía no tienes categorías personales.
            </Text>
          )}
        </View>
      )}

      {/* ADMINISTRAR INSTRUMENTOS */}
      {abierto === 'instrumento' && (
        <View style={styles.adminCaja}>
          <Text style={[styles.adminTitulo, { color: c.texto }]}>
            Administrar instrumentos
          </Text>

          <TouchableOpacity
            onPress={() => iniciarNuevaCategoria('instrumento')}
            style={[styles.adminBoton, { backgroundColor: c.azul, alignSelf: 'flex-start' }]}
          >
            <Ionicons name="add" size={15} color="#FFFFFF" />
            <Text style={styles.adminBotonTexto}>Nuevo instrumento</Text>
          </TouchableOpacity>

          {instrumentosUsuario.map((instrumento) => (
          <View key={instrumento.id_categoria} style={styles.adminElemento}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.adminNombre, { color: c.texto }]}>
                {instrumento.nombre}
              </Text>
              <Text style={[styles.adminTipo, { color: c.textoTenue }]}>
                Instrumento
                {esGlobal(instrumento) ? ' · Global' : ''}
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => iniciarEdicionCategoria(instrumento)}
              disabled={esGlobal(instrumento)}
              style={styles.adminIcono}
            >
              <Ionicons
                name="create-outline"
                size={19}
                color={esGlobal(instrumento) ? c.textoTenue : c.azul}
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => eliminarCategoria(instrumento)}
              disabled={esGlobal(instrumento)}
              style={styles.adminIcono}
            >
              <Ionicons
                name="trash-outline"
                size={19}
                color={esGlobal(instrumento) ? c.textoTenue : c.naranja}
              />
            </TouchableOpacity>
          </View>
        ))}

          {instrumentosUsuario.length === 0 && (
            <Text style={[styles.adminVacio, { color: c.textoTenue }]}>
              Todavía no tienes instrumentos personales.
            </Text>
          )}
        </View>
      )}

      {/* FORMULARIO PARA CREAR O EDITAR */}
      {editandoCategoria !== null || nombreCategoria !== '' ? (
        <View style={styles.adminFormulario}>
          <Text style={[styles.adminTitulo, { color: c.texto }]}>
            {editandoCategoria ? 'Editar elemento' : 'Nuevo elemento'}
          </Text>

          <Campo
            etiqueta={
              tipoCategoria === 'instrumento'
                ? 'Nombre del instrumento'
                : 'Nombre de la categoría'
            }
            value={nombreCategoria}
            onChangeText={setNombreCategoria}
            placeholder={
              tipoCategoria === 'instrumento' ? 'Saxofón' : 'Rock alternativo'
            }
            maxLength={100}
          />

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <TouchableOpacity
              onPress={() => {
                setEditandoCategoria(null);
                setNombreCategoria('');
              }}
              style={[styles.adminBoton, { backgroundColor: c.linea, flex: 1 }]}
            >
              <Text style={[styles.adminBotonTexto, { color: c.texto }]}>
                Cancelar
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={guardarCategoria}
              disabled={guardandoCategoria}
              style={[styles.adminBoton, { backgroundColor: c.azul, flex: 1 }]}
            >
              {guardandoCategoria ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.adminBotonTexto}>
                  {editandoCategoria ? 'Actualizar' : 'Crear'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {abierto === 'bpm' && (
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
      )}

      {cargando ? (
        <ActivityIndicator size="large" color={c.azul} style={{ marginTop: 40 }} />
      ) : (
        <>
          {modoSeleccion ? (
            <View
              style={[
                styles.barraAcciones,
                { backgroundColor: tema.campo, borderColor: tema.borde },
              ]}
            >
              <Text style={[styles.seleccionTexto, { color: tema.texto }]}>
                {seleccion.seleccion.length} seleccionado
                {seleccion.seleccion.length > 1 ? 's' : ''}
              </Text>
              {eliminando ? (
                <ActivityIndicator size="small" color={tema.azul} />
              ) : (
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  <TouchableOpacity
                    style={[styles.botonAccionBar, { backgroundColor: tema.azul }]}
                    onPress={alternarTodas}
                  >
                    <Ionicons
                      name={todasSeleccionadas ? 'checkbox-outline' : 'checkmark-done'}
                      size={14}
                      color="#FFFFFF"
                    />
                    <Text style={styles.botonAccionBarTexto}>
                      {todasSeleccionadas ? 'Ninguna' : 'Todas'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.botonAccionBar, { backgroundColor: tema.borde }]}
                    onPress={seleccion.limpiar}
                  >
                    <Text style={[styles.botonAccionBarTexto, { color: tema.texto }]}>
                      Cancelar
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.botonAccionBar, { backgroundColor: tema.naranja }]}
                    onPress={confirmarEliminarSeleccionadas}
                  >
                    <Ionicons name="trash-outline" size={14} color="#FFFFFF" />
                    <Text style={styles.botonAccionBarTexto}>Eliminar</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ) : (
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
              }}
            >
              <SeccionTitulo
                texto={`${canciones.length} ${canciones.length === 1 ? 'canción' : 'canciones'}`}
              />
              {hayFiltrosActivos && (
                <TouchableOpacity onPress={limpiarTodosLosFiltros} style={{ marginBottom: 10 }}>
                  <Text
                    style={{
                      fontFamily: fuentes.negrita,
                      fontWeight: '700',
                      fontSize: 11.5,
                      color: c.azul,
                    }}
                  >
                    Limpiar filtros
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {cancionesDB.length === 0 ? (
            <View style={styles.vacioCaja}>
              <Text
                style={{
                  fontFamily: fuentes.normal,
                  fontSize: 13,
                  color: c.textoTenue,
                  textAlign: 'center',
                  marginBottom: 14,
                }}
              >
                Aún no tienes canciones registradas en tu repertorio.
              </Text>
              <TouchableOpacity
                style={[styles.botonAccion, { backgroundColor: c.azul }]}
                onPress={() => router.push('/agregar-cancion')}
              >
                <Ionicons name="add" size={16} color="#FFFFFF" />
                <Text style={styles.botonAccionTexto}>Agregar primera canción</Text>
              </TouchableOpacity>
            </View>
          ) : canciones.length === 0 ? (
            <View style={styles.vacioCaja}>
              <Text
                style={{
                  fontFamily: fuentes.normal,
                  fontSize: 13,
                  color: c.textoTenue,
                  textAlign: 'center',
                  marginBottom: 12,
                }}
              >
                Ninguna canción coincide con los filtros seleccionados.
              </Text>
              <TouchableOpacity
                style={[styles.botonAccion, { backgroundColor: c.azul }]}
                onPress={limpiarTodosLosFiltros}
              >
                <Text style={styles.botonAccionTexto}>Quitar filtros</Text>
              </TouchableOpacity>
            </View>
          ) : (
            canciones.map((cancion, i) => {
              const marcada = seleccion.estaSeleccionado(cancion.id_cancion);
              const etiquetasExtra = [
                ...(cancion.categorias || []),
                ...(cancion.instrumentos || []),
              ];

              return (
                <TouchableOpacity
                  key={cancion.id_cancion}
                  activeOpacity={0.7}
                  onPress={() => {
                    if (modoSeleccion) {
                      seleccion.alternar(cancion.id_cancion);
                    } else {
                      setCancionSeleccionada(cancion);
                      setModalVisible(true);
                    }
                  }}
                  onLongPress={() => seleccion.alternar(cancion.id_cancion)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingVertical: 10,
                    borderBottomWidth: 1,
                    borderBottomColor: c.linea,
                  }}
                >
                  <LinearGradient
                    colors={colores[i % colores.length] as [string, string]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name="musical-note" size={16} color="rgba(255,255,255,0.85)" />
                  </LinearGradient>

                  <View style={{ flex: 1 }}>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: fuentes.negrita,
                        fontWeight: '700',
                        fontSize: 13.5,
                        color: c.texto,
                      }}
                    >
                      {cancion.nombre}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: fuentes.normal,
                        fontSize: 11.5,
                        color: c.textoTenue,
                        marginTop: 2,
                      }}
                    >
                      {cancion.tempo ? `${cancion.tempo} BPM` : 'Sin BPM'}
                      {etiquetasExtra.length > 0 ? ` · ${etiquetasExtra.join(' · ')}` : ''}
                    </Text>
                  </View>

                  {modoSeleccion ? (
                    <View
                      style={[
                        styles.circulo,
                        { borderColor: tema.borde },
                        marcada && {
                          backgroundColor: tema.naranja,
                          borderColor: tema.naranja,
                        },
                      ]}
                    >
                      {marcada && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                    </View>
                  ) : (
                    <Tonalidades
                      lista={Array.isArray(cancion.tonalidades) ? cancion.tonalidades : []}
                    />
                  )}
                </TouchableOpacity>
              );
            })
          )}
        </>
      )}

      <ModalResumen
        visible={modalVisible}
        cancion={cancionSeleccionada}
        onClose={() => setModalVisible(false)}
        onEliminada={(idEliminada) => {
          setCancionesDB((prev) => prev.filter((x) => x.id_cancion !== idEliminada));
        }}
      />
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  barraAcciones: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  seleccionTexto: {
    fontSize: 13,
    fontWeight: '700',
  },
  botonAccionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
  },
  botonAccionBarTexto: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  circulo: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vacioCaja: {
    alignItems: 'center',
    marginTop: 28,
    paddingHorizontal: 20,
  },
  botonAccion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  botonAccionTexto: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12.5,
  },
  fab: {
    position: 'absolute',
    right: 20,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 8,
  },
  adminCaja: {
    marginBottom: 16,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#80808040',
    gap: 10,
  },

  adminTitulo: {
    fontFamily: fuentes.negrita,
    fontWeight: '700',
    fontSize: 13,
    marginBottom: 3,
  },

  adminFila: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  adminBoton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 9,
  },

  adminBotonTexto: {
    color: '#FFFFFF',
    fontFamily: fuentes.extra,
    fontSize: 11.5,
  },

  adminElemento: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#80808050',
    gap: 8,
  },

  adminNombre: {
    fontFamily: fuentes.negrita,
    fontWeight: '600',
    fontSize: 12.5,
  },

  adminTipo: {
    fontFamily: fuentes.normal,
    fontSize: 10.5,
    marginTop: 2,
  },

  adminIcono: {
    padding: 7,
  },

  adminVacio: {
    fontFamily: fuentes.normal,
    fontSize: 11.5,
    paddingVertical: 8,
  },

  adminFormulario: {
    marginBottom: 16,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#80808050',
  },
});