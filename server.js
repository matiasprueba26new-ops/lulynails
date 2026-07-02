const express = require('express');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Inicializar base de datos SQLite
const dbPath = path.join(__dirname, 'database.sqlite');
const db = new DatabaseSync(dbPath);

// Crear tablas
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    email TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    password_hash TEXT,
    is_google INTEGER DEFAULT 0,
    picture TEXT
  );

  CREATE TABLE IF NOT EXISTS appointments (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    service TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    status TEXT NOT NULL,
    client_type TEXT,
    price INTEGER,
    discount INTEGER,
    deposit_paid INTEGER,
    balance INTEGER,
    created_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS blocked_dates (
    date TEXT PRIMARY KEY
  );

  CREATE TABLE IF NOT EXISTS blocked_slots (
    slot TEXT PRIMARY KEY
  );
`);

// Helpers para encriptación de contraseñas con PBKDF2 (nativo de Node)
function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
    return `${salt}:${hash}`;
}

function verifyPassword(password, storedPassword) {
    if (!storedPassword || !storedPassword.includes(':')) return false;
    const [salt, hash] = storedPassword.split(':');
    const verifyHash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
    return hash === verifyHash;
}

// -------------------------------------------------------------
// RUTAS DE AUTENTICACIÓN
// -------------------------------------------------------------

// Registro de usuario
app.post('/api/auth/register', (req, res) => {
    const { email, password, name } = req.body;
    
    if (!email || !password || !name) {
        return res.status(400).json({ error: 'Todos los campos son requeridos' });
    }

    try {
        // Verificar si ya existe
        const queryCheck = db.prepare('SELECT email FROM users WHERE email = ?');
        const userExists = queryCheck.get(email.toLowerCase().trim());
        
        if (userExists) {
            return res.status(400).json({ error: 'El correo electrónico ya está registrado' });
        }

        const password_hash = hashPassword(password);
        const insertUser = db.prepare('INSERT INTO users (email, name, password_hash, is_google) VALUES (?, ?, ?, 0)');
        insertUser.run(email.toLowerCase().trim(), name.trim(), password_hash);

        res.json({ success: true, user: { email: email.toLowerCase().trim(), name: name.trim() } });
    } catch (error) {
        console.error('Error en registro:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// Inicio de sesión
app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ error: 'Correo y contraseña requeridos' });
    }

    const cleanEmail = email.toLowerCase().trim();

    // Caso Admin
    if (cleanEmail === 'admin@nailsluly.com' && password === 'luly123') {
        return res.json({ success: true, isAdmin: true, user: { email: cleanEmail, name: 'Administrador' } });
    }

    try {
        const queryUser = db.prepare('SELECT email, name, password_hash, is_google, picture FROM users WHERE email = ?');
        const user = queryUser.get(cleanEmail);

        if (!user) {
            return res.status(400).json({ error: 'Correo electrónico o contraseña incorrectos' });
        }

        if (user.is_google === 1 && !user.password_hash) {
            return res.status(400).json({ error: 'Esta cuenta se registró con Google. Inicia sesión con el botón de Google.' });
        }

        if (!verifyPassword(password, user.password_hash)) {
            return res.status(400).json({ error: 'Correo electrónico o contraseña incorrectos' });
        }

        res.json({ success: true, user: { email: user.email, name: user.name, picture: user.picture } });
    } catch (error) {
        console.error('Error en login:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// Autenticación con Google
app.post('/api/auth/google', (req, res) => {
    const { email, name, picture } = req.body;

    if (!email || !name) {
        return res.status(400).json({ error: 'Datos de Google incompletos' });
    }

    const cleanEmail = email.toLowerCase().trim();

    try {
        const queryUser = db.prepare('SELECT email, name, picture FROM users WHERE email = ?');
        const user = queryUser.get(cleanEmail);

        if (!user) {
            // Registrar usuario nuevo de Google de forma automática
            const insertGoogleUser = db.prepare('INSERT INTO users (email, name, is_google, picture) VALUES (?, ?, 1, ?)');
            insertGoogleUser.run(cleanEmail, name.trim(), picture || null);
        } else {
            // Actualizar imagen si cambió
            if (picture && user.picture !== picture) {
                const updateGoogleUser = db.prepare('UPDATE users SET picture = ? WHERE email = ?');
                updateGoogleUser.run(picture, cleanEmail);
            }
        }

        res.json({ success: true, user: { email: cleanEmail, name: name.trim(), picture: picture || null } });
    } catch (error) {
        console.error('Error en login Google:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// -------------------------------------------------------------
// RUTAS DE USUARIOS
// -------------------------------------------------------------

// Listar todos los usuarios (para Admin)
app.get('/api/users', (req, res) => {
    try {
        const queryUsers = db.prepare('SELECT email, name, picture FROM users');
        const users = queryUsers.all();
        res.json(users);
    } catch (error) {
        console.error('Error al listar usuarios:', error);
        res.status(500).json({ error: 'Error al obtener usuarios' });
    }
});

// Guardar o actualizar usuario (fallback)
app.post('/api/users', (req, res) => {
    const { email, name, picture, isGoogle } = req.body;

    if (!email || !name) {
        return res.status(400).json({ error: 'Email y nombre requeridos' });
    }

    const cleanEmail = email.toLowerCase().trim();

    try {
        const queryUser = db.prepare('SELECT email FROM users WHERE email = ?');
        const user = queryUser.get(cleanEmail);

        if (!user) {
            const insertUser = db.prepare('INSERT INTO users (email, name, is_google, picture) VALUES (?, ?, ?, ?)');
            insertUser.run(cleanEmail, name.trim(), isGoogle ? 1 : 0, picture || null);
        } else {
            const updateUser = db.prepare('UPDATE users SET name = ?, picture = ? WHERE email = ?');
            updateUser.run(name.trim(), picture || null, cleanEmail);
        }

        res.json({ success: true });
    } catch (error) {
        console.error('Error al guardar usuario:', error);
        res.status(500).json({ error: 'Error al guardar usuario' });
    }
});

// -------------------------------------------------------------
// RUTAS DE TURNOS (APPOINTMENTS)
// -------------------------------------------------------------

// Listar turnos
app.get('/api/appointments', (req, res) => {
    try {
        const queryAppts = db.prepare('SELECT * FROM appointments');
        const appts = queryAppts.all();
        res.json(appts);
    } catch (error) {
        console.error('Error al listar turnos:', error);
        res.status(500).json({ error: 'Error al obtener turnos' });
    }
});

// Guardar un nuevo turno
app.post('/api/appointments', (req, res) => {
    const { id, name, email, service, date, time, status, clientType, price, discount, depositPaid, balance, createdAt } = req.body;

    if (!id || !name || !email || !service || !date || !time || !status) {
        return res.status(400).json({ error: 'Faltan campos obligatorios para el turno' });
    }

    try {
        const insertAppt = db.prepare(`
            INSERT INTO appointments (
                id, name, email, service, date, time, status, client_type, price, discount, deposit_paid, balance, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        insertAppt.run(
            id, name.trim(), email.toLowerCase().trim(), service, date, time, status,
            clientType || 'existing', price || 0, discount || 0, depositPaid || 0, balance || 0, createdAt || Date.now()
        );

        res.json({ success: true });
    } catch (error) {
        console.error('Error al guardar turno:', error);
        res.status(500).json({ error: 'Error al registrar turno' });
    }
});

