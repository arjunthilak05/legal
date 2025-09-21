#!/bin/bash

set -e  # Exit on any error

echo "🚀 LegalClarify AI - Production Startup"
echo "======================================="

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
LOG_DIR="./logs"
BACKUP_DIR="./backups"
NODE_ENV=${NODE_ENV:-production}
PORT=${PORT:-5000}

# Function to print colored output
print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to check if a command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Function to check if a port is available
port_available() {
    ! nc -z localhost $1 2>/dev/null
}

# Pre-flight checks
print_status "Running pre-flight checks..."

# Check Node.js version
if command_exists node; then
    NODE_VERSION=$(node --version)
    print_status "Node.js version: $NODE_VERSION"
    
    # Check if Node.js version is >= 18
    MAJOR_VERSION=$(echo $NODE_VERSION | cut -d'.' -f1 | tr -d 'v')
    if [ "$MAJOR_VERSION" -lt 18 ]; then
        print_error "Node.js version 18 or higher is required. Current version: $NODE_VERSION"
        exit 1
    fi
else
    print_error "Node.js is not installed"
    exit 1
fi

# Check npm
if command_exists npm; then
    NPM_VERSION=$(npm --version)
    print_status "npm version: $NPM_VERSION"
else
    print_error "npm is not installed"
    exit 1
fi

# Check if port is available
if ! port_available $PORT; then
    print_error "Port $PORT is already in use"
    exit 1
fi

# Check required files
REQUIRED_FILES=("package.json" "server.js" ".env")
for file in "${REQUIRED_FILES[@]}"; do
    if [ ! -f "$file" ]; then
        print_error "Required file not found: $file"
        exit 1
    fi
done

# Create necessary directories
print_status "Creating necessary directories..."
mkdir -p "$LOG_DIR" "$BACKUP_DIR" "uploads" "temp"

# Check environment variables
print_status "Checking environment variables..."

REQUIRED_ENV_VARS=("DATABASE_URL" "JWT_SECRET" "OPENROUTER_API_KEY")
MISSING_VARS=()

for var in "${REQUIRED_ENV_VARS[@]}"; do
    if [ -z "${!var}" ]; then
        MISSING_VARS+=("$var")
    fi
done

if [ ${#MISSING_VARS[@]} -ne 0 ]; then
    print_error "Missing required environment variables:"
    for var in "${MISSING_VARS[@]}"; do
        echo "  - $var"
    done
    exit 1
fi

# Database checks
print_status "Checking database connection..."

# Try to connect to database using npx prisma
if npx prisma db push --preview-feature --skip-generate >/dev/null 2>&1; then
    print_status "Database connection successful"
else
    print_warning "Database connection failed, attempting to create tables..."
    
    # Try to run migrations
    if npx prisma migrate deploy >/dev/null 2>&1; then
        print_status "Database migrations completed"
    else
        print_error "Database setup failed. Please check your DATABASE_URL"
        exit 1
    fi
fi

# Generate Prisma client
print_status "Generating Prisma client..."
if npx prisma generate >/dev/null 2>&1; then
    print_status "Prisma client generated successfully"
else
    print_error "Failed to generate Prisma client"
    exit 1
fi

# Install dependencies if node_modules doesn't exist
if [ ! -d "node_modules" ]; then
    print_status "Installing dependencies..."
    npm ci --only=production
    print_status "Dependencies installed"
else
    print_status "Dependencies already installed"
fi

# Create a backup of the current database (if applicable)
print_status "Creating database backup..."
BACKUP_FILE="$BACKUP_DIR/db_backup_$(date +%Y%m%d_%H%M%S).sql"
if command_exists pg_dump && [ -n "$DATABASE_URL" ]; then
    if pg_dump "$DATABASE_URL" > "$BACKUP_FILE" 2>/dev/null; then
        print_status "Database backup created: $BACKUP_FILE"
    else
        print_warning "Database backup failed (this is non-critical)"
    fi
fi

# Health check function
health_check() {
    local max_attempts=30
    local attempt=1
    
    print_status "Performing health check..."
    
    while [ $attempt -le $max_attempts ]; do
        if curl -f -s "http://localhost:$PORT/health" >/dev/null 2>&1; then
            print_status "Health check passed"
            return 0
        fi
        
        print_status "Waiting for server to start... (attempt $attempt/$max_attempts)"
        sleep 2
        ((attempt++))
    done
    
    print_error "Health check failed after $max_attempts attempts"
    return 1
}

# Cleanup function for graceful shutdown
cleanup() {
    print_status "Shutting down gracefully..."
    if [ ! -z "$SERVER_PID" ]; then
        kill $SERVER_PID 2>/dev/null || true
        wait $SERVER_PID 2>/dev/null || true
    fi
    print_status "Shutdown complete"
}

# Set up signal handlers
trap cleanup SIGTERM SIGINT

# Start the server
print_status "Starting LegalClarify AI server..."
print_status "Environment: $NODE_ENV"
print_status "Port: $PORT"
print_status "Log directory: $LOG_DIR"

# Set environment variables
export NODE_ENV="$NODE_ENV"
export PORT="$PORT"

# Start server in background
nohup node server.js > "$LOG_DIR/server.log" 2>&1 &
SERVER_PID=$!

print_status "Server started with PID: $SERVER_PID"

# Wait for server to be ready
sleep 5

# Perform health check
if health_check; then
    print_status "🎉 LegalClarify AI is running successfully!"
    print_status "📋 Health check: http://localhost:$PORT/health"
    print_status "📊 Metrics: http://localhost:$PORT/metrics"
    print_status "📝 Logs: tail -f $LOG_DIR/server.log"
    
    echo ""
    echo "✨ Production server is ready!"
    echo "   - API Base URL: http://localhost:$PORT/api"
    echo "   - Health Check: http://localhost:$PORT/health"
    echo "   - Server Logs: $LOG_DIR/server.log"
    echo ""
    echo "To stop the server: kill $SERVER_PID"
    echo "To monitor logs: tail -f $LOG_DIR/server.log"
    
    # Keep script running to maintain the server
    wait $SERVER_PID
else
    print_error "Server failed to start properly"
    cleanup
    exit 1
fi