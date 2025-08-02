const chokidar = require('chokidar');

console.log('🧪 Testing chokidar monitoring...');

const watcher = chokidar.watch('/var/mail/vhosts/aurafarming.co/*/new/', {
    ignored: /(^|[\/\\])\../, 
    persistent: true,
    ignoreInitial: false,
    depth: 3
});

watcher
    .on('add', path => console.log(`✅ File added: ${path}`))
    .on('error', error => console.log(`❌ Error: ${error}`))
    .on('ready', () => console.log('👀 Initial scan complete, watching for changes...'));

setTimeout(() => {
    console.log('⏰ Test complete');
    process.exit(0);
}, 5000);
