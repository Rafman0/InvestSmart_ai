const { spawn } = require('child_process');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';

console.log('Starting InvestSmart AI backend server and frontend client...\n');

function runService(name, cwd, color) {
  const child = spawn(npmCmd, ['run', 'dev'], {
    cwd: path.join(rootDir, cwd),
    stdio: ['inherit', 'pipe', 'pipe'],
    shell: true,
    env: { ...process.env, FORCE_COLOR: '1' }
  });

  const prefix = `[${name}] `;

  child.stdout.on('data', (data) => {
    const lines = data.toString().split('\n');
    for (const line of lines) {
      if (line.trim()) {
        console.log(`${prefix}${line}`);
      }
    }
  });

  child.stderr.on('data', (data) => {
    const lines = data.toString().split('\n');
    for (const line of lines) {
      if (line.trim()) {
        console.error(`${prefix}${line}`);
      }
    }
  });

  child.on('close', (code) => {
    console.log(`${prefix}process exited with code ${code}`);
    cleanup();
    process.exit(code || 0);
  });

  return child;
}

const serverProcess = runService('server', 'server');
const clientProcess = runService('client', 'client');

function cleanup() {
  if (serverProcess && !serverProcess.killed) {
    if (isWindows) {
      spawn('taskkill', ['/pid', String(serverProcess.pid), '/f', '/t']);
    } else {
      serverProcess.kill('SIGTERM');
    }
  }
  if (clientProcess && !clientProcess.killed) {
    if (isWindows) {
      spawn('taskkill', ['/pid', String(clientProcess.pid), '/f', '/t']);
    } else {
      clientProcess.kill('SIGTERM');
    }
  }
}

process.on('SIGINT', () => {
  console.log('\nShutting down InvestSmart AI services...');
  cleanup();
  process.exit(0);
});

process.on('SIGTERM', () => {
  cleanup();
  process.exit(0);
});
