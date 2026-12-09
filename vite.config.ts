import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

export default defineConfig({
  // GitHub Pages ではリポジトリ名のサブパスに置かれるので、相対パスで出力する
  base: './',
  plugins: [svelte()],
})
