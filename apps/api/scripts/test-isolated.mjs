import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const developmentUrl = process.env.DATABASE_URL;
const testUrl = process.env.TEST_DATABASE_URL;

if (!developmentUrl || !testUrl) {
  console.error('Set both DATABASE_URL and TEST_DATABASE_URL before running API tests.');
  process.exit(1);
}

let developmentDatabase;
let testDatabase;
try {
  developmentDatabase = new URL(developmentUrl);
  testDatabase = new URL(testUrl);
} catch {
  console.error('DATABASE_URL and TEST_DATABASE_URL must be valid PostgreSQL URLs.');
  process.exit(1);
}

const testDatabaseName = decodeURIComponent(testDatabase.pathname.slice(1));
if (!/^postgres(?:ql)?:$/.test(testDatabase.protocol) || !testDatabaseName.endsWith('_test')) {
  console.error('TEST_DATABASE_URL must target a PostgreSQL database whose name ends in "_test".');
  process.exit(1);
}

if (
  developmentDatabase.hostname === testDatabase.hostname &&
  developmentDatabase.port === testDatabase.port &&
  developmentDatabase.pathname === testDatabase.pathname
) {
  console.error('Refusing to run tests against the development database.');
  process.exit(1);
}

const env = { ...process.env, DATABASE_URL: testUrl, NODE_ENV: 'test' };
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const workingDirectory = fileURLToPath(new URL('..', import.meta.url));

function runNpm(args) {
  const result = spawnSync(npmCommand, args, {
    cwd: workingDirectory,
    env,
    shell: process.platform === 'win32',
    stdio: 'inherit',
  });
  if (result.error) {
    console.error(`Could not run ${npmCommand}: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

console.info(`Applying pending migrations to isolated test database "${testDatabaseName}".`);
runNpm(['run', 'db:deploy']);
runNpm(['run', 'test:vitest', '--', '--no-file-parallelism', ...process.argv.slice(2)]);
