# Architecture

```mermaid
flowchart LR
  Browser[React and Axios] -->|same-origin /api| Vite[Vite proxy]
  Vite --> API[Express API]
  API --> Auth[JWT cookie and role checks]
  API --> DB[(MySQL: users, courses, registrations)]
```

Production requires an HTTPS frontend origin and a reverse proxy that forwards `/api` to Express. Vite proxy applies to the development server.
