import { loadEnvFile } from 'node:process';
import { createApp } from './app';

try {
  loadEnvFile();
} catch (error) {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  if (code !== 'ENOENT') {
    throw error;
  }
}

const { app, config } = createApp();

app.listen(config.port, () => {
  console.log(`Auth starter listening on port ${config.port}`);
});
