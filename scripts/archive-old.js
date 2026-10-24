import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

export function archiveOldBuilds() {
  const pkgPath = path.join(rootDir, 'package.json');
  if (!fs.existsSync(pkgPath)) return;

  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const targetDirs = [];

  if (pkg.build?.directories?.output) {
    targetDirs.push(path.resolve(rootDir, pkg.build.directories.output));
  }
  const localRelease = path.resolve(rootDir, 'release');
  if (!targetDirs.includes(localRelease) && fs.existsSync(localRelease)) {
    targetDirs.push(localRelease);
  }

  for (const outDir of targetDirs) {
    if (!fs.existsSync(outDir)) continue;

    const oldDir = path.join(outDir, 'old');
    if (!fs.existsSync(oldDir)) {
      fs.mkdirSync(oldDir, { recursive: true });
    }

    const items = fs.readdirSync(outDir);
    let count = 0;

    for (const item of items) {
      if (item === 'old' || item === 'win-unpacked' || item.endsWith('.tmp')) {
        continue;
      }

      const itemPath = path.join(outDir, item);
      const stat = fs.statSync(itemPath);

      // Only archive build artifacts (files, particularly .exe, .blockmap, .yml, .zip)
      if (stat.isFile()) {
        const isArtifact = /\.(exe|blockmap|yml|yaml|zip|tar\.gz)$/i.test(item);
        if (isArtifact) {
          const destPath = path.join(oldDir, item);
          try {
            if (fs.existsSync(destPath)) {
              fs.unlinkSync(destPath);
            }
            fs.renameSync(itemPath, destPath);
            console.log(`📁 Archived to old/: ${item}`);
            count++;
          } catch (err) {
            console.warn(`⚠️ Could not move ${item} to old/: ${err.message}`);
          }
        }
      }
    }

    if (count > 0) {
      console.log(`\x1b[36m✔ Moved ${count} older build file(s) into ${oldDir}\x1b[0m`);
    }
  }
}

// Allow standalone execution: node scripts/archive-old.js
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  archiveOldBuilds();
}
