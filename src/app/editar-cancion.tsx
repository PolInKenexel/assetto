// src/app/editar-cancion.tsx
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Text, TouchableOpacity, View } from 'react-native';

import {
    BotonPrimario,
    Campo,
    Chip,
    Encabezado,
    PantallaForm,
    SeccionTitulo,
    fuentes,
    useColores,
} from '../components/form';

type Categoria = {
    id_categoria: number;
    nombre: string;
    tipo?: string;
};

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

export default function EditarCancion() {
    const router = useRouter();
    const c = useColores();
    const { id } = useLocalSearchParams<{ id: string }>();
    const API_URL = process.env.EXPO_PUBLIC_API_URL;

    const [cargando, setCargando] = useState(true);
    const [guardando, setGuardando] = useState(false);
    const [eliminando, setEliminando] = useState(false);

    const [nombre, setNombre] = useState('');
    const [tonalidades, setTonalidades] = useState<string[]>([]);
    const [tempo, setTempo] = useState('');

    const [categorias, setCategorias] = useState<Categoria[]>([]);
    const [instrumentos, setInstrumentos] = useState<Categoria[]>([]);
    const [seleccionInicial, setSeleccionInicial] = useState<number[]>([]);
    const [seleccionActual, setSeleccionActual] = useState<number[]>([]);

    const [creando, setCreando] = useState(false);
    const [nuevaCategoria, setNuevaCategoria] = useState('');

    useEffect(() => {
        const cargarDatos = async () => {
            if (!id) {
                Alert.alert('Error', 'No se recibió el ID de la canción.');
                router.back();
                return;
            }

            try {
                const token = await AsyncStorage.getItem('userToken');
                if (!token) {
                    router.replace('/');
                    return;
                }

                const headers = { Authorization: `Bearer ${token}` };

                const [resCancion, resTodasCats, resCatsCancion] = await Promise.all([
                    fetch(`${API_URL}/canciones/${id}`, { headers }),
                    fetch(`${API_URL}/categorias`, { headers }),
                    fetch(`${API_URL}/canciones/${id}/categorias`, { headers }),
                ]);

                if (resCancion.status === 401) {
                    router.replace('/');
                    return;
                }

                if (!resCancion.ok) {
                    Alert.alert('Error', 'No se pudo cargar la canción.');
                    router.back();
                    return;
                }

                const cancion = await resCancion.json();
                setNombre(cancion.nombre ?? '');
                setTempo(cancion.tempo ? String(cancion.tempo) : '');

                let tonos: string[] = [];
                try {
                    tonos =
                        typeof cancion.tonalidades === 'string'
                            ? JSON.parse(cancion.tonalidades)
                            : cancion.tonalidades || [];
                } catch {
                    tonos = [];
                }
                // Solo dejamos las tonalidades que sean válidas (por si hay canciones viejas con valores como "Am")
                setTonalidades(TONALIDADES_VALIDAS.filter((t) => tonos.includes(t)));

                if (resTodasCats.ok) {
                    const todas: Categoria[] = await resTodasCats.json();
                    setCategorias(todas.filter((cat) => cat.tipo !== 'instrumento'));
                    setInstrumentos(todas.filter((cat) => cat.tipo === 'instrumento'));
                }

                if (resCatsCancion.ok) {
                    const asignadas: Categoria[] = await resCatsCancion.json();
                    const ids = asignadas.map((cat) => Number(cat.id_categoria));
                    setSeleccionInicial(ids);
                    setSeleccionActual(ids);
                }
            } catch {
                Alert.alert('Error de red', 'No se pudo conectar al servidor.');
                router.back();
            } finally {
                setCargando(false);
            }
        };

        cargarDatos();
    }, [id, API_URL, router]);

    const alternarTonalidad = (valor: string) => {
        if (tonalidades.includes(valor)) {
            setTonalidades(tonalidades.filter((t) => t !== valor));
        } else {
            setTonalidades([...tonalidades, valor]);
        }
    };

    const alternarSeleccion = (idCat: number) => {
        if (seleccionActual.includes(idCat)) {
            setSeleccionActual(seleccionActual.filter((x) => x !== idCat));
        } else {
            setSeleccionActual([...seleccionActual, idCat]);
        }
    };

    const crearCategoria = async () => {
        const texto = nuevaCategoria.trim();
        if (!texto) return;

        const repetida = categorias.some((x) => x.nombre.toLowerCase() === texto.toLowerCase());
        if (repetida) {
            Alert.alert('Esa categoría ya existe');
            return;
        }

        try {
            const token = await AsyncStorage.getItem('userToken');
            const res = await fetch(`${API_URL}/categorias`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ nombre: texto, tipo: 'genero' }),
            });

            if (!res.ok) {
                const err = await res.json();
                Alert.alert('Error', err.error || 'No se pudo crear la categoría.');
                return;
            }

            const nueva: Categoria = await res.json();
            setCategorias([...categorias, nueva]);
            setSeleccionActual([...seleccionActual, Number(nueva.id_categoria)]);
            setNuevaCategoria('');
            setCreando(false);
        } catch {
            Alert.alert('Error de red', 'No se pudo crear la categoría.');
        }
    };

    const guardarCambios = async () => {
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

        setGuardando(true);
        try {
            const token = await AsyncStorage.getItem('userToken');
            const headers = {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            };

            // 1. Actualizar datos principales de la canción
            const resUpdate = await fetch(`${API_URL}/canciones/${id}`, {
                method: 'PATCH',
                headers,
                body: JSON.stringify({
                    nombre: nombre.trim(),
                    tonalidades: tonalidadesValidas,
                    tempo: tempo.trim() === '' ? null : Number(tempo),
                }),
            });

            if (!resUpdate.ok) {
                const err = await resUpdate.json();
                Alert.alert('Error', err.error || 'No se pudo actualizar la canción.');
                setGuardando(false);
                return;
            }

            // 2. Sincronizar categorías e instrumentos agregados o quitados
            const agregadas = seleccionActual.filter((x) => !seleccionInicial.includes(x));
            const quitadas = seleccionInicial.filter((x) => !seleccionActual.includes(x));

            await Promise.all([
                ...agregadas.map((idCat) =>
                    fetch(`${API_URL}/canciones/${id}/categorias/${idCat}`, {
                        method: 'PATCH',
                        headers,
                        body: JSON.stringify({ asignada: true }),
                    })
                ),
                ...quitadas.map((idCat) =>
                    fetch(`${API_URL}/canciones/${id}/categorias/${idCat}`, {
                        method: 'PATCH',
                        headers,
                        body: JSON.stringify({ asignada: false }),
                    })
                ),
            ]);

            router.back();
        } catch {
            Alert.alert('Error de red', 'No se pudo conectar al servidor.');
            setGuardando(false);
        }
    };

    const confirmarEliminarCancion = () => {
        Alert.alert(
            'Enviar a la papelera',
            `¿Quieres mover "${nombre.trim() || 'esta canción'}" a la papelera?`,
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Mover a papelera',
                    style: 'destructive',
                    onPress: async () => {
                        setEliminando(true);
                        try {
                            const token = await AsyncStorage.getItem('userToken');
                            if (!token) {
                                router.replace('/');
                                return;
                            }

                            const res = await fetch(`${API_URL}/canciones/${id}`, {
                                method: 'DELETE',
                                headers: { Authorization: `Bearer ${token}` },
                            });

                            if (res.ok) {
                                router.back();
                            } else {
                                const err = await res.json().catch(() => ({}));
                                Alert.alert('Error', err.error || 'No se pudo eliminar la canción.');
                                setEliminando(false);
                            }
                        } catch {
                            Alert.alert('Error de red', 'No se pudo conectar al servidor.');
                            setEliminando(false);
                        }
                    },
                },
            ]
        );
    };

    return (
        <PantallaForm>
            <Encabezado titulo="Editar canción" onBack={() => router.back()} />

            {cargando ? (
                <ActivityIndicator size="large" color={c.azul} style={{ marginTop: 40 }} />
            ) : (
                <View>
                    <Campo
                        etiqueta="Nombre *"
                        value={nombre}
                        onChangeText={setNombre}
                        placeholder="Vals en Sol mayor"
                        maxLength={200}
                    />

                    <SeccionTitulo texto="Tonalidades *" />
                    <Text
                        style={{
                            fontFamily: fuentes.normal,
                            fontSize: 11,
                            color: c.textoTenue,
                            marginLeft: 3,
                            marginBottom: 8,
                        }}
                    >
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
                    <Text
                        style={{
                            fontFamily: fuentes.normal,
                            fontSize: 11,
                            color: c.textoTenue,
                            marginLeft: 3,
                            marginBottom: 8,
                        }}
                    >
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

                    <Campo
                        etiqueta="Tempo (BPM) · opcional"
                        value={tempo}
                        onChangeText={setTempo}
                        placeholder="96"
                        teclado="numeric"
                        maxLength={5}
                    />

                    <SeccionTitulo texto="Categorías" />
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                        {categorias.map((cat) => (
                            <Chip
                                key={cat.id_categoria}
                                texto={cat.nombre}
                                activo={seleccionActual.includes(Number(cat.id_categoria))}
                                onPress={() => alternarSeleccion(Number(cat.id_categoria))}
                            />
                        ))}
                        <TouchableOpacity
                            onPress={() => setCreando(!creando)}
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
                                + Nueva
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {creando && (
                        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                            <View style={{ flex: 1 }}>
                                <Campo
                                    etiqueta="Nueva categoría"
                                    value={nuevaCategoria}
                                    onChangeText={setNuevaCategoria}
                                    placeholder="Tango"
                                    maxLength={100}
                                />
                            </View>
                            <TouchableOpacity
                                onPress={crearCategoria}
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

                    {instrumentos.length > 0 && (
                        <>
                            <SeccionTitulo texto="Instrumentos" />
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                                {instrumentos.map((instr) => (
                                    <Chip
                                        key={instr.id_categoria}
                                        texto={instr.nombre}
                                        activo={seleccionActual.includes(Number(instr.id_categoria))}
                                        onPress={() => alternarSeleccion(Number(instr.id_categoria))}
                                    />
                                ))}
                            </View>
                        </>
                    )}

                    {guardando ? (
                        <ActivityIndicator size="large" color={c.azul} />
                    ) : (
                        <BotonPrimario texto="Guardar cambios" onPress={guardarCambios} />
                    )}

                    <TouchableOpacity
                        onPress={confirmarEliminarCancion}
                        disabled={guardando || eliminando}
                        style={{
                            marginTop: 12,
                            marginBottom: 20,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 8,
                            paddingVertical: 13,
                            borderRadius: 14,
                            borderWidth: 1.4,
                            borderColor: c.naranja,
                            opacity: guardando || eliminando ? 0.5 : 1,
                        }}
                    >
                        {eliminando ? (
                            <ActivityIndicator size="small" color={c.naranja} />
                        ) : (
                            <>
                                <Ionicons name="trash-outline" size={17} color={c.naranja} />
                                <Text
                                    style={{
                                        fontFamily: fuentes.negrita,
                                        fontWeight: '700',
                                        fontSize: 13.5,
                                        color: c.naranja,
                                    }}
                                >
                                    Enviar canción a la papelera
                                </Text>
                            </>
                        )}
                    </TouchableOpacity>
                </View>
            )}
        </PantallaForm>
    );
}