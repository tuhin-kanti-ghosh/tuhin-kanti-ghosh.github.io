import { createStaticServer } from './lib/serve.mjs';
const port = Number(process.env.PORT || 4174);
const server = createStaticServer({ log: false }).listen(port, '127.0.0.1', () => {
  console.log(`Portfolio preview (public files only): http://127.0.0.1:${port}/`);
});
server.on('error', (e) => { console.error(e.message); process.exitCode = 1; });
