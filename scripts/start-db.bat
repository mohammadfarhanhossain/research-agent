@echo off
REM Starts PostgreSQL 16 (WSL Ubuntu-24.04) and keeps the distro alive.
REM Run this after a reboot if the DB connection fails.
REM NOTE: "-e" does not resolve PATH, so go through bash -c.
wsl.exe -d Ubuntu-24.04 -u root -e bash -c "service postgresql start && pg_isready -h localhost -p 5432"
if errorlevel 1 (
  echo PostgreSQL failed to start.
  exit /b 1
)
echo PostgreSQL started on localhost:5432
