// src/app/perfil.tsx
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import BottomNav from '../components/BottomNav';
import Fondo from '../components/Fondo';
import { ModoTema, Tema } from '../constants/theme';
import { useTema } from '../context/TemaContext';

const OPCIONES: { valor: ModoTema; texto: string }[] = [
  { valor: 'claro', texto: 'Claro' },
  { valor: 'oscuro', texto: 'Oscuro' },
  { valor: 'sistema', texto: 'Sistema' },
];

export default function Perfil() {
  const router = useRouter();
  const { colores, modo, setModo } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);
  const [modoMusico, setModoMusico] = useState(true);

  // Estados para los datos de la base de datos
  const [usuario, setUsuario] = useState<any>(null);
  const [estadisticas, setEstadisticas] = useState({ canciones: 0, listas: 0 });
  const [cargando, setCargando] = useState(true);
  const [errorRed, setErrorRed] = useState(false);
  const [privacidadVisible, setPrivacidadVisible] = useState(false);

  const API_URL = process.env.EXPO_PUBLIC_API_URL;

  const obtenerPerfil = useCallback(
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

        const [resMe, resCanciones, resListas] = await Promise.all([
          fetch(`${API_URL}/auth/me`, opcionesFetch),
          fetch(`${API_URL}/canciones`, opcionesFetch),
          fetch(`${API_URL}/listas`, opcionesFetch),
        ]);

        if (!estaActivo()) return;

        if (
          resMe.status === 401 ||
          resCanciones.status === 401 ||
          resListas.status === 401
        ) {
          await AsyncStorage.removeItem('userToken');
          router.replace('/');
          return;
        }

        if (!resMe.ok) {
          setErrorRed(true);
          return;
        }

        const dataMe = await resMe.json();
        const dataCanciones = resCanciones.ok ? await resCanciones.json() : [];
        const dataListas = resListas.ok ? await resListas.json() : [];

        if (!estaActivo()) return;

        setUsuario(dataMe.usuario);
        setEstadisticas({
          canciones: Array.isArray(dataCanciones) ? dataCanciones.length : 0,
          listas: Array.isArray(dataListas) ? dataListas.length : 0,
        });
      } catch (error) {
        console.error('Error al obtener perfil:', error);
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
      obtenerPerfil(() => activo);
      return () => {
        activo = false;
      };
    }, [obtenerPerfil])
  );

  const mostrarAvisoOyente = () => {
    setModoMusico(true);
    Alert.alert(
      'Modo oyente',
      'La opción de oyente aún no está disponible.'
    );
  };

  const cerrarSesion = () => {
    Alert.alert(
      'Cerrar sesión',
      '¿Estás seguro de que quieres cerrar sesión?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar sesión',
          style: 'destructive',
          onPress: async () => {
            try {
              await AsyncStorage.removeItem('userToken');
              router.replace('/');
            } catch (error) {
              console.error('Error al cerrar sesión:', error);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <Fondo />
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Encabezado */}
        <View style={styles.header}>
          <Pressable style={styles.back} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={18} color={colores.texto} />
          </Pressable>
          <Text style={styles.titulo}>Perfil</Text>
        </View>

        {cargando ? (
          <ActivityIndicator size="large" color={colores.azul} style={{ marginTop: 60 }} />
        ) : (
          <>
            {errorRed && (
              <View style={styles.errorCaja}>
                <Text style={styles.errorTexto}>No se pudo actualizar el perfil.</Text>
                <TouchableOpacity
                  style={styles.reintentarBtn}
                  onPress={() => {
                    setCargando(true);
                    obtenerPerfil();
                  }}
                >
                  <Ionicons name="refresh" size={14} color="#FFFFFF" />
                  <Text style={styles.reintentarTexto}>Reintentar</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Avatar */}
            <View style={styles.avatarAnillo}>
              <LinearGradient
                colors={['#3A5BA9', '#E8793A']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.avatar}
              >
                <Ionicons name="person-outline" size={36} color="#FFFFFF" />
              </LinearGradient>
            </View>
            <Text style={styles.nombre}>
              {usuario ? `${usuario.nombre} ${usuario.apellido}` : 'Usuario'}
            </Text>
            <Text style={styles.correo}>
              {usuario ? usuario.email : 'correo@ejemplo.com'}
            </Text>

            {/* Estadísticas */}
            <View style={styles.statsFila}>
              <Pressable
                style={styles.stat}
                onPress={() => router.push('/mis-listas')}
              >
                <Text style={styles.statNumero}>{estadisticas.listas}</Text>
                <Text style={styles.statTexto}>Listas</Text>
              </Pressable>
              <Pressable
                style={styles.stat}
                onPress={() => router.push('/mis-canciones')}
              >
                <Text style={styles.statNumero}>{estadisticas.canciones}</Text>
                <Text style={styles.statTexto}>Canciones</Text>
              </Pressable>
            </View>
          </>
        )}

        {/* Modo músico */}
        <Pressable style={styles.modoFila} onPress={mostrarAvisoOyente}>
          <Text style={styles.modoTexto}>Modo Músico</Text>
          <View pointerEvents="none" style={styles.switchDeshabilitado}>
            <Switch
              value={modoMusico}
              disabled
              trackColor={{ false: colores.borde, true: colores.azul }}
              thumbColor="#FFFFFF"
            />
          </View>
        </Pressable>

        {/* Cerrar sesión */}
        <Pressable style={styles.botonSalir} onPress={cerrarSesion}>
          <Text style={styles.botonSalirTexto}>Cerrar sesión</Text>
        </Pressable>

        {/* Ajustes */}
        <Text style={styles.ajustes}>Ajustes</Text>

        <View style={styles.temaBloque}>
          <Text style={styles.ajusteTexto}>Tema</Text>
          <View style={styles.opcionesFila}>
            {OPCIONES.map((o) => {
              const activo = modo === o.valor;
              return (
                <Pressable
                  key={o.valor}
                  onPress={() => setModo(o.valor)}
                  style={[styles.opcion, activo && styles.opcionActiva]}
                >
                  <Text style={[styles.opcionTexto, activo && styles.opcionTextoActivo]}>
                    {o.texto}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Pressable
          style={styles.ajusteFila}
          onPress={() => setPrivacidadVisible(true)}
        >
          <Text style={styles.ajusteTexto}>Privacidad</Text>
          <Ionicons name="chevron-forward" size={18} color={colores.textoGris} />
        </Pressable>
      </ScrollView>

      <Modal
        visible={privacidadVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPrivacidadVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setPrivacidadVisible(false)}
        >
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitulo}>Privacidad</Text>
            <Text style={styles.modalTexto}>
              Tus canciones, listas y preferencias se asocian únicamente a tu cuenta y se
              protegen mediante tu sesión activa.
            </Text>
            <TouchableOpacity
              style={[styles.modalBtn, { backgroundColor: colores.azul }]}
              onPress={() => setPrivacidadVisible(false)}
            >
              <Text style={styles.modalBtnTexto}>Entendido</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      <BottomNav activo={-1} />
    </View>
  );
}

const crearEstilos = (c: Tema) =>
  StyleSheet.create({
    container: { flex: 1 },
    scroll: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 140 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    back: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: c.campo,
      borderWidth: 1,
      borderColor: c.borde,
      alignItems: 'center',
      justifyContent: 'center',
    },
    titulo: { fontSize: 18, fontWeight: '800', color: c.texto },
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
      marginTop: 16,
      gap: 10,
    },
    errorTexto: { flex: 1, fontSize: 12.5, color: c.texto },
    reintentarBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: c.naranja,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 9,
    },
    reintentarTexto: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
    avatarAnillo: {
      alignSelf: 'center',
      marginTop: 20,
      width: 108,
      height: 108,
      borderRadius: 54,
      borderWidth: 2,
      borderColor: c.borde,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatar: {
      width: 88,
      height: 88,
      borderRadius: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    nombre: {
      textAlign: 'center',
      fontSize: 20,
      fontWeight: '800',
      color: c.texto,
      marginTop: 12,
    },
    correo: { textAlign: 'center', fontSize: 12, color: c.textoGris, marginTop: 2 },
    statsFila: { flexDirection: 'row', gap: 12, marginTop: 20 },
    stat: {
      flex: 1,
      backgroundColor: c.campo,
      borderWidth: 1,
      borderColor: c.borde,
      borderRadius: 16,
      paddingVertical: 20,
      alignItems: 'center',
    },
    statNumero: { fontSize: 26, fontWeight: '800', color: c.azul },
    statTexto: { fontSize: 11, color: c.textoGris, marginTop: 4 },
    modoFila: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 20,
    },
    modoTexto: { fontSize: 14, fontWeight: '700', color: c.texto },
    switchDeshabilitado: { opacity: 0.55 },
    botonSalir: {
      marginTop: 16,
      borderWidth: 1.5,
      borderColor: c.naranja,
      borderRadius: 12,
      paddingVertical: 13,
      alignItems: 'center',
    },
    botonSalirTexto: { color: c.naranja, fontWeight: '700', fontSize: 14 },
    ajustes: {
      fontSize: 13,
      fontWeight: '700',
      color: c.textoSuave,
      marginTop: 24,
      marginBottom: 4,
    },
    temaBloque: {
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: c.separador,
    },
    opcionesFila: { flexDirection: 'row', gap: 8, marginTop: 10 },
    opcion: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: 10,
      alignItems: 'center',
      borderWidth: 1,
      backgroundColor: c.campo,
      borderColor: c.borde,
    },
    opcionActiva: { backgroundColor: c.azul, borderColor: c.azul },
    opcionTexto: { fontSize: 12, fontWeight: '700', color: c.textoSuave },
    opcionTextoActivo: { color: '#FFFFFF' },
    ajusteFila: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: c.separador,
    },
    ajusteTexto: { fontSize: 14, fontWeight: '700', color: c.texto },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(9, 14, 26, 0.56)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    modalCard: {
      width: '100%',
      backgroundColor: c.campo,
      borderRadius: 20,
      padding: 20,
      borderWidth: 1,
      borderColor: c.borde,
    },
    modalTitulo: { fontSize: 16, fontWeight: '800', color: c.texto, marginBottom: 8 },
    modalTexto: { fontSize: 13, color: c.textoGris, lineHeight: 19, marginBottom: 16 },
    modalBtn: { paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
    modalBtnTexto: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  });