@echo off
REM Starts PostgreSQL 16 (WSL Ubuntu-24.04). Run this if DB connection fails after reboot.
wsl.exe -d Ubuntu-24.04 -u root -e service postgresql start
echo PostgreSQL started on localhost:5432
