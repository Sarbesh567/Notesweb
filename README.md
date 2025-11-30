# Document Management System

A simple web application for uploading and managing documents.

## Features

- **Admin Panel**: Upload documents with custom display names
- **User Interface**: Browse, search, and download documents
- **File Support**: PDFs and documents of any size
- **Search**: Find documents by display name or filename
- **Download Links**: Direct download access for users

## Setup

1. Install dependencies:
   ```
   npm install
   ```

2. Start the server:
   ```
   npm start
   ```

3. Access the application:
   - User Interface: http://localhost:3000
   - Admin Panel: http://localhost:3000/admin

## Usage

### Admin
1. Go to `/admin`
2. Enter a display name for the document
3. Select file to upload
4. Click "Upload Document"

### Users
1. Visit the main page
2. Use search box to find specific documents
3. Click "Download" to get files

## File Structure

- `server.js` - Main server application
- `public/` - Frontend files
- `uploads/` - Uploaded documents storage
- `documents.json` - Document metadata database