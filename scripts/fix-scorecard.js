import fs from 'fs';

const path = 'src/pages/public/MatchScorecard.tsx';
const content = fs.readFileSync(path, 'utf8');
const fixedContent = content
  .replace(/\r/g, '')
  .replace(/â€¢/g, '•')
  .replace(/Â·/g, '·');

fs.writeFileSync(path, fixedContent);
console.log('Fixed line endings and characters in MatchScorecard.tsx');
