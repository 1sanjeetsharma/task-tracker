require('dotenv').config();

const express = require('express');
const app = express();
const userRoutes = require('./routes/user.routes');
const projectRoutes = require('./routes/project.routes');  
const taskRoutes    = require('./routes/task.routes');
const authRoutes = require('./routes/auth.routes');

app.use(express.json());

require('./config/db');
require('./config/redis');

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);    
app.use('/api/projects', projectRoutes);                  
app.use('/api/tasks',    taskRoutes);  
app.get('/health', (req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));