#!/usr/bin/env node

/**
 * GLOBAL EMAIL PROCESSOR FOR 50K+ USERS
 * 
 * This replaces the hardcoded single-user system with:
 * 1. Global mailbox monitoring (all users)
 * 2. Dynamic user detection and creation
 * 3. Automatic email sync to database
 * 4. Scalable architecture
 */

const mysql = require('mysql2/promise');
const fs = require('fs').promises;
const path = require('path');
const chokidar = require('chokidar');
const bcrypt = require('bcrypt');

// Database configuration
const DB_CONFIG = {
    host: 'localhost',
    user: 'root',
    password: 'AuraMail2024!',
    database: 'mailserver',
    charset: 'utf8mb4',
    connectionLimit: 50 // Support multiple concurrent connections
};

// Create connection pool for scalability
const pool = mysql.createPool(DB_CONFIG);

/**
 * SOLUTION 1: GLOBAL MAILBOX MONITORING
 * Monitor ALL user mailboxes simultaneously
 */
async function startGlobalMailboxMonitor() {
    console.log('🚀 Starting GLOBAL mailbox monitor for unlimited users...');
    
    // Watch the parent directory pattern for ALL users
    const globalPattern = '/var/mail/vhosts/aurafarming.co/*/new/';
    
    console.log(`👀 Monitoring pattern: ${globalPattern}`);
    
    // Use chokidar for efficient file watching
    const watcher = chokidar.watch(globalPattern, {
        ignored: /(^|[\/\\])\../, // ignore dotfiles
        persistent: true,
        ignoreInitial: false, // Process existing files on startup
        depth: 3,
        awaitWriteFinish: {
            stabilityThreshold: 1000, // Wait 1s after file stops changing
            pollInterval: 100
        }
    });
    
    watcher
        .on('add', async (filePath) => {
            console.log(`⚡ NEW EMAIL DETECTED: ${filePath}`);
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
            console.log('✅ Global mailbox monitor ready for unlimited users!');
        });
    
    return watcher;
}

/**
 * SOLUTION 2: DYNAMIC USER DETECTION
 * Extract username from email path and auto-create users
 */
async function processGlobalEmail(filePath) {
    try {
        // Extract username from path: /var/mail/vhosts/aurafarming.co/USERNAME/new/emailfile
        const pathParts = filePath.split('/');
        const username = pathParts[5]; // Position 5 has the username
        
        if (!username || username === 'new') {
            console.warn(`⚠️ Invalid email path: ${filePath}`);
            return;
        }
        
        const email = `${username}@aurafarming.co`;
        console.log(`📧 Processing email for: ${email}`);
        
        // Get or create user automatically
        const userId = await getOrCreateUser(email);
        
        // Process the email
        await processEmailForUser(userId, email, filePath);
        
        console.log(`✅ Email processed for ${email} (User ID: ${userId})`);
        
    } catch (error) {
        console.error(`❌ Error processing email ${filePath}:`, error);
    }
}

/**
 * SOLUTION 3: AUTO-USER CREATION
 * Automatically create users when emails arrive
 */
async function getOrCreateUser(email) {
    try {
        // Check if user exists
        const [existing] = await pool.execute(
            'SELECT id FROM virtual_users WHERE email = ?',
            [email]
        );
        
        if (existing.length > 0) {
            console.log(`👤 Found existing user: ${email} (ID: ${existing[0].id})`);
            return existing[0].id;
        }
        
        // Auto-create new user
        console.log(`🆕 Auto-creating new user: ${email}`);
        
        // Generate a temporary password (user can reset later)
        const tempPassword = Math.random().toString(36).slice(-12);
        const hashedPassword = await bcrypt.hash(tempPassword, 12);
        
        const [result] = await pool.execute(
            `INSERT INTO virtual_users (domain_id, email, password, created_at) 
             VALUES (1, ?, ?, NOW())`,
            [email, hashedPassword]
        );
        
        const newUserId = result.insertId;
        console.log(`✅ Auto-created user: ${email} (ID: ${newUserId})`);
        
        // Create user maildir if it doesn't exist
        await createUserMaildir(email.split('@')[0]);
        
        return newUserId;
        
    } catch (error) {
        console.error(`❌ Error creating user ${email}:`, error);
        throw error;
    }
}

