# 🚀 LegalClarify AI - Complete Deployment Guide

## 📋 Quick Start Checklist

### ✅ Prerequisites
- [ ] Node.js 18+ installed
- [ ] PostgreSQL 14+ database available
- [ ] OpenRouter API key obtained
- [ ] Perplexity API key (optional)

### ✅ Environment Setup
- [ ] Clone/download the project
- [ ] Install backend dependencies: `cd legalclarify-backend && npm install`
- [ ] Configure environment variables
- [ ] Set up database
- [ ] Install frontend dependencies: `cd lawterny-v2 && npm install`

### ✅ Testing & Launch
- [ ] Run API tests
- [ ] Start backend server
- [ ] Start frontend application
- [ ] Verify functionality

---

## 🛠️ Detailed Setup Instructions

### 1. **Environment Configuration**

Create and configure your `.env` file:

```bash
# Copy the example file
cp .env.example .env

# Edit the file with your settings
nano .env
```

**Required Environment Variables:**
```env
# Database (PostgreSQL)
DATABASE_URL="postgresql://username:password@localhost:5432/legalclarify"

# AI API Keys
OPENROUTER_API_KEY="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"
PERPLEXITY_API_KEY="your-perplexity-key-here"  # Optional but recommended

# Security
JWT_SECRET="your-super-secret-jwt-key-change-in-production"

# Server Configuration
PORT=5000
NODE_ENV=development
CORS_ORIGIN="http://localhost:5173"

# File Upload Settings
MAX_FILE_SIZE="50MB"
ALLOWED_FILE_TYPES="pdf,docx,txt,png,jpg,jpeg"
```

### 2. **Database Setup**

#### Option A: Local PostgreSQL
```bash
# Install PostgreSQL (macOS)
brew install postgresql
brew services start postgresql

# Create database
createdb legalclarify

# Update DATABASE_URL in .env
DATABASE_URL="postgresql://yourusername@localhost:5432/legalclarify"
```

#### Option B: Cloud Database (Recommended for Production)
```bash
# Use services like:
# - Supabase (free tier available)
# - Railway PostgreSQL
# - Render PostgreSQL
# - AWS RDS
# - Google Cloud SQL

# Example for Supabase:
DATABASE_URL="postgresql://postgres:[password]@[host]:5432/postgres"
```

### 3. **Backend Setup**

```bash
# Navigate to backend directory
cd legalclarify-backend

# Install dependencies
npm install

# Generate Prisma client
npm run db:generate

# Run database migrations
npm run db:migrate

# Test the setup
npm run test:api
```

### 4. **Frontend Setup**

```bash
# Navigate to frontend directory
cd ../lawterny-v2

# Install dependencies (if not already done)
npm install

# Start development server
npm run dev
```

---

## 🚀 Launch Commands

### Development Mode

#### Terminal 1 - Backend:
```bash
cd legalclarify-backend
npm run dev
```

#### Terminal 2 - Frontend:
```bash
cd lawterny-v2
npm run dev
```

### Production Mode

#### Backend:
```bash
cd legalclarify-backend
npm run start:prod
```

#### Frontend:
```bash
cd lawterny-v2
npm run build
npm run preview
```

---

## 🧪 Testing & Verification

### 1. **API Health Check**
```bash
# Check if backend is running
curl http://localhost:5000/health

# View metrics
curl http://localhost:5000/metrics

# Or use the npm script
npm run health
```

### 2. **Comprehensive API Testing**
```bash
# Run the complete test suite
npm run test:api

# This will test:
# ✓ Health endpoints
# ✓ Document upload and processing
# ✓ AI analysis pipeline
# ✓ Chat functionality
# ✓ User management
# ✓ Error handling
```

### 3. **Frontend Verification**
1. Open http://localhost:5173
2. Navigate to Tools → Document Clarify
3. Upload a sample document
4. Verify processing and analysis
5. Test the interactive document viewer
6. Try the document chat feature

---

## 📊 Monitoring & Maintenance

### Health Monitoring
```bash
# Real-time health status
watch -n 5 'curl -s http://localhost:5000/health | jq'

# View server logs
npm run logs

# Monitor system metrics
curl http://localhost:5000/metrics | jq
```

### Performance Tuning
```bash
# Database optimization
npm run db:studio  # Open Prisma Studio

# Clean up old files
node -e "
import { dbService } from './src/services/databaseService.js';
await dbService.cleanupOldFiles(30);  // 30 days
"
```

---

## 🌐 Production Deployment

### Backend Deployment (Railway/Render)

