import { spawn } from 'child_process';
import { loadEnv } from './loadEnv.js';

loadEnv();

const args = process.argv.slice(2);

const viteArgs = [];
let wsPort = process.env.WS_PORT || '9999';
let wsFqdn = process.env.WS_FQDN || 'localhost';
let httpPort = process.env.HTTP_PORT || '8080';
let bindAddress = process.env.HTTP_BIND_ADDRESS || process.env.BIND_ADDRESS || '127.0.0.1';

let hasPortArg = false;
let hasHostArg = false;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '-p') {
    if (args[i + 1]) {
      httpPort = args[++i];
      hasPortArg = true;
    }
  } else if (args[i] === '-w') {
    if (args[i + 1]) {
      wsPort = args[++i];
    }
  } else if (args[i] === '--host' || args[i] === '-h') {
    hasHostArg = true;
    viteArgs.push(args[i]);
    if (args[i + 1] && !args[i + 1].startsWith('-')) {
      bindAddress = args[++i];
      viteArgs.push(bindAddress);
    }
  } else {
    viteArgs.push(args[i]);
  }
}

if (!hasPortArg) {
  viteArgs.push('--port', httpPort);
}

if (!hasHostArg) {
  viteArgs.push('--host', bindAddress);
}

process.env.VITE_WS_PORT = wsPort;
process.env.VITE_WS_FQDN = wsFqdn;
process.env.HTTP_BIND_ADDRESS = bindAddress;
process.env.HTTP_PORT = httpPort;

console.log(`Starting frontend on translated arguments: ${viteArgs.join(' ')}`);
console.log(`WebSocket FQDN set to: ${wsFqdn}`);
console.log(`WebSocket port set to: ${wsPort}`);

const child = spawn('npx', ['vite', ...viteArgs], {
  stdio: 'inherit',
  shell: true
});

child.on('exit', (code) => {
  process.exit(code || 0);
});
