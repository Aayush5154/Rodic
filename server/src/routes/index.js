const express = require('express');
const healthRoutes = require('./health.routes');
const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const packageRoutes = require('./package.routes');
const rfiRoutes = require('./rfi.routes');
const auditRoutes = require('./audit.routes');
const progressRoutes = require('./progress.routes');

const router = express.Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/packages', packageRoutes);
router.use('/rfis', rfiRoutes);
router.use('/progress', progressRoutes);
router.use('/audit-logs', auditRoutes);

module.exports = router;
