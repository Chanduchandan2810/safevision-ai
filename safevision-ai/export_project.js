const fs = require('fs');
const path = require('path');

const rootDir = process.cwd();
const outputFile = path.join(rootDir, 'SafeVision_AI_Complete_Source.txt');

const ignoredDirs = ['node_modules', '.git', '.next', 'public'];
const allowedExts = ['.ts', '.tsx', '.json', '.sql', '.css', '.md', '.bat', '.mjs'];

let treeOutput = "=========================================================\n";
treeOutput += "SAFEVISION AI - PROJECT FILE STRUCTURE\n";
treeOutput += "=========================================================\n\n";

let contentOutput = "\n\n=========================================================\n";
contentOutput += "SAFEVISION AI - COMPLETE SOURCE CODE\n";
contentOutput += "=========================================================\n\n";

function buildTreeAndContent(dir, prefix = "") {
  const files = fs.readdirSync(dir);
  
  files.forEach((file, index) => {
    const fullPath = path.join(dir, file);
    const isLast = index === files.length - 1;
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      if (!ignoredDirs.includes(file)) {
        treeOutput += `${prefix}${isLast ? '└── ' : '├── '}${file}/\n`;
        buildTreeAndContent(fullPath, prefix + (isLast ? '    ' : '│   '));
      }
    } else {
      const ext = path.extname(file);
      if (allowedExts.includes(ext) || file === '.env.example') {
        treeOutput += `${prefix}${isLast ? '└── ' : '├── '}${file}\n`;
        
        // Append content
        contentOutput += `\n\n---------------------------------------------------------\n`;
        contentOutput += `FILE: ${fullPath.replace(rootDir + '\\', '')}\n`;
        contentOutput += `---------------------------------------------------------\n\n`;
        try {
          contentOutput += fs.readFileSync(fullPath, 'utf8');
        } catch(e) {
          contentOutput += "// Could not read file\n";
        }
      }
    }
  });
}

console.log("Generating export file...");
buildTreeAndContent(rootDir);
fs.writeFileSync(outputFile, treeOutput + contentOutput);
console.log(`Successfully generated export at: ${outputFile}`);
