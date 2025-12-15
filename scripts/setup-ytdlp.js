const fs = require('fs');
const path = require('path');
const https = require('https');

const PLATFORM = process.platform;
const BIN_NAME = PLATFORM === 'win32' ? 'yt-dlp.exe' : 'yt-dlp';
const DOWNLOAD_URL = PLATFORM === 'win32' 
  ? 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe'
  : PLATFORM === 'darwin'
  ? 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos'
  : 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux';

const TARGET_PATHS = [
  path.join(__dirname, '..', 'node_modules', '.bin', BIN_NAME),
  path.join(__dirname, '..', '.next', 'server', 'bin', BIN_NAME),
];

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    
    https.get(url, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        return downloadFile(response.headers.location, dest).then(resolve).catch(reject);
      }
      
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download: ${response.statusCode}`));
        return;
      }
      
      response.pipe(file);
      file.on('finish', () => file.close(resolve));
    }).on('error', (err) => {
      fs.unlink(dest, () => {});
      reject(err);
    });
  });
}

async function setup() {
  console.log('Setting up yt-dlp...');
  
  // Download to node_modules/.bin first
  const sourcePath = TARGET_PATHS[0];
  const sourceDir = path.dirname(sourcePath);
  
  if (!fs.existsSync(sourceDir)) {
    fs.mkdirSync(sourceDir, { recursive: true });
  }
  
  if (!fs.existsSync(sourcePath)) {
    console.log(`Downloading yt-dlp from ${DOWNLOAD_URL}...`);
    await downloadFile(DOWNLOAD_URL, sourcePath);
    
    if (PLATFORM !== 'win32') {
      fs.chmodSync(sourcePath, '755');
    }
    console.log('Download complete.');
  } else {
    console.log('yt-dlp already exists.');
  }
  
  // Copy to .next/server/bin if that directory exists
  for (const targetPath of TARGET_PATHS.slice(1)) {
    const targetDir = path.dirname(targetPath);
    
    if (fs.existsSync(targetDir)) {
      console.log(`Copying to ${targetPath}...`);
      fs.copyFileSync(sourcePath, targetPath);
      
      if (PLATFORM !== 'win32') {
        fs.chmodSync(targetPath, '755');
      }
    }
  }
  
  console.log('yt-dlp setup complete.');
}

setup().catch(console.error);
