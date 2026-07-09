# Comments Module

## Overview
The Comments module enables collaboration by allowing users to post comments on specific versions of assets. It supports threaded conversations through nested replies.

## Components
- **Service**: `CommentsService` handles comment creation and retrieval, including nesting logic.
- **Controller**: `CommentsController` manages HTTP requests.
- **Routes**: Defined in `comments.routes.ts`.

## Key Features
- **Threaded Comments**: Supports nested replies via `parentId`.
- **Version Scoped**: Comments are attached to specific asset versions, not just the asset itself.

## API Endpoints

### Get Comments
- **URL**: `/:id/comments`
- **Method**: `GET`
- **Auth Required**: Yes
- **Description**: Retrieves comments for a specific asset version ID. Returns a nested structure (replies included).

### Create Comment
- **URL**: `/:id/comments`
- **Method**: `POST`
- **Auth Required**: Yes
- **Body**: `content`, `parentId` (optional).
- **Description**: Creates a new comment on an asset version.

## Data Models
- **Comment**: Represents a user comment with content, timestamp, and optional parent reference.
