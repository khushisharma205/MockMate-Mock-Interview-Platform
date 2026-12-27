# MockMate – MERN Mock Interview Platform

MockMate is a full-stack mock interview practice and live interview booking platform built using **React.js, Node.js, Express.js, MongoDB, and JWT Authentication**.

It helps users prepare for technical interviews through role-based questions, timed practice sessions, answer saving, performance analytics, and interview booking.

Interview evaluation uses rule-based keyword matching. It is not AI-generated.

## 🌐 Live Application

| Service | URL |
|---|---|
| **Frontend (Live Website)** | https://mockmate-frontend-khfi.onrender.com |
| **Backend (Live API)** | https://mockmate-backend-3y9i.onrender.com |
| **Backend Health Check** | https://mockmate-backend-3y9i.onrender.com/api/health |

**Live Website:**  
https://mockmate-frontend-khfi.onrender.com

## ✨ Features

### 1. Authentication
- User registration and login.
- JWT-based authentication.
- Password hashing using bcrypt.
- Protected routes.
- Role-based access control.
- Secure admin routes.

### 2. Interview Practice
- Role-based technical interview questions.
- Categories and difficulty levels.
- Timed interview sessions.
- Automatic timer countdown.
- Answer autosave.
- Previous and next question navigation.
- Automatic submission when time expires.

### 3. Results and Evaluation
- Automatic answer evaluation using keyword matching.
- Individual question scores.
- Overall interview score.
- Attempted and unanswered question counts.
- Expected answers and improvement suggestions.
- Detailed answer review.

### 4. Dashboard and Analytics
- Total completed interviews.
- Average score.
- Best score.
- Latest interview score.
- Questions attempted and unanswered.
- Interview score trends.
- Role-wise performance.
- Strong and weak topic analysis.
- Recent interview activity.

### 5. Question Bank and Bookmarks
- Browse technical interview questions.
- View question details.
- Bookmark questions.
- Remove saved bookmarks.
- Explore questions by role and category.

### 6. Interview History
- View completed interviews.
- Filter by role, category, and difficulty.
- Sort interviews by newest or oldest.
- Pagination.
- View previous interview results.

### 7. Live Interview Booking
- Book live interview sessions.
- Manage booking statuses.
- Cancel bookings.
- Duplicate booking protection.
- Past-date booking protection.
- User-specific booking access.
- WhatsApp click-to-chat notification support.

### 8. Admin Panel
- Protected admin routes.
- Server-side role verification.
- Admin dashboard and management functionality.

## 🛠️ Tech Stack

**Frontend**
- React.js
- JavaScript
- Vite
- React Router
- Context API
- Axios
- CSS

**Backend**
- Node.js
- Express.js
- REST APIs
- JWT Authentication
- bcryptjs
- Helmet
- CORS

**Database**
- MongoDB
- MongoDB Atlas
- Mongoose

**Deployment and Tools**
- Git
- GitHub
- Render
- VS Code
- npm

## 📁 Project Structure

```text
MockMate/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   └── ...
│   ├── .env.example
│   └── package.json
│
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── seed/
│   ├── tests/
│   ├── app.js
│   ├── server.js
│   ├── .env.example
│   └── package.json
│
├── .gitignore
├── README.md
└── PROJECT_AUDIT_REPORT.md
```

## ⚙️ Requirements

- Node.js 18 or newer
- npm
- MongoDB Atlas account
- Git
- GitHub account

## 💻 Local Installation and Setup

### Step 1: Clone the Repository

```bash
git clone https://github.com/khushisharma205/mockmate-mock-interview-platform.git

cd mockmate-mock-interview-platform
```

### Step 2: Backend Setup

```bash
cd server

npm install
```

Create the backend environment file:

```powershell
Copy-Item .env.example .env
```

Configure `server/.env`:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_private_jwt_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

Generate a secure JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Seed the interview questions:

```bash
npm run seed
```

Start the backend:

```bash
npm run dev
```

