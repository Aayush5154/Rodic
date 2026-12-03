const asyncHandler = require('../middleware/async-handler');
const progressService = require('../services/progress.service');

const getPackageProgress = asyncHandler(async (req, res) => {
  const progress = await progressService.getPackageProgress(
    req.user,
    req.validated.params.id,
  );
  res.json({ data: progress });
});

const getMonthlyProgress = asyncHandler(async (req, res) => {
  const progress = await progressService.getMonthlyProgress(
    req.user,
    req.validated.params.id,
  );
  res.json({ data: progress });
});

const getStripView = asyncHandler(async (req, res) => {
  const strip = await progressService.getStripView(req.user, req.validated.params.id);
  res.json({ data: strip });
});

const getStuckStretches = asyncHandler(async (req, res) => {
  const stuck = await progressService.getStuckStretches(
    req.user,
    req.validated.params.id,
  );
  res.json({ data: stuck });
});

module.exports = {
  getPackageProgress,
  getMonthlyProgress,
  getStripView,
  getStuckStretches,
};
