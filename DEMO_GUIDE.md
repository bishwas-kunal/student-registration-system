# Demonstration guide

1. Start the existing MySQL service and verify the database credentials in `backend/.env`.
2. In a PowerShell terminal, run `cd backend` then `npm.cmd run dev`.
3. In a second terminal, run `cd frontend` then `npm.cmd run dev`. Open http://localhost:5173.
4. Create an admin in a separate backend terminal. Set `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in that terminal, then run `node scripts/seed-admin.js`. Use a unique strong password of 12 to 72 characters. Remove the environment variables after use. Never commit them.
5. Select Get started, register a student, sign in, select a course and submit an application. Note the application ID and pending status.
6. Sign out. Sign in through Admin login. Open the application and approve or reject it; rejection requires remarks.
7. Sign out and sign in as the student again to view the updated status and remarks. Use a second student to demonstrate the other decision.
## Safe administrator seeding in PowerShell

From the project root run the following in a separate terminal. Choose a unique email and a password of at least 12 characters and at most 72 UTF-8 bytes.

~~~powershell
cd backend
$env:ADMIN_NAME = Read-Host 'Admin name'
$env:ADMIN_EMAIL = Read-Host 'Admin email'
$credential = Get-Credential -UserName $env:ADMIN_EMAIL -Message 'Enter the new admin password'
try {
  $env:ADMIN_PASSWORD = $credential.GetNetworkCredential().Password
  node scripts/seed-admin.js
} finally {
  Remove-Item Env:ADMIN_PASSWORD,Env:ADMIN_NAME,Env:ADMIN_EMAIL
  Remove-Variable credential
}
~~~

For the complete demo, follow MANUAL_TEST_CHECKLIST.md.
