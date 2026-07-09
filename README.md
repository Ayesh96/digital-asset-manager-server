# Digital Asset Manager — Server

A Node.js/Express backend for a comprehensive digital asset management platform. Upload, organize, and collaborate on assets with team workflows, approval processes, version control, commenting, analytics, and secure public share links.

## Tech Stack

- **Runtime**: Node.js with Express.js 4.21
- **Database**: PostgreSQL 16 + Drizzle ORM 0.44
- **Authentication**: Firebase Admin SDK 13.6 + Passport.js 0.7
- **File Handling**: Multer 2.0 for multipart uploads
- **File Processing**: Sharp 0.33 (images), fluent-ffmpeg 2.1 (video)
- **Email**: Resend 6.9
- **Object Storage**: Cloudflare R2 or S3-compatible endpoints
- **TypeScript**: 5.6

## Prerequisites

- Node.js 18+ and npm
- PostgreSQL 16 (local or Docker)
- Firebase project with service account
- Cloudflare R2 bucket (or S3-compatible storage)
- Resend account for email delivery

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment:**
   ```bash
   cp .env.example .env
   ```
   Fill in values for PostgreSQL, Firebase, Cloudflare R2, and Resend.

3. **Run database migrations:**
   ```bash
   npm run dz:migrate
   ```

4. **Start development server:**
   ```bash
   npm run dev
   ```
   Server runs on `http://localhost:3071` by default.

## Available Scripts

- `npm run dev` — Development mode with file watching
- `npm run build` — Compile TypeScript to JavaScript
- `npm start` — Production mode (requires build)
- `npm run check` — TypeScript type checking
- `npm run dz:generate` — Generate new database migrations
- `npm run dz:migrate` — Apply pending migrations
- `npm run dz:status` — Check migration status
- `npm run seed:plans` — Seed subscription plans

## Environment Variables

Key variables from `.env.example`:
- `DATABASE_URL` — PostgreSQL connection string
- `SESSION_SECRET` — Session encryption key
- `PORT` — Server port (default: 3071)
- `FIREBASE_SERVICE_ACCOUNT_PATH` — Path to Firebase service account JSON
- `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_ENDPOINT`, `R2_BUCKET_NAME` — Cloudflare R2 config
- `RESEND_API_KEY`, `MAIL_FROM` — Email configuration
- `CLIENT_URL` — Frontend URL for CORS

## Project Status

This is an **archived, no-longer-maintained** project published as a reference implementation and showcase. 

**Known Limitations:**
- No automated test suite
- No pagination on list endpoints
- Uploads stored on local/mounted disk (not synced to R2 in all code paths)
- Requires manual Firebase project setup and key management

**External Services Required:**
- Firebase for authentication and user management
- Cloudflare R2 (or S3-compatible service) for object storage
- PostgreSQL for data persistence
- Resend for email delivery

For deployment, see the separate frontend repository (`/client`).
