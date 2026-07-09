# Assets Module

## Overview
The Assets module is the core component of Digital Asset Manager, responsible for managing digital assets (files and links). It handles asset creation, retrieval, deletion, and version control. It supports file uploads via Multer and stores metadata in the database.

## Components
- **Service**: `AssetsService` contains the business logic for asset management.
- **Controller**: `AssetsController` handles HTTP requests.
- **Routes**: Defined in `assets.routes.ts`.

## Key Features
- **File Uploads**: Supports various file types (Images, Videos, Documents) up to 50MB.
- **Versioning**: Assets can have multiple versions.
- **Team Scoping**: Assets are associated with teams.
- **Filtering**: Retrieve assets based on filters.

## API Endpoints

### List Assets
- **URL**: `/`
- **Method**: `GET`
- **Auth Required**: Yes
- **Query Params**: Filters, `teamId`.

### Create Asset
- **URL**: `/`
- **Method**: `POST`
- **Auth Required**: Yes
- **Content-Type**: `multipart/form-data`
- **Body**: `title`, `description`, `status`, `priority`, `file` (optional), `url` (optional).

### Get Asset Details
- **URL**: `/:id`
- **Method**: `GET`
- **Auth Required**: Yes

### Delete Asset
- **URL**: `/:id`
- **Method**: `DELETE`
- **Auth Required**: Yes

### Create Asset Version
- **URL**: `/:id/versions`
- **Method**: `POST`
- **Auth Required**: Yes
- **Content-Type**: `multipart/form-data`
- **Body**: `version`, `changes`, `file` (optional), `url` (optional).

### Get Asset Versions
- **URL**: `/:id/versions`
- **Method**: `GET`
- **Auth Required**: Yes

### Update Asset Version
- **URL**: `/versions/:id`
- **Method**: `PATCH`
- **Auth Required**: Yes
- **Body**: Updates to version metadata (e.g., tags, due date).

## Data Models
- **Asset**: Represents the main asset entity.
- **AssetVersion**: Represents a specific version of an asset.
