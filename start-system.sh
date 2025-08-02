#!/bin/bash

# AuraMail Global System Startup Script
# This script starts both the global email processor and enhanced backend

echo "🚀 STARTING AURAMAIL GLOBAL SYSTEM FOR 50K+ USERS"
echo "=================================================="

# Kill existing processes
echo "🛑 Stopping existing processes..."
pkill -f "global-email-processor.js" 2>/dev/null
pkill -f "enhanced-backend.js" 2>/dev/null
sleep 2

# Start global email processor in background
echo "👀 Starting Global Email Processor..."
node global-email-processor.js > logs/global-processor.log 2>&1 &
PROCESSOR_PID=$!
echo "✅ Global Email Processor started (PID: $PROCESSOR_PID)"

# Wait a moment for processor to initialize
sleep 3

# Start enhanced backend
echo "🌐 Starting Enhanced Backend API..."
node enhanced-backend.js > logs/backend.log 2>&1 &
BACKEND_PID=$!
echo "✅ Enhanced Backend started (PID: $BACKEND_PID)"

# Create logs directory if it doesn't exist
mkdir -p logs

echo ""
echo "🎯 SYSTEM READY!"
echo "================"
echo "📧 Global Processor: Monitoring ALL user mailboxes"
echo "🌐 Backend API: http://localhost:4000"
echo "👥 User Capacity: 50,000+ users"
echo "⚡ Features: Dynamic user creation, Real-time email sync"
echo ""
echo "📊 Process IDs:"
echo "   Global Processor: $PROCESSOR_PID"
echo "   Backend API: $BACKEND_PID"
echo ""
echo "📝 Logs:"
echo "   tail -f logs/global-processor.log"
echo "   tail -f logs/backend.log"
echo ""
echo "🛑 To stop: ./stop-system.sh"