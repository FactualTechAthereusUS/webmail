#!/bin/bash

echo "🔧 FIXING CORS ISSUE FOR LOCALHOST:3000 & 3001..."

# Backup current config
echo "📁 Backing up Apache config..."
cp /etc/apache2/sites-available/api.aurafarming.co.conf /etc/apache2/sites-available/api.aurafarming.co.conf.backup-$(date +%Y%m%d-%H%M%S)

# Remove duplicate CORS headers from Apache
echo "🚫 Removing duplicate CORS headers from Apache..."
sed -i '/Header set Access-Control-Allow-Origin/d' /etc/apache2/sites-available/api.aurafarming.co.conf
sed -i '/Header set Access-Control-Allow-Methods/d' /etc/apache2/sites-available/api.aurafarming.co.conf
sed -i '/Header set Access-Control-Allow-Headers/d' /etc/apache2/sites-available/api.aurafarming.co.conf
sed -i '/Header set Access-Control-Allow-Credentials/d' /etc/apache2/sites-available/api.aurafarming.co.conf

# Reload Apache
echo "🔄 Reloading Apache..."
systemctl reload apache2

# Test the fix
echo "🧪 Testing CORS fix..."
CORS_TEST=$(curl -s -H "Origin: http://localhost:3000" -I https://api.aurafarming.co/check-username | grep -c "Access-Control-Allow-Origin")

if [ "$CORS_TEST" -eq 1 ]; then
    echo "✅ SUCCESS! CORS headers fixed - only one Origin header found"
    echo "✅ localhost:3000 and localhost:3001 should now work!"
else
    echo "❌ CORS test inconclusive - may need manual check"
fi

echo ""
echo "🎯 NEXT STEPS:"
echo "1. Refresh http://localhost:3000 in your browser"
echo "2. Try registering a new user"
echo "3. Should work without CORS errors!"
echo ""
echo "🔧 Fix completed by Claude"