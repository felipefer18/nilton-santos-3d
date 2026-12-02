// Gera um único HTML que abre com dois cliques, sem instalar nada nem servidor.
// Uso: npm run pacote  ->  entrega/NiltonSantos3D.html
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync } from 'node:fs'

await build({
  configFile: false,
  plugins: [react()],
  publicDir: false,
  logLevel: 'warn',
  build: {
    outDir: 'dist-pacote',
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 4000,
    rollupOptions: { input: 'index.html', output: { codeSplitting: false } },
  },
})

const files = readdirSync('dist-pacote/assets')
const js = files.filter((f) => f.endsWith('.js'))
if (js.length !== 1) throw new Error('esperado um único arquivo JS, vieram: ' + js.join(', '))
const code = readFileSync('dist-pacote/assets/' + js[0], 'utf8').replace(/<\/script/gi, '<\\/script')
const css = readFileSync('dist-pacote/assets/' + files.find((f) => f.endsWith('.css')), 'utf8')

const data = (file, mime) => `data:${mime};base64,${readFileSync('public/' + file).toString('base64')}`
const assets = {
  '/escudo.png': data('escudo.png', 'image/png'),
  '/models/estrutura.glb': data('models/estrutura.glb', 'model/gltf-binary'),
  '/models/sombra-degraus.png': data('models/sombra-degraus.png', 'image/png'),
  '/models/sombra-campo.png': data('models/sombra-campo.png', 'image/png'),
  '/draco/draco_wasm_wrapper.js': data('draco/draco_wasm_wrapper.js', 'text/javascript'),
  '/draco/draco_decoder.wasm': data('draco/draco_decoder.wasm', 'application/wasm'),
}

// aviso para navegador sem aceleração 3D ou arquivo aberto numa pré-visualização
const guard = `
<noscript><p style="color:#fff;padding:24px;font-family:sans-serif">Baixe o arquivo e abra no Google Chrome ou Microsoft Edge.</p></noscript>
<script>
if (!document.createElement('canvas').getContext('webgl2')) {
  document.body.innerHTML = '<p style="color:#fff;padding:32px;font:16px sans-serif">Este navegador não consegue exibir 3D. Abra o arquivo no Google Chrome ou Microsoft Edge atualizado, em um computador.</p>'
}
</script>`

let html = readFileSync('dist-pacote/index.html', 'utf8')
html = html
  .replace(/<script type="module"[^>]*src="[^"]*"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*href="\/assets\/[^"]*"[^>]*>/, '')
  .replace(/<link rel="icon"[^>]*>/, () => `<link rel="icon" href="${assets['/escudo.png']}" />`)
  .replace('</head>', () => `<style>${css}</style>\n</head>`)
  .replace('</body>', () => `${guard}\n<script>window.__ASSETS__=${JSON.stringify(assets)}</script>\n<script type="module">${code}</script>\n</body>`)

mkdirSync('entrega', { recursive: true })
writeFileSync('entrega/NiltonSantos3D.html', html)
writeFileSync('entrega/LEIA-ME.txt', `ESTÁDIO NILTON SANTOS 3D — demonstração

Como abrir
1. Baixe o arquivo "NiltonSantos3D.html" para o computador (não abra pela pré-visualização do e-mail ou do Drive).
2. Dê dois cliques nele. Se abrir em outro programa, clique com o botão direito > Abrir com > Google Chrome ou Microsoft Edge.
3. Aguarde alguns segundos enquanto o estádio é montado e clique em "Começar".

Não precisa instalar nada. Funciona melhor em computador. Sem internet, apenas as fontes de texto mudam.

Como usar
- Arraste para girar o estádio; role para aproximar.
- Clique num setor e depois numa cadeira verde para ver a vista.
- Arraste para olhar em volta; as setas do teclado trocam de cadeira; Esc volta.
- No topo: troca de jogo, dia/noite, painel do clube e carrinho.

Importante: é uma demonstração conceitual. Jogos, preços, ocupação e pagamento são fictícios,
e o estádio é uma aproximação feita a partir de fotos.
`)
rmSync('dist-pacote', { recursive: true, force: true })
console.log('OK entrega/NiltonSantos3D.html', (Buffer.byteLength(html) / 1048576).toFixed(1), 'MB')
