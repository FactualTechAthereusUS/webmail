#!/usr/bin/env node

/**
 * COMPLETE WORKING BACKEND FOR PORTAL.AURAFARMING.CO
 */

const express = require('express')
const mysql = require('mysql2/promise')
const bcrypt = require('bcrypt')
const helmet = require('helmet')

const app = express()
const PORT = process.env.PORT || 4000

app.use(helmet({ contentSecurityPolicy: false }))
app.use(express.json())

// CORS for portal.aurafarming.co
app.use((req, res, next) => {
  const origin = req.headers.origin
  if (origin === 'https://portal.aurafarming.co' || origin === 'https://mail.aurafarming.co') {
    res.header('Access-Control-Allow-Origin', origin)
  }
  res.header('Access-Control-Allow-Credentials', 'true')
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization')
  if (req.method === 'OPTIONS') return res.sendStatus(200)
  next()
})

const dbConfig = {
  host: 'localhost',
  user: 'auramail', 
  password: 'AuraMail2024_DB_Pass',
  database: 'mailserver'
}

let pool

async function initDB() {
  pool = mysql.createPool(dbConfig)
  console.log('✅ Database connected')
}

// Username check endpoint (EXACT path portal expects)
app.post('/check-username', async (req, res) => {
  try {
    const { username } = req.body
    if (!username) return res.status(400).json({ available: false, error: 'Username required' })
    
    const [existing] = await pool.execute('SELECT id FROM auramail_users WHERE username = ?', [username])
    const reserved = ['admin', 'root', 'support', 'noreply', 'info', 'contact']
    const available = existing.length === 0 && !reserved.includes(username.toLowerCase())
    
    res.json({
      available,
      username,
      email: `${username}@aurafarming.co`,
      message: available ? 'Username is available' : 'Username is already taken'
    })
  } catch (error) {
    res.status(500).json({ available: false, error: 'Server error' })
  }
})

// Registration endpoint  
app.post('/register', async (req, res) => {
  try {
    const { fullName, username, password, dateOfBirth, gender } = req.body
    if (!fullName || !username || !password) {
      return res.status(400).json({ success: false, error: 'Missing required fields' })
    }
    
    const email = `${username}@aurafarming.co`
    const password_hash = await bcrypt.hash(password, 12)
    
    const [result] = await pool.execute(
      'INSERT INTO auramail_users (username, email, password_hash) VALUES (?, ?, ?)',
      [username, email, password_hash]
    )
    
    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      user: { id: result.insertId, username, email }
    })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, error: 'Username already exists' })
    }
    res.status(500).json({ success: false, error: 'Server error' })
  }
})

app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() })
})

initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 Portal Backend running on port ${PORT}`)
  })
})