// Actualizar estado del turno
app.put('/api/appointments/:id/status', (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
        return res.status(400).json({ error: 'Estado requerido' });
    }

    try {
        const updateStatus = db.prepare('UPDATE appointments SET status = ? WHERE id = ?');
        const result = updateStatus.run(status, id);

        if (result.changes === 0) {
            return res.status(404).json({ error: 'Turno no encontrado' });
        }

        res.json({ success: true });
    } catch (error) {
        console.error('Error al actualizar estado del turno:', error);
        res.status(500).json({ error: 'Error al actualizar turno' });
    }
});

// Limpiar turnos pasados (antiguos e inactivos/no confirmados)
app.delete('/api/appointments/past', (req, res) => {
    try {
        const today = new Date().toISOString().split('T')[0];
        // Eliminar turnos que ya pasaron y no están confirmados (completed, cancelled, pending_deposit)
        const deletePast = db.prepare("DELETE FROM appointments WHERE date < ? AND status != 'confirmed'");
        const result = deletePast.run(today);
        res.json({ success: true, count: result.changes });
    } catch (error) {
        console.error('Error al limpiar turnos pasados:', error);
        res.status(500).json({ error: 'Error al limpiar turnos' });
    }
});

// Limpiar todos los turnos cancelados
app.delete('/api/appointments/cancelled', (req, res) => {
    try {
        const deleteCancelled = db.prepare("DELETE FROM appointments WHERE status = 'cancelled'");
        const result = deleteCancelled.run();
        res.json({ success: true, count: result.changes });
    } catch (error) {
        console.error('Error al limpiar turnos cancelados:', error);
        res.status(500).json({ error: 'Error al limpiar turnos' });
    }
});

