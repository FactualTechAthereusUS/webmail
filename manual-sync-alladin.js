const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function syncAlladinEmail() {
    const pool = mysql.createPool({
        host: 'localhost',
        user: 'auramail',
        password: 'AuraMail2024_DB_Pass',
        database: 'mailserver',
        charset: 'utf8mb4'
    });

    const maildir = '/var/mail/vhosts/aurafarming.co/alladin/new/';
    const files = fs.readdirSync(maildir);
    
    for (const file of files) {
        const filePath = path.join(maildir, file);
        const content = fs.readFileSync(filePath, 'utf8');
        
        // Parse email
        const lines = content.split('\n');
        let from = '', subject = '', body = '';
        let inHeaders = true;
        
        for (const line of lines) {
            if (line.trim() === '' && inHeaders) {
                inHeaders = false;
                continue;
            }
            
            if (inHeaders) {
                if (line.startsWith('From: ')) from = line.substring(6);
                if (line.startsWith('Subject: ')) subject = line.substring(9);
            } else {
                body += line + '\n';
            }
        }
        
        // Insert into database
        await pool.execute(
            'INSERT INTO emails (to_user_id, from_email, subject, body, created_at) VALUES (?, ?, ?, ?, NOW())',
            [21, from, subject, body.trim()]
        );
        
        console.log('✅ Synced email:', subject);
    }
    
    console.log('✅ Manual sync complete');
    process.exit(0);
}

syncAlladinEmail().catch(console.error);
