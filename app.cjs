// The hosting starts apps with require(), which cannot load server.js directly.
process.chdir(__dirname)
import('./server.js').catch((e) => {
  console.error(e)
  process.exit(1)
})
