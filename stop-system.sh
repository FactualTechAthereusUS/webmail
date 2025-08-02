#!/bin/bash

# AuraMail Global System Stop Script

echo "🛑 STOPPING AURAMAIL GLOBAL SYSTEM"
echo "=================================="

# Find and kill processes
echo "🔍 Finding running processes..."

PROCESSOR_PIDS=$(pgrep -f "global-email-processor.js")
BACKEND_PIDS=$(pgrep -f "enhanced-backend.js")

if [ ! -z "$PROCESSOR_PIDS" ]; then
    echo "🛑 Stopping Global Email Processor (PIDs: $PROCESSOR_PIDS)..."
    kill $PROCESSOR_PIDS
    sleep 2
    
    # Force kill if still running
    STILL_RUNNING=$(pgrep -f "global-email-processor.js")
    if [ ! -z "$STILL_RUNNING" ]; then
        echo "💀 Force killing processor..."
        kill -9 $STILL_RUNNING
    fi
    echo "✅ Global Email Processor stopped"
else
    echo "ℹ️ Global Email Processor not running"
fi

if [ ! -z "$BACKEND_PIDS" ]; then
    echo "🛑 Stopping Enhanced Backend (PIDs: $BACKEND_PIDS)..."
    kill $BACKEND_PIDS
    sleep 2
    
    # Force kill if still running
    STILL_RUNNING=$(pgrep -f "enhanced-backend.js")
    if [ ! -z "$STILL_RUNNING" ]; then
        echo "💀 Force killing backend..."
        kill -9 $STILL_RUNNING
    fi
    echo "✅ Enhanced Backend stopped"
else
    echo "ℹ️ Enhanced Backend not running"
fi

echo ""
echo "✅ AuraMail Global System stopped completely"
echo "🧹 Cleanup complete"