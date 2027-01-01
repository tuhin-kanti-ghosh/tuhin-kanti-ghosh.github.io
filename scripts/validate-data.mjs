import { validateAll } from './lib/validate.mjs';

export function runValidation() {
  const result = validateAll();
  if (result.errors.length) {
    console.error(`Validation failed: ${result.errors.length} error(s)`);
    for (const e of result.errors.slice(0, 60)) console.error(`  ${e.file}${e.path ? ':' + e.path : ''} — ${e.message}`);
    if (result.errors.length > 60) console.error(`  ... ${result.errors.length - 60} more`);
  } else {
    console.log(`Validation passed (${JSON.stringify(result.counts)})`);
  }
  if (result.warnings.length) console.log(`Warnings: ${result.warnings.length}`);
  return result;
}

if (process.argv[1]?.endsWith('validate-data.mjs')) {
  process.exitCode = runValidation().ok ? 0 : 1;
}
