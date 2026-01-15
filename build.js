// Simple build script - copies files to public folder
import { copyFileSync, mkdirSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';

const srcDir = 'src';
const publicDir = 'public';

// Ensure public directories exist
['admin'].forEach(dir => {
  const path = join(publicDir, dir);
  if (!existsSync(path)) mkdirSync(path, { recursive: true });
});

// Copy admin files
const adminFiles = readdirSync(join(srcDir, 'admin'));
adminFiles.forEach(file => {
  copyFileSync(join(srcDir, 'admin', file), join(publicDir, 'admin', file));
});

// Copy widget to public root
copyFileSync(join(srcDir, 'widget', 'widget.js'), join(publicDir, 'widget.js'));
copyFileSync(join(srcDir, 'widget', 'widget.css'), join(publicDir, 'widget.css'));

console.log('Build complete!');
