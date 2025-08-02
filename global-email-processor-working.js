#!/usr/bin/env node

// Load environment variables
require('dotenv').config();

const mysql = require('mysql2/promise');
const fs = require('fs').promises;
const path = require('path');
const chokidar = require('chokidar');
const bcrypt = require('bcrypt');

// Database configuration using .env
const DB_CONFIG = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'auramail',
    password: process.env.DB_PASSWORD || 'AuraMail2024_DB_Pass',
    database: process.env.DB_NAME || 'mailserver',
    charset: 'utf8mb4',
    connectionLimit: 50
};

console.log('🔗 Using database config:', { 
    host: DB_CONFIG.host, 
    user: DB_CONFIG.user, 
    database: DB_CONFIG.database 
});

const pool = mysql.createPool(DB_CONFIG);

async function processGlobalEmail(filePath) {
    try {
        // Extract username from path: /var/mail/vhosts/aurafarming.co/USERNAME/new/
        const pathParts = filePath.split('/');
        const username = pathParts[5];
        
        if (!username || username === 'new') {
            console.warn(`⚠️ Invalid path: ${filePath}`);
            return;
        }
        
        const email = `${username}@aurafarming.co`;
        console.log(`📧 Processing email for: ${email}`);
        
        // Get or create user
        const userId = await getOrCreateUser(email);
        
        // Process email file
        await processEmailForUser(userId, email, filePath);
        
        console.log(`✅ Email processed for ${email} (ID: ${userId})`);
        
    } catch (error) {
        console.error(`❌ Error processing ${filePath}:`, error.message);
    }
}

async function getOrCreateUser(email) {
    try {
        // Check if user exists
        const [existing] = await pool.execute(
            'SELECT id FROM virtual_users WHERE email = ?',
            [email]
        );
        
        if (existing.length > 0) {
            console.log(`👤 Found user: ${email} (ID: ${existing[0].id})`);
            return existing[0].id;
        }
        
        // Auto-create new user
        console.log(`🆕 Creating user: ${email}`);
        
        const tempPassword = Math.random().toString(36).slice(-12);
        const hashedPassword = await bcrypt.hash(tempPassword, 12);
        
        const [result] = await pool.execute(
            'INSERT INTO virtual_users (domain_id, email, password, created_at) VALUES (1, ?, ?, NOW())',
            [email, hashedPassword]
        );
        
        const newUserId = result.insertId;
        console.log(`✅ Created user: ${email} (ID: ${newUserId})`);
        
        return newUserId;
        
    } catch (error) {
        console.error(`❌ Error with user ${email}:`, error.message);
        throw error;
    }
}

async function processEmailForUser(userId, email, filePath) {
    try {
        // Check if already processed
        const [existing] = await pool.execute(
            'SELECT id FROM emails WHERE maildir_path = ?',
            [filePath]
        );
        
        if (existing.length > 0) {
            console.log(`⏭️ Already processed: ${filePath}`);
            return;
        }
        
        // Read email content
        const emailContent = await fs.readFile(filePath, 'utf8');
        const parsed = parseEmailContent(emailContent);
        
        if (!parsed.from || !parsed.to) {
            console.warn(`⚠️ Malformed email: ${filePath}`);
            return;
        }
        
        // Store in database
        await pool.execute(
            `INSERT INTO emails (from_user_id, to_user_id, from_email, to_email, 
                               subject, body, folder, created_at, maildir_path, is_read, deleted) 
             VALUES (?, ?, ?, ?, ?, ?, 'inbox', NOW(), ?, FALSE, FALSE)`,
            [
                null, // external sender
                userId,
                parsed.from,
                parsed.to,
                parsed.subject || '(No Subject)',
                parsed.body || '',
                filePath
            ]
        );
        
        console.log(`💾 Stored email: ${parsed.subject}`);
        
    } catch (error) {
        console.error(`❌ Error storing email:`, error.message);
    }
}

function parseEmailContent(content) {
    const lines = content.split('\n');
    const email = { from: '', to: '', subject: '', body: '', date: new Date() };
    
    let inHeaders = true;
    let bodyLines = [];
    
    for (const line of lines) {
        if (inHeaders) {
            if (line === '') {
                inHeaders = false;
                continue;
            }
            
            if (line.toLowerCase().startsWith('from:')) {
                email.from = line.substring(5).trim();
            } else if (line.toLowerCase().startsWith('to:')) {
                email.to = line.substring(3).trim();
            } else if (line.toLowerCase().startsWith('subject:')) {
                email.subject = line.substring(8).trim();
            }
        } else {
            bodyLines.push(line);
        }
    }
    
    email.body = bodyLines.join('\n').trim();
    return email;
}

async function startGlobalMailboxMonitor() {
    console.log('🚀 Starting GLOBAL mailbox monitor...');
    
    const globalPattern = '/var/mail/vhosts/aurafarming.co/*/new/';
    console.log(`👀 Monitoring: ${globalPattern}`);
    
    const watcher = chokidar.watch(globalPattern, {
        ignored: /(^|[\/\\])\../, 
        persistent: true,
        ignoreInitial: false,
        depth: 3,
        awaitWriteFinish: {
            stabilityThreshold: 1000,
            pollInterval: 100
        }
    });
    
    watcher
        .on('add', async (filePath) => {
            console.log(`⚡ NEW EMAIL: ${filePath}`);
            await processGlobalEmail(filePath);
        })
        .on('change', async (filePath) => {
            console.log(`📝 EMAIL UPDATED: ${filePath}`);
            await processGlobalEmail(filePath);
        })
        .on('error', (error) => {
            console.error('🚨 Watcher error:', error);
        })
        .on('ready', () => {
            console.log('✅ Global monitor ready for unlimited users!');
        });
    
    return watcher;
}

async function healthCheck() {
    try {
        const [result] = await pool.execute('SELECT COUNT(*) as count FROM virtual_users');
        console.log(`🏥 Health check: ${result[0].count} users in system`);
        return true;
    } catch (error) {
        console.error('❌ Health check failed:', error.message);
        return false;
    }
}

async function start() {
    console.log('🚀 STARTING GLOBAL EMAIL PROCESSOR FOR 50K+ USERS');
    console.log('===================================================');
    
    try {
        console.log('🔗 Testing database connection...');
        const isHealthy = await healthCheck();
        if (!isHealthy) {
            throw new Error('Database connection failed');
        }
        console.log('✅ Database connection successful');
        
        console.log('👀 Starting global mailbox monitor...');
        const watcher = await startGlobalMailboxMonitor();
        
        console.log('🎯 GLOBAL EMAIL PROCESSOR READY!');
        console.log('📊 Features enabled:');
        console.log('   ✅ Global mailbox monitoring');
        console.log('   ✅ Dynamic user creation');
        console.log('   ✅ Unlimited user support');
        console.log('   ✅ Real-time email processing');
        console.log('   ✅ Database sync');
        console.log('===================================================');
        
        process.on('SIGINT', async () => {
            console.log('\n🛑 Shutting down global email processor...');
            await watcher.close();
            await pool.end();
            console.log('✅ Shutdown complete');
            process.exit(0);
        });
        
    } catch (error) {
        console.error('🚨 Failed to start global email processor:', error.message);
        process.exit(1);
    }
}

if (require.main === module) {
    start();
}

module.exports = {
    start,
    getOrCreateUser,
    processGlobalEmail
};