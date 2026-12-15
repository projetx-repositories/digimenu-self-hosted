
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    port: 8080,
    host: true, // Permet l'accès depuis le réseau local (mobile)
    hmr: {
      overlay: true
    }
  },
  plugins: [
    react(),
  ],
  resolve: {
    // Keep React's hook dispatcher shared across the renderer and every lazy route.
    dedupe: ['react', 'react-dom'],
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    // Optimisations pour la production et mobile
    minify: 'terser',
    sourcemap: false,
    target: 'es2020', // MapLibre utilise BigInt pour le rendu vectoriel de la carte admin
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          ui: ['@radix-ui/react-dialog', '@radix-ui/react-toast', '@radix-ui/react-tabs'],
          router: ['react-router-dom'],
          query: ['@tanstack/react-query'],
          supabase: ['@supabase/supabase-js'],
        },
        chunkFileNames: 'assets/[name].[hash].js',
        entryFileNames: 'assets/[name].[hash].js',
        assetFileNames: 'assets/[name].[hash].[ext]',
      },
      onwarn(warning, warn) {
        // Ignorer certains warnings qui peuvent causer des problèmes
        if (warning.code === 'MODULE_LEVEL_DIRECTIVE') return;
        if (warning.code === 'SOURCEMAP_ERROR') return;
        warn(warning);
      }
    },
    chunkSizeWarningLimit: 1000,
    cssCodeSplit: true,
    // Éviter les erreurs de dépendances circulaires
    commonjsOptions: {
      include: [/node_modules/],
      transformMixedEsModules: true
    },
    // Optimisations supplémentaires pour mobile
    terserOptions: {
      compress: {
        drop_console: mode === 'production', // Retirer les console.log en prod
        drop_debugger: true,
        pure_funcs: mode === 'production' ? ['console.log', 'console.info'] : []
      }
    }
  },
  // Optimisations pour le dev
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      '@tanstack/react-query',
    ],
  },
}));
