# Database Module

## Overview
The Database module handles the connection to the PostgreSQL database and defines the data schema using Drizzle ORM.

## Components
- **Schema**: `schema.ts` defines the database tables and relationships.
- **Connection**: `index.ts` sets up the connection pool.
- **Migrations**: `migrate.ts` handles database migrations.

## Data Schema
- **Users**: System users.
- **Teams**: Workspaces owned by users.
- **TeamMembers**: Many-to-many link between users and teams.
- **Assets**: Main resource entity.
- **AssetVersions**: Version history for assets.
- **Comments**: Threaded discussions on asset versions.
- **Invitations**: Pending team invites.
