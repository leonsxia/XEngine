// vite.config.js
import { defineConfig, normalizePath } from 'vite';
import wasm from 'vite-plugin-wasm';
import glsl from 'vite-plugin-glsl';

export default defineConfig({
    server:
    {
        open: true,
        host: true // Open to local network and display URL
    },
    plugins: [
        wasm(),
        glsl(),

        // Minimalist plugin to reload the page on file change in ./static/
        {
            name: 'reload-on-static-change',
            configureServer(server)
            {
                server.watcher.on('all', (event, file) =>
                {
                    if(normalizePath(file).startsWith(server.config.publicDir))
                        server.ws.send({ type: 'full-reload' })
                })
            }
        }
    ],
    // config options
    base: '/XEngine/'
});