Backend runs at:

`http://localhost:5000`

Health check:

`http://localhost:5000/api/health`

### Step 3: Frontend Setup

Open a second terminal:

```bash
cd client

npm install
```

Create the frontend environment file:

```powershell
Copy-Item .env.example .env
```

Configure `client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

Frontend runs at:

`http://localhost:5173`

## 🔐 Environment Variables

### Backend Environment

| Variable | Description |
|---|---|
| PORT | Backend server port |
| MONGODB_URI | MongoDB Atlas connection string |
| JWT_SECRET | Private JWT signing secret |
| JWT_EXPIRES_IN | JWT token expiration |
| CLIENT_URL | Allowed frontend origin for CORS |

Multiple frontend origins can be separated by commas.

Example:

```env
CLIENT_URL=http://localhost:5173,https://mockmate-frontend-khfi.onrender.com
```

### Frontend Environment

| Variable | Description |
|---|---|
| VITE_API_URL | Backend API base URL |

Production value:

```env
VITE_API_URL=https://mockmate-backend-3y9i.onrender.com/api
```

**Security Note:** Never commit `.env` files, database credentials, or JWT secrets to GitHub. Frontend environment variables prefixed with `VITE_` are exposed in the browser and must never contain private credentials.

## 🚀 Production Deployment – Render

MockMate is deployed using Render.

### Backend Deployment

- Service Type: Web Service
- Runtime: Node.js
- Root Directory: `server`
- Build Command: `npm install`
- Start Command: `npm start`
- Database: MongoDB Atlas

Production environment variables:

```env
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_private_jwt_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=https://mockmate-frontend-khfi.onrender.com
```

Render automatically provides the production PORT.

Backend URL:

https://mockmate-backend-3y9i.onrender.com

### Frontend Deployment

- Service Type: Static Site
- Root Directory: `client`
- Build Command: `npm install && npm run build`
- Publish Directory: `dist`

Frontend environment variable:

```env
VITE_API_URL=https://mockmate-backend-3y9i.onrender.com/api
```

For React Router direct URLs and page refreshes, configure this Render rewrite:

| Source | Destination | Action |
|---|---|---|
| `/*` | `/index.html` | Rewrite (200) |

Frontend URL:

https://mockmate-frontend-khfi.onrender.com

## 🧪 Testing and Quality Assurance

The project has undergone functional and API testing.

Verified checks include:

- Backend automated tests: 37 passed.
- Frontend production build: successful.
- User registration and login.
- JWT authentication and protected routes.
- Admin authorization.
- Interview timer and timeout submission.
- Answer autosave across navigation and refresh.
- Interview result calculation.
- Dashboard statistics and analytics.
- Interview history filters, sorting, and pagination.
- Bookmark creation and removal.
- Booking cancellation.
- Duplicate and past-date booking protection.
- User booking ownership and access protection.
- Invalid and expired JWT handling.
- Responsive layouts for desktop, tablet, and mobile.

### Live Application Verification

The deployed application was tested successfully for:

- Registration and login.
- Dashboard loading.
- Practice interview completion.
- Result generation.
- Saving completed interview results.
- Dashboard statistics and analytics updates.

## 📱 WhatsApp Notifications

The application generates a WhatsApp click-to-chat link for bookings with a valid WhatsApp number.

An admin can open the link and manually send a notification.

Automatic WhatsApp messaging is not enabled. It would require WhatsApp Cloud API configuration and backend credentials.

## 🔒 Security

- Password hashing with bcrypt.
- JWT-based authentication.
- Protected API routes.
- Server-side role verification.
- User-specific data access.
- Helmet security headers.
- CORS origin restrictions.
- Input and booking validation.
- Environment variables for sensitive credentials.

## 👩‍💻 Author

**Khushi Kumari**

MCA Graduate | Full Stack Developer

**GitHub:**  
https://github.com/khushisharma205

## 📄 License

This project is developed for learning, interview preparation, and portfolio demonstration purposes.