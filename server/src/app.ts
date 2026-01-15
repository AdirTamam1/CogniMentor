import cors from 'cors';
import express from 'express';
import authRoutes from './routes/auth';

const app = express();

app.use(cors());
app.use(express.json());

app.use('/auth', authRoutes);

app.get('/', (req, res) => res.json({ ok: true, message: 'Cognimentor server' }));

export default app;