1. **Connect Repository**
   - Link your GitHub repository
   - Set up automatic deployments

2. **Environment Variables**
   ```env
   NODE_ENV=production
   DATABASE_URL=postgresql://...
   OPENROUTER_API_KEY=sk-or-v1-...
   PERPLEXITY_API_KEY=pplx-...
   JWT_SECRET=production-secret
   CORS_ORIGIN=https://your-frontend-domain.com
   ```

3. **Build Command**
   ```bash
   npm install && npx prisma generate && npx prisma migrate deploy
   ```

4. **Start Command**
   ```bash
   npm start
   ```

### Frontend Deployment (Vercel)

1. **Connect Repository**
   - Import from GitHub
   - Select `lawterny-v2` directory

2. **Build Settings**
   ```bash
   # Build Command
   npm run build
   
   # Output Directory
   dist
   
   # Install Command
   npm install
   ```

3. **Environment Variables**
   ```env
   VITE_API_URL=https://your-backend-domain.com/api
   VITE_PERPLEXITY_API_KEY=your-perplexity-key
   ```

---

## 🔧 Troubleshooting

### Common Issues & Solutions

#### 1. **Database Connection Failed**
```bash
# Check if PostgreSQL is running
pg_isready

# Test connection manually
psql $DATABASE_URL

# Verify environment variables
echo $DATABASE_URL
```

#### 2. **API Key Issues**
```bash
# Verify OpenRouter key format
echo $OPENROUTER_API_KEY | grep "sk-or-v1-"

# Test API key
curl -H "Authorization: Bearer $OPENROUTER_API_KEY" \
     https://openrouter.ai/api/v1/models
```

#### 3. **Port Already in Use**
```bash
# Find process using port 5000
lsof -i :5000

# Kill the process
kill -9 <PID>
```

#### 4. **File Upload Issues**
```bash
# Check upload directory permissions
ls -la uploads/

# Create upload directory
mkdir -p uploads temp

# Set permissions
chmod 755 uploads temp
```

#### 5. **Memory Issues**
```bash
# Check memory usage
node -e "console.log(process.memoryUsage())"

# Increase Node.js memory limit
export NODE_OPTIONS="--max-old-space-size=4096"
```

### Debug Mode
```bash
# Enable verbose logging
export LOG_LEVEL=debug
export NODE_ENV=development

# Start with debugging
npm run dev
```

---

## 📈 Performance Optimization

### Database Optimization
```sql
-- Add indexes for better performance
CREATE INDEX idx_documents_user_id ON documents(user_id);
CREATE INDEX idx_documents_status ON documents(status);
CREATE INDEX idx_explanations_document_id ON explanations(document_id);
CREATE INDEX idx_chat_sessions_user_id ON chat_sessions(user_id);
```

### Caching Strategy
```bash
# Install Redis (optional)
brew install redis
brew services start redis

# Update .env
REDIS_URL="redis://localhost:6379"
```

### File Storage Optimization
```bash
# Use cloud storage for production
# AWS S3, Google Cloud Storage, or Cloudinary
# Update environment variables accordingly
```

---

## 🔄 Updates & Maintenance

### Regular Maintenance
```bash
# Update dependencies
npm update

# Database maintenance
npm run db:migrate

# Clean up old files
npm run clean

# Health check
npm run health
```

### Backup Strategy
```bash
# Database backup
pg_dump $DATABASE_URL > backup_$(date +%Y%m%d).sql

# File backup
tar -czf files_backup_$(date +%Y%m%d).tar.gz uploads/
```

---

## 🆘 Support & Resources

### Documentation
- **API Documentation**: Available at `/api/docs` when running locally
- **Database Schema**: View with `npm run db:studio`
- **Logs**: Located in `logs/` directory

### Useful Commands
```bash
# View all available scripts
npm run

# Quick health check
npm run health

# View logs in real-time
npm run logs

# Clean restart
npm run clean && npm install && npm run dev
```

### Getting Help
1. Check the logs: `npm run logs`
2. Run health check: `npm run health`
3. Test APIs: `npm run test:api`
4. Check GitHub issues
5. Review this deployment guide

---

## ✨ Success Indicators

Your deployment is successful when:

- ✅ Health check returns `"status": "healthy"`
- ✅ All API tests pass
- ✅ Frontend loads without errors
- ✅ Document upload works
- ✅ AI analysis completes
- ✅ Interactive viewer functions
- ✅ Chat responses are generated

**🎉 Congratulations! LegalClarify AI is now running successfully!**

---

*For additional support or questions, please refer to the main README.md or create an issue in the repository.*