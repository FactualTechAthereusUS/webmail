const chokidar = require('chokidar');

console.log('🧪 Testing FIXED pattern...');

const watcher = chokidar.watch('/var/mail/vhosts/aurafarming.co/*/new/*', {
    persistent: true,
    ignoreInitial: false
});

watcher
    .on('add', path => console.log(`✅ File found: ${path}`))
    .on('error', error => console.log(`❌ Error: ${error}`))
    .on('ready', () => console.log('👀 Ready'));

setTimeout(() => process.exit(0), 5000);
