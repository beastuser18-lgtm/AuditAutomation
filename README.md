# Click Audit - Professional Web Page Audit Tool

A full-stack application for auditing and analyzing clickable elements on web pages using Playwright automation and React UI.

## 📦 Project Structure

```
ClickAudit/
├── backend/
│   ├── server.js              # Express API server
│   ├── auditClicks.js         # Standalone audit script
│   ├── package.json           # Backend dependencies
│   └── node_modules/          # Dependencies after npm install
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx            # Main React component
│   │   ├── App.css            # Component styles
│   │   ├── main.jsx           # Entry point
│   │   └── index.css          # Global styles
│   ├── index.html             # HTML template
│   ├── vite.config.js         # Vite configuration
│   ├── .env                   # Environment variables
│   ├── package.json           # Frontend dependencies
│   └── node_modules/          # Dependencies after npm install
│
└── README.md                  # This file
```

## 🚀 Quick Start

### Prerequisites
- Node.js v14 or higher
- npm or yarn

### Installation & Startup

**Step 1: Install Backend**
```bash
cd backend
npm install
```

**Step 2: Install Frontend**
```bash
cd ../frontend
npm install
```

**Step 3: Start Backend (Terminal 1)**
```bash
cd backend
npm start
```
✓ API runs on `http://localhost:3001`

**Step 4: Start Frontend (Terminal 2)**
```bash
cd frontend
npm run dev
```
✓ Frontend opens on `http://localhost:5173`

## 📋 Available Scripts

### Backend
```bash
npm start      # Start API server (port 3001)
npm run audit  # Run standalone audit script
```

### Frontend
```bash
npm run dev    # Start dev server with hot reload (port 5173)
npm run build  # Create production build
npm run preview # Preview production build
```

## 🔌 API Endpoints

### Health Check
```
GET http://localhost:3001/health
```

### Start Audit
```
POST http://localhost:3001/api/click-audit
Content-Type: application/json

{
  "url": "https://www.example.com"
}
```

## ✨ Features

✅ Express API with CORS  
✅ Playwright browser automation  
✅ Element detection & DOM tracking  
✅ React UI with modern design  
✅ Real-time report generation  
✅ JSON export functionality  
✅ Responsive design  
✅ Summary dashboard  
✅ Detailed results table  

## 🔧 Configuration

### Backend
Edit `backend/server.js`:
- PORT: Default 3001
- Headless mode: Change `headless: true/false`
- Timeouts: Adjust as needed

### Frontend
Edit `frontend/.env`:
```env
VITE_API_URL=http://localhost:3001
```

## 🐛 Troubleshooting

**Port already in use:**
```bash
netstat -ano | findstr :3001
taskkill /PID <PID> /F
```

**Playwright not found:**
```bash
npx playwright install
```

**Can't connect:**
- Check both servers running
- Verify VITE_API_URL in frontend/.env
- Test API: `http://localhost:3001/health`

## 📊 Report Format

```json
{
  "url": "...",
  "timestamp": "...",
  "summary": {
    "total": 42,
    "success": 35,
    "failure": 5,
    "error": 2,
    "successRate": "83.33"
  },
  "results": [...]
}
```

## 📁 Directory Organization

```
backend/          # API server & scripts
├── server.js
├── auditClicks.js
└── package.json

frontend/         # React UI
├── src/
│   ├── App.jsx
│   ├── App.css
│   └── ...
├── vite.config.js
└── package.json
```

## 🌐 Browser Support

Chrome ✅ | Edge ✅ | Firefox ✅ | Safari ✅

## 📄 License

ISC

## 👤 Author

Prasad Gore

## 💡 Tips

1. Use complete URLs with https://
2. Let pages fully load before auditing
3. Review results in Summary and Details tabs
4. Download reports for record-keeping
5. Check browser console for errors (F12)

## 🚢 Deployment

### Backend
```bash
cd backend
npm install --production
npm start
```

### Frontend
```bash
cd frontend
npm run build
# Deploy dist/ folder
```

---

**Version 1.0.0** - Full-stack Click Audit Application
