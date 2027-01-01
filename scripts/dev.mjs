import { createStaticServer } from './lib/serve.mjs';
const port = Number(process.env.PORT || 4173);
const server = createStaticServer({ log: true }).listen(port, '127.0.0.1', () => {
  console.log(`Portfolio dev server: http://127.0.0.1:${port}/ (localhost only)`);
});
server.on('error', (e) => { console.error(e.message); process.exitCode = 1; });
