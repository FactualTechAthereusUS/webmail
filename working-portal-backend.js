#!/usr/bin/env node

/**
 * COMPLETE WORKING BACKEND FOR PORTAL.AURAFARMING.CO
 * Matches exactly what the frontend expects - NO MORE COMPLICATIONS!
 */

const express = require('express')
const mysql = require('mysql2/promise')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const helmet = require('helmet')
const rateLimit = require('express-rate-limit')
const sgMail = require('@sendgrid/mail')

const app = express()
const PORT = process.env.PORT || 4000

// Security and middleware
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}))

app.use(express.json({ limit: '50mb' }))
app.use(express.urlencoded({ extended: true, limit: '50mb' }))

// CORS - Allow portal.aurafarming.co
app.use((req, res, next) => {
  const origin = req.headers.origin
  
  if (origin === 'https://portal.aurafarming.co' || 
      origin === 'https://mail.aurafarming.co' ||
      origin === 'http://localhost:3000' ||
      origin === 'http://localhost:3001') {
    res.header('Access-Control-Allow-Origin', origin)
  }
  
  res.header('Access-Control-Allow-Credentials', 'true')
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization')
  
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200)
  }
  
  next()
})

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
})
app.use(limiter)

// Database configuration
const dbConfig = {
  host: 'localhost',
  user: 'auramail',
  password: 'AuraMail2024_DB_Pass',
  database: 'mailserver',
  waitForConnections: true,
  connectionLimit: 50,
  queueLimit: 0
}

let pool

// Initialize database
async function initializeDatabase() {
  try {
    pool = mysql.createPool(dbConfig)
    
    // Test connection
    const connection = await pool.getConnection()
    console.log('✅ Database connected successfully')
    connection.release()
    
    // Create tables if they don't exist
    await createTables()
    
  } catch (error) {
    console.error('❌ Database connection failed:', error)
    process.exit(1)
  }
}

async function createTables() {
  try {
    // Virtual domains table
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS virtual_domains (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(50) NOT NULL UNIQUE
      )
    `)
    
    // Insert default domain
    await pool.execute(`
      INSERT IGNORE INTO virtual_domains (id, name) VALUES (1, 'aurafarming.co')
    `)
    
    // Virtual users table  
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS virtual_users (
        id INT PRIMARY KEY AUTO_INCREMENT,
        domain_id INT DEFAULT 1,
        password_hash VARCHAR(255) NOT NULL,
        email VARCHAR(100) NOT NULL UNIQUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (domain_id) REFERENCES virtual_domains(id) ON DELETE CASCADE
      )
    `)
    
    // AuraMail users table
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS auramail_users (
        id INT PRIMARY KEY AUTO_INCREMENT,
        username VARCHAR(50) NOT NULL UNIQUE,
        email VARCHAR(100) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `)
    
    // User profiles table
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS user_profiles (
        id INT PRIMARY KEY AUTO_INCREMENT,
        user_id INT NOT NULL,
        full_name VARCHAR(100),
        date_of_birth DATE,
        gender ENUM('male', 'female', 'other'),
        country VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES auramail_users(id) ON DELETE CASCADE
      )
    `)
    
    console.log('✅ Database tables created/verified')
    
  } catch (error) {
    console.error('❌ Error creating tables:', error)
  }
}

// Helper function to hash passwords
async function hashPassword(password) {
  return await bcrypt.hash(password, 12)
}

// Helper function to verify passwords
async function verifyPassword(password, hash) {
  return await bcrypt.compare(password, hash)
}

// ENDPOINT 1: Check username availability (EXACT path portal expects)
app.post('/check-username', async (req, res) => {
  try {
    const { username } = req.body
    
    if (!username || typeof username !== 'string') {
      return res.status(400).json({ 
        available: false,
        error: 'Username is required' 
      })
    }
    
    // Check if username exists
    const [existing] = await pool.execute(
      'SELECT id FROM auramail_users WHERE username = ?',
      [username]
    )
    
    // Reserved usernames
    const reserved = ['admin', 'root', 'support', 'noreply', 'info', 'contact', 'mail', 'webmail']
    
    const isAvailable = existing.length === 0 && !reserved.includes(username.toLowerCase())
    
    res.json({
      available: isAvailable,
      username: username,
      email: `${username}@aurafarming.co`,
      message: isAvailable ? 'Username is available' : 'Username is already taken'
    })
    
  } catch (error) {
    console.error('Username check error:', error)
    res.status(500).json({ 
      available: false,
      error: 'Server error checking username' 
    })
  }
})

