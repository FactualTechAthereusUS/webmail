// ===== PORTAL ROUTES (using virtual_users table) =====
// Portal username check 
app.post('/check-username', async (req, res) => {
  const { username } = req.body;
  
  if (!username) {
    return res.status(400).json({
      success: false,
      available: false,
      error: 'Username is required'
    });
  }
  
  try {
    const email = `${username}@aurafarming.co`;
    const [existing] = await pool.execute(
      'SELECT id FROM virtual_users WHERE email = ?',
      [email]
    );
    
    const reservedUsernames = ['admin', 'root', 'support', 'noreply', 'info', 'contact'];
    
    if (existing.length > 0 || reservedUsernames.includes(username.toLowerCase())) {
      res.json({
        success: true,
        available: false,
        message: 'Username is already taken'
      });
    } else {
      res.json({
        success: true,
        available: true,
        message: 'Username is available'
      });
    }
  } catch (error) {
    console.error('Portal username check error:', error);
    res.status(500).json({
      success: false,
      available: false,
      error: 'Server error checking username'
    });
  }
});

// Portal registration
app.post('/register', async (req, res) => {
  try {
    const { fullName, username, dateOfBirth, gender, password } = req.body;

    // Validate required fields
    if (!fullName || !username || !password) {
      return res.status(400).json({ 
        success: false, 
        error: 'Missing required fields' 
      });
    }

    const email = `${username}@aurafarming.co`;
    
    // Check if username already exists in virtual_users
    const [existing] = await pool.execute(
      'SELECT COUNT(*) as count FROM virtual_users WHERE email = ?',
      [email]
    );

    if (existing[0].count > 0) {
      return res.status(409).json({ 
        success: false, 
        error: 'Username already exists' 
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Insert user into virtual_users table (unified system)
    const [result] = await pool.execute(
      'INSERT INTO virtual_users (email, password, domain_id) VALUES (?, ?, ?)',
      [email, hashedPassword, 1]
    );

    console.log('Portal user registered in virtual_users:', { 
      id: result.insertId, 
      email: email 
    });

    res.status(201).json({ 
      success: true, 
      message: 'Account created successfully',
      user: {
        id: result.insertId,
        username: username,
        email: email
      }
    });

  } catch (error) {
    console.error('Portal registration error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Server error during registration' 
    });
  }
});