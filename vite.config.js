import { defineConfig, loadEnv as viteLoadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from './loadEnv.js'

loadEnv();

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = viteLoadEnv(mode, process.cwd(), '');

  const bindAddress = process.env.HTTP_BIND_ADDRESS || process.env.BIND_ADDRESS || env.HTTP_BIND_ADDRESS || env.BIND_ADDRESS || '127.0.0.1';
  const httpPort = parseInt(process.env.HTTP_PORT || env.HTTP_PORT || '8080', 10);
  const wsFqdn = process.env.VITE_WS_FQDN || process.env.WS_FQDN || env.WS_FQDN || 'localhost';
  const wsPort = process.env.VITE_WS_PORT || process.env.WS_PORT || env.WS_PORT || '9999';

  return {
    plugins: [react()],
    server: {
      host: bindAddress,
      port: httpPort,
    },
    define: {
      __WS_FQDN__: JSON.stringify(wsFqdn),
      __WS_PORT__: JSON.stringify(wsPort),
    },
  };
});
