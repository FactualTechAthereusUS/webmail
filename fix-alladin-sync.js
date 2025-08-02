const mysql = require('mysql2/promise');
const fs = require('fs');

const pool = mysql.createPool({
    host: 'localhost',
    user: 'auramail', 
    password: 'AuraMail2024_DB_Pass',
    database: 'mailserver'
});

async function syncEmail() {
    try {
        const maildir = '/var/mail/vhosts/aurafarming.co/alladin/new/';
        const files = fs.readdirSync(maildir);
        
        for (const file of files) {
            const content = fs.readFileSync(maildir + file, 'utf8');
            const lines = content.split('\n');
            
            let from = '', subject = '', body = '';
            let inBody = false;
            
            for (const line of lines) {
                if (line.startsWith('From: ')) from = line.substring(6).trim();
                if (line.startsWith('Subject: ')) subject = line.substring(9).trim();
                if (line.trim() === '' && !inBody) inBody = true;
                if (inBody) body += line + '\n';
            }
            
            if (from && subject) {
                await pool.execute(
                    'INSERT IGNORE INTO emails (to_user_id, from_email, subject, body, created_at) VALUES (?, ?, ?, ?, NOW())',
                    [21, from, subject, body.trim()]
                );
                console.log('✅ Synced:', subject);
            }
        }
    } catch (e) {
        console.error('❌ Error:', e.message);
    }
}

syncEmail();
