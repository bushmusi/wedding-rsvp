// Make web-sized copies of the couple's original photos.
//   Originals:  photos-original/   (any .jpg/.jpeg/.png/.webp/.heic; not published)
//   Output:     public/assets/photos/couple/<name>.jpg  (max 2000px, ~300-600 KB, metadata stripped)
// Usage: npm run photos
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const SRC = path.resolve('photos-original')
const OUT = path.resolve('public/assets/photos/couple')
const MAX = 2000

fs.mkdirSync(OUT, { recursive: true })
const files = fs.existsSync(SRC) ? fs.readdirSync(SRC).filter((f) => /\.(jpe?g|png|webp|heic|heif|tiff?)$/i.test(f)) : []
if (!files.length) {
  console.log(`No photos found in ${SRC}`)
  process.exit(0)
}

let before = 0
let after = 0
for (const f of files.sort()) {
  const src = path.join(SRC, f)
  const dest = path.join(OUT, `${path.parse(f).name.toLowerCase()}.jpg`)
  // .rotate() applies the camera's orientation; metadata (incl. GPS) is dropped by default
  const info = await sharp(src).rotate().resize(MAX, MAX, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80, mozjpeg: true }).toFile(dest)
  const size = fs.statSync(src).size
  before += size
  after += info.size
  console.log(`${f.padEnd(18)} ${(size / 1048576).toFixed(1).padStart(5)} MB → ${(info.size / 1024).toFixed(0).padStart(4)} KB  ${info.width}x${info.height}  ${path.relative('.', dest)}`)
}
console.log(`\nTotal ${(before / 1048576).toFixed(1)} MB → ${(after / 1048576).toFixed(1)} MB`)
