const fs = require('fs');
const path = require('path');

const apiKey = process.env.GOOGLE_MAPS_API_KEY;
if (!apiKey) {
  console.log('GOOGLE_MAPS_API_KEY no definida; se mantiene environment.ts sin cambios.');
  process.exit(0);
}

const envPath = path.join(__dirname, 'src', 'environments', 'environment.ts');
const content = fs.readFileSync(envPath, 'utf8');
fs.writeFileSync(
  envPath,
  content.replace('__GOOGLE_MAPS_API_KEY__', apiKey),
  'utf8'
);
console.log('GOOGLE_MAPS_API_KEY inyectada correctamente en environment.ts');