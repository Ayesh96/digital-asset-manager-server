# Analytics Module

## Overview
The Analytics module provides endpoints to retrieve statistical data and trends related to assets and system usage. It is primarily used for dashboard visualizations.

## Components
- **Controller**: `AnalyticsController` handles the request processing.
- **Routes**: Defined in `analytics.routes.ts`.

## API Endpoints

### Get Asset Statistics
- **URL**: `/stats`
- **Method**: `GET`
- **Auth Required**: Yes
- **Description**: Retrieves aggregate statistics about assets (e.g., total count, storage usage).

### Get Upload Trends
- **URL**: `/trends`
- **Method**: `GET`
- **Auth Required**: Yes
- **Description**: Retrieves data showing upload activity over time.

## Dependencies
- `IStorage`: Interface for data access.
- `isAuthenticated`: Middleware to ensure user is logged in.
