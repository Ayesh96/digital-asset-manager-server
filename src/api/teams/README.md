# Teams Module

## Overview
The Teams module manages team structures, memberships, and the invitation system. It allows team owners to invite other users to join their workspace.

## Components
- **Service**: `TeamsService` handles invitation logic, member management, and team operations.
- **Controller**: `TeamsController` manages HTTP requests.
- **Routes**: Defined in `teams.routes.ts`.

## Key Features
- **Invitations**: Generate time-limited (7 days) invitation tokens.
- **Role Management**: Owners can invite and remove members.
- **Auto-Provisioning**: Accepting an invitation creates a user account if one doesn't exist.

## API Endpoints

### Invite User
- **URL**: `/invitations`
- **Method**: `POST`
- **Body**: `teamId`, `email`, `role`, `inviterId`.
- **Description**: Creates an invitation link for the specified email.

### Get Invitation
- **URL**: `/invitations/:token`
- **Method**: `GET`
- **Description**: Validates and retrieves invitation details.

### Accept Invitation
- **URL**: `/invitations/:token/accept`
- **Method**: `POST`
- **Description**: Accepts the invitation, adding the user to the team. Creates a new user if necessary.

### Get Team Members
- **URL**: `/members/:userId`
- **Method**: `GET`
- **Description**: Retrieves the list of members in the team associated with the user/team ID.

### Remove Team Member
- **URL**: `/members/:userId`
- **Method**: `DELETE`
- **Description**: Removes a member from the team (Owner only).

## Data Models
- **Team**: Represents a workspace.
- **TeamMember**: Link between User and Team with a role.
- **Invitation**: Temporary record for pending team joins.
