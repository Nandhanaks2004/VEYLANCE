import { spawn, execSync } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure we don't leave orphaned processes on Windows
function killProcess(pid) {
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /pid ${pid} /T /F`, { stdio: 'ignore' });
    } else {
      process.kill(-pid, 'SIGKILL');
    }
  } catch (e) {
    // Ignore errors if process is already dead
  }
}

const state = {
  backend: {
    status: 'STARTING',
    pid: null,
    port: 8002,
    url: 'http://localhost:8002',
    health: 'CHECKING',
    process: null,
    db: 'CHECKING'
  },
  frontend: {
    status: 'STARTING',
    pid: null,
    port: 5173,
    url: 'http://localhost:5173',
    process: null
  },
  websocket: {
    status: 'CHECKING'
  },
  ready: false
};

console.log('==================================================');
console.log('              SOC PLATFORM');
console.log('            DEVELOPMENT MODE');
console.log('==================================================\n');
console.log('[BACKEND]  STARTING...');
console.log('[FRONTEND] STARTING...\n');
console.log('--------------------------------------------------');
console.log('BACKEND');
console.log('--------------------------------------------------');
console.log('Status : STARTING');
console.log(`URL    : ${state.backend.url}`);
console.log('Health : CHECKING\n');
console.log('FRONTEND');
console.log('--------------------------------------------------');
console.log('Status : STARTING');
console.log(`URL    : ${state.frontend.url}\n`);
console.log('==================================================\n');

// 1. Spawn Backend
const pythonExecutable = path.join(__dirname, '..', 'backend', 'venv', 'Scripts', 'python.exe');
console.log(`[BACKEND] Starting FastAPI...`);
console.log(`[BACKEND] Python: ${pythonExecutable}`);

const runAsAdmin = process.argv.includes('--admin');
if (runAsAdmin) {
  console.log(`[BACKEND] Requesting Administrator privileges via UAC...`);
}

if (!fs.existsSync(pythonExecutable)) {
  console.log(`[BACKEND ERROR] Python executable not found at ${pythonExecutable}`);
  state.backend.status = 'FAILED';
} else {
  let backendProc;
  
  if (runAsAdmin && process.platform === 'win32') {
    // Launch elevated via PowerShell
    const psCommand = `Start-Process -FilePath "${pythonExecutable}" -ArgumentList "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8002", "--reload" -WorkingDirectory "${path.join(__dirname, '..')}" -Verb RunAs`;
    backendProc = spawn('powershell.exe', ['-Command', psCommand], {
      cwd: path.join(__dirname, '..'),
      shell: false,
      detached: true
    });
    
    console.log(`[BACKEND] Elevated backend launched in a new window.`);
  } else {
    backendProc = spawn(pythonExecutable, ['-m', 'uvicorn', 'backend.main:app', '--host', '0.0.0.0', '--port', '8002', '--reload'], {
      cwd: path.join(__dirname, '..'),
      shell: false,
      detached: process.platform !== 'win32'
    });
  }
  
  state.backend.pid = backendProc.pid;
  state.backend.process = backendProc;
  
  backendProc.stdout.on('data', (data) => {
    process.stdout.write(`[BACKEND] ${data}`);
  });
  
  backendProc.stderr.on('data', (data) => {
    const text = data.toString();
    process.stdout.write(`[BACKEND] ${text}`);
    if (text.includes('error while attempting to bind on address') || text.includes('address already in use')) {
      state.backend.status = 'FAILED';
    }
  });

  backendProc.on('close', (code) => {
    state.backend.status = 'STOPPED';
  });
}

// 2. Spawn Frontend
console.log(`[FRONTEND] Starting Vite...`);
const vitePath = path.join(__dirname, 'node_modules', 'vite', 'bin', 'vite.js');
const frontendProc = spawn(process.execPath, [vitePath], {
  cwd: __dirname,
  shell: false,
  detached: process.platform !== 'win32'
});

state.frontend.pid = frontendProc.pid;
state.frontend.process = frontendProc;

frontendProc.stdout.on('data', (data) => {
  const text = data.toString();
  process.stdout.write(`[FRONTEND] ${text}`);
  
  // Extract actual Vite URL if it changes port
  const match = text.match(/Local:\s+(http:\/\/localhost:\d+)/);
  if (match && match[1]) {
    state.frontend.url = match[1];
  }
});

frontendProc.stderr.on('data', (data) => {
  process.stdout.write(`[FRONTEND ERROR] ${data}`);
});

frontendProc.on('close', (code) => {
  state.frontend.status = 'STOPPED';
});

// 3. Health Checks
const checkInterval = setInterval(() => {
  if (state.ready) return;
  
  let backendOk = false;
  let frontendOk = false;
  
  if (state.backend.status === 'FAILED' || state.frontend.status === 'FAILED') {
    clearInterval(checkInterval);
    printFailureBanner();
    return;
  }
  
  // Check backend health
  http.get(`${state.backend.url}/api/health`, (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
      try {
        const json = JSON.parse(data);
        if (json.status === 'operational') {
          state.backend.health = '✓ OK';
          state.backend.status = 'RUNNING';
          backendOk = true;
          
          if (json.components && json.components.database && json.components.database.status === 'operational') {
            state.backend.db = '✓ CONNECTED';
          } else {
            state.backend.db = '✗ DISCONNECTED';
          }
        }
      } catch(e) {
        // Not healthy yet
      }
      checkCompletion();
    });
  }).on('error', (err) => {
    // Backend not reachable yet
  });

  // Check frontend health
  http.get(state.frontend.url, (res) => {
    if (res.statusCode === 200) {
      state.frontend.status = 'RUNNING';
      frontendOk = true;
      checkCompletion();
    }
  }).on('error', (err) => {
    // Frontend not reachable yet
  });
  
  // Check Websocket (FastAPI responds with 403 for missing WS headers on WS endpoints)
  http.get(`${state.backend.url}/ws`, (res) => {
    if (res.statusCode === 403 || res.statusCode === 426) {
      state.websocket.status = '✓ AVAILABLE';
    }
  }).on('error', (err) => {});
  
  function checkCompletion() {
    if (backendOk && frontendOk && !state.ready) {
      state.ready = true;
      clearInterval(checkInterval);
      printReadyBanner();
    }
  }

}, 2000);

function printReadyBanner() {
  console.log('\n==================================================');
  console.log('              SOC PLATFORM');
  console.log('               RUNNING');
  console.log('==================================================\n');
  console.log(`[BACKEND]  ✓ RUNNING`);
  console.log(`URL       : ${state.backend.url}`);
  console.log(`Health    : ${state.backend.health}\n`);
  console.log(`[FRONTEND] ✓ RUNNING`);
  console.log(`URL       : ${state.frontend.url}\n`);
  console.log(`WEBSOCKET`);
  console.log(`Status    : ${state.websocket.status}`);
  console.log(`URL       : ws://localhost:8002/ws\n`);
  console.log(`DATABASE`);
  console.log(`Status    : ${state.backend.db}\n`);
  console.log('==================================================');
  console.log('SOC PLATFORM READY');
  console.log('==================================================\n');
}

