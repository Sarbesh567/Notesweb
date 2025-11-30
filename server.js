const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const session = require('express-session');
const http = require('http');
const socketIo = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);
const PORT = process.env.PORT || 3000;

// Load admin accounts
let adminAccounts = [];
try {
    adminAccounts = JSON.parse(fs.readFileSync('admins.json', 'utf8'));
} catch (err) {
    adminAccounts = [{ 
        username: 'admin', 
        password: 'admin123', 
        uploads: 0, 
        totalDownloads: 0,
        fullName: 'Default Admin',
        institution: 'System',
        achievements: 'System Administrator',
        documentFormat: 'typed',
        description: 'Default system administrator',
        profilePicture: null,
        rating: 0,
        totalRatings: 0,
        ratingSum: 0
    }];
    fs.writeFileSync('admins.json', JSON.stringify(adminAccounts, null, 2));
}

// Load user accounts
let userAccounts = [];
try {
    userAccounts = JSON.parse(fs.readFileSync('users.json', 'utf8'));
} catch (err) {
    userAccounts = [];
    fs.writeFileSync('users.json', JSON.stringify(userAccounts, null, 2));
}

// Load user activities
let userActivities = [];
try {
    userActivities = JSON.parse(fs.readFileSync('activities.json', 'utf8'));
} catch (err) {
    userActivities = [];
    fs.writeFileSync('activities.json', JSON.stringify(userActivities, null, 2));
}

// Load ratings
let ratings = [];
try {
    ratings = JSON.parse(fs.readFileSync('ratings.json', 'utf8'));
} catch (err) {
    ratings = [];
    fs.writeFileSync('ratings.json', JSON.stringify(ratings, null, 2));
}

// Load chats
let chats = [];
try {
    chats = JSON.parse(fs.readFileSync('chats.json', 'utf8'));
} catch (err) {
    chats = [];
    fs.writeFileSync('chats.json', JSON.stringify(chats, null, 2));
}

// Middleware
app.use(express.static('public'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
    secret: 'document-manager-secret',
    resave: false,
    saveUninitialized: false
}));

// Ensure uploads directory exists
if (!fs.existsSync('uploads')) {
    fs.mkdirSync('uploads');
}

// Ensure profile pictures directory exists
if (!fs.existsSync('profile-pics')) {
    fs.mkdirSync('profile-pics');
}

// Load documents database
let documents = [];
try {
    documents = JSON.parse(fs.readFileSync('documents.json', 'utf8'));
} catch (err) {
    documents = [];
}

// Multer configuration for file uploads
const storage = multer.diskStorage({
    destination: 'uploads/',
    filename: (req, file, cb) => {
        const uniqueName = Date.now() + '-' + file.originalname;
        cb(null, uniqueName);
    }
});

const upload = multer({ storage });

// Profile picture upload configuration
const profileStorage = multer.diskStorage({
    destination: 'profile-pics/',
    filename: (req, file, cb) => {
        const uniqueName = 'profile-' + req.session.adminUsername + '-' + Date.now() + path.extname(file.originalname);
        cb(null, uniqueName);
    }
});

const profileUpload = multer({ 
    storage: profileStorage,
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files allowed'));
        }
    }
});

// Routes
app.get('/', (req, res) => {
    res.redirect('/login');
});

app.get('/home', requireUserAuth, (req, res) => {
    const category = req.query.category;
    if (!category) {
        return res.redirect('/category-select');
    }
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/category-select', requireUserAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'category-select.html'));
});

app.get('/admin-list', requireUserAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin-list.html'));
});

app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/user-login', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'user-login.html'));
});

app.get('/user-register', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'user-register.html'));
});

app.post('/user-login', (req, res) => {
    const { username, password } = req.body;
    const user = userAccounts.find(u => u.username === username && u.password === password);
    if (user) {
        req.session.userId = user.id;
        req.session.username = user.username;
        res.redirect('/home');
    } else {
        res.redirect('/user-login?error=1');
    }
});

