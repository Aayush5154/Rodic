const asyncHandler = require('../middleware/async-handler');
const packageService = require('../services/package.service');
const planService = require('../services/plan.service');

const listPackages = asyncHandler(async (req, res) => {
  const packages = await packageService.listPackages(req.user);
  res.json({ data: packages });
});

const createPackage = asyncHandler(async (req, res) => {
  const roadPackage = await packageService.createPackage(req.user, req.validated.body);
  res.status(201).json({ data: roadPackage });
});

const getPackage = asyncHandler(async (req, res) => {
  const roadPackage = await packageService.getPackage(req.user, req.validated.params.id);
  res.json({ data: roadPackage });
});

const updatePackage = asyncHandler(async (req, res) => {
  const roadPackage = await packageService.updatePackage(
    req.user,
    req.validated.params.id,
    req.validated.body,
  );
  res.json({ data: roadPackage });
});

const listLayers = asyncHandler(async (req, res) => {
  const layers = await packageService.listLayers(req.user, req.validated.params.id);
  res.json({ data: layers });
});

const updateLayer = asyncHandler(async (req, res) => {
  const layer = await packageService.updateLayerConfiguration(
    req.user,
    req.validated.params.id,
    req.validated.params.layerId,
    req.validated.body,
  );
  res.json({ data: layer });
});

const listPlans = asyncHandler(async (req, res) => {
  const plans = await planService.listMonthlyPlans(req.user, req.validated.params.id);
  res.json({ data: plans });
});

const updatePlans = asyncHandler(async (req, res) => {
  const plans = await planService.updateMonthlyPlans(
    req.user,
    req.validated.params.id,
    req.validated.body,
  );
  res.json({ data: plans });
});

module.exports = {
  listPackages,
  createPackage,
  getPackage,
  updatePackage,
  listLayers,
  updateLayer,
  listPlans,
  updatePlans,
};
