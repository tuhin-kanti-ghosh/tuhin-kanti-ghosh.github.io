import { publish } from './lib/publish.mjs';

const message = process.argv.slice(2).join(' ');
try {
  const r = publish({ message, push: true });
  if (!r.ok) throw new Error(r.error);
  console.log(`Published ${r.hash} to ${r.branch} (${r.files.length} files)`);
} catch (err) {
  console.error(`Publish failed: ${err.message}`);
  process.exitCode = 1;
}