app.post('/user-register', (req, res) => {
    const { username, password, confirmPassword, email } = req.body;
    
    if (password !== confirmPassword) {
        return res.redirect('/user-register?error=2');
    }
    
    if (userAccounts.find(u => u.username === username)) {
        return res.redirect('/user-register?error=3');
    }
    
    const newUser = {
        id: Date.now(),
        username,
        password,
        email,
        joinDate: new Date().toISOString(),
        downloads: []
    };
    
    userAccounts.push(newUser);
    fs.writeFileSync('users.json', JSON.stringify(userAccounts, null, 2));
    
    res.redirect('/user-login?registered=1');
});

app.get('/profile', requireUserAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'profile.html'));
});

app.get('/admin-profile', requireAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin-profile.html'));
});

app.get('/chat', requireUserAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'chat.html'));
});

app.get('/admin-chat', requireAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin-chat.html'));
});

// Authentication middleware
function requireAuth(req, res, next) {
    if (req.session.isAdmin) {
        next();
    } else {
        res.redirect('/admin-login');
    }
}

function requireUserAuth(req, res, next) {
    if (req.session.userId) {
        next();
    } else {
        res.redirect('/user-login');
    }
}

app.get('/admin-login', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin-login.html'));
});

app.post('/admin-login', (req, res) => {
    const { username, password } = req.body;
    const admin = adminAccounts.find(a => a.username === username && a.password === password);
    if (admin) {
        req.session.isAdmin = true;
        req.session.adminUsername = admin.username;
        res.redirect('/admin');
    } else {
        res.redirect('/admin-login?error=1');
    }
});

app.get('/admin-register', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin-register.html'));
});

app.post('/admin-register', (req, res) => {
    const { username, password, confirmPassword, fullName, institution, achievements, documentFormat, description } = req.body;
    
    if (password !== confirmPassword) {
        return res.redirect('/admin-register?error=2');
    }
    
    if (adminAccounts.find(a => a.username === username)) {
        return res.redirect('/admin-register?error=3');
    }
    
    const newAdmin = {
        username,
        password,
        fullName: fullName || username,
        institution: institution || '',
        achievements: achievements || '',
        documentFormat: documentFormat || 'typed',
        description: description || '',
        uploads: 0,
        totalDownloads: 0,
        profilePicture: null,
        rating: 0,
        totalRatings: 0,
        ratingSum: 0
    };
    
    adminAccounts.push(newAdmin);
    fs.writeFileSync('admins.json', JSON.stringify(adminAccounts, null, 2));
    
    res.redirect('/admin-login?registered=1');
});

app.get('/admin', requireAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.post('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/user-login');
});

app.post('/admin-logout', (req, res) => {
    req.session.destroy();
    res.redirect('/admin-login');
});

// Upload document (protected)
app.post('/upload', requireAuth, upload.single('document'), (req, res) => {
    const { displayName, category } = req.body;
    const file = req.file;
    
    if (!file || !displayName || !category) {
        return res.status(400).json({ error: 'File, display name, and category required' });
    }

    const document = {
        id: Date.now(),
        displayName,
        originalName: file.originalname,
        filename: file.filename,
        size: file.size,
        uploadDate: new Date().toISOString(),
        uploadedBy: req.session.adminUsername,
        downloads: 0,
        category: category
    };

    documents.push(document);
    fs.writeFileSync('documents.json', JSON.stringify(documents, null, 2));
    
    // Update admin upload count
    const admin = adminAccounts.find(a => a.username === req.session.adminUsername);
    if (admin) {
        admin.uploads = (admin.uploads || 0) + 1;
        fs.writeFileSync('admins.json', JSON.stringify(adminAccounts, null, 2));
    }
    
    res.json({ success: true, document });
});

