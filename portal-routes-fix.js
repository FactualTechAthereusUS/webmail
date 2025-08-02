// ===== PORTAL ROUTES (without /api prefix) =====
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
    const [existing] = await pool.execute(
      'SELECT id FROM auramail_users WHERE username = ?',
      [username]
    );
    
    const reservedUsernames = ['admin', 'root', 'support', 'noreply', 'info', 'contact'];
    const isReserved = reservedUsernames.includes(username.toLowerCase());
    
    if (existing.length > 0 || isReserved) {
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
    const { fullName, username, dateOfBirth, gender, country, password } = req.body;

    // Validate required fields
    if (!fullName || !username || !password) {
      return res.status(400).json({ 
        success: false, 
        error: 'Missing required fields' 
      });
    }

    const email = `${username}@aurafarming.co`;
    
    // Check if username already exists
    const [existing] = await pool.execute(
      'SELECT COUNT(*) as count FROM auramail_users WHERE username = ?',
      [username]
    );

    if (existing[0].count > 0) {
      return res.status(409).json({ 
        success: false, 
        error: 'Username already exists' 
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Insert user into auramail_users table
    const [result] = await pool.execute(
      'INSERT INTO auramail_users (username, email, password_hash, full_name, date_of_birth, gender) VALUES (?, ?, ?, ?, ?, ?)',
      [username, email, hashedPassword, fullName, dateOfBirth || null, gender || null]
    );

    console.log('Portal user registered:', { 
      id: result.insertId, 
      username: username,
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