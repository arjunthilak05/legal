#!/bin/bash

echo "🚀 Starting LegalClarify AI Development Environment"
echo "================================================="

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: package.json not found. Please run this script from the legalclarify-backend directory."
    exit 1
fi

# Check if .env file exists
if [ ! -f ".env" ]; then
    echo "⚠️  Warning: .env file not found. Copying from .env.example..."
    cp .env.example .env
    echo "✅ Created .env file. Please update it with your API keys and database URL."
fi

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Check if Prisma client is generated
if [ ! -d "node_modules/.prisma" ]; then
    echo "🗄️  Generating Prisma client..."
    npx prisma generate
fi

echo ""
echo "🔧 Environment Setup Complete!"
echo ""
echo "📋 Next Steps:"
echo "1. Update .env file with your API keys and database URL"
echo "2. Set up PostgreSQL database"
echo "3. Run 'npx prisma migrate dev' to create database tables"
echo "4. Start the server with 'npm run dev'"
echo ""
echo "🌐 Frontend:"
echo "1. Open a new terminal"
echo "2. cd lawterny-v2"
echo "3. npm run dev"
echo ""
echo "📚 Documentation: See README.md for detailed setup instructions"
echo ""
echo "Happy coding! 🎉"