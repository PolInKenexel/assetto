# Bienvenido al repositorio oficial de la App de Assetto 👋

Este es un proyecto escolar creado con la plantilla proporcionada por el Framework de trabajo de Expo React Native, usando el comando: [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Para iniciar:

1. Instala las dependencias del proyecto:

   ```bash
   npm install
   ```

   o de manera alternativa, si tienen Yarn:

   ```bash
   yarn install
   ```

2. Para probar Assetto:

   ```bash
   npx expo start
   ```
   
## ¿Qué es Assetto?

Assetto es una App para la creación de Setlists, listas de canciones para interpretar en programas musicales, presentaciones, conciertos, o cualquier otro tipo de espectáculo que requiera tocar en vivo, especialmente enfocado para músicos que trabajan de manera independiente, con recursos limitados o con muy mínimo apoyo. 
El atractivo principal de nuestra aplicación es almacenar tu repertorio personal de canciones que conoces como interpretar, y dejar que la aplicación, usando los datos de estas canciones, te ayude a crear tus listas de canciones por medio de recomendaciones que facilitan la selección de obras a interpretar. Especialmente útil si tienes tiempo limitado para poder estructurar nuevas listas que mantengan la coherencia temática y/o armónica durante toda la presentación.

## Estructura del proyecto:

Ya pueden ignorar esta parte, solo la necesitamos para visualizar algunas cosas, es todo:

🏠assetto<br>
│<br>
├─ 📁.expo [Ignorado]<br>
├─ 📁.vscode<br>
├─ 📁assets<br>
│	│<br>
│	├─ 📁backgrounds<br>
│	└─ logo.png<br>
├─ 📁node_modules [Ignorado]<br>
├─ 📁server<br>
│	│<br>
│	├─ 📁.expo [Ignorado]<br>
│	├─ 📁node_modules [Ignorado]<br>
│	├─ 📁services<br>
│	│	│<br>
│	│	└─ recomendadorListas.js<br>
│	├─ .env [Ignorado]<br>
│	├─ app.js<br>
│	├─ database.js<br>
│	├─ package-lock.json<br>
│	├─ package.json<br>
│	└─ schema.sql<br>
├─ 📁src<br>
│	│<br>
│	├─ 📁app<br>
│	│	│<br>
│	│	├─ _layout.tsx<br>
│	│	├─ agregar-cancion.tsx<br>
│	│	├─ crear-lista.tsx<br>
│	│	├─ detalleLista.tsx<br>
│	│	├─ editar-cancion.tsx<br>
│	│	├─ index.tsx<br>
│	│	├─ inicio.tsx<br>
│	│	├─ instrumentos.tsx<br>
│	│	├─ mis-canciones.tsx<br>
│	│	├─ mis-listas.tsx<br>
│	│	├─ papelera.tsx<br>
│	│	├─ perfil.tsx<br>
│	│	└─ registro.tsx<br>
│	├─ 📁components<br>
│	│	│<br>
│	│	├─ AuthInput.tsx<br>
│	│	├─ Badge.tsx<br>
│	│	├─ BottomNav.tsx<br>
│	│	├─ FilaItem.tsx<br>
│	│	├─ Fondo.tsx<br>
│	│	├─ form.tsx<br>
│	│	├─ GradientBox.tsx<br>
│	│	├─ GradientButton.tsx<br>
│	│	├─ Header.tsx<br>
│	│	├─ MenuAgregar.tsx<br>
│	│	├─ ModalResumen.tsx<br>
│	│	├─ Pantalla.tsx<br>
│	│	└─ PerfilButton.tsx<br>
│	├─ 📁constants<br>
│	│	│<br>
│	│	├─ cancionesDemo.ts<br>
│	│	└─ theme.ts<br>
│	├─ 📁context<br>
│	│	│<br>
│	│	└─ TemaContext.tsx<br>
│	├─ 📁database [SQLite]<br>
│	│	│<br>
│	│	├─ database.js<br>
│	│	├─ queries.js<br>
│	│	├─ schema.js<br>
│	│	└─ sync.js<br>
│	├─ 📁hooks<br>
│	│	│<br>
│	│	└─ useSeleccion.ts<br>
│	└─ global.css<br>
├─ .env [Ignorado]<br>
├─ .gitignore<br>
├─ app.json<br>
├─ expo-env.d.ts [Ignorado]<br>
├─ LICENSE<br>
├─ metro.config.js<br>
├─ package-lock.json<br>
├─ package.json<br>
├─ README.md<br>
├─ svg.d.ts<br>
└─ tsconfig.json