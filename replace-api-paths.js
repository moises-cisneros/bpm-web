const fs = require('fs');
const path = require('path');

function replaceInDir(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      replaceInDir(fullPath);
    } else if (fullPath.endsWith('.ts')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      if (content.includes('/api/v1')) {
        content = content.replace(/\/api\/v1\//g, '/');
        content = content.replace(/\/api\/v1'/g, "/'");
        content = content.replace(/\/api\/v1`/g, "/`");
        content = content.replace(/\/api\/v1"/g, '/"');
        fs.writeFileSync(fullPath, content);
        console.log('Updated', fullPath);
      }
    }
  }
}

replaceInDir('d:/Proyectos/Proyectos-Moises/Parcial1-SW1-2026/bpm-web/src/app');
