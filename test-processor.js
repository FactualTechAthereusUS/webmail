#!/usr/bin/env node

/**
 * TEST SCRIPT FOR GLOBAL EMAIL PROCESSOR
 * Tests dynamic user creation and email processing
 */

const mysql = require('mysql2/promise');
const fs = require('fs').promises;
const path = require('path');

// Same DB config as processor
const DB_CONFIG = {
    host: 'localhost',
    user: 'root',
    password: 'AuraMail2024!',
    database: 'mailserver',
    charset: 'utf8mb4'
};

async function testDatabaseConnection() {
    console.log('🔗 Testing database connection...');
    try {
        const connection = await mysql.createConnection(DB_CONFIG);
        const [result] = await connection.execute('SELECT COUNT(*) as count FROM virtual_users');
        console.log(`✅ Database connected: ${result[0].count} users found`);
        await connection.end();
        return true;
    } catch (error) {
        console.error('❌ Database connection failed:', error.message);
        return false;
    }
}

async function testUserCreation() {
    console.log('👤 Testing automatic user creation...');
    try {
        const { getOrCreateUser } = require('./global-email-processor');
        
        // Test creating new users
        const testEmails = [
            'john@aurafarming.co',
            'sarah@aurafarming.co', 
            'mike@aurafarming.co'
        ];
        
        for (const email of testEmails) {
            const userId = await getOrCreateUser(email);
            console.log(`✅ User ${email} created/found with ID: ${userId}`);
        }
        
        return true;
    } catch (error) {
        console.error('❌ User creation test failed:', error.message);
        return false;
    }
}

async function simulateEmailArrival() {
    console.log('📧 Simulating email arrival...');
    try {
        // Create a test email in the proper directory structure
        const testUsername = 'testuser';
        const testDir = `/tmp/test-maildir/${testUsername}/new`;
        
        // Create test directory
        await fs.mkdir(testDir, { recursive: true });
        
        // Create test email content
        const emailContent = `From: sender@gmail.com
To: ${testUsername}@aurafarming.co
Subject: Test Email for Global Processor
Date: ${new Date().toISOString()}

This is a test email to verify the global processor works correctly.
It should automatically:
1. Detect the new email
2. Extract the username (${testUsername})
3. Create the user if not exists
4. Store the email in database

Global processor test successful!`;

        // Write test email
        const emailFile = path.join(testDir, `test-email-${Date.now()}.eml`);
        await fs.writeFile(emailFile, emailContent);
        
        console.log(`✅ Test email created: ${emailFile}`);
        console.log('📧 Content preview:');
        console.log(emailContent.substring(0, 200) + '...');
        
        return emailFile;
    } catch (error) {
        console.error('❌ Email simulation failed:', error.message);
        return null;
    }
}

async function checkDatabaseState() {
    console.log('📊 Checking database state...');
    try {
        const connection = await mysql.createConnection(DB_CONFIG);
        
        // Check users
        const [users] = await connection.execute('SELECT id, email FROM virtual_users ORDER BY id DESC LIMIT 5');
        console.log('👥 Recent users:');
        users.forEach(user => {
            console.log(`   ID: ${user.id}, Email: ${user.email}`);
        });
        
        // Check emails
        const [emails] = await connection.execute('SELECT id, from_email, to_email, subject FROM emails ORDER BY id DESC LIMIT 5');
        console.log('📧 Recent emails:');
        emails.forEach(email => {
            console.log(`   ID: ${email.id}, From: ${email.from_email}, To: ${email.to_email}, Subject: ${email.subject}`);
        });
        
        await connection.end();
        return true;
    } catch (error) {
        console.error('❌ Database state check failed:', error.message);
        return false;
    }
}

async function runTests() {
    console.log('🧪 RUNNING GLOBAL PROCESSOR TESTS');
    console.log('==================================');
    
    const tests = [
        { name: 'Database Connection', fn: testDatabaseConnection },
        { name: 'User Creation', fn: testUserCreation },
        { name: 'Email Simulation', fn: simulateEmailArrival },
        { name: 'Database State', fn: checkDatabaseState }
    ];
    
    let passed = 0;
    
    for (const test of tests) {
        console.log(`\n🔍 Running: ${test.name}`);
        try {
            const result = await test.fn();
            if (result) {
                console.log(`✅ ${test.name}: PASSED`);
                passed++;
            } else {
                console.log(`❌ ${test.name}: FAILED`);
            }
        } catch (error) {
            console.log(`❌ ${test.name}: ERROR - ${error.message}`);
        }
    }
    
    console.log('\n==================================');
    console.log(`📊 TEST RESULTS: ${passed}/${tests.length} passed`);
    
    if (passed === tests.length) {
        console.log('🎉 ALL TESTS PASSED - Global processor is ready!');
    } else {
        console.log('⚠️ Some tests failed - check configuration');
    }
}

// Run tests if called directly
if (require.main === module) {
    runTests().catch(console.error);
}

module.exports = { runTests };