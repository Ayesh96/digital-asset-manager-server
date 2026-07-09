# Storage Module

## Overview
The Storage module implements the Repository pattern to abstract data access logic from the business logic (controllers/services). It provides a unified interface `IStorage` for all database operations.

## Components
- **Interface**: `IStorage` defines the contract for data access.
- **Implementation**: `DatabaseStorage` implements `IStorage` using Drizzle ORM.

## Key Responsibilities
- **User Management**: CRUD operations for users.
- **Team Management**: Handling teams, members, and invitations.
- **Asset Management**: Complex queries for assets, versions, and filtering.
- **Comments**: Handling threaded comments.
- **Analytics**: Aggregating data for stats and trends.
- **Session Store**: Managing PostgreSQL-backed sessions.
