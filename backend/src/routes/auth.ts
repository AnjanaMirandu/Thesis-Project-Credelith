import express from 'express';
import { store as db, isUniqueViolation } from '../lib/store';
import { asyncRoute } from '../lib/asyncRoute';
import { hashPassword, comparePassword, signJwt, createId } from '../lib/auth';
const router = express.Router();
router.post('/register', asyncRoute(async (req, res) => {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const { password, role = 'student' } = req.body;
    if (role !== 'student')
        return res.status(403).json({ error: 'Public registration creates student accounts only.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
        return res.status(400).json({ error: 'Enter a valid email address.' });
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72)
        return res.status(400).json({ error: 'Use at least 8 characters (maximum 72 UTF-8 bytes) for your password.' });
    const id = createId();
    try {
        if ((await db.prepare('SELECT id FROM users WHERE email = ?').get(email)))
            return res.status(409).json({ error: 'This email is already registered.' });
        const password_hash = await hashPassword(password);
        (await db.prepare('INSERT INTO users (id, email, password_hash, role) VALUES (?, ?, ?, ?)').run(id, email, password_hash, role));
        res.json({ id, email, role });
    }
    catch (e) {
        if (isUniqueViolation(e)) return res.status(409).json({ error: 'This email is already registered.' });
        res.status(500).json({ error: 'Failed to create user' });
    }
}));
router.post('/login', asyncRoute(async (req, res) => {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body.password;
    if (!email || typeof password !== 'string' || !password)
        return res.status(400).json({ error: 'Email and password are required.' });
    const user = (await db.prepare('SELECT * FROM users WHERE email = ?').get(email));
    if (!user)
        return res.status(401).json({ error: 'Invalid credentials' });
    let ok = false;
    try {
        ok = await comparePassword(password, user.password_hash);
    }
    catch {
        return res.status(500).json({ error: 'Unable to sign in. Please try again.' });
    }
    if (!ok)
        return res.status(401).json({ error: 'Invalid credentials' });
    const portal=req.body.portal;
    if(portal!==undefined && !['student','admin'].includes(portal))
        return res.status(400).json({error:'Choose a valid sign-in page.'});
    if(portal && user.role!==portal)
        return res.status(403).json({error:user.role==='admin'?'Use the administrator sign-in page for this account.':'Use the student sign-in page for this account.'});
    const token = signJwt({ sub: user.id, role: user.role });
    res.json({ token });
}));
export default router;
