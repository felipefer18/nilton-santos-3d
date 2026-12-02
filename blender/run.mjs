// Recria o modelo e as sombras. Use a variável BLENDER para apontar para outro executável.
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
const blender = process.env.BLENDER ?? join(process.env.LOCALAPPDATA ?? '', 'Programs/Blender-portatil/blender-5.3.0-windows-x64/blender.exe')
execFileSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', 'blender/build.py'], { stdio: 'inherit' })