/**
 * Create maildir for new user
 */
async function createUserMaildir(username) {
    try {
        const maildirPath = `/var/mail/vhosts/aurafarming.co/${username}`;
        
        // Create directories if they don't exist
        await fs.mkdir(path.join(maildirPath, 'new'), { recursive: true });
        await fs.mkdir(path.join(maildirPath, 'cur'), { recursive: true });
        await fs.mkdir(path.join(maildirPath, 'tmp'), { recursive: true });
        
        console.log(`📁 Maildir created: ${maildirPath}`);
    } catch (error) {
        console.error(`❌ Error creating maildir for ${username}:`, error);
    }
}

/**
 * SOLUTION 4: UNIFIED EMAIL PROCESSING
 * Process and store email in database
 */
async function processEmailForUser(userId, email, filePath) {
    try {
        // Check if email already processed
        const [existing] = await pool.execute(
            'SELECT id FROM emails WHERE maildir_path = ?',
            [filePath]
        );
        
        if (existing.length > 0) {
            console.log(`⏭️ Email already processed: ${filePath}`);
            return;
        }
        
        // Read and parse email
        const emailContent = await fs.readFile(filePath, 'utf8');
        const parsedEmail = parseEmailContent(emailContent);
        
        // Validate email data
        if (!parsedEmail.from || !parsedEmail.to) {
            console.warn(`⚠️ Skipping malformed email: ${filePath}`);
            return;
        }
        
        // Insert into database
        await pool.execute(
            `INSERT INTO emails (from_user_id, to_user_id, from_email, to_email, 
                               subject, body, folder, created_at, maildir_path, is_read, deleted) 
             VALUES (?, ?, ?, ?, ?, ?, 'inbox', NOW(), ?, FALSE, FALSE)`,
            [
                null, // from_user_id (external emails don't have internal sender)
                userId,
                parsedEmail.from,
                parsedEmail.to,
                parsedEmail.subject || '(No Subject)',
                parsedEmail.body || '',
                filePath
            ]
        );
        
        console.log(`💾 Email stored in database: ${parsedEmail.subject}`);
        
    } catch (error) {
        console.error(`❌ Error processing email for user ${email}:`, error);
    }
}

/**
 * Parse email content (simplified version)
 */
function parseEmailContent(content) {
    const lines = content.split('\n');
    const email = {
        from: '',
        to: '',
        subject: '',
        body: '',
        date: new Date()
    };
    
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
            } else if (line.toLowerCase().startsWith('date:')) {
                email.date = new Date(line.substring(5).trim());
            }
        } else {
            bodyLines.push(line);
        }
    }
    
    email.body = bodyLines.join('\n').trim();
    
    return email;
}

/**
 * Health check function
 */
async function healthCheck() {
    try {
        const [result] = await pool.execute('SELECT COUNT(*) as count FROM virtual_users');
        console.log(`🏥 Health check: ${result[0].count} users in system`);
        return true;
    } catch (error) {
        console.error('❌ Health check failed:', error);
        return false;
    }
}

/**
 * Main startup function
 */
async function startGlobalEmailProcessor() {
    console.log('🚀 STARTING GLOBAL EMAIL PROCESSOR FOR 50K+ USERS');
    console.log('===================================================');
    
    try {
        // Test database connection
        console.log('🔗 Testing database connection...');
        const isHealthy = await healthCheck();
        if (!isHealthy) {
            throw new Error('Database connection failed');
        }
        console.log('✅ Database connection successful');
        
        // Start global mailbox monitor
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
        
        // Graceful shutdown handling
        process.on('SIGINT', async () => {
            console.log('\n🛑 Shutting down global email processor...');
            await watcher.close();
            await pool.end();
            console.log('✅ Shutdown complete');
            process.exit(0);
        });
        
    } catch (error) {
        console.error('🚨 Failed to start global email processor:', error);
        process.exit(1);
    }
}

// Start the processor if running directly
if (require.main === module) {
    startGlobalEmailProcessor();
}

module.exports = {
    startGlobalEmailProcessor,
    getOrCreateUser,
    processGlobalEmail
};