// -------------------------------------------------------------
// RUTAS DE BLOQUEO DE FECHAS
// -------------------------------------------------------------

// Listar fechas bloqueadas
app.get('/api/blocked-dates', (req, res) => {
    try {
        const queryDates = db.prepare('SELECT date FROM blocked_dates');
        const dates = queryDates.all().map(d => d.date);
        res.json(dates);
    } catch (error) {
        console.error('Error al listar fechas bloqueadas:', error);
        res.status(500).json({ error: 'Error al obtener fechas bloqueadas' });
    }
});

// Bloquear fecha
app.post('/api/blocked-dates', (req, res) => {
    const { date } = req.body;

    if (!date) {
        return res.status(400).json({ error: 'Fecha requerida' });
    }

    try {
        const insertDate = db.prepare('INSERT OR IGNORE INTO blocked_dates (date) VALUES (?)');
        insertDate.run(date);
        res.json({ success: true });
    } catch (error) {
        console.error('Error al bloquear fecha:', error);
        res.status(500).json({ error: 'Error al bloquear fecha' });
    }
});

// Desbloquear fecha
app.delete('/api/blocked-dates/:date', (req, res) => {
    const { date } = req.params;

    try {
        const deleteDate = db.prepare('DELETE FROM blocked_dates WHERE date = ?');
        deleteDate.run(date);
        res.json({ success: true });
    } catch (error) {
        console.error('Error al desbloquear fecha:', error);
        res.status(500).json({ error: 'Error al desbloquear fecha' });
    }
});

// -------------------------------------------------------------
// RUTAS DE BLOQUEO DE HORARIOS (SLOTS)
// -------------------------------------------------------------

// Listar slots bloqueados
app.get('/api/blocked-slots', (req, res) => {
    try {
        const querySlots = db.prepare('SELECT slot FROM blocked_slots');
        const slots = querySlots.all().map(s => s.slot);
        res.json(slots);
    } catch (error) {
        console.error('Error al listar slots bloqueados:', error);
        res.status(500).json({ error: 'Error al obtener slots bloqueados' });
    }
});

// Bloquear slot
app.post('/api/blocked-slots', (req, res) => {
    const { slot } = req.body;

    if (!slot) {
        return res.status(400).json({ error: 'Slot requerido' });
    }

    try {
        const insertSlot = db.prepare('INSERT OR IGNORE INTO blocked_slots (slot) VALUES (?)');
        insertSlot.run(slot);
        res.json({ success: true });
    } catch (error) {
        console.error('Error al bloquear slot:', error);
        res.status(500).json({ error: 'Error al bloquear slot' });
    }
});

// Desbloquear slot
app.delete('/api/blocked-slots/:slot', (req, res) => {
    const { slot } = req.params;

    try {
        const deleteSlot = db.prepare('DELETE FROM blocked_slots WHERE slot = ?');
        deleteSlot.run(slot);
        res.json({ success: true });
    } catch (error) {
        console.error('Error al desbloquear slot:', error);
        res.status(500).json({ error: 'Error al desbloquear slot' });
    }
});

// Servir index.html para cualquier ruta indefinida (Soporte SPA)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Iniciar servidor
app.listen(PORT, () => {
    console.log(`Servidor Nails Luly corriendo en http://localhost:${PORT}`);
});