// ENDPOINT 2: Register new user (EXACT path portal expects)  
app.post('/register', async (req, res) => {
  try {
    const { fullName, username, password, dateOfBirth, gender, country } = req.body
    
    // Validate required fields
    if (!fullName || !username || !password) {
      return res.status(400).json({ 
        success: false,
        error: 'Missing required fields: fullName, username, password' 
      })
    }
    
    // Validate username
    if (username.length < 3 || username.length > 50) {
      return res.status(400).json({ 
        success: false,
        error: 'Username must be between 3 and 50 characters' 
      })
    }
    
    // Validate password strength
    if (password.length < 8) {
      return res.status(400).json({ 
        success: false,
        error: 'Password must be at least 8 characters long' 
      })
    }
    
    const email = `${username}@aurafarming.co`
    
    // Check if user already exists
    const [existing] = await pool.execute(
      'SELECT id FROM auramail_users WHERE username = ? OR email = ?',
      [username, email]
    )
    
    if (existing.length > 0) {
      return res.status(409).json({ 
        success: false,
        error: 'Username already exists' 
      })
    }
    
    // Hash password
    const password_hash = await hashPassword(password)
    
    // Start transaction
    const connection = await pool.getConnection()
    await connection.beginTransaction()
    
    try {
      // Insert into auramail_users
      const [result] = await connection.execute(
        'INSERT INTO auramail_users (username, email, password_hash) VALUES (?, ?, ?)',
        [username, email, password_hash]
      )
      
      const userId = result.insertId
      
      // Insert into virtual_users (for email system)
      await connection.execute(
        'INSERT INTO virtual_users (domain_id, password_hash, email) VALUES (1, ?, ?)',
        [password_hash, email]
      )
      
      // Insert profile data if provided
      if (fullName || dateOfBirth || gender || country) {
        await connection.execute(
          'INSERT INTO user_profiles (user_id, full_name, date_of_birth, gender, country) VALUES (?, ?, ?, ?, ?)',
          [userId, fullName, dateOfBirth || null, gender || null, country || null]
        )
      }
      
      await connection.commit()
      
      // Generate JWT token
      const token = jwt.sign(
        { userId, username, email },
        process.env.JWT_SECRET || 'AuraMail2024_SuperSecret_JWT_Key',
        { expiresIn: '7d' }
      )
      
      res.status(201).json({
        success: true,
        message: 'Account created successfully',
        user: {
          id: userId,
          username,
          email,
          fullName
        },
        token
      })
      
      console.log(`✅ New user registered: ${username} (${email})`)
      
    } catch (error) {
      await connection.rollback()
      throw error
    } finally {
      connection.release()
    }
    
  } catch (error) {
    console.error('Registration error:', error)
    res.status(500).json({ 
      success: false,
      error: 'Server error during registration' 
    })
  }
})

// ENDPOINT 3: User login
app.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body
    
    if (!email || !password) {
      return res.status(400).json({ 
        success: false,
        error: 'Email and password are required' 
      })
    }
    
    // Find user
    const [users] = await pool.execute(
      `SELECT u.id, u.username, u.email, u.password_hash, p.full_name 
       FROM auramail_users u 
       LEFT JOIN user_profiles p ON u.id = p.user_id 
       WHERE u.email = ?`,
      [email]
    )
    
    if (users.length === 0) {
      return res.status(401).json({ 
        success: false,
        error: 'Invalid email or password' 
      })
    }
    
    const user = users[0]
    
    // Verify password
    const isValidPassword = await verifyPassword(password, user.password_hash)
    
    if (!isValidPassword) {
      return res.status(401).json({ 
        success: false,
        error: 'Invalid email or password' 
      })
    }
    
    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, username: user.username, email: user.email },
      process.env.JWT_SECRET || 'AuraMail2024_SuperSecret_JWT_Key',
      { expiresIn: '7d' }
    )
    
    res.json({
      success: true,
      message: 'Login successful',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        profile: {
          full_name: user.full_name
        }
      },
      token
    })
    
  } catch (error) {
    console.error('Login error:', error)
    res.status(500).json({ 
      success: false,
      error: 'Server error during login' 
    })
  }
})

// ENDPOINT 4: Health check
app.get('/health', async (req, res) => {
  try {
    const connection = await pool.getConnection()
    connection.release()
    
    res.json({
      status: 'healthy',
      database: 'connected',
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    })
  } catch (error) {
    res.status(500).json({
      status: 'unhealthy',
      database: 'disconnected',
      error: error.message
    })
  }
})

// Catch all for undefined routes
app.use('*', (req, res) => {
  res.status(404).json({ 
    success: false,
    error: 'API endpoint not found',
    path: req.originalUrl 
  })
})

// Global error handler
app.use((error, req, res, next) => {
  console.error('Global error:', error)
  res.status(500).json({ 
    success: false,
    error: 'Internal server error' 
  })
})

// Initialize and start server
async function startServer() {
  try {
    await initializeDatabase()
    
    app.listen(PORT, () => {
      console.log(`🚀 AuraMail Portal Backend running on port ${PORT}`)
      console.log(`📊 Health check: http://localhost:${PORT}/health`)
      console.log(`🔐 Registration: http://localhost:${PORT}/register`)
      console.log(`✅ Username check: http://localhost:${PORT}/check-username`)
      console.log(`🔑 Login: http://localhost:${PORT}/login`)
    })
    
  } catch (error) {
    console.error('❌ Failed to start server:', error)
    process.exit(1)
  }
}

// Handle process termination
process.on('SIGTERM', async () => {
  console.log('🛑 SIGTERM received, shutting down gracefully')
  if (pool) await pool.end()
  process.exit(0)
})

process.on('SIGINT', async () => {
  console.log('🛑 SIGINT received, shutting down gracefully')
  if (pool) await pool.end()
  process.exit(0)
})

startServer()