// Get all documents
app.get('/documents', requireUserAuth, (req, res) => {
    const { category } = req.query;
    if (category && category !== 'all') {
        const filteredDocs = documents.filter(doc => doc.category === category);
        res.json(filteredDocs);
    } else {
        res.json(documents);
    }
});

// Search documents
app.get('/search', requireUserAuth, (req, res) => {
    const { q } = req.query;
    const results = documents.filter(doc => 
        doc.displayName.toLowerCase().includes(q.toLowerCase()) ||
        doc.originalName.toLowerCase().includes(q.toLowerCase())
    );
    res.json(results);
});

// Download document
app.get('/download/:id', requireUserAuth, (req, res) => {
    const doc = documents.find(d => d.id == req.params.id);
    if (!doc) {
        return res.status(404).json({ error: 'Document not found' });
    }
    
    // Track download activity
    const activity = {
        userId: req.session.userId,
        username: req.session.username,
        documentId: doc.id,
        documentName: doc.displayName,
        downloadDate: new Date().toISOString()
    };
    
    userActivities.push(activity);
    fs.writeFileSync('activities.json', JSON.stringify(userActivities, null, 2));
    
    // Update user downloads
    const user = userAccounts.find(u => u.id === req.session.userId);
    if (user) {
        user.downloads = user.downloads || [];
        user.downloads.push(activity);
        fs.writeFileSync('users.json', JSON.stringify(userAccounts, null, 2));
    }
    
    // Update document download count
    doc.downloads = (doc.downloads || 0) + 1;
    fs.writeFileSync('documents.json', JSON.stringify(documents, null, 2));
    
    // Update admin total downloads
    const admin = adminAccounts.find(a => a.username === doc.uploadedBy);
    if (admin) {
        admin.totalDownloads = (admin.totalDownloads || 0) + 1;
        fs.writeFileSync('admins.json', JSON.stringify(adminAccounts, null, 2));
    }
    
    const filePath = path.join(__dirname, 'uploads', doc.filename);
    res.download(filePath, doc.originalName);
});

// API endpoints for profiles
app.get('/api/user-profile', requireUserAuth, (req, res) => {
    const user = userAccounts.find(u => u.id === req.session.userId);
    const userDownloads = userActivities.filter(a => a.userId === req.session.userId)
        .sort((a, b) => new Date(b.downloadDate) - new Date(a.downloadDate));
    
    res.json({
        username: user.username,
        email: user.email,
        joinDate: user.joinDate,
        totalDownloads: userDownloads.length,
        recentDownloads: userDownloads.slice(0, 10)
    });
});

app.get('/api/admin-profile', requireAuth, (req, res) => {
    const admin = adminAccounts.find(a => a.username === req.session.adminUsername);
    const adminDocs = documents.filter(d => d.uploadedBy === req.session.adminUsername);
    const totalDownloads = adminDocs.reduce((sum, doc) => sum + (doc.downloads || 0), 0);
    
    res.json({
        username: admin.username,
        fullName: admin.fullName,
        institution: admin.institution,
        achievements: admin.achievements,
        documentFormat: admin.documentFormat,
        description: admin.description,
        profilePicture: admin.profilePicture,
        rating: admin.rating,
        totalUploads: adminDocs.length,
        totalDownloads: totalDownloads,
        recentUploads: adminDocs.sort((a, b) => new Date(b.uploadDate) - new Date(a.uploadDate)).slice(0, 10)
    });
});

// Get all admins for user view
app.get('/api/admins', requireUserAuth, (req, res) => {
    const adminList = adminAccounts.map(admin => {
        const adminDocs = documents.filter(d => d.uploadedBy === admin.username);
        return {
            username: admin.username,
            fullName: admin.fullName,
            institution: admin.institution,
            achievements: admin.achievements,
            documentFormat: admin.documentFormat,
            description: admin.description,
            profilePicture: admin.profilePicture,
            rating: admin.rating,
            totalUploads: adminDocs.length,
            totalDownloads: adminDocs.reduce((sum, doc) => sum + (doc.downloads || 0), 0)
        };
    });
    res.json(adminList);
});

