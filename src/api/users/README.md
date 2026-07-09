# Users Module

## Overview
The Users module provides administrative access to user data. Currently, it supports retrieving a list of all users in the system.

## Components
- **Controller**: `UsersController` handles the request.
- **Routes**: Defined in `users.routes.ts`.

## API Endpoints

### Get All Users
- **URL**: `/`
- **Method**: `GET`
- **Auth Required**: Yes
- **Description**: Retrieves a list of all registered users.

## Dependencies
- `IStorage`: Used to fetch user data.