function printFailureBanner() {
  console.log('\n==================================================');
  console.log('SOC PLATFORM STARTUP FAILED');
  console.log('==================================================\n');
  console.log(`[BACKEND] ${state.backend.status === 'FAILED' ? '✗ FAILED' : '✓ RUNNING'}`);
  console.log(`[FRONTEND] ${state.frontend.status === 'FAILED' ? '✗ FAILED' : '✓ RUNNING'}\n`);
  console.log('OVERALL STATUS: PARTIAL FAILURE');
  console.log('The SOC Platform is NOT fully ready.');
  console.log('==================================================\n');
}

// 4. Shutdown handling
let shuttingDown = false;
process.on('SIGINT', () => {
  if (shuttingDown) return;
  shuttingDown = true;
  clearInterval(checkInterval);
  
  console.log('\n==================================================');
  console.log('SHUTTING DOWN SOC PLATFORM');
  console.log('==================================================\n');
  console.log('[BACKEND]  STOPPING...');
  console.log('[FRONTEND] STOPPING...\n');
  
  if (state.backend.pid) killProcess(state.backend.pid);
  if (state.frontend.pid) killProcess(state.frontend.pid);
  
  setTimeout(() => {
    console.log('[BACKEND]  ✓ STOPPED');
    console.log('[FRONTEND] ✓ STOPPED\n');
    console.log('SOC PLATFORM SHUTDOWN COMPLETE');
    console.log('==================================================');
    process.exit(0);
  }, 1000);
});
