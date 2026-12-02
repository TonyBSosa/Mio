const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { load, local, ports } = require('./config.cjs');
(async () => {
  const config = load();
  const access = JSON.parse(fs.readFileSync(path.join(local, 'mailbox-access.json'), 'utf8'));
  if (access.instanceId !== config.instanceId || !/^[a-f0-9]{64}$/.test(access.capability)) throw new Error();
  const base = `http://127.0.0.1:${ports.api}/__dev/mailbox`;
  const response = await fetch(base + '/messages', { headers: { Authorization: `Bearer ${access.capability}` }, signal: AbortSignal.timeout(2000) });
  if (!response.ok) throw new Error();
  const child = spawn('powershell.exe', ['-NoProfile', '-Command', 'Start-Process -FilePath $env:MIO_MAILBOX_URL -WindowStyle Hidden'], {
    windowsHide: true, stdio: 'ignore', env: { ...process.env, MIO_MAILBOX_URL: base + '#access=' + access.capability },
  });
  await new Promise((resolve, reject) => { child.once('error', reject); child.once('exit', code => code === 0 ? resolve() : reject(new Error())); });
  console.log('Bandeja DEV abierta; capacidad privada no impresa.');
})().catch(() => { console.error('Bandeja no disponible. Inicia el entorno DEV de este worktree y reintenta.'); process.exitCode = 1; });
