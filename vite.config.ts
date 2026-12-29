import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { publishedPost } from './src/lib/posts';
import { defineConfig, loadEnv, normalizePath, type Plugin } from 'vite';

function blogPosts(): Plugin {
  const root = normalizePath(path.resolve(__dirname, 'post')) + '/';
  return {
    name: 'blog-posts',
    async load(id) {
      if (!id.startsWith(root) || !id.endsWith('.md?blog-post')) return;
      const filename = id.slice(0, -'?blog-post'.length);
      const relativePath = filename.slice(root.length);
      const source = await readFile(filename, 'utf8');
      try {
        const post = publishedPost(relativePath, source);
        return 'export default ' + JSON.stringify(post);
      } catch (error) {
        this.error('post/' + relativePath + ': ' + String(error));
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [blogPosts(), react(), tailwindcss()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
