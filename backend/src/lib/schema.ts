import fs from 'fs';
import path from 'path';
export const ADMIN_SCHEMA=fs.readFileSync(path.join(__dirname,'../../migrations/003_administration.sql'),'utf8');
export const POSTGRES_SCHEMA = ['001_initial.sql','002_multiple_programme_requests.sql','003_administration.sql'].map(file=>fs.readFileSync(path.join(__dirname,'../../migrations',file),'utf8')).join('\n');
