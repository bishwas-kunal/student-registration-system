<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0F172A,50:4338CA,100:7C3AED&height=210&section=header&text=EduRegister&fontSize=62&fontColor=FFFFFF&fontAlignY=38&desc=Student%20Registration%20System&descAlignY=62&descSize=19" width="100%" alt="EduRegister — Student Registration System" />

### A simpler registration experience. A clearer administrative workflow.

A full-stack academic platform designed to connect students, courses and administrators through one responsive interface.

[![Repository](https://img.shields.io/badge/Explore-Repository-0F172A?style=for-the-badge&logo=github)](https://github.com/bishwas-kunal/student-registration-system) ![Deployment](https://img.shields.io/badge/Railway-Deployment%20in%20progress-635BFF?style=for-the-badge&logo=railway)

[Overview](#01--product-overview) · [Experience](#02--user-experience) · [Architecture](#04--system-architecture) · [Setup](#06--getting-started) · [Deployment](#08--deployment-on-railway)

</div>

---

## 01 / Product overview

EduRegister replaces manual registration workflows with a centralized web application. Students can register and track their applications, while administrators can review registrations and manage their status. The project demonstrates full-stack development, relational database design, REST API integration, and role-based access control.

## 02 / User experience

**Design intent:** reduce registration friction for students and give administrators a clear view of pending decisions. The following describes the product's intended experience, not a formal usability research study.

| Design principle | Application |
| :--- | :--- |
| Clarity | Distinct student and administrator workflows |
| Feedback | Registration status and dashboard counters |
| Efficiency | Search, filtering and centralized review |
| Responsiveness | Layouts designed for different screen sizes |

### User journeys

```mermaid
flowchart LR
    A[Student sign in] --> B[Select course] --> C[Submit registration] --> D[Track status]
    E[Admin sign in] --> F[Review dashboard] --> G[Search or filter] --> H[Approve or reject]
```

### Feature matrix

| Student | Administrator |
| --- | --- |
| Account registration and login | Administrator login |
| Student dashboard | Administrative dashboard and summary counters |
| Course registration | Review student registrations |
| Track registration status | Approve or reject registrations |
| Access role-protected functionality | Search and filter registration records |

Additional capabilities include responsive layouts, JWT-based authentication, bcryptjs password hashing, and persistent relational storage.

## 03 / Technology stack

<div align="center">

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-0F172A?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-222222?style=for-the-badge&logo=express)
![MySQL](https://img.shields.io/badge/MySQL-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-312E81?style=for-the-badge&logo=jsonwebtokens)

</div>

| Layer | Technologies |
| --- | --- |
| Frontend | React.js, Vite, Tailwind CSS |
| Backend | Node.js, Express.js, REST APIs |
| Database | MySQL, mysql2 |
| Authentication | JSON Web Tokens (JWT), bcryptjs |
| Version control | Git, GitHub |
| Deployment target | Railway |

## 04 / System architecture

```mermaid
flowchart TD
    U[Student / Administrator] --> F[React + Vite Frontend]
    F -->|REST API / JWT| B[Node.js + Express Backend]
    B --> A[Authentication and Role-Based Authorization]
    B -->|SQL queries| D[(MySQL Database)]
```

The application follows a three-tier architecture. The frontend handles presentation, the backend handles business logic and access control, and MySQL stores application records.

### Data model

Local database: `student_registration_db`.

| Table | Purpose |
| --- | --- |
| `users` | User accounts and role information |
| `courses` | Course information |
| `registrations` | Student registration records and review status |

The schema contains three tables, verified during the local schema export. Use the project's actual schema or migration scripts as the source of truth for columns, constraints, and relationships.

## 05 / Repository structure

```text
student-registration-system/
├── backend/          # Express API and server-side logic
├── frontend/         # React application and Vite configuration
├── documentation/    # Project documentation
└── README.md
```

## 06 / Getting started

### Prerequisites

- Node.js and npm (use a version compatible with the project dependencies)
- MySQL Server and a MySQL client
- Git

### 1. Clone the repository

```bash
git clone https://github.com/bishwas-kunal/student-registration-system.git
cd student-registration-system
```

### 2. Install dependencies

```bash
npm --prefix backend install
npm --prefix frontend install
```

### 3. Configure the database and environment

Create the local database in MySQL:

```sql
CREATE DATABASE IF NOT EXISTS student_registration_db;
```

Import the project's verified SQL schema into this database using a MySQL client. If the schema is stored outside the repository, obtain it from the project maintainer. A schema-only import does not create existing users or course records.

Create a local `backend/.env` file. The following is a configuration example; match the variable names to the backend source code or its environment template.

```dotenv
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_local_mysql_password
DB_NAME=student_registration_db
JWT_SECRET=replace_with_a_secure_random_secret
PORT=5000
```

Never commit real credentials. Use a restricted database account for production.

### 4. Start the backend

```bash
npm --prefix backend run dev
```

### 5. Start the frontend

In a separate terminal:

```bash
npm --prefix frontend run dev
```

Open [http://localhost:5173](http://localhost:5173). The local API is expected on port `5000`; MySQL normally listens on port `3306`. The development frontend uses the Vite API proxy.

On Windows PowerShell, use `npm.cmd` instead of `npm` if script execution policy prevents npm from running.

### 6. Initialize administrator access

The project has previously used `scripts/seed-admin.js` with temporary `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` environment variables. Locate the script in the backend and run it from its expected working directory after configuring the database. Use a unique strong password, and remove temporary credentials after initialization. Initialize required course records using the project's approved seed procedure.

## 07 / Quality and validation

```bash
npm --prefix frontend run build
```

Previous local verification covered:

- Student signup, login, and registration workflows
- Administrator login, dashboard, and approval/rejection workflows
- Search, filtering, and dashboard counters
- Role-based access and database schema integrity
- Responsive layouts and Chrome workflows
- Frontend linting and production build

These are previously reported local checks, not a current CI certification. Production HTTPS, cross-browser compatibility, accessibility, and deployed end-to-end workflows still require verification.

## 08 / Deployment on Railway

The intended deployment uses one Railway project with three components:

```mermaid
flowchart LR
    G[GitHub] --> F[Frontend service]
    G --> B[Backend service]
    F -->|HTTPS API| B
    B -->|Private network| M[(MySQL + persistent volume)]
```

1. Connect the GitHub repository to Railway.
2. Provision MySQL with persistent storage and import the verified schema.
3. Deploy the backend using `/backend` as the service root; verify its production start script and dynamic `PORT` binding.
4. Configure database credentials and JWT secrets using Railway environment variables and private database networking.
5. Deploy the frontend from `/frontend`, using the Vite build output (`dist`) and SPA-compatible static hosting.
6. Configure the production API base URL and backend CORS origin according to the actual application configuration.
7. Initialize required demo data securely and verify all workflows over HTTPS.

**Deployment status:** MySQL has been provisioned, the local schema has been exported, and source code has been pushed to GitHub. Database import and live application deployment are not yet confirmed. No public URL has been verified. The local preview is available at [localhost:5173](http://localhost:5173) when the application is running.

<!-- Replace this comment with the verified Railway frontend URL when available. -->

## 09 / Security and privacy

- Keep `.env` files, credentials, private keys, and personal student records out of Git.
- Use strong JWT secrets and enforce authorization on the server.
- Restrict production CORS and database network access.
- Verify parameterized queries, input validation, rate limiting, and backup/restore procedures before institutional use.
- Use fictional records for public demonstrations.

## 10 / Roadmap

- Complete Railway deployment and production smoke testing.
- Expand cross-browser and accessibility verification.
- Establish automated testing and database backup procedures.

## 11 / About the developer

**Kunal** — Student developer  
GitHub: [@bishwas-kunal](https://github.com/bishwas-kunal)

---

EduRegister is an academic full-stack project demonstrating digital student registration and administrative management.

<div align="center">

**Designed for clarity. Built for practical academic workflows.**

[![GitHub](https://img.shields.io/badge/Kunal-GitHub-0F172A?style=for-the-badge&logo=github)](https://github.com/bishwas-kunal)

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0F172A,100:7C3AED&height=100&section=footer" width="100%" alt="" />

</div>
