# Gym Backend

Gym Membership Management Backend System using Node.js, Express, MongoDB, JWT, and bcrypt.

## Features

- User authentication and authorization
- Membership management
- Attendance tracking
- Trainer route support
- Production-ready middleware: CORS, Helmet, Morgan

## Requirements

- Node.js 18+ or compatible
- MongoDB instance or Atlas cluster

## Installation

1. Clone the repository or copy the project files.
2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file in the project root with the following values:

```env
MONGODB_URI=<your-mongodb-connection-string>
JWT_SECRET=<your-jwt-secret>
PORT=5000
```

4. Start the server:

```bash
npm run dev
```

or for production:

```bash
npm start
```

## Available Scripts

- `npm run dev` - Start the server with `nodemon` for development
- `npm start` - Start the server with `node`

## Default Endpoints

- `GET /` - Health check and confirmation that backend is running
- `GET /api/health` - API health status

## Main Routes

- `POST /api/auth` - Authentication routes
- `POST /api/membership` - Membership management
- `POST /api/attendance` - Attendance tracking
- `POST /api/trainer` - Trainer-related operations

> Route files are located in the `routes/` directory.

## Project Structure

- `server.js` - Application entry point
- `routes/` - Express route definitions
- `models/` - Mongoose schema definitions
- `middleware/` - Authentication and request middleware

## License

MIT
