// src/app/mis-listas.tsx
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  TouchableOpacity,
  View,
} from 'react-native';
import GradientBox from '../components/GradientBox';
import Pantalla from '../components/Pantalla';
import { Tema } from '../constants/theme';
import { useTema } from '../context/TemaContext';

export default function MisListas() {
  const router = useRouter();
  const { colores } = useTema();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => crearEstilos(colores), [colores]);
  const fabBottom = Math.max(insets.bottom + 12, 20) + 82;

  const [listas, setListas] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);

  // Selección múltiple para eliminar
  const [seleccionadas, setSeleccionadas] = useState<number[]>([]);
  const [eliminando, setEliminando] = useState(false);
  const modoSeleccion = seleccionadas.length > 0;

  const API_URL = process.env.EXPO_PUBLIC_API_URL;

  useFocusEffect(
    useCallback(() => {
      setSeleccionadas([]);

      const obtenerListas = async () => {
        try {
          const token = await AsyncStorage.getItem('userToken');
          if (!token) {
            router.replace('/');
            return;
          }

          const response = await fetch(`${API_URL}/listas`, {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          });

          if (!response.ok) {
            if (response.status === 401) router.replace('/');
            return;
          }

          const data = await response.json();
          setListas(data);
        } catch (error) {
          console.error('Error al obtener listas:', error);
        } finally {
          setCargando(false);
        }
      };

      obtenerListas();
    }, [API_URL, router])
  );

  const nuevaLista = () => {
    router.push('/crear-lista');
  };

  const alternarSeleccion = (idLista: number) => {
    setSeleccionadas((prev) =>
      prev.includes(idLista) ? prev.filter((id) => id !== idLista) : [...prev, idLista]
    );
  };

  const todasSeleccionadas =
    listas.length > 0 && listas.every((l) => seleccionadas.includes(Number(l.id_lista)));

  const alternarTodas = () => {
    if (todasSeleccionadas) {
      setSeleccionadas([]);
    } else {
      setSeleccionadas(listas.map((l) => Number(l.id_lista)));
    }
  };

  const confirmarEliminarSeleccionadas = () => {
    if (seleccionadas.length === 0) return;
    const plural = seleccionadas.length > 1;

    Alert.alert(
      plural ? 'Enviar listas a la papelera' : 'Enviar lista a la papelera',
      plural
        ? `¿Quieres mover las ${seleccionadas.length} listas seleccionadas a la papelera?`
        : '¿Quieres mover esta lista a la papelera?',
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
                seleccionadas.map(async (id) => {
                  const res = await fetch(`${API_URL}/listas/${id}`, {
                    method: 'DELETE',
                    headers: { Authorization: `Bearer ${token}` },
                  });
                  return { id, ok: res.ok };
                })
              );

              const eliminadasOk = new Set(
                resultados.filter((r) => r.ok).map((r) => r.id)
              );

              if (eliminadasOk.size > 0) {
                setListas((prev) =>
                  prev.filter((l) => !eliminadasOk.has(Number(l.id_lista)))
                );
              }

              const fallidas = resultados.filter((r) => !r.ok).length;
              if (fallidas > 0) {
                Alert.alert(
                  'Aviso',
                  `No se ${fallidas === 1 ? 'pudo eliminar 1 lista' : `pudieron eliminar ${fallidas} listas`}.`
                );
              }

              setSeleccionadas([]);
            } catch (error) {
              console.error('Error al eliminar listas:', error);
              Alert.alert('Error de red', 'No se pudo conectar con el servidor.');
            } finally {
              setEliminando(false);
            }
          },
        },
      ]
    );
  };

  const fab = modoSeleccion ? null : (
    <Pressable style={[styles.fab, { bottom: fabBottom }]} onPress={nuevaLista}>
      <Ionicons name="add" size={28} color="#FFFFFF" />
    </Pressable>
  );

  return (
    <Pantalla titulo="Mis listas" activo={1} flotante={fab}>
      {modoSeleccion && (
        <View style={styles.barraAcciones}>
          <Text style={styles.seleccionTexto}>
            {seleccionadas.length} seleccionado
            {seleccionadas.length > 1 ? 's' : ''}
          </Text>
          {eliminando ? (
            <ActivityIndicator size="small" color={colores.azul} />
          ) : (
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <TouchableOpacity
                style={[styles.botonAccionBar, { backgroundColor: colores.azul }]}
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
                style={[styles.botonAccionBar, { backgroundColor: colores.borde }]}
                onPress={() => setSeleccionadas([])}
              >
                <Text style={[styles.botonAccionBarTexto, { color: colores.texto }]}>
                  Cancelar
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.botonAccionBar, { backgroundColor: colores.naranja }]}
                onPress={confirmarEliminarSeleccionadas}
              >
                <Ionicons name="trash-outline" size={14} color="#FFFFFF" />
                <Text style={styles.botonAccionBarTexto}>Eliminar</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      <View style={styles.grid}>
        {cargando ? (
          <ActivityIndicator
            size="large"
            color={colores.azul}
            style={{ width: '100%', marginTop: 40 }}
          />
        ) : (
          <>
            {listas.map((lista, index) => {
              const idNum = Number(lista.id_lista);
              const marcada = seleccionadas.includes(idNum);
              const palette =
                index % 2 === 0 ? ['#3A5BA9', '#E8793A'] : ['#1F2F55', '#E8A23A'];

              return (
                <Pressable
                  key={lista.id_lista}
                  style={styles.card}
                  onPress={() => {
                    if (modoSeleccion) {
                      alternarSeleccion(idNum);
                    } else {
                      router.push({
                        pathname: '/detalleLista',
                        params: { id: lista.id_lista },
                      });
                    }
                  }}
                  onLongPress={() => alternarSeleccion(idNum)}
                >
                  <GradientBox colores={palette} style={styles.cardInterna}>
                    {modoSeleccion && (
                      <View style={[styles.check, marcada && styles.checkMarcado]}>
                        {marcada && (
                          <Ionicons name="checkmark" size={12} color={colores.naranja} />
                        )}
                      </View>
                    )}

                    <Text style={styles.cardNombre} numberOfLines={2}>
                      {lista.nombre}
                    </Text>
                    <Text style={styles.cardCanciones}>
                      {new Date(lista.fecha_creacion).toLocaleDateString()}
                    </Text>
                  </GradientBox>
                </Pressable>
              );
            })}

            {!modoSeleccion && (
              <Pressable style={[styles.card, styles.cardNueva]} onPress={nuevaLista}>
                <Ionicons name="add" size={28} color={colores.naranja} />
                <Text style={styles.nuevaTexto}>Nueva lista</Text>
              </Pressable>
            )}
          </>
        )}
      </View>
    </Pantalla>
  );
}

const crearEstilos = (c: Tema) =>
  StyleSheet.create({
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
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: 12,
    },
    card: { width: '48%', aspectRatio: 1.1 },
    cardInterna: { flex: 1, borderRadius: 16, padding: 12, justifyContent: 'flex-end' },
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
    cardNombre: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
    cardCanciones: { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 2 },
    cardNueva: {
      backgroundColor: c.campo,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: c.borde,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    nuevaTexto: { color: c.textoGris, fontSize: 12, fontWeight: '700', marginTop: 4 },
    fab: {
      position: 'absolute',
      right: 20,
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: c.naranja,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: c.naranja,
      shadowOpacity: 0.4,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 5 },
      elevation: 8,
    },
  });