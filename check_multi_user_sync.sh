#!/bin/bash
echo "🔍 MULTI-USER SYNC DIAGNOSIS"
echo "============================"
echo ""

# Test API directly to see subscriptions emails
echo "📧 Checking subscriptions inbox via API:"
TOKEN=$(curl -s -X POST "https://api.aurafarming.co/api/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"subscriptions@aurafarming.co","password":"subscriptions"}' | grep -o '"token":"[^"]*"' | cut -d'"' -f4)

if [ -n "$TOKEN" ]; then
  USER_ID=$(curl -s -X POST "https://api.aurafarming.co/api/login" \
    -H "Content-Type: application/json" \
    -d '{"email":"subscriptions@aurafarming.co","password":"subscriptions"}' | grep -o '"id":[0-9]*' | cut -d: -f2)
  
  echo "✅ Login successful - User ID: $USER_ID"
  echo "📬 Fetching inbox..."
  
  curl -s "https://api.aurafarming.co/api/emails/inbox/$USER_ID" \
    -H "Authorization: Bearer $TOKEN" | head -10
else
  echo "❌ Login failed"
fi
