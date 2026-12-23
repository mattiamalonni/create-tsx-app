import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

// In production the variables usually come from the platform, without a file
if (existsSync('.env')) loadEnvFile();
