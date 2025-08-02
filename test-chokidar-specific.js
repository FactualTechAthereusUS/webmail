const chokidar = require('chokidar');

console.log('�� Testing specific alladin directory...');

const watcher = chokidar.watch('/var/mail/vhosts/aurafarming.co/alladin/new/*', {
    persistent: true,
    ignoreInitial: false
});

watcher
    .on('add', path => console.log(`✅ File found: ${path}`))
    .on('error', error => console.log(`❌ Error: ${error}`))
    .on('ready', () => console.log('👀 Ready, found all existing files'));

setTimeout(() => process.exit(0), 3000);
