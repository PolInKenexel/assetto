// src/app/registro.tsx
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AuthInput from '../components/AuthInput';
import Fondo from '../components/Fondo';
import GradientButton from '../components/GradientButton';
import { Tema } from '../constants/theme';
import { useTema } from '../context/TemaContext';

function obtenerBytesUtf8(texto: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(texto).length;
  }
  return unescape(encodeURIComponent(texto)).length;
}

export default function Registro() {
  const router = useRouter();
  const { colores } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);

  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [mostrarConfirmar, setMostrarConfirmar] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const API_URL = process.env.EXPO_PUBLIC_API_URL;

  const volver = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const registrarse = async () => {
    if (enviando) return;

    const nombreLimpio = nombre.trim();
    const apellidoLimpio = apellido.trim();
    const correoLimpio = correo.trim().toLowerCase();

    if (!nombreLimpio || !apellidoLimpio || !correoLimpio || !contrasena || !confirmar) {
      Alert.alert('Faltan datos', 'Completa todos los campos.');
      return;
    }

    const correoValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoLimpio);
    if (!correoValido) {
      Alert.alert('Correo no válido', 'Escribe una dirección de correo válida.');
      return;
    }

    if (contrasena.length < 12 || obtenerBytesUtf8(contrasena) > 72) {
      Alert.alert(
        'Contraseña no válida',
        'La contraseña debe tener al menos 12 caracteres y no superar los 72 bytes.'
      );
      return;
    }

    if (contrasena !== confirmar) {
      Alert.alert('Error', 'Las contraseñas no coinciden.');
      return;
    }

    if (!API_URL) {
      Alert.alert('Configuración', 'Falta configurar EXPO_PUBLIC_API_URL.');
      return;
    }

    setEnviando(true);

    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          nombre: nombreLimpio,
          apellido: apellidoLimpio,
          email: correoLimpio,
          password: contrasena,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        Alert.alert('Error de registro', data.error || 'No se pudo completar el registro.');
        return;
      }

      if (!data.token) {
        Alert.alert('Aviso', 'Cuenta creada, pero no se recibió sesión. Inicia sesión.');
        router.replace('/');
        return;
      }

      await AsyncStorage.setItem('userToken', data.token);
      router.replace('/inicio');
    } catch (error) {
      console.error('Error al registrar usuario:', error);
      Alert.alert(
        'Error de red',
        'No se pudo conectar al servidor. Verifica tu conexión y que el servidor esté corriendo.'
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <Fondo />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Pressable style={styles.back} onPress={volver} disabled={enviando}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>

        <Image
          source={require('../../assets/images/logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />

        <AuthInput
          label="Nombre"
          value={nombre}
          onChangeText={setNombre}
          placeholder="Nombre"
          editable={!enviando}
        />
        <AuthInput
          label="Apellido"
          value={apellido}
          onChangeText={setApellido}
          placeholder="Apellido"
          editable={!enviando}
        />
        <AuthInput
          label="Correo"
          value={correo}
          onChangeText={setCorreo}
          placeholder="username@email.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!enviando}
        />

        <View style={styles.passwordWrapper}>
          <AuthInput
            label="Contraseña"
            value={contrasena}
            onChangeText={setContrasena}
            placeholder="••••••••••••"
            secureTextEntry={!mostrarContrasena}
            editable={!enviando}
          />
          <Pressable
            style={styles.eyeButton}
            onPress={() => setMostrarContrasena((prev) => !prev)}
            disabled={enviando}
            hitSlop={8}
            accessibilityLabel={mostrarContrasena ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          >
            <Ionicons
              name={mostrarContrasena ? 'eye-off' : 'eye'}
              size={22}
              color={colores.textoSuave}
            />
          </Pressable>
        </View>

        <View style={styles.passwordWrapper}>
          <AuthInput
            label="Confirmar contraseña"
            value={confirmar}
            onChangeText={setConfirmar}
            placeholder="••••••••••••"
            secureTextEntry={!mostrarConfirmar}
            editable={!enviando}
          />
          <Pressable
            style={styles.eyeButton}
            onPress={() => setMostrarConfirmar((prev) => !prev)}
            disabled={enviando}
            hitSlop={8}
            accessibilityLabel={
              mostrarConfirmar ? 'Ocultar confirmación de contraseña' : 'Mostrar confirmación de contraseña'
            }
          >
            <Ionicons
              name={mostrarConfirmar ? 'eye-off' : 'eye'}
              size={22}
              color={colores.textoSuave}
            />
          </Pressable>
        </View>

        <View style={{ marginTop: 8 }}>
          {enviando ? (
            <ActivityIndicator size="large" color={colores.azul} style={{ marginVertical: 10 }} />
          ) : (
            <GradientButton title="Registrarse" onPress={registrarse} />
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const crearEstilos = (c: Tema) =>
  StyleSheet.create({
    container: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 40 },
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
    backText: { fontSize: 22, color: c.texto, lineHeight: 26 },
    logo: { width: '100%', height: 120, marginVertical: 24 },
    passwordWrapper: {
      position: 'relative',
    },
    eyeButton: {
      position: 'absolute',
      right: 14,
      bottom: 14,
      zIndex: 2,
      padding: 4,
    },
  });