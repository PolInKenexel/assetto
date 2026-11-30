// src/app/layout.tsx
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { TemaProvider, useTema } from '../context/TemaContext';
import { initializeDatabase, testDatabase } from '../database/database';

import { testQueriesLocal } from '../database/queries';

function Navegacion() {
  // Obtener tema actual
  const { esOscuro } = useTema();

  useEffect(() => {
    async function iniciarSQLite() {
      try {
        await initializeDatabase();

        if (__DEV__) {
          await testDatabase();
          await testQueriesLocal();
        }
      } catch (error) {
        console.error('Error al iniciar la base local:', error);
      }
    }

    iniciarSQLite();
  }, []);

  return (
    <>
      {/*Ajustar iconos y cabecera segun el tema*/}
      <StatusBar style={esOscuro ? 'light' : 'dark'} /> 
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }} />
    </>
  );
}

export default function RootLayout() {
  return (
    <TemaProvider>
      <Navegacion />
    </TemaProvider>
  );
}