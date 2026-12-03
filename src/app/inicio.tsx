// src/app/inicio.tsx
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Badge from '../components/Badge';
import FilaItem from '../components/FilaItem';
import GradientBox from '../components/GradientBox';
import ModalResumen from '../components/ModalResumen';
import Pantalla from '../components/Pantalla';
import { Tema } from '../constants/theme';
import { useTema } from '../context/TemaContext';

const PALETA_PORTADAS: [string, string][] = [
  ['#2B5FB0', '#F0752A'],
  ['#142C57', '#E8973F'],
  ['#3A6FC4', '#F2A65A'],
];

function obtenerTonalidades(tonalidades: string | string[] | undefined): string[] {
  if (!tonalidades) return [];
  if (Array.isArray(tonalidades)) return tonalidades;
  try {
    const parsed = JSON.parse(tonalidades);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function obtenerEtiquetasCancion(cancion: any): string[] {
  const cats = cancion.categorias_texto
    ? cancion.categorias_texto.split('||').filter(Boolean)
    : [];
  const insts = cancion.instrumentos_texto
    ? cancion.instrumentos_texto.split('||').filter(Boolean)
    : [];
  return [...cats, ...insts];
}

export default function Inicio() {
  const router = useRouter();
  const { colores } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);

  const [busqueda, setBusqueda] = useState('');
  const [canciones, setCanciones] = useState<any[]>([]);
  const [listas, setListas] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorRed, setErrorRed] = useState(false);

  // Selección múltiple unificada (listas y canciones)
  const [listasSeleccionadas, setListasSeleccionadas] = useState<number[]>([]);
  const [cancionesSeleccionadas, setCancionesSeleccionadas] = useState<number[]>([]);
  const [eliminando, setEliminando] = useState(false);

  // Modal de resumen
  const [cancionSeleccionada, setCancionSeleccionada] = useState<any>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const API_URL = process.env.EXPO_PUBLIC_API_URL;

  const limpiarSeleccion = useCallback(() => {
    setListasSeleccionadas([]);
    setCancionesSeleccionadas([]);
  }, []);

  const obtenerDatos = useCallback(
    async (estaActivo: () => boolean = () => true) => {
      try {
        setErrorRed(false);
        const token = await AsyncStorage.getItem('userToken');
        if (!token) {
          router.replace('/');
          return;
        }

        const opcionesFetch = {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        };

        const [resCanciones, resListas] = await Promise.all([
          fetch(`${API_URL}/canciones`, opcionesFetch),
          fetch(`${API_URL}/listas`, opcionesFetch),
        ]);

        if (!estaActivo()) return;

        if (resCanciones.status === 401 || resListas.status === 401) {
          router.replace('/');
          return;
        }

        if (resCanciones.ok) {
          setCanciones(await resCanciones.json());
        }
        if (resListas.ok) {
          setListas(await resListas.json());
        }
      } catch (error) {
        console.error('Error al obtener los datos:', error);
        if (estaActivo()) setErrorRed(true);
      } finally {
        if (estaActivo()) setCargando(false);
      }
    },
    [API_URL, router]
  );

  useFocusEffect(
    useCallback(() => {
      let activo = true;
      limpiarSeleccion();
      obtenerDatos(() => activo);
      return () => {
        activo = false;
      };
    }, [limpiarSeleccion, obtenerDatos])
  );

  const textoBusqueda = busqueda.trim().toLowerCase();

  // Listas ordenadas de la más reciente a la más antigua y limitadas a 3
  const listasMostradas = useMemo(() => {
    const ordenadas = [...listas].sort((a, b) => {
      const fechaA = a.fecha_creacion ? new Date(a.fecha_creacion).getTime() : 0;
      const fechaB = b.fecha_creacion ? new Date(b.fecha_creacion).getTime() : 0;
      if (fechaB !== fechaA) return fechaB - fechaA;
      return Number(b.id_lista) - Number(a.id_lista);
    });

    const filtradas =
      textoBusqueda === ''
        ? ordenadas
        : ordenadas.filter((l) => l.nombre?.toLowerCase().includes(textoBusqueda));

    return filtradas.slice(0, 3);
  }, [listas, textoBusqueda]);

  // Canciones ordenadas de la más reciente a la más antigua y filtradas por búsqueda
  const cancionesRecientes = useMemo(() => {
    const ordenadas = [...canciones].sort((a, b) => {
      const fechaA = a.fecha_creacion ? new Date(a.fecha_creacion).getTime() : 0;
      const fechaB = b.fecha_creacion ? new Date(b.fecha_creacion).getTime() : 0;
      if (fechaB !== fechaA) return fechaB - fechaA;
      return Number(b.id_cancion) - Number(a.id_cancion);
    });

    if (textoBusqueda === '') {
      return ordenadas.slice(0, 6);
    }

    return ordenadas.filter((c) => {
      const tonos = obtenerTonalidades(c.tonalidades);
      const etiquetas = obtenerEtiquetasCancion(c);
      const bpmTexto = c.tempo ? `${c.tempo} bpm` : '';
      return (
        c.nombre?.toLowerCase().includes(textoBusqueda) ||
        bpmTexto.includes(textoBusqueda) ||
        tonos.some((t) => t.toLowerCase().includes(textoBusqueda)) ||
        etiquetas.some((e) => e.toLowerCase().includes(textoBusqueda))
      );
    });
  }, [canciones, textoBusqueda]);

  // Lógica de selección múltiple
  const totalSeleccionados = listasSeleccionadas.length + cancionesSeleccionadas.length;
  const modoSeleccion = totalSeleccionados > 0;
  const totalVisibles = listasMostradas.length + cancionesRecientes.length;

  const todosSeleccionados =
    totalVisibles > 0 &&
    listasMostradas.every((l) => listasSeleccionadas.includes(Number(l.id_lista))) &&
    cancionesRecientes.every((c) => cancionesSeleccionadas.includes(Number(c.id_cancion)));

  const alternarLista = (idLista: number) => {
    setListasSeleccionadas((prev) =>
      prev.includes(idLista) ? prev.filter((id) => id !== idLista) : [...prev, idLista]
    );
  };

  const alternarCancion = (idCancion: number) => {
    setCancionesSeleccionadas((prev) =>
      prev.includes(idCancion) ? prev.filter((id) => id !== idCancion) : [...prev, idCancion]
    );
  };

  const alternarTodos = () => {
    if (todosSeleccionados) {
      limpiarSeleccion();
    } else {
      setListasSeleccionadas(listasMostradas.map((l) => Number(l.id_lista)));
      setCancionesSeleccionadas(cancionesRecientes.map((c) => Number(c.id_cancion)));
    }
  };

  const confirmarEliminarSeleccionados = () => {
    if (totalSeleccionados === 0) return;

    Alert.alert(
      'Enviar a la papelera',
      totalSeleccionados > 1
        ? `¿Quieres mover los ${totalSeleccionados} elementos seleccionados a la papelera?`
        : '¿Quieres mover este elemento a la papelera?',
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

              const headers = { Authorization: `Bearer ${token}` };

              const [resListas, resCanciones] = await Promise.all([
                Promise.all(
                  listasSeleccionadas.map(async (id) => {
                    const res = await fetch(`${API_URL}/listas/${id}`, {
                      method: 'DELETE',
                      headers,
                    });
                    return { id, ok: res.ok };
                  })
                ),
                Promise.all(
                  cancionesSeleccionadas.map(async (id) => {
                    const res = await fetch(`${API_URL}/canciones/${id}`, {
                      method: 'DELETE',
                      headers,
                    });
                    return { id, ok: res.ok };
                  })
                ),
              ]);

              const listasOk = new Set(resListas.filter((r) => r.ok).map((r) => r.id));
              const cancionesOk = new Set(resCanciones.filter((r) => r.ok).map((r) => r.id));

              if (listasOk.size > 0) {
                setListas((prev) => prev.filter((l) => !listasOk.has(Number(l.id_lista))));
              }
              if (cancionesOk.size > 0) {
                setCanciones((prev) =>
                  prev.filter((c) => !cancionesOk.has(Number(c.id_cancion)))
                );
              }

              const fallidos =
                resListas.filter((r) => !r.ok).length +
                resCanciones.filter((r) => !r.ok).length;
              if (fallidos > 0) {
                Alert.alert('Aviso', `No se pudieron eliminar ${fallidos} elemento(s).`);
              }

              limpiarSeleccion();
            } catch (error) {
              console.error('Error al eliminar elementos:', error);
              Alert.alert('Error de red', 'No se pudo conectar con el servidor.');
            } finally {
              setEliminando(false);
            }
          },
        },
      ]
    );
  };

  return (
    <Pantalla titulo="Inicio" activo={0}>
      <View style={styles.buscador}>
        <Ionicons name="search-outline" size={18} color={colores.textoGris} />
        <TextInput
          style={styles.buscadorInput}
          placeholder="Buscar canciones, BPM o listas"
          placeholderTextColor={colores.textoGris}
          value={busqueda}
          onChangeText={setBusqueda}
          returnKeyType="search"
        />
        {busqueda.length > 0 && (
          <TouchableOpacity onPress={() => setBusqueda('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colores.textoGris} />
          </TouchableOpacity>
        )}
      </View>

      {errorRed && !cargando && (
        <View style={styles.errorCaja}>
          <Text style={styles.errorTexto}>No se pudo conectar con el servidor.</Text>
          <TouchableOpacity
            style={styles.reintentarBtn}
            onPress={() => {
              setCargando(true);
              obtenerDatos();
            }}
          >
            <Ionicons name="refresh" size={14} color="#FFFFFF" />
            <Text style={styles.reintentarTexto}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      )}

      {modoSeleccion && (
        <View style={styles.barraAcciones}>
          <Text style={styles.seleccionTexto}>
            {totalSeleccionados} seleccionado{totalSeleccionados > 1 ? 's' : ''}
          </Text>
          {eliminando ? (
            <ActivityIndicator size="small" color={colores.azul} />
          ) : (
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <TouchableOpacity
                style={[styles.botonAccionBar, { backgroundColor: colores.azul }]}
                onPress={alternarTodos}
              >
                <Ionicons
                  name={todosSeleccionados ? 'checkbox-outline' : 'checkmark-done'}
                  size={14}
                  color="#FFFFFF"
                />
                <Text style={styles.botonAccionBarTexto}>
                  {todosSeleccionados ? 'Ninguno' : 'Todo'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.botonAccionBar, { backgroundColor: colores.borde }]}
                onPress={limpiarSeleccion}
              >
                <Text style={[styles.botonAccionBarTexto, { color: colores.texto }]}>
                  Cancelar
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.botonAccionBar, { backgroundColor: colores.naranja }]}
                onPress={confirmarEliminarSeleccionados}
              >
                <Ionicons name="trash-outline" size={14} color="#FFFFFF" />
                <Text style={styles.botonAccionBarTexto}>Eliminar</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      <View style={styles.seccionHeader}>
        <Text style={styles.seccion}>
          {textoBusqueda ? 'Listas que coinciden' : 'Listas recientes'}
        </Text>
        <Pressable onPress={() => router.replace('/mis-listas')}>
          <Text style={styles.verTodas}>Ver todas</Text>
        </Pressable>
      </View>

      <View style={styles.listasFila}>
        {cargando ? (
          <ActivityIndicator size="small" color={colores.azul} style={{ marginTop: 10 }} />
        ) : listasMostradas.length === 0 ? (
          <View style={styles.vacioInline}>
            <Text style={styles.vacioTexto}>
              {textoBusqueda
                ? 'Ninguna lista coincide con la búsqueda.'
                : 'No tienes listas creadas.'}
            </Text>
            {!textoBusqueda && (
              <TouchableOpacity
                style={styles.vacioBtn}
                onPress={() => router.push('/crear-lista')}
              >
                <Ionicons name="add" size={14} color={colores.azul} />
                <Text style={styles.vacioBtnTexto}>Crear lista</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          listasMostradas.map((lista, index) => {
            const idNum = Number(lista.id_lista);
            const marcada = listasSeleccionadas.includes(idNum);
            const paleta = PALETA_PORTADAS[index % PALETA_PORTADAS.length];

            return (
              <Pressable
                key={lista.id_lista}
                style={styles.listaItemWrapper}
                onPress={() => {
                  if (modoSeleccion) {
                    alternarLista(idNum);
                  } else {
                    router.push({ pathname: '/detalleLista', params: { id: lista.id_lista } });
                  }
                }}
                onLongPress={() => alternarLista(idNum)}
              >
                <GradientBox colores={paleta} style={styles.listaCard}>
                  {modoSeleccion && (
                    <View style={[styles.check, marcada && styles.checkMarcado]}>
                      {marcada && (
                        <Ionicons name="checkmark" size={12} color={colores.naranja} />
                      )}
                    </View>
                  )}
                  <Text numberOfLines={2} style={styles.listaCardNombre}>
                    {lista.nombre}
                  </Text>
                  <Ionicons
                    name="musical-notes-outline"
                    size={15}
                    color="rgba(255,255,255,0.88)"
                  />
                </GradientBox>
              </Pressable>
            );
          })
        )}
      </View>

      <View style={[styles.seccionHeader, { marginTop: 24, marginBottom: 8 }]}>
        <Text style={styles.seccion}>
          {textoBusqueda ? 'Canciones que coinciden' : 'Canciones recientes'}
        </Text>
        <Pressable onPress={() => router.replace('/mis-canciones')}>
          <Text style={styles.verTodas}>Ver todas</Text>
        </Pressable>
      </View>

      {cargando ? (
        <ActivityIndicator size="large" color={colores.azul} style={{ marginTop: 20 }} />
      ) : cancionesRecientes.length === 0 ? (
        <View style={styles.vacioCentro}>
          <Text style={styles.vacioTexto}>
            {textoBusqueda
              ? 'Ninguna canción coincide con la búsqueda.'
              : 'No tienes canciones registradas.'}
          </Text>
          {!textoBusqueda && (
            <TouchableOpacity
              style={[styles.vacioBtn, { marginTop: 10 }]}
              onPress={() => router.push('/agregar-cancion')}
            >
              <Ionicons name="add" size={14} color={colores.azul} />
              <Text style={styles.vacioBtnTexto}>Agregar canción</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        cancionesRecientes.map((c, index) => {
          const idNum = Number(c.id_cancion);
          const marcada = cancionesSeleccionadas.includes(idNum);
          const paleta = PALETA_PORTADAS[index % PALETA_PORTADAS.length];
          const tonos = obtenerTonalidades(c.tonalidades);
          const etiquetas = obtenerEtiquetasCancion(c);
          const detalleTexto = [
            c.tempo ? `${c.tempo} BPM` : 'Sin BPM',
            ...etiquetas,
          ].join(' · ');

          return (
            <TouchableOpacity
              key={c.id_cancion}
              activeOpacity={0.7}
              onPress={() => {
                if (modoSeleccion) {
                  alternarCancion(idNum);
                } else {
                  setCancionSeleccionada(c);
                  setModalVisible(true);
                }
              }}
              onLongPress={() => alternarCancion(idNum)}
            >
              <View pointerEvents="none">
                <FilaItem
                  izquierda={
                    <GradientBox colores={paleta} style={styles.cancionImg}>
                      <Ionicons name="musical-note" size={16} color="rgba(255,255,255,0.88)" />
                    </GradientBox>
                  }
                  titulo={c.nombre}
                  detalle={detalleTexto}
                  derecha={
                    modoSeleccion ? (
                      <View style={[styles.circulo, marcada && styles.circuloMarcado]}>
                        {marcada && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                      </View>
                    ) : (
                      <View style={styles.tonosWrap}>
                        {tonos.length > 0 ? (
                          tonos.map((tono) => <Badge key={tono} texto={tono} />)
                        ) : (
                          <Badge texto="-" />
                        )}
                      </View>
                    )
                  }
                  onPress={() => {}}
                />
              </View>
            </TouchableOpacity>
          );
        })
      )}

      <ModalResumen
        visible={modalVisible}
        cancion={cancionSeleccionada}
        onClose={() => setModalVisible(false)}
        onEliminada={(idEliminada) => {
          setCanciones((prev) => prev.filter((x) => x.id_cancion !== idEliminada));
        }}
      />
    </Pantalla>
  );
}

const crearEstilos = (c: Tema) =>
  StyleSheet.create({
    buscador: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.campo,
      borderWidth: 1,
      borderColor: c.borde,
      borderRadius: 12,
      paddingHorizontal: 12,
      marginBottom: 20,
    },
    buscadorInput: { flex: 1, paddingVertical: 12, paddingLeft: 8, fontSize: 14, color: c.texto },
    errorCaja: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: c.campo,
      borderWidth: 1,
      borderColor: c.naranja,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 16,
      gap: 10,
    },
    errorTexto: {
      flex: 1,
      fontSize: 12.5,
      color: c.texto,
    },
    reintentarBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: c.naranja,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 9,
    },
    reintentarTexto: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '700',
    },
    barraAcciones: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
      backgroundColor: c.campo,
      borderWidth: 1,
      borderColor: c.borde,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 16,
    },
    seleccionTexto: {
      fontSize: 13,
      fontWeight: '700',
      color: c.texto,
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
    seccionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    seccion: { fontSize: 13, fontWeight: '700', color: c.textoSuave },
    verTodas: { fontSize: 13, fontWeight: '700', color: c.azul },
    listasFila: { flexDirection: 'row', gap: 10 },
    listaItemWrapper: { width: '31%' },
    listaCard: {
      width: '100%',
      aspectRatio: 1,
      borderRadius: 16,
      padding: 10,
      justifyContent: 'flex-end',
    },
    listaCardNombre: {
      color: '#FFFFFF',
      fontWeight: '700',
      marginBottom: 4,
      fontSize: 12,
    },
    check: {
      position: 'absolute',
      top: 8,
      right: 8,
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: 'rgba(255,255,255,0.85)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkMarcado: { backgroundColor: '#FFFFFF' },
    cancionImg: {
      width: 40,
      height: 40,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tonosWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'flex-end',
      gap: 4,
      maxWidth: 130,
    },
    circulo: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 1.5,
      borderColor: c.borde,
      alignItems: 'center',
      justifyContent: 'center',
    },
    circuloMarcado: { backgroundColor: c.naranja, borderColor: c.naranja },
    vacioInline: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flex: 1,
      gap: 10,
      marginTop: 4,
    },
    vacioCentro: {
      alignItems: 'center',
      marginTop: 20,
    },
    vacioTexto: {
      color: c.textoGris,
      fontSize: 13,
    },
    vacioBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 9,
      backgroundColor: c.azulClaro,
    },
    vacioBtnTexto: {
      fontSize: 12,
      fontWeight: '700',
      color: c.azul,
    },
  });