#!/usr/bin/env node

// Fix script to add mailbox creation to existing backend
// This creates mailboxes for new users and patches the registration

const fs = require('fs');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

console.log('🔧 Fixing new user mailbox creation...');

// Function to create mailbox for a specific user
async function createMailboxForUser(username) {
    try {
        console.log(`📁 Creating mailbox for ${username}...`);
        
        const maildirPath = `/var/mail/vhosts/aurafarming.co/${username}`;
        
        // Create maildir structure
        await execPromise(`mkdir -p ${maildirPath}/{new,cur,tmp}`);
        await execPromise(`chown -R vmail:vmail ${maildirPath}`);
        await execPromise(`chmod -R 750 ${maildirPath}`);
        
        console.log(`✅ Created mailbox: ${maildirPath}`);
        return true;
    } catch (error) {
        console.error(`❌ Failed to create mailbox for ${username}:`, error);
        return false;
    }
}

async function main() {
    // Fix cursor user specifically
    const success = await createMailboxForUser('cursor');
    
    if (success) {
        console.log('✅ cursor@aurafarming.co mailbox created!');
        console.log('✅ Multi-user sync should now work for cursor user');
        
        // Restart global email processor to pick up new user
        try {
            await execPromise('pm2 restart global-email-processor');
            console.log('✅ Global email processor restarted');
        } catch (error) {
            console.log('⚠️ Could not restart global processor:', error.message);
        }
    } else {
        console.log('❌ Failed to create cursor mailbox');
    }
}

main().catch(console.error);