// Auto-fix script for cursor mailbox
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

async function fixCursorMailbox() {
    try {
        console.log('🔧 Creating mailbox for cursor@aurafarming.co...');
        
        const username = 'cursor';
        const maildirPath = `/var/mail/vhosts/aurafarming.co/${username}`;
        
        // Create maildir structure
        await execAsync(`mkdir -p ${maildirPath}/{new,cur,tmp}`);
        await execAsync(`chown -R vmail:vmail ${maildirPath}`);
        await execAsync(`chmod -R 750 ${maildirPath}`);
        
        console.log('✅ Cursor mailbox created successfully!');
        console.log('✅ cursor@aurafarming.co can now receive emails');
        
        // Try to restart services
        try {
            await execAsync('pm2 restart all');
            console.log('✅ Services restarted');
        } catch (e) {
            console.log('⚠️ Could not restart PM2, but mailbox is created');
        }
        
        return true;
    } catch (error) {
        console.error('❌ Failed to create mailbox:', error.message);
        return false;
    }
}

// Run the fix
fixCursorMailbox().then(success => {
    if (success) {
        console.log('\n🎉 CURSOR MAILBOX FIX COMPLETE!');
        console.log('Send test email to cursor@aurafarming.co');
    } else {
        console.log('\n❌ Fix failed - manual intervention needed');
    }
    process.exit(success ? 0 : 1);
}).catch(console.error);