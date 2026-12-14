# AI Resume Builder

An AI-powered resume builder with resume management, cover letter generation, and ATS analysis.

## Features

- Create and manage resumes
- Generate resume content and cover letters with Gemini
- Analyze resumes against job descriptions
- User sign-up and sign-in

## Technology

- Frontend: React, Vite, Tailwind CSS
- Backend: Java 21, Spring Boot, Spring Security, JPA
- Database: MySQL
- AI: Google Gemini API

## Prerequisites

- Java 21
- Node.js and npm
- MySQL
- A Gemini API key for AI-powered features

## Configuration

The backend connects to a local MySQL database named `resume_builder` by default. Set the database password in the environment rather than adding it to a tracked file.

In PowerShell, before starting the backend:

```powershell
$env:DB_PASSWORD = "your-local-mysql-password"
```

The frontend reads the Gemini API key from `frontend/.env.local`. Start from the example file and add your own key:

```powershell
Copy-Item frontend/.env.example frontend/.env.local
```

Edit `frontend/.env.local` and set `VITE_GEMINI_API_KEY`. Do not commit `.env.local` or share your API key.

## Run locally

In one terminal, start the backend from the `demo` directory:

```powershell
cd demo
.\mvnw.cmd spring-boot:run
```

In another terminal, install and start the frontend:

```powershell
cd frontend
npm install
npm run dev
```

Open the frontend URL printed by Vite (normally http://localhost:5173). The backend listens on http://localhost:8080.
