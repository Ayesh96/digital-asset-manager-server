# Auth Module

## Overview
The Auth module handles user authentication, registration, and session management. It uses Passport.js with a local strategy for authentication and maintains user sessions.

## Components
- **Service**: `AuthService` handles registration logic, password hashing, and user verification.
- **Controller**: `AuthController` manages HTTP requests for auth operations.
- **Routes**: Defined in `auth.routes.ts`.

## Key Features
- **Registration**: Creates a new user and automatically provisions a default team for them.
- **Authentication**: Uses `scrypt` for secure password hashing.
- **Session Management**: Integrates with Express Session and Passport.

## API Endpoints

### Register
- **URL**: `/register`
- **Method**: `POST`
- **Body**: `username`, `password`, `email`, `name`.
- **Description**: Registers a new user and creates their default team.

### Login
- **URL**: `/login`
- **Method**: `POST`
- **Body**: `username`, `password`.
- **Description**: Authenticates the user and establishes a session.

### Logout
- **URL**: `/logout`
- **Method**: `POST`
- **Description**: Terminates the user session.

### Get Current User
- **URL**: `/user`
- **Method**: `GET`
- **Description**: Returns the currently authenticated user.

### Set Password
- **URL**: `/set-password`
- **Method**: `POST`
- **Auth Required**: Yes
- **Body**: `newPassword`, `username`.
- **Description**: Updates the user's password.

## Dependencies
- `Passport`: Authentication middleware.
- `scrypt`: Node.js crypto module for password hashing.
