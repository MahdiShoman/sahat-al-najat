const fs = require('node:fs');

const agent = process.env.npm_config_user_agent || '';
if (!agent.startsWith('pnpm/')) {
  console.error('Use pnpm instead');
  process.exit(1);
}

for (const file of ['package-lock.json', 'yarn.lock']) {
  if (fs.existsSync(file)) fs.rmSync(file);
}
