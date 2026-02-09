const fs = require('fs');
const path = require('path');

const logDir = path.join(__dirname, '..', 'logs');
const logFile = path.join(logDir, 'rate-limits.log');

function ensureDir(){
  if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });
}

function logRateLimit({ route='-', ip='-', username='-', message='rate-limit' } = {}){
  ensureDir();
  const line = `${new Date().toISOString()} [rate-limit] route=${route} ip=${ip} user=${username} msg=${message}\n`;
  fs.appendFile(logFile, line, err => { if (err) console.error('Failed write rate-limit log', err); });
  console.warn(line.trim());
}

module.exports = { logRateLimit };
