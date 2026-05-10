const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

function generateIcon(size, filename) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#0a1628';
  ctx.fillRect(0, 0, size, size);

  // Green circle
  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.4, 0, Math.PI * 2);
  ctx.fill();

  // White cricket bat silhouette
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-Math.PI / 4); // Rotate bat

  // Draw bat handle
  ctx.fillRect(-size * 0.02, -size * 0.3, size * 0.04, size * 0.2);
  
  // Draw bat blade
  ctx.fillRect(-size * 0.06, -size * 0.1, size * 0.12, size * 0.3);
  
  // Draw bat blade bottom curve
  ctx.beginPath();
  ctx.arc(0, size * 0.2, size * 0.06, 0, Math.PI);
  ctx.fill();

  ctx.restore();

  const buffer = canvas.toBuffer('image/png');
  fs.writeFileSync(path.join(__dirname, '..', 'public', filename), buffer);
  console.log(`Generated ${filename}`);
}

generateIcon(192, 'icon-192.png');
generateIcon(512, 'icon-512.png');
