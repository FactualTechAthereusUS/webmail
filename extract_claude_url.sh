#!/bin/bash
# Extract Claude.ai URL from bum@aurafarming.co email

echo "🔍 Extracting Claude.ai URL..."

# Connect to MySQL and get the email body
EMAIL_BODY=$(mysql -u root -pAuraMail2024! mailserver -e "SELECT body FROM emails WHERE to_email LIKE '%bum%' AND subject LIKE '%Claude%' ORDER BY created_at DESC LIMIT 1;" -s -N)

# Extract URL using multiple patterns
CLAUDE_URL=$(echo "$EMAIL_BODY" | grep -oE 'https://[^"]*anthropic[^"]*' | head -1)

if [ -z "$CLAUDE_URL" ]; then
    CLAUDE_URL=$(echo "$EMAIL_BODY" | grep -oE 'https://url[0-9]+\.mail[^"]*' | head -1)
fi

if [ -z "$CLAUDE_URL" ]; then
    CLAUDE_URL=$(echo "$EMAIL_BODY" | grep -oE 'href="([^"]*claude[^"]*)"' | sed 's/href="//;s/"//' | head -1)
fi

echo "🔗 CLAUDE.AI URL FOUND:"
echo "======================"
echo "$CLAUDE_URL"
