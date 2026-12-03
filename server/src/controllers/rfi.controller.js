const asyncHandler = require('../middleware/async-handler');
const rfiService = require('../services/rfi.service');

const listRfis = asyncHandler(async (req, res) => {
  const result = await rfiService.listRfis(req.user, req.validated.query);
  res.json({ data: result.rfis, meta: result.meta });
});

const createRfi = asyncHandler(async (req, res) => {
  const rfi = await rfiService.createRfi(req.user, req.validated.body);
  res.status(201).json({ data: rfi });
});

const getRfi = asyncHandler(async (req, res) => {
  const rfi = await rfiService.getRfi(req.user, req.validated.params.id);
  res.json({ data: rfi });
});

const updateRfi = asyncHandler(async (req, res) => {
  const rfi = await rfiService.updateDraft(
    req.user,
    req.validated.params.id,
    req.validated.body,
  );
  res.json({ data: rfi });
});

const submitRfi = asyncHandler(async (req, res) => {
  const rfi = await rfiService.submitRfi(
    req.user,
    req.validated.params.id,
    req.validated.body,
  );
  res.json({ data: rfi });
});

const scheduleInspection = asyncHandler(async (req, res) => {
  const rfi = await rfiService.scheduleInspection(
    req.user,
    req.validated.params.id,
    req.validated.body,
  );
  res.json({ data: rfi });
});

const completeInspection = asyncHandler(async (req, res) => {
  const rfi = await rfiService.completeInspection(
    req.user,
    req.validated.params.id,
    req.validated.body,
  );
  res.json({ data: rfi });
});

const approveRfi = asyncHandler(async (req, res) => {
  const rfi = await rfiService.approveRfi(
    req.user,
    req.validated.params.id,
    req.validated.body,
  );
  res.json({ data: rfi });
});

const rejectRfi = asyncHandler(async (req, res) => {
  const rfi = await rfiService.rejectRfi(
    req.user,
    req.validated.params.id,
    req.validated.body,
  );
  res.json({ data: rfi });
});

const partialApproveRfi = asyncHandler(async (req, res) => {
  const result = await rfiService.partialApproveRfi(
    req.user,
    req.validated.params.id,
    req.validated.body,
  );
  res.json({ data: result });
});

const listRevisions = asyncHandler(async (req, res) => {
  const revisions = await rfiService.listRevisions(req.user, req.validated.params.id);
  res.json({ data: revisions });
});

const createRevision = asyncHandler(async (req, res) => {
  const revision = await rfiService.createRevision(
    req.user,
    req.validated.params.id,
    req.validated.body,
  );
  res.status(201).json({ data: revision });
});

const listRfiAudit = asyncHandler(async (req, res) => {
  const logs = await rfiService.listRfiAudit(req.user, req.validated.params.id);
  res.json({ data: logs });
});

module.exports = {
  listRfis,
  createRfi,
  getRfi,
  updateRfi,
  submitRfi,
  scheduleInspection,
  completeInspection,
  approveRfi,
  rejectRfi,
  partialApproveRfi,
  listRevisions,
  createRevision,
  listRfiAudit,
};