// Get admin documents
app.get('/api/admin/:username/documents', requireUserAuth, (req, res) => {
    const adminDocs = documents.filter(d => d.uploadedBy === req.params.username);
    res.json(adminDocs);
});

// Rate document
app.post('/api/rate-document', requireUserAuth, (req, res) => {
    const { documentId, rating } = req.body;
    const doc = documents.find(d => d.id == documentId);
    
    if (!doc || rating < 1 || rating > 5) {
        return res.status(400).json({ error: 'Invalid document or rating' });
    }
    
    // Check if user already rated this document
    const existingRating = ratings.find(r => r.userId === req.session.userId && r.documentId == documentId);
    
    if (existingRating) {
        existingRating.rating = rating;
    } else {
        ratings.push({
            userId: req.session.userId,
            documentId: documentId,
            adminUsername: doc.uploadedBy,
            rating: rating,
            date: new Date().toISOString()
        });
    }
    
    fs.writeFileSync('ratings.json', JSON.stringify(ratings, null, 2));
    
    // Update admin rating
    updateAdminRating(doc.uploadedBy);
    
    res.json({ success: true });
});

// Upload profile picture
app.post('/api/upload-profile-pic', requireAuth, profileUpload.single('profilePic'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }
    
    const admin = adminAccounts.find(a => a.username === req.session.adminUsername);
    if (admin) {
        // Delete old profile picture if exists
        if (admin.profilePicture) {
            const oldPath = path.join(__dirname, 'profile-pics', admin.profilePicture);
            if (fs.existsSync(oldPath)) {
                fs.unlinkSync(oldPath);
            }
        }
        
        admin.profilePicture = req.file.filename;
        fs.writeFileSync('admins.json', JSON.stringify(adminAccounts, null, 2));
    }
    
    res.json({ success: true, filename: req.file.filename });
});

// Serve profile pictures
app.get('/profile-pics/:filename', (req, res) => {
    const filePath = path.join(__dirname, 'profile-pics', req.params.filename);
    if (fs.existsSync(filePath)) {
        res.sendFile(filePath);
    } else {
        res.status(404).send('Image not found');
    }
});

// Chat API endpoints
app.get('/api/chat-history', (req, res) => {
    // Check if user is authenticated (either as user or admin)
    if (!req.session.userId && !req.session.isAdmin) {
        return res.status(401).json({ error: 'Not authenticated' });
    }
    const { admin, user } = req.query;
    const currentUser = req.session.username;
    const currentAdmin = req.session.adminUsername;
    
    let chatHistory = [];
    if (admin) {
        // User requesting chat with admin
        chatHistory = chats.filter(chat => 
            (chat.sender === currentUser && chat.receiver === admin) ||
            (chat.sender === admin && chat.receiver === currentUser)
        );
        
        // Mark messages as read for the user
        chats.forEach(chat => {
            if (chat.receiver === currentUser && chat.sender === admin && !chat.readByReceiver) {
                chat.readByReceiver = true;
            }
        });
        fs.writeFileSync('chats.json', JSON.stringify(chats, null, 2));
    } else if (user) {
        // Admin requesting chat with user
        chatHistory = chats.filter(chat => 
            (chat.sender === currentAdmin && chat.receiver === user) ||
            (chat.sender === user && chat.receiver === currentAdmin)
        );
        
        // Mark messages as read for the admin
        chats.forEach(chat => {
            if (chat.receiver === currentAdmin && chat.sender === user && !chat.readByReceiver) {
                chat.readByReceiver = true;
            }
        });
        fs.writeFileSync('chats.json', JSON.stringify(chats, null, 2));
    }
    
    res.json(chatHistory.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)));
});

