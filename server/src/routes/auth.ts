import { Router } from 'express';
import { User } from '../models/User';

const router = Router();

// POST /auth/login
// body: { id, password }
router.post('/login', async (req, res) => {
  try {
    const { id, password } = req.body;
    if (!id) return res.status(400).json({ error: 'missing id' });

    const user = await User.findOne({ id }).lean();
    if (!user) return res.status(401).json({ error: 'user not found' });

    // NOTE: this scaffold compares raw passwords from the DB. For production,
    // store hashed passwords (bcrypt) and compare here.
    if (user.password && password && user.password !== password) {
      return res.status(401).json({ error: 'invalid credentials' });
    }

    const { password: _p, ...userSafe } = user as any;
    return res.json({ user: userSafe });
  } catch (err) {
    console.error('login error', err);
    return res.status(500).json({ error: 'server error' });
  }
});

export default router;
