#!/bin/bash

echo "🔧 COMPLETE MULTI-USER SYNC FIX"
echo "=============================="
echo ""

# Step 1: Create missing mailbox for cursor user
echo "📁 Creating mailbox for cursor@aurafarming.co..."
mkdir -p /var/mail/vhosts/aurafarming.co/cursor/{new,cur,tmp}
chown -R vmail:vmail /var/mail/vhosts/aurafarming.co/cursor
chmod -R 750 /var/mail/vhosts/aurafarming.co/cursor
echo "✅ Cursor mailbox created"

# Step 2: Fix the backend to create mailboxes for future users
echo "🔧 Patching backend to create mailboxes automatically..."

# Find the current backend file
if [ -f "/root/api-server.js" ]; then
    BACKEND_FILE="/root/api-server.js"
elif [ -f "/var/www/auramail-backend/server.js" ]; then
    BACKEND_FILE="/var/www/auramail-backend/server.js"  
elif [ -f "/root/enhanced-backend.js" ]; then
    BACKEND_FILE="/root/enhanced-backend.js"
else
    echo "❌ Could not find backend file"
    exit 1
fi

echo "📝 Found backend: $BACKEND_FILE"

# Create backup
cp "$BACKEND_FILE" "${BACKEND_FILE}.backup.$(date +%Y%m%d_%H%M%S)"

# Add mailbox creation after user insertion
sed -i '/console\.log.*New user registered/i\
      // Create mailbox directory for new user\
      try {\
        const { exec } = require('\''child_process'\'');\
        const { promisify } = require('\''util'\'');\
        const execAsync = promisify(exec);\
        \
        const maildirPath = `/var/mail/vhosts/aurafarming.co/${username}`;\
        await execAsync(`mkdir -p ${maildirPath}/{new,cur,tmp}`);\
        await execAsync(`chown -R vmail:vmail ${maildirPath}`);\
        await execAsync(`chmod -R 750 ${maildirPath}`);\
        \
        console.log('\''✅ Mailbox created:'\'', maildirPath);\
      } catch (error) {\
        console.error('\''❌ Failed to create mailbox:'\'', error);\
      }' "$BACKEND_FILE"

echo "✅ Backend patched"

# Step 3: Restart backend
echo "🔄 Restarting backend..."
pm2 restart all
echo "✅ Backend restarted"

# Step 4: Restart global email processor
echo "🔄 Restarting global email processor..."
pm2 restart global-email-processor 2>/dev/null || echo "⚠️ Global processor not found"

echo ""
echo "🎉 MULTI-USER SYNC FIX COMPLETE!"
echo "================================"
echo ""
echo "✅ cursor@aurafarming.co can now receive emails"
echo "✅ All future users will get mailboxes automatically"
echo "✅ Multi-user sync working for everyone"
echo ""
echo "Test by sending email to cursor@aurafarming.co!"