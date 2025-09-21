# Legal AI Platform - Complete Legal Research & Document Analysis System

## 🏛️ Project Overview

A comprehensive legal AI platform combining **Lawterny v2** (frontend) and **LegalClarify AI** (backend) for Indian legal research and document analysis.

## 🚀 Features

### Frontend (Lawterny v2)
- 🎨 **Elegant Dark UI** with gold accents and glassmorphic design
- ⚡ **AI-powered search** for Indian legal precedents
- 📱 **Mobile-first responsive design**
- 🎭 **Smooth animations** with Framer Motion
- 🔍 **Top 3 relevant precedents** with case details
- 💾 **Local storage** for search history and API key
- 🚀 **No backend required** - everything runs in the browser

### Backend (LegalClarify AI)
- 📄 **Document Processing Pipeline** - Multi-format support with OCR
- 🤖 **AI Analysis System** - OpenRouter + Perplexity integration
- 💬 **Interactive Chat** - Document-specific Q&A with AI
- 📊 **Advanced Analytics** - Risk assessment and complexity detection
- 🔒 **Production-Ready** - Security, monitoring, and error handling
- 🗄️ **Database Integration** - PostgreSQL with Prisma ORM

## 🛠️ Tech Stack

### Frontend
- **React 18.2.0** + **Vite 4.5.0**
- **Framer Motion 12.23.0** for animations
- **Tailwind CSS** for styling
- **React Router DOM 7.6.3** for routing

### Backend
- **Node.js** + **Express.js**
- **Prisma ORM** + **PostgreSQL**
- **OpenRouter API** + **Perplexity AI**
- **Multer** for file uploads
- **Winston** for logging

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL (for full backend features)
- API Keys: OpenRouter + Perplexity

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/arjunthilak05/legal.git
   cd legal
   ```

2. **Install dependencies**
   ```bash
   npm run install:all
   ```

3. **Configure environment**
   ```bash
   cp .env.example .env
   # Edit .env with your API keys and database URL
   ```

4. **Start development servers**
   ```bash
   # Start both frontend and backend
   npm run dev:full
   
   # Or start individually
   npm run dev:frontend  # Frontend on http://localhost:3000
   npm run dev:backend   # Backend on http://localhost:5000
   ```

## 🌐 Access Points

- **Frontend**: http://localhost:3000/
- **Backend API**: http://localhost:5000/api
- **Health Check**: http://localhost:5000/health
- **Metrics**: http://localhost:5000/metrics

## 📁 Project Structure

```
legal/
├── lawterny-v2/           # Frontend React app
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── App.jsx        # Main app component
│   │   └── main.jsx       # Entry point
│   └── package.json
├── legalclarify-backend/  # Backend Node.js app
│   ├── src/
│   │   ├── controllers/   # API controllers
│   │   ├── services/      # Business logic
│   │   ├── middleware/    # Express middleware
│   │   └── routes/        # API routes
│   └── prisma/            # Database schema
├── src/                   # Shared backend code
├── server.js              # Main server file
├── package.json           # Root package.json
└── .env                   # Environment variables
```

## 🔧 Available Scripts

- `npm run dev` - Start backend development server
- `npm run dev:frontend` - Start frontend development server
- `npm run dev:full` - Start both servers concurrently
- `npm run build` - Build frontend for production
- `npm run test:api` - Test API endpoints
- `npm run health` - Check server health
- `npm run install:all` - Install all dependencies

## 🎯 Key Features

### Legal Research Tools
- **Precedent Chat** - AI-powered legal precedent finder
- **Section Search** - Legal section and article lookup
- **Case Analyzer** - Advanced case analysis and comparison
- **Document Clarify** - Document processing and analysis

### AI Capabilities
- **Multi-stage Analysis** - Document understanding and risk assessment
- **Contextual Explanations** - Plain English explanations for legal terms
- **Real-time Chat** - Document-specific Q&A with AI
- **OCR Processing** - Text extraction from images and PDFs

## 🔑 Environment Variables

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# Database
DATABASE_URL="postgresql://username:password@localhost:5432/legalclarify"

# API Keys
OPENROUTER_API_KEY="sk-or-v1-your_key_here"
PERPLEXITY_API_KEY="pplx-your_key_here"

# Security
JWT_SECRET="your_jwt_secret_here"
CORS_ORIGIN="http://localhost:3000"
```

## 📚 Documentation

- [Frontend README](lawterny-v2/README.md) - Frontend setup and features
- [Backend README](legalclarify-backend/README.md) - Backend API documentation
- [Deployment Guide](DEPLOYMENT.md) - Production deployment instructions

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details

## 🙏 Acknowledgments

- Built for the Indian legal community
- Powered by OpenRouter and Perplexity AI
- Designed with modern web technologies

---

**Ready to revolutionize legal research? Start with `npm run dev:full` and explore the future of legal technology!** 🚀