// Get unread message counts
app.get('/api/unread-counts', (req, res) => {
    if (!req.session.userId && !req.session.isAdmin) {
        return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const currentUser = req.session.username;
    const currentAdmin = req.session.adminUsername;
    const unreadCounts = {};
    
    if (req.session.userId) {
        // User - get unread counts from each admin
        const adminUsernames = [...new Set(chats.map(chat => 
            chat.sender === currentUser ? chat.receiver : 
            chat.receiver === currentUser ? chat.sender : null
        ).filter(Boolean))];
        
        adminUsernames.forEach(adminUsername => {
            const unreadCount = chats.filter(chat => 
                chat.sender === adminUsername && 
                chat.receiver === currentUser && 
                !chat.readByReceiver
            ).length;
            if (unreadCount > 0) {
                unreadCounts[adminUsername] = unreadCount;
            }
        });
    } else if (req.session.isAdmin) {
        // Admin - get unread counts from each user
        const userUsernames = [...new Set(chats.map(chat => 
            chat.sender === currentAdmin ? chat.receiver : 
            chat.receiver === currentAdmin ? chat.sender : null
        ).filter(Boolean))];
        
        userUsernames.forEach(username => {
            const unreadCount = chats.filter(chat => 
                chat.sender === username && 
                chat.receiver === currentAdmin && 
                !chat.readByReceiver
            ).length;
            if (unreadCount > 0) {
                unreadCounts[username] = unreadCount;
            }
        });
    }
    
    res.json(unreadCounts);
});

app.get('/api/chat-users', requireAuth, (req, res) => {
    const currentAdmin = req.session.adminUsername;
    
    // Get all unique users who have chatted with this admin
    const uniqueUsers = [...new Set(chats
        .filter(chat => 
            chat.receiver === currentAdmin || chat.sender === currentAdmin
        )
        .map(chat => 
            chat.sender === currentAdmin ? chat.receiver : chat.sender
        )
        .filter(user => user !== currentAdmin)
    )];
    
    const users = uniqueUsers.map(username => ({ username }));
    res.json(users);
});

// Function to update admin rating
function updateAdminRating(adminUsername) {
    const adminRatings = ratings.filter(r => r.adminUsername === adminUsername);
    const admin = adminAccounts.find(a => a.username === adminUsername);
    
    if (admin && adminRatings.length > 0) {
        const avgRating = adminRatings.reduce((sum, r) => sum + r.rating, 0) / adminRatings.length;
        const qualityScore = Math.min(avgRating * 2, 10); // Scale to 10
        const popularityScore = Math.min(admin.totalDownloads / 10, 3); // Max 3 points
        const activityScore = Math.min(admin.uploads / 5, 2); // Max 2 points
        
        admin.rating = Math.round((qualityScore + popularityScore + activityScore) * 10) / 10;
        admin.totalRatings = adminRatings.length;
        admin.ratingSum = adminRatings.reduce((sum, r) => sum + r.rating, 0);
        
        fs.writeFileSync('admins.json', JSON.stringify(adminAccounts, null, 2));
    }
}

// Socket.IO chat functionality
io.on('connection', (socket) => {
    console.log('User connected:', socket.id);
    
    socket.on('join-chat', (data) => {
        const roomName = [data.user, data.admin].sort().join('-');
        socket.join(roomName);
        console.log(`User joined room: ${roomName}`);
    });
    
    socket.on('send-message', (data) => {
        const { from, to, message, fromType } = data;
        
        // Save message to database
        const chatMessage = {
            id: Date.now(),
            sender: from,
            receiver: to,
            message: message,
            timestamp: new Date().toISOString(),
            senderType: fromType,
            readByReceiver: false
        };
        
        chats.push(chatMessage);
        fs.writeFileSync('chats.json', JSON.stringify(chats, null, 2));
        
        // Send to room
        const roomName = [from, to].sort().join('-');
        io.to(roomName).emit('new-message', {
            from: from,
            to: to,
            message: message,
            timestamp: chatMessage.timestamp,
            fromType: fromType
        });
    });
    
    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
    });
});

server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});