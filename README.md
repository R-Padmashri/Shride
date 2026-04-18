# College Carpool Application

A full-stack web application for college students to find and share rides using the MERN stack (MongoDB, Express.js, React.js, Node.js).

## Features

- User authentication and authorization
- Create and manage ride listings
- Search for available rides
- Real-time messaging between users
- Ride history and ratings
- Responsive design with Tailwind CSS

## Tech Stack

### Backend
- Node.js
- Express.js
- MongoDB with Mongoose
- JWT for authentication
- bcryptjs for password hashing
- CORS for cross-origin requests

### Frontend
- React.js with Vite
- React Router for navigation
- Tailwind CSS for styling
- Axios for API calls
- Context API for state management

## Project Structure

```
carpool/
├── backend/                 # Node.js + Express server
│   ├── controllers/         # Route controllers
│   ├── middleware/          # Custom middleware
│   ├── models/             # Mongoose models
│   ├── routes/             # API routes
│   ├── config/             # Configuration files
│   ├── .env               # Environment variables
│   └── server.js          # Main server file
├── frontend/               # React.js application
│   ├── src/
│   │   ├── components/     # Reusable components
│   │   ├── pages/         # Page components
│   │   ├── hooks/         # Custom React hooks
│   │   ├── utils/         # Utility functions
│   │   ├── context/       # React Context
│   │   └── App.jsx        # Main App component
│   ├── public/            # Static assets
│   └── index.html         # HTML template
└── README.md              # This file
```

## Setup Instructions

### Prerequisites
- Node.js (v16 or higher)
- MongoDB (local or MongoDB Atlas)
- npm or yarn

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file in the backend directory with the following variables:
   ```
   PORT=5000
   MONGODB_URI=mongodb://localhost:27017/carpool
   JWT_SECRET=your_jwt_secret_here
   NODE_ENV=development
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```

The backend will run on `http://localhost:5000`

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

The frontend will run on `http://localhost:5173`

### Database Setup

1. Make sure MongoDB is running locally or use MongoDB Atlas
2. The application will automatically create the necessary collections when you first run it

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/profile` - Get user profile (protected)

### Rides
- `GET /api/rides` - Get all rides
- `POST /api/rides` - Create a new ride (protected)
- `GET /api/rides/:id` - Get ride by ID
- `PUT /api/rides/:id` - Update ride (protected)
- `DELETE /api/rides/:id` - Delete ride (protected)

### Users
- `GET /api/users` - Get all users
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/:id` - Update user profile (protected)

## Development

### Running Both Servers

You can run both servers simultaneously using the root package.json scripts:

```bash
# Install root dependencies
npm install

# Run both servers
npm run dev
```

### Environment Variables

Make sure to set up your environment variables properly:

- `PORT`: Backend server port (default: 5000)
- `MONGODB_URI`: MongoDB connection string
- `JWT_SECRET`: Secret key for JWT tokens
- `NODE_ENV`: Environment (development/production)